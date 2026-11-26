# DF-060 · Motor de respaldo: la fábrica sigue en GitHub Actions con la credencial de otra cuenta

- **Estado:** vigente · sale de la decisión 060 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** El motor principal son las rutinas de la nube. El de respaldo es un workflow (`fabrica-motor`) que corre la
CLI del modelo en versión fija con la misma skill de la fábrica, cargando `.claude/` entero (hooks, guardia, candados,
subagentes), con permisos explícitos y sin conectores. Una sola credencial en un environment propio que solo corre desde
la rama de producción. Una etiqueta del repo es el interruptor único (manda uno u otro, nunca los dos) y un vigía
periódico la mueve si el principal deja de responder. Una sesión no lanza otra sesión.
