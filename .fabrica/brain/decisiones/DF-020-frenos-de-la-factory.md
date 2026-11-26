# DF-020 · Frenos de la fábrica: avance en GitHub por etapa, tope de PR y reserva de archivos

- **Estado:** vigente · sale de la decisión 020 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Tras cada etapa el director commitea y sube la rama: la rama remota es el registro de la tarea. Hay un
tope de PR abiertos de la fábrica hacia la rama de integración (`frenos.tope_pr`); sin cupo, la tarea espera. Cada tarea
reserva los archivos de su spec y los que ya cambió: si dos comparten uno, gana el issue más bajo y la otra espera. Lo
calcula `scripts/fabrica/frenos.mjs` (0 = sigue, 3 = espera); una espera congela la etapa sin bloquearla.
