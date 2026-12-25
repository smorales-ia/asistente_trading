# Construcción · tarea 132 · bloque 4/10 «notificaciones y n8n» (RF-29, RF-31, RF-37) · vuelta 2
Estado: LISTA

## Vuelta 2 · archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/tests/0012_radar_esquema.test.sql | M | Pendiente [rev-codigo]. En C10, la fila `jobs_runs` de las listas del dueño (línea 242) y del lector (línea 260) cuenta `where job not in ('lanzar_detectar', 'avisar_notificacion')`, con un comentario de una línea que dice por qué. La lista del ajeno (0) y los triggers no cambian |

## Pendientes del aprobador (vuelta 1 → vuelta 2)
- **[rev-codigo] 0012:241 y :259, `jobs_runs` cuenta 2.** Atendido, con un desvío (abajo): el aprobador pedía excluir solo
  `avisar_notificacion`. Con ese cambio el humo seguía en **422/424** (dueño y lector veían 2), porque el insert de
  `eventos_webhook` de la línea 211 dispara el trigger de 0015 (`lanzar_detectar`, bloque 3), que también deja una fila
  `error` `vault_incompleto` en `jobs_runs`. Lo medí en la misma base: al llegar a C10 hay tres filas: `lanzar_detectar`,
  `avisar_notificacion` y la `prueba` de la línea 224. Excluir las dos de los triggers deja la única fila que el test
  inserta. Los triggers no se tocan (RF-29 C3 y RF-21/0015 piden esas filas).
- **[probador-rojo] caso RF-31 · C18 de `workflows.test.mjs`.** Lo resolvió el probador-rojo en su vuelta 2 (02-pruebas.md
  §Vuelta 2): el caso nace en verde, la copia `<rd-plantillas>` del nodo «Armar envío» ya calza con la transpilación de
  `plantillas.ts`. No había que regenerar el nodo ni correr `derivar-prd.mjs`. Lo verifiqué: `pnpm exec vitest run
  scripts/n8n/workflows.test.mjs` → 10/10.

## Verificación de la vuelta 2
**Humo de Postgres con las 18 migraciones y todos los pgTAP en la misma base** (lo que hace `pnpm supabase test db`
tras `db reset`; en la nube no hay Docker). Base desechable fuera del repo: Postgres 16.16 con **pgTAP real** (paquete
`postgresql-16-pgtap`) y `pg_prove`, **pg_cron real** (`postgresql-16-cron`, precargado), pg_net simulado como extensión
(misma forma de `net.http_request_queue`, `http_post` y `http_get`; solo encola), y lo mínimo de Supabase: roles `anon`,
`authenticated`, `service_role` (bypassrls), privilegios por defecto de `public` concedidos a los tres, `auth.users` y
`auth.uid()`, `storage.buckets`/`objects`, `realtime.messages`, la publicación `supabase_realtime`, Vault
(`create_secret`, `decrypted_secrets`) y `search_path` con `extensions`. Las migraciones 0001 a 0018 se aplicaron
**sin cambios** (cada una en una transacción, las 18 con código 0) y después `supabase/seed.sql`.

| Archivo pgTAP | Resultado |
|---|---|
| 0012_radar_esquema | **424/424** (antes del arreglo: 422/424, fallaban «el dueño ve 1 fila en jobs_runs» y «el lector ve 1 fila en jobs_runs» con have 2) |
| 0013_radar_decidir_senal | 65/65 |
| 0014_radar_cerrar_posicion | 90/90 |
| 0015_radar_lanzar_detectar | 25/25 |
| 0016_radar_guardian | 49/49 |
| 0017_radar_notificaciones | 74/74 |
| 0018_radar_observabilidad | 26/26 |

`pg_prove` con 0012 a 0018 → `Files=7, Tests=753, Result: PASS`. Con **toda** la carpeta (0001 a 0018 más
`integracion_backtest`, igual que `supabase test db`) → `Files=19, Tests=1018, Result: PASS`. El job `pgtap` del PR
es la medición oficial; el humo no reemplaza a Docker (Vault sin cifrado, pg_net sin worker).

