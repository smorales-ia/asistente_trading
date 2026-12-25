# Spec · bloque 4/10 · notificaciones y n8n: notificar, watchdog, error (tarea 132)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-29 · C1». -->

- **Bloque:** 4/10 · **RF:** RF-29, RF-31, RF-37 · **Base:** no

---

<!-- 01-spec-RF-29.md -->
# Spec · tarea 132 · RF-29 · Cola `notificaciones`, aviso firmado a n8n y plantillas de los mensajes

Estado: LISTA

- **Interfaz:** transversal (Supabase y n8n, Flujos B, D y E de IF-02) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 4/10 (notificaciones y n8n: notificar, watchdog, error; con RF-31 y RF-37)

## 1. Objetivo
Cada fila nueva de `notificaciones` avisa sola a n8n `RD-notificar` con un webhook firmado (HMAC-SHA256). La base lleva la
cuenta de los intentos (máximo 3, con espera creciente), deja `fallida` la que no sale y dispara un 🔴. Un callback de
Pushover marca `confirmada_en`. Además quedan escritas en TypeScript las plantillas de los mensajes (🟢, 🟠, 🔴, semana e
informe) con el formato de Spec §8.3. La base decide el estado y n8n solo transporta (Spec §1.5 regla 10, DE-04).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-29**: cola `notificaciones` (`pendiente` → `enviada` / `fallida`, reintentos ≤ 3 con espera creciente) y
  trigger que avisa a n8n `RD-notificar` por webhook firmado (HMAC-SHA256 en la cabecera `X-Radar-Signature`). Plantillas
  de email en TypeScript (🟢 señal, 🟠 cerrar, 🔴 sistema, semana, informe) con el formato de §8.3. Listo cuando: n8n
  verifica la firma (401 si no calza); Pushover emergency lleva `retry=60`, `expire=7200` y un `callback` que marca
  `confirmada_en`; una notificación fallida 3 veces pasa a `fallida` y dispara 🔴. El mapa no marca ⚠ en RF-29.
- **Spec §6.3** fila `notificaciones`: `id`, `tipo {senal, cerrar, sistema, semana, informe}`, `prioridad {normal, alta,
  emergency}`, `canal {email, pushover, telegram}`, `payload jsonb`, `estado {pendiente, enviada, fallida, confirmada}`,
  `intentos`, `proximo_intento`, `enviada_en`, `confirmada_en`, `error`. Trigger → webhook firmado a `RD-notificar`; ≤ 3
  intentos. Fila `jobs_runs` («cada cron, Edge Function y workflow escribe»).
- **Spec §6.1** Vault: `supabase_url`, `service_role_key`, `n8n_webhook_secret`, que leen las funciones SQL que llaman a
  `pg_net`. **Spec §9.1**: toda llamada de Supabase a n8n va firmada (HMAC-SHA256, `X-Radar-Signature`, secreto en Vault y
  en la credencial `RD-firma-HMAC`). Todo webhook de n8n verifica con `timingSafeEqual` y responde 401 si no calza.
- **Spec §9.2** fila `RD-notificar`: lee la fila por la RPC `tomar_notificacion()`, envía por Resend o Pushover
  (`retry`/`expire`/`callback` en emergency) y marca `enviada` o `fallida` por RPC. **Spec §9.3**: el bloque puro de cada
  nodo Code vive en `scripts/n8n/<flujo>.mjs` con su test; el JSON lo copia entre marcas `<rd-puro>`.
- **Spec §7.4**: Pushover normal en señales, alta en cierres, **emergency** en fallos (`retry=60`, `expire=7200`, `callback` a
  `ingest-pushover` → `notificaciones.confirmada_en`); Resend y Pushover solo desde n8n.
- **Spec §8.3**, «Formato de los mensajes (email y push), literal en las plantillas (RF-29)»: los tres ejemplos 🟢 SEÑAL,
  🟠 CERRAR y 🔴 SISTEMA. **Spec §4.2**: Flujo A (email «RADAR · Semana NN» con eventos, escalón, posiciones abiertas y alertas
  de TradingView por expirar), Flujo B (🟢 email y Pushover normal), Flujo D (🟠 email y Pushover alta) y Flujo E (🔴 Pushover
  emergency, que reintenta cada 60 s por 2 h; el callback registra la hora). **RF-28** (informe mensual por email).
- **RN-06** (entrada buy-stop o sell-stop, válida hasta el próximo cierre) · **RN-32** (textos de las reglas duras: «cierre
  diario contra EMA50», «día 15 calendario sin haber tocado +1R», «día 25», «BE solo según la variante aprobada»).
- **RNF-03** (reintentos de n8n sin duplicar) · **RNF-04** (webhooks n8n ↔ Supabase firmados; secretos nunca en código,
  tests ni logs) · **RNF-05** (señal notificada < 2 min; Claude fuera del camino) · **RNF-06** · **RNF-07** (UTC en la base,
  hora de Chile al mostrar; un dato que es solo fecha no inventa hora) · **RT-08** (mocks de n8n y Pushover; nada remoto en
  tests).
- Skills: `plataforma-automatizacion` (n8n no decide; firma HMAC con `timingSafeEqual`; reintentos ≤ 3 con
  `proximo_intento`; el estado vuelve a `notificaciones` por RPC; secretos `N8N_HMAC_SECRET`, `PUSHOVER_*`, nunca en JSON ni
  tests), `plataforma-datos` (RPC `security definer` con `search_path = ''`; secretos de funciones SQL en Vault; pgTAP por
  RPC), `stack-app` (Vitest co-ubicado; `deno check`), `reglas-proyecto` (§Mensajes: español con tildes, sin exclamaciones;
  semáforo con texto o icono).
- **Specs hermanas leídas:** `01-spec-RF-20.md` (crea `notificaciones` y `jobs_runs` con sus `check`; no restringe el
  `UPDATE` de `notificaciones`; su NO deja aquí «el trigger de `notificaciones` hacia n8n y la lógica de reintentos»),
  `01-spec-RF-22.md` (patrón Vault + `pg_net` + `jobs_runs` con `vault_incompleto`; su NO deja aquí el trigger hacia
  `RD-notificar`), `01-spec-RF-23.md` (encola dos filas `pendiente` 🟢, `email` y `pushover`, `prioridad normal`, `payload.senal_id`;
  `validaciones[].resultado` ∈ `ok`, `no_aplica`, `falla`, `no_evaluada`), `01-spec-RF-24.md` (encola dos filas 🟠 `cerrar`/`alta`
  con `payload` `posicion_id`, `regla`, `accion`, `dia`, `dias`; `evaluaciones_guardian.datos` trae `r_flotante`; su NO deja
  aquí el trigger, las plantillas 🟠 y los reintentos), `01-spec-RF-21.md` (su NO deja aquí `ingest-pushover`; patrón de
  `ingest` con `supabase-js` `2.119.2`, `verify_jwt = false` y comparación en tiempo constante). Grep `→ #132 · RF-29`: las
  líneas de RF-22 y RF-24, y las dos están en el SÍ de esta spec. RF-31 y RF-37 (mismo bloque) aún no tienen spec.
- **Premisa medida (FA-48):** no existen `scripts/n8n/`, `supabase/functions/` ni `n8n/workflows/pruebas/RD-notificar.json`
  (solo `RD-despertador.json`, que no se toca). `supabase/migrations/` llega a `0011`; los bloques 1–3 ocupan `0012`–`0016`
  (`01-spec-RF-24.md` S1). `supabase/config.toml` no tiene secciones `[functions.*]`. `scripts/producto/gate-paso.mjs` corre
  `vitest` por paquete y RF-21 le suma `supabase/functions`; los tests de `scripts/n8n/` no los corre el gate (ver §6).
  Nada de RF-29 está hecho.
- Pedido: sin adjuntos. Issue #132 sin «Respuestas».

## 3. Alcance
**SÍ**
- Migración nueva con:
  - `pgcrypto` (en el esquema `extensions`) y `pg_cron`, con `create extension if not exists`.
  - Función interna `public.avisar_n8n(uuid)`. Por cada llamada suma 1 a `intentos`, fija `proximo_intento` = ahora + la
    espera del intento (1, 5 o 15 minutos: S4), lee de Vault `n8n_notificar_url` y `n8n_webhook_secret` y encola por `pg_net`
    un `POST` con el cuerpo `{"notificacion_id": <id>}` y las cabeceras `Content-Type: application/json` y
    `X-Radar-Signature` = HMAC-SHA256 del texto exacto del cuerpo, en hex minúsculas (S3). Deja una fila en `jobs_runs`
    con `job = 'avisar_notificacion'`: `ok` con `{notificacion_id, request_id}`, o `error` con
    `{notificacion_id, motivo: 'vault_incompleto'}` sin encolar nada.
  - La función de trigger `public.avisar_n8n_trigger()` (devuelve `trigger`) y el trigger `notificaciones_avisar_n8n`
    (`after insert`, por fila), que llama a `avisar_n8n` solo si la fila nueva tiene `estado = 'pendiente'`. Un fallo al
    encolar no revierte la inserción.
  - La RPC `tomar_notificacion(uuid)`. Si la fila está `pendiente`, devuelve un `jsonb` con `id`, `tipo`, `prioridad`,
    `canal`, `intentos`, `payload` y `datos`, los datos que piden las plantillas (S8). Si no está `pendiente` devuelve
    `null`. No cambia la fila.
  - La RPC `marcar_notificacion(uuid, text, text)`, con resultado `enviada` o `fallida` y el texto del error. Con `enviada`
    pone `estado = 'enviada'` y `enviada_en`. Con `fallida` guarda `error` (hasta 500 caracteres); si `intentos` < 3 la
    fila sigue `pendiente` y, si `intentos` ≥ 3, la deja `fallida` y dispara el 🔴 (S5). Devuelve el estado en que queda
    la fila. Si la fila ya no está `pendiente`, no cambia nada y devuelve el estado actual (RNF-03). Con otro resultado
    lanza `resultado_invalido`.
  - La función `reintentar_notificaciones()`, que devuelve cuántas filas tocó, con un pg_cron `reintentar_notificaciones`
    cada minuto (`* * * * *`). Toma las filas `pendiente` con `proximo_intento` ≤ ahora. Si `intentos` < 3 las vuelve a
    avisar con `avisar_n8n`; si `intentos` ≥ 3 (n8n nunca respondió) las deja `fallida` con `error = 'sin_respuesta'` y
    dispara el 🔴. Escribe `jobs_runs` (`job = 'reintentar_notificaciones'`) solo cuando tocó alguna fila (S6).
  - El 🔴 de una notificación fallida es una fila nueva `tipo = 'sistema'`, `prioridad = 'emergency'`,
    `canal = 'pushover'`, `estado = 'pendiente'` y `payload = {motivo: 'notificacion_fallida', notificacion_id,
    tipo_original}`. Una fila `sistema` que falla no dispara otro 🔴 (S5).
  - La RPC `confirmar_notificacion(uuid, timestamptz)`. Solo con una fila `pushover` + `emergency` + `enviada`, pasa a
    `estado = 'confirmada'` con `confirmada_en` y devuelve `true`. En cualquier otro caso devuelve `false` y no cambia nada.
  - Las seis funciones son `security definer` con `set search_path = ''`. `anon` y `authenticated` no ejecutan ninguna.
    `service_role` ejecuta solo `tomar_notificacion`, `marcar_notificacion` y `confirmar_notificacion`.
  - La migración no trae ninguna URL, ref de proyecto ni valor secreto.
- El pgTAP de todo lo anterior.
- La Edge Function `supabase/functions/ingest-pushover/`, el callback de Pushover (Spec §7.4). Tiene `verify_jwt = false`.
  Acepta solo `POST`, verifica la `firma` de la URL (HMAC-SHA256 del `id` con `N8N_HMAC_SECRET`) en tiempo constante (S7),
  lee del formulario `acknowledged` y `acknowledged_at` y llama a `confirmar_notificacion`. Responde `{"ok":true}` o
  `{"ok":false}`, sin detalle interno, y nunca escribe en un log el secreto, la firma ni `acknowledged_by`.
