# Contexto · tarea 133 (solo punteros)

## Filas del INDICE (docs/brain/INDICE.md)
- Spec y reglas de trading: fila «Requisitos de cualquier interfaz o regla de trading» → spec-mapa, §4 (IF-02), §5, §13, §15.
- Tablas, RPC, triggers, RLS, migraciones: fila «Una tabla, una RPC…» → Spec §6, `docs/brain/supabase.md`, skill `plataforma-datos`.
- Dashboard: fila «El dashboard apps/dashboard» → Spec §8 (§8.1, §8.3), skill `stack-app` §Innegociables, skill `reglas-proyecto` §Regla D y §Mensajes.
- n8n, Resend, Pushover: fila «Un workflow de n8n…» → Spec §9, §7.4, skill `plataforma-automatizacion`.
- TradingView, Pine, `ingest`, OANDA: fila «TradingView, Pine…» → Spec §7.2, §7.3, §7.5, DE-05, RT-05, RT-06; `pine/**` e `ingest/**` son riesgo alto.
- Claude API: fila «Claude API…» → Spec §7.8, RT-07, RN-40.
- Un pedido grande en un solo PR: fila «Un pedido grande…» → Spec §16.4, §4.5, DF-041.
- Variables y secretos: fila «Variables, secretos…» → `docs/brain/ambientes.md`, ADR-004.
- Tests: fila «Tests» → skill `stack-app` §Tests y gate.
- Llave de tanda (no aplica aquí): fila «La llave de tanda…» → skill `fabrica` §Con llave. Esta tarea no tiene llave.

## ADR y RO que aplican
- ADR-016 · Después de la Puerta 1 → `docs/brain/decisiones/ADR-016-despues-de-la-puerta-1.md` (Tanda 2 con E5; RF-14 pendiente).
- ADR-012 · E5 nuevo máximo de 52 semanas → `docs/brain/decisiones/ADR-012-e5-nuevo-maximo-de-52-semanas.md`.
- ADR-004 · Dos ambientes dev y prd → `docs/brain/decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md`.
- ADR-003 · Despertador Supabase y n8n → `docs/brain/decisiones/ADR-003-despertador-supabase-n8n.md` (la tarea lo toca solo si la spec lo pide).
- RO: ninguna RO aplica a IF-02. Las RO-01 y RO-02 son de la corrida del backtest (`docs/brain/reglas/corrida.md`).

## Tramos de la Spec (v1.2.9, `docs/_md/Radar_Especificacion_Proyecto_v1_2_9.md`)
- §4 (Tanda 2, IF-02): línea 337, 66 líneas.
- §4.3 (RF-20 a RF-39): líneas 359 a 378 (una fila por RF).
- §4.5 (bloques de la tanda): línea 386, 17 líneas.
- §3.6 (Puerta 1): línea 318, 19 líneas.
- §16.4 (texto de los issues de tanda): línea 1286, 30 líneas.
- §15 (D-02, D-12, D-13): líneas 1155, 1165 y 1166.
- RN-43: §5.2 (línea 513) y §5.7 (línea 650).

## CLAUDE.md de carpeta que se cargan
- `CLAUDE.md` raíz (ya cargado, `omitClaudeMd` no aplica aquí).
- `docs/CLAUDE.md` (reglas de la Spec y de la bitácora).
- Ninguno para `apps/`, `supabase/` ni `packages/` que el mapa confirme; no se verificó si existe.