Además: `pnpm exec vitest run scripts/n8n supabase/functions` → 79/79 · `pnpm typecheck` 0 ·
`node scripts/producto/supabase-validar.mjs` 0 (18 migraciones) · `node scripts/fabrica/base-vigente.mjs revisar --spec
.fabrica/tareas/132/01-spec.md` 0 (5 plantillas sin borrados; avisos de plantilla nueva) · `node scripts/fabrica/alcance.mjs
verificar 132`: CE2, CE3, CE4 OK; CE1 FALLA solo por `supabase/functions/guardian/deno.json` (descarte del aprobador
en vuelta 1: lo cierra la spec de INT-1).

## Desvíos de la vuelta 2
- **`supabase/tests/0012_radar_esquema.test.sql` es del bloque 1** (está en §4 de RF-20; CE1 no cambia). Lo toco
  porque el aprobador lo pide y porque los triggers de los bloques 3 y 4 cambian lo que ve C10.
- **El filtro excluye también `lanzar_detectar`**, no solo `avisar_notificacion` como decía el pendiente: sin eso el
  pgTAP de 0012 sigue en rojo (medido arriba). Es la misma causa (un trigger que siempre deja su fila en `jobs_runs`)
  y llega desde 0015, que el humo de vuelta 1 no juntaba con 0012 en la misma base. El job `pgtap` del PR habría
  fallado igual desde el bloque 3.

## Vuelta 1 · archivos (sin cambios en la vuelta 2)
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
| supabase/functions/guardian/deno.json | A | **fuera de §4** (descarte del aprobador): `{"imports": {}, "lock": false}` para que `pnpm deno:check` pase |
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
- **RF-29 · C1–C11** → `supabase/tests/0017_radar_notificaciones.test.sql`: humo de la vuelta 2 con pgTAP real **74/74** en la misma base que las 18 migraciones; lo mide oficialmente el job `pgtap` del PR.
- **RF-29 · C12** → `grep -cE "https?://|…|secreto-hmac" …0017…` → `0` · `supabase-validar.mjs` 0.
- **RF-29 · C13–C17** → `scripts/n8n/plantillas.test.ts` (7 casos, verdes) · `pnpm exec deno check scripts/n8n/plantillas.ts` 0 · `grep -nE "Date\.now|Math\.random|fetch\(" scripts/n8n/plantillas.ts` vacío.
- **RF-29 · C18–C20** → `scripts/n8n/notificar.test.mjs` (verdes) · `grep -c timingSafeEqual` → 2.
- **RF-29 · C21–C24** → `supabase/functions/ingest-pushover/confirmar.test.ts` (verdes) · `crypto.subtle` 3 · `Deno\.` 0.
- **RF-29 · C25** → los `grep` dan lo pedido · `deno check --config supabase/functions/ingest-pushover/deno.json …index.ts` 0 (ver Desvíos de la vuelta 1 sobre el comando sin `--config`).
- **RF-31 · C1, C3–C6** → `notificar.test.mjs` · **C2, C18–C24** → `workflows.test.mjs` (10 casos, con el de la copia `<rd-plantillas>` de la vuelta 2) · **C7** → `watchdog.test.mjs` · **C8–C10** → `semana.test.mjs` · **C11–C15** → `informe.test.mjs` · **C16–C17** → `error.test.mjs` · **C25–C27** → `derivar-prd.test.mjs`. Todos verdes.
- **RF-31 · C28** → `pnpm portabilidad:check` 0 · `RD-despertador.json` sin cambios.
- **RF-37 · C1–C6, C9** → `supabase/functions/_shared/observabilidad.test.ts` · **C7** → `jobs.test.ts` (verdes).
- **RF-37 · C8, C10** → los `grep` dan lo pedido · `pnpm deno:check` 0 con los cuatro `index.ts` (vuelta 1).
- **RF-37 · C11–C17** → `supabase/tests/0018_radar_observabilidad.test.sql`: humo de la vuelta 2 **26/26** · C15 `grep -cE …0018…` → `0`.
- **RF-37 · C18–C20** → `scripts/producto/healthchecks.check.mjs` (2/2) · `pnpm test:hooks` 0 · `--lista` nombra el check (vuelta 1).
- **RF-37 · C21** → `apps/dashboard/lib/observabilidad.test.ts` · **C22** → `apps/dashboard/instrumentation.test.ts` (verdes).
- **RF-37 · C23** → versión `10.78.2` en los dos lados · lockfile · sin `NEXT_PUBLIC_SENTRY` ni `@radix-ui` · typecheck/test/build del dashboard 0 (vuelta 1).
- **RF-37 · C24** → `pnpm portabilidad:check` y `pnpm exec vitest run --dir supabase/functions` 0.
- **RF-20 · C10** (bloque 1, tocado por el pendiente) → `supabase/tests/0012_radar_esquema.test.sql` 424/424 en el humo.

