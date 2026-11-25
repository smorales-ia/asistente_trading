# DF-026 · Issues que pide el bibliotecario y los crea GitHub: de la lección al código

- **Estado:** vigente · sale de la decisión 026 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** El bibliotecario, en su barrido, deja en el libro mayor los issues que pide (`issues_pedidos`: clave,
tipo, firma, título, cuerpo), como dato y por el carril registro (que no deja borrarlos ni cambiarles el tipo). Un
workflow periódico los lee de la rama de integración y los crea con el script de la rama de producción, con huella para
no duplicar y topes por día y por espera. Así una lección que se repite llega a código sin que una sesión escriba en
GitHub.