- El bloque puro de `RD-notificar`, en `scripts/n8n/notificar.mjs`, entre las marcas `// <rd-puro>` y `// </rd-puro>`, sin
  `import`, `export` ni `require` dentro de ellas (el módulo `crypto` se inyecta). Trae:
  - `verificarFirma` y `respuestaFirma`: HMAC-SHA256 del cuerpo crudo comparado con `timingSafeEqual`; si no calza, la
    respuesta es 401.
  - `firmarId`: la firma del callback.
  - `armarPushover`: el pedido a `api.pushover.net`, con prioridad 0, 1 o 2 según sea `normal`, `alta` o `emergency`. Con
    emergency agrega `retry=60`, `expire=7200` y `callback`.
- Las plantillas en `scripts/n8n/plantillas.ts`, puras, con salida `{ asunto, texto, html }`:
  - 🟢 señal y 🟠 cerrar con el formato literal de §8.3;
  - 🔴 sistema: literal de §8.3 para «sin latido», más el caso «notificación fallida» y un caso genérico;
  - semana e informe;
  - `renderizar`, que recibe la salida de `tomar_notificacion` y elige la plantilla según `tipo`.
  Las reglas de formato y los textos van en S9 y S10.
- `supabase/config.toml` con `[functions.ingest-pushover]` y `verify_jwt = false`.

