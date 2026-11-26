# DF-006 · Repo privado, ramas protegidas y auto-merge a la rama de integración

- **Estado:** vigente · sale de la decisión 006 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** El repo es privado. Las ramas protegidas exigen PR, bloquean el push forzado y el borrado, y piden en
verde los checks `gate` y `secretos` (DF-014). El auto-merge y el borrado de la rama al mergear están activos. El
escaneo de secretos lo hace gitleaks en el CI. Nadie, tampoco la fábrica, sube directo a una rama protegida.
