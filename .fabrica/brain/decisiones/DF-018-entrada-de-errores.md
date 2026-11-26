# DF-018 · Entrada de errores: la app avisa a la plataforma de errores y un recolector abre issues

- **Estado:** vigente · sale de la decisión 018 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** La app manda cada error a la plataforma de errores sin SDK (sin dependencias nuevas), con el nombre del
ambiente. Un workflow recolector corre cada hora (y a mano), lee los errores sin resolver de los ambientes de pruebas y
producción y abre un issue por error nuevo, con huella para no duplicar y sin datos personales. El issue entra a la
fábrica como cualquier pedido. Qué viaja en un aviso: FA-136.
