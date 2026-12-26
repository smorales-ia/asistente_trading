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
