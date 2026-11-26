# DF-027 · Hooks que no dependen de la memoria del modelo y topes por agente

- **Estado:** vigente · sale de la decisión 027 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** En la nube, un hook niega todo pedido de permiso (nadie lo aprobaría) y dice «bloquea si no puedes
seguir». Al cerrar el constructor, un hook restaura lo versionado que el candado protege y quedó cambiado. Al cerrar el
director, otro le recuerda lo que falta (commit, informe, etapa). Un hook resume las salidas largas de la terminal y deja
el resto en un archivo (FA-141). Cada agente lleva su tope de turnos en la cabecera. Los hooks de cierre frenan una sola
vez y no bloquean por un error propio.
