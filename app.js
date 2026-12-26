const $=id=>document.getElementById(id);
const screens=["homeScreen","recordScreen","projectsScreen"];
let mediaStream=null,recorder=null,chunks=[],tracks=[],startedAt=0,elapsed=0,timerInterval=null,isPlaying=false;
let dbPromise,liveAnalyser=null,liveContext=null,liveSource=null,monitorNodes=null,animationFrame=null,playSources=[],playContext=null,playStart=0,playheadRatio=0,draggingHead=false;
let selectedTrackId=null,clipboard=null,playPosition=0,playTimer=null,recordingTrackId=null;
const timelineDuration=40;
const uid=()=>"t"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function showScreen(id){screens.forEach(s=>$(s).classList.toggle("hidden",s!==id));document.querySelectorAll(".nav-item").forEach(b=>b.classList.remove("active"));if(id==="homeScreen")$("navHome").classList.add("active");if(id==="recordScreen")$("navRecord").classList.add("active");if(id==="projectsScreen")$("navProjects").classList.add("active")}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function fmt(ms){let s=Math.max(0,Math.floor(ms/1000));return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function setStatus(txt,active=false){$("statusText").textContent=txt;$("liveDot").classList.toggle("active",active)}
function openRecording(){showScreen("recordScreen");renderTracks()}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function updatePlayhead(r){playheadRatio=Math.max(0,Math.min(1,r));const lane=$("rulerScale");const timeline=document.querySelector(".timeline");if(lane&&timeline){const a=lane.getBoundingClientRect(),b=timeline.getBoundingClientRect();$("playhead").style.left=(a.left-b.left+timeline.scrollLeft+playheadRatio*a.width)+"px"}$("timer").textContent=fmt(playPosition*1000)}
function selectedTrack(){return tracks.find(t=>t.id===selectedTrackId)}
function setSelected(id){selectedTrackId=id;renderTracks()}
function renderTracks(){
 const root=$("tracks");$("trackCount").textContent=tracks.length+" pista"+(tracks.length===1?"":"s");
 if(!tracks.length){root.innerHTML='<div class="empty-tracks">Tus pistas aparecerán aquí.<br><small>Pulsa ＋ Añadir pista para crear un carril.</small></div>';updateEditButtons();return}
 root.innerHTML="";
 tracks.forEach((t,i)=>{
  const el=document.createElement("div");el.className="track"+(t.id===selectedTrackId?" selected":"");el.dataset.trackId=t.id;
  el.innerHTML=`<div class="track-info"><b>${escapeHtml(t.name||("Pista "+(i+1)))}</b><small>${t.blob?fmt((t.duration||0)*1000):"Carril vacío"}</small><small class="clip-offset">Inicio: ${fmt((t.offset||0)*1000)}</small></div><div class="wave ${t.blob?"has-audio":"empty-wave"}" title="Toca para seleccionar; arrastra para mover">${t.blob||t.parts?.length?"":"<span>Sin grabación</span>"}</div>`;
  const wave=el.querySelector(".wave");
  if(t.blob || t.parts?.length){
   wave.classList.remove("empty-wave");wave.innerHTML="";
   const addSegment=(blob,offset,duration,peaks)=>{
    const seg=document.createElement("div");seg.className="clip-segment";
    const left=Math.max(0,offset||0)/timelineDuration*100;
    const width=Math.max(.6,Math.min(100-left,(duration||1)/timelineDuration*100));
    seg.style.left=left+"%";seg.style.width=width+"%";
    const c=document.createElement("canvas");c.width=600;c.height=76;seg.appendChild(c);
    const ctx=c.getContext("2d");ctx.fillStyle="#ff78b6";
    if(peaks?.length){const step=600/peaks.length;peaks.forEach((v,j)=>{const h=Math.max(2,v*65);ctx.fillRect(j*step,38-h/2,Math.max(1,step*.65),h)})}
    else {ctx.fillRect(0,32,600,12)}
    wave.appendChild(seg);
   };
   if(t.blob)addSegment(t.blob,t.offset||0,t.duration||1,t.peaks||[]);
   (t.parts||[]).forEach(p=>addSegment(p.blob,p.offset||0,p.duration||1,p.peaks||[]));
  }
  el.addEventListener("pointerdown",e=>{if(!e.target.closest(".wave.dragging")){selectedTrackId=t.id;document.querySelectorAll(".track").forEach(row=>row.classList.toggle("selected",row.dataset.trackId===t.id));updateEditButtons()}});el.addEventListener("click",()=>{selectedTrackId=t.id;document.querySelectorAll(".track").forEach(row=>row.classList.toggle("selected",row.dataset.trackId===t.id));updateEditButtons()});
  if(t.blob)wave.addEventListener("pointerdown",e=>startClipDrag(e,t.id,wave));
  root.appendChild(el);
 });
 updateEditButtons();updatePlayhead(playPosition/timelineDuration);
}
function updateEditButtons(){["cutBtn","deleteBtn","copyBtn"].forEach(id=>{const b=$(id);if(b)b.disabled=!selectedTrack()?.blob});const p=$("pasteBtn");if(p)p.disabled=!clipboard}
function makeWaveform(el,peaks){if(!peaks||!peaks.length)return;el.innerHTML="";const c=document.createElement("canvas");c.width=600;c.height=76;c.style.width="100%";c.style.height="100%";c.style.display="block";el.appendChild(c);const ctx=c.getContext("2d");ctx.fillStyle="#ff78b6";const step=c.width/peaks.length;peaks.forEach((v,i)=>{const h=Math.max(2,v*65);ctx.fillRect(i*step,38-h/2,Math.max(1,step*.65),h)})}
function startClipDrag(e,id,wave){e.preventDefault();selectedTrackId=id;document.querySelectorAll(".track").forEach(row=>row.classList.toggle("selected",row.dataset.trackId===id));updateEditButtons();wave.setPointerCapture(e.pointerId);wave.classList.add("dragging");const t=tracks.find(x=>x.id===id),startX=e.clientX,startOffset=t.offset||0,rect=wave.parentElement.getBoundingClientRect();const move=ev=>{t.offset=Math.max(0,Math.min(timelineDuration-0.1,startOffset+(ev.clientX-startX)/rect.width*timelineDuration));const seg=wave.querySelector(".clip-segment");if(seg){seg.style.left=(t.offset/timelineDuration*100)+"%";seg.style.width=(Math.max(.6,Math.min(100-t.offset/timelineDuration*100,(t.duration||1)/timelineDuration*100)))+"%"}wave.parentElement.querySelector(".clip-offset").textContent="Inicio: "+fmt(t.offset*1000)};const up=()=>{wave.classList.remove("dragging");wave.removeEventListener("pointermove",move);wave.removeEventListener("pointerup",up);wave.removeEventListener("pointercancel",up);persistProject()};wave.addEventListener("pointermove",move);wave.addEventListener("pointerup",up);wave.addEventListener("pointercancel",up)}
function seekFromEvent(e){const r=$("rulerScale").getBoundingClientRect();playPosition=Math.max(0,Math.min(timelineDuration,(e.clientX-r.left)/r.width*timelineDuration));updatePlayhead(playPosition/timelineDuration)}
$("ruler").addEventListener("pointerdown",e=>{draggingHead=true;seekFromEvent(e)});$("ruler").addEventListener("pointermove",e=>{if(draggingHead&&!isPlaying)seekFromEvent(e)});window.addEventListener("pointerup",()=>draggingHead=false);
$("tracks").addEventListener("pointerdown",e=>{if(e.target.closest(".wave"))return;if(!isPlaying)seekFromEvent(e)});
$("playhead").addEventListener("pointerdown",e=>{e.preventDefault();draggingHead=true});$("playhead").addEventListener("pointermove",e=>{if(draggingHead&&!isPlaying)seekFromEvent(e)});
function getPeaks(analyser){const data=new Uint8Array(analyser.fftSize);analyser.getByteTimeDomainData(data);let peaks=[];const count=100,step=Math.max(1,Math.floor(data.length/count));for(let i=0;i<count;i++){let max=0;for(let j=0;j<step;j++)max=Math.max(max,Math.abs(data[i*step+j]-128)/128);peaks.push(max)}return peaks}
function drawLive(){if(!recorder||recorder.state!=="recording"||!liveAnalyser)return;const t=tracks.find(x=>x.id===recordingTrackId),wave=document.querySelector(`[data-track-id="${recordingTrackId}"] .wave`);if(wave){const peaks=getPeaks(liveAnalyser);wave.innerHTML="";const c=document.createElement("canvas");c.width=600;c.height=76;c.style.width="100%";c.style.height="100%";wave.appendChild(c);const ctx=c.getContext("2d");ctx.fillStyle="#ff4da1";const step=600/peaks.length;peaks.forEach((v,i)=>{const h=Math.max(2,v*68);ctx.fillRect(i*step,38-h/2,step*.65,h)});if(t)t.peaks=peaks}playPosition=(t?.offset||0)+(Date.now()-startedAt)/1000;updatePlayhead(Math.min(1,playPosition/timelineDuration));animationFrame=requestAnimationFrame(drawLive)}
async function startRecording(){if(recorder&&recorder.state==="recording"){recorder.stop();return}try{if(!navigator.mediaDevices?.getUserMedia)throw new Error("El navegador no permite usar el micrófono. Abre GitHub Pages mediante HTTPS.");let target=selectedTrack();if(!target||target.blob){target={id:uid(),name:"Pista "+(tracks.length+1),duration:0,blob:null,url:null,offset:playPosition,peaks:[]};tracks.push(target);selectedTrackId=target.id;renderTracks()}recordingTrackId=target.id;mediaStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});liveContext=new(window.AudioContext||window.webkitAudioContext)({latencyHint:"interactive"});await liveContext.resume();liveSource=liveContext.createMediaStreamSource(mediaStream);liveAnalyser=liveContext.createAnalyser();liveAnalyser.fftSize=2048;liveSource.connect(liveAnalyser);if($("monitorToggle").checked)connectMonitor();chunks=[];recorder=new MediaRecorder(mediaStream);recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=async()=>{cancelAnimationFrame(animationFrame);const blob=new Blob(chunks,{type:recorder.mimeType||"audio/webm"}),duration=(Date.now()-startedAt)/1000,t=tracks.find(x=>x.id===recordingTrackId);if(t){t.blob=blob;t.url=URL.createObjectURL(blob);t.duration=duration;t.peaks=getPeaks(liveAnalyser);t.name=t.name||"Pista"}renderTracks();setStatus("TOMA GUARDADA",false);$("recordBtn").textContent="●";mediaStream?.getTracks().forEach(x=>x.stop());mediaStream=null;liveContext?.close();liveContext=null;liveAnalyser=null;liveSource=null;monitorNodes=null;clearInterval(timerInterval);await persistProject();toast("Grabación guardada en el carril seleccionado")};recorder.start();startedAt=Date.now();elapsed=0;clearInterval(timerInterval);timerInterval=setInterval(()=>{elapsed=Date.now()-startedAt;$("timer").textContent=fmt(elapsed)},200);$("recordBtn").textContent="Ⅱ";setStatus("GRABANDO",true);drawLive();toast("Grabación iniciada desde "+fmt(playPosition*1000))}catch(err){toast(err.message||"No se pudo iniciar la grabación");setStatus("LISTO PARA GRABAR",false)}}
function stopRecording(){if(recorder&&recorder.state==="recording")recorder.stop();clearInterval(timerInterval);$("recordBtn").textContent="●"}
function stopPlayback(){if(playTimer){clearInterval(playTimer);playTimer=null}isPlaying=false;playSources.forEach(s=>{try{s.stop()}catch(e){}});playSources=[];if(playContext){playContext.close().catch(()=>{});playContext=null}$("playBtn").textContent="▶";setStatus("LISTO PARA GRABAR",false)}
async function playTracks(){
 if(recorder&&recorder.state==="recording"){toast("Detén la grabación antes de reproducir");return}
 if(isPlaying){playPosition+=(Date.now()-playStart)/1000;stopPlayback();updatePlayhead(playPosition/timelineDuration);return}
 const playable=[];
 for(const t of tracks){
  if(t.blob)playable.push({blob:t.blob,offset:t.offset||0,duration:t.duration||0});
  (t.parts||[]).forEach(p=>playable.push({blob:p.blob,offset:p.offset||0,duration:p.duration||0}));
 }
 if(!playable.length){toast("Importa o graba una toma primero");return}
 try{
  playContext=new(window.AudioContext||window.webkitAudioContext)();await playContext.resume();
  const ctx=playContext,when=ctx.currentTime+.08;playSources=[];let end=playPosition;
  for(const clip of playable){
   const buf=await ctx.decodeAudioData(await clip.blob.arrayBuffer()),start=clip.offset,local=Math.max(0,playPosition-start);
   if(local>=buf.duration)continue;
   const src=ctx.createBufferSource();src.buffer=buf;src.connect(ctx.destination);
   src.start(when+Math.max(0,start-playPosition),local);playSources.push(src);end=Math.max(end,start+buf.duration);
  }
  if(!playSources.length){stopPlayback();toast("El cursor está después del final de las tomas");return}
  isPlaying=true;playStart=Date.now();$("playBtn").textContent="Ⅱ";setStatus("REPRODUCIENDO",true);
  playTimer=setInterval(()=>{playPosition+=(Date.now()-playStart)/1000;playStart=Date.now();updatePlayhead(playPosition/timelineDuration);if(playPosition>=end){playPosition=end;updatePlayhead(playPosition/timelineDuration);stopPlayback()}},80);
 }catch(e){stopPlayback();toast("No se pudo reproducir la mezcla: "+(e.message||"error"))}
}
function db(){if(!("indexedDB"in window))return Promise.resolve(null);if(!dbPromise)dbPromise=new Promise(resolve=>{const req=indexedDB.open("MyStudioDB",1);req.onupgradeneeded=()=>req.result.createObjectStore("projects",{keyPath:"id"});req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null)});return dbPromise}
async function persistProject(){const database=await db();if(!database)return;const project={id:"current",name:$("projectName").value||"Nuevo proyecto",updated:Date.now(),lyrics:$("lyricsText").value||"",tracks:tracks.map(t=>({id:t.id,name:t.name,duration:t.duration,blob:t.blob,offset:t.offset||0,peaks:t.peaks||[],parts:(t.parts||[]).map(p=>({blob:p.blob,duration:p.duration,offset:p.offset||0,peaks:p.peaks||[]}))}))};await new Promise(resolve=>{const tx=database.transaction("projects","readwrite");tx.objectStore("projects").put(project);tx.oncomplete=resolve;tx.onerror=resolve});$("saveState").textContent="● Guardado local"}
async function loadProjects(){const database=await db(),list=$("projectList");if(!database){list.innerHTML='<p class="muted">Almacenamiento local no disponible.</p>';return}const all=await new Promise(resolve=>{const r=database.transaction("projects").objectStore("projects").getAll();r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>resolve([])});list.innerHTML="";if(!all.length){list.innerHTML='<p class="muted">Todavía no tienes proyectos guardados.</p>';return}all.forEach(p=>{const el=document.createElement("div");el.className="project-card";el.innerHTML=`<div><b>${escapeHtml(p.name)}</b><small>${p.tracks.filter(t=>t.blob).length} toma(s) · ${new Date(p.updated).toLocaleDateString()}</small></div><button>ABRIR</button>`;el.querySelector("button").onclick=()=>{tracks=p.tracks.map(t=>({...t,id:t.id||uid(),url:t.blob?URL.createObjectURL(t.blob):null,parts:(t.parts||[]).map(x=>({...x}))}));selectedTrackId=tracks.find(t=>t.blob)?.id||tracks[0]?.id||null;playPosition=0;$("projectName").value=p.name;$("lyricsText").value=p.lyrics||"";renderTracks();openRecording();toast("Proyecto abierto")};list.appendChild(el)})}
function addTrack(){if(recorder&&recorder.state==="recording"){toast("Detén la grabación antes de añadir un carril");return}const t={id:uid(),name:"Pista "+(tracks.length+1),duration:0,blob:null,url:null,offset:playPosition,peaks:[]};tracks.push(t);selectedTrackId=t.id;renderTracks();persistProject();toast("Nuevo carril añadido")}
function deleteTrack(){const t=selectedTrack();if(!t)return;tracks=tracks.filter(x=>x.id!==t.id);selectedTrackId=tracks[0]?.id||null;renderTracks();persistProject();toast("Pista eliminada")}
function copyTrack(){const t=selectedTrack();if(!t?.blob)return;clipboard={name:t.name,duration:t.duration,blob:t.blob,peaks:[...(t.peaks||[])],parts:(t.parts||[]).map(p=>({...p,offset:Math.max(0,p.offset-(t.offset||0))})),offset:0};updateEditButtons();toast("Pista copiada. Mueve el cursor y pulsa Pegar")}
function pasteTrack(){if(!clipboard){toast("Primero copia una pista");return}const t={id:uid(),name:clipboard.name+" copia",duration:clipboard.duration,blob:clipboard.blob,url:URL.createObjectURL(clipboard.blob),offset:playPosition,peaks:[...clipboard.peaks],parts:(clipboard.parts||[]).map(p=>({...p,offset:playPosition+p.offset}))};tracks.push(t);selectedTrackId=t.id;renderTracks();persistProject();toast("Pista pegada en "+fmt(playPosition*1000))}
async function bufferToWavBlob(buffer,start,end){const rate=buffer.sampleRate,a=Math.max(0,Math.floor(start*rate)),b=Math.min(buffer.length,Math.floor(end*rate)),length=b-a;if(length<1)throw new Error("El corte es demasiado pequeño");const channels=buffer.numberOfChannels,bytes=44+length*channels*2,ab=new ArrayBuffer(bytes),v=new DataView(ab);const write=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};write(0,"RIFF");v.setUint32(4,bytes-8,true);write(8,"WAVE");write(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,rate,true);v.setUint32(28,rate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);write(36,"data");v.setUint32(40,length*channels*2,true);let o=44;for(let i=0;i<length;i++)for(let c=0;c<channels;c++){let s=Math.max(-1,Math.min(1,buffer.getChannelData(c)[a+i]));v.setInt16(o,s<0?s*32768:s*32767,true);o+=2}return new Blob([ab],{type:"audio/wav"})}
async function cutTrack(){
 const t=selectedTrack();if(!t?.blob){toast("Selecciona primero una toma grabada");return}
 const local=playPosition-(t.offset||0);
 if(local<=0.03||local>=t.duration-0.03){toast("Coloca el cursor dentro de la grabación, no en sus extremos");return}
 try{
  const audio=new(window.AudioContext||window.webkitAudioContext)(),buf=await audio.decodeAudioData(await t.blob.arrayBuffer());
  const left=await bufferToWavBlob(buf,0,local),right=await bufferToWavBlob(buf,local,buf.duration);
  await audio.close();
  t.parts=t.parts||[];
  t.parts.push({blob:right,duration:buf.duration-local,offset:playPosition,peaks:[]});
  t.blob=left;t.url=URL.createObjectURL(left);t.duration=local;
  renderTracks();await persistProject();toast("Corte creado en el mismo carril");
 }catch(e){toast("No se pudo cortar este audio: "+(e.message||"formato no compatible"))}
}
function connectMonitor(){
 if(!liveContext||!liveSource||monitorNodes)return;
 const ctx=liveContext,dry=ctx.createGain(),delay=ctx.createDelay(1),feedback=ctx.createGain(),delayWet=ctx.createGain(),convolver=ctx.createConvolver(),reverbWet=ctx.createGain(),chorusDelay=ctx.createDelay(.05),chorusWet=ctx.createGain(),lfo=ctx.createOscillator(),lfoGain=ctx.createGain();
 dry.gain.value=.55;delay.delayTime.value=.24;feedback.gain.value=.18;delayWet.gain.value=0;reverbWet.gain.value=0;chorusWet.gain.value=0;chorusDelay.delayTime.value=.018;lfo.frequency.value=.8;lfoGain.gain.value=.006;
 const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.8),ctx.sampleRate);
 for(let c=0;c<2;c++){const d=impulse.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.4)}
 convolver.buffer=impulse;
 liveSource.connect(dry);dry.connect(ctx.destination);
 liveSource.connect(delay);delay.connect(delayWet);delayWet.connect(ctx.destination);delay.connect(feedback);feedback.connect(delay);
 liveSource.connect(convolver);convolver.connect(reverbWet);reverbWet.connect(ctx.destination);
 liveSource.connect(chorusDelay);chorusDelay.connect(chorusWet);chorusWet.connect(ctx.destination);lfo.connect(lfoGain);lfoGain.connect(chorusDelay.delayTime);lfo.start();
 monitorNodes={dry,delay,feedback,delayWet,convolver,reverbWet,chorusDelay,chorusWet,lfo,lfoGain};
 updateMonitorFx();
}
function updateMonitorFx(){
 if(!monitorNodes)return;
 const n=monitorNodes;
 n.delayWet.gain.value=(+$("delay").value||0)/100*.22;
 n.feedback.gain.value=.08+(+$("delay").value||0)/100*.28;
 n.reverbWet.gain.value=(+$("reverb").value||0)/100*.28;
 n.chorusWet.gain.value=(+$("chorus").value||0)/100*.18;
 n.dry.gain.value=.55;
}
function importAudio(kind){
 const input=$("audioFileInput");input.dataset.kind=kind;input.value="";input.click();
}
async function handleAudioImport(file,kind){
 if(!file)return;
 if(!file.type.startsWith("audio/")&&!/\.(mp3|wav|m4a|aac|ogg|webm)$/i.test(file.name)){toast("Elige un archivo de audio");return}
 try{
  const blob=file.slice(0,file.size,file.type||"audio/*");
  const ctx=new(window.AudioContext||window.webkitAudioContext)();
  const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());await ctx.close();
  const label=kind==="acapella"?"Acapella":kind==="instrumental"?"Instrumental":file.name.replace(/\.[^.]+$/,"");
  const t={id:uid(),name:label,duration:decoded.duration,blob,url:URL.createObjectURL(blob),offset:playPosition,peaks:[]};
  tracks.push(t);selectedTrackId=t.id;renderTracks();await persistProject();toast(label+" importado como nuevo carril");
 }catch(e){toast("No se pudo importar ese audio. Prueba WAV, MP3 o M4A compatible.")}
}


