MY STUDIO — ACTUALIZACIÓN DE COVERS Y MONITORIZACIÓN

INSTALACIÓN
Reemplaza index.html, app.js y style.css en GitHub Pages. No borres el almacenamiento del navegador ni los datos del sitio.

CONSERVADO
- Proyectos locales en IndexedDB y presets FX.
- Carriles, cursor, selección, cortar, eliminar, copiar y pegar.
- Grabación con micrófono, reproducción y transporte.
- Letra por proyecto y herramientas existentes de la versión base.

NUEVO
- Cortar conserva las dos partes dentro del mismo carril.
- Importar Acapella, Instrumental o un archivo de audio crea un carril nuevo desde la posición del cursor.
- Monitorización de micrófono en vivo con mezcla seca y efectos básicos de reverb, delay/eco y chorus.
- La grabación se mantiene seca; los efectos son para escuchar la monitorización, no se imprimen en la toma.

AUDIO Y AUDÍFONOS
- Conecta los audífonos al teléfono ANTES de activar “Escuchar micrófono”.
- Android/navegador decide la salida de audio. La app no puede forzar todos los modelos de audífonos a usar una salida específica.
- Se recomienda audífono con cable o USB-C para menor latencia. Bluetooth puede tener retraso.
- Si escuchas acople, silbido o distorsión, desactiva la monitorización y baja el volumen del teléfono.
- La grabación depende también de la calidad del micrófono, el nivel de entrada y el navegador; no se puede garantizar ausencia total de clipping.
- Reverb, delay/eco y chorus son efectos de monitorización. El control Pitch no realiza cambio real de tono en esta versión.
- Los FX guardados pueden cargarse al control de monitorización; la escucha de efectos requiere activar monitorización mientras grabas.

FORMATOS
- Los archivos importados deben ser audio compatible con el decodificador del navegador. WAV y MP3 suelen ser opciones más compatibles; algunos M4A/OGG dependen del dispositivo.
- Importar requiere que el navegador pueda decodificar el archivo.
- Los proyectos y audios se guardan localmente en este dispositivo. No se sincronizan con GitHub ni entre dispositivos.


INSTALAR EN ANDROID (PWA)
1. Publica todos los archivos y la carpeta icons en la raíz de GitHub Pages.
2. Abre la dirección HTTPS de My Studio en Google Chrome (no en la vista previa de GitHub).
3. Espera unos segundos y recarga la página una vez.
4. Abre el menú ⋮ de Chrome y elige “Instalar aplicación” o “Añadir a pantalla principal”.
5. Confirma. El icono My Studio aparecerá en la pantalla de inicio.

La instalación PWA requiere HTTPS y que manifest.webmanifest, service-worker.js e icons estén publicados en la raíz del sitio. La primera carga necesita internet; algunas funciones de audio y la importación/decodificación siguen dependiendo del soporte del navegador.


ACTUALIZACIÓN DE CONSERVACIÓN
- La selección de carril queda activa al tocar la fila.
- Regla, cursor y zona de onda comparten el mismo origen temporal (00:00).
- Guardar proyecto conserva audio y letra en el almacenamiento local.
- Exportar proyecto descarga un archivo .mystudio.json con las pistas, fragmentos y letra incluidos.
- Al actualizar GitHub Pages, reemplaza también service-worker.js para renovar la caché.
