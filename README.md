# Radar de Oportunidades · `asistente_trading`

Sistema personal de swing trading en gráfico diario: primero un **backtest** honesto (Tanda 1) y, solo si una
estrategia aprueba fuera de muestra, un **radar** que vigila, avisa y registra (Tanda 2). El sistema nunca opera solo.

- **Especificación única y normativa:** [`docs/_md/Radar_Especificacion_Proyecto_v1_2_12.md`](docs/_md/Radar_Especificacion_Proyecto_v1_2_12.md).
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
| Spec v1.2.12 | Aprobada por Sergio el 25-nov-2026 (v1.1.0); la v1.2.0 suma su decisión del viernes del 5-dic-2026; la v1.2.1 deja solo dev y prd, sin qa (8-dic-2026); la v1.2.2 escribe el supuesto de las reuniones canceladas del FOMC (21-dic-2026, pendiente de confirmación); la v1.2.3 agrega E4 · Continuación tras pausa de volatilidad, RN-42 (23-dic-2026); la v1.2.4 retira el filtro de extensión de E2, RN-21 (decisión de Sergio del 23-dic-2026); de la v1.2.5 a la v1.2.11 (24-dic-2026): E5 · nuevo máximo o mínimo de 52 semanas, su fuera de muestra agrupado (Puerta 1: sí), el vamos a la Tanda 2 con E5 y los pendientes D-12 a D-16 resueltos; la v1.2.12 (25-dic-2026) escribe tus respuestas a la fase «solo specs» de la Tanda 2 (§4.6, ADR-017) |
| Fase 0 | Fábrica 1.1.0 instalada; GitHub configurado (environments, ruleset, auto-merge; sin `qa` desde el 8-dic-2026, ADR-004); falta la Visita 1 de Sergio (`docs/brain/visita-1.md`) |
| Tanda 1 · Backtest | Lista para partir sola con la llave `radar-tanda1-20261125` cuando el PR de arranque llegue a `main` ([plan](docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md)) |
| Tanda 2 · Radar | No iniciada (depende de la Puerta 1) |

## Archivos de origen

Los documentos de los que salió la Spec están en [`docs/_fuentes/`](docs/_fuentes/README.md) (D-00). Son historia:
si algo choca con la Spec, manda la Spec.
