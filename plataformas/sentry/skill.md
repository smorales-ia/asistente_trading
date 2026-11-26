## Sentry

Sección para la skill `stack-app` de un proyecto que manda sus errores a Sentry (DF-018). Lo propio del proyecto
(organización, proyecto, ambientes que se reportan) va en la config y en la skill del proyecto.

### Qué se envía
- Servidor: un ayudante único que envía el error con un origen fijo, el método y la **ruta como patrón** (con
  `[id]`, nunca el id real). Se llama con `void`, nunca con `await`: un aviso no frena la respuesta.
- Navegador: una etiqueta fija y el tipo de error; nunca el mensaje ni el stack con datos del usuario.
- Nunca el cuerpo de una respuesta, el payload, `process.env`, un secreto ni un id de un registro. Un orquestador
  caído se avisa con su status («<servicio> respondió <status>»).
- Primero `console.error` y después el aviso: el log del hosting sigue siendo la primera pista.

### Ambientes y claves
- Solo se reportan los ambientes que el proyecto liste (qa y producción, por lo común); desarrollo no manda nada.
- El DSN no es secreto (`NEXT_PUBLIC_SENTRY_DSN`). `SENTRY_AUTH_TOKEN` (subir source maps, leer issues) es secreto:
  solo en el build y en GitHub Actions.
- Un recolector de la fábrica puede leer los issues nuevos y abrir un pedido: solo con un token de lectura.

### Nunca en tests ni en la fábrica
- Tests con el ayudante mockeado; afirmar que se llamó con la ruta como patrón y sin el cuerpo.

### Qué mira cada agente
- **revisor-seguridad:** un aviso con el payload, un secreto o datos personales; el token en el cliente.
- **revisor-codigo:** el aviso con `void` y la ruta como patrón; un error sin manejar que no llega a Sentry.
