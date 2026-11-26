# DF-069 · Dos orquestadores en paralelo durante una migración

- **Estado:** vigente · sale de la decisión 069 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Mientras dura la migración de un orquestador a otro, los dos conviven y los dos solo transportan
(DF-001). El nuevo tiene una instancia de pruebas (la única que alcanza la fábrica) y una de producción que cambia solo
por GitHub Actions al llegar a la rama de producción; un interruptor por flujo elige cuál atiende. Los archivos que se
aplican en producción al mergear van en riesgo alto; los de pruebas, en bajo.
