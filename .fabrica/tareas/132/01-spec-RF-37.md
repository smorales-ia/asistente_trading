# Spec · tarea 132 · RF-37 · Observabilidad: `jobs_runs`, healthchecks.io y Sentry

Estado: LISTA

- **Interfaz:** transversal (Supabase, Edge Functions y dashboard; Flujo E de IF-02) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 (tanda, bloque 4 «notificaciones y n8n: notificar, watchdog, error», con RF-29 y RF-31)

## 1. Objetivo
Que el radar avise solo cuando algo deja de andar, sin que Sergio tenga que mirar: cada cron y cada Edge Function deja
su fila en `jobs_runs`; healthchecks.io recibe un ping de cada cron y avisa si uno no llega en su ventana; y Sentry recibe
los errores de las Edge Functions y del servidor del dashboard, sin payloads ni secretos (RNF-06).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-37**: «`jobs_runs` en cada cron y Edge Function; healthchecks.io (un check por cron + keep-alive); Sentry
  en Edge Functions y dashboard (sin payloads ni secretos)». Listo cuando: «Un cron que no hace ping en su ventana genera
  aviso en healthchecks; Sentry recibe el error de una Edge Function forzada en pruebas». El mapa no marca ⚠ en RF-37.
- **Spec §10 RNF-06** (`jobs_runs` en todo cron, función y workflow; healthchecks.io como testigo externo; Sentry sin
  payloads) · **RNF-05** (`ingest` < 300 ms; `jobs_runs` con duración) · **RNF-04** (secretos nunca en código, tests, logs ni
  informes) · **RT-08** (tests sin servicios reales).
- **Spec §6.3** fila `jobs_runs` (`job`, `inicio`, `fin`, `estado {ok, error, omitido}`, `detalle jsonb`; «cada cron, Edge
  Function y workflow escribe al empezar y al terminar») · **§6.4** crons: `vencer_senales()` `*/15 * * * *`,
  `lanzar_guardian()` `10 17 * * 1-5 America/New_York`, `refrescar_metricas()` `0 6 1 * *`.
- **Spec §4.2 Flujo E** («cada cron hace ping a healthchecks.io») · **§9.2** disparos de `RD-watchdog`, `RD-semana`,
  `RD-informe` · **§2.2** línea 151 (Sentry: servidor con `@sentry/nextjs` y Edge Functions con `npm:@sentry/deno`) ·
  **§12.2** (Sentry: `SENTRY_DSN` por ambiente; healthchecks.io: «un check por cron + keep-alive», `HEALTHCHECKS_PING_*`) ·
  **§16.1** (Sentry vigila solo `production`; `dev` queda fuera) · **§11 RT-04** (keep-alive de Supabase Free).
- **ADR-003** (`docs/brain/decisiones/ADR-003-despertador-supabase-n8n.md`): healthchecks.io solo recibe pings; el
  despertador es `RD-despertador`; «el aviso por falla llega con el keep-alive de healthchecks (RF-37)».
- Skills: `plataforma-datos` (secretos de funciones SQL en Vault; RPC `security definer` con `search_path` fijo; URL nunca
  fija; pgTAP), `plataforma-automatizacion` (a Sentry solo el status, nunca el payload), `stack-app` (Sentry servidor y
  Deno; nunca payloads, secretos ni precios de una señal en el evento; dependencias con versión exacta; Vitest co-ubicado),
  `reglas-proyecto`.
- **Specs hermanas leídas** (Grep `RF-37` en la tanda): lo que dejan aquí y dónde queda.
  - `01-spec-RF-21.md` NO: «`jobs_runs`, healthchecks.io y Sentry en `ingest`» → SÍ. Sus C12 y C13 limitan `ingest/index.ts`
    (sin `fetch(`, un solo `.from(` y tres `Deno.env.get`): esta spec los respeta (C10).
  - `01-spec-RF-22.md` NO: «Ping a healthchecks.io y Sentry» → Sentry en `detectar` en el SÍ. El ping por cada
    lanzamiento de `detectar` no: es un trigger, no un cron (ver NO).
  - `01-spec-RF-23.md` NO («Sentry y healthchecks.io») → Sentry en `detectar`, SÍ. `detectar` ya escribe `jobs_runs`.
  - `01-spec-RF-24.md` NO («el ping a healthchecks.io y Sentry del guardián») → SÍ (check `guardian` y Sentry). Su C14 fija
    los comandos de sus dos crons: esta spec no los toca.
  - `01-spec-RF-27.md` NO («Sentry y healthchecks.io») → la regla de C9 alcanza a `redactar` (bloque 7, se construye
    después: P4).
  - `01-spec-RF-29.md` NO («Ping a healthchecks.io y Sentry») → Sentry y `jobs_runs` en `ingest-pushover`, SÍ. Su C1 fija el
    comando del cron `reintentar_notificaciones` y su S6 escribe `jobs_runs` solo si tocó filas (P2).
  - `01-spec-RF-31.md` NO («Crear los checks en healthchecks.io y Sentry; aquí solo el nodo que hace el ping») → el
    inventario de checks, SÍ. Su C28 deja `RD-despertador.json` sin cambios en esta tanda (P1).
  - `01-spec-RF-25.md` (crea `vencer_senales()` y su cron; no escribe `jobs_runs`; su C dice que el comando «contiene
    `vencer_senales()`») · `01-spec-RF-28.md` (bloqueada; su cron `refrescar_metricas` llega en el bloque 5: P3).
- **Premisa medida (FA-48):** no existe `supabase/functions/` ni `infra/`. Ningún archivo del producto usa Sentry o
  healthchecks (Grep: solo la fábrica, `plataformas/sentry/` y docs). `apps/dashboard/package.json` no trae `@sentry/*` ni
  hay `instrumentation.ts`. `supabase/migrations/` llega a `0011`; la tanda ocupa `0012`–`0017` antes de este bloque y
  RF-27 toma `0020`. `scripts/producto/test-hooks.mjs` corre los `*.check.mjs` de `scripts/producto/`. Nada de RF-37 está hecho.
