# DF-020 · Frenos de la fábrica: avance en GitHub por etapa, tope de PR y reserva de archivos

- **Estado:** vigente · sale de la decisión 020 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Tras cada etapa el director commitea y sube la rama: la rama remota es el registro de la tarea. Hay un
tope de PR abiertos de la fábrica hacia la rama de integración (`frenos.tope_pr`); sin cupo, la tarea espera. Cada tarea
reserva los archivos de su spec y los que ya cambió: si dos comparten uno, gana el issue más bajo y la otra espera. Lo
calcula `scripts/fabrica/frenos.mjs` (0 = sigue, 3 = espera); una espera congela la etapa sin bloquearla.

**Enmienda (14-dic-2026, versión 1.1.12, caso #1129): el informe idéntico de un revisor en otra vuelta.** Como un clon
nuevo le pone hora de ahora a todo, `estado.mjs` rechaza como «de una pasada anterior» un informe commiteado y sin
cambios. Pero un revisor que aprueba dos vueltas sin hallazgos escribe el mismo JSON, y eso bloqueaba una tarea sana. Un
`05-rev-<x>.json` igual al commiteado vale si tiene hora de esta etapa y el revisor dejó su captura de esa vuelta,
`aprendizajes/05-revisor-<x>[-bloque<k>]-vuelta<K>[-<sufijo>].json`, nueva y sin commitear. Los demás informes siguen con
la regla de siempre. Se descartó un campo `vuelta` en el informe: los agentes se cargan desde la rama de producción
(exigirlo rechazaría todo hasta promoverlos) y `desbloquear` vuelve la cuenta a 1 (un informe viejo pasaría por nuevo).
