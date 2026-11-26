# DF-004 · Tres ambientes: desarrollo, pruebas y producción

- **Estado:** vigente · sale de la decisión 004 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Tres ramas en cadena (integración → promoción → producción). La nube construye sin tocar producción: los
PR de la fábrica van a la rama de integración, nunca a la de producción. Desarrollo y pruebas comparten una base de
datos de pruebas que es copia fiel de la de producción (mismos identificadores), así que solo cambia la variable que la
elige: un script mal apuntado escribe datos reales sin error. Las demás plataformas se separan igual, por ambiente.
