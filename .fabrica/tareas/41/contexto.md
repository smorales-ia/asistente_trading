# Contexto · tarea #41 (solo punteros)

## Filas del INDICE
- `docs/brain/INDICE.md` §«Qué leer según lo que toques»: fila «El backtest `packages/backtest`» (ORIGEN de `packages/backtest/src/velas/origen.ts`; `packages/backtest/config/**` alto).
- `docs/brain/INDICE.md` §«Qué leer según lo que toques»: fila «Lo propio del proyecto dentro de la fábrica (`factory.config.json`, las 4 skills)» (alto y bajo candado).
- `docs/brain/INDICE.md` §«Qué leer según lo que toques»: fila «La fábrica instalada aquí» (FA-150: regenerar manifiesto si se toca un archivo de la fábrica).

## ADR y RO
- Sin ADR propio del cambio. Pertinentes: DE-12 y RT-12 (corridas completas fuera de la nube; `docs/brain/INDICE.md` fila backtest).
- RO: `docs/brain/reglas/corrida.md` (RO-01, RO-02) — solo contexto del backtest; no aplica a un cambio de riesgo.
- Fábrica: FA-03 (`.fabrica/brain/reglas.md`), FA-150.

## Tramos de la Spec
- Ninguno. El pedido no cita RF/RN ni §. Si el redactor necesita la regla del backtest: Spec §3 (IF-01) por el mapa `docs/brain/spec-mapa.md`.

## Archivos y reglas de carpeta
- Sin `CLAUDE.md` de carpeta que cambie por el pedido (`.claude/hooks/CLAUDE.md` solo si el candado lo toca).
- Candado: `.claude/hooks/candado.mjs` tabla `FIJAS` (`factory.config.json`, línea 114).