- Pedido: sin adjuntos. Issue #132 sin «Respuestas».

## 3. Alcance
**SÍ**
- *Edge Functions, módulo común `supabase/functions/_shared/`:*
  - `observabilidad.ts` (solo APIs web, sin `Deno.*` ni `npm:`): `limpiarEvento` (el filtro de Sentry, S3) y
    `conObservabilidad(manejar, { funcion, capturar, registrar, esperarFondo })`, que envuelve el manejador de una función.
    - Devuelve la respuesta del manejador sin cambios.
    - Si el manejador lanza un error, responde 500 `{"ok":false}`. Si lanza o responde ≥ 500, se lo pasa a `capturar`.
    - Con `registrar`, deja `jobs_runs` al empezar y al terminar: `estado` según el código HTTP (S4) y `detalle = {"http": <código>}`.
    - El trabajo de fondo (terminar el registro, mandar a Sentry) nunca retrasa la respuesta y se entrega a
      `esperarFondo`. Un fallo de ese trabajo nunca cambia la respuesta.
  - `jobs.ts`: `crearRegistroJobs({ url, clave, fetch })`, que escribe `jobs_runs` por PostgREST con el service role.
  - `sentry.ts` (solo Deno): `iniciarSentry(funcion)`, con `npm:@sentry/deno` en versión exacta. Lee `SENTRY_DSN` y
    `SENTRY_ENVIRONMENT` (S5), usa `sendDefaultPii: false`, `tracesSampleRate: 0` y `beforeSend` = `limpiarEvento`. Sin
    `SENTRY_DSN` no manda nada. También trae `esperarFondo`, con `EdgeRuntime.waitUntil` si existe.
- `index.ts` de `ingest`, `ingest-pushover`, `detectar` y `guardian` envueltos con `conObservabilidad` y Sentry. `ingest` e
  `ingest-pushover` (no escriben `jobs_runs` por sí mismas) usan además `crearRegistroJobs`. Las otras dos ya lo escriben
  (RF-23, RF-24) y no duplican filas.
- Toda Edge Function futura (`supabase/functions/<f>/index.ts`, `<f>` sin `_` al inicio) queda obligada a lo mismo por una
  prueba que recorre la carpeta (C9).
- *Base, migración `0018_radar_observabilidad.sql`:*
  - Función de trigger `public.ping_healthchecks()` y trigger `jobs_runs_ping_healthchecks` (`after insert or update` en
    `jobs_runs`, por fila). Cuando una fila **llega** a `estado` `ok` u `omitido`, encola por `pg_net` un `GET` a la URL de
    Vault `healthchecks_<job>`. Con `error` no hace ping, y healthchecks avisa por la falta en su ventana. Sin esa clave en
    Vault no hace nada. Un fallo del ping nunca revierte la escritura de `jobs_runs` (S6).
  - `public.cron_vencer_senales()`: deja `jobs_runs` (`job = 'vencer_senales'`) al empezar y al terminar alrededor de
    `public.vencer_senales()`. Con `ok` y `detalle = {}`, o con `error` y `detalle = {"sqlstate": <código>}`, sin el texto
    del error y sin propagar la excepción.
  - El cron `vencer_senales` se vuelve a programar con el mismo horario y el comando `select public.cron_vencer_senales()`.
  - Las dos funciones son `security definer` con `set search_path = ''`, sin permiso de ejecución para `anon`,
    `authenticated` ni `service_role`.
  - Su pgTAP.
- *healthchecks.io:* inventario `infra/healthchecks/checks.json` con un check por cron (seis, tabla de C19), que Sergio usa
  para crearlos. Va con una prueba que falla si un cron de las migraciones o un workflow de n8n con disparo programado no
  tiene su check, o si el JSON del workflow no nombra la variable de su ping.
- *Dashboard:* Sentry de servidor. `apps/dashboard/instrumentation.ts` inicializa `@sentry/nextjs` en versión exacta en
  `register()`, para los runtimes `nodejs` y `edge`, solo con `SENTRY_DSN`. Usa `environment` = `VERCEL_ENV` o
  `development`, `sendDefaultPii: false`, `tracesSampleRate: 0` y `beforeSend` = `limpiarEvento` de
  `apps/dashboard/lib/observabilidad.ts`. Exporta `onRequestError`.
  - Sin Sentry en el navegador ni `NEXT_PUBLIC_SENTRY_*`.

