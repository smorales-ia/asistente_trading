# DF-038 · Robot de capturas: fotos a lo ancho de un teléfono y de un computador en cada PR con pantallas

- **Estado:** vigente · sale de la decisión 038 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Un workflow corre en cada PR a la rama de integración que toca pantallas: arma la app con el código del PR
contra la base de pruebas, abre el navegador que trae la imagen del CI por su protocolo de depuración (sin dependencias
nuevas), fotografía cada ruta declarada a los anchos que pide y mide automáticamente desbordes y blancos de toque. Las
fotos quedan como artefacto y un comentario del PR las resume; el revisor de UI las mira. La entrada a la app la resuelve
un adaptador por plataforma de autenticación.
