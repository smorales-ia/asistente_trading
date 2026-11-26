# DF-067 · Cola de pedidos sin trabas: el cupo cuenta solo lo que entra solo y lo bloqueado no reserva

- **Estado:** vigente · sale de la decisión 067 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Además de los PR en revisión y los bloqueados, van a la cola de revisión los que tienen conflicto y los que
están listos hace una hora sin auto-merge; un borrador sin etiqueta (una tanda en curso) sigue activo. Una tarea
bloqueada no reserva archivos. Una espera cuya reserva se liberó se retoma primero. Los arreglos de la fábrica llegan a
las tareas bloqueadas al mezclar.
