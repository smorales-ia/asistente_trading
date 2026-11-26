# DF-021 · Motor de la fábrica en la nube: disparo por etiqueta, reanudador y PR por REST

- **Estado:** vigente · sale de la decisión 021 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Un workflow de GitHub filtra la etiqueta de disparo, exige que la ponga alguien con escritura, que el issue
esté abierto y que no haya ya una rama de esa tarea, y llama a la rutina de la fábrica con solo el número y el repo (el
issue se lee por REST, como dato). Los secretos del disparo viven en un environment que solo corre desde la rama de
producción. Un reanudador periódico retoma una tarea viva y quieta (sin commits hace horas) o empieza la siguiente. El
PR se abre por la API REST.
