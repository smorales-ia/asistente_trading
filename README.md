# Radar de Oportunidades · `asistente_trading`

Sistema personal de swing trading en gráfico diario: primero un **backtest** honesto (Tanda 1) y, solo si una
estrategia aprueba fuera de muestra, un **radar** que vigila, avisa y registra (Tanda 2). El sistema nunca opera solo.

- **Especificación única y normativa:** [`docs/_md/Radar_Especificacion_Proyecto_v1_0_1.md`](docs/_md/Radar_Especificacion_Proyecto_v1_0_1.md).
  Se lee por el mapa (`docs/brain/spec-mapa.md`, cuando exista), nunca entera.
- **Stack:** TypeScript · Node 22 · pnpm · Supabase (datos, auth, Edge Functions, pg_cron) · n8n (solo transporta y
  avisa) · Next.js generado en v0.dev · TradingView (Pine v6) · OANDA · Resend · Pushover · Claude API.
- **Cómo se construye:** con la Software Factory de `smorales-ia/if-ejecutiva`, en dos tandas (Spec §16).
- **Independencia:** el producto se instala en otra empresa sin la fábrica (Spec §12.6).

## Estado

| Hito | Estado |
|---|---|
| Spec v1.0.1 | Redactada el 17-nov-2026 (v1.0.1: ambientes dev → qa → prd con los proyectos Supabase `iapro-dev` e `iapro-qa`); pendiente de aprobación de Sergio |
| Fase 0 (instalar la fábrica, cuentas, pre-registro) | En curso: fábrica 1.0.0 instalada y configurada para Supabase (`docs/brain/fabrica.md`); faltan los botones de Sergio (`docs/brain/supabase.md` §Lo que hace Sergio) y el pre-registro (Spec §16.3) |
| Tanda 1 · Backtest | No iniciada |
| Tanda 2 · Radar | No iniciada (depende de la Puerta 1) |

## Archivos de origen

`plan-backtest-v2.md`, `stack-backtest.md`, `stack-radar.md`, los cuatro HTML y `chat_inicio.txt` son los documentos
de los que salió la Spec. Siguen en la raíz hasta que Sergio apruebe la Spec; después pasan a `docs/_fuentes/`
(Spec §15 D-00). Si algo choca con la Spec, manda la Spec.
