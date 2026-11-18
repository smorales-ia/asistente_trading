# ADR-067 · Cola de pedidos sin trabas: el cupo cuenta solo lo que entra solo, lo bloqueado no reserva, las esperas liberadas van primero y los arreglos de la fábrica llegan a las tareas bloqueadas

- **Fecha:** 7-nov-2026 · **Decidió:** Sergio, en la fábrica (`smorales-ia/if-ejecutiva`) · **Estado:** heredado de la
  fábrica el 17-nov-2026; vigente aquí como regla de la Software Factory instalada en este repo
- **Texto completo:** el archivo del mismo nombre en `docs/brain/decisiones/` de `smorales-ia/if-ejecutiva` (rama `dev`).
  Este resumen existe porque los agentes, skills, hooks o plantillas de la fábrica lo citan ([fabrica](../fabrica.md) §Lo heredado).

**Decisión (resumen del índice de la fábrica).** Cola de pedidos sin trabas: el cupo de trabajo cuenta solo los PR que van a entrar solos (los que tienen conflicto o llevan 1 h listos sin auto-merge, y sin GitHub las cerradas que no entran en 2 h, van a la cola de revisión), una tarea bloqueada no reserva archivos, las esperas ya liberadas se retoman primero y se marcan en el parte, y un arreglo de la propia fábrica que entra a `dev` también pone al día y repite el gate de las tareas bloqueadas (F4 · F5 · F11; enmienda ADR-063 y ADR-066).

**En este repo.** Vale tal cual para la fábrica instalada aquí. Lo que nombre al proyecto de origen (su base de datos,
su orquestador, sus interfaces o sus usuarios) no aplica al Radar de Oportunidades: aquí la plataforma de datos es
Supabase y el orquestador n8n ([ADR-001](ADR-001-fabrica-supabase-dev-qa-prd.md)). Una decisión propia que lo cambie
va en un ADR nuevo de este repo, con el número siguiente a la última fila de «Decisiones de este repo» del README.
