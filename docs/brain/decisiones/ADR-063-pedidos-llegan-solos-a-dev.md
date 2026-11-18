# ADR-063 · Que los pedidos lleguen solos a `dev`: cupo en dos cuentas, rodaje sin frenar, esperas al día, gate ajeno con mezcla y specs hermanas con dueño

- **Fecha:** 6-nov-2026 · **Decidió:** Sergio, en la fábrica (`smorales-ia/if-ejecutiva`) · **Estado:** heredado de la
  fábrica el 17-nov-2026; vigente aquí como regla de la Software Factory instalada en este repo
- **Texto completo:** el archivo del mismo nombre en `docs/brain/decisiones/` de `smorales-ia/if-ejecutiva` (rama `dev`).
  Este resumen existe porque los agentes, skills, hooks o plantillas de la fábrica lo citan ([fabrica](../fabrica.md) §Lo heredado).

**Decisión (resumen del índice de la fábrica).** Que los pedidos lleguen solos a `dev`: el cupo cuenta aparte los PR con `revision-sergio` y `[BLOQUEADO]` (`frenos.tope_revision`), el rodaje de adjuntos DD5 da medio y no alto, la espera se actualiza en cada vuelta (`esperar` → `SIN CAMBIOS`), un gate rojo en archivos ajenos se mezcla con `dev` y se repite en vez de bloquear, las specs hermanas citan `→ #N · §` con dueño comprobado y la recepción bloquea por «medición previa» (enmienda ADR-020 A3 y ADR-035 DD5).

**En este repo.** Vale tal cual para la fábrica instalada aquí. Lo que nombre al proyecto de origen (su base de datos,
su orquestador, sus interfaces o sus usuarios) no aplica al Radar de Oportunidades: aquí la plataforma de datos es
Supabase y el orquestador n8n ([ADR-001](ADR-001-fabrica-supabase-dev-qa-prd.md)). Una decisión propia que lo cambie
va en un ADR nuevo de este repo, con el número siguiente a la última fila de «Decisiones de este repo» del README.
