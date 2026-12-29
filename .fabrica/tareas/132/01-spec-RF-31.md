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
