# DF-007 · Fábrica de software en la nube

- **Estado:** vigente · sale de la decisión 007 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** El software se construye con el PC del responsable apagado: una rutina en la nube se dispara por issue o
etiqueta y un director lanza agentes con roles separados (recepción, redactor de spec, probador en rojo, constructor,
probador del gate, revisores de seguridad, código, UX y UI, aprobador con tope de 3 vueltas, revisor de riesgo y auditor
ciego). Los informes de cada etapa viven en `.fabrica/tareas/<issue>/` y viajan en el PR. La fábrica es agnóstica de la
base de datos y del orquestador: los toca por adaptadores.
