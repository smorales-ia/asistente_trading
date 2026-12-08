# Contexto · tarea 46 (solo punteros)

## Filas del INDICE (docs/brain/INDICE.md)
- «El backtest `packages/backtest` (descargas, matriz, informe, pre-registro)» → Spec §3 (RF-01…RF-18) y §5.3–§5.8 · DE-12 · skill `stack-app` §Paquetes y §Tests · `packages/backtest/config/**` riesgo alto (no se toca).
- «Factory en la nube» no aplica al diff; «Tests» → skill `stack-app` §Tests y gate.

## ADR y RO que aplican
- ADR-002 `docs/brain/decisiones/ADR-002-backtest-en-typescript.md` (backtest en TypeScript, una sola implementación).
- Reglas RO-xx: ninguna específica de descargas o de tests (`docs/brain/reglas/` tiene `README.md`, `comandos.md`, `tests.md` sin RO aplicable).
- Decisión de la Spec: DE-12 (`docs/_md/Radar_Especificacion_Proyecto_v1_2_0.md`, línea 168).

## Tramos de la Spec (mapa docs/brain/spec-mapa.md)
- RF-03 · línea 266 (§3.3, sección en 257, 26 líneas).
- §7.1 fila Yahoo · línea 623 (tabla desde 619, 16 líneas).
- D-11 · línea 1046 (§15).
- RT-12 · línea 854 (§11).
- RN-25 · línea 459 (§5, pre-registro).

## Archivos de código probables (punteros)
- `packages/backtest/src/datos/yahoo.ts`, `http.ts`, `descargar.ts` y sus tests `yahoo.test.ts`, `http.test.ts`, `descargar.test.ts`.

## CLAUDE.md de carpeta que se cargarán
- `CLAUDE.md` raíz (siempre).
- `docs/CLAUDE.md` no aplica al diff (no toca `docs/`).
- No hay `CLAUDE.md` en `packages/backtest/` consultado en esta recepción.
