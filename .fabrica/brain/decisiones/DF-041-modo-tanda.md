# DF-041 · Modo tanda: fase «solo specs», bloques con estado propio y bloque PARCIAL

- **Estado:** vigente · sale de la decisión 041 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Un issue cuyo título empieza con «Tanda:» trae muchas RF en un solo PR. Primero una fase «solo specs»
(una spec por RF) y después la construcción por bloques, en el orden de la tabla «Bloques de la tanda» de la recepción.
El contrato vive en `estado.json` → `tanda` (fase, RF, bloque actual y cada bloque con su etapa, resultado, vueltas,
causa, commit y archivos). Cada bloque tiene sus 3 vueltas del aprobador; uno bloqueado queda PARCIAL con su causa y la
tanda sigue, salvo que sea un bloque base. Sin `tanda`, la tarea es la de siempre.
