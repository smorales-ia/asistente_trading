# DF-012 · Brain que aprende solo: capturas, un bibliotecario y dos carriles de PR

- **Estado:** vigente · sale de la decisión 012 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Cada agente deja al terminar una captura JSON en `.fabrica/tareas/<issue>/aprendizajes/`; las tareas
nunca escriben la bitácora, las reglas ni un `CLAUDE.md`. Un único escritor, el bibliotecario, lleva el libro mayor
(`.fabrica/aprendizajes/registro.json`) y propone en dos carriles: registro (solo agrega bitácora y corrige datos
fechados; entra con el gate) y reglas (reglas, reglas de carpeta, agentes y hooks; PR aparte que espera el OK del
responsable, FA-03). Una lección sube por una escalera (captura, bitácora, regla, código) según cuántas veces se repite.

**Semilla del libro mayor (issue #10, versión 1.1.2; entra con el OK del responsable al mergear).** El bibliotecario
nunca crea el libro mayor de cero, así que un proyecto sin él dejaba el barrido parado para siempre. Desde la 1.1.2 lo
siembra el instalador (`scripts/fabrica/instalar.mjs`, en `nuevo` y en la actualización) solo si falta: una lección de
alcance proyecto por cada RO vigente, sin tareas, ocurrencias ni lápidas, y la marca `"semilla"` con su fecha. Un libro
que ya existe no se toca nunca, y el carril de actualización solo deja entrar un `registro.json` nuevo si es una semilla.
Para sembrarlo a mano en un PR: `node scripts/fabrica/sembrar-registro.mjs --semilla`. La tabla `## Reglas` del
[README](../README.md) numera las reglas del proyecto de origen: `cerebro.mjs comprobar` solo la cruza con el libro mayor
del proyecto de origen, no con el de los demás, donde los mismos números son otras reglas.
