# DF-016 · La rama de integración se publica sola; las promociones con el OK del responsable

- **Estado:** vigente · sale de la decisión 016 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Lo que pasó por la fábrica (riesgo bajo o medio, auditoría PASA, `gate` y `secretos` verdes) entra a la
rama de integración sin pedir autorización. Nadie etiqueta a mano: un PR es de la fábrica si viene de una rama con un
prefijo de tarea y trae su `estado.json`, y el workflow lo marca y activa el auto-merge. Las promociones (integración →
pruebas → producción) las prepara el modelo, pero el merge espera el OK del responsable.
