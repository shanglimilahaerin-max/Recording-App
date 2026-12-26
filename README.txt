MY STUDIO — CORRECCIÓN DE CURSOR, SELECCIÓN Y LETRA

INSTALACIÓN
Reemplaza index.html, app.js y style.css en GitHub Pages. No borres los datos del navegador ni el almacenamiento local.

CORRECCIONES
- Regla, cursor y carriles comparten el mismo origen de tiempo: 00:00.
- Las ondas se dibujan con su duración y desplazamiento real dentro del carril de 40 segundos.
- Tocar una pista la deja seleccionada; la selección no desaparece al reconstruir la interfaz.
- Arrastrar una toma cambia su posición sin cambiar su duración.
- Se recupera el cuadro para escribir o pegar la letra, guardado por proyecto.
- Se conserva la grabación multipista, las herramientas de cortar/eliminar/copiar/pegar, Play/Pausa/Stop, proyectos y presets FX.

NOTAS
- Los proyectos siguen guardándose localmente en IndexedDB del navegador.
- No limpies los datos del sitio al actualizar.
- Los FX siguen siendo presets guardados; el procesamiento DSP real aún no está implementado.
- La grabación requiere permiso de micrófono y HTTPS.
