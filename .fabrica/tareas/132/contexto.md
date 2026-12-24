# Contexto · tarea 132 (punteros, no copias)

## Filas del INDICE (`docs/brain/INDICE.md`)
- Requisitos de interfaz o regla de trading → `docs/brain/spec-mapa.md` (§4, §4.3, §4.5, §8.1, §8.3, §15 D-02/D-12/D-13)
- `packages/radar-core` → Spec §2.2, §3.4, §5 · `docs/brain/decisiones/ADR-002-backtest-en-typescript.md` · RT-01
- `supabase/**` (tabla, RPC, trigger, RLS, migración) → Spec §6 · `docs/brain/supabase.md` · skill `plataforma-datos`
- `apps/dashboard` → Spec §8 (§8.1, §8.3) · DE-07 · skill `stack-app` §Innegociables · skill `reglas-proyecto` §Regla D y §Mensajes
- n8n, Resend, Pushover → Spec §9 y §7.4 · skill `plataforma-automatizacion`
- TradingView, Pine, `ingest`, OANDA → Spec §7.2, §7.3, §7.5, DE-05 · RT-05, RT-06 · `pine/**` y `supabase/functions/ingest/**` riesgo alto
- Claude API → Spec §7.8 · RT-07 · RN-40
- Variables, secretos, nube → `docs/brain/ambientes.md` · `docs/brain/decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md`
- Tanda de pedido grande → Spec §16.4 · skill `fabrica` §Tanda · `.fabrica/brain/decisiones/DF-041-modo-tanda.md`
- Proceso largo, corrida → `docs/brain/reglas/corrida.md` (RO-01, RO-02) (no aplica directamente a la tanda; la descarga E5 va fuera de la nube)

## ADR y RO que aplican
- ADR-002 `docs/brain/decisiones/ADR-002-backtest-en-typescript.md` (una sola implementación)
- ADR-004 `docs/brain/decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md` (dev y prd, sin qa)
- RO-02 `docs/brain/reglas/corrida.md` (cada cosa corre donde corresponde: los fixtures E5 no se generan en la nube)
- RO-01 no aplica directo.

## Tramos de la Spec (línea inicial, líneas)
- §3.6 Puerta 1 (318, 19) · §4 (337, 66) · §4.1 (339, 6) · §4.2 (345, 10) · §4.3 (355, 25) · §4.4 (380, 6) · §4.5 (386, 17)
- §8.3 pantallas IF-02 (836, 28) · §8.4 v0 (864, 23, no aplica por D-12)
- §15 D-02 (1155) · D-12 (1165) · D-13 (1166)
- RN-43 ⚠: §5.2 (513) y §5.7 (650) según el mapa

## CLAUDE.md de carpeta que se cargarán
- `docs/CLAUDE.md` (bitácora y reglas de `docs/`; el redactor lo lee si toca `docs/`)
- `.claude/hooks/CLAUDE.md` (solo si toca hooks; no previsto)
