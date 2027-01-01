# n8n · variables de la instancia de pruebas (`radar-n8n-pruebas`)

Spec §9.5 · §4.6 RF-31 P7 · skill `plataforma-automatizacion`. Este archivo cubre **solo la instancia de pruebas**
(`radar-n8n-pruebas`, en Railway). La de producción, sus `Dockerfile` y su despliegue van en una tarea aparte (§9.4, §9.5).
n8n solo transporta y avisa (Spec §1.5 regla 10): ninguna de estas variables le da una decisión de negocio.

## Variables con valor fijo

Se cargan tal cual en las variables del servicio n8n de Railway:

| Variable | Valor | Para qué |
|---|---|---|
| `N8N_BLOCK_ENV_ACCESS_IN_NODE` | `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` | deja que los nodos lean `$env` (los cinco workflows del radar la necesitan; §4.6 RF-31 P7) |
| `NODE_FUNCTION_ALLOW_BUILTIN` | `NODE_FUNCTION_ALLOW_BUILTIN=crypto` | el nodo Code de `RD-notificar` firma con HMAC-SHA256 (`require('crypto')`) |
| `GENERIC_TIMEZONE` | `GENERIC_TIMEZONE=America/Santiago` | los horarios de los workflows van en hora de Chile (§9.2) |
| `EXECUTIONS_DATA_MAX_AGE` | `EXECUTIONS_DATA_MAX_AGE=336` | guarda las ejecuciones 14 días (336 horas) |
| `N8N_DIAGNOSTICS_ENABLED` | `N8N_DIAGNOSTICS_ENABLED=false` | sin telemetría de n8n |
| `PORT` | `PORT=5678` | puerto del servicio; Railway lo revisa con el chequeo `/healthz` |

## Variables sin valor en el repo

Su valor vive solo en Doppler (config `dev`) y en las variables de la instancia; **nunca** en este archivo, en un JSON
exportado ni en un informe. Se nombran aquí para que no falte ninguna al montar la instancia.

| Variable | Qué es | Quién la lee |
|---|---|---|
| `N8N_ENCRYPTION_KEY` | clave con que n8n cifra sus credenciales; **distinta por instancia** y copiada en Doppler | n8n |
| `SUPABASE_URL` | dirección del proyecto `iapro-dev` | los cinco workflows |
| `N8N_HMAC_SECRET` | secreto de la firma HMAC del webhook de `RD-notificar` (el mismo de Vault en Supabase) | `RD-notificar` |
| `RADAR_EMAIL_DE` | remitente de los correos (Resend) | `RD-notificar` |
| `RADAR_EMAIL_PARA` | destinatario de los correos | `RD-notificar` |
| `EVENTOS_MACRO_CSV_URL` | dirección del CSV trimestral de eventos macro (formato en `n8n/datos/README.md`) | `RD-semana` |
| `HEALTHCHECKS_PING_RD_WATCHDOG` | ping de healthchecks.io del watchdog | `RD-watchdog` |
| `HEALTHCHECKS_PING_RD_SEMANA` | ping de healthchecks.io del correo semanal | `RD-semana` |
| `HEALTHCHECKS_PING_RD_INFORME` | ping de healthchecks.io del informe mensual | `RD-informe` |

Las credenciales de n8n (`RD-resend`, `RD-pushover`, `RD-supabase-service`, `RD-firma-HMAC`, `RD-healthchecks`,
`RD-claude`) se crean en la propia instancia, por nombre; tampoco van al repo.

Una prueba (`scripts/n8n/workflows.test.mjs`) revisa que cada variable `$env.*` que leen los JSON de
`n8n/workflows/pruebas/` esté nombrada aquí y que solo las seis de arriba traigan valor.
