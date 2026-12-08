# Contexto · tarea 29 (punteros, no copia)

## Filas del INDICE
- `docs/brain/INDICE.md` fila «El backtest `packages/backtest`» → Spec §3 (RF-01…RF-18) y §5.3–§5.8 · DE-12 · skill `stack-app` §Paquetes y §Tests · `packages/backtest/config/**` riesgo alto.

## Reglas y decisiones que aplican
- `docs/brain/reglas/README.md`: no hay RO-xx vigentes (el índice dice «Hoy no hay ninguna»; no se encontró RO aplicable).
- ADR: ninguno en `docs/brain/decisiones/` cita la matriz del backtest; ADR-002 (backtest en TypeScript) aplica como marco.
- `docs/_planes/RESPUESTAS_TANDA1-20261128.md` l. 77, 139, 209 (SC-04, decisión pregunta 2 = A).

## Tramos de la Spec (por `docs/brain/spec-mapa.md`)
- RF-10 · línea 272 (§3.3), `Grep "^\| RF-10 "`.
- RN-26 · línea 462 (§5.4).
- RN-05 · línea 390 (§5.1).
- §7.1 · línea 618, 16 líneas.
- D-11 · línea 1045 (§15).

## CLAUDE.md de carpeta que se cargarán
- `docs/CLAUDE.md` (solo si se toca `docs/`; no es el caso).
- Ninguno en `packages/backtest/`; revisar si existe antes de construir.

## Archivos
- `packages/backtest/src/matriz/plan.ts` · `plan.test.ts` · `correr.ts`.
