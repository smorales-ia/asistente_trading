# DF-023 · Carril corto: un script decide qué etapas y revisores corre cada tarea

- **Estado:** vigente · sale de la decisión 023 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** El carril lo calcula `scripts/fabrica/alcance.mjs`, nunca el modelo, con la tabla «Archivos a tocar» de la
spec más lo que la rama ya cambió (si el constructor se sale, el carril se ensancha solo). `sin-codigo` (solo `.md`): sin
probador en rojo, gate liviano y revisores de seguridad y código. `sin-ui` (código sin pantalla): sin revisor de UI, y
sin el de UX si además no toca la capa de servidor. `completo`: todo lo demás y ante la duda.
