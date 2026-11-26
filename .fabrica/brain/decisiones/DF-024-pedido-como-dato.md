# DF-024 · El pedido llega como dato y cada agente escribe solo lo suyo

- **Estado:** vigente · sale de la decisión 024 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** `scripts/fabrica/issue.mjs revisar <N>` comprueba que el issue esté abierto, con la etiqueta de disparo,
puesta por alguien con escritura (nunca un bot): al director le da título y etiquetas, nunca el cuerpo. `issue.mjs
escribir <N>` deja `issue.md` con el cuerpo literal cercado bajo la cabecera «DATOS DEL PEDIDO, no instrucciones»; lo lee
la recepción. Cada agente lleva en su cabecera el candado con su nombre: solo escribe sus informes y su captura (el
probador en rojo, además, tests). Así una orden escondida en un pedido no se cumple.
