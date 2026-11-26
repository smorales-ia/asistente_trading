# DF-092 · El cambio de cuenta del modelo es un botón que hace partir la fábrica al tiro

- **Estado:** vigente · sale de la decisión 092 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Un workflow manual (`fabrica-cuenta`) deja la cuenta elegida en una etiqueta del repo (el token del
workflow puede escribir etiquetas, no variables), que el disparo lee para elegir la rutina. En la misma corrida da por
cortado lo que la cuenta anterior dejó a medias y vuelve a disparar los issues abiertos de la fábrica, así la nueva
cuenta parte sin esperar al reanudador.
