# ADR-066 · La fábrica parte de lo vigente: plantillas desde la versión de `dev` sin borrados fuera de alcance, y PR al día o con el conflicto avisado

- **Fecha:** 7-nov-2026 · **Decidió:** Sergio, en la fábrica (`smorales-ia/if-ejecutiva`) · **Estado:** heredado de la
  fábrica el 17-nov-2026; vigente aquí como regla de la Software Factory instalada en este repo
- **Texto completo:** el archivo del mismo nombre en `docs/brain/decisiones/` de `smorales-ia/if-ejecutiva` (rama `dev`).
  Este resumen existe porque los agentes, skills, hooks o plantillas de la fábrica lo citan ([fabrica](../fabrica.md) §Lo heredado).

**Decisión (resumen del índice de la fábrica).** La fábrica parte de lo vigente: una plantilla copia de producción parte de la versión más alta de `dev` y CE4 falla si borra una imagen, `cid:`, enlace o variable que la spec no nombra (con aviso de comparar con producción); `fabrica-al-dia.yml` mezcla `dev` en los PR de tareas cerradas y relanza el gate, la etiqueta `actualizar-rama` lo pide en un borrador y un PR con conflicto recibe `conflicto-dev` y el aviso de por qué no corre el gate (F9 · F10 · F12 · F14).

**En este repo.** Vale tal cual para la fábrica instalada aquí. Lo que nombre al proyecto de origen (su base de datos,
su orquestador, sus interfaces o sus usuarios) no aplica al Radar de Oportunidades: aquí la plataforma de datos es
Supabase y el orquestador n8n ([ADR-001](ADR-001-fabrica-supabase-dev-qa-prd.md)). Una decisión propia que lo cambie
va en un ADR nuevo de este repo, con el número siguiente a la última fila de «Decisiones de este repo» del README.
