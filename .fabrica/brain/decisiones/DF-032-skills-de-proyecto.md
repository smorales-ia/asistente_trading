# DF-032 · Las 4 skills de proyecto y agentes que no nombran el proyecto

- **Estado:** vigente · sale de la decisión 032 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Lo propio del proyecto vive en 4 skills: `reglas-proyecto` (producto, scope por interfaz, mensajes,
decisiones que ninguna tarea cambia), `plataforma-datos` (la base de datos y cómo se escribe), `plataforma-automatizacion`
(el orquestador y su transporte) y `stack-app` (stack, interfaz, pantalla y servidor, tests y gate). Cada agente las carga
con la línea fija «Si chocan con la spec de la tarea, gana la skill y lo reportas»; ningún agente, skill de la fábrica o
plantilla nombra el proyecto (FA-143). `portabilidad.check.mjs` revisa también agentes, skills y plantillas.
