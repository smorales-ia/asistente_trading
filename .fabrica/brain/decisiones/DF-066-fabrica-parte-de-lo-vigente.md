# DF-066 · La fábrica parte de lo vigente: plantillas desde la rama de integración sin borrados fuera de alcance, y PR al día

- **Estado:** vigente · sale de la decisión 066 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** `rutas.plantillas_produccion` de la config dice qué carpetas son copias de valores que viven en
producción. Una versión nueva parte de la más alta que hay en la rama de integración (`base-vigente.mjs vigente <ruta>`),
nunca de una copia local; el alcance nombra cada elemento que se quita y CE4 rechaza los borrados fuera de alcance. Un
workflow marca el PR que choca con la rama de integración y, con la etiqueta de actualizar, lo mezcla y relanza el gate.
