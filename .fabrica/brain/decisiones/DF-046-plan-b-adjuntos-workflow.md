# DF-046 · Plan B de los adjuntos: un workflow los deja en una rama propia del issue

- **Estado:** vigente · sale de la decisión 046 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Al recibir un issue la etiqueta de disparo, en paralelo con el disparo, el workflow `fabrica-adjuntos`
revisa el issue igual que el disparo, baja los adjuntos con su pase y los sube a una rama propia del issue (sin adjuntos
no sube nada). También corre a mano con el número, para cuando la sesión dijo que no llegaron. La sesión los trae con
`adjuntos-rama.mjs traer <N>` y los convierte con `--desde`. El pase lo crea el responsable.
