# Spec · tarea 132 · RF-22 · Trigger que lanza `detectar` al llegar un webhook

Estado: LISTA

- **Interfaz:** transversal (Supabase, Flujo B de IF-02) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 (tanda, bloque 2 «ingesta y detección»)

## 1. Objetivo
Cuando la Edge Function `ingest` guarda un aviso de TradingView en `eventos_webhook`, la base lanza sola la Edge Function
`detectar` por `pg_net`. La URL y la clave salen de Vault y cada lanzamiento deja una fila en `jobs_runs`. Así el
camino webhook → señal queda entero dentro de Supabase, sin n8n y sin que `ingest` procese nada (DE-04, DE-05).

## 2. Contexto (fuentes)
- Spec §4.3 **RF-22**: trigger `after insert` en `eventos_webhook` que llama a `detectar` por `pg_net` con URL y clave
  desde Vault (`security definer`). Listo cuando: en local el trigger llama a `host.docker.internal` y `jobs_runs`
  registra la invocación. El mapa no marca ⚠ en RF-22.
- Spec §4.2 Flujo B: `ingest` → `eventos_webhook` → trigger → `detectar`.
- Spec §2.3 **DE-05**: `ingest` responde 200 en < 300 ms y un trigger SQL con pg_net lanza `detectar`; `UNIQUE(alert_name,
  symbol, bar_time)` absorbe los duplicados · **DE-04**: n8n nunca corre `detectar`.
- Spec §6.1: Vault guarda `supabase_url` y `service_role_key`, y los leen las funciones SQL que llaman a `pg_net`.
- Spec §6.3 `eventos_webhook` (`UNIQUE (alert_name, symbol, bar_time)`; trigger → `detectar`) y `jobs_runs` (`job`,
  `inicio`, `fin`, `estado {ok, error, omitido}`, `detalle jsonb`; «cada cron, Edge Function y workflow escribe»).
- Spec §6.4 `lanzar_guardian()`: el mismo patrón para `guardian` («pg_net a `guardian` · secreto desde Vault»).
- RNF-03 (idempotencia: un webhook duplicado no duplica filas) · RNF-04 (secretos en Vault, nunca en código, tests ni
  logs) · RNF-06 (`jobs_runs` en toda función) · RT-08 (tests sin proyecto remoto).
- Skill `plataforma-datos`: `security definer` con `set search_path = ''`, secretos de las funciones SQL en Vault,
  migración numerada con su pgTAP, nunca un ref o URL de proyecto fijos en el código.
- `docs/brain/supabase.md` §Qué vive dónde (Vault, Tanda 2) y §Cómo llega una migración (pgTAP en `supabase-test.yml`;
  en la nube no hay Docker).
- Código medido (FA-48): `supabase/migrations/` llega hasta `0011`. Ninguna migración usa hoy `pg_net` ni Vault, y
  `eventos_webhook` y `jobs_runs` aún no existen (los crea RF-20, bloque 1). Nada de RF-22 está hecho.

## 3. Alcance
**SÍ**
- Extensión `pg_net` disponible (`create extension if not exists`).
- Función `public.lanzar_detectar()` que devuelve `trigger`: `security definer`, `set search_path = ''`, lee
  `supabase_url` y `service_role_key` de Vault.
- Trigger `eventos_webhook_lanzar_detectar`: `after insert`, `for each row`, en `public.eventos_webhook`, que ejecuta esa función.
- Por cada fila insertada, un pedido `POST` por `pg_net` a `<supabase_url>/functions/v1/detectar` con las cabeceras
  `Authorization: Bearer <service_role_key>` y `Content-Type: application/json`, y un cuerpo `{"evento_id": <id de la fila>}`.
- Por cada fila insertada, una fila en `jobs_runs` con `job = 'lanzar_detectar'`: `estado = 'ok'` y
  `detalle = {evento_id, request_id}` si el pedido quedó en cola, o `estado = 'error'` y
  `detalle = {evento_id, motivo: 'vault_incompleto'}` si falta un secreto en Vault (S5).
