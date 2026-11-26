# DF-063 · Que los pedidos lleguen solos a la rama de integración: cupo en dos cuentas, rodaje sin frenar y esperas al día

- **Estado:** vigente · sale de la decisión 063 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** El cupo cuenta en dos: los PR activos (en curso o por entrar solos) contra `frenos.tope_pr`, y los que
esperan a una persona (con la etiqueta de revisión o bloqueados) contra `frenos.tope_revision`; hay cupo solo si las dos
cuentas están bajo su tope. El índice de adjuntos en rodaje entra solo (riesgo medio). Una espera repetida con el mismo
motivo no reescribe el estado. Las specs hermanas de una tanda tienen dueño para lo que comparten.
