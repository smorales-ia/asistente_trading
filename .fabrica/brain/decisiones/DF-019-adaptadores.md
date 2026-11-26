# DF-019 · Adaptadores en GitHub Actions: pruebas solo, producción con el merge a la rama de producción

- **Estado:** vigente · sale de la decisión 019 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Los cambios a la base de datos y al orquestador viven como archivos y los aplica GitHub Actions, nunca una
sesión del modelo. Dos environments con los mismos nombres de secretos: pruebas (se aplica solo, en cada push a la rama
de integración y a intervalos) y producción (solo con el merge a la rama de producción, detrás de un interruptor). Los
secretos nunca van como secretos del repo: los vería cualquier rama. El guardia bloquea que una sesión aplique por su
cuenta.
