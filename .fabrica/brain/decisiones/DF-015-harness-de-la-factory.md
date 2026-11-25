# DF-015 · Harness de la fábrica: agentes, director, riesgo y auto-merge

- **Estado:** vigente · sale de la decisión 015 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Una sesión «director» sigue la skill `fabrica` y lanza los agentes como subagentes, en orden: recepción →
redactor de spec → probador en rojo → constructor → probador del gate → revisores en paralelo → aprobador (hasta 3
vueltas) → revisor de riesgo → auditor ciego → PR → bibliotecario. Cada etapa deja su informe en la carpeta de la tarea;
el estado lo lleva `scripts/fabrica/estado.mjs`. Un candado impide al constructor editar los tests del probador y las
rutas fijas; la ceguera impide al auditor leer los informes. El riesgo lo calcula un script por rutas
(`scripts/fabrica/riesgo.mjs`) y el alto nunca entra solo.
