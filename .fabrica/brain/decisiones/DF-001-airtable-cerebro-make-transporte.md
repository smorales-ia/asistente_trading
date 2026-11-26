# DF-001 · La base de datos es el cerebro; el orquestador solo transporta

- **Estado:** vigente · sale de la decisión 001 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** La base de datos decide y ejecuta: las transiciones de estado y las validaciones finales las aplican sus
reglas y automatizaciones. Las interfaces escriben directo a la base desde el servidor (el token vive solo allí) y dejan
su auditoría (una fila por campo cambiado y otra por acción). El orquestador se usa solo como transporte hacia servicios
externos (documentos, correo, archivos), sin reglas de negocio.

**Para la fábrica.** Ninguna tarea pone una decisión de negocio en la pantalla ni en un flujo del orquestador; el
servidor revalida. Lo concreto de cada proyecto (qué base, qué tablas de auditoría) vive en sus skills de proyecto.
