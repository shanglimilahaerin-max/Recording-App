MY STUDIO — SELECCIÓN DE PISTAS Y TRANSPORTE

INSTALACIÓN
Reemplaza index.html, app.js y style.css en tu repositorio GitHub Pages. No borres el almacenamiento del navegador.

CAMBIOS
- Tocar una fila/carril la selecciona y la resalta.
- Cortar divide la toma seleccionada en la posición del cursor. El corte se convierte a WAV para que ambas partes sean editables.
- Eliminar quita únicamente el carril seleccionado.
- Copiar conserva temporalmente la toma seleccionada.
- Pegar crea una copia desde la posición actual del cursor.
- Añadir pista crea un carril vacío real. Al seleccionarlo y grabar, la toma se guarda en ese carril.
- Play reproduce desde el cursor y sincroniza los carriles por su posición.
- Pausa detiene temporalmente y conserva la posición; volver a Play continúa desde allí.
- Stop detiene y devuelve el cursor al inicio.
- Se conserva IndexedDB MyStudioDB y el almacenamiento de presets FX.

LIMITACIONES
- La edición de corte necesita que el navegador pueda decodificar el audio grabado. Los segmentos cortados se guardan como WAV.
- Copiar/Pegar mantiene una copia temporal mientras la página permanece abierta.
- Los proyectos se guardan localmente en el navegador/dispositivo; no se sincronizan entre dispositivos.
- Los presets FX se guardan, pero el procesamiento DSP real de efectos de monitorización aún no está implementado.
- El micrófono requiere permiso y HTTPS.
