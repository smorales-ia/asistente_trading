# DF-054 · Qué pantallas se diseñan para el teléfono lo decide el proyecto, interfaz por interfaz

- **Estado:** vigente · sale de la decisión 054 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Solo las interfaces que el proyecto declara de teléfono se diseñan primero para 375 px y se revisan a ese
ancho (FA-139); las de computador no se diseñan ni se revisan para el teléfono. El robot de capturas acepta los anchos
por ruta en su archivo de rutas, así que una interfaz de computador se fotografía solo a lo ancho de un computador. Cuáles
son unas y otras está en la skill `stack-app` del proyecto.