**NO**
- Crear `jobs_runs`, sus columnas, `check` o RLS (→ #132 · RF-20, bloque 1 · Spec §6.3).
- `jobs_runs` propio de `detectar`, `guardian`, `redactar`, `lanzar_detectar`, `lanzar_guardian`, `avisar_notificacion` y
  de los workflows `RD-*`, y el nodo de ping de `RD-watchdog`, `RD-semana` y `RD-informe`. Ya están en el SÍ de sus specs:
  → #132 · RF-23 · RF-24 · RF-27 · RF-22 · RF-29 · RF-31 (Spec §4.3, §6.3, §9.2).
- Cambiar los comandos de los crons `lanzar_guardian_2110_utc`, `lanzar_guardian_2210_utc` (RF-24 C14) y
  `reintentar_notificaciones` (RF-29 C1), o redefinir funciones de otros bloques (`vencer_senales`, `lanzar_guardian`,
  `reintentar_notificaciones`). Solo se envuelve `vencer_senales` desde una función nueva.
- El check de `reintentar_notificaciones`: hoy no hay emisor diario (RF-29 S6). Queda en P2.
- El ping del keep-alive en `n8n/workflows/pruebas/RD-despertador.json`, que RF-31 C28 deja sin cambios en esta tanda. Queda
  en P1, y el inventario aún no trae ese check.
- Un check por cada lanzamiento de `detectar`: RF-37 pide «un check por cron» y `lanzar_detectar` es un trigger. La falta
  de `detectar` la vigila `RD-watchdog` (Spec §4.2 Flujo E; → #132 · RF-31).
- El cron `refrescar_metricas` y su `jobs_runs` (RF-28, bloque 5, hoy bloqueada: P3). Aquí solo su check en el inventario.
- La Edge Function `semana` (sin dueño en la tanda, `01-spec-RF-31.md` P1). Si se crea, C9 la obliga a lo mismo.
- El ping de falla inmediata de healthchecks (`/fail`): la Spec pide solo el aviso por falta de ping (§8).
- Crear los checks en healthchecks.io, sus integraciones de aviso, el proyecto o las alertas de Sentry, o cargar
  `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `HEALTHCHECKS_PING_*` o las claves `healthchecks_*` de Vault en Doppler,
  `supabase secrets`, Vercel o n8n. Lo hace Sergio: pendiente del PR. Ningún script llama a la API de healthchecks.io ni de Sentry.
- Una puerta para forzar errores en producción (cabecera, parámetro o ruta de prueba): el error forzado se prueba con
  dobles en Vitest (C2, C3) y, en `dev`, con un pedido mal formado (§6).
- Sentry en el navegador, `withSentryConfig` en `next.config.ts`, subir mapas de código fuente o `SENTRY_AUTH_TOKEN`.
- Tocar `supabase/migrations/0001`–`0017`, `supabase/seed.sql`, `scripts/producto/gate-paso.mjs`, `.github/**`,
  `n8n/workflows/**`, `tsconfig*` o un `vitest.config.*`; agregar dependencias de testing.
- Actualizar `docs/brain/supabase.md` o `docs/brain/ambientes.md` con los nombres nuevos (claves `healthchecks_*` de Vault,
  `SENTRY_ENVIRONMENT`): es un pendiente del PR.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/functions/_shared/observabilidad.ts` | crear | `limpiarEvento`, `conObservabilidad`; solo APIs web |
| `supabase/functions/_shared/observabilidad.test.ts` | crear | Vitest de C1–C6 y C9 |
| `supabase/functions/_shared/jobs.ts` | crear | `crearRegistroJobs({ url, clave, fetch })` por PostgREST |
| `supabase/functions/_shared/jobs.test.ts` | crear | Vitest de C7 (`fetch` simulado) |
| `supabase/functions/_shared/sentry.ts` | crear | `iniciarSentry(funcion)` y `esperarFondo`; `npm:@sentry/deno@<versión exacta>` |
| `supabase/functions/ingest/index.ts` | modificar | `conObservabilidad` + `iniciarSentry('ingest')` + `crearRegistroJobs` |
| `supabase/functions/ingest-pushover/index.ts` | modificar | `conObservabilidad` + `iniciarSentry('ingest-pushover')` + `crearRegistroJobs` |
| `supabase/functions/detectar/index.ts` | modificar | `conObservabilidad` + `iniciarSentry('detectar')` |
| `supabase/functions/guardian/index.ts` | modificar | `conObservabilidad` + `iniciarSentry('guardian')` |
| `supabase/migrations/0018_radar_observabilidad.sql` | crear | `ping_healthchecks()` + trigger, `cron_vencer_senales()`, nuevo comando del cron `vencer_senales`, `revoke` |
| `supabase/tests/0018_radar_observabilidad.test.sql` | crear | pgTAP de C11–C17 |
| `infra/healthchecks/checks.json` | crear | inventario de los seis checks (C19) |
| `scripts/producto/healthchecks.check.mjs` | crear | `node --test` de C19 y C20; exporta `revisar(raiz)` |
| `apps/dashboard/lib/observabilidad.ts` | crear | `limpiarEvento` del dashboard |
| `apps/dashboard/lib/observabilidad.test.ts` | crear | Vitest de C21 |
| `apps/dashboard/instrumentation.ts` | crear | `register()` con `Sentry.init` y `onRequestError` |
| `apps/dashboard/instrumentation.test.ts` | crear | Vitest de C22 (`vi.mock('@sentry/nextjs')`) |
| `apps/dashboard/package.json` | modificar | `@sentry/nextjs` en versión exacta |
| `pnpm-lock.yaml` | modificar | lo que deja `pnpm install --lockfile-only` |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca `n8n/workflows/prd/**`).

**Del cambio.** Datos inventados: `clave = 'clave-de-prueba-no-real'`, `url = 'http://localhost:54321'`, URL de ping
`http://host.docker.internal:8000/ping/prueba-1`, DSN `https://publica@o0.ingest.invalid/1`. Sin pantalla ni botón: no
aplican Regla D ni el mensaje canónico de la UI. El camino de error es el código HTTP, `{"ok":false}` y `jobs_runs` en
`error`. Antes de Vitest en la nube: `test -d node_modules || pnpm install --frozen-lockfile`.

*Envoltorio de las Edge Functions · `supabase/functions/_shared/observabilidad.test.ts`*
- **C1** · Dado `manejar` que responde `200` con cuerpo `{"ok":true}` y cabecera `x-prueba: 1`, y `capturar = vi.fn()` ·
  Cuando se llama `conObservabilidad(manejar, { funcion: 'ingest', capturar })` con un `POST` · Entonces la respuesta tiene
  `status` 200, texto `{"ok":true}` y la cabecera `x-prueba: 1`, y `capturar` no se llamó. Con `manejar` que responde 401
  `{"ok":false}`, la respuesta es esa misma y `capturar` tampoco se llama.
  · **Verifica:** `supabase/functions/_shared/observabilidad.test.ts` › «C1 · la respuesta pasa sin cambios»
- **C2** · Dado `manejar` que lanza `new Error('fallo con 2650.5 y k-prueba-123')` · Cuando se llama el envoltorio con
  `funcion: 'detectar'` · Entonces responde `status` 500 con texto exactamente `{"ok":false}`, y `capturar` se llamó una vez
  con ese mismo error y `{ funcion: 'detectar' }`. El texto de la respuesta no contiene `2650.5` ni `k-prueba-123`
  (el error forzado de RF-37 «Listo cuando»).
  · **Verifica:** `supabase/functions/_shared/observabilidad.test.ts` › «C2 · un error lanzado va a Sentry y responde 500»
- **C3** · Dado `manejar` que responde `500` con cuerpo `{"error":"guardian_fallo"}` · Cuando se llama el envoltorio con
  `funcion: 'guardian'` · Entonces la respuesta sigue siendo 500 con ese mismo cuerpo, y `capturar` se llamó una vez con un
  `Error` cuyo `message` es exactamente `http_500` y con `{ funcion: 'guardian' }`.
  · **Verifica:** `supabase/functions/_shared/observabilidad.test.ts` › «C3 · una respuesta 5xx también va a Sentry»
- **C4** · Dado `registrar = { empezar: vi.fn().mockResolvedValue('j-1'), terminar: vi.fn().mockResolvedValue(undefined) }`
  y `esperarFondo = vi.fn()` · Cuando el envoltorio con `funcion: 'ingest'` atiende cuatro pedidos, cuyo `manejar` responde
  200, 403, 503 y lanza un error · Entonces, en cada uno, `empezar` se llamó una vez con `'ingest'` y `terminar` una vez
  con `('j-1', 'ok', { http: 200 })`, `('j-1', 'omitido', { http: 403 })`, `('j-1', 'error', { http: 503 })` y
  `('j-1', 'error', { http: 500 })` (S4). `detalle` no trae otras claves, y `esperarFondo` se llamó al menos una vez por
  pedido con una `Promise`.
  · **Verifica:** `supabase/functions/_shared/observabilidad.test.ts` › «C4 · jobs_runs al empezar y al terminar según el código»
- **C5** · Dado `manejar` que responde 200 `{"ok":true}`, en tres casos: (a) `empezar` y `terminar` que nunca resuelven
  (`new Promise(() => {})`); (b) `empezar` que rechaza; (c) `empezar` que resuelve `'j-1'` y `terminar` que lanza. Y un
  cuarto caso (d) con `manejar` que lanza y `capturar` que nunca resuelve · Cuando se llama el envoltorio en cada caso ·
  Entonces la promesa de la respuesta resuelve antes de 1 s, con 200 `{"ok":true}` en (a), (b) y (c) y 500 `{"ok":false}`
  en (d), y ninguna excepción sale del envoltorio. En (b) `terminar` no se llama.
  · **Verifica:** `supabase/functions/_shared/observabilidad.test.ts` › «C5 · el fondo nunca retrasa ni rompe la respuesta»
- **C6** · Dado este evento de Sentry:
  ```
  { event_id: 'e1', level: 'error', message: 'precio 2650.5',
    request: { url: 'https://x.invalid/radar?k=1', headers: { authorization: 'Bearer token-prueba' }, data: '{"k":"secreto-prueba"}', cookies: 'a=b', query_string: 'k=1' },
    extra: { payload: { k: 'secreto-prueba' } }, user: { email: 'persona@ejemplo.invalid', ip_address: '203.0.113.5' },
    breadcrumbs: [{ message: 'fetch secreto-prueba' }], contexts: { trace: { trace_id: 't' } },
    tags: { funcion: 'detectar', runtime: 'deno', simbolo: 'OANDA:XAUUSD' },
    exception: { values: [
      { type: 'Error', value: 'fallo con 2650.5', stacktrace: { frames: [{ filename: 'index.ts', function: 'f', lineno: 3, vars: { k: 'secreto-prueba' } }] } },
      { type: 'Error', value: 'http_500' } ] } }
  ```
  Cuando se llama `limpiarEvento(evento)` · Entonces el resultado no tiene las claves `request`, `extra`, `user`,
  `breadcrumbs` ni `contexts`. `tags` es exactamente `{ funcion: 'detectar', runtime: 'deno' }` y `message` es
  `'[filtrado]'`. El primer `value` es `'[filtrado]'` y el segundo queda `'http_500'` (S3). Los `frames` conservan
  `filename`, `function` y `lineno`, sin `vars`, y `event_id`, `level` y los `type` quedan iguales. Además,
  `JSON.stringify(resultado)` no contiene `secreto-prueba`, `2650.5`, `token-prueba`, `persona@`, `203.0.113.5` ni `XAUUSD`.
  · **Verifica:** `supabase/functions/_shared/observabilidad.test.ts` › «C6 · Sentry sin payloads, secretos ni precios»

*Registro en `jobs_runs` · `supabase/functions/_shared/jobs.test.ts`*
- **C7** · Dado `crearRegistroJobs({ url, clave, fetch })`, con `fetch` simulado que responde 201 `[{"id":"j-1"}]` y
  después 204 · Cuando se llama `empezar('ingest')` y luego `terminar('j-1', 'ok', { http: 200 })` · Entonces:
  - `empezar` resuelve `'j-1'`;
  - el primer `fetch` es `POST` a `http://localhost:54321/rest/v1/jobs_runs`, con cabeceras `apikey` y
    `Authorization: Bearer clave-de-prueba-no-real` y `Prefer: return=representation`, y un cuerpo JSON con exactamente las
    claves `job` (`'ingest'`) e `inicio` (fecha ISO-8601 UTC);
  - el segundo es `PATCH` a `http://localhost:54321/rest/v1/jobs_runs?id=eq.j-1`, con un cuerpo con exactamente `fin`
    (ISO-8601), `estado` (`'ok'`) y `detalle` (`{"http":200}`).

  Y si `fetch` rechaza o responde 500 con el cuerpo `detalle-interno-db`, `empezar` resuelve `null` y `terminar` resuelve
  sin lanzar. Ningún argumento a `console.*` contiene `clave-de-prueba-no-real` ni `detalle-interno-db`.
  · **Verifica:** `supabase/functions/_shared/jobs.test.ts` › «C7 · jobs_runs por PostgREST con el service role»

*Sentry en Deno y funciones envueltas*
- **C8** · Dado `supabase/functions/_shared/` · Cuando se buscan sus importaciones y variables · Entonces:
  - `grep -oE "npm:@sentry/deno@[0-9]+\.[0-9]+\.[0-9]+['\"]" supabase/functions/_shared/sentry.ts` imprime una línea;
  - `grep -oE "Deno\.env\.get\(['\"][A-Z_]+['\"]\)" supabase/functions/_shared/sentry.ts | sort -u` imprime exactamente
    `SENTRY_DSN` y `SENTRY_ENVIRONMENT`;
  - `grep -cE "sendDefaultPii: false|tracesSampleRate: 0|beforeSend|limpiarEvento" supabase/functions/_shared/sentry.ts`
    da 3 o más;
  - `grep -cE "Deno\.|npm:" supabase/functions/_shared/observabilidad.ts supabase/functions/_shared/jobs.ts` da 0 en los dos.
  · **Verifica:** los cuatro comandos, con esa salida.
- **C9** · Dado `supabase/functions/` · Cuando la prueba recorre cada carpeta `<f>` que no empieza con `_` y tiene
  `index.ts` · Entonces cada `index.ts` contiene `conObservabilidad(` y una importación de `../_shared/sentry.ts`, y los de
  `ingest` e `ingest-pushover` contienen además `crearRegistroJobs(`. Hoy son, al menos, `ingest`, `ingest-pushover`,
  `detectar` y `guardian`. La prueba falla y nombra la carpeta si una no cumple (probado con una carpeta temporal).
  · **Verifica:** `supabase/functions/_shared/observabilidad.test.ts` › «C9 · toda Edge Function lleva Sentry»
- **C10** · Dado la rama con esta RF · Cuando se corren los comandos de las specs hermanas sobre los `index.ts` envueltos ·
  Entonces siguen dando lo que ellas piden:
  - `grep -nE "radar-core|@radar/core|\.rpc\(|functions\.invoke|fetch\(" supabase/functions/ingest/ingest.ts supabase/functions/ingest/index.ts`
    no imprime nada;
  - `grep -oE "Deno\.env\.get\(['\"][A-Z_]+['\"]\)" supabase/functions/ingest/index.ts | sort -u` imprime solo `TV_SECRET`,
    `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` (RF-21 C12 y C13);
  - `grep -oE "Deno\.env\.get\(['\"][A-Z_0-9]+['\"]\)" supabase/functions/ingest-pushover/index.ts | sort -u` imprime solo
    `N8N_HMAC_SECRET`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` (RF-29 C25);
  - `pnpm deno:check` termina con código 0 y su salida nombra los cuatro `index.ts`.
  · **Verifica:** los cuatro comandos. Si en la nube `deno` no alcanza el registro npm, el `deno check` queda NO
  VERIFICABLE en la sesión y lo mide el gate del CI.

*Ping a healthchecks.io desde la base · `supabase/tests/0018_radar_observabilidad.test.sql`*
- **C11** · Dado la base local con `0018_radar_observabilidad.sql` aplicada · Cuando se inspecciona · Entonces:
  - `public.ping_healthchecks()` (devuelve `trigger`) y `public.cron_vencer_senales()` tienen `prosecdef = true` y
    `proconfig` con `search_path=""`;
  - existe el trigger `jobs_runs_ping_healthchecks` en `public.jobs_runs`, `AFTER` · `INSERT OR UPDATE` · `ROW`, que ejecuta
    `public.ping_healthchecks`;
  - `has_function_privilege` da `false` en las dos para `anon`, `authenticated` y `service_role`;
  - `cron.job` tiene `vencer_senales` con `schedule = '*/15 * * * *'` y `command = 'select public.cron_vencer_senales()'`,
    que sigue conteniendo `vencer_senales()` (RF-25).
  · **Verifica:** `supabase/tests/0018_radar_observabilidad.test.sql` › «C11 · funciones, trigger, permisos y cron»
- **C12** · Dado Vault con `healthchecks_vencer_senales = 'http://host.docker.internal:8000/ping/prueba-1'` · Cuando
  `service_role` inserta en `jobs_runs` una fila `job = 'vencer_senales'`, `estado = 'ok'`, con `inicio` y `fin`, y después
  otra igual con `estado = 'omitido'` · Entonces `net.http_request_queue` gana exactamente 1 fila por inserción, con
  `method = 'GET'` y `url = 'http://host.docker.internal:8000/ping/prueba-1'`.
  · **Verifica:** `supabase/tests/0018_radar_observabilidad.test.sql` › «C12 · ok u omitido hacen ping»
- **C13** · Dado el Vault de C12 · Cuando se inserta una fila `job = 'vencer_senales'`, `estado = 'error'` · Entonces la cola
  no crece y la fila queda en `jobs_runs` (sin ping, healthchecks avisa por la falta en su ventana).
  · **Verifica:** `supabase/tests/0018_radar_observabilidad.test.sql` › «C13 · un error no hace ping»
- **C14** · Dado el Vault de C12 · Cuando se inserta una fila `job = 'vencer_senales'` sin `estado` ni `fin`, después se
  actualiza a `estado = 'ok'` con `fin`, y después se actualiza solo su `detalle` · Entonces la cola gana 0 filas con la
  inserción, 1 con la primera actualización y 0 con la segunda.
  · **Verifica:** `supabase/tests/0018_radar_observabilidad.test.sql` › «C14 · un ping por llegada a un estado final»
- **C15** · Dado Vault sin claves `healthchecks_detectar` ni `healthchecks_RD-watchdog` · Cuando se insertan filas
  `estado = 'ok'` con `job = 'detectar'` y `job = 'RD-watchdog'` · Entonces la cola no crece y las dos filas quedan en
  `jobs_runs`. Y `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|hc-ping\.com|healthchecks\.io"
  supabase/migrations/0018_radar_observabilidad.sql` da `0`, y `node scripts/producto/supabase-validar.mjs` termina con
  código 0.
  · **Verifica:** `supabase/tests/0018_radar_observabilidad.test.sql` › «C15 · sin clave en Vault no hay ping ni error», y
  los dos comandos con esa salida.
- **C16** · Dado el Vault de C12 · Cuando se ejecuta el `command` de `cron.job` con `jobname = 'vencer_senales'` ·
  Entonces `jobs_runs` gana exactamente 1 fila `job = 'vencer_senales'`, `estado = 'ok'`, `detalle = '{}'`, con `inicio` y
  `fin` no nulos y `fin >= inicio`, y la cola gana 1 `GET` a la URL de C12.
  · **Verifica:** `supabase/tests/0018_radar_observabilidad.test.sql` › «C16 · el cron de vencer_senales deja jobs_runs y ping»
- **C17** · Dado, dentro de la transacción del test, `public.vencer_senales()` redefinida con su misma firma para que lance
  `raise exception 'forzado 2650.5'` · Cuando se llama `public.cron_vencer_senales()` · Entonces la llamada no lanza error,
  `jobs_runs` gana 1 fila `job = 'vencer_senales'`, `estado = 'error'` y `detalle = '{"sqlstate": "P0001"}'` (sin
  `forzado` ni `2650.5`), y la cola no crece.
  · **Verifica:** `supabase/tests/0018_radar_observabilidad.test.sql` › «C17 · un fallo del cron queda en error sin ping»

*Inventario de checks · `scripts/producto/healthchecks.check.mjs`*
- **C18** · Dado el repositorio · Cuando se corre `node --test scripts/producto/healthchecks.check.mjs` y `pnpm test:hooks`
  · Entonces los dos terminan con código 0, y la salida de `node scripts/producto/test-hooks.mjs --lista` nombra
  `scripts/producto/healthchecks.check.mjs`.
  · **Verifica:** los tres comandos, con esa salida.
- **C19** · Dado `infra/healthchecks/checks.json` · Cuando se lee · Entonces es un arreglo de exactamente 6 objetos. Cada
  uno tiene exactamente las claves `nombre`, `fuente` (arreglo), `job`, `cron`, `tz`, `gracia_min`, `variable` y `vault`, con
  estos valores (S7):

  | nombre | fuente | job | cron | tz | gracia_min | variable | vault |
  |---|---|---|---|---|---|---|---|
  | `vencer-senales` | `vencer_senales` | `vencer_senales` | `*/15 * * * *` | `UTC` | 10 | `HEALTHCHECKS_PING_VENCER_SENALES` | `healthchecks_vencer_senales` |
  | `guardian` | `lanzar_guardian_2110_utc`, `lanzar_guardian_2210_utc` | `guardian` | `10 17 * * 1-5` | `America/New_York` | 30 | `HEALTHCHECKS_PING_GUARDIAN` | `healthchecks_guardian` |
  | `refrescar-metricas` | `refrescar_metricas` | `refrescar_metricas` | `0 6 1 * *` | `UTC` | 60 | `HEALTHCHECKS_PING_REFRESCAR_METRICAS` | `healthchecks_refrescar_metricas` |
  | `rd-watchdog` | `RD-watchdog` | `null` | `*/15 19-21 * * 1-5` | `America/Santiago` | 10 | `HEALTHCHECKS_PING_RD_WATCHDOG` | `null` |
  | `rd-semana` | `RD-semana` | `null` | `30 19 * * 0` | `America/Santiago` | 60 | `HEALTHCHECKS_PING_RD_SEMANA` | `null` |
  | `rd-informe` | `RD-informe` | `null` | `0 7 1 * *` | `America/Santiago` | 1500 | `HEALTHCHECKS_PING_RD_INFORME` | `null` |

  En cada fila con `job`, `vault` es `healthchecks_` + `job`, la clave que lee `ping_healthchecks()`. El texto del archivo no
  contiene `http`, `hc-ping` ni un UUID.
  · **Verifica:** `scripts/producto/healthchecks.check.mjs` › «C19 · un check por cron con su ventana»
- **C20** · Dado `revisar(raiz)`, exportada de `healthchecks.check.mjs` · Cuando se corre sobre el repositorio y sobre
  carpetas temporales · Entonces:
  - sobre el repositorio devuelve `[]`;
  - cada `cron.schedule('<nombre>'` de `supabase/migrations/*.sql` está en alguna `fuente`, salvo
    `reintentar_notificaciones` (lista de excepciones del archivo, con su motivo «P2»);
  - cada `n8n/workflows/pruebas/RD-*.json` con un nodo `n8n-nodes-base.scheduleTrigger` está en alguna `fuente`, salvo
    `RD-despertador` («P1»), y su texto contiene la `variable` de su check;
  - una carpeta temporal con una migración que trae `cron.schedule('cron_nuevo', '0 1 * * *', $$select 1$$)` devuelve un
    problema que nombra `cron_nuevo`;
  - una migración con `cron.schedule(job_name := 'x', …)` (otra forma, que no se puede leer) devuelve un problema que nombra
    el archivo;
  - un `RD-otro.json` con `scheduleTrigger` sin check devuelve un problema que nombra `RD-otro`.
  · **Verifica:** `scripts/producto/healthchecks.check.mjs` › «C20 · ningún cron sin su check»

*Sentry en el dashboard*
- **C21** · Dado el evento de C6 · Cuando se llama `limpiarEvento` de `apps/dashboard/lib/observabilidad.ts` · Entonces el
  resultado cumple todo lo que pide C6 (mismas claves quitadas, `tags` permitidos `funcion` y `runtime`, `value` y `message`
  filtrados con la regla de S3).
  · **Verifica:** `apps/dashboard/lib/observabilidad.test.ts` › «C21 · Sentry del dashboard sin payloads ni secretos»
- **C22** · Dado `vi.mock('@sentry/nextjs')` · Cuando se llama `register()` de `apps/dashboard/instrumentation.ts` con
  `SENTRY_DSN = 'https://publica@o0.ingest.invalid/1'`, `NEXT_RUNTIME = 'nodejs'` y `VERCEL_ENV = 'preview'`; después con
  `NEXT_RUNTIME = 'edge'`; y después sin `SENTRY_DSN` · Entonces:
  - en los dos primeros, `init` se llamó una vez con un objeto que tiene `dsn` igual a ese valor, `environment: 'preview'`,
    `sendDefaultPii: false`, `tracesSampleRate: 0` y `beforeSend` igual a `limpiarEvento` del dashboard;
  - sin `VERCEL_ENV`, `environment` es `'development'`;
  - sin `SENTRY_DSN`, `init` no se llama;
  - el módulo exporta `onRequestError`, que es el `captureRequestError` del módulo simulado.
  · **Verifica:** `apps/dashboard/instrumentation.test.ts` › «C22 · Sentry de servidor solo con DSN»
- **C23** · Dado la rama · Cuando se revisan dependencias y archivos · Entonces:
  - `grep -oE '"@sentry/nextjs": "[0-9]+\.[0-9]+\.[0-9]+"' apps/dashboard/package.json` imprime una línea, con la misma
    versión que `npm:@sentry/deno@` en `supabase/functions/_shared/sentry.ts` (S5);
  - `grep -c "@sentry/nextjs" pnpm-lock.yaml` da 1 o más;
  - `grep -rnE "NEXT_PUBLIC_SENTRY|@radix-ui" apps/dashboard --include=*.ts --include=*.tsx --include=package.json --exclude-dir=node_modules --exclude-dir=.next`
    no imprime nada;
  - no existen `apps/dashboard/instrumentation-client.ts` ni `apps/dashboard/sentry.client.config.ts`;
  - `git diff origin/dev...HEAD --stat -- apps/dashboard/next.config.ts ':(exclude).fabrica'` sale vacío;
  - `pnpm --filter dashboard typecheck`, `pnpm --filter dashboard test` y `pnpm --filter dashboard build` terminan con
    código 0.
  · **Verifica:** esos comandos, con esa salida.
- **C24** · Dado el diff de la tarea · Cuando se corren `pnpm portabilidad:check` y `pnpm exec vitest run --dir supabase/functions`
  · Entonces los dos terminan con código 0.
  · **Verifica:** los dos comandos.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo suben `supabase/migrations/0018_radar_observabilidad.sql` (`riesgo.reglas_proyecto`),
  `supabase/functions/ingest/index.ts` (entrada del webhook, alto en `riesgo.reglas_proyecto`), `apps/dashboard/package.json`
  y `pnpm-lock.yaml` (contrato de riesgo). `apps/dashboard/instrumentation.ts` puede contar como configuración del framework.
  El resto de `supabase/functions/**` es medio. La tanda ya sale alta: nunca entra con auto-merge.
- **Escrituras irreversibles o hacia afuera:** al llegar a `dev`, `supabase-deploy.yml` aplica `0018` en `iapro-dev`. Desde
  ahí, el trigger de `jobs_runs` y el cron `vencer_senales` reprogramado (cada 15 min deja una fila en `jobs_runs`, unas 96
  al día) corren solos. Cuando Sergio cargue las claves `healthchecks_*` en Vault, la base manda `GET` reales a
  healthchecks.io. Las funciones desplegadas mandan errores a Sentry solo si `SENTRY_DSN` está en `supabase secrets`, y el
  dashboard de Vercel, solo si está en sus variables. Ningún test ni sesión llama a healthchecks.io, a Sentry ni a un
  proyecto remoto (RT-08): Sentry con `vi.mock` y dobles, pings con `net.http_request_queue` en la base local.
- **Seguridad:** las URL de ping son secretas (quien las tiene puede marcar un check como vivo). Viven en Vault y en Doppler
  (`HEALTHCHECKS_PING_*`), nunca en una migración ni en el inventario (C15, C19). `limpiarEvento` quita request, cuerpo,
  cabeceras, usuario, rastro y variables locales, y filtra los textos de error (C6, C21). Por eso a Sentry no llegan ni
  payloads, ni secretos, ni precios.
- **Latencia (RNF-05):** `ingest` gana dos escrituras a `jobs_runs`, pero ninguna se espera antes de responder (C5). Su
  duración real en `iapro-dev` queda en `jobs_runs` (`fin - inicio`).
- **Ruido:** una respuesta 4xx de `ingest` (alguien que prueba la URL sin el secreto) deja una fila `omitido` en
  `jobs_runs`, que se ve en la pantalla Sistema (RF-35). La URL lleva un segmento aleatorio (Spec §7.2), así que deberían
  ser pocas.
- **Pendientes del PR para Sergio** (fuera de la nube):
  1. Crear en healthchecks.io los seis checks de `infra/healthchecks/checks.json` (cron, zona y gracia) con su aviso a
     Pushover o email.
  2. Copiar cada URL a Doppler (`variable`) y, en los que tienen `vault`, a Vault de `iapro-dev`.
  3. Cargar `SENTRY_DSN` (y `SENTRY_ENVIRONMENT`) en `supabase secrets` y en Vercel.
  4. Probar el error forzado en `dev`: un `POST` a `detectar` con un cuerpo mal formado responde 500 (RF-23) y debe aparecer
     en Sentry como `http_500` con `funcion = detectar`.
- **S1** · Número `0018`: RF-29 (primera RF del bloque 4) toma `0017` (`01-spec-RF-29.md` S1). RF-27 toma `0020` y RF-28 va
  después del bloque 4 · Fuente: specs hermanas; `scripts/producto/supabase-validar.mjs` (números correlativos).
- **S2** · El ping sale de `jobs_runs` y no de cada cron: así no se cambian los comandos ni las funciones de otros bloques
  (RF-24 C14, RF-29 C1). Toda fuente que deja `ok` u `omitido` en `jobs_runs` puede tener su check con solo una clave en
  Vault. El check del guardián mira `job = 'guardian'` (la Edge Function terminó), no a quien la lanza · Fuente: Spec §6.3
  (cada cron escribe `jobs_runs`), §4.2 Flujos D y E; ADR-003 (healthchecks solo recibe pings).
- **S3** · Regla del filtro: un `value` o un `message` pasa solo si calza con `^[a-z][a-z0-9_]{0,63}$` (códigos propios como
  `http_500` o `guardian_fallo`); si no, queda `[filtrado]`. Se quedan el tipo y las líneas del error. Los `tags` permitidos
  son `funcion` y `runtime`. La regla vive en dos copias, una en Deno y otra en Next, porque ninguno de los dos puede
  importar al otro; C6 y C21 prueban lo mismo en las dos · Fuente: RNF-06 («Sentry sin payloads»); skill `stack-app`
  («nunca payloads, secretos ni precios de una señal en el evento»).
- **S4** · `estado` según el código HTTP de la función: 2xx → `ok`; 4xx → `omitido` (el pedido se rechazó y la función
  anduvo); 5xx o error lanzado → `error`. `detalle` lleva solo `{"http": <código>}`: ni el payload ni la IP · Fuente: Spec
  §6.3 (`estado {ok, error, omitido}`); RNF-06.
- **S5** · `SENTRY_ENVIRONMENT` (Edge Functions; sin él, `development`) y `VERCEL_ENV` (dashboard) separan `production` de lo
  demás, porque Sentry vigila solo `production` (Spec §16.1). `@sentry/nextjs` y `@sentry/deno` van en la misma versión
  exacta (salen juntos del mismo repositorio de Sentry), la estable al construir · Fuente: Spec §2.2, §12.2, §16.1; skill
  `stack-app`.
- **S6** · Un fallo al leer Vault o al encolar el ping se traga dentro de `ping_healthchecks()`: perder un ping lo nota
  healthchecks (avisa por falta), y perder la fila de `jobs_runs` borraría la evidencia · Fuente: skill `plataforma-datos`;
  `01-spec-RF-22.md` (mismo criterio: el evento no se pierde).
- **S7** · Ventanas: los horarios salen de Spec §6.4 y §9.2. `RD-watchdog` usa una sola expresión que cubre sus dos disparos
  (`*/15 19-21` incluye las 19:45). Las gracias (10, 30, 60 y 1.500 min, esta última porque Claude Batch puede tardar hasta un
  día) son un valor inicial que Sergio cambia en healthchecks.io sin tocar código (P5) · Fuente: Spec §6.4, §9.2.

## 7. Preguntas abiertas
- P1 · **Keep-alive.** El keep-alive de healthchecks (RF-37, Spec §12.2) necesita que `RD-despertador` haga ping después de
  despertar a `iapro-dev` (ADR-003), pero RF-31 C28 deja `RD-despertador.json` sin cambios en esta tanda y ADR-003 lo
  mueve a `radar-n8n-pruebas` más adelante. ¿Se agrega ese nodo (`HEALTHCHECKS_PING_KEEP_ALIVE`, `0 9,21 * * *` America/Santiago)
  en una tarea aparte o al mover el workflow? Mientras tanto el inventario no trae ese check, para que no avise en falso ·
  **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-37, §11 RT-04; ADR-003; `01-spec-RF-31.md` C28.
- P2 · **Check de `reintentar_notificaciones`.** Corre cada minuto y RF-29 S6 escribe `jobs_runs` solo cuando tocó filas, así
  que un check suyo avisaría en falso casi siempre. Spec §6.3 dice «cada cron … escribe al empezar y al terminar». ¿Se cambia
  RF-29 para que escriba siempre (unas 1.440 filas al día) o este cron queda sin check? · **Bloquea:** no · **Se resuelve
  con:** Spec §6.3, RF-37; `01-spec-RF-29.md` S6 y C1.
- P3 · **RF-28 (bloque 5, hoy bloqueada).** Para que el check `refrescar-metricas` reciba su ping, el cron de RF-28 tiene que
  llamarse `refrescar_metricas` y escribir `jobs_runs` con `job = 'refrescar_metricas'` (Spec §6.3, §6.4). Si usa otro nombre,
  C20 falla en el bloque 5. INT-1 lo comprueba · **Bloquea:** no · **Se resuelve con:** la spec rehecha de RF-28; INT-1.
- P4 · **`redactar` (RF-27, bloque 7)** se construye después de este bloque: su `index.ts` tiene que usar `conObservabilidad`
  e `iniciarSentry('redactar')`, o C9 falla en el bloque 7. Puede reutilizar `crearRegistroJobs` en vez de su propio
  `iniciarJob`/`terminarJob` · **Bloquea:** no · **Se resuelve con:** `01-spec-RF-27.md` §4; INT-1.
- P5 · Las gracias de C19 son un umbral de aviso: ¿te sirven así o prefieres otras? Se cambian en healthchecks.io sin tocar
  código · **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-37 (no fija la ventana).

## 8. Fuera de la Spec
- El aviso inmediato de healthchecks cuando un cron termina en `error` (ping a `/fail`): la Spec pide el ping y el aviso
  por falta en la ventana, no un aviso por fallo. Si Sergio lo quiere, es un cambio chico en `ping_healthchecks()`.
- A quién avisa healthchecks.io (Pushover o email) y las reglas de alerta de Sentry: se configuran en cada servicio, no
  en el repo.
- No aplican en esta RF: Regla D y mensaje canónico de la UI (no hay pantalla ni botón).
