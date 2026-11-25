# DF-071 · El gate cuida los minutos del CI: liviano tras un merge y en cambios solo .md

- **Estado:** vigente · sale de la decisión 071 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Un push a la rama de integración (el merge de un PR que ya pasó el gate completo) corre el gate liviano
(`gate.liviano` de la config, sin instalar ni compilar); un PR, o un push a las ramas de promoción, con todos sus
archivos `.md` también (la misma regla del carril `sin-codigo`, DF-023). Ante cualquier duda corre completo. El build
guarda su caché entre corridas.
