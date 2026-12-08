# Contexto · tarea #7 (punteros, no copias)

## Filas del INDICE (docs/brain/INDICE.md)
- Requisitos de interfaz o reglas de trading → spec-mapa (§3, §5, §13).
- El backtest `packages/backtest` → Spec §3 (RF-01…RF-18) y §5.3–§5.8; DE-12; `packages/backtest/config/**` riesgo alto.
- El núcleo `packages/radar-core` → Spec §2.2, §3.4 bloques 1–4, §5; skill `stack-app`; ADR-002; RT-01.
- Tabla, RPC, trigger o migración (`supabase/**`) → Spec §6; `docs/brain/supabase.md`; skill `plataforma-datos`.
- Dashboard `apps/dashboard` (IF-01 sin v0) → Spec §8 (§8.1, §8.2) y DE-07; skill `stack-app` §Innegociables; skill `reglas-proyecto` §Regla D y §Mensajes.
- Workflows de Actions/CI (`.github/**`) → `.github/README.md`; DF-014.
- La llave de tanda y el plan → `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md`; skill `fabrica` §Con llave.
- Un pedido en un solo PR (tanda) → Spec §16.4, §3.4; skill `fabrica` §Tanda.

## ADR y RO que aplican
- ADR-002 · El backtest se escribe en TypeScript (`docs/brain/decisiones/ADR-002-backtest-en-typescript.md`).
- ADR-001 · Ambientes dev → qa → prd (`docs/brain/decisiones/ADR-001-fabrica-supabase-dev-qa-prd.md`).
- RO: ninguna. `grep RO-` en `docs/brain/reglas/` no devolvió resultados; `reglas/tests.md` y `reglas/comandos.md` existen (no los leí en detalle).

## Tramos de la Spec (`docs/_md/Radar_Especificacion_Proyecto_v1_1_0.md`)
- §3 Tanda 1 · Backtest: línea 231, 79 líneas (incluye §3.1 a §3.5).
- §3.3 Requisitos funcionales: línea 256, 26 líneas (RF-01…RF-18 en 263–280).
- §3.4 Bloques de la tanda: línea 282, 16 líneas.
- §5.1–§5.8 Estrategias y reglas: línea 376, 180 líneas (leer por subsección si el redactor lo necesita).
- §6.2 Tablas del backtest: línea 571, 11 líneas.
- §6.4 RPC y crons: línea 600, 16 líneas.
- §8.1 y §8.2 Interfaz: líneas 695 y 710.
- §10 RNF y §11 RT: líneas 819 y 838.

## CLAUDE.md de carpeta que se cargarán
- `docs/CLAUDE.md` (si la tarea toca `docs/`).
- `.claude/hooks/CLAUDE.md` (solo si toca hooks; no aplica aquí).
