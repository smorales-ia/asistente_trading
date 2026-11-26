# DF-012 · Brain que aprende solo: capturas, un bibliotecario y dos carriles de PR

- **Estado:** vigente · sale de la decisión 012 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Cada agente deja al terminar una captura JSON en `.fabrica/tareas/<issue>/aprendizajes/`; las tareas
nunca escriben la bitácora, las reglas ni un `CLAUDE.md`. Un único escritor, el bibliotecario, lleva el libro mayor
(`.fabrica/aprendizajes/registro.json`) y propone en dos carriles: registro (solo agrega bitácora y corrige datos
fechados; entra con el gate) y reglas (reglas, reglas de carpeta, agentes y hooks; PR aparte que espera el OK del
responsable, FA-03). Una lección sube por una escalera (captura, bitácora, regla, código) según cuántas veces se repite.
