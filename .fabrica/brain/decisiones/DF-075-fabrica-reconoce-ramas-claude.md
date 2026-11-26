# DF-075 · La fábrica reconoce sus tareas en ramas con otro prefijo de tarea

- **Estado:** vigente · sale de la decisión 075 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Una rama con un prefijo de `repo.prefijos_tarea` que no es `<prefijo>/<id>-<slug>` es de la fábrica solo
si trae `.fabrica/tareas/<id>/estado.json` con `rama` igual a la propia rama; el número del issue sale de ese `id`. Así la
reconocen el auto-merge, el cierre, el disparo y el aviso de recepción. Una rama de esas sin su estado (trabajo normal de
una sesión) no se toca.
