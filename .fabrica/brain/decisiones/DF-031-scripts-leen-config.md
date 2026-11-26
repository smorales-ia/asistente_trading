# DF-031 · Scripts, workflows y hooks de la fábrica leen la config; la portabilidad se prueba en el gate

- **Estado:** vigente · sale de la decisión 031 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Cada script lee la config del repo donde vive (nunca la de la carpeta que revisa: una tarea no elige su
config); si es inválida, el script falla y el riesgo responde «alto». Los verificadores del brain leen la del repo que
revisan. Lo del proyecto que vive en una carpeta de la fábrica se declara en `deriva` del manifiesto y no viaja.
`scripts/fabrica/portabilidad.check.mjs` busca en el gate las palabras propias del proyecto en el código de la fábrica y
espera cero, salvo excepciones con motivo.
