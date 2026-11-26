# DF-028 · Portabilidad: lo propio del proyecto en `factory.config.json` y en 4 skills de nombre fijo

- **Estado:** vigente · sale de la decisión 028 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Un solo archivo en la raíz, `factory.config.json`, guarda lo propio del proyecto: repo, ramas, commits,
interfaces con su scope, plataformas, etiquetas, frenos, pasos del gate y rutas del brain y la especificación. Lo lee
`scripts/fabrica/config.mjs`; sus valores por defecto son los del proyecto de origen y una config inválida hace fallar
al script. Lo propio que necesita un agente va en 4 skills de nombre fijo (`reglas-proyecto`, `plataforma-datos`,
`plataforma-automatizacion`, `stack-app`; DF-032). Las reglas de la fábrica son FA-nn y sus decisiones DF-nnn, en
`.fabrica/brain/`; la regla del proyecto que pasa a la fábrica deja su lápida («pasó a FA-yy»). Cambiar la config pide el
OK del responsable.
