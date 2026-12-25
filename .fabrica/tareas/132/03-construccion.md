# Construcción · tarea 132 · bloque 4/10 «notificaciones y n8n» (RF-29, RF-31, RF-37) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/migrations/0017_radar_notificaciones.sql | A | RF-29. `pgcrypto` (en `extensions`), `pg_net`, `pg_cron`. `avisar_n8n(uuid)`: suma el intento, fija `proximo_intento` (+1, +5 o +15 min), lee `n8n_notificar_url` y `n8n_webhook_secret` de Vault y encola el POST con cuerpo `{"notificacion_id"}` y `X-Radar-Signature` = HMAC-SHA256 hex del `jsonb::text` del cuerpo; `jobs_runs` `avisar_notificacion` `ok` `{notificacion_id, request_id}` o `error` `vault_incompleto` / `no_se_pudo_encolar`. Trigger `notificaciones_avisar_n8n` (after insert, solo `pendiente`, un fallo no revierte el insert). `tomar_notificacion(uuid)` con `datos` por tipo (S8). `marcar_notificacion(uuid,text,text)`. `reintentar_notificaciones()` + cron `* * * * *`. `confirmar_notificacion(uuid,timestamptz)`. Las seis `security definer` + `search_path = ''`; `service_role` solo ejecuta tomar, marcar y confirmar |
| supabase/tests/0017_radar_notificaciones.test.sql | A | pgTAP de C1–C11 (74 pruebas) |
| supabase/migrations/0018_radar_observabilidad.sql | A | RF-37. Trigger `jobs_runs_ping_healthchecks` (after insert or update): al **llegar** a `ok`/`omitido` encola un GET a la URL de Vault `healthchecks_<job>`; sin clave o con error, nada. `cron_vencer_senales()` (jobs_runs al empezar y al terminar, error con solo el SQLSTATE) y el cron `vencer_senales` reprogramado con el mismo horario |
| supabase/tests/0018_radar_observabilidad.test.sql | A | pgTAP de C11–C17 (26 pruebas) |
| supabase/functions/ingest-pushover/confirmar.ts | A | `crearConfirmar({ secreto, confirmar })` y `firmaValida` (HMAC con `crypto.subtle`, comparación con `compararSecreto` de `ingest.ts`, FA-125). Orden 405 → 500 → 401 → 400 → 200/500. Sin logs |
| supabase/functions/ingest-pushover/index.ts | A | `Deno.serve` + `rpc('confirmar_notificacion', { p_id, p_confirmada_en })`, envuelto con `conObservabilidad` + `crearRegistroJobs` |
| supabase/functions/ingest-pushover/deno.json | A | `@supabase/supabase-js` → `npm:@supabase/supabase-js@2.119.2`, `"lock": false` (igual que `ingest`) |
| supabase/config.toml | M | `[functions.ingest-pushover]` con `verify_jwt = false` |
| supabase/functions/_shared/observabilidad.ts | A | `limpiarEvento` (lista blanca de claves; `message`/`value` solo si calzan `^[a-z][a-z0-9_]{0,63}$`; tags `funcion` y `runtime`; frames sin `vars`) y `conObservabilidad` (respuesta intacta, 500 `{"ok":false}` si lanza, Sentry con el error o `http_<código>`, `jobs_runs` por `estadoPorHttp`, todo el fondo en una promesa que nunca rechaza y se entrega a `esperarFondo`) |
| supabase/functions/_shared/jobs.ts | A | `crearRegistroJobs({ url, clave, fetch })`: POST/PATCH a `/rest/v1/jobs_runs`; nunca lanza ni loguea |
| supabase/functions/_shared/sentry.ts | A | `iniciarSentry(funcion)` con `npm:@sentry/deno@10.78.2`, `SENTRY_DSN`/`SENTRY_ENVIRONMENT`, `sendDefaultPii: false`, `tracesSampleRate: 0`, `beforeSend` = `limpiarEvento`, sin breadcrumbs; `esperarFondo` con `EdgeRuntime.waitUntil` |
| supabase/functions/{ingest,detectar,guardian}/index.ts | M | Envueltos con `conObservabilidad` + `iniciarSentry`; `ingest` además `crearRegistroJobs`. `ingest/index.ts` lee cada variable una sola vez (sigue con tres `Deno.env.get`, sin `fetch(`) |
| supabase/functions/guardian/deno.json | A | **fuera de §4** (ver Desvíos): `{"imports": {}, "lock": false}` para que `pnpm deno:check` pase |
| scripts/n8n/notificar.mjs | A | Bloque `<rd-puro>`: `verificarFirma`, `respuestaFirma`, `firmarId`, `armarPushover`, `armarEnvio`, `resultadoEnvio`, `argumentosMarca` (contrato de RF-29: `p_resultado` `enviada`/`fallida`) |
| scripts/n8n/plantillas.ts | A | `plantillaSenal`, `plantillaCerrar`, `plantillaSistema`, `plantillaSemana`, `plantillaInforme`, `renderizar` (formato S9, textos S10; puentes de 02-pruebas para los payload de RD-watchdog, RD-semana y RD-informe) |
| scripts/n8n/{watchdog,semana,informe,error}.mjs | A | Bloques puros de C7–C17 |
| scripts/n8n/derivar-prd.mjs | A | `derivar` (solo `pruebas/` → `prd/` en webhooks; credenciales de la lista cerrada de seis), `revisar`, `escribir`; CLI con `--check` y `--raiz` |
| n8n/workflows/pruebas/RD-{notificar,watchdog,semana,informe,error}.json | A | Los cinco workflows (disparos de §9.2, `settings.timezone`, `errorWorkflow` = `RDerror000000001`, `jobs_runs` al empezar y al terminar, ping con `$env.HEALTHCHECKS_PING_*`, Supabase con `$env.SUPABASE_URL`, credenciales solo por nombre) |
| n8n/workflows/prd/RD-*.json | A | Generados con `node scripts/n8n/derivar-prd.mjs` (no a mano) |
| infra/healthchecks/checks.json | A | Los seis checks de la tabla de C19 |
| apps/dashboard/lib/observabilidad.ts | A | Copia de `limpiarEvento` (S3: dos copias) |
| apps/dashboard/instrumentation.ts | A | `register()` con `Sentry.init` solo con `SENTRY_DSN` y runtime `nodejs`/`edge`; `onRequestError = Sentry.captureRequestError` |
| apps/dashboard/package.json · pnpm-lock.yaml | M | `@sentry/nextjs` `10.78.2` exacto; lockfile con `pnpm install --lockfile-only` |

