# ADR-060 · Motor de respaldo entre cuentas: la factory sigue en GitHub Actions con la credencial de otra cuenta en un solo secreto, un interruptor único y un vigía que reemplaza al reanudador

- **Fecha:** 5-nov-2026 · **Decidió:** Sergio, en la fábrica (`smorales-ia/if-ejecutiva`) · **Estado:** heredado de la
  fábrica el 17-nov-2026; vigente aquí como regla de la Software Factory instalada en este repo
- **Texto completo:** el archivo del mismo nombre en `docs/brain/decisiones/` de `smorales-ia/if-ejecutiva` (rama `dev`).
  Este resumen existe porque los agentes, skills, hooks o plantillas de la fábrica lo citan ([fabrica](../fabrica.md) §Lo heredado).

**Decisión (resumen del índice de la fábrica).** Motor de respaldo entre cuentas: GitHub Actions con la credencial de otra cuenta en un solo secreto (environment `fabrica-respaldo`), interruptor único (etiqueta `fabrica-motor-respaldo`), vigía horario que reemplaza al reanudador y cambia solo con histéresis (`FABRICA_MOTOR_AUTO`), App propia para escribir en GitHub; vigente al llegar a `main` (plan).

**En este repo.** Vale tal cual para la fábrica instalada aquí. Lo que nombre al proyecto de origen (su base de datos,
su orquestador, sus interfaces o sus usuarios) no aplica al Radar de Oportunidades: aquí la plataforma de datos es
Supabase y el orquestador n8n ([ADR-001](ADR-001-fabrica-supabase-dev-qa-prd.md)). Una decisión propia que lo cambie
va en un ADR nuevo de este repo, con el número siguiente a la última fila de «Decisiones de este repo» del README.
