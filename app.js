/* My Studio — editor multipista. Las tomas se guardan secas y por separado. */
const $ = id => document.getElementById(id);
const screens = ["homeScreen","recordScreen","projectsScreen"];
let mediaStream=null, recorder=null, chunks=[], tracks=[], startedAt=0, elapsed=0, timerInterval=null;
let liveAnalyser=null, liveContext=null, animationFrame=null, playSources=[], playbackContext=null, isPlaying=false;
let dbPromise=null, activeProjectId=null, recordingOffset=0, pendingTrackName=null, cursorAnimationFrame=null, playbackStartedAt=0, playbackStartCursor=0, selectedTrackId=null, clipboardClip=null;
const timelineDuration=40;
const uid=()=>`p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`;
function showScreen(id){screens.forEach(s=>$(s).classList.toggle("hidden",s!==id));document.querySelectorAll(".nav-item").forEach(b=>b.classList.remove("active"));if(id==="homeScreen")$("navHome").classList.add("active");if(id==="recordScreen")$("navRecord").classList.add("active");if(id==="projectsScreen")$("navProjects").classList.add("active")}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),2600)}
function fmt(ms){const s=Math.max(0,Math.floor(ms/1000));return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function setStatus(txt,active=false){$("statusText").textContent=txt;$("liveDot").classList.toggle("active",active)}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function openRecording(){showScreen("recordScreen");renderTracks()}
function updatePlayhead(r){const ratio=Math.max(0,Math.min(1,r));const box=$("timeline").getBoundingClientRect();const start=98,usable=Math.max(1,box.width-start-12);$("playhead").style.left=(start+ratio*usable)+"px";$("playhead").dataset.ratio=ratio}
function currentCursorSeconds(){return (Number($("playhead").dataset.ratio)||0)*timelineDuration}
function updateEditButtons(){const has=tracks.some(t=>t.id===selectedTrackId&&t.blob);["cutBtn","deleteClipBtn","copyBtn"].forEach(id=>{const b=$(id);if(b)b.disabled=!has});const paste=$("pasteBtn");if(paste)paste.disabled=!clipboardClip}
function selectTrack(id){selectedTrackId=id;const t=tracks.find(x=>x.id===id);pendingTrackId=t?.empty?t.id:null;pendingTrackName=t?.empty?t.name:null;renderTracks()}
function renderTracks(){
 const root=$("tracks");$("trackCount").textContent=tracks.length+" pista"+(tracks.length===1?"":"s");
 if(!tracks.length){root.innerHTML='<div class="empty-tracks">Tus pistas aparecerán aquí.<br><small>Pulsa ＋ para crear un carril o ● para grabar.</small></div>';updateEditButtons();return}
 root.innerHTML="";
 tracks.forEach((t,i)=>{
  const el=document.createElement("div");el.dataset.trackId=t.id;el.className="track"+(t.id===selectedTrackId?" selected":"")+(t.empty?" empty-lane":"");
  el.innerHTML=`<div class="track-info"><input class="track-title" aria-label="Nombre de pista" value="${escapeHtml(t.name||`Pista ${i+1}`)}"><small>${fmt(t.duration||0)}</small><small class="clip-offset">Inicio: ${fmt((t.offset||0)*1000)}</small><button class="track-action" data-action="select">Seleccionar</button><button class="track-action" data-action="record">＋ Toma</button></div><div class="wave" title="Toca para seleccionar; arrastra horizontalmente para sincronizar esta toma">${t.empty?'<span class="lane-placeholder">Carril vacío · listo para grabar</span>':'<span class="wave-bars"></span>'}</div>`;
  const title=el.querySelector(".track-title");title.addEventListener("change",()=>{t.name=title.value.trim()||`Pista ${i+1}`;persistProject()});
  el.querySelector('[data-action="select"]').onclick=()=>selectTrack(t.id);
  el.querySelector('[data-action="record"]').onclick=()=>{pendingTrackName=t.name;pendingTrackId=t.empty?t.id:null;updatePlayhead(Math.min(1,(t.offset||0)/timelineDuration));toast("La toma comenzará desde el cursor en este carril")};
  const wave=el.querySelector(".wave");wave.addEventListener("click",()=>selectTrack(t.id));
  if(!t.empty){const left=Math.min(90,(t.offset||0)/timelineDuration*100);wave.style.marginLeft=`${left}%`;wave.style.width=`${Math.max(10,100-left)}%`;makeWaveform(wave,t.peaks);wave.addEventListener("pointerdown",e=>{selectedTrackId=t.id;document.querySelectorAll(".track").forEach(x=>x.classList.remove("selected"));el.classList.add("selected");updateEditButtons();startClipDrag(e,i,wave)})}
  root.appendChild(el);
 });updateEditButtons();
}
function makeWaveform(el,peaks){if(!peaks?.length)return;el.innerHTML="";const c=document.createElement("canvas");c.width=600;c.height=76;c.style.cssText="width:100%;height:100%;display:block";el.appendChild(c);const ctx=c.getContext("2d");ctx.fillStyle="#ff78b6";const step=c.width/peaks.length;peaks.forEach((v,i)=>ctx.fillRect(i*step,38-Math.max(2,v*65)/2,Math.max(1,step*.65),Math.max(2,v*65)))}
function startClipDrag(e,i,wave){if(e.target.closest("button"))return;e.preventDefault();wave.setPointerCapture(e.pointerId);wave.classList.add("dragging");const x=e.clientX,off=tracks[i].offset||0,rect=wave.parentElement.getBoundingClientRect();const move=ev=>{const d=(ev.clientX-x)/rect.width*timelineDuration;tracks[i].offset=Math.max(0,Math.min(timelineDuration-1,off+d));wave.parentElement.querySelector(".clip-offset").textContent="Inicio: "+fmt(tracks[i].offset*1000);const l=Math.min(90,tracks[i].offset/timelineDuration*100);wave.style.marginLeft=l+"%";wave.style.width=Math.max(10,100-l)+"%"};const up=()=>{wave.classList.remove("dragging");wave.removeEventListener("pointermove",move);wave.removeEventListener("pointerup",up);wave.removeEventListener("pointercancel",up);persistProject();toast("Posición actualizada")};wave.addEventListener("pointermove",move);wave.addEventListener("pointerup",up);wave.addEventListener("pointercancel",up)}
function audioBufferToWav(buffer){
 const channels=buffer.numberOfChannels,rate=buffer.sampleRate,frames=buffer.length,bytes=44+frames*channels*2,ab=new ArrayBuffer(bytes),v=new DataView(ab);let o=0;
 const str=x=>{for(let i=0;i<x.length;i++)v.setUint8(o++,x.charCodeAt(i))};
 str("RIFF");v.setUint32(o,bytes-8,true);o+=4;str("WAVE");str("fmt ");v.setUint32(o,16,true);o+=4;v.setUint16(o,1,true);o+=2;v.setUint16(o,channels,true);o+=2;v.setUint32(o,rate,true);o+=4;v.setUint32(o,rate*channels*2,true);o+=4;v.setUint16(o,channels*2,true);o+=2;v.setUint16(o,16,true);o+=2;str("data");v.setUint32(o,frames*channels*2,true);o+=4;
 const data=Array.from({length:channels},(_,c)=>buffer.getChannelData(c));for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){let x=Math.max(-1,Math.min(1,data[c][i]));v.setInt16(o,x<0?x*32768:x*32767,true);o+=2}return new Blob([ab],{type:"audio/wav"});
}
function peaksFromBuffer(buffer){const src=buffer.getChannelData(0),out=[],count=100,step=Math.max(1,Math.floor(src.length/count));for(let i=0;i<count;i++){let m=0;for(let j=i*step;j<Math.min(src.length,(i+1)*step);j++)m=Math.max(m,Math.abs(src[j]));out.push(m)}return out}
async function decodeClip(t){const AC=window.AudioContext||window.webkitAudioContext,ctx=new AC();try{return await ctx.decodeAudioData(await t.blob.arrayBuffer())}finally{await ctx.close()}}
async function cutSelected(){
 if(recorder?.state==="recording"||isPlaying){toast("Detén la grabación o reproducción antes de editar");return}
 const t=tracks.find(x=>x.id===selectedTrackId);if(!t){toast("Primero selecciona una pista");return}
 const cursor=currentCursorSeconds(),start=t.offset||0;
 try{const buf=await decodeClip(t),end=start+buf.duration,local=cursor-start;if(local<=0.03||local>=buf.duration-0.03){toast("Coloca el cursor dentro de la pista para cortarla");return}
  const split=Math.floor(local*buf.sampleRate),makePart=(from,to)=>{const len=to-from,b= new AudioBuffer({length:len,numberOfChannels:buf.numberOfChannels,sampleRate:buf.sampleRate});for(let c=0;c<buf.numberOfChannels;c++)b.copyToChannel(buf.getChannelData(c).subarray(from,to),c);return b};
  const left=makePart(0,split),right=makePart(split,buf.length),idx=tracks.indexOf(t);
  const a={...t,id:uid(),blob:audioBufferToWav(left),url:null,duration:left.duration*1000,offset:start,peaks:peaksFromBuffer(left),name:t.name+" (1)"};
  const b={...t,id:uid(),blob:audioBufferToWav(right),url:null,duration:right.duration*1000,offset:cursor,peaks:peaksFromBuffer(right),name:t.name+" (2)"};
  a.url=URL.createObjectURL(a.blob);b.url=URL.createObjectURL(b.blob);tracks.splice(idx,1,a,b);selectedTrackId=a.id;renderTracks();await persistProject();toast("Pista cortada en dos partes");
 }catch(e){console.error(e);toast("No se pudo cortar esta pista")}
}
async function deleteSelected(){if(recorder?.state==="recording"||isPlaying){toast("Detén la grabación o reproducción antes de editar");return}const i=tracks.findIndex(t=>t.id===selectedTrackId);if(i<0){toast("Primero selecciona una pista");return}tracks.splice(i,1);selectedTrackId=tracks[Math.min(i,tracks.length-1)]?.id||null;renderTracks();await persistProject();toast("Pista eliminada")}
function copySelected(){const t=tracks.find(x=>x.id===selectedTrackId);if(!t){toast("Primero selecciona una pista");return}clipboardClip={name:t.name,blob:t.blob,duration:t.duration,peaks:t.peaks||[]};updateEditButtons();toast("Pista copiada. Mueve el cursor y pulsa Pegar")}
async function pasteClip(){if(recorder?.state==="recording"||isPlaying){toast("Detén la grabación o reproducción antes de editar");return}if(!clipboardClip){toast("Primero copia una pista");return}const c=clipboardClip,blob=c.blob,clip={id:uid(),name:c.name+" (copia)",blob,url:URL.createObjectURL(blob),duration:c.duration,offset:currentCursorSeconds(),peaks:c.peaks||[]};tracks.push(clip);selectedTrackId=clip.id;renderTracks();await persistProject();toast("Pista pegada en la posición del cursor")}
function seekFromEvent(e){const r=$("timeline").getBoundingClientRect();const start=98,usable=Math.max(1,r.width-start-12);updatePlayhead((e.clientX-r.left-start)/usable)}
let cursorDragging=false;
$("timeline").addEventListener("pointerdown",e=>{
 if(e.target.closest(".tracks"))return;
 e.preventDefault();cursorDragging=true;seekFromEvent(e);$("timeline").setPointerCapture(e.pointerId);
});
$("timeline").addEventListener("pointermove",e=>{if(cursorDragging)seekFromEvent(e)});
function endCursorDrag(){cursorDragging=false}
$("timeline").addEventListener("pointerup",endCursorDrag);
$("timeline").addEventListener("pointercancel",endCursorDrag);
$("playhead").addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();cursorDragging=true;seekFromEvent(e);$("playhead").setPointerCapture(e.pointerId)});
$("playhead").addEventListener("pointermove",e=>{if(cursorDragging)seekFromEvent(e)});
$("playhead").addEventListener("pointerup",endCursorDrag);
$("playhead").addEventListener("pointercancel",endCursorDrag);
function getPeaks(analyser){const data=new Uint8Array(analyser.fftSize);analyser.getByteTimeDomainData(data);const peaks=[],count=100,step=Math.floor(data.length/count);for(let i=0;i<count;i++){let max=0;for(let j=0;j<step;j++)max=Math.max(max,Math.abs(data[i*step+j]-128)/128);peaks.push(max)}return peaks}
function drawLive(){if(!recorder||recorder.state!=="recording"||!liveAnalyser)return;const id=pendingTrackId||selectedTrackId;const wave=id?$("tracks").querySelector(`[data-track-id="${id}"] .wave`):$("tracks").querySelector(".wave");if(wave){const peaks=getPeaks(liveAnalyser);makeWaveform(wave,peaks)}animationFrame=requestAnimationFrame(drawLive)}
async function startRecording(){
 if(recorder&&recorder.state==="recording"){recorder.stop();return}
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw new Error("El navegador requiere HTTPS y permiso de micrófono.");
  mediaStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  liveContext=new(window.AudioContext||window.webkitAudioContext)();const src=liveContext.createMediaStreamSource(mediaStream);liveAnalyser=liveContext.createAnalyser();liveAnalyser.fftSize=2048;src.connect(liveAnalyser);
  chunks=[];recordingOffset=currentCursorSeconds();recorder=new MediaRecorder(mediaStream);
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  recorder.onstop=async()=>{
   cancelAnimationFrame(animationFrame);cancelAnimationFrame(cursorAnimationFrame);clearInterval(timerInterval);
   const blob=new Blob(chunks,{type:recorder.mimeType||"audio/webm"}),duration=Date.now()-startedAt,peaks=liveAnalyser?getPeaks(liveAnalyser):[];
   updatePlayhead((recordingOffset+duration/1000)/timelineDuration);
   const name=pendingTrackName||`Pista ${tracks.length+1}`,targetId=pendingTrackId;pendingTrackName=null;pendingTrackId=null;
   const newTrack={id:targetId||uid(),name,duration,blob,url:URL.createObjectURL(blob),offset:recordingOffset,peaks};const targetIndex=targetId?tracks.findIndex(t=>t.id===targetId):-1;if(targetIndex>=0)tracks.splice(targetIndex,1,newTrack);else tracks.push(newTrack);selectedTrackId=newTrack.id;
   renderTracks();setStatus("TOMA GUARDADA · AUDIO DRY",false);$("recordBtn").textContent="●";
   mediaStream?.getTracks().forEach(t=>t.stop());mediaStream=null;await liveContext?.close();liveContext=null;liveAnalyser=null;
   await persistProject();toast("Toma guardada sin efectos. La toma anterior se conserva.");
  };
  recorder.start(250);startedAt=Date.now();elapsed=0;clearInterval(timerInterval);$("timer").textContent="00:00";
  timerInterval=setInterval(()=>{elapsed=Date.now()-startedAt;$("timer").textContent=fmt(elapsed);updatePlayhead((recordingOffset+elapsed/1000)/timelineDuration)},100);
  $("recordBtn").textContent="Ⅱ";setStatus("GRABANDO · TOMA NUEVA",true);drawLive();toast("Grabación iniciada · pista seca");
 }catch(err){toast(err.message||"No se pudo iniciar la grabación");setStatus("LISTO PARA GRABAR",false)}
}
function stopPlayback(){isPlaying=false;cancelAnimationFrame(cursorAnimationFrame);playSources.forEach(s=>{try{s.stop()}catch{}});playSources=[];if(playbackContext){playbackContext.close().catch(()=>{});playbackContext=null}setStatus("LISTO PARA GRABAR",false);$("playBtn").textContent="▶"}
async function playTracks(){
 if(!tracks.some(t=>t.blob)){toast("Graba una toma primero");return}if(isPlaying){stopPlayback();return}
 try{
  const startCursor=currentCursorSeconds(),ctx=new(window.AudioContext||window.webkitAudioContext)();playbackContext=ctx;await ctx.resume();
  const decoded=[];for(const t of tracks)if(t.blob)decoded.push({track:t,buffer:await ctx.decodeAudioData(await t.blob.arrayBuffer())});
  isPlaying=true;playbackStartCursor=startCursor;playbackStartedAt=ctx.currentTime+.1;$("playBtn").textContent="Ⅱ";setStatus("REPRODUCIENDO",true);
  let end=startCursor;
  for(const {track,buffer} of decoded){
   const offset=Math.max(0,track.offset||0),clipEnd=offset+buffer.duration;end=Math.max(end,clipEnd);
   if(clipEnd<=startCursor)continue;
   const src=ctx.createBufferSource();src.buffer=buffer;src.connect(ctx.destination);
   src.start(playbackStartedAt+Math.max(0,offset-startCursor),Math.max(0,startCursor-offset));playSources.push(src);
  }
  const tick=()=>{if(!isPlaying||!playbackContext)return;const seconds=playbackStartCursor+Math.max(0,ctx.currentTime-playbackStartedAt);updatePlayhead(seconds/timelineDuration);if(seconds>=end){stopPlayback();updatePlayhead(end/timelineDuration);return}cursorAnimationFrame=requestAnimationFrame(tick)};
  cursorAnimationFrame=requestAnimationFrame(tick);
 }catch(e){stopPlayback();toast("No se pudo reproducir la mezcla")}
}
function db(){
 if(!("indexedDB"in window))return Promise.resolve(null);
 if(!dbPromise)dbPromise=new Promise(resolve=>{
  const req=indexedDB.open("MyStudioDB",2);
  req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains("projects"))d.createObjectStore("projects",{keyPath:"id"})};
  req.onsuccess=()=>{const d=req.result;if(req.oldVersion===0){/* primera instalación */}resolve(d)};
  req.onerror=()=>resolve(null);
 });
 return dbPromise;
}
function readAll(database){return new Promise(resolve=>{const r=database.transaction("projects").objectStore("projects").getAll();r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>resolve([])})}
async function persistProject(){
 const database=await db();if(!database){$("saveState").textContent="No se pudo guardar";return}
 const id=activeProjectId||uid();activeProjectId=id;
 const project={id,name:$("projectName").value.trim()||"Proyecto sin nombre",lyrics:$("lyrics")?.value||"",updated:Date.now(),tracks:tracks.map(t=>({id:t.id,name:t.name,duration:t.duration,blob:t.blob,offset:t.offset||0,peaks:t.peaks||[]}))};
 await new Promise(resolve=>{const tx=database.transaction("projects","readwrite");tx.objectStore("projects").put(project);tx.oncomplete=resolve;tx.onerror=resolve});
 $("saveState").textContent="● Guardado local";return project;
}
async function loadProjects(){
 const database=await db(),list=$("projectList");if(!database){list.innerHTML='<p class="muted">Almacenamiento local no disponible.</p>';return}
 const all=await readAll(database);list.innerHTML="";
 if(!all.length){list.innerHTML='<p class="muted">Todavía no tienes proyectos guardados.</p>';return}
 all.sort((a,b)=>(b.updated||0)-(a.updated||0));
 all.forEach(p=>{
  const el=document.createElement("article");el.className="project-card";
  el.innerHTML=`<div class="project-meta"><b>${escapeHtml(p.name)}</b><small>${p.tracks?.length||0} pista(s) · ${new Date(p.updated||Date.now()).toLocaleDateString()}${p.lyrics?" · Letra guardada":""}</small></div><div class="project-buttons"><button data-act="open">ABRIR</button><button data-act="rename">RENOMBRAR</button><button data-act="delete">BORRAR</button></div>`;
  el.querySelector('[data-act="open"]').onclick=()=>openProject(p);
  el.querySelector('[data-act="rename"]').onclick=async()=>{const n=prompt("Nuevo nombre del proyecto",p.name);if(n?.trim()){p.name=n.trim();p.updated=Date.now();await putProject(p);loadProjects()}};
  el.querySelector('[data-act="delete"]').onclick=async()=>{if(confirm(`¿Borrar el proyecto "${p.name}"? Esta acción no se puede deshacer.`)){await deleteProject(p.id);loadProjects()}};
  list.appendChild(el);
 });
}
async function putProject(p){const d=await db();if(!d)return;return new Promise(r=>{const tx=d.transaction("projects","readwrite");tx.objectStore("projects").put(p);tx.oncomplete=r;tx.onerror=r})}
async function deleteProject(id){const d=await db();if(!d)return;return new Promise(r=>{const tx=d.transaction("projects","readwrite");tx.objectStore("projects").delete(id);tx.oncomplete=r;tx.onerror=r})}
function openProject(p){activeProjectId=p.id;selectedTrackId=null;tracks=(p.tracks||[]).map(t=>({...t,url:t.blob?URL.createObjectURL(t.blob):null,empty:!t.blob}));$("projectName").value=p.name||"Proyecto";$("lyrics").value=p.lyrics||"";renderTracks();openRecording();toast("Proyecto abierto · puedes continuar editando")}
async function createProject(){if(tracks.length||$("lyrics").value.trim()){if(!confirm("¿Crear otro proyecto? El proyecto actual se conserva si lo guardas."))return}activeProjectId=null;tracks=[];selectedTrackId=null;pendingTrackId=null;pendingTrackName=null;$("projectName").value="Nuevo proyecto";$("lyrics").value="";updatePlayhead(0);renderTracks();openRecording();await persistProject()}
async function exportMp3(){
 if(!tracks.some(t=>t.blob)){toast("No hay grabaciones para exportar");return}
 const btn=$("exportBtn");btn.disabled=true;btn.textContent="Preparando…";
 try{
  const AC=window.AudioContext||window.webkitAudioContext;const ctx=new AC();const decoded=[];
  for(const t of tracks)if(t.blob){decoded.push({track:t,buffer:await ctx.decodeAudioData(await t.blob.arrayBuffer())})}
  await ctx.close();
  const duration=Math.max(...decoded.map(x=>(x.track.offset||0)+x.buffer.duration));
  const rate=44100,channels=2,frames=Math.ceil(duration*rate);
  const offline=new OfflineAudioContext(channels,frames,rate);
  decoded.forEach(({track,buffer})=>{const src=offline.createBufferSource();src.buffer=buffer;src.connect(offline.destination);src.start(Math.max(0,track.offset||0))});
  const rendered=await offline.startRendering();
  if(!window.lamejs?.Mp3Encoder)throw new Error("No se pudo cargar el codificador MP3. Comprueba tu conexión a Internet y vuelve a intentar.");
  const encoder=new lamejs.Mp3Encoder(2,rate,192),left=rendered.getChannelData(0),right=rendered.getChannelData(1),block=1152,parts=[];
  const to16=x=>{const a=new Int16Array(x.length);for(let i=0;i<x.length;i++)a[i]=Math.max(-1,Math.min(1,x[i]))*32767;return a};
  for(let i=0;i<frames;i+=block){const l=to16(left.subarray(i,Math.min(i+block,frames))),r=to16(right.subarray(i,Math.min(i+block,frames)));const data=encoder.encodeBuffer(l,r);if(data.length)parts.push(new Uint8Array(data))}
  const end=encoder.flush();if(end.length)parts.push(new Uint8Array(end));
  const blob=new Blob(parts,{type:"audio/mpeg"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(($("projectName").value||"my-studio").replace(/[^a-z0-9-_]/gi,"_"))+".mp3";a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);toast("Mezcla MP3 exportada");
 }catch(e){console.error(e);toast(e.message||"No se pudo exportar MP3")}
 finally{btn.disabled=false;btn.textContent="Exportar mezcla MP3"}
}
function loadFx(){try{return JSON.parse(localStorage.getItem("myStudioFx")||"[]")}catch{return[]}}
function renderFx(){const root=$("fxPresets"),items=loadFx();root.innerHTML="";if(!items.length){root.innerHTML='<small class="hint">Todavía no has guardado efectos personalizados.</small>';return}items.forEach((fx,i)=>{const el=document.createElement("div");el.className="fx-preset";el.innerHTML=`<div><b>${escapeHtml(fx.name)}</b><small>Reverb ${fx.reverb}% · Delay ${fx.delay}% · Chorus ${fx.chorus}% · Eco ${fx.echo}%</small></div><button>Cargar</button>`;el.querySelector("button").onclick=()=>{["Reverb","Delay","Chorus","Echo"].forEach(k=>{$("custom"+k).value=fx[k.toLowerCase()];$("custom"+k).nextElementSibling.value=fx[k.toLowerCase()]+"%" });$("fxName").value=fx.name;toast("Ajustes cargados")};root.appendChild(el)})}
function saveFx(){const name=$("fxName").value.trim();if(!name){toast("Escribe un nombre para tu FX");$("fxName").focus();return}const fx={name,reverb:+$("customReverb").value,delay:+$("customDelay").value,chorus:+$("customChorus").value,echo:+$("customEcho").value};const items=loadFx();items.push(fx);localStorage.setItem("myStudioFx",JSON.stringify(items));renderFx();toast("FX personalizado guardado")}
$("startBtn").onclick=()=>{activeProjectId=null;tracks=[];selectedTrackId=null;pendingTrackId=null;pendingTrackName=null;$("projectName").value="Nuevo proyecto";$("lyrics").value="";renderTracks();openRecording()};
$("backHome").onclick=()=>showScreen("homeScreen");$("backProjects").onclick=()=>showScreen("homeScreen");
$("projectsBtn").onclick=async()=>{showScreen("projectsScreen");await loadProjects()};
$("newProjectBtn").onclick=createProject;$("navHome").onclick=()=>showScreen("homeScreen");$("navRecord").onclick=openRecording;$("navProjects").onclick=async()=>{showScreen("projectsScreen");await loadProjects()};
$("recordBtn").onclick=startRecording;
$("stopBtn").onclick=()=>{if(recorder?.state==="recording")recorder.stop();clearInterval(timerInterval);stopPlayback();$("timer").textContent=fmt(elapsed)};
$("playBtn").onclick=playTracks;
$("addTrackBtn").onclick=$("addTrackText").onclick=async()=>{if(recorder?.state==="recording"||isPlaying){toast("Detén la grabación o reproducción antes de añadir un carril");return}const lane={id:uid(),name:`Pista ${tracks.length+1}`,duration:0,blob:null,url:null,offset:currentCursorSeconds(),peaks:[],empty:true};tracks.push(lane);selectedTrackId=lane.id;pendingTrackId=lane.id;pendingTrackName=lane.name;renderTracks();await persistProject();toast("Carril añadido. Pulsa ● para grabar en él")};
$("saveBtn").onclick=async()=>{await persistProject();toast("Proyecto guardado en este dispositivo")};
$("cutBtn").onclick=cutSelected;$("deleteClipBtn").onclick=deleteSelected;$("copyBtn").onclick=copySelected;$("pasteBtn").onclick=pasteClip;
$("projectName").addEventListener("change",persistProject);$("lyrics").addEventListener("input",()=>{clearTimeout(window.lyricsSaveTimer);window.lyricsSaveTimer=setTimeout(persistProject,500)});
$("exportBtn").onclick=exportMp3;
$("monitorToggle").onchange=e=>toast(e.target.checked?"Monitorización directa activada; la toma se guarda seca":"Monitorización desactivada");
["reverb","delay","chorus","pitch","customReverb","customDelay","customChorus","customEcho"].forEach(id=>$(id).oninput=e=>e.target.nextElementSibling.value=e.target.value+"%");
$("saveFxBtn").onclick=saveFx;$("newFxBtn").onclick=()=>{$("fxName").value="";["customReverb","customDelay","customChorus","customEcho"].forEach(id=>{$(id).value=0;$(id).nextElementSibling.value="0%"})};
$("settingsBtn").onclick=()=>toast("Tus proyectos se guardan localmente en este navegador");$("projectMenu").onclick=async()=>{const n=prompt("Nombre del proyecto",$("projectName").value);if(n?.trim()){$("projectName").value=n.trim();await persistProject();toast("Nombre actualizado")}};
renderTracks();renderFx();updatePlayhead(0);
