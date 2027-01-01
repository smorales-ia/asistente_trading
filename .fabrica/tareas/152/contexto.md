# Contexto · Tanda C (#152) · solo punteros

## Filas del INDICE
- `docs/brain/INDICE.md` → «Un pedido grande en un solo PR (issue «Tanda:», fase «solo specs», bloques)» · «Requisitos de cualquier interfaz» (spec-mapa) · «Una tabla, una RPC, un trigger…» (`supabase/**`) · «Un workflow de n8n…» · «TradingView, Pine, el webhook ingest» · «Claude API» · «El dashboard apps/dashboard» · «El núcleo packages/radar-core».

## ADR y RO
- ADR-017 `docs/brain/decisiones/ADR-017-respuestas-de-la-tanda-2-despues-de-partir.md` (respuestas de §4.6 mandan; lista de ajustes).
- ADR-003 `docs/brain/decisiones/ADR-003-despertador-supabase-n8n.md` (n8n solo transporta; aplica a RF-31, RF-37).
- ADR-002 `docs/brain/decisiones/ADR-002-backtest-en-typescript.md` (un solo motor, radar-core).
- RO: ninguna de `docs/brain/reglas/` aplica directamente (`corrida.md` RO-01/RO-02 es de backtest).

## Tramos de la Spec (`docs/_md/Radar_Especificacion_Proyecto_v1_2_14.md`)
- §4.7 Tanda 3 · línea 647, 55 líneas (alcance, reglas, guía, bloques).
- §4.6 Respuestas de la Tanda 2 · línea 414, 233 líneas (manda sobre §4.7).
- §4.3 Requisitos funcionales (RF-20…RF-37) · línea 368, 25 líneas.
- §4.5 Bloques de la tanda · línea 399, 15 líneas.
- §5.7 RN-46 · línea 958.
- §16.4 Texto de los issues de tanda · línea 1597, 45 líneas.

## Skills de proyecto que aplican
- `.claude/skills/reglas-proyecto/SKILL.md`, `.claude/skills/plataforma-datos/SKILL.md`, `.claude/skills/plataforma-automatizacion/SKILL.md`, `.claude/skills/stack-app/SKILL.md`.

## CLAUDE.md de carpeta que se cargarán
- `docs/CLAUDE.md` (si la tarea toca `docs/`; la Spec no se cambia aquí).
- `.claude/hooks/CLAUDE.md` no aplica salvo que se toque `.claude/`.
