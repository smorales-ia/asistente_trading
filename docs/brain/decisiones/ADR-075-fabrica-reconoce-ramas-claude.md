# ADR-075 · La fábrica reconoce sus tareas en ramas `claude/*` (cierre, disparo y aviso de recepción)

- **Fecha:** 9-nov-2026 · **Decidió:** Sergio, en la fábrica (`smorales-ia/if-ejecutiva`) · **Estado:** heredado de la
  fábrica el 17-nov-2026; vigente aquí como regla de la Software Factory instalada en este repo
- **Texto completo:** el archivo del mismo nombre en `docs/brain/decisiones/` de `smorales-ia/if-ejecutiva` (rama `dev`).
  Este resumen existe porque los agentes, skills, hooks o plantillas de la fábrica lo citan ([fabrica](../fabrica.md) §Lo heredado).

**Decisión (resumen del índice de la fábrica).** La fábrica reconoce sus tareas en ramas `claude/*` (sesión en la nube): `fabrica-cierre.yml`, `disparo.mjs` y `avance.mjs` las aceptan solo si traen `.fabrica/tareas/<id>/estado.json` con su propia rama, y sacan el número del issue de ese `id` (issue #459; extiende ADR-006, ADR-021, ADR-037 y ADR-051).

**En este repo.** Vale tal cual para la fábrica instalada aquí. Lo que nombre al proyecto de origen (su base de datos,
su orquestador, sus interfaces o sus usuarios) no aplica al Radar de Oportunidades: aquí la plataforma de datos es
Supabase y el orquestador n8n ([ADR-001](ADR-001-fabrica-supabase-dev-qa-prd.md)). Una decisión propia que lo cambie
va en un ADR nuevo de este repo, con el número siguiente a la última fila de «Decisiones de este repo» del README.