## Desvíos de la vuelta 1 (siguen vigentes)
- **Versión de Sentry `10.78.2`, no la `11.29.0`.** En la línea 11 `sendDefaultPii` ya no existe (la reemplazó `dataCollection`) y la spec lo pide (§3, C8, C22). Las dos (`@sentry/nextjs` y `npm:@sentry/deno`) van en la misma versión exacta.
- **`supabase/functions/guardian/deno.json` creado, fuera de §4.** Sin él `deno check` de `guardian/index.ts` no resuelve `npm:@sentry/deno`. El aprobador lo aceptó: lo suma a §4 la spec de INT-1.
- **El comando de RF-29 C25 sin `--config` modifica `package.json`** (Deno 2.9 agrega `"workspaces"`). Medir C25 con `--config …/deno.json`, como el gate.
- **Plantillas dentro del nodo Code de RD-notificar:** copia transpilada de `plantillas.ts` entre `// <rd-plantillas>` y `// </rd-plantillas>`; desde la vuelta 2 la vigila el caso RF-31 · C18 de `workflows.test.mjs`.
- **Secreto HMAC en n8n por `$env.N8N_HMAC_SECRET`** (descarte del aprobador: decisión de infraestructura de Sergio, P7 de RF-31, va a Pendientes del PR). También van por `$env`: `SUPABASE_URL`, `RADAR_EMAIL_DE`, `RADAR_EMAIL_PARA`, `EVENTOS_MACRO_CSV_URL` y `HEALTHCHECKS_PING_*`.
- **Credenciales de n8n:** `RD-supabase-service`, `RD-pushover` y `RD-claude` como `httpCustomAuth`; `RD-resend` como `httpHeaderAuth`; `RD-healthchecks` sin uso.
- **Nombres de parámetros de las RPC:** `p_id`, `p_resultado`, `p_error`, `p_confirmada_en`.
- **Textos que eligió el constructor** (P1 de RF-29): 🔴 `job_sin_ok`, `alerta_por_expirar`, regla `gap` → «stop con gap», informe sin narrativa, RD-error. La marca ✓ de «Validaciones» aparece solo si a = b.
- **Defensas extra:** `reintentar_notificaciones` también toma una `pendiente` con `proximo_intento` nulo; `tomar_notificacion` valida la forma de `senal_id`/`posicion_id`/`dia`; «Estado del lote» solo baja de `https://api.anthropic.com/`; `armarEnvio` devuelve `null` para `telegram`.

## Notas fuera de alcance (FA-128)
- **Los workflows llaman a cosas que no existen todavía** (P1 de RF-31): `estado_sistema()`, la Edge Function `semana`, la vista `metricas_mensuales` (RF-28, bloqueada), el bucket `informes` y el prompt `informe_mensual`. Van con `active: false`.
- **Faltan en Doppler / Vault / n8n** (pendientes del PR): `n8n_notificar_url`, `n8n_webhook_secret` y `healthchecks_<job>` en Vault; `N8N_HMAC_SECRET`; `SENTRY_DSN`/`SENTRY_ENVIRONMENT`; las variables `$env` de n8n; las credenciales `RD-*`.
- **`@sentry/nextjs` 10 suma ~1.700 líneas al lockfile** y un `postinstall` de `@sentry/cli`.
- **`supabase/functions/detectar/deno.lock` sin seguimiento** en la carpeta de trabajo (lo deja `pnpm deno:check`; no es de esta vuelta y no se commitea). Para INT-1: `"lock": false` en `detectar/deno.json`.
- **Para la integración (INT-1):** el pgTAP de C10 de 0012 depende de qué triggers escriben en `jobs_runs`. Si otro bloque suma un trigger que deja filas ahí al insertar en una tabla de esa prueba, C10 vuelve a fallar: vale la pena que la spec de INT-1 pida el humo de toda la carpeta `supabase/tests/` en la misma base.
- Las bases desechables quedaron en `/var/lib/postgresql/humo-132` y `/var/lib/postgresql/humo-132-v2` (servidores detenidos), con pgTAP, pg_cron y un pg_net simulado instalados en el Postgres del contenedor. Nada de eso es del repo.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
