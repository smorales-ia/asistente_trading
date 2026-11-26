# DF-042 · Tandas: reanudación por bloque con relevo de sesión y reserva de toda la tanda

- **Estado:** vigente · sale de la decisión 042 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Cada bloque cierra con commit y push. `frenos.mjs bloque <id>` dice qué bloque toca y en qué etapa; un
corte a mitad rehace solo ese bloque y los cerrados no se tocan. Una sesión que lleva varios bloques se releva sola para
no agotar su contexto. La tanda reserva los archivos de todas sus specs, no solo los del bloque en curso.