- Un aviso duplicado (misma `alert_name`, `symbol` y `bar_time`) que no inserta fila no lanza un segundo pedido.
- Si no se puede encolar, la inserción en `eventos_webhook` se conserva (no se revierte) (S5).
- Ni `anon` ni `authenticated` pueden ejecutar `lanzar_detectar()`.
- La migración no trae URL, ref de proyecto ni valor secreto: todo sale de Vault.
- pgTAP de todo lo anterior.

**NO**
- Crear `eventos_webhook`, `jobs_runs` o sus políticas RLS (→ #132 · RF-20, bloque 1 · Spec §6.3).
- La Edge Function `detectar`: leer el evento, el latido en `alertas_tv`, `procesado_en` y `senales` (→ #132 · RF-23, bloque 2 · Spec §4.3).
- La Edge Function `ingest`, su validación de secreto e IP y el `on conflict` de la inserción (→ #132 · RF-21, bloque 2 · Spec §4.3).
- El simulador `scripts/tv-sim.ts` (→ #132 · RF-38, bloque 2 · Spec §4.3).
- `lanzar_guardian()` y su pg_cron (→ #132 · RF-24, bloque 3 · Spec §6.4).
- El trigger de `notificaciones` hacia n8n `RD-notificar` (→ #132 · RF-29, bloque 4 · Spec §4.3).
- Ping a healthchecks.io y Sentry (→ #132 · RF-37, bloque 4 · Spec §4.3).
- Cargar valores en Vault, ya sea en `supabase/seed.sql`, en una migración o en `iapro-dev`. Los valores los carga
  quien prueba en local y Sergio en `iapro-dev` (S6). `supabase/seed.sql` y `supabase/config.toml` no cambian.
- Reintentar el pedido HTTP o reprocesar eventos que quedaron con `procesado_en` nulo (§8).
- Editar migraciones `0001`…`0011`, que ya están aplicadas en `dev` (skill `plataforma-datos`).
- Copiar `payload` o `ip_origen` del evento al cuerpo del pedido o a `jobs_runs.detalle`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0015_radar_lanzar_detectar.sql` | crear | `pg_net`, `lanzar_detectar()` (Vault, `pg_net`, `jobs_runs`), trigger `after insert`, `revoke` de ejecución (número: S1) |
| `supabase/tests/0015_radar_lanzar_detectar.test.sql` | crear | pgTAP de C1–C7 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/132/` · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no hay plantilla copia de producción).

**Del cambio.** El pgTAP corre en la base local (`pnpm supabase test db`) y en el PR lo corre `supabase-test.yml`. En la
nube de la fábrica no hay Docker, así que ahí queda NO VERIFICABLE (`docs/brain/supabase.md`). El test arma los
secretos de Vault dentro de su transacción con `vault.create_secret(...)` y valores inventados
(`http://host.docker.internal:54321` y `clave-de-prueba-no-real`), y todo se deshace con el `rollback` final. pg_net
manda los pedidos solo después del `commit`, así que el test no hace ninguna llamada real.

- **C1** · Dado la base local con las migraciones aplicadas · Cuando se consulta el catálogo · Entonces existen la
  extensión `pg_net` y la función `public.lanzar_detectar()` que devuelve `trigger`, con `prosecdef = true` y
  `proconfig` que contiene `search_path=""`; y en `public.eventos_webhook` existe el trigger
  `eventos_webhook_lanzar_detectar`, que ejecuta `public.lanzar_detectar` con `action_timing = 'AFTER'`,
  `event_manipulation = 'INSERT'` y `action_orientation = 'ROW'` (`information_schema.triggers`)
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C1 · función security definer y trigger after insert por fila»
- **C2** · Dado Vault con `supabase_url = 'http://host.docker.internal:54321'` y `service_role_key = 'clave-de-prueba-no-real'`
  · Cuando `service_role` inserta en `eventos_webhook` una fila (`alert_name = 'E5-xauusd-1d'`, `symbol = 'XAUUSD'`,
  `bar_time = '2026-12-23 22:00:00+00'`, `payload = '{"v":1,"s":"ninguna"}'`) · Entonces `net.http_request_queue`
  queda con exactamente 1 fila más, con `method = 'POST'`,
  `url = 'http://host.docker.internal:54321/functions/v1/detectar'`,
  `headers ->> 'Authorization' = 'Bearer clave-de-prueba-no-real'`,
  `headers ->> 'Content-Type' = 'application/json'` y un cuerpo (`convert_from(body, 'utf8')::jsonb`) igual a
  `{"evento_id": "<id de la fila insertada>"}`, sin ninguna otra clave
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C2 · en local llama a host.docker.internal con la clave de Vault»
- **C3** · Dado el estado de C2 · Cuando se lee `jobs_runs` · Entonces hay exactamente 1 fila con
  `job = 'lanzar_detectar'` y `estado = 'ok'`, `inicio` y `fin` no nulos. Las claves de su `detalle`
  (`jsonb_object_keys`, en orden) son exactamente `{evento_id, request_id}`, con `evento_id` = id de la fila insertada y
  `request_id` = `id` de la fila nueva de `net.http_request_queue`
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C3 · jobs_runs registra la invocación»
- **C4** · Dado el estado de C2 · Cuando `service_role` inserta otra vez la misma terna (`'E5-xauusd-1d'`,
  `'XAUUSD'`, `'2026-12-23 22:00:00+00'`) con `on conflict (alert_name, symbol, bar_time) do nothing` · Entonces
  `eventos_webhook` sigue con 1 fila de esa terna, y `net.http_request_queue` y las filas de `jobs_runs` con
  `job = 'lanzar_detectar'` no crecen. Después, con `bar_time = '2026-12-24 22:00:00+00'`, cada una crece en
  exactamente 1
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C4 · un duplicado no lanza un segundo detectar»
- **C5** · Dado Vault con `supabase_url` y **sin** `service_role_key` · Cuando `service_role` inserta una fila en
  `eventos_webhook` · Entonces la inserción no falla (`lives_ok`), la fila queda en `eventos_webhook`,
  `net.http_request_queue` no crece, y `jobs_runs` gana 1 fila con `job = 'lanzar_detectar'`, `estado = 'error'` y
  `detalle = {"evento_id": "<id>", "motivo": "vault_incompleto"}`
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C5 · sin la clave en Vault guarda el evento y deja error en jobs_runs»
- **C6** · Dado la base local con las migraciones aplicadas · Cuando se consulta
  `has_function_privilege('<rol>', 'public.lanzar_detectar()', 'execute')` para `anon` y para `authenticated` ·
  Entonces las dos dan `false`
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C6 · anon y authenticated no ejecutan lanzar_detectar»
- **C7** · Dado el estado de C2 · Cuando se lee la fila insertada en `eventos_webhook` · Entonces `procesado_en` sigue
  nulo y `payload` es igual al insertado: el trigger no procesa ni modifica el evento
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C7 · el trigger no toca la fila del evento»
- **C8** · Dado la migración creada · Cuando se corre
  `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|host\.docker\.internal" supabase/migrations/0015_radar_lanzar_detectar.sql`
  · Entonces la salida es `0`, y `node scripts/producto/supabase-validar.mjs` termina con código 0 (numeración
  correlativa, sin secretos con forma conocida)
  · **Verifica:** los dos comandos, con esa salida.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo sube `supabase/migrations/0015_radar_lanzar_detectar.sql`
  (`riesgo.reglas_proyecto`, skill `plataforma-datos`). La tanda ya sale alta por otros bloques (migraciones de RF-20,
  `ingest`, `pine/`). Nunca entra con auto-merge.
- **Escritura irreversible:** cuando Sergio mergee la tanda a `dev`, `supabase-deploy.yml` aplica la migración en
  `iapro-dev`. Desde ese momento, cada fila de `eventos_webhook` lanza un pedido HTTP a `detectar` de `iapro-dev`. Si
  faltan los secretos de Vault, cada inserción deja `jobs_runs` en `error` (C5), sin perder el evento. Ningún test ni
  sesión escribe en un proyecto remoto (RT-08).
- **Seguridad:** la clave viaja solo en la cabecera del pedido. pg_net la guarda en `net.http_request_queue` hasta
  enviarla, y esa tabla solo la ve `postgres`. Ni `jobs_runs.detalle` ni un `raise` la muestran (C3 limita las claves
  del `detalle`). Si la clave de `iapro-dev` es del formato nuevo (`sb_secret_…`, no es un JWT), `detectar` no puede
  validarla con `verify_jwt` de la plataforma. Eso lo resuelve la configuración de `detectar` (RF-23), no este trigger.
- **Latencia:** pg_net no espera la respuesta dentro de la transacción, así que el trigger no frena a `ingest`
  (RNF-05, < 300 ms). Su `timeout_milliseconds` solo limita cuánto espera pg_net la respuesta de `detectar`. El
  constructor deja explícito el valor que use y lo anota en su informe; la Spec no fija ninguno.
- **S1** · Numeración: el bloque 1 se construye antes y se espera que ocupe `0012`–`0014` (RF-20, RF-25, RF-26). Si al
  construir el bloque 2 el siguiente número libre es otro, el constructor usa el correlativo en la migración y en el
  pgTAP, y lo anota en su informe y en los pendientes del PR · Fuente: `scripts/producto/supabase-validar.mjs:42`
  (correlativa desde 0001); precedente en la tanda #7 (RF-18 S6).
- **S2** · `eventos_webhook` y `jobs_runs` existen con las columnas de Spec §6.3: `id` de `eventos_webhook` es la clave
  y `jobs_runs.estado` acepta `ok`, `error` y `omitido`. Si RF-20 les da otro tipo, el test se ajusta sin cambiar los Cn
  · Fuente: Spec §6.3; skill `plataforma-datos` (`uuid` como clave).
- **S3** · El cuerpo del pedido es solo `{"evento_id": …}`: `detectar` lee la fila con el service role. Así el `payload`
  crudo (que trae el campo `k`, RF-30) no se copia a ninguna parte. Es el contrato con RF-23, cuya spec debe leer ese
  campo · Fuente: Spec §6.3 (`eventos_webhook` guarda el `payload`), RNF-04.
- **S4** · `job = 'lanzar_detectar'` (sigue el nombre de `lanzar_guardian()` de Spec §6.4). No es `detectar`, el job
  que escribe la propia Edge Function (RF-23, RF-37) y que mira `RD-watchdog` («`jobs_runs` sin `ok` de `detectar`»,
  Flujo E). Así un lanzamiento no se cuenta como una detección hecha · Fuente: Spec §4.2 Flujo E, §6.4.
- **S5** · Un fallo al encolar (falta un secreto en Vault, o un error de `net.http_post`) no revierte la inserción:
  queda `jobs_runs` con `error` y el evento queda guardado con `procesado_en` nulo. Si se revirtiera, `ingest`
  respondería 5xx y TradingView reintentaría sin arreglar la configuración. Además se perdería el evento, que es la
  entrada del journal · Fuente: DE-05 (`ingest` guarda y responde 200; nunca procesa), RT-05 (reintentos solo ante
  5xx), RNF-06 y Flujo E (el watchdog avisa cuando falta el `ok` de `detectar`).
- **S6** · Los valores de Vault no van al repositorio. En local los carga quien prueba (`supabase_url =
  http://host.docker.internal:54321` y la clave de la base local); en `iapro-dev` los carga Sergio. Es un pendiente del
  PR, que le marca el botón exacto · Fuente: Spec §6.1; skill `plataforma-datos` («secretos de las funciones SQL en
  Vault, nunca en una tabla ni en el código SQL»); `supabase/seed.sql:1` (la semilla corre también fuera de la base local).

## 7. Preguntas abiertas
Ninguna. Lo que la Spec no fija es técnico y queda como supuesto con su fuente (S1–S6).

## 8. Fuera de la Spec
- Reintentar el pedido a `detectar` o reprocesar los eventos con `procesado_en` nulo. La Spec solo pide que el
  watchdog avise (Flujo E). Si Sergio quiere reprocesarlos, es una RF nueva.
- No aplica en esta RF: Regla D y mensaje canónico (no hay pantalla ni botón).
