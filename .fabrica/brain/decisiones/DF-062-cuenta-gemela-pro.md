# DF-062 · Cuenta gemela: si una cuenta del modelo se cierra, la fábrica sigue con las mismas rutinas en la otra

- **Estado:** vigente · sale de la decisión 062 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** La segunda cuenta tiene de antemano el mismo entorno de nube (repo, red, arranque, token de secretos
propio) y sus rutinas gemelas, pausadas. El cambio de una a otra lo decide un dato del repo que lee el disparo (desde
DF-092, una etiqueta y un botón).
