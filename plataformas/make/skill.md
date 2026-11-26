## Make

Sección para la skill `plataforma-automatizacion` de un proyecto que usa Make. Lo propio del proyecto (qué
escenarios hay, sus webhooks y qué transporta cada uno) va en la config y en la skill del proyecto.

### Solo transporta
- Un escenario **nunca decide** ni aplica un estado: eso es la base de datos. Ningún filtro o router con una regla de
  negocio. Transporta: documentos, correos, adjuntos, llamadas a otros servicios.
- La app llama a un escenario por su webhook, **firmado con HMAC-SHA256** (secreto `MAKE_HMAC_SECRET`, cabecera fija
  del proyecto). La firma no se toca ni se salta en ninguna llamada.
- Un escenario nuevo, solo con el OK del responsable antes de crearlo.

### Dónde viven y cómo se aplican
- Los blueprints exportados viven en el repo, saneados (las credenciales se reemplazan por un marcador y se reinyectan
  al importar). Los aplica GitHub Actions (adaptador, DF-019): pruebas con el push a la rama de integración,
  producción con el merge, nunca a mano desde una sesión.
- Los escenarios de pruebas y los de producción tienen nombres distintos y apuntan a bases distintas: un escenario
  mal apuntado escribe datos reales sin error.
- **Nunca «Replay run»** en un escenario que descarga un archivo que el servicio borra tras la primera descarga:
  la repetición sube un error encima del archivo bueno. Se reemite por la cadena completa desde la app.

### Secretos y errores
- Las URL de webhook son secretos (quien la tenga puede disparar el escenario), igual que el token de la API y el
  secreto HMAC: solo en el servidor, nunca en el código, el cliente, los tests ni un informe (archivo, línea y tipo;
  nunca el valor).
- Make caído, con timeout o sin variables → al usuario, el mensaje canónico de error del proyecto; al servicio de
  errores, solo el status («Make respondió <status>»), nunca el cuerpo, el payload ni ids.

### Nunca en tests ni en la fábrica
- Mocks de Make siempre: un test nunca llama un webhook real.

### Qué mira cada agente
- **revisor-seguridad:** URL de webhook, token o secreto HMAC en código, tests o logs; el cliente importado desde un
  componente de navegador; un fetch del navegador a Make; la firma intacta en cada llamada.
- **revisor-codigo:** el escenario no decide; el aviso de error sin cuerpo ni payload.
- **revisor-riesgo:** un blueprint que se aplica en producción al llegar a la rama de producción es `alto`; el
  cliente común, `medio`; lo que el gate no puede verificar en Make, `alto`.
