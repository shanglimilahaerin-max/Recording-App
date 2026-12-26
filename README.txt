MY STUDIO — ACTUALIZACIÓN MULTIPISTA

CONTENIDO
- index.html, app.js, style.css
- icon.svg (icono rosa con micrófono-corazón)
- README.txt

NOVEDADES
- Campo de letra dentro de Recording; se guarda automáticamente con cada proyecto.
- Biblioteca de varios proyectos: abrir, renombrar y borrar.
- Cada grabación crea una toma nueva e independiente; las anteriores no se sobrescriben.
- La nueva toma comienza en la posición del cursor de reproducción.
- Pistas con nombre editable y desplazamiento horizontal.
- Exportación de mezcla completa a MP3 estéreo mediante lamejs.
- Las tomas se capturan desde el micrófono sin insertar efectos; FX empiezan en cero y no se imprimen en la grabación.
- Se conserva la interfaz, forma de onda, monitorización, controles y presets FX existentes.

INSTALACIÓN DESDE ANDROID
1. Descarga y descomprime mystudio-update.zip.
2. Abre tu repositorio de GitHub en Chrome.
3. Entra en cada archivo index.html, app.js y style.css; usa Editar (icono lápiz) o Add file > Upload files para reemplazarlos.
4. Sube también icon.svg. Puedes subir los cuatro archivos juntos desde Upload files y confirmar Commit changes.
5. No borres otros archivos del repositorio que no estén en este paquete.
6. Espera a que GitHub Pages termine de publicar. Abre la URL HTTPS y recarga la página.

IMPORTANTE SOBRE TUS DATOS
- La biblioteca de proyectos se guarda en IndexedDB del navegador y dispositivo. No se sincroniza automáticamente con GitHub ni con otros teléfonos.
- Esta versión conserva el formato de almacenamiento anterior de MyStudioDB y actualiza la base de datos sin borrar el almacén existente. El proyecto anterior guardado con id "current" seguirá apareciendo.
- Antes de borrar datos del navegador, exporta las mezclas importantes.
- MP3 usa la biblioteca lamejs desde CDN; para exportar MP3 el dispositivo necesita conexión a Internet. La grabación y edición local no dependen de ese codificador.
- MP3 es una mezcla estéreo renderizada de todas las pistas y sus posiciones. No aplica los presets FX; los efectos se mantienen apagados/no destructivos.
- El cursor de edición visible sigue limitado a una ventana de 40 segundos; arrastra el cursor para definir dónde empieza la toma nueva.
- El acceso al micrófono requiere permiso del navegador y HTTPS (GitHub Pages).


Cursor y edición de tiempo
- Toca o arrastra la regla de tiempo para mover el cursor rosa. También puedes arrastrar directamente la línea rosa.
- Al reproducir, el cursor avanza en tiempo real. La reproducción comienza desde la posición actual del cursor y respeta las posiciones de las pistas.
- Al grabar, el cursor avanza junto con la toma. Las nuevas tomas comienzan en la posición donde estaba el cursor al iniciar la grabación.
- La línea de tiempo visible representa 40 segundos; el cursor se mantiene dentro de esa escala visual.


HERRAMIENTAS DE EDICIÓN
- Selecciona una pista desde el botón Seleccionar o tocando su forma de onda.
- Coloca el cursor dentro de la pista y pulsa Cortar para dividirla en dos clips en ese punto.
- Eliminar quita la pista seleccionada.
- Copiar conserva una copia temporal de la pista seleccionada.
- Mueve el cursor y pulsa Pegar para insertar otra copia en esa posición.
- Detén la grabación o reproducción antes de editar.
