# ADR-057 · La factory llega sola a dev: mezcla de dev antes de probar, conflictos que se resuelven o dan otra vuelta, auditoría vigente tras una mezcla limpia y riesgo medio con auto-merge

- **Fecha:** 5-nov-2026 · **Decidió:** Sergio, en la fábrica (`smorales-ia/if-ejecutiva`) · **Estado:** heredado de la
  fábrica el 17-nov-2026; vigente aquí como regla de la Software Factory instalada en este repo
- **Texto completo:** el archivo del mismo nombre en `docs/brain/decisiones/` de `smorales-ia/if-ejecutiva` (rama `dev`).
  Este resumen existe porque los agentes, skills, hooks o plantillas de la fábrica lo citan ([fabrica](../fabrica.md) §Lo heredado).

**Decisión (resumen del índice de la fábrica).** La factory llega sola a dev: mezcla de dev antes de probar (unión si ambos lados solo agregan), conflicto en el PR = otra vuelta (tope 3), auditoría vigente tras una mezcla limpia, nivel efectivo = mayor entre script y juicio, riesgo medio con auto-merge a dev (alto sigue con Sergio), reanudador cada hora.

**En este repo.** Vale tal cual para la fábrica instalada aquí. Lo que nombre al proyecto de origen (su base de datos,
su orquestador, sus interfaces o sus usuarios) no aplica al Radar de Oportunidades: aquí la plataforma de datos es
Supabase y el orquestador n8n ([ADR-001](ADR-001-fabrica-supabase-dev-qa-prd.md)). Una decisión propia que lo cambie
va en un ADR nuevo de este repo, con el número siguiente a la última fila de «Decisiones de este repo» del README.
