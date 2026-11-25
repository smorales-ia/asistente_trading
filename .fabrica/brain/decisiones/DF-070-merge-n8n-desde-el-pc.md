# DF-070 · Un merge a la rama de integración desde el PC, solo para un plan acotado y con la guardia comprobando en GitHub

- **Estado:** vigente · sale de la decisión 070 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** La guardia deja pasar `gh pr merge <rama> --repo <repo> --merge` (esa forma exacta) solo si: hay un humano
presente (nunca en la nube ni en el respaldo); la rama es del plan acotado; GitHub dice en ese momento que el PR está
abierto hacia la rama de integración y en verde; y el PR no toca las reglas de la fábrica. Es la única excepción al «no
mergear».
