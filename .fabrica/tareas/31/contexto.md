# Contexto · tarea 31 (solo punteros)

## Brain (INDICE)
- `docs/brain/INDICE.md` · fila «El backtest `packages/backtest`» → Spec §3 (RF-01…RF-18) y §5.3–§5.8; `packages/backtest/config/**` riesgo alto.
- `docs/brain/INDICE.md` · fila «El núcleo `packages/radar-core`» → Spec §2.2, §3.4 bloques 1–4, §5; ADR-002; RT-01.
- `docs/brain/INDICE.md` · fila «Tests» → skill `stack-app` §Tests y gate.
- ADR: `docs/brain/decisiones/ADR-002-backtest-en-typescript.md` (una sola implementación).
- RO: `docs/brain/reglas/tests.md` (tests sin red, fixtures congelados); `docs/brain/reglas/comandos.md` (antes de cualquier comando).

## Spec (`docs/_md/Radar_Especificacion_Proyecto_v1_2_0.md`, por el mapa)
- RF-07 · §3.3 · línea 270 (tabla de RF).
- RF-02 · §3.3 · línea 265 (hash del pre-registro).
- RN-12 · §5.1 · línea 398 (fin de semana).
- RN-37 · §5.7 · línea 530 (validación fin de semana).

## Skills de proyecto que aplican
- `.claude/skills/reglas-proyecto/SKILL.md` (decisiones de producto, pre-registro, scope `backtest`).
- `.claude/skills/stack-app/SKILL.md` (paquetes, tests sin red).

## Código y configuración (existen)
- `packages/radar-core/src/motor/vetos.ts` · `packages/radar-core/src/motor/vetos.test.ts`
- `packages/radar-core/src/motor/simular.ts` · `packages/radar-core/src/motor/simular.test.ts`
- `packages/radar-core/src/motor/tipos.ts` (tipo `Clase`)
- `packages/backtest/config/prereg.md` · `packages/backtest/src/prereg.ts`

## CLAUDE.md de carpeta que se cargarán
- Ninguno aplicable en `packages/` (no leído aquí); `docs/CLAUDE.md` no toca la tarea.