**NO**
- Crear `notificaciones`, `jobs_runs`, sus columnas, `check` o RLS (→ #132 · RF-20, bloque 1 · Spec §6.3).
- Encolar las filas 🟢 de una señal `nueva` (→ #132 · RF-23, bloque 2 · Spec §4.3) y las 🟠 del guardián (→ #132 · RF-24,
  bloque 3 · Spec §4.3). Esta RF las avisa, las cuenta y las cierra.
- Los JSON de n8n: `RD-notificar` (Webhook con cuerpo crudo, nodo Code que copia el bloque entre `<rd-puro>`, llamadas a
  `tomar_notificacion` y `marcar_notificacion`, `fetch` a Resend y Pushover, credenciales), el test de que la copia sea
  idéntica, la compilación de `plantillas.ts` al nodo Code, el armado del pedido a Resend, `RD-watchdog` (que encola el 🔴
  «sin latido»), `RD-error`, `RD-semana`, `RD-informe` y `scripts/n8n/derivar-prd.mjs`. Son de RF-31, bloque 4 de #132
  (Spec §4.3 RF-31, §9.2, §9.3). Su spec aún no existe y la fila de RF-31 en la Spec los nombra con palabras.
- Ping a healthchecks.io y Sentry (RF-37, bloque 4 de #132 · Spec §4.3; su spec aún no existe y su fila los nombra).
- El botón «Reintentar notificación» de `/radar/sistema` y su RPC (RF-35, bloque 8 · Spec §8.3; ver P5).
- La Edge Function `semana`, el cálculo del escalón y el informe con Claude (Flujo A; RF-28). Aquí solo sus plantillas.
- Telegram (`canal = 'telegram'` es v2: no se avisa distinto ni se prueba).
- Cargar valores en Vault o en `supabase secrets` (`n8n_notificar_url`, `n8n_webhook_secret`, `N8N_HMAC_SECRET`): lo hace
  Sergio en `iapro-dev` (pendiente del PR). Tampoco se tocan `supabase/seed.sql` ni las migraciones `0001`–`0016`.
- Cambiar `scripts/producto/gate-paso.mjs`, `package.json`, `pnpm-lock.yaml`, `tsconfig*`, un `vitest.config.*` o `.github/**`,
  y agregar dependencias.
- Actualizar `docs/brain/supabase.md` (la clave nueva de Vault) u otro archivo de `docs/`: es un pendiente del PR.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0017_radar_notificaciones.sql` | crear | `pgcrypto`, `pg_cron`, `avisar_n8n`, `avisar_n8n_trigger` y el trigger, `tomar_notificacion`, `marcar_notificacion`, `reintentar_notificaciones` y su cron, `confirmar_notificacion`, `revoke`/`grant` (número: S1) |
| `supabase/tests/0017_radar_notificaciones.test.sql` | crear | pgTAP de C1–C11 |
| `supabase/functions/ingest-pushover/confirmar.ts` | crear | lógica pura: `crearConfirmar({ secreto, confirmar })` → `(req: Request) => Promise<Response>` y `firmaValida`; solo APIs web |
| `supabase/functions/ingest-pushover/confirmar.test.ts` | crear | Vitest de C21–C24 (sin red ni base) |
| `supabase/functions/ingest-pushover/index.ts` | crear | `Deno.serve`; lee `N8N_HMAC_SECRET`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`; `rpc('confirmar_notificacion', …)` |
| `supabase/functions/ingest-pushover/deno.json` | crear | `imports`: `@supabase/supabase-js` → `npm:@supabase/supabase-js@2.119.2` |
| `supabase/config.toml` | modificar | sección `[functions.ingest-pushover]` con `verify_jwt = false` |
| `scripts/n8n/notificar.mjs` | crear | bloque puro de `RD-notificar` entre `<rd-puro>`: `verificarFirma`, `respuestaFirma`, `firmarId`, `armarPushover` |
| `scripts/n8n/notificar.test.mjs` | crear | Vitest de C18–C20 |
| `scripts/n8n/plantillas.ts` | crear | `plantillaSenal`, `plantillaCerrar`, `plantillaSistema`, `plantillaSemana`, `plantillaInforme`, `renderizar` |
| `scripts/n8n/plantillas.test.ts` | crear | Vitest de C13–C17 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca `n8n/workflows/prd/**`).

**Del cambio.** Datos inventados de todos los casos: Vault con `n8n_notificar_url =
'http://host.docker.internal:5678/webhook/pruebas/notificar'` y `n8n_webhook_secret = 'secreto-hmac-de-prueba'` (creados
con `vault.create_secret` dentro de la transacción del pgTAP); `N8N_HMAC_SECRET` de las pruebas de Vitest = el mismo texto;
notificación de ejemplo `33333333-3333-3333-3333-333333333333`. El pgTAP corre con `pnpm supabase test db` en la base local,
dentro de `begin … rollback`: pg_net envía solo después del `commit`, así que no sale ninguna llamada. En la nube de la
fábrica no hay Docker y C1–C11 quedan NO VERIFICABLE en la sesión: los mide el job `pgtap` de `supabase-test.yml` en el PR
(`docs/brain/supabase.md`). Sin pantalla ni botón: no aplican la Regla D ni el mensaje canónico; el camino de error es el
estado de la fila, `jobs_runs` y el código HTTP.

*Base de datos (pgTAP · `supabase/tests/0017_radar_notificaciones.test.sql`)*
- **C1** · Dado la base local con las migraciones aplicadas · Cuando se consulta el catálogo · Entonces:
  - existen `public.avisar_n8n(uuid)`, `public.avisar_n8n_trigger()` (devuelve `trigger`), `public.tomar_notificacion(uuid)`,
    `public.marcar_notificacion(uuid, text, text)`, `public.reintentar_notificaciones()` y
    `public.confirmar_notificacion(uuid, timestamptz)`, las seis con `prosecdef = true` y `proconfig` que contiene
    `search_path=""`;
  - existe el trigger `notificaciones_avisar_n8n` en `public.notificaciones`, `AFTER` · `INSERT` · `ROW`, que ejecuta
    `public.avisar_n8n_trigger`;
  - `cron.job` tiene `reintentar_notificaciones` con `schedule = '* * * * *'`, que ejecuta
    `select public.reintentar_notificaciones()`;
  - `has_function_privilege` da `false` en las seis para `anon` y para `authenticated`; para `service_role` da `true` en
    `tomar_notificacion`, `marcar_notificacion` y `confirmar_notificacion`, y `false` en `avisar_n8n`,
    `avisar_n8n_trigger` y `reintentar_notificaciones`.
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C1 · funciones, trigger, cron y permisos»
- **C2** · Dado Vault con los dos valores de prueba · Cuando `service_role` inserta en `notificaciones` la fila de ejemplo
  (`tipo = 'senal'`, `prioridad = 'normal'`, `canal = 'email'`, `estado = 'pendiente'`, `intentos = 0`) · Entonces:
  - `net.http_request_queue` gana exactamente 1 fila, con `method = 'POST'`,
    `url = 'http://host.docker.internal:5678/webhook/pruebas/notificar'` y
    `headers ->> 'Content-Type' = 'application/json'`;
  - el cuerpo (`convert_from(body, 'utf8')::jsonb`) es igual a
    `{"notificacion_id": "33333333-3333-3333-3333-333333333333"}`, sin otra clave;
  - `headers ->> 'X-Radar-Signature'` es igual a
    `encode(extensions.hmac(convert_from(body, 'utf8'), 'secreto-hmac-de-prueba', 'sha256'), 'hex')`;
  - la fila queda `pendiente` con `intentos = 1` y `proximo_intento = now() + interval '1 minute'`;
  - `jobs_runs` gana 1 fila `job = 'avisar_notificacion'`, `estado = 'ok'`, cuyo `detalle` tiene exactamente las claves
    `notificacion_id` y `request_id`.
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C2 · el insert avisa a n8n con el cuerpo firmado»
- **C3** · Dado Vault con `n8n_notificar_url` y **sin** `n8n_webhook_secret` · Cuando `service_role` inserta una fila
  `pendiente` · Entonces el insert no falla (`lives_ok`) y la fila queda guardada con `intentos = 1`;
  `net.http_request_queue` no crece; y `jobs_runs` gana `job = 'avisar_notificacion'`, `estado = 'error'`,
  `detalle = {"notificacion_id": "<id>", "motivo": "vault_incompleto"}`. Una fila insertada con `estado = 'enviada'` no
  encola nada ni cambia sus `intentos`.
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C3 · sin el secreto en Vault guarda la fila y deja error»
- **C4** · Dado, como `postgres`, una señal de `xauusd` (`activos.nombre = 'Oro (XAU/USD)'`, `paso = 0.1`) con `lado = 'largo'`,
  `entrada = 4088.5`, `stop = 4021`, `objetivo = 4223.5`, `pasos = 6`, `riesgo_real_pct = 0.95` y 8 validaciones, y la fila de
  ejemplo `tipo = 'senal'` con `payload = {"senal_id": "<id de la señal>"}` · Cuando `service_role` llama
  `tomar_notificacion('33333333-…')` · Entonces:
  - el resultado tiene exactamente las claves `id`, `tipo`, `prioridad`, `canal`, `intentos`, `payload` y `datos`;
  - `datos -> 'senal'` trae `lado`, `entrada`, `stop`, `objetivo`, `pasos`, `riesgo_real_pct`, `vence_en` y `validaciones`
    con esos valores;
  - `datos -> 'activo'` trae `nombre = 'Oro (XAU/USD)'` y `paso = 0.1`;
  - la fila no cambió.

  Con una fila `cerrar` cuyo `payload` es `{"posicion_id": <p>, "dia": "2026-03-17", "regla": "t15", "accion": "cerrar",
  "dias": 15}`, `datos` trae `posicion` (`lado`, `abierta_en`), `activo` (`nombre`) y `evaluacion` = el `datos` de
  `evaluaciones_guardian` de esa posición y ese día. Con una fila `sistema` y 2 posiciones `abierta` y 1 `cerrada`, `datos`
  es `{"posiciones_abiertas": 2}`. Con la fila en `enviada`, el resultado es `null`.
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C4 · tomar_notificacion devuelve la fila y sus datos»
- **C5** · Dado la fila de ejemplo `pendiente` con `intentos = 1` · Cuando `service_role` llama
  `marcar_notificacion(<id>, 'enviada', null)` y después `marcar_notificacion(<id>, 'fallida', 'tarde')` · Entonces la
  primera devuelve `'enviada'` y deja `estado = 'enviada'` con `enviada_en = now()`. La segunda devuelve `'enviada'` y la
  fila queda igual (`error` nulo).
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C5 · enviada; una marca repetida no cambia nada»
- **C6** · Dado la fila de ejemplo recién insertada (`intentos = 1`) · Cuando `service_role` la marca `fallida` con
  `'resend 500'` y después, dos veces, como `postgres` se pone su `proximo_intento` en el pasado y se llama
  `reintentar_notificaciones()` · Entonces:
  - tras la marca, la fila sigue `pendiente` con `error = 'resend 500'`, la función devuelve `'pendiente'` y
    `notificaciones` no gana filas;
  - tras el primer reintento hay `intentos = 2`, `proximo_intento = now() + interval '5 minutes'` y 1 fila más en
    `net.http_request_queue`;
  - tras el segundo, `intentos = 3`, `proximo_intento = now() + interval '15 minutes'` y otra fila más en la cola;
  - cada reintento devuelve `1` y deja 1 fila `job = 'reintentar_notificaciones'`, `estado = 'ok'`.
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C6 · reintentos con espera creciente de 1, 5 y 15 minutos»
- **C7** · Dado la fila de ejemplo (`tipo = 'senal'`, `canal = 'email'`) con `intentos = 3` y `estado = 'pendiente'` ·
  Cuando `service_role` llama `marcar_notificacion(<id>, 'fallida', 'resend 500')` · Entonces:
  - devuelve `'fallida'` y la fila queda `estado = 'fallida'` con `error = 'resend 500'`;
  - `notificaciones` gana exactamente 1 fila con `tipo = 'sistema'`, `prioridad = 'emergency'`, `canal = 'pushover'`,
    `estado = 'pendiente'` y `payload = {"motivo": "notificacion_fallida", "notificacion_id": "33333333-…",
    "tipo_original": "senal"}`;
  - esa fila nueva encola su propio aviso a n8n (`intentos = 1`).
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C7 · fallida 3 veces pasa a fallida y dispara 🔴»
- **C8** · Dado una fila `tipo = 'sistema'`, `prioridad = 'emergency'` con `intentos = 3` · Cuando se marca `fallida` ·
  Entonces queda `fallida` y `notificaciones` no gana ninguna fila (un 🔴 caído no dispara otro 🔴).
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C8 · un 🔴 fallido no se repite en bucle»
- **C9** · Dado, como `postgres`, tres filas: A `pendiente` con `intentos = 3` y `proximo_intento` en el pasado; B
  `pendiente` con `intentos = 1` y `proximo_intento` en el futuro; C `enviada` con `proximo_intento` en el pasado · Cuando se
  llama `reintentar_notificaciones()` · Entonces:
  - A queda `fallida` con `error = 'sin_respuesta'`, sin fila nueva para ella en `net.http_request_queue`, y nace su 🔴 (como
    en C7);
  - B y C quedan sin cambios;
  - la función devuelve `1`.

  Sin ninguna fila vencida, devuelve `0` y `jobs_runs` no gana filas de `reintentar_notificaciones`.
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C9 · sin respuesta de n8n tras 3 intentos → fallida»
- **C10** · Dado una fila `canal = 'pushover'`, `prioridad = 'emergency'`, `estado = 'enviada'`, y otra `pushover` +
  `normal` + `enviada` · Cuando `service_role` llama `confirmar_notificacion(<id>, '2026-03-17 23:15:00+00')` a cada una ·
  Entonces la primera devuelve `true` y queda `estado = 'confirmada'` con
  `confirmada_en = '2026-03-17 23:15:00+00'`. La segunda devuelve `false` y no cambia. Llamarla otra vez sobre la primera
  devuelve `false` y deja `confirmada_en` igual.
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C10 · el callback confirma solo un emergency enviado»
- **C11** · Dado la fila de ejemplo `pendiente` · Cuando `service_role` llama `marcar_notificacion(<id>, 'confirmada', null)`
  · Entonces falla (`throws_ok`) con el mensaje `resultado_invalido` y la fila no cambia. Y con la sesión de un dueño
  (`role authenticated`), llamar a `tomar_notificacion` falla con `42501`.
  · **Verifica:** `supabase/tests/0017_radar_notificaciones.test.sql` › «C11 · resultado inválido y authenticated sin permiso»
- **C12** · Dado la migración creada · Cuando se corre
  `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|railway\.app|host\.docker\.internal|secreto-hmac" supabase/migrations/0017_radar_notificaciones.sql`
  · Entonces imprime `0`. Y `node scripts/producto/supabase-validar.mjs` termina con código 0.
  · **Verifica:** los dos comandos, con esa salida (no es pgTAP: es texto SQL; se corren tras construir).

*Plantillas (Vitest · `scripts/n8n/plantillas.test.ts`). En el texto los decimales van con coma; en el código, con punto.*
- **C13** · Dado `plantillaSenal` con activo `nombre = 'Oro'`, `paso = 0.1`, unidad `'oz'`, `lado = 'largo'`,
  `entrada = 4088.5`, `stop = 4021`, `objetivo = 4223.5`, `pasos = 6`, `riesgo_real_pct = 0.95` y 8 validaciones con
  `resultado = 'ok'` · Cuando se llama · Entonces `texto` es exactamente estas 4 líneas (unidas con `\n`), `asunto` es la
  primera y `html` son las mismas 4 líneas escapadas y unidas con `<br>`:
  ```
  🟢 SEÑAL · ORO · largo
  Entrada 4.088,5 (buy-stop) · Stop 4.021,0 · Objetivo 4.223,5
  Tamaño 6 pasos (0,6 oz) · riesgo 0,95 % · Vence: próximo cierre
  Validaciones: 8 de 8 ✓
  ```
  Variantes:
  - con `lado = 'corto'`, la línea 1 termina en `· corto` y la 2 dice `(sell-stop)`;
  - con unidad `null`, la línea 3 dice `Tamaño 6 pasos (0,6) · …`;
  - con 7 validaciones (6 `ok` y 1 `no_aplica`), la línea 4 dice `Validaciones: 7 de 7 ✓`;
  - con `entrada = 1.105`, `stop = 1.09` y `objetivo = 1.135`, la línea 2 dice
    `Entrada 1,105 (buy-stop) · Stop 1,090 · Objetivo 1,135`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C13 · 🟢 señal con el formato literal de §8.3»
- **C14** · Dado `plantillaCerrar` con activo `nombre = 'Nasdaq'`, `lado = 'largo'`, `abierta_en = '2026-10-29T23:00:00Z'`,
  `dias = 15`, `regla = 't15'`, `accion = 'cerrar'`, `r_flotante = 0.4` y `financiacion_r = 0.17` · Cuando se llama ·
  Entonces `texto` es exactamente:
  ```
  🟠 CERRAR · NASDAQ · día 15
  Posición largo del 29 oct · Regla: 15 días sin tocar +1R
  Flotante +0,4R · financiación 0,17R · Acción: cerrar a mercado en tu ventana
  ```
  Variantes:
  - `regla` `t25`, `ema50` y `be` dan `Regla: día 25`, `Regla: cierre diario contra EMA50` y `Regla: BE según la variante
    aprobada` (S10);
  - `accion = 'mover_stop_be'` da `Acción: mover el stop a BE en tu ventana` (S10);
  - `r_flotante = -0.3` da `Flotante -0,3R`;
  - sin `financiacion_r`, la línea 3 es `Flotante +0,4R · Acción: cerrar a mercado en tu ventana`;
  - `abierta_en = '2026-03-03T02:00:00Z'` da `del 2 mar`, la fecha en hora de Chile (RNF-07).
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C14 · 🟠 cerrar con el formato literal de §8.3»
- **C15** · Dado `plantillaSistema` con `payload = {motivo: 'sin_latido', symbol: 'NAS100'}` y `datos =
  {posiciones_abiertas: 1}` · Cuando se llama · Entonces `texto` es exactamente:
  ```
  🔴 SISTEMA · sin latido NAS100
  La alerta de TradingView no llegó al cierre · Posibles causas: alerta expirada o pausada
  Posiciones abiertas: 1 (stop en el broker ✓)
  ```
  Variantes:
  - con `{motivo: 'notificacion_fallida', tipo_original: 'cerrar'}` las dos primeras líneas son `🔴 SISTEMA · aviso no
    enviado` y `El aviso cerrar no salió después de 3 intentos · Revisa el dashboard del radar` (S10);
  - con `{motivo: 'otro', asunto: 'detectar con error', detalle: 'a <b> & c'}` son `🔴 SISTEMA · detectar con error` y
    `a <b> & c`, y `html` contiene `a &lt;b&gt; &amp; c`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C15 · 🔴 sistema con el formato literal de §8.3»
- **C16** · Dado `plantillaSemana` con `semana = '2026-12-21'`, `escalon_riesgo_pct = 1`, `drawdown_pct = 3.2`, eventos
  `[{fecha_utc: '2026-12-23T13:30:00Z', pais: 'US', evento: 'IPC'}]`, `posiciones_abiertas = 2` y alertas por expirar
  `[{alert_name: 'e5_xauusd_1d', vence_el: '2026-12-28'}]`, y `plantillaInforme` con `mes = '2026-11'` y
  `narrativa = 'Línea uno\nLínea dos'` · Cuando se llaman · Entonces:
  - el `asunto` de la semana es `RADAR · Semana 52` (semana ISO del lunes, Flujo A) y su `texto` es exactamente
    `RADAR · Semana 52`, `Escalón de riesgo 1,00 % · drawdown 3,2 %`, `Eventos de los próximos 8 días: 1`,
    `23 dic · US · IPC`, `Posiciones abiertas: 2`, `Alertas de TradingView por expirar: 1` y `e5_xauusd_1d · vence el 28 dic`,
    una por línea;
  - el `asunto` del informe es `RADAR · Informe mensual · noviembre 2026` y su `texto` es ese asunto seguido de las dos
    líneas de la narrativa.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C16 · semana e informe»
- **C17** · Dado la salida de `tomar_notificacion` (forma de C4) de cada `tipo` · Cuando se llama `renderizar(n)` ·
  Entonces devuelve lo mismo que la plantilla de su tipo (`senal` → 🟢, `cerrar` → 🟠, `sistema` → 🔴, y `semana` e
  `informe` con su `payload` como entrada). Con `tipo = 'otro'` lanza un error. Además
  `pnpm exec vitest run scripts/n8n` y `pnpm exec deno check scripts/n8n/plantillas.ts` terminan con código 0, y
  `grep -nE "Date\.now|Math\.random|fetch\(" scripts/n8n/plantillas.ts` no imprime nada.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C17 · renderizar elige la plantilla por tipo» y los tres comandos.

*n8n · bloque puro de `RD-notificar` (Vitest · `scripts/n8n/notificar.test.mjs`, con `node:crypto` inyectado)*
- **C18** · Dado el cuerpo crudo `{"notificacion_id": "33333333-3333-3333-3333-333333333333"}`, el secreto de prueba y su
  firma hex calculada en el test con `createHmac('sha256', …)` · Cuando se llama `verificarFirma({ cuerpo, firma, secreto,
  crypto })` y `respuestaFirma(...)` con los mismos datos · Entonces `verificarFirma` da `true` y `respuestaFirma` da
  `null` (sigue). Con un carácter cambiado en el cuerpo, la firma de otro secreto, firma vacía o ausente, o firma de otro
  largo, `verificarFirma` da `false` sin lanzar y `respuestaFirma` da `{ status: 401, cuerpo: {"ok":false} }`.
  · **Verifica:** `scripts/n8n/notificar.test.mjs` › «C18 · firma que no calza → 401»
- **C19** · Dado `armarPushover({ notificacion: { id: '33333333-…', prioridad }, asunto: 'A', texto: 'B', token:
  'token-de-prueba', usuario: 'usuario-de-prueba', urlSupabase: 'http://host.docker.internal:54321', secreto, crypto })` ·
  Cuando se llama con `prioridad = 'emergency'` · Entonces:
  - devuelve `url = 'https://api.pushover.net/1/messages.json'` y un `cuerpo` con `token`, `user`, `title = 'A'`,
    `message = 'B'`, `priority = 2`, `retry = 60`, `expire = 7200` y
    `callback = 'http://host.docker.internal:54321/functions/v1/ingest-pushover?id=33333333-…&firma=<firmarId(id)>'`;
  - con `alta`, `priority = 1` y con `normal`, `priority = 0`, en los dos casos sin `retry`, `expire` ni `callback`.
  · **Verifica:** `scripts/n8n/notificar.test.mjs` › «C19 · Pushover emergency con retry, expire y callback»
- **C20** · Dado `scripts/n8n/notificar.mjs` · Cuando se lee el tramo entre `// <rd-puro>` y `// </rd-puro>` · Entonces
  las dos marcas aparecen una vez cada una, en ese orden, y el tramo no contiene `import`, `export` ni `require(` (el test lo
  lee con `readFileSync`). Además `grep -c "timingSafeEqual" scripts/n8n/notificar.mjs` imprime 1 o más.
  · **Verifica:** `scripts/n8n/notificar.test.mjs` › «C20 · bloque puro copiable al nodo Code» y ese `grep`.

*Callback de Pushover (Vitest · `supabase/functions/ingest-pushover/confirmar.test.ts`, `confirmar` simulado con `vi.fn()`)*
- **C21** · Dado `crearConfirmar({ secreto: 'secreto-hmac-de-prueba', confirmar })` y la URL de callback que arma
  `armarPushover` de C19 (importado de `scripts/n8n/notificar.mjs`) · Cuando llega un `POST` a esa URL con cuerpo
  `application/x-www-form-urlencoded` `receipt=r-prueba&acknowledged=1&acknowledged_at=1773789300&acknowledged_by=usuario-de-prueba`
  · Entonces `confirmar` se llama una vez con `('33333333-…', '2026-03-17T23:15:00.000Z')` y la respuesta es 200 con
  cuerpo `{"ok":true}`. Si `confirmar` resuelve `false` (ya confirmada o no es emergency), también responde 200
  `{"ok":true}`.
  · **Verifica:** `supabase/functions/ingest-pushover/confirmar.test.ts` › «C21 · callback válido marca confirmada_en»
- **C22** · Dado lo mismo · Cuando la `firma` tiene un carácter cambiado, falta `firma`, falta `id` o la firma es de otro
  `id` · Entonces responde 401 `{"ok":false}` y `confirmar` no se llama. Un `GET` responde 405. Con `secreto` vacío o
  `undefined` responde 500. Con `acknowledged=0` o sin `acknowledged_at` numérico responde 400. En ninguno de esos casos se
  llama a `confirmar`.
  · **Verifica:** `supabase/functions/ingest-pushover/confirmar.test.ts` › «C22 · firma mala, método, secreto o formulario inválidos»
- **C23** · Dado `confirmar` que rechaza con `new Error('detalle-interno-db')` · Cuando llega el callback válido ·
  Entonces responde 500 con cuerpo exactamente `{"ok":false}`. Y, con espías en `console.log`, `info`, `warn`, `error` y
  `debug`, en C21, C22 y C23 ningún argumento pasado por `String()` y por `JSON.stringify()` contiene
  `secreto-hmac-de-prueba`, la firma ni `usuario-de-prueba`.
  · **Verifica:** `supabase/functions/ingest-pushover/confirmar.test.ts` › «C23 · error sin detalle y sin secretos en el log»
- **C24** · Dado `firmaValida(id, firma, secreto)` de `confirmar.ts` · Cuando se llama con la firma de C21 y con esa firma
  cambiada en su último carácter · Entonces resuelve `true` y `false`. Usa `crypto.subtle` (HMAC-SHA256) y compara sin salir
  antes del ciclo, como `compararSecreto` de RF-21 S4: `grep -c "crypto.subtle" supabase/functions/ingest-pushover/confirmar.ts`
  imprime 1 o más y `grep -c "Deno\." supabase/functions/ingest-pushover/confirmar.ts` imprime 0.
  · **Verifica:** `supabase/functions/ingest-pushover/confirmar.test.ts` › «C24 · firmaValida» y los dos `grep`.
- **C25** · Dado `index.ts`, `deno.json` y `supabase/config.toml` · Cuando se leen · Entonces:
  - `grep -oE "Deno\.env\.get\(['\"][A-Z_0-9]+['\"]\)" supabase/functions/ingest-pushover/index.ts | sort -u` imprime
    exactamente tres líneas: `N8N_HMAC_SECRET`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`;
  - `grep -c "confirmar_notificacion" supabase/functions/ingest-pushover/index.ts` imprime 1 o más;
  - `grep -A3 -F "[functions.ingest-pushover]" supabase/config.toml` muestra `verify_jwt = false`;
  - `grep -F '"npm:@supabase/supabase-js@2.119.2"' supabase/functions/ingest-pushover/deno.json` imprime una línea;
  - `git diff origin/dev...HEAD -- 'supabase/functions/ingest-pushover/*' 'scripts/n8n/*' ':(exclude).fabrica'` no muestra
    `supabase.co`, `vhqszrayahmkgaeofhvr` ni `railway.app`;
  - `pnpm exec deno check supabase/functions/ingest-pushover/index.ts` y
    `pnpm exec vitest run supabase/functions/ingest-pushover/confirmar.test.ts` terminan con código 0.
  · **Verifica:** esos comandos, con esa salida. Si en la nube `deno` no alcanza el registro npm, el `deno check` queda NO
  VERIFICABLE en la sesión y lo mide el gate del CI.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo sube `supabase/migrations/0017_radar_notificaciones.sql` (`riesgo.reglas_proyecto`
  y skill `plataforma-datos`). `supabase/functions/ingest-pushover/**` es medio (`supabase/functions/**`; no calza con
  `ingest/**`). `scripts/n8n/**` es bajo. La tanda ya sale alta y nunca entra con auto-merge. Lo subiría tocar
  `n8n/workflows/prd/**` o `supabase/functions/ingest/**`, y no se tocan.
- **Escritura irreversible:** cuando Sergio mergee a `dev`, `supabase-deploy.yml` aplica la migración en `iapro-dev` y
  despliega `ingest-pushover`. Desde ese momento cada fila de `notificaciones` lanza un `POST` a la URL de Vault (la de
  n8n-pruebas) y el cron corre cada minuto. Si Vault no tiene los valores, cada fila deja `jobs_runs` en `error`. Tras 3
  intentos (≈ 21 min) la fila pasa a `fallida` y nace un 🔴 que tampoco sale. No se pierde nada: todo queda en la base.
  Ningún test ni sesión llama a n8n, a Pushover ni a un proyecto remoto (RT-08).
- **Seguridad:**
  - El secreto HMAC vive solo en Vault (`n8n_webhook_secret`), en `supabase secrets` (`N8N_HMAC_SECRET`) y en la
    credencial `RD-firma-HMAC` de n8n.
  - La firma viaja en la cabecera. `net.http_request_queue` solo la ve `postgres`, y `jobs_runs.detalle` no la trae (C2
    fija sus claves).
  - `ingest-pushover` queda público (`verify_jwt = false`, porque Pushover no manda JWT). Sin una `firma` válida responde
    401 y no escribe. La firma es de un solo `id` y solo sirve para confirmar ese emergency ya enviado (C10).
  - `acknowledged_by` es la clave de usuario de Pushover: no se guarda ni se escribe en un log (C23).
- **Gate:** `pnpm test` no corre `scripts/n8n/*.test.*`. `supabase/functions/**` lo corre gracias a RF-21 S9. C17 y C25 dan
  los comandos exactos. Que el gate cubra `scripts/n8n/` queda para RF-31 o INT-1 (P6).
- **Formato de números:** `Intl.NumberFormat('es-CL')` puede no agrupar los números de 4 cifras (`4088,5`). El literal de C13
  (`4.088,5`) manda y el constructor elige cómo cumplirlo.
- **S1** · Número `0017`: los bloques 1–3 ocupan `0012`–`0016` (`01-spec-RF-24.md` S1) y RF-29 es la primera RF del bloque
  4 con migración. Si al construir el número libre es otro, el constructor usa el correlativo en la migración y en el pgTAP
  y lo anota · Fuente: `scripts/producto/supabase-validar.mjs` (correlativa); mismo precedente que RF-22 S1.
- **S2** · La URL del webhook de `RD-notificar` va en Vault como `n8n_notificar_url`, una clave que Spec §6.1 no lista
  (lista `supabase_url`, `service_role_key` y `n8n_webhook_secret`). Así no queda fija en el código. En `iapro-dev` apunta al
  webhook `pruebas/` de `radar-n8n-pruebas`. Los valores los carga Sergio (pendiente del PR) · Fuente: skill
  `plataforma-datos` («nunca un ref o URL fijos»; secretos de las funciones SQL en Vault); RF-22 S6.
- **S3** · La firma es el HMAC-SHA256, en hex minúsculas, del texto exacto que pg_net envía (`jsonb::text` del cuerpo), y n8n
  la verifica sobre el cuerpo crudo. El cuerpo trae solo `notificacion_id`: n8n lee lo demás con `tomar_notificacion`
  (Spec §9.2) y el `payload` no viaja dos veces · Fuente: Spec §9.1, §9.2; skill `plataforma-automatizacion` (cuerpo crudo +
  `timingSafeEqual`).
- **S4** · Un intento es cada aviso que la base manda a n8n (`avisar_n8n` suma 1). El intento 1 sale al insertar y los 2 y
  3 los manda el cron. La espera tras el intento k es de 1, 5 y 15 minutos: crece, y el primer reintento cae dentro de los
  2 min de RNF-05. Tras el intento 3, los 15 minutos son el plazo que tiene n8n para responder antes de que la fila pase a
  `fallida` por `sin_respuesta`. Spec §4.3 solo dice «≤ 3 con espera creciente» · Fuente: RF-29, RNF-05, skill
  `plataforma-automatizacion` («reintentos ≤ 3 con `proximo_intento`»).
- **S5** · El 🔴 de una fallida va solo por Pushover emergency (Flujo E: «→ Pushover emergency»). Un 🔴 que falla no
  dispara otro, para no entrar en un bucle. Esa fila `fallida` la ven `RD-watchdog` (por `estado_sistema()`, Spec §9.2) y
  la pantalla Sistema (RF-35) · Fuente: Spec §4.2 Flujo E, §8.3 fila Sistema.
- **S6** · El cron corre cada minuto para respetar la espera de 1 minuto. Escribe `jobs_runs` solo cuando tocó alguna
  fila, para no dejar 1.440 filas vacías al día en la pantalla Sistema («`jobs_runs` del día»). RNF-06 pide `jobs_runs`
  «en todo cron»: si Sergio o RF-37 lo quieren siempre, es un cambio de una línea · Fuente: RNF-06, Spec §8.3.
- **S7** · El callback lleva en su URL el `id` y `firma = HMAC-SHA256(id)` con el mismo secreto de §9.1, porque Pushover no
  firma sus callbacks. `ingest-pushover` no llama a Pushover (§7.4: Pushover solo desde n8n) · Fuente: RNF-04, Spec §7.4,
  §9.1.
- **S8** · `tomar_notificacion` arma `datos` en SQL, donde viven los datos. Así n8n no hace otra lectura: con `senal` trae la
  señal y el activo, con `cerrar` la posición, el activo y la evaluación del guardián del día, con `sistema` el conteo de
  posiciones abiertas (`abierta`, `breakeven`, `reducida`) y con `semana` e `informe`, `{}`, porque `RD-semana` y
  `RD-informe` encolan ya con su `payload` completo (§9.2). `renderizar` toma `dias`, `regla` y `accion` del `payload` 🟠 y
  `r_flotante` y `financiacion_r` de `datos.evaluacion`. No cambia la fila: el intento lo cuenta `avisar_n8n`
  · Fuente: Spec §9.2, §6.3; `01-spec-RF-23.md` C14 y `01-spec-RF-24.md` C9 y C15 (forma del `payload` y de `datos`).
- **S9** · Reglas de formato de las plantillas:
  - **Números:** `.` de miles y `,` de decimales (Chile). Precios con d decimales, d = mín(5, máx(1, decimales del más
    largo de entrada, stop y objetivo)).
  - **Unidades:** pasos × `paso`, redondeado a los decimales de `paso`. El riesgo y el escalón van con 2 decimales; el
    drawdown, el R flotante y la financiación, con 1, 1 y 2 decimales.
  - **Signo:** el R flotante lleva `+` o `-` (guion ASCII).
  - **Fechas:** `<día> <mes>` en hora de Chile (`America/Santiago`), con los meses `ene feb mar abr may jun jul ago sep
    oct nov dic`. Un dato que es solo fecha (`AAAA-MM-DD`, como `vence_el`) se muestra tal cual, sin pasar por la zona
    horaria (RNF-07).
  - **Activo:** `activos.nombre` en mayúsculas.
  - **Validaciones:** «a de b», donde a cuenta las de `resultado` `ok` o `no_aplica`.
  - **«Vence: próximo cierre»:** es fijo (RN-06: la entrada vale hasta el próximo cierre).
  - **HTML:** las líneas escapan `& < > " '` y se unen con `<br>`. El asunto es la primera línea.
  - Fuente: Spec §8.3 (ejemplos), RN-06, RNF-07; `supabase/seed.sql:15` (nombres de activos).
- **S10** · Textos que §8.3 no trae literales. Se toman de las palabras de la Spec y quedan para que Sergio los confirme
  (P1):
  - `t25` → «día 25», `ema50` → «cierre diario contra EMA50» y `be` → «BE según la variante aprobada» (RN-32);
  - «Acción: mover el stop a BE en tu ventana» (RN-32 y el «en tu ventana» de §8.3);
  - 🔴 «aviso no enviado» / «El aviso <tipo> no salió después de 3 intentos · Revisa el dashboard del radar» (RF-29);
  - el cuerpo de la semana (Flujo A: eventos, escalón, posiciones abiertas, alertas por expirar);
  - «RADAR · Informe mensual · <mes> <año>» (RF-28 «Informe mensual»).
  · Fuente: Spec §5.6 RN-32, §4.2 Flujo A, §4.3 RF-28 y RF-29.
- **S11** · El 🔴 de C15 «sin latido» y los demás motivos de `RD-watchdog` y `RD-error` los encola RF-31. La plantilla
  acepta `sin_latido` (literal de §8.3), `notificacion_fallida` y cualquier otro motivo con `asunto` y `detalle` en el
  `payload` · Fuente: Spec §4.2 Flujo E, §9.2.

## 7. Preguntas abiertas
- P1 · ¿Confirmas los textos de S10, los que §8.3 no trae literales: reglas `t25`, `ema50` y `be`; acción de BE; 🔴 de un
  aviso no enviado; cuerpo del email semanal; asunto del informe? ¿Y el activo como `activos.nombre` en mayúsculas
  («ORO (XAU/USD)», cuando §8.3 muestra «ORO»)? Se construyen así y se cambian en una línea cada uno · **Bloquea:** no ·
  **Se resuelve con:** Spec §8.3 (agregar los literales), respuesta de Sergio en el issue.
- P2 · La financiación acumulada en R del 🟠 («financiación 0,17R», §8.3) no la calcula nadie: RF-24 no la pone en
  `evaluaciones_guardian.datos`. Sin ese dato la plantilla omite ese tramo (C14) · **Bloquea:** no · **Se resuelve con:**
  la spec de RF-33 o INT-1 (Spec §8.3 fila Posiciones: «financiación acumulada en R»).
- P3 · La unidad del tamaño («0,6 oz») no es columna de `activos` (Spec §6.2 tiene `paso`, no `paso_unidad`, que sí está en
  `instruments.yaml`). Hoy `datos.activo` no la trae y la plantilla muestra «(0,6)» (C13) · **Bloquea:** no · **Se resuelve
  con:** Spec §6.2 (agregar `paso_unidad`) y `pnpm backtest subir`.
- P4 · ¿`RD-notificar` corta cuando `tomar_notificacion` devuelve `null` (fila ya enviada o fallida)? Así un webhook
  duplicado no manda dos veces (RNF-03) · **Bloquea:** no · **Se resuelve con:** la spec de RF-31 (Spec §9.2).
- P5 · «Reintentar notificación» de `/radar/sistema` (§8.3) necesita una RPC que vuelva una `fallida` a `pendiente`, y la
  Spec no la nombra · **Bloquea:** no · **Se resuelve con:** la spec de RF-35 (Spec §4.3 RF-35, §8.3).
- P6 · Ningún paso del gate corre `scripts/n8n/*.test.*` (RF-31 los pide en Vitest) · **Bloquea:** no · **Se resuelve
  con:** la spec de RF-31 o INT-1 (`scripts/producto/gate-paso.mjs`, que ya amplía RF-21).

## 8. Fuera de la Spec
- La clave de Vault `n8n_notificar_url` (S2). Spec §6.1 no la lista. Si Sergio la acepta, `docs/brain/supabase.md` y §6.1
  la suman en un cambio aparte.
- Envío por Telegram (`canal = 'telegram'`, v2).
- Validar en `ingest-pushover` el `receipt` contra la API de Pushover: §7.4 deja Pushover solo en n8n.
- No aplica en esta RF: la Regla D y el mensaje canónico de la UI (no hay pantalla ni botón).

---

<!-- 01-spec-RF-31.md -->
# Spec · tarea 132 · RF-31 · Workflows de n8n `RD-notificar`, `RD-watchdog`, `RD-semana`, `RD-informe` y `RD-error`

Estado: LISTA

- **Interfaz:** transversal (n8n, Flujos A, B, C y E de IF-02) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 (tanda, bloque 4 «notificaciones y n8n: notificar, watchdog, error»)

## 1. Objetivo
Dejar en el repositorio los cinco workflows de n8n del radar, exportados para `radar-n8n-pruebas` y derivados a `prd/`
con un script. Cada nodo Code tiene su bloque puro en `scripts/n8n/` con pruebas. n8n solo transporta y avisa: lee y
escribe por RPC o por la API de Supabase con el service role, manda correos y pushes y deja `jobs_runs`. Nunca decide
una señal (DE-04). Es lo que le hace llegar a Sergio los avisos de señal, de cierre, de sistema, de la semana y del mes.

## 2. Contexto (fuentes)
- Spec §4.3 **RF-31**: «n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`, `RD-informe` en
  `n8n/workflows/pruebas/*.json`, derivados a `prd/` (§9)». Listo cuando: cada workflow tiene su prueba de bloque Code
  (`scripts/n8n/*.test.mjs`) y ningún JSON de `pruebas/` trae credenciales ni el host de prd. El mapa no marca ⚠ en RF-31.
- Spec §9.1 (n8n nunca evalúa una señal, ni aplica una regla del guardián, ni escribe `senales` o `posiciones` salvo por
  RPC, ni lee texto libre hacia un prompt. Todo webhook de n8n verifica la firma HMAC-SHA256 de la cabecera
  `X-Radar-Signature` con `timingSafeEqual` y responde 401 si no calza; credencial `RD-firma-HMAC`).
- Spec §9.2 (disparo, qué hace y credenciales de cada workflow) · §9.3 (JSON en `pruebas/` y `prd/`; `prd/` derivado con
  `scripts/n8n/derivar-prd.mjs`: prefijos de webhook `pruebas/` → `prd/` y credenciales de una lista cerrada; nunca editado
  a mano. Bloque puro en `scripts/n8n/<flujo>.mjs` con su `*.test.mjs` de Vitest, copiado en el JSON entre marcas
  `<rd-puro>`, y un test que verifica que son idénticos) · §9.5 (`GENERIC_TIMEZONE=America/Santiago`,
  `NODE_FUNCTION_ALLOW_BUILTIN=crypto`).
- Spec §4.2 Flujos A (RD-semana: eventos de los próximos 8 días, «RADAR · Semana NN», `jobs_runs` y ping a
  healthchecks.io), B (RD-notificar manda el 🟢), C (RD-informe con Claude Batch) y E (RD-watchdog y RD-error → Pushover
  emergency; alerta por expirar en < 7 días; «cada cron hace ping a healthchecks.io»).
- Spec §4.3 **RF-29** (Listo cuando: «n8n verifica la firma (401 si no calza); Pushover emergency lleva `retry=60`,
  `expire=7200` y `callback`») y **RF-28** (`RD-informe` → Claude `claude-sonnet-5-5` vía Batch).
- Spec §6.3 (`notificaciones`: `tipo {senal, cerrar, sistema, semana, informe}`, `prioridad {normal, alta, emergency}`,
  `canal {email, pushover, telegram}`; `eventos_macro (fecha_utc, pais, evento, impacto, fuente)` con
  `UNIQUE (fecha_utc, evento)`; `jobs_runs`: «cada cron, Edge Function y workflow escribe al empezar y al terminar»).
- Spec §7.4 (Resend y Pushover solo desde n8n; emergency con `callback` a `ingest-pushover`) · §7.6 (CSV trimestral
  `n8n/datos/eventos-macro-AAAA-QN.csv`) · §8.3 (formato `🔴 SISTEMA · <qué>`) · §12.2 (`HEALTHCHECKS_PING_*`) ·
  RNF-04 · RNF-06 · RT-08 (mocks de n8n, Resend, Pushover y Claude; nunca un servicio real en un test).
- Skill `plataforma-automatizacion` (todo de arriba más: reintentos ≤ 3; `jobs_runs` al empezar y al terminar; secretos
  nunca en un JSON) · skill `stack-app` (Vitest, tests co-ubicados) · skill `reglas-proyecto`.
- Bloques: la Spec §4.5 reparte RF-31 entre los bloques 4 y 5. La recepción de esta tanda lo pone entero en el bloque 4,
  y manda esa tabla.
- Código medido (FA-48): `n8n/workflows/pruebas/` solo trae `RD-despertador.json`, que no es de RF-31. Ese archivo pone el host
  de `iapro-dev` literal en la URL y referencia su credencial solo por `name`. No existen `n8n/workflows/prd/` ni
  `scripts/n8n/` ni `infra/n8n/`. `pnpm test` (`scripts/producto/gate-paso.mjs`) corre `test` en cada paquete de
  `packages/*` y `apps/*`, así que hoy no corre pruebas sueltas en `scripts/` (P3). Nada de RF-31 está hecho.
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- Cinco JSON exportados en `n8n/workflows/pruebas/`: `RD-notificar`, `RD-watchdog`, `RD-semana`, `RD-informe` y
  `RD-error`, con el disparo de Spec §9.2 y `settings.timezone = "America/Santiago"`.
- `RD-notificar`: webhook `POST` `pruebas/notificar` con cuerpo crudo, que verifica la firma y responde 401 si no
  calza. Toma la fila con `tomar_notificacion()`, manda por Resend o Pushover y marca el resultado por RPC.
- `RD-watchdog`: llama a `estado_sistema()` y encola un 🔴 emergency por cada problema que devuelve. Hace ping a healthchecks.
- `RD-semana`: carga `eventos_macro` de los próximos 8 días desde el texto del CSV trimestral, llama a la Edge Function
  `semana`, encola la notificación `semana` con el número de semana ISO y hace ping a healthchecks.
- `RD-informe`: lee `metricas_mensuales` del mes anterior, arma el lote de Claude Batch (`claude-sonnet-5-5`) y espera
  el resultado con un nodo `Wait`. Guarda el informe en Storage, encola la notificación `informe` y hace ping a healthchecks.
- `RD-error`: error workflow de los otros cuatro (`settings.errorWorkflow`). Deja una fila de `jobs_runs` en `error` y
  manda un Pushover emergency directo, sin el mensaje del error ni datos de la ejecución.
- `jobs_runs` al empezar y al terminar en los cuatro primeros, y la fila de error en `RD-error`.
- Bloque puro de cada workflow en `scripts/n8n/{notificar,watchdog,semana,informe,error}.mjs`, entre `// <rd-puro>` y
  `// </rd-puro>`, copiado igual en cada nodo Code. Cada uno con su `*.test.mjs` de Vitest, con datos inventados y sin red.
- `scripts/n8n/derivar-prd.mjs`: deriva los cinco JSON a `n8n/workflows/prd/` (`pruebas/` → `prd/` en los webhooks;
  credenciales solo de la lista cerrada; falla si algo no calza) y tiene un modo `--check`.
- Los cinco `n8n/workflows/prd/RD-*.json`, generados con ese script.
- Una prueba estática de los diez JSON: identidad del bloque `<rd-puro>`, credenciales solo por nombre y de la lista,
  sin hosts de prd ni secretos, disparos, zona horaria, URLs que llama cada workflow y lo que no puede llamar.

**NO**
- La cola `notificaciones` en la base: las RPC `tomar_notificacion()` y la que marca `enviada`/`fallida`, los reintentos
  con espera creciente, el 🔴 tras 3 fallos, el trigger que firma y llama a `RD-notificar`, la Edge Function
  `ingest-pushover` del callback y las plantillas TypeScript de los textos (→ #132 · RF-29, bloque 4 · Spec §4.3:
  «Cola `notificaciones` (`pendiente` → `enviada` / `fallida`, reintentos ≤ 3 …) y trigger que avisa a n8n
  `RD-notificar` por webhook firmado …; plantillas de email en TypeScript»; §7.4 callback a `ingest-pushover`). RF-29
  aún no tiene spec; `01-spec-RF-21.md` ya le deja `ingest-pushover`.
- La vista `metricas_mensuales`, la regla de pausa y el texto de instrucciones de la narrativa mensual (→ #132 · RF-28,
  bloque 5 · Spec §4.3: «Informe mensual: vista materializada `metricas_mensuales` … n8n `RD-informe` → Claude … (narrativa)»;
  `01-spec-RF-20.md` también se lo deja).
- Crear los checks en healthchecks.io y Sentry (→ #132 · RF-37, bloque 4 · Spec §4.3: «healthchecks.io (un check por
  cron + keep-alive)»). Aquí solo el nodo que hace el ping.
- La RPC `estado_sistema()`, la Edge Function `semana`, el bucket de Storage del informe y el CSV trimestral de
  eventos con fechas reales. Ninguna RF de §4.3 los nombra: ver P1. Aquí solo se llaman por nombre.
- `.github/workflows/n8n-prd.yml` y `scripts/n8n/aplicar.mjs` (Spec §9.4: no los pide RF-31, y `.github/` está cerrado
  para los agentes) · `infra/n8n/**` (Spec §9.5).
- `RD-humo` y `RD-telegram` (Spec §9.2: no están en RF-31). El canal `telegram` también queda fuera (v2).
- Tocar `n8n/workflows/pruebas/RD-despertador.json` o derivarlo a `prd/`.
- Cambiar `package.json` o `scripts/producto/gate-paso.mjs` para que el gate corra estas pruebas (P3).
- Probar contra `radar-n8n-pruebas`, n8n-prd, Resend, Pushover, Claude o Supabase reales.
- Crear `docs/brain/n8n.md` o tocar `docs/`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `n8n/workflows/pruebas/RD-notificar.json` | crear | webhook firmado, `tomar_notificacion`, Resend/Pushover, marcar, `jobs_runs` |
| `n8n/workflows/pruebas/RD-watchdog.json` | crear | schedule, `estado_sistema`, encolar 🔴, `jobs_runs`, ping |
| `n8n/workflows/pruebas/RD-semana.json` | crear | schedule, `eventos_macro`, Edge Function `semana`, encolar, `jobs_runs`, ping |
| `n8n/workflows/pruebas/RD-informe.json` | crear | schedule, `metricas_mensuales`, Claude Batch + `Wait`, Storage, encolar, `jobs_runs`, ping |
| `n8n/workflows/pruebas/RD-error.json` | crear | error trigger, `jobs_runs` en error, Pushover emergency |
| `n8n/workflows/prd/RD-notificar.json` | crear | derivado con `derivar-prd.mjs` |
| `n8n/workflows/prd/RD-watchdog.json` | crear | derivado |
| `n8n/workflows/prd/RD-semana.json` | crear | derivado |
| `n8n/workflows/prd/RD-informe.json` | crear | derivado |
| `n8n/workflows/prd/RD-error.json` | crear | derivado |
| `scripts/n8n/notificar.mjs` | crear | bloque puro de RD-notificar (C1, C3–C6) |
| `scripts/n8n/notificar.test.mjs` | crear | C1, C3–C6 |
| `scripts/n8n/watchdog.mjs` | crear | bloque puro de RD-watchdog (C7) |
| `scripts/n8n/watchdog.test.mjs` | crear | C7 |
| `scripts/n8n/semana.mjs` | crear | bloque puro de RD-semana (C8–C10) |
| `scripts/n8n/semana.test.mjs` | crear | C8–C10 |
| `scripts/n8n/informe.mjs` | crear | bloque puro de RD-informe (C11–C15) |
| `scripts/n8n/informe.test.mjs` | crear | C11–C15 |
| `scripts/n8n/error.mjs` | crear | bloque puro de RD-error (C16, C17) |
| `scripts/n8n/error.test.mjs` | crear | C16, C17 |
| `scripts/n8n/derivar-prd.mjs` | crear | derivación `pruebas/` → `prd/`, `--check` y `--raiz` (C25–C27) |
| `scripts/n8n/derivar-prd.test.mjs` | crear | C25–C27 |
| `scripts/n8n/workflows.test.mjs` | crear | prueba estática de los JSON (C2, C18–C24) |

Plantilla copia de producción (CE4, F12): `n8n/workflows/prd/**` es `rutas.plantillas_produccion`. Los cinco
archivos son nuevos: `node scripts/fabrica/base-vigente.mjs vigente n8n/workflows/prd/RD-notificar.json` no tiene de
dónde partir, y `revisar` avisa «plantilla nueva sin versión anterior». No se borra nada.

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 los `prd/` parten de lo vigente (aquí son nuevos) y no borran nada que esta spec no nombre.

**Del cambio.** Todas las pruebas corren con `pnpm exec vitest run scripts/n8n` (Vitest de la raíz, sin configuración:
toma `*.test.mjs`), sin red y con valores inventados. Antes, en la nube: `test -d node_modules || pnpm install --frozen-lockfile`.
Las funciones de los bloques puros son las que nombra cada criterio; si necesitan `crypto` lo reciben como argumento
(S2). Sin pantalla ni botón: no aplican Regla D ni el mensaje canónico.

*RD-notificar · `scripts/n8n/notificar.mjs`*
- **C1** · Dado `secreto = 'secreto-de-prueba-no-real'`, `cuerpo = '{"id":"00000000-0000-4000-8000-000000000001"}'` y
  `firma` = HMAC-SHA256 de `cuerpo` con `secreto`, en hexadecimal en minúsculas (S3) · Cuando se llama
  `verificarFirma(cuerpo, firma, secreto, { createHmac, timingSafeEqual })` con las funciones de `node:crypto` ·
  Entonces devuelve `true`. Devuelve `false`, sin lanzar error, si la firma se calculó con `'otro-secreto'`, si la
  firma es `undefined` y si es `'abc'` (otro largo). Además, el bloque `<rd-puro>` de `notificar.mjs` contiene la
  palabra `timingSafeEqual`.
  · **Verifica:** `scripts/n8n/notificar.test.mjs` › «C1 · firma válida, de otro secreto, ausente y de otro largo»
- **C2** · Dado `n8n/workflows/pruebas/RD-notificar.json` · Cuando se lee su nodo `n8n-nodes-base.webhook` · Entonces
  ese nodo tiene `httpMethod = "POST"`, `path = "pruebas/notificar"`, `responseMode = "responseNode"` y
  `options.rawBody = true`. Además, el workflow tiene un nodo `n8n-nodes-base.respondToWebhook` con
  `options.responseCode = 401`.
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C2 · RD-notificar recibe el cuerpo crudo y puede responder 401»
- **C3** · Dado `fila = { id: 'n-1', tipo: 'senal', prioridad: 'normal', canal: 'email', payload: { x: 1 } }`,
  `config = { de: 'radar@ejemplo.invalid', para: 'dueno@ejemplo.invalid', urlBase: 'http://localhost:54321' }` y
  `plantillas`, un doble de prueba cuyo `email(tipo, payload)` devuelve `{ asunto: 'Asunto de prueba', html: '<p>Prueba</p>' }`
  (S4) · Cuando se llama `armarEnvio(fila, config, plantillas)` · Entonces devuelve exactamente
  `{ canal: 'email', notificacion_id: 'n-1', cuerpo: { from: 'radar@ejemplo.invalid', to: ['dueno@ejemplo.invalid'], subject: 'Asunto de prueba', html: '<p>Prueba</p>' } }`,
  y `plantillas.email` se llamó una vez, con `('senal', { x: 1 })`.
  · **Verifica:** `scripts/n8n/notificar.test.mjs` › «C3 · email por Resend con la plantilla del tipo»
- **C4** · Dado la `fila` de C3 con `canal: 'pushover'`, `tipo: 'sistema'` y `prioridad: 'emergency'`, y un doble
  `plantillas.push` que devuelve `{ titulo: 'Título de prueba', mensaje: 'Mensaje de prueba' }` · Cuando se llama
  `armarEnvio` · Entonces `cuerpo` es exactamente `{ title: 'Título de prueba', message: 'Mensaje de prueba', priority: 2,
  retry: 60, expire: 7200, callback: 'http://localhost:54321/functions/v1/ingest-pushover?id=n-1' }`, sin las claves
  `token` ni `user` (las pone la credencial `RD-pushover`).
  · **Verifica:** `scripts/n8n/notificar.test.mjs` › «C4 · Pushover emergency con retry, expire y callback»
- **C5** · Dado la `fila` de C4 con `prioridad: 'normal'` y después con `prioridad: 'alta'` · Cuando se llama
  `armarEnvio` · Entonces `cuerpo.priority` es `0` y `1`, y en ninguno de los dos hay `retry`, `expire` ni
  `callback`. Con `fila = null` (`tomar_notificacion()` no devolvió fila) devuelve `null` y no llama a `plantillas`.
  · **Verifica:** `scripts/n8n/notificar.test.mjs` › «C5 · prioridades normal y alta, y sin fila no se envía»
- **C6** · Dado `notificacion_id = 'n-1'` · Cuando se llama `resultadoEnvio('n-1', 202, '…')`, después
  `resultadoEnvio('n-1', 500, '{"detalle":"detalle-interno-de-prueba"}')` y después `resultadoEnvio('n-1', undefined, '')` ·
  Entonces devuelve `{ notificacion_id: 'n-1', ok: true, error: null }`, luego
  `{ notificacion_id: 'n-1', ok: false, error: 'http_500' }` y luego `{ notificacion_id: 'n-1', ok: false, error: 'sin_respuesta' }`.
  `JSON.stringify` de las tres no contiene `detalle-interno-de-prueba` (RNF-06: nunca el cuerpo de un servicio).
  · **Verifica:** `scripts/n8n/notificar.test.mjs` › «C6 · resultado del envío sin el cuerpo de la respuesta»

*RD-watchdog · `scripts/n8n/watchdog.mjs`*
- **C7** · Dado `problemas = [{ tipo: 'sin_latido', sujeto: 'NAS100USD' }, { tipo: 'alerta_por_expirar', sujeto: 'e5_xauusd_1d' }]`
  (S5) · Cuando se llama `notificacionesDeProblemas(problemas)` · Entonces devuelve dos filas, en ese orden, cada una
  exactamente `{ tipo: 'sistema', prioridad: 'emergency', canal: 'pushover', payload: { problema: <tipo>, sujeto: <sujeto> } }`.
  Con `[]` devuelve `[]`.
  · **Verifica:** `scripts/n8n/watchdog.test.mjs` › «C7 · un 🔴 emergency por problema, sin decidir nada»

*RD-semana · `scripts/n8n/semana.mjs`*
- **C8** · Dado `ahora = '2026-12-27T22:30:00Z'` (domingo 19:30 en Chile) y un CSV con cabecera
  `fecha_utc,pais,evento,impacto,fuente` y 5 líneas: `2026-12-29T19:00:00Z,US,Evento Prueba A,alto,csv` ·
  `2027-01-04T22:29:59Z,US,Evento Prueba B,medio,csv` · `2027-01-04T22:30:00Z,US,Evento Prueba C,alto,csv` ·
  `2026-12-20T13:30:00Z,US,Evento Prueba D,alto,csv` · `2026-12-30,US` · Cuando se llama
  `parsearEventosMacro(csv, ahora)` · Entonces devuelve `filas` con A y B, en ese orden, cada una con exactamente
  las claves `fecha_utc, pais, evento, impacto, fuente`, y `descartadas = 3`. La ventana va de `ahora` a `ahora` + 8 × 24 h,
  con el inicio incluido y el fin excluido (Flujo A), y la última línea, mal formada, se cuenta sin lanzar error.
  · **Verifica:** `scripts/n8n/semana.test.mjs` › «C8 · eventos de los próximos 8 días desde el CSV»
- **C9** · Dado `ahora = '2026-12-27T22:30:00Z'` y después `'2027-01-03T22:30:00Z'` · Cuando se llama `lunesYSemana(ahora)` ·
  Entonces devuelve `{ lunes: '2026-12-28', semana: '53' }` y `{ lunes: '2027-01-04', semana: '01' }` (semana ISO 8601 del
  lunes siguiente, en America/Santiago, con dos dígitos: «RADAR · Semana NN», Flujo A).
  · **Verifica:** `scripts/n8n/semana.test.mjs` › «C9 · número de semana ISO del lunes siguiente»
- **C10** · Dado `ahora = '2026-12-27T22:30:00Z'`, `eventos` = las `filas` de C8, `parametrosSemana = { semana: '2026-12-28',
  escalon_riesgo_pct: 0.75, drawdown_pct: 4.5 }`, `posicionesAbiertas = [{ id: 'p-1' }]` y `alertas =
  [{ alert_name: 'e5_xauusd_1d', vence_el: '2027-01-02T00:00:00Z' }, { alert_name: 'e5_btcusdt_4h', vence_el: '2027-02-20T00:00:00Z' }]`
  · Cuando se llama `armarNotificacionSemana({ ahora, eventos, parametrosSemana, posicionesAbiertas, alertas })` ·
  Entonces devuelve exactamente `{ tipo: 'semana', prioridad: 'normal', canal: 'email', payload: { semana: '53', lunes: '2026-12-28',
  eventos: <filas de C8>, escalon_riesgo_pct: 0.75, drawdown_pct: 4.5, posiciones_abiertas: 1, alertas_por_expirar: ['e5_xauusd_1d'] } }`.
  Solo pasan las alertas con `vence_el` antes de `ahora` + 7 días (Flujo E, «< 7 días»).
  · **Verifica:** `scripts/n8n/semana.test.mjs` › «C10 · notificación semanal con eventos, escalón, posiciones y alertas»

*RD-informe · `scripts/n8n/informe.mjs`*
- **C11** · Dado `ahora = '2027-01-01T10:00:00Z'` y después `'2026-03-01T10:00:00Z'` · Cuando se llama `mesAnterior(ahora)` ·
  Entonces devuelve `'2026-12'` y `'2026-02'`.
  · **Verifica:** `scripts/n8n/informe.test.mjs` › «C11 · mes anterior al día 1»
- **C12** · Dado `filas = [{ combinacion_id: 'c-1', operaciones: 9, profit_factor: 1.2 }]`, `system = 'Instrucciones de prueba'` y
  `mes = '2026-12'` · Cuando se llama `armarLote(filas, { system, mes })` · Entonces `requests` tiene exactamente 1
  elemento, con `custom_id = 'informe-2026-12'`, `params.model = 'claude-sonnet-5-5'` (RF-28), `params.system = 'Instrucciones de prueba'`,
  `params.max_tokens` entero mayor que 0 y `params.messages` exactamente `[{ role: 'user', content: JSON.stringify(filas) }]`:
  al modelo no llega ningún otro texto (Spec §9.1).
  · **Verifica:** `scripts/n8n/informe.test.mjs` › «C12 · lote de Claude Batch solo con las métricas»
- **C13** · Dado una respuesta del lote · Cuando se llama `estadoLote` con `{ processing_status: 'in_progress' }`, con
  `'canceling'`, con `'ended'`, con `{}` y con `null` · Entonces devuelve `'esperar'`, `'esperar'`, `'listo'`, `'error'` y `'error'`.
  · **Verifica:** `scripts/n8n/informe.test.mjs` › «C13 · esperar hasta que el lote termine»
- **C14** · Dado un texto JSONL con una línea `{"custom_id":"informe-2026-12","result":{"type":"succeeded","message":{"content":[{"type":"text","text":"Narrativa de prueba"}]}}}` ·
  Cuando se llama `leerResultado(jsonl, 'informe-2026-12')` · Entonces devuelve `'Narrativa de prueba'`. Devuelve `null`,
  sin lanzar error, si `result.type` es `'errored'`, si ninguna línea trae ese `custom_id` y si una línea no es JSON.
  · **Verifica:** `scripts/n8n/informe.test.mjs` › «C14 · narrativa del resultado o null»
- **C15** · Dado `mes = '2026-12'`, las `filas` de C12 y `narrativa = null` · Cuando se llama
  `armarNotificacionInforme({ mes, filas, narrativa })` · Entonces devuelve exactamente `{ tipo: 'informe', prioridad: 'normal',
  canal: 'email', payload: { mes: '2026-12', narrativa: null, metricas: <filas>, informe_ruta: 'informes/2026-12.md' } }` (S6).
  Con `narrativa = 'Narrativa de prueba'` solo cambia `payload.narrativa`.
  · **Verifica:** `scripts/n8n/informe.test.mjs` › «C15 · notificación mensual, también sin narrativa»

*RD-error · `scripts/n8n/error.mjs`*
- **C16** · Dado `item = { execution: { id: '101', lastNodeExecuted: 'Leer métricas', error: { message: 'fallo con clave sk-ejemplo-no-real' } },
  workflow: { id: 'wf-1', name: 'RD-informe' } }` · Cuando se llama `armarError(item)` · Entonces `job` es exactamente
  `{ job: 'RD-error', estado: 'error', detalle: { workflow: 'RD-informe', nodo: 'Leer métricas', ejecucion_id: '101' } }`. `push`
  tiene `priority: 2`, `retry: 60`, `expire: 7200`, un `title` que empieza con `🔴 SISTEMA · ` y contiene `RD-informe`
  (formato de §8.3) y un `message` que contiene `Leer métricas`. `push` no trae `token`, `user` ni `callback`, y
  `JSON.stringify(armarError(item))` no contiene `sk-ejemplo-no-real` ni `fallo con clave`.
  · **Verifica:** `scripts/n8n/error.test.mjs` › «C16 · fila de error y push sin el mensaje del error»
- **C17** · Dado `item = { trigger: { error: { message: 'x' }, mode: 'trigger' }, workflow: { id: 'wf-2', name: 'RD-watchdog' } }`
  (falla del disparador: sin `execution`) · Cuando se llama `armarError(item)` · Entonces no lanza error,
  `job.detalle` es `{ workflow: 'RD-watchdog', nodo: null, ejecucion_id: null }` y `push.title` contiene `RD-watchdog`.
  · **Verifica:** `scripts/n8n/error.test.mjs` › «C17 · falla del disparador sin ejecución»

*Prueba estática de los JSON · `scripts/n8n/workflows.test.mjs`*
- **C18** · Dado los cinco archivos `n8n/workflows/pruebas/RD-{notificar,watchdog,semana,informe,error}.json` · Cuando se
  leen · Entonces cada uno es JSON válido y su `name` es el nombre del archivo sin `.json`. Cada uno tiene al menos un
  nodo `n8n-nodes-base.code`, y cada nodo Code trae en `parameters.jsCode` exactamente un tramo entre `// <rd-puro>` y
  `// </rd-puro>`, idéntico (carácter por carácter) al tramo de su módulo: RD-notificar → `notificar.mjs`,
  RD-watchdog → `watchdog.mjs`, RD-semana → `semana.mjs`, RD-informe → `informe.mjs`, RD-error → `error.mjs`. Ningún
  tramo de módulo contiene `import `, `export `, `require(`, `fetch(`, `process.env` ni `$env`.
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C18 · el bloque rd-puro del JSON es idéntico al módulo»
- **C19** · Dado los cinco JSON de `pruebas/` · Cuando se recorren los `credentials` de cada nodo · Entonces cada
  credencial es un objeto con la sola clave `name`. Los nombres de cada workflow están dentro de su lista (Spec §9.1, §9.2,
  Flujos A y E): RD-notificar {`RD-resend`, `RD-pushover`, `RD-supabase-service`, `RD-firma-HMAC`} · RD-watchdog
  {`RD-supabase-service`, `RD-healthchecks`} · RD-semana {`RD-supabase-service`, `RD-healthchecks`} · RD-informe
  {`RD-claude`, `RD-supabase-service`, `RD-healthchecks`} · RD-error {`RD-pushover`, `RD-supabase-service`}.
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C19 · credenciales solo por nombre y de la lista»
- **C20** · Dado el texto de cada uno de los cinco JSON de `pruebas/` · Cuando se busca · Entonces no aparecen
  `radar-n8n-prd`, `supabase.co` ni un webhook con `path` que empiece con `prd/`. Toda URL literal `http://` o
  `https://` es de `api.resend.com`, `api.pushover.net` o `api.anthropic.com`: la de Supabase sale de
  `$env.SUPABASE_URL` y la de healthchecks de `$env.HEALTHCHECKS_PING_*` (S1). Tampoco aparece una dirección de correo
  (`/[\w.+-]+@[\w-]+\.[\w.-]+/`) ni un valor con forma de clave (`/sk-ant-|\bre_[A-Za-z0-9]{8,}|sb_secret_|eyJ[A-Za-z0-9_-]{10,}\./`).
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C20 · sin host de prd, sin correos ni claves en pruebas/»
- **C21** · Dado los cinco JSON de `pruebas/` · Cuando se leen `settings` y los disparadores · Entonces cada uno tiene
  `settings.timezone = "America/Santiago"`. Las expresiones cron de los nodos `n8n-nodes-base.scheduleTrigger` son
  exactamente {`*/15 19-21 * * 1-5`, `45 19 * * 1-5`} en RD-watchdog, {`30 19 * * 0`} en RD-semana y {`0 7 1 * *`} en
  RD-informe (Spec §9.2). RD-error tiene un nodo `n8n-nodes-base.errorTrigger`. RD-informe tiene un nodo
  `n8n-nodes-base.wait`. RD-notificar, RD-watchdog, RD-semana y RD-informe tienen `settings.errorWorkflow` igual al `id`
  de `RD-error.json`, que es un texto no vacío.
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C21 · disparos, zona horaria y error workflow»
- **C22** · Dado los nodos `n8n-nodes-base.httpRequest` de los cinco JSON de `pruebas/` · Cuando se juntan sus
  `parameters.url` · Entonces cada workflow tiene al menos una URL que contiene cada fragmento de su fila:
  RD-notificar `/rest/v1/rpc/tomar_notificacion`, `/rest/v1/rpc/marcar_notificacion` (S7), `api.resend.com/emails`,
  `api.pushover.net/1/messages.json` · RD-watchdog `/rest/v1/rpc/estado_sistema`, `/rest/v1/notificaciones`,
  `HEALTHCHECKS_PING_` · RD-semana `/rest/v1/eventos_macro`, `/functions/v1/semana`, `/rest/v1/notificaciones`,
  `HEALTHCHECKS_PING_` · RD-informe `/rest/v1/metricas_mensuales`, `api.anthropic.com/v1/messages/batches`,
  `/storage/v1/object/informes/`, `/rest/v1/notificaciones`, `HEALTHCHECKS_PING_` · RD-error `api.pushover.net/1/messages.json`.
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C22 · cada workflow llama a lo que dice Spec §9.2»
- **C23** · Dado los mismos nodos `httpRequest` · Cuando se cuentan los que tienen `/rest/v1/jobs_runs` en la URL ·
  Entonces son al menos 2 en RD-notificar, RD-watchdog, RD-semana y RD-informe (al empezar y al terminar) y al menos 1 en
  RD-error (Spec §6.3, §9.2).
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C23 · jobs_runs al empezar y al terminar»
- **C24** · Dado los mismos nodos `httpRequest` · Cuando se revisan URL y `method` · Entonces ninguna URL contiene
  `/functions/v1/detectar`, `/functions/v1/guardian` ni `tradingview`, ni `/functions/v1/ingest` seguido de algo que no
  sea `-pushover`. Además, ningún nodo con `/rest/v1/senales` o `/rest/v1/posiciones` en la URL usa un `method` distinto
  de `GET` (Spec §9.1, DE-04, DE-05).
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C24 · n8n no detecta, no vigila posiciones ni escribe señales»

*Derivación a `prd/` · `scripts/n8n/derivar-prd.mjs`*
- **C25** · Dado un workflow de prueba con un nodo webhook `path: 'pruebas/notificar'` y credenciales `RD-resend` y
  `RD-firma-HMAC` · Cuando se llama `derivar(workflow)` · Entonces el resultado es igual al de entrada (comparación
  profunda), salvo el `path`, que queda `'prd/notificar'`. La entrada no cambia.
  · **Verifica:** `scripts/n8n/derivar-prd.test.mjs` › «C25 · pruebas/ pasa a prd/ y nada más cambia»
- **C26** · Dado un workflow con una credencial `name: 'RD-otra'` y después otro con un webhook `path: 'notificar'`
  (sin `pruebas/`) · Cuando se llama `derivar` · Entonces lanza un error cuyo mensaje contiene `RD-otra` en el primer
  caso y `notificar` en el segundo. La lista cerrada son las seis credenciales de C19.
  · **Verifica:** `scripts/n8n/derivar-prd.test.mjs` › «C26 · credencial fuera de la lista o webhook sin prefijo fallan»
- **C27** · Dado el repositorio con los cinco JSON de `pruebas/` y los de `prd/` · Cuando se compara
  `derivar(JSON de pruebas/<x>)` con el JSON de `prd/<x>` para cada uno de los cinco, y se lista `n8n/workflows/prd/` ·
  Entonces los cinco son iguales (comparación profunda) y `prd/` tiene exactamente esos cinco archivos, sin
  `RD-despertador.json`. Además, `node scripts/n8n/derivar-prd.mjs --check` termina con código 0. Con
  `--check --raiz <dir>` sobre una copia temporal de `n8n/workflows/` donde `prd/RD-error.json` tiene un nodo cambiado,
  termina con código distinto de 0 y su salida nombra `RD-error.json`.
  · **Verifica:** `scripts/n8n/derivar-prd.test.mjs` › «C27 · prd/ es exactamente la derivación de pruebas/»
- **C28** · Dado el diff de la tarea · Cuando se corre `pnpm portabilidad:check` · Entonces termina con código 0, y
  `git diff origin/dev...HEAD --stat -- 'n8n/workflows/pruebas/RD-despertador.json' ':(exclude).fabrica'` sale vacío.
  · **Verifica:** los dos comandos, con esa salida.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo suben `n8n/workflows/prd/**` (alto en `riesgo.reglas_proyecto` y en la skill
  `plataforma-automatizacion`: al llegar a `main` se aplican en producción) y `scripts/n8n/derivar-prd.mjs` (medio
  como mínimo). `n8n/workflows/pruebas/**` es medio si cambia la firma de un webhook o hay un nodo Code sin test; aquí
  todos llevan test (C18). La tanda ya sale alta por otros bloques. Nunca entra con auto-merge.
- **Escrituras irreversibles:** ninguna desde esta RF. Ni las pruebas ni los scripts llaman a n8n, Supabase, Resend,
  Pushover ni Claude (RT-08). `aplicar.mjs` y `n8n-prd.yml` no existen y no se crean. Para importar los JSON a
  `radar-n8n-pruebas` hay que hacerlo a mano o con una tarea que lo pida (Spec §9.3), y lo hace Sergio. Desde
  ese momento, RD-watchdog y RD-semana corren solos y mandan pushes y correos reales a Sergio.
- **Copia de producción (CE4):** los `prd/` son nuevos. `base-vigente.mjs` avisa que la copia puede estar atrasada
  respecto de producción. n8n-prd no existe hasta la Puerta 2: el aviso va a «Pendientes» del PR.
- **Seguridad:** el secreto HMAC, las claves de Resend, Pushover y Claude y los ping de healthchecks nunca van en un
  JSON (C19, C20). RD-error no copia el mensaje del error, porque puede traer el cuerpo de un servicio (C16, RNF-06).
- **S1 · URLs por variable de entorno de n8n:** la URL de Supabase sale de `$env.SUPABASE_URL` y la de cada ping, de
  `$env.HEALTHCHECKS_PING_<WORKFLOW>`. Así `derivar-prd.mjs` solo cambia los prefijos de webhook y revisa credenciales,
  como pide §9.3. `RD-despertador.json` pone el host de dev literal, pero no es de esta RF. Requiere que la instancia
  permita `$env` en los nodos (P7) · Fuente: Spec §9.3, §12.2 (`HEALTHCHECKS_PING_*`); skill `plataforma-datos` (URL
  desde variables, nunca fija).
- **S2 · Bloque puro sin dependencias:** el tramo `<rd-puro>` no importa ni exporta nada. Las exportaciones van
  después de `// </rd-puro>` en el `.mjs`, y en el nodo Code va antes una línea que arma `crypto` con `require('crypto')`
  (`NODE_FUNCTION_ALLOW_BUILTIN=crypto`, §9.5) · Fuente: Spec §9.3, §9.5.
- **S3 · Firma:** `X-Radar-Signature` = HMAC-SHA256 del cuerpo crudo con el secreto, en hexadecimal en minúsculas y
  sin prefijo. El cuerpo que manda el trigger es `{"id": "<notificacion_id>"}`. Es el contrato con RF-29, que firma (P8).
  El nodo Code toma el secreto de una expresión o de la credencial `RD-firma-HMAC`, nunca literal · Fuente: Spec §9.1, §6.1
  (`n8n_webhook_secret` en Vault).
- **S4 · Textos:** RD-notificar arma asunto, HTML, título y mensaje con las plantillas de RF-29 según el `tipo`, como
  dice Flujo B («RD-notificar envía … con plantilla»). Por eso RD-watchdog, RD-semana y RD-informe encolan solo datos
  en `payload`. Las pruebas usan un doble de `plantillas`. RD-error no pasa por la cola y arma su propio 🔴 (C16) para no
  quedar en bucle si falla RD-notificar (P2) · Fuente: Spec §4.2 Flujo B, §8.3, §9.2.
- **S5 · `estado_sistema()`** devuelve un arreglo `problemas` de `{ tipo, sujeto }` con `tipo` ∈ {`sin_latido`,
  `job_sin_ok`, `alerta_por_expirar`, `notificacion_fallida`} (los cuatro de §9.2). La base decide qué es un problema y
  n8n solo lo encola (DE-04). Quien construya la RPC adopta este contrato (P1) · Fuente: Spec §9.2, §4.2 Flujo E.
- **S6 · Informe:** el objeto de Storage es `informes/<AAAA-MM>.md`. Si Claude falla, el correo igual sale con las
  métricas y `narrativa: null` (P6) · Fuente: Spec §9.2 (RD-informe guarda en Storage y encola), §1.5 regla 3 (Claude
  redacta después).
- **S7 · RPC que marca el envío:** `marcar_notificacion(notificacion_id, ok, error)`, con los argumentos de C6. La
  base decide si pasa a `enviada`, si vuelve a `pendiente` con `proximo_intento` o si queda `fallida` (≤ 3, RF-29) ·
  Fuente: Spec §9.2 («marca `enviada` o `fallida` por RPC», sin nombre).
- **S8 · `job`** de `jobs_runs` = el nombre del workflow (`RD-notificar`, …, `RD-error`) · Fuente: Spec §6.3.

## 7. Preguntas abiertas
- P1 · **Alcance sin dueño en la tanda.** RD-watchdog llama a la RPC `estado_sistema()` y RD-semana, a la Edge Function
  `semana` (drawdown → escalón RN-39 → `parametros_semana`; sesgo RN-42). RD-informe guarda en un bucket de Storage, y
  RD-semana lee el CSV trimestral `n8n/datos/eventos-macro-AAAA-QN.csv`, con fechas reales de FOMC, CPI, NFP y BCE.
  Ninguna RF de §4.3 nombra estas cuatro cosas. ¿Las agrega Sergio a una RF de la tanda (p. ej. `estado_sistema()` a
  RF-35 o RF-37, y `semana` a RF-24 o a una RF nueva) o quedan para después? · **Bloquea:** no para RF-31, que solo las
  llama por nombre y cuyas pruebas no las necesitan. Sin respuesta, INT-1 no puede cerrar los Flujos A y E · **Se
  resuelve con:** Spec §9.2, §4.2 Flujos A y E, §7.6.
- P2 · Spec §9.2 dice que RD-semana arma el HTML «en el nodo Code», y el Flujo B, que RD-notificar envía «con
  plantilla». La spec arma todos los textos en RD-notificar (S4). ¿Vale así? · **Bloquea:** no · **Se resuelve con:**
  Spec §9.2, §4.2 Flujo B, RF-29.
- P3 · `pnpm test` corre solo los paquetes de `packages/*` y `apps/*`, así que el gate no corre `scripts/n8n/*.test.mjs`.
  ¿Las suma RF-39 (o un cambio de `scripts/producto/gate-paso.mjs`) al gate? · **Bloquea:** no · **Se resuelve con:**
  Spec §4.3 RF-39, §16.1 `gate.completo`.
- P4 · Spec §9.2 fija `*/15 19-21 * * 1-5` (corre hasta las 21:45), pero el Flujo E dice «entre 19:30 y 21:00». La spec
  usa el cron literal de §9.2 (C21). ¿Cuál vale? · **Bloquea:** no · **Se resuelve con:** Spec §4.2 Flujo E, §9.2.
- P5 · RD-watchdog corre cada 15 min. Si la RPC devuelve el mismo problema en cada corrida, Sergio recibe un emergency
  nuevo cada 15 min. ¿`estado_sistema()` devuelve solo los problemas que aún no se avisaron ese día? · **Bloquea:** no ·
  **Se resuelve con:** Spec §4.2 Flujo E (lo decide la RPC, P1).
- P6 · ¿El informe mensual sale igual si Claude falla, con solo las métricas (S6)? · **Bloquea:** no · **Se resuelve con:**
  Spec §4.3 RF-28, §1.5 regla 3.
- P7 · S1 necesita que n8n deje leer `$env` en los nodos, y esa variable no está en la lista de §9.5. ¿La agrega
  `infra/n8n/README.md` cuando exista? · **Bloquea:** no · **Se resuelve con:** Spec §9.5.
- P8 · Contrato con RF-29 (aún sin spec): firma en hexadecimal sin prefijo (S3), cuerpo `{"id": …}`, callback
  `…/functions/v1/ingest-pushover?id=<id>` (C4) y `marcar_notificacion` (S7). La spec de RF-29 tiene que adoptarlo o
  avisar · **Bloquea:** no · **Se resuelve con:** spec de RF-29 de esta tanda, Spec §7.4, §9.1.

## 8. Fuera de la Spec
- El reparto de bloques de Spec §4.5 (RF-31 «parte» en los bloques 4 y 5) no se sigue: manda la tabla de la recepción.
  Si Sergio prefiere el de la Spec, la Spec se corrige primero.
- `docs/brain/n8n.md`, que la Spec §2.5 lista y que no existe: no lo pide RF-31.

---

<!-- 01-spec-RF-37.md -->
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
