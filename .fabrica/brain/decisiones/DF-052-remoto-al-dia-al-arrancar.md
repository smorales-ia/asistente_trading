# DF-052 · En la nube, el remoto se prepara al abrir la sesión, antes del primer comando

- **Estado:** vigente · sale de la decisión 052 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Un hook de inicio de sesión, solo en la nube: si la guardia no puede leer su config del remoto, corre
`git fetch origin` y `git remote set-head origin --auto` y vuelve a comprobar. Nunca bloquea; si no lo logra, deja un
aviso con la recuperación paso a paso. La guardia no cambia sus reglas.
