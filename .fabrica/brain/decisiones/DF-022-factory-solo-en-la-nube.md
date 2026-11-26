# DF-022 · La fábrica corre solo en la nube y el gate corre una vez por tarea

- **Estado:** vigente · sale de la decisión 022 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Un issue real solo se lleva en la nube; en el PC queda el ensayo local, que llega hasta el gate y se
detiene ahí (no se compila en el PC). El gate corre en el PR y en los push a las ramas protegidas, no en cada push a la
rama de una tarea. El reanudador tiene su propio archivo en la skill de la fábrica.
