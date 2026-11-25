# DF-049 · Una tanda sin requisitos de la especificación se frena en la recepción y la señal «ya respondí» no espera

- **Estado:** vigente · sale de la decisión 049 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Al cerrar la recepción de una tanda, el estado rechaza la tabla si no trae ningún requisito aparte del
bloque de integración o si nombra uno que el mapa de la especificación no tiene; la recepción deja la línea BLOQUEADO y
el aviso se la muestra al responsable (una mejora sin requisito va como tarea suelta). Una tanda detenida tras la fase
«solo specs» se retoma sin el candado de horas en cuanto llega la señal.
