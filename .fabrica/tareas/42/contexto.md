# Contexto · tarea 42 (solo punteros)

## Filas del INDICE (docs/brain/INDICE.md)
- Fila «Un workflow del producto que aún vive fuera de `.github/` (`packages/backtest/ci/*.yml`…)» — riesgo medio por juicio; `riesgo.mjs` no lo nombra.
- Fila «El backtest `packages/backtest`…» — `packages/backtest/config/**` alto; matriz y `ORIGEN`.
- Fila «Lo propio del proyecto dentro de la fábrica (`factory.config.json`, las 4 skills)» — `factory.config.json` riesgo alto y bajo candado.
- Fila «La fábrica instalada aquí» — FA-150 (regenerar manifiesto si cambia un archivo de la fábrica).

## ADR y RO que aplican
- ADR-028 (`factory.config.json` solo con OK del responsable) — cita en `.claude/hooks/candado.mjs` línea 114; el archivo del ADR no se abrió.
- RO-02 · `docs/brain/reglas/corrida.md` línea 14 (cada cosa corre donde corresponde) — da contexto a `packages/backtest/ci/`.
- RO-01 · `docs/brain/reglas/corrida.md` línea 9 (proceso largo se reanuda) — solo contexto.

## Tramos de la Spec (por el mapa)
- §16.1 `factory.config.json` propuesto: `docs/_md/Radar_Especificacion_Proyecto_v1_2_15.md`, línea 1487, 84 líneas.
- §16.2 skills de proyecto: línea 1571, 9 líneas.

## Código y config
- `factory.config.json` líneas 74–88 (`riesgo.reglas_proyecto`).
- `.claude/hooks/candado.mjs` líneas 103–120 (tabla FIJAS).
- `packages/backtest/ci/backtest-corrida.yml`, `packages/backtest/src/matriz/plan.ts` (existen; solo referencia).

## CLAUDE.md de carpeta que se cargarán
- `docs/CLAUDE.md`, `.claude/hooks/CLAUDE.md` (se leyeron como contexto en la sesión).
