# DF-068 · La fábrica sin falsas alarmas: excepciones de gitleaks acotadas y pruebas que dan lo mismo en todo entorno

- **Estado:** vigente · sale de la decisión 068 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Una excepción nueva de gitleaks exige a la vez una sola regla, solo los informes de la fábrica y un valor
que no puede ser un token real; en el código de la app las reglas actúan igual. Las pruebas de la fábrica limpian las
variables de entorno que leen, así dan lo mismo en el PC, en la nube y en el motor de respaldo
(`scripts/fabrica/entorno.check.mjs` las relanza en los tres).