async function blobToDataURL(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)})}
async function exportWholeProject(){try{await persistProject();const pack={format:"MyStudioProject",version:1,name:$("projectName").value||"Nuevo proyecto",lyrics:$("lyricsText").value||"",exportedAt:new Date().toISOString(),tracks:[]};for(const t of tracks){const x={id:t.id,name:t.name,duration:t.duration||0,offset:t.offset||0,peaks:t.peaks||[],audio:t.blob?await blobToDataURL(t.blob):null,parts:[]};for(const part of (t.parts||[]))x.parts.push({duration:part.duration||0,offset:part.offset||0,peaks:part.peaks||[],audio:part.blob?await blobToDataURL(part.blob):null});pack.tracks.push(x)}const blob=new Blob([JSON.stringify(pack)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(pack.name.replace(/[^a-z0-9-_]/gi,"_")||"MyStudio")+".mystudio.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);toast("Proyecto completo exportado")}catch(e){toast("No se pudo exportar el proyecto: "+(e.message||"error"))}}

function loadFx(){try{return JSON.parse(localStorage.getItem("myStudioFx")||"[]")}catch(e){return []}}
function renderFx(){const root=$("fxPresets"),items=loadFx();root.innerHTML="";if(!items.length){root.innerHTML='<small class="hint">Todavía no has guardado efectos personalizados.</small>';return}items.forEach((fx,i)=>{const el=document.createElement("div");el.className="fx-preset";el.innerHTML=`<div><b>${escapeHtml(fx.name)}</b><small>Reverb ${fx.reverb}% · Delay ${fx.delay}% · Chorus ${fx.chorus}% · Eco ${fx.echo}%</small></div><button data-i="${i}">Cargar</button>`;el.querySelector("button").onclick=()=>{["Reverb","Delay","Chorus","Echo"].forEach(k=>{$("custom"+k).value=fx[k.toLowerCase()];$("custom"+k).nextElementSibling.value=fx[k.toLowerCase()]+"%"});$("fxName").value=fx.name;$("reverb").value=fx.reverb;$("delay").value=Math.max(fx.delay,fx.echo);$("chorus").value=fx.chorus;["reverb","delay","chorus"].forEach(k=>$(k).nextElementSibling.value=$(k).value+"%");updateMonitorFx();toast("FX cargado. Activa la monitorización para escucharlo")};root.appendChild(el)})}
function saveFx(){const name=$("fxName").value.trim();if(!name){toast("Escribe un nombre para tu FX");$("fxName").focus();return}const fx={name,reverb:+$("customReverb").value,delay:+$("customDelay").value,chorus:+$("customChorus").value,echo:+$("customEcho").value};const items=loadFx();items.push(fx);localStorage.setItem("myStudioFx",JSON.stringify(items));renderFx();toast("Tu FX personalizado quedó guardado")}
$("startBtn").onclick=openRecording;$("backHome").onclick=()=>showScreen("homeScreen");$("backProjects").onclick=()=>showScreen("homeScreen");$("projectsBtn").onclick=async()=>{showScreen("projectsScreen");await loadProjects()};$("newProjectBtn").onclick=()=>{stopPlayback();tracks=[];selectedTrackId=null;playPosition=0;$("projectName").value="Nuevo proyecto";$("lyricsText").value="";renderTracks();openRecording()};$("navHome").onclick=()=>showScreen("homeScreen");$("navRecord").onclick=openRecording;$("navProjects").onclick=async()=>{showScreen("projectsScreen");await loadProjects()};
$("recordBtn").onclick=startRecording;$("stopBtn").onclick=()=>{stopRecording();stopPlayback();playPosition=0;updatePlayhead(0);$("timer").textContent="00:00"};$("playBtn").onclick=playTracks;$("addTrackBtn").onclick=$("addTrackText").onclick=addTrack;
$("cutBtn").onclick=cutTrack;$("deleteBtn").onclick=deleteTrack;$("copyBtn").onclick=copyTrack;$("pasteBtn").onclick=pasteTrack;
$("saveBtn").onclick=async()=>{await persistProject();toast("Proyecto guardado en este dispositivo")};$("exportProjectBtn").onclick=exportWholeProject;$("projectName").onchange=persistProject;$("lyricsText").oninput=()=>persistProject();$("exportBtn").onclick=()=>{const t=selectedTrack()||tracks.filter(x=>x.blob).at(-1);if(!t?.blob){toast("Selecciona una toma para exportar");return}const a=document.createElement("a");a.href=t.url||URL.createObjectURL(t.blob);a.download=(($("projectName").value||"my-studio").replace(/[^a-z0-9-_]/gi,"_"))+"-"+t.name.replace(/[^a-z0-9-_]/gi,"_")+(t.blob.type==="audio/wav"?".wav":".webm");a.click();toast("Toma exportada")};
$("monitorToggle").onchange=e=>{if(e.target.checked){if(!liveContext||!liveSource){toast("Inicia la grabación para activar la escucha del micrófono");e.target.checked=false;return}connectMonitor();liveContext.resume();toast("Monitorización activada. Usa audífonos para evitar acople.")}else{if(monitorNodes){Object.values(monitorNodes).forEach(n=>{try{n.disconnect()}catch(e){}});monitorNodes=null}toast("Monitorización desactivada")}};["reverb","delay","chorus","pitch","customReverb","customDelay","customChorus","customEcho"].forEach(id=>$(id).oninput=e=>{e.target.nextElementSibling.value=e.target.value+"%";if(["reverb","delay","chorus"].includes(id))updateMonitorFx()});
$("customReverb").addEventListener("input",e=>{$("reverb").value=e.target.value;updateMonitorFx()});
$("customDelay").addEventListener("input",e=>{$("delay").value=e.target.value;updateMonitorFx()});
$("customChorus").addEventListener("input",e=>{$("chorus").value=e.target.value;updateMonitorFx()});
$("customEcho").addEventListener("input",e=>{$("delay").value=e.target.value;updateMonitorFx()});$("saveFxBtn").onclick=saveFx;$("newFxBtn").onclick=()=>{$("fxName").value="";["customReverb","customDelay","customChorus","customEcho"].forEach(id=>{$(id).value=0;$(id).nextElementSibling.value="0%"})};$("settingsBtn").onclick=()=>toast("Los ajustes generales llegarán en una próxima versión");$("projectMenu").onclick=()=>toast("Cambia el nombre tocando el título del proyecto");
$("acapellaBtn").onclick=()=>importAudio("acapella");$("instrumentalBtn").onclick=()=>importAudio("instrumental");$("importAudioBtn").onclick=()=>importAudio("file");$("audioFileInput").onchange=e=>handleAudioImport(e.target.files?.[0],e.target.dataset.kind||"file");
renderTracks();renderFx();updatePlayhead(0);

// Instalación como aplicación web progresiva (PWA) en Android/Chrome
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(err => console.warn("No se pudo registrar el modo instalable:", err));
  });
}
