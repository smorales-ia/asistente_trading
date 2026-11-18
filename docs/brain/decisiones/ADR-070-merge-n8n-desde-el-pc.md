# ADR-070 · Claude puede mergear a `dev` los PR del plan n8n desde el PC de Sergio, con la guardia comprobando en GitHub que están en verde y no tocan las reglas de la fábrica

- **Fecha:** 7-nov-2026 · **Decidió:** Sergio, en la fábrica (`smorales-ia/if-ejecutiva`) · **Estado:** heredado de la
  fábrica el 17-nov-2026; vigente aquí como regla de la Software Factory instalada en este repo
- **Texto completo:** el archivo del mismo nombre en `docs/brain/decisiones/` de `smorales-ia/if-ejecutiva` (rama `dev`).
  Este resumen existe porque los agentes, skills, hooks o plantillas de la fábrica lo citan ([fabrica](../fabrica.md) §Lo heredado).

**Decisión (resumen del índice de la fábrica).** Claude puede mergear a `dev` los PR del plan n8n desde el PC de Sergio: forma exacta `gh pr merge <rama> --repo <repo> --merge`, nunca sin humano, la guardia consulta GitHub (abierto, hacia `dev`, en verde, sin `revision-sergio`) y rechaza los que tocan las reglas de la fábrica; qa y main siguen con el clic de Sergio (enmienda ADR-008).

**En este repo.** Vale tal cual para la fábrica instalada aquí. Lo que nombre al proyecto de origen (su base de datos,
su orquestador, sus interfaces o sus usuarios) no aplica al Radar de Oportunidades: aquí la plataforma de datos es
Supabase y el orquestador n8n ([ADR-001](ADR-001-fabrica-supabase-dev-qa-prd.md)). Una decisión propia que lo cambie
va en un ADR nuevo de este repo, con el número siguiente a la última fila de «Decisiones de este repo» del README.
