## n8n

Sección para la skill `plataforma-automatizacion` de un proyecto que usa n8n Community. Lo propio del proyecto (sus
workflows, qué transporta cada uno, el host de cada instancia) va en la config y en la skill del proyecto.

### Solo transporta
- n8n **nunca decide**: ningún `IF` de negocio ni cálculo en un nodo. Transporta y avisa (correo, push, archivos,
  llamadas a otros servicios); el estado lo decide y lo guarda la base de datos.
- Todo webhook que recibe n8n **verifica la firma HMAC-SHA256** (`N8N_HMAC_SECRET`): nodo Webhook con cuerpo crudo y
  un nodo Code con `timingSafeEqual`; 401 si no calza. La única excepción es una prueba de humo sin datos que la app
  no llama.
- Un workflow nuevo, solo con el OK del responsable antes de crearlo.

### Dos instancias
- **Pruebas** (para la rama de integración y qa) y **producción** (dominio propio, fuera de la red de la nube). La
  fábrica y las sesiones solo alcanzan la de pruebas (`N8N_API_KEY_PRUEBAS`); la de producción cambia solo por
  GitHub Actions al llegar a la rama de producción (adaptador, DF-019). Nunca un conector MCP ni un comando hacia
  producción.
- Los JSON exportados viven en el repo: `pruebas/` (riesgo bajo) y `prd/` (riesgo alto). Los de `prd/` se derivan de
  los de pruebas con un script (prefijos de webhook y credenciales de una lista cerrada), nunca a mano. Ningún JSON
  de `pruebas/` trae el host de producción ni una credencial.
- El bloque puro de cada nodo Code vive en un `.mjs` con su prueba; el JSON lo copia entre marcas y una prueba
  verifica que ambos son idénticos.
- La imagen va con tag exacto, nunca `latest`; `N8N_DIAGNOSTICS_ENABLED=false`; producción se actualiza con respaldo
  y vuelta atrás.
- Un interruptor por flujo (`ORQ_<FLUJO>`) elige el orquestador mientras conviven dos.

### Secretos y errores
- `N8N_API_KEY_*`, `N8N_ENCRYPTION_KEY`, `N8N_HMAC_SECRET` y las URL de webhook (`N8N_WEBHOOK_*`) son secretos: solo
  en el gestor de secretos o en las credenciales de n8n; nunca en código, cliente, tests, JSON exportado ni informe.
- n8n caído o sin variables → al usuario, el mensaje canónico de error del proyecto; al servicio de errores, solo el
  status («n8n respondió <status>»), nunca el cuerpo ni el payload.

### Nunca en tests ni en la fábrica
- Mocks de n8n siempre: un test nunca llama un webhook real ni una instancia real.

### Qué mira cada agente
- **revisor-seguridad:** clave de n8n, secreto HMAC o URL de webhook en código, tests o logs; un webhook sin verificar
  la firma; el host de producción en un JSON de `pruebas/`.
- **revisor-codigo:** n8n no decide; bloque puro con prueba y copia idéntica en el JSON.
- **revisor-riesgo:** `prd/` e `infra/n8n/prd/` son alto; `pruebas/` va bajo salvo que cambie la firma de un webhook
  o un nodo Code sin prueba (medio); los scripts que el workflow corre contra producción, al menos medio.
