# DF-051 · Una tarea en espera se revisa sin el candado de horas, y volver a etiquetar su issue la retoma

- **Estado:** vigente · sale de la decisión 051 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Toda tarea con `espera` (reserva, cupo o relevo) entra a lo que el reanudador puede retomar sin esperar
las horas de quietud. Orden: relevos, esperas, tandas que esperan respuestas, quietas; dentro de cada grupo, el número
más bajo. Revisar una espera es barato y no cuenta como la tarea de la corrida. Si se vuelve a etiquetar un issue cuya
única rama viva está en espera, el disparo abre una sesión que la retoma.
