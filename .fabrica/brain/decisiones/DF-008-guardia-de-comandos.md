# DF-008 · Un guardia revisa cada comando completo

- **Estado:** vigente · sale de la decisión 008 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** Un hook previo a cada comando de terminal lee el comando entero —y el contenido del script local que se
manda a correr— y bloquea: push a las ramas protegidas en cualquier forma, push forzado o borrado, merge o escritura por
la API de GitHub, saltarse los hooks, el gestor de secretos, volcar variables o archivos de entorno y código en línea
que lanza procesos. Si no puede leer la entrada, bloquea; un script cuya ruta usa variables se bloquea porque no se
puede abrir. Una regla de permisos nueva se agrega al guardia con su caso de prueba, y cambiarlo pide el OK del
responsable.
