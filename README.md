# Radar de Oportunidades · `asistente_trading`

Sistema personal de swing trading en gráfico diario: primero un **backtest** honesto (Tanda 1) y, solo si una
estrategia aprueba fuera de muestra, un **radar** que vigila, avisa y registra (Tanda 2). El sistema nunca opera solo.

- **Especificación única y normativa:** [`docs/_md/Radar_Especificacion_Proyecto_v1_2_15.md`](docs/_md/Radar_Especificacion_Proyecto_v1_2_15.md).
  Se lee por el mapa (`docs/brain/spec-mapa.md`), nunca entera.
- **Stack:** TypeScript · Node 22 · pnpm · Supabase (datos, auth, Edge Functions, pg_cron) · n8n (solo transporta y
  avisa) · Next.js (IF-01 la construye la fábrica; IF-02 según D-12) · TradingView (Pine v6) · OANDA · Resend ·
  Pushover · Claude API.
- **Cómo se construye:** con la Software Factory de `smorales-ia/fabrica` (versión en `.fabrica/VERSION`; las
  siguientes llegan solas por `fabrica-actualizar.yml`), en dos tandas largas (Spec §16).
- **Modo de trabajo:** casi solo; a Sergio se le pide lo estrictamente necesario
  ([asesoría del 25-nov-2026](docs/_planes/ASESORIA_PROYECTO-CASI-SOLO-20261125.md)).
- **Independencia:** el producto se instala en otra empresa sin la fábrica (Spec §12.6).

## Estado

| Hito | Estado |
|---|---|
| Spec v1.2.15 | Aprobada por Sergio el 25-nov-2026 (v1.1.0). Desde ahí, sus decisiones se integran versión por versión: solo dev y prd, sin qa (v1.2.1, 8-dic-2026); las estrategias E4 y E5 (v1.2.3 y v1.2.5, 23 y 24-dic-2026); la Puerta 1 aprobada con E5 y el vamos a la Tanda 2 (v1.2.9, 24-dic-2026); la Tanda 3 · Ajustes del Radar (v1.2.13, 25-dic-2026); el umbral de la pausa acotado a 3 %–8 % del capital, RN-46 (v1.2.14, 29-dic-2026); las corridas del backtest por fórmula, el fuera de muestra de BTC desde 2022 y el rango ejecutable leído sobre el escalón (v1.2.15, 1-ene-2027). El historial completo está en la cabecera de la Spec |
| Fase 0 | Fábrica 1.1.0 instalada; GitHub configurado (environments, ruleset, auto-merge; sin `qa` desde el 8-dic-2026, ADR-004); falta la Visita 1 de Sergio (`docs/brain/visita-1.md`) |
| Tanda 1 · Backtest | Lista para partir sola con la llave `radar-tanda1-20261125` cuando el PR de arranque llegue a `main` ([plan](docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md)) |
| Tanda 2 · Radar | No iniciada (depende de la Puerta 1) |

## Archivos de origen

Los documentos de los que salió la Spec están en [`docs/_fuentes/`](docs/_fuentes/README.md) (D-00). Son historia:
si algo choca con la Spec, manda la Spec.
