# DF-044 · Descarga de adjuntos: la sesión de la nube no puede, la baja un workflow con un pase propio

- **Estado:** vigente · sale de la decisión 044 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** La sesión de la fábrica no puede bajar los adjuntos de un repo privado y no se le da un pase propio (uno
dentro de la sesión saltaría el proxy, que la limita al repo, y al guardia). Los baja un workflow con un pase guardado
solo en un environment que corre desde la rama de producción (DF-046); la sesión los trae de la rama que deja ese
workflow.
