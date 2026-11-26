# DF-107 · Llave de tanda: la fábrica puede construirse a sí misma, con plazo y sin abrir el núcleo

- **Estado:** vigente · sale de la decisión 107 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Una llave es el archivo `.fabrica/llave.json` (`id`, `autorizo`, `vence`, `requisitos`, `tandas`,
`abre`): levanta algunos candados de la fábrica solo para las tandas que nombra y hasta su fecha. Solo vale leída de
`refs/remotes/origin/<integración>` (tiene que haber entrado por un merge del responsable) y solo en la rama de una tanda
que nombra. Abre al constructor y al probador en rojo las rutas de la fábrica de `RUTAS_ABIERTAS`; el núcleo (`NUCLEO`:
los hooks, la config de permisos, la propia llave, el gate, el auto-merge y el juez de la llave) no se abre nunca. Las dos
listas viven en `.claude/hooks/llave.mjs`. Una tanda con llave sigue saliendo en riesgo alto; si entra sola lo decide el
workflow con la llave.
