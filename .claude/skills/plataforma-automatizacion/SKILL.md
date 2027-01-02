---
name: plataforma-automatizacion
description: El orquestador de este proyecto (n8n Community autoalojado en Railway) — solo transporta y avisa (Resend, Pushover, calendario macro, watchdog, error workflow, informe mensual); nunca recibe el webhook de TradingView ni decide una señal; firma HMAC en todo webhook; dos instancias (pruebas para dev, prd); pruebas/ riesgo bajo y prd/ alto; secretos nunca en un JSON; qué revisa seguridad y qué sube el riesgo. La cargan todos los agentes de la fábrica (skill de proyecto de nombre fijo, DF-028 · DF-032 de la fábrica); si choca con la spec de una tarea, gana esta skill.
---

# Plataforma de automatización · n8n

Skill de proyecto de nombre fijo (DF-028 · DF-032 de la fábrica). Si choca con la spec de la tarea, **gana esta
skill** y lo reportas. Lectura de fondo: Spec §9 (n8n), §2.3 DE-04 y DE-05, §7.4 (Resend y Pushover) y
`docs/brain/ambientes.md`. Hoy (Fase 0) n8n **no está instalado**: llega con la Tanda 2 (Spec §17); la Tanda 1 no lo usa.

## Solo transporta y avisa (DE-04 · Spec §9.1)
- n8n **nunca decide**: ningún `IF` de negocio, ningún cálculo de señal, tamaño o riesgo en un nodo. Transporta y
  avisa: email (Resend), push (Pushover), calendario macro semanal (`RD-semana`), watchdog de alertas (`RD-watchdog`),
  error workflow (`RD-error`), notificaciones (`RD-notificar`), informe mensual (`RD-informe`); Telegram en v2.
- **El webhook de TradingView nunca pasa por n8n**: lo recibe la Edge Function `ingest` (DE-05) y un trigger SQL con
  `pg_net` lanza `detectar`. n8n no corre `detectar` ni `guardian`. Un workflow que lo intente es hallazgo alto.
- Resend y Pushover se llaman **solo desde n8n** (Spec §7.4): la base dispara un webhook firmado a `RD-notificar`
  (trigger en `notificaciones`) y n8n reintenta ≤ 3 veces (RF-29); el estado vuelve a `notificaciones` por RPC.
- Camino crítico (webhook → señal persistida y notificada < 2 min, RNF-05): Supabase; n8n está fuera de él.

## Dónde viven y cómo se prueban (Spec §9.3)
- JSON exportados en `n8n/workflows/pruebas/*.json` (riesgo bajo) y `n8n/workflows/prd/*.json` (riesgo alto),
  estos **derivados** con el script `derivar-prd.mjs` de `scripts/n8n/` (no existe todavía; prefijos de webhook
  `pruebas/` → `prd/`, credenciales de una lista cerrada); nunca editados a mano. Sin credenciales ni hosts de prd
  dentro de un JSON de `pruebas/`.
- El bloque puro de cada nodo Code vive en `scripts/n8n/<flujo>.mjs` con su `*.test.mjs` (Vitest); el JSON lo copia
  entre marcas `<rd-puro>` y un test verifica que ambos son idénticos.
- Todo webhook que recibe n8n **verifica la firma HMAC-SHA256** (Webhook con cuerpo crudo + Code con
  `timingSafeEqual`; 401 si no calza); la firma sale de `N8N_HMAC_SECRET` (Vault en Supabase, credencial en n8n).
- Dos instancias en Railway: **`radar-n8n-pruebas`** (dev) y **`radar-n8n-prd`** (dominio propio, fuera de la
  red de la nube de la fábrica; su host es `plataformas.automatizacion.hosts_api`, hoy un marcador). La fábrica y las
  sesiones solo alcanzan n8n-pruebas (`N8N_API_KEY_PRUEBAS`, Doppler `dev`); n8n-prd cambia solo por GitHub Actions
  al llegar a `main` (workflow `n8n-prd`, Spec §9.4; no existe todavía), y solo con la variable `N8N_PRD_APLICAR_HABILITADO=true`.
- Workflows nuevos: OK explícito de Sergio antes de crearlos, salvo los cinco de la Spec §9.2 (RF-31).

## Secretos y errores
- `N8N_API_KEY_*`, `N8N_ENCRYPTION_KEY`, `N8N_HMAC_SECRET`, `RESEND_API_KEY`, `PUSHOVER_TOKEN`, `PUSHOVER_USER`,
  `N8N_WEBHOOK_*` son secretos: solo en Doppler, Vault o las credenciales de n8n; nunca en código, cliente, tests,
  JSON exportado ni informe (archivo, línea y tipo; nunca el valor).
- n8n caído o sin variables → al usuario el mensaje canónico (skill `reglas-proyecto`); a `jobs_runs` una fila con
  `estado = error`; a Sentry solo el status, nunca el payload (RNF-06).
- Infra (Spec §9.5): `infra/n8n/{pruebas,prd}/Dockerfile` con tag exacto de n8n, nunca `latest`;
  `GENERIC_TIMEZONE=America/Santiago`; `N8N_DIAGNOSTICS_ENABLED=false`; prd se actualiza con respaldo y vuelta atrás.

## Nunca en tests ni en la factory
- Mocks de n8n, Resend y Pushover siempre; nunca se llama un webhook real ni una instancia real desde un test.
- Ningún conector MCP ni comando hacia n8n-prd; pruebas en vivo solo contra n8n-pruebas y solo si la tarea lo pide.

## Qué mira cada agente aquí
- **revisor-seguridad:** clave de n8n, secreto HMAC o URL de webhook en código, tests o logs; webhook sin verificar
  firma; host de n8n-prd en un JSON de `pruebas/`; un nodo que llame a TradingView, a Supabase con service role o a
  Claude, salvo `RD-informe`, que la Spec diseña así (§7.8, RF-28, credencial `RD-claude`); el cuerpo de un servicio
  devuelto al navegador.
- **revisor-codigo:** n8n no decide; bloque puro en `scripts/n8n/*.mjs` con test y copia idéntica en el JSON;
  reintentos ≤ 3 con `proximo_intento`; `jobs_runs` al empezar y al terminar.
- **revisor-riesgo (juicio):** `n8n/workflows/prd/**` e `infra/n8n/prd/**` son alto (al llegar a `main` se aplican
  en producción; lo suma `riesgo.reglas_proyecto`); `n8n/workflows/pruebas/**` va bajo salvo que cambie la firma de un
  webhook o un nodo Code sin test (medio); `scripts/n8n/aplicar.mjs` y `derivar-prd.mjs` al menos medio (los corre el
  workflow contra prd).
