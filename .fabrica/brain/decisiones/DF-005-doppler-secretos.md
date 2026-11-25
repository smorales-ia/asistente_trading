# DF-005 · Un gestor de secretos; la nube solo ve el ambiente de desarrollo

- **Estado:** vigente · sale de la decisión 005 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Los secretos viven en un gestor de secretos, con una configuración por ambiente. La nube recibe solo un
token de lectura del ambiente de desarrollo y nunca ve los de producción. El modelo no escribe ni lee valores secretos:
los pega el responsable y se verifican solo por nombre y largo. Ningún secreto de producción baja a desarrollo o pruebas.
