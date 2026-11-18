# ADR-047 · Las respuestas del responsable se aplican (re-spec de todo), aviso de espera, CE1 de una tanda y «Lo que entendí» tolerante

- **Fecha:** 3-nov-2026 · **Decidió:** Sergio, en la fábrica (`smorales-ia/if-ejecutiva`) · **Estado:** heredado de la
  fábrica el 17-nov-2026; vigente aquí como regla de la Software Factory instalada en este repo
- **Texto completo:** el archivo del mismo nombre en `docs/brain/decisiones/` de `smorales-ia/if-ejecutiva` (rama `dev`).
  Este resumen existe porque los agentes, skills, hooks o plantillas de la fábrica lo citan ([fabrica](../fabrica.md) §Lo heredado).

**Decisión (resumen del índice de la fábrica).** Las respuestas de Sergio en el issue se aplican: `estado.mjs respuestas` rehace TODAS las specs si el issue cambió (`tanda construir` lo exige); aviso en el issue cuando una tarea queda en espera (`fabrica-espera.yml`); CE1 de una tanda con la unión de sus specs; «Lo que entendí» tolerante.

**En este repo.** Vale tal cual para la fábrica instalada aquí. Lo que nombre al proyecto de origen (su base de datos,
su orquestador, sus interfaces o sus usuarios) no aplica al Radar de Oportunidades: aquí la plataforma de datos es
Supabase y el orquestador n8n ([ADR-001](ADR-001-fabrica-supabase-dev-qa-prd.md)). Una decisión propia que lo cambie
va en un ADR nuevo de este repo, con el número siguiente a la última fila de «Decisiones de este repo» del README.
