# DF-011 · Mapa generado de la especificación y verificación automática del brain

- **Estado:** vigente · sale de la decisión 011 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** La especificación no se parte ni se resume: un mapa generado (`pnpm spec:mapa`) dice dónde empieza cada
sección e identificador y cuántas líneas ocupa, y cada agente lee solo ese tramo. `pnpm spec:check` falla si el mapa
quedó viejo o si algo cita una sección que no existe. `pnpm brain:check` revisa enlaces, rutas, versiones, numeración
de reglas y decisiones, datos con fecha vieja y tamaños. Una batería ciega de preguntas mide si una sesión sin contexto
encuentra las reglas.