## Criterios → test que lo cubre
Comandos corridos (código 0): `pnpm exec vitest run scripts/n8n supabase/functions` (78) · `pnpm exec vitest run --dir supabase/functions` (40) ·
`pnpm test` (dashboard 65, radar-core 183, backtest 425 + 1 omitida, funciones 40) · `pnpm typecheck` · `pnpm lint` · `pnpm deno:check` (radar-core + los cuatro `index.ts`) ·
`pnpm --filter dashboard typecheck/test/build` · `node --test scripts/producto/healthchecks.check.mjs` (2/2) · `pnpm test:hooks` (1047 pass, 0 fail) ·
`pnpm portabilidad:check` · `node scripts/producto/supabase-validar.mjs` (18 migraciones) · `node scripts/n8n/derivar-prd.mjs --check` ·
`node scripts/fabrica/alcance.mjs verificar 132` (CE1–CE3 CUMPLE, medido antes de commitear) · `node scripts/fabrica/base-vigente.mjs revisar --spec …/01-spec.md` (0).

- **RF-29 · C1–C11** → `supabase/tests/0017_radar_notificaciones.test.sql`. pgTAP **NO VERIFICABLE en la nube** (sin Docker); lo mide el job `pgtap` del PR. Humo propio: Postgres 16 desechable con Vault, `pg_net`, `pg_cron`, las tablas y el pgTAP simulados (fuera del repo), las dos migraciones sin sus `create extension` de pg_net/pg_cron → **74/74 `ok`**.
- **RF-29 · C12** → `grep -cE "https?://|…|secreto-hmac" …0017…` → `0` · `supabase-validar.mjs` 0.
- **RF-29 · C13–C17** → `scripts/n8n/plantillas.test.ts` (7 casos, verdes) · `pnpm exec deno check scripts/n8n/plantillas.ts` 0 · `grep -nE "Date\.now|Math\.random|fetch\(" scripts/n8n/plantillas.ts` vacío.
- **RF-29 · C18–C20** → `scripts/n8n/notificar.test.mjs` (verdes) · `grep -c timingSafeEqual` → 2.
- **RF-29 · C21–C24** → `supabase/functions/ingest-pushover/confirmar.test.ts` (verdes) · `crypto.subtle` 3 · `Deno\.` 0.
- **RF-29 · C25** → los `grep` dan lo pedido (tres variables, `confirmar_notificacion`, `verify_jwt = false`, `supabase-js@2.119.2`; sin `supabase.co`/refs/`railway.app`) · `deno check --config supabase/functions/ingest-pushover/deno.json …index.ts` 0 (ver Desvíos sobre el comando sin `--config`).
- **RF-31 · C1, C3–C6** → `notificar.test.mjs` · **C2, C18–C24** → `workflows.test.mjs` (9 casos) · **C7** → `watchdog.test.mjs` · **C8–C10** → `semana.test.mjs` · **C11–C15** → `informe.test.mjs` · **C16–C17** → `error.test.mjs` · **C25–C27** → `derivar-prd.test.mjs`. Todos verdes.
- **RF-31 · C28** → `pnpm portabilidad:check` 0 · `RD-despertador.json` sin cambios.
- **RF-37 · C1–C6, C9** → `supabase/functions/_shared/observabilidad.test.ts` · **C7** → `jobs.test.ts` (verdes).
- **RF-37 · C8, C10** → los `grep` dan lo pedido (`npm:@sentry/deno@10.78.2'`; `SENTRY_DSN`, `SENTRY_ENVIRONMENT`; 5 líneas; 0 y 0; `ingest` sin `fetch(`, solo `TV_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y un solo `.from('eventos_webhook')`) · `pnpm deno:check` 0 con los cuatro `index.ts`.
- **RF-37 · C11–C17** → `supabase/tests/0018_radar_observabilidad.test.sql`: NO VERIFICABLE en la nube; humo propio **26/26 `ok`** · C15 `grep -cE …0018…` → `0`.
- **RF-37 · C18–C20** → `scripts/producto/healthchecks.check.mjs` (2/2) · `pnpm test:hooks` 0 · `--lista` nombra el check.
- **RF-37 · C21** → `apps/dashboard/lib/observabilidad.test.ts` · **C22** → `apps/dashboard/instrumentation.test.ts` (verdes).
- **RF-37 · C23** → versión `10.78.2` en los dos lados · lockfile 3 coincidencias · sin `NEXT_PUBLIC_SENTRY` ni `@radix-ui` · sin archivos de Sentry de cliente · `next.config.ts` sin cambios · typecheck/test/build del dashboard 0.
- **RF-37 · C24** → `pnpm portabilidad:check` y `pnpm exec vitest run --dir supabase/functions` 0.

## Pendientes del aprobador
- Vuelta 1: no hay.

## Desvíos
- **Versión de Sentry `10.78.2`, no la `11.29.0` más nueva.** La spec (S5) pide «la estable al construir» y, a la vez, `sendDefaultPii: false` (§3, C8, C22). En la línea 11 esa opción ya no existe (la reemplazó `dataCollection`): `deno check` falló con `TS2353 'sendDefaultPii' does not exist in type 'DenoOptions'`. La 10.78.2 (16-dic-2026, línea mantenida, `next` ^16 en sus peers) sí la trae. Las dos (`@sentry/nextjs` y `npm:@sentry/deno`) van en la misma versión exacta.
- **`supabase/functions/guardian/deno.json` creado, fuera de §4.** Sin un `deno.json`, `deno check` de `guardian/index.ts` sube hasta el `package.json` de la raíz, entra en modo `node_modules` y no encuentra `npm:@sentry/deno` («Could not find a matching package … in the node_modules directory»); `gate-paso.mjs` le pasa `--config` solo a la función que tiene uno. Es el único modo de cumplir RF-37 C10 (`pnpm deno:check` en 0 con los cuatro `index.ts`) sin tocar `gate-paso.mjs` ni `package.json` (los dos en el NO). El archivo es del mismo tipo que el de `ingest` y no cambia el despliegue. CE1 lo va a marcar: decide el aprobador.
- **El comando de RF-29 C25 sin `--config` modifica `package.json`.** `pnpm exec deno check supabase/functions/ingest-pushover/index.ts` (literal de la spec) hace que Deno 2.9 «migre» `pnpm-workspace.yaml` a `package.json` (agrega `"workspaces"`) y falle. Me pasó dos veces y lo revertí con Edit (el `git diff package.json` queda vacío). La forma que corre el gate (`--config …/deno.json`) da 0. Aviso para quien mida C25: usar la forma con `--config`.
- **Plantillas dentro del nodo Code de RD-notificar** (aviso de 02-pruebas: ninguna spec lo trae). Lo resolví: el nodo «Armar envío» lleva una copia transpilada de `plantillas.ts` entre `// <rd-plantillas>` y `// </rd-plantillas>` (TypeScript `transpileModule`, sin `export`) y un adaptador `plantillas.email/push` sobre `renderizar(fila)`. **Ningún test verifica que esa copia sea idéntica a `plantillas.ts`**: si alguien cambia una plantilla, hay que regenerar el nodo. Propongo para INT-1 un caso en `workflows.test.mjs` (o un modo de `derivar-prd.mjs`) que lo compare.
- **Secreto HMAC en n8n por `$env.N8N_HMAC_SECRET`, no por la credencial `RD-firma-HMAC`.** Un nodo Code de n8n no puede leer credenciales; la spec (S3) permite «una expresión o la credencial». La credencial `RD-firma-HMAC` queda en la lista cerrada sin uso. También van por `$env`: `SUPABASE_URL`, `RADAR_EMAIL_DE`, `RADAR_EMAIL_PARA` (C20 prohíbe correos en el JSON), `EVENTOS_MACRO_CSV_URL` (C20 prohíbe otros hosts) y `HEALTHCHECKS_PING_*`. Requiere `$env` habilitado en la instancia (P7 de RF-31).
- **Credenciales de n8n:** `RD-supabase-service`, `RD-pushover` y `RD-claude` como `httpCustomAuth` (Supabase necesita `apikey` + `Authorization`; Pushover pone `token` y `user` en el cuerpo; Claude, `x-api-key` + `anthropic-version`); `RD-resend` como `httpHeaderAuth`. `RD-healthchecks` sin uso (el ping es una URL secreta por `$env`).
- **Nombres de parámetros de las RPC** (la spec no los fija): `p_id`, `p_resultado`, `p_error`, `p_confirmada_en`; son los que usan RD-notificar e `ingest-pushover`.
- **Textos que eligió el constructor** (además de los de S10, para P1 de RF-29): 🔴 `job_sin_ok` («sin ok <sujeto>» / «El trabajo <sujeto> no terminó bien hoy»), `alerta_por_expirar` («La alerta <x> de TradingView vence en menos de 7 días · Renuévala en TradingView»), regla `gap` → «stop con gap», informe sin narrativa («La narrativa de este mes no está disponible · Las métricas están en el dashboard del radar»), RD-error («<workflow> con error» / «<workflow> falló en el nodo «<nodo>» · Revisa n8n y el dashboard del radar»). La marca ✓ de «Validaciones» aparece solo si a = b.
- **Defensas extra:** `reintentar_notificaciones` también toma una `pendiente` con `proximo_intento` nulo (solo pasa si el trigger falló); `tomar_notificacion` valida que `senal_id`/`posicion_id`/`dia` tengan forma antes de convertirlos; el nodo «Estado del lote» solo baja resultados de una URL `https://api.anthropic.com/`; `armarEnvio` devuelve `null` para `telegram` (v2), la fila sigue el camino de reintentos y termina en 🔴.

## Notas fuera de alcance (FA-128)
- **Los workflows llaman a cosas que no existen todavía** (P1 de RF-31): la RPC `estado_sistema()`, la Edge Function `semana`, la vista `metricas_mensuales` (RF-28, bloqueada), el bucket `informes` y el prompt `informe_mensual` en `prompts`. Si Sergio activa RD-watchdog antes, cada corrida falla y RD-error manda un 🔴 cada 15 minutos. Van importados con `active: false`.
- **Faltan en Doppler / Vault / n8n** (pendientes del PR): `n8n_notificar_url`, `n8n_webhook_secret` y `healthchecks_<job>` en Vault; `N8N_HMAC_SECRET` en `supabase secrets` y en n8n; `SENTRY_DSN`/`SENTRY_ENVIRONMENT`; `SUPABASE_URL`, `RADAR_EMAIL_DE`, `RADAR_EMAIL_PARA`, `EVENTOS_MACRO_CSV_URL` y `HEALTHCHECKS_PING_*` en n8n; las credenciales `RD-*`. `docs/brain/supabase.md` y `ambientes.md` no los nombran aún (NO de las specs).
- **`@sentry/nextjs` 10 suma ~1.700 líneas al lockfile** y un `postinstall` de `@sentry/cli` que baja un binario; no se usa (no hay `withSentryConfig`), pero corre en cada `pnpm install`.
- **`pnpm deno:check` deja un `supabase/functions/detectar/deno.lock` sin seguimiento** desde que las funciones importan `npm:@sentry/deno` (`detectar/deno.json` no trae `"lock": false`, a diferencia de `ingest`). Lo borré antes de cerrar; no se commitea. Propongo para INT-1 sumar `"lock": false` a `detectar/deno.json` (fuera de §4 de este bloque).
- La carpeta del humo de Postgres quedó en `/var/lib/postgresql/humo-132` (servidor detenido): el candado no dejó borrarla. No es del repo.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
