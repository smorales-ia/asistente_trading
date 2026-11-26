## Airtable

Sección para la skill `plataforma-datos` de un proyecto cuya base de datos es Airtable. Lo propio del proyecto (ids
de la base de producción y de pruebas, nombres de tablas, qué decide cada automation) va en la config y en la skill
del proyecto, no aquí.

### La base decide
- La base es el cerebro: la máquina de estados vive en sus campos fórmula, sus reglas y sus automations. La app
  muestra y captura; el servidor revalida antes de escribir (409 si el estado ya cambió). Ningún orquestador decide.
- Las automations y los scripts que se pegan en la base viven en el repo y los aplica GitHub Actions (adaptador,
  DF-019), nunca una sesión ni una persona a mano.

### Cómo se escribe
- Solo desde el servidor (un Route Handler o un script de Actions), con un cliente propio del proyecto. El token
  (`AIRTABLE_TOKEN`) vive solo en el servidor: nada de variables públicas del navegador con su valor.
- Cada escritura deja su auditoría (una fila por campo cambiado y una por acción, en las tablas que el proyecto
  defina). Una escritura sin auditoría es hallazgo.
- `typecast: true` crea una opción nueva de un singleSelect sin error: una errata pasa en silencio. Afirma el valor
  exacto en los tests.
- Lecturas: se pueden reintentar. Escrituras: un fallo de red **nunca** se reintenta solo (pudo llegar y se
  duplicaría). Un error de la API es 502; un fallo de transporte, 500.
- Una fórmula `filterByFormula` con texto del usuario va escapada.
- Ante una colisión de nombre o un espacio extra en el nombre de un campo, se usa su FIELD_ID (`fld…`).
- Los tipos TS salen del esquema documentado del proyecto, no se escriben a ojo.

### Bases y ambientes
- El id de la base (`app` + 14 caracteres) sale de una variable de entorno, **nunca fijo en el código**: la base de
  pruebas y la de producción tienen los mismos ids de tablas y campos, y un id mal puesto escribe datos reales sin error.
- La cuota de la API es de 5 peticiones por segundo por base: un lote grande va en tandas de 10 registros.
- Un conector MCP de la base es solo para diseño y verificación, nunca desde código compilado. Tablas nuevas: con el
  OK del responsable antes.

### Nunca en tests ni en la fábrica
- Nunca se escribe en la base de producción. Tests con mocks del cliente, sin red; afirmar tabla, id y campos de
  cada escritura.

### Qué mira cada agente
- **revisor-seguridad:** un componente de navegador que importe el cliente; un fetch del navegador a la API; un id de
  base fijo; escritura posible a producción desde tests o scripts (bloqueante); `filterByFormula` sin escapar.
- **revisor-codigo:** escrituras por el cliente del servidor con su auditoría; tipos del esquema.
- **revisor-riesgo:** una ruta de escritura nueva, otro FIELD_ID u otra transición sube a `medio`; lo que se aplica
  en producción al llegar a la rama de producción, a `alto`.
