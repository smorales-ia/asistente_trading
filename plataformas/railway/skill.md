## Railway

Sección para la skill `stack-app` de un proyecto que se hospeda en Railway. Lo propio del proyecto (servicios, sus
dominios, qué rama despliega cada ambiente) va en la config y en la skill del proyecto.

### Ambientes
- Un ambiente de Railway por rama protegida: integración → dev, qa → qa, producción → prd (DF-004). Cada uno
  despliega solo desde su rama, con la integración de GitHub; una sesión nunca despliega a mano.
- Las variables de cada ambiente llegan desde el gestor de secretos (integración o token de servicio de su config),
  no escritas a mano en el panel.
- `RAILWAY_GIT_COMMIT_SHA` dice qué commit corre: sirve para el chequeo de salud y para la versión de los errores.
- Los dominios `*.up.railway.app` son provisorios; producción usa un dominio propio verificado.

### Build y arranque
- La configuración del despliegue (`railway.json` o `railway.toml`, y `nixpacks.toml` si existe) vive en el repo y es
  riesgo alto: cambia lo que corre en producción.
- Un chequeo de salud (`/api/health` o el que el proyecto defina) sin sesión, sin datos y con respuesta fija.
- Las dependencias se instalan con el lockfile congelado; el build no lee secretos que no necesita.

### Qué mira cada agente
- **revisor-seguridad:** un secreto escrito en la configuración del despliegue; un servicio expuesto sin necesidad.
- **revisor-riesgo:** cualquier archivo de configuración del despliegue es `alto`.
