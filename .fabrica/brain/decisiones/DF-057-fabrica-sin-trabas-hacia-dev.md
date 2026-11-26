# DF-057 · La fábrica llega sola a la rama de integración: mezcla antes de probar, auditoría vigente y riesgo medio con auto-merge

- **Estado:** vigente · sale de la decisión 057 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Antes del probador en rojo el director mezcla la rama de integración (`scripts/fabrica/mezcla.mjs`): al
día, limpia o por unión cuando los dos lados solo agregaron; si hay conflicto real, la tarea se bloquea antes de gastar
construcción. La auditoría sigue vigente tras una mezcla que git rehace igual, y la deja vieja un commit de código o un
conflicto resuelto a mano (`scripts/fabrica/auditoria-vigente.mjs`). El riesgo medio también entra solo (auto-merge con
bajo o medio); el nivel efectivo es el mayor entre el del script y el del revisor de riesgo.
