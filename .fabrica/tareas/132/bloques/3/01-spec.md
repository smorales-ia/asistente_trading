# Spec · bloque 3/10 · guardián de reglas duras (tarea 132)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-24 · C1». -->

- **Bloque:** 3/10 · **RF:** RF-24 · **Base:** no

---

<!-- 01-spec-RF-24.md -->
# Spec · tarea 132 · RF-24 · Edge Function `guardian` con las reglas duras

Estado: LISTA

- **Interfaz:** transversal (Supabase y radar-core, Flujo D de IF-02) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 3/10 (guardián de reglas duras)

## 1. Objetivo
Cada día de mercado, a las 17:10 de Nueva York, la base lanza la Edge Function `guardian`. La función revisa cada posición
abierta con las reglas duras de RN-32 (EMA50, día 15 sin +1R, día 25, BE de la variante), deja una
`evaluaciones_guardian` por posición y día y encola el aviso 🟠 para que Sergio cierre o mueva el stop en su ventana. La
regla la decide `radar-core`, no n8n ni la pantalla. El sistema avisa y nunca opera (Spec §1.5 reglas 4, 8 y 10).

## 2. Contexto (fuentes)
- RF-24 (Spec §4.3): `guardian` por pg_cron a las 17:10 America/New_York, solo en días de mercado del activo, con las reglas
  duras RN-32. Listo cuando: una posición abierta hace 15 días sin +1R genera `evaluaciones_guardian.regla = 't15'` y una
  notificación 🟠; correrlo dos veces el mismo día no duplica (UNIQUE); con el mercado cerrado no corre
  (`activos.horario_mercado`). El mapa no marca ⚠ en RF-24.
- RN-32 (Spec §5.6): cerrar si el cierre diario cruza la EMA50 (E1, E2 y E5), cerrar el día 15 calendario sin haber tocado +1R,
  cerrar siempre el día 25, recalcular el R real y el slippage si el stop se ejecutó con gap, y BE solo según la variante
  aprobada. Se evalúan al cierre y se avisan 🟠; el stop y el objetivo viven en el broker. También RN-09 (variantes y
  BE), RN-10 (días 15 y 25) y RN-11 (EMA50; no en E3).
- Spec §4.2 Flujo D: `guardian` corre sobre las posiciones abiertas → `evaluaciones_guardian` (UNIQUE posición + día) →
  `notificaciones` 🟠 (email y Pushover alta) → Sergio cierra en la ventana.
- Spec §6.3: `evaluaciones_guardian` (`posicion_id`, `dia`, `datos jsonb`, `regla {ema50, t15, t25, gap, be, ninguna}`,
  `accion`, `UNIQUE (posicion_id, dia)`), `posiciones` (estados `abierta, breakeven, reducida, cerrada`), `notificaciones`
  (`tipo cerrar`, `prioridad alta`, `canal {email, pushover}`, `estado pendiente`), `jobs_runs` («cada cron y Edge Function
  escribe al empezar y al terminar»), `eventos_webhook` (`payload`, `recibido_en`).
- Spec §6.4: `lanzar_guardian()` = pg_cron `10 17 * * 1-5 America/New_York` → `pg_net` a `guardian`, secreto desde Vault.
- Spec §6.2: `activos.horario_mercado jsonb`, `combinaciones.variante_gestion` («la única tabla que el radar consulta»).
- RF-30 (Spec §4.3): el JSON del Pine trae `c, ema50, hi, lo` de cada vela cerrada. Esta es la fuente de los precios del
  guardián (S2).
- Spec §2.4 y §2.5: `guardian` usa radar-core, y el guardián vive en `packages/radar-core`. Las funciones importan
  `../../../packages/radar-core/src/mod.ts`.
- RNF-02 (sin `Date.now()` en el motor) · RNF-03 (idempotencia: `UNIQUE` en `evaluaciones_guardian`) · RNF-04 (secretos en
  Vault) · RNF-06 (`jobs_runs`) · RNF-07 (UTC en la base) · RT-03 (`guardian` es I/O) · RT-08 (tests con mocks, sin
  proyecto remoto) · DE-04 (n8n nunca corre `guardian`).
- Código medido (FA-48): `packages/radar-core/src/motor/gestion.ts` ya trae las reglas de cierre del backtest:
  `DIA_SIN_1R = 15`, `DIA_MAX = 25`, el orden día 25 → día 15 → EMA50 → BE, el toque de +1R y `precioBreakEven`. Se
  exportan en `mod.ts:20`. No hay ningún `guardian` en el repo y no existe `supabase/functions/`. Nadie llena
  `activos.horario_mercado`: la columna está en `0002_backtest.sql:32`, pero ni `instruments.yaml` ni
  `packages/backtest/src/subir.ts` la nombran (FA-51).
- Specs hermanas de la tanda: `01-spec-RF-20.md` (crea las tablas; su NO deja `lanzar_guardian()` y su pg_cron a esta RF),
  `01-spec-RF-22.md` (mismo patrón Vault + `pg_net` + `jobs_runs` para `detectar`; nombres de Vault `supabase_url` y
  `service_role_key`; S1 de numeración) y `01-spec-RF-25.md` (`0013`).
- Skills `plataforma-datos` (RPC `security definer` con `search_path = ''`, Vault, pgTAP por RPC) y `stack-app` (radar-core
  puro, tests co-ubicados, `deno check`).
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- En radar-core, una función pura que evalúa una posición abierta sobre sus velas desde el llenado. Devuelve la regla
  (`t25`, `t15`, `ema50`, `be` o `ninguna`), la acción (`cerrar`, `mover_stop_be` o `ninguna`), los días, si tocó +1R y el
  R flotante. Usa el mismo orden y las mismas constantes que `gestion.ts` (`DIA_MAX`, `DIA_SIN_1R`) y no copia los números 15 y 25.
- La regla EMA50 vale solo para E1, E2 y E5 (RN-11 y RN-32). El BE vale solo con la variante `be_1r` o `be_1_5r` y si el stop
  actual aún no llega a la entrada.
- En radar-core, una función pura que dice si el mercado de un activo abre en una fecha según `horario_mercado` (formato: S4).
- La Edge Function `supabase/functions/guardian/`. Por cada posición abierta (`abierta`, `breakeven` o `reducida`) con el
  mercado abierto y la vela de hoy, evalúa y registra la evaluación con su `datos`. Sin vela de hoy o con el mercado
  cerrado, no evalúa y lo cuenta. Escribe `jobs_runs` (`job = 'guardian'`) al empezar y al terminar. Rechaza con 401 a
  quien no traiga la clave del service role. Ante un fallo responde 500 sin texto interno.
- La RPC `registrar_evaluacion_guardian(...)`: inserta la evaluación con `on conflict (posicion_id, dia) do nothing`. Si la
  fila es nueva y la regla no es `ninguna`, encola en la misma transacción dos `notificaciones` 🟠 (`tipo = 'cerrar'`,
  `prioridad = 'alta'`, una por `email` y otra por `pushover`, `estado = 'pendiente'`). Devuelve si la fila fue nueva.
- La RPC de lectura `posiciones_guardian()`. Devuelve cada posición abierta con su activo, estrategia, variante y timeframe
  (desde `senales` → `combinaciones`), su `horario_mercado` y sus velas sacadas de `eventos_webhook` (S2).
- `lanzar_guardian(p_ahora)`: actúa solo si en Nueva York son las 17 h. Lee `supabase_url` y `service_role_key` de Vault,
  encola un `POST` por `pg_net` a `<supabase_url>/functions/v1/guardian` y deja `jobs_runs` (`ok`, `omitido` o `error`).
- Dos jobs de pg_cron de lunes a viernes, a las 21:10 y a las 22:10 UTC, que llaman a `lanzar_guardian()`. Así una de las
  dos cae a las 17:10 de Nueva York con horario de verano o sin él (S5).
- Las tres funciones SQL son `security definer` con `set search_path = ''`, y ni `anon` ni `authenticated` las ejecutan.
- Tests co-ubicados (Vitest) y pgTAP de todo lo anterior.

**NO**
- Crear las tablas `evaluaciones_guardian`, `posiciones`, `notificaciones`, `jobs_runs`, `eventos_webhook` o sus RLS
  (→ #132 · RF-20, bloque 1 · Spec §6.3; `01-spec-RF-20.md` las trae en su SÍ).
- El trigger de `notificaciones` hacia n8n, las plantillas del mensaje 🟠 (texto literal de §8.3) y los reintentos
  (→ #132 · RF-29, bloque 4 · Spec §4.3: «plantillas … 🟠 cerrar … con el formato de §8.3»). Esta RF solo deja el `payload`.
- Recalcular el R real y el `slippage_r` de un stop ejecutado con gap: lo hace `cerrar_posicion()` (→ #132 · RF-26,
  bloque 1 · Spec §4.3, cuyo «Listo cuando» es «un stop con gap registra `slippage_r`»). El guardián no evalúa `gap` (S6, P1).
- Mover el stop, cerrar o reducir una posición: el sistema solo avisa (Spec §1.5 regla 4). `mover_stop()` no entra (Spec
  §6.4, sin RF; ver `01-spec-RF-20.md` §8).
- Las reglas G2–G7 de la Fase 3 (RN-33), el score de peligro y Claude en el guardián.
- El ping a healthchecks.io y Sentry del guardián (→ #132 · RF-37, bloque 4 · Spec §4.3).
- La lectura de `evaluaciones_guardian` en `/radar/posiciones` (→ #132 · RF-33, bloque 8 · Spec §8.3).
- Llenar `activos.horario_mercado` con los días y feriados reales de cada activo, tocar `instruments.yaml` (parámetro
  pre-registrado, riesgo alto) o `supabase/seed.sql` (P2).
- Cargar valores en Vault, tocar `supabase/config.toml`, las migraciones `0001`…`0011` o las de los bloques 1 y 2, o el
  código de `gestion.ts` (se reutiliza, no se cambia).
- n8n, Resend o Pushover: `guardian` no los llama (DE-04). La notificación es una fila en la cola.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/guardian.ts` | crear | `evaluarGuardian()` y `mercadoAbierto()`, puras, reutilizan `gestion.ts` y `tipos.ts` |
| `packages/radar-core/src/motor/guardian.test.ts` | crear | tests de C1–C8 |
| `packages/radar-core/src/mod.ts` | modificar | exportar lo nuevo de `guardian.ts` |
| `supabase/functions/guardian/guardian.ts` | crear | `correrGuardian()` y `manejarPeticion()` con la base inyectada; importa radar-core por ruta relativa |
| `supabase/functions/guardian/guardian.test.ts` | crear | tests de C9–C13 (base simulada) |
| `supabase/functions/guardian/index.ts` | crear | `Deno.serve` + la base real por PostgREST con `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` |
| `supabase/migrations/0016_radar_guardian.sql` | crear | `posiciones_guardian()`, `registrar_evaluacion_guardian()`, `lanzar_guardian()`, dos jobs de pg_cron, `revoke` (número: S1) |
| `supabase/tests/0016_radar_guardian.test.sql` | crear | pgTAP de C14–C19 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Sin pantalla ni botón: no aplican la Regla D ni el mensaje canónico. El camino de error es el 401 o el 500
sin texto interno (C12 y C13), `jobs_runs` en `error` (C11 y C19) y el rechazo de Postgres (C14). Datos inventados.
Posición base «P» de C1–C8: `largo`, E5, `entrada = 100`, `stopInicial = 95` (1R = 5), `stopActual = 95`, variante
`sin_be`, una vela por día hábil con `ts` a las `21:00:00Z`, desde `2026-03-02` (lunes, vela del llenado = `velas[0]`),
`high ≤ 104`, `low ≥ 96`, `close = 101` y `ema50 = 98`, salvo donde se diga.
- **C1** · Dado P con su última vela `2026-03-17T21:00:00Z` (15 días calendario) · Cuando se llama `evaluarGuardian` ·
  Entonces devuelve `regla = 't15'`, `accion = 'cerrar'`, `dias = 15`, `tocado1R = false` y `rFlotante = 0.2`
  · **Verifica:** `packages/radar-core/src/motor/guardian.test.ts` › «C1 · día 15 sin +1R cierra (t15)»
- **C2** · Dado P con `high = 105.5` en la vela `2026-03-05` y la última vela `2026-03-17` · Cuando se llama `evaluarGuardian` ·
  Entonces devuelve `regla = 'ninguna'`, `accion = 'ninguna'` y `tocado1R = true`; con la última vela `2026-03-27` (25 días)
  devuelve `regla = 't25'` y `accion = 'cerrar'`
  · **Verifica:** `packages/radar-core/src/motor/guardian.test.ts` › «C2 · con +1R no hay t15; el día 25 cierra siempre»
- **C3** · Dado P con la última vela `2026-03-09` (7 días) con `close = 97.9` y `ema50 = 98` · Cuando se llama
  `evaluarGuardian` · Entonces devuelve `regla = 'ema50'` y `accion = 'cerrar'`. Con la misma serie y `estrategia = 'E3'`
  devuelve `regla = 'ninguna'`. Con un corto (`entrada = 100`, `stopInicial = 105`, última vela `close = 102.1` y
  `ema50 = 102`) devuelve `regla = 'ema50'`
  · **Verifica:** `packages/radar-core/src/motor/guardian.test.ts` › «C3 · cierre contra EMA50 en E5, no en E3, también en corto»
- **C4** · Dado P con la última vela `2026-03-17` (15 días, sin +1R) y esa vela con `close = 97.9` y `ema50 = 98` · Cuando se
  llama `evaluarGuardian` · Entonces devuelve `regla = 't15'`. Con la última vela `2026-03-27`, sin +1R y bajo la EMA50,
  devuelve `t25`: el orden es día 25 → día 15 → EMA50 → BE, como `gestion.ts`
  · **Verifica:** `packages/radar-core/src/motor/guardian.test.ts` › «C4 · prioridad de las reglas»
- **C5** · Dado P con variante `be_1r`, `high = 105` en la vela `2026-03-04` (la última; 2 días) y `close = 102` · Cuando se llama
  `evaluarGuardian` · Entonces devuelve `regla = 'be'` y `accion = 'mover_stop_be'`. Con `stopActual = 100.5` devuelve
  `ninguna`. Con variante `sin_be` o `trailing_2atr_tras_1r` devuelve `ninguna`. Con `be_1_5r`, `high = 105` da `ninguna` y
  `high = 107.5` da `be`
  · **Verifica:** `packages/radar-core/src/motor/guardian.test.ts` › «C5 · BE solo según la variante y si el stop no está en la entrada»
- **C6** · Dadas tres series con variante `sin_be` que terminan por `tiempo_dia_15`, `tiempo_dia_25` y `ema50` en
  `gestionarPosicion` (con `open` = `close` de la vela anterior, `objetivo = 110`, sin tocar stop ni objetivo) · Cuando se
  llama `evaluarGuardian` sobre cada prefijo `velas[0..k]` · Entonces el primer `k` con `regla ≠ 'ninguna'` es el
  `indiceSalida` de `gestionarPosicion`, y su regla es `t15`, `t25` y `ema50`, respectivamente: la misma regla que se
  backtesteó (Spec §1.5 reglas 2 y 8)
  · **Verifica:** `packages/radar-core/src/motor/guardian.test.ts` › «C6 · igual que gestionarPosicion del backtest»
- **C7** · Dado `horario = {"dias":[1,2,3,4,5],"feriados":["2026-12-25"]}` · Cuando se llama `mercadoAbierto` · Entonces da
  `false` para `2026-12-25` (viernes feriado) y para `2026-12-26` (sábado), y `true` para `2026-12-24`. Con `horario = null`
  da `true` para `2026-12-28` (lunes) y `false` para `2026-12-26`. Con `horario = {"dias":"lunes"}` lanza un error
  · **Verifica:** `packages/radar-core/src/motor/guardian.test.ts` › «C7 · días de mercado del activo»
- **C8** · Dado `guardian.ts` de radar-core ya construido · Cuando se busca en todo el archivo, comentarios incluidos, con
  `grep -nE "Date\.now|new Date\(|Math\.random|\b(15|25)\b" packages/radar-core/src/motor/guardian.ts` · Entonces la salida
  es vacía: no usa reloj ni azar (RNF-02) y los días salen de `DIA_SIN_1R` y `DIA_MAX`. Además `pnpm deno:check` termina
  con código 0 y `mod.ts` exporta `evaluarGuardian` y `mercadoAbierto`
  · **Verifica:** ese `grep`, `pnpm deno:check` y `packages/radar-core/src/motor/guardian.test.ts` › «C8 · exportado desde mod.ts»
- **C9** · Dado una base simulada con una posición `abierta` (id inventado, `xauusd`, `largo`, E5, `sin_be`,
  `entrada_real = 100`, `stop_inicial = 95`, `stop_actual = 95`, `abierta_en = 2026-03-02T20:30:00Z`, `horario_mercado = null`)
  y las velas de P desde `2026-03-02T21:00:05Z` hasta `2026-03-17T21:00:05Z` · Cuando se llama
  `correrGuardian(db, 2026-03-17T21:10:00Z)` · Entonces `registrarEvaluacion` se llama una vez con `dia = '2026-03-17'`,
  `regla = 't15'`, `accion = 'cerrar'` y un `datos` que trae `dias = 15`, `r_flotante = 0.2`, `activo_id = 'xauusd'` y
  `lado = 'largo'`. `iniciarJob` se llama con `'guardian'` antes de leer posiciones y `terminarJob` con `estado = 'ok'` y
  `detalle = {posiciones: 1, evaluadas: 1, nuevas: 1, omitidas_mercado_cerrado: 0, sin_vela: 0, errores: 0}`
  · **Verifica:** `supabase/functions/guardian/guardian.test.ts` › «C9 · día 15 registra t15 y cierra el job en ok»
- **C10** · Dado la posición de C9 con `horario_mercado = {"dias":[1,2,3,4,5],"feriados":["2026-12-25"]}` · Cuando se llama
  `correrGuardian(db, 2026-12-25T22:10:00Z)` · Entonces `registrarEvaluacion` no se llama y `terminarJob` recibe
  `estado = 'omitido'` con `omitidas_mercado_cerrado = 1`. Con la misma posición en `2026-03-17T21:10:00Z` y la última vela
  del `2026-03-16`, no se evalúa y `terminarJob` recibe `estado = 'ok'` con `sin_vela = 1`
  · **Verifica:** `supabase/functions/guardian/guardian.test.ts` › «C10 · mercado cerrado no corre; sin vela de hoy no evalúa»
- **C11** · Dado una base simulada cuya `posicionesGuardian` lanza un error con el texto `"fallo interno de prueba"` · Cuando
  se llama `correrGuardian` · Entonces `terminarJob` recibe `estado = 'error'` y su `detalle` no contiene ese texto
  · **Verifica:** `supabase/functions/guardian/guardian.test.ts` › «C11 · un fallo deja jobs_runs en error sin el texto interno»
- **C12** · Dado `manejarPeticion` con la clave esperada `clave-de-prueba-no-real` · Cuando llega un `POST` sin `Authorization`
  o con `Authorization: Bearer otra-clave` · Entonces responde `401` con cuerpo `{"error":"no_autorizado"}`, no llama a la
  base y el cuerpo no contiene la clave esperada. Con `Bearer clave-de-prueba-no-real` responde `200` con el resumen de C9
  · **Verifica:** `supabase/functions/guardian/guardian.test.ts` › «C12 · solo el service role lanza el guardián»
- **C13** · Dado la base de C11 · Cuando `manejarPeticion` recibe la clave válida · Entonces responde `500` con cuerpo
  exactamente `{"error":"guardian_fallo"}`. Y `pnpm exec deno check supabase/functions/guardian/index.ts` termina con código 0
  · **Verifica:** `supabase/functions/guardian/guardian.test.ts` › «C13 · error sin detalle técnico» y ese comando
  (los tests de la función se corren con `pnpm exec vitest run supabase/functions/guardian/guardian.test.ts`; ver Riesgos)
- **C14** · Dado la base local con las migraciones · Cuando se consulta el catálogo · Entonces existen
  `public.posiciones_guardian()`, `public.registrar_evaluacion_guardian(uuid, date, text, text, jsonb)` y
  `public.lanzar_guardian(timestamptz)`, las tres con `prosecdef = true` y `proconfig` que contiene `search_path=""`.
  `has_function_privilege(<rol>, <función>, 'execute')` da `false` para `anon` y para `authenticated` en las tres, y `true`
  para `service_role` en las dos primeras. `cron.job` tiene `lanzar_guardian_2110_utc` con `schedule = '10 21 * * 1-5'` y
  `lanzar_guardian_2210_utc` con `'10 22 * * 1-5'`, y ambos ejecutan `select public.lanzar_guardian()`
  · **Verifica:** `supabase/tests/0016_radar_guardian.test.sql` › «C14 · funciones, permisos y crons»
- **C15** · Dado una posición `abierta` (como `postgres`) · Cuando `service_role` llama dos veces
  `registrar_evaluacion_guardian(<posicion>, '2026-03-17', 't15', 'cerrar', '{"dias":15}')` · Entonces la primera devuelve
  `true` y la segunda `false`. `evaluaciones_guardian` queda con 1 fila de esa posición y ese día, con `regla = 't15'`. Y
  `notificaciones` queda con exactamente 2 filas nuevas: `tipo = 'cerrar'`, `prioridad = 'alta'`, `estado = 'pendiente'`,
  `canal` = `email` y `pushover`, y `payload` con `posicion_id`, `regla = 't15'`, `accion = 'cerrar'`, `dia = '2026-03-17'` y
  `dias = 15`
  · **Verifica:** `supabase/tests/0016_radar_guardian.test.sql` › «C15 · t15 genera 🟠 una sola vez por día»
- **C16** · Dado la posición de C15 · Cuando `service_role` registra `'2026-03-18'` con `regla = 'ninguna'` y
  `accion = 'ninguna'` · Entonces se guarda 1 evaluación y `notificaciones` no crece
  · **Verifica:** `supabase/tests/0016_radar_guardian.test.sql` › «C16 · ninguna se registra sin aviso»
- **C17** · Dado `activos.xauusd` con `instrumento_vivo = 'XAUUSD'`, una `combinaciones` E5 · xauusd · 1d con
  `variante_gestion = 'be_1r'`, una señal y dos posiciones de esa señal, una `abierta` con `abierta_en = '2026-03-02 23:10+00'`
  y otra `cerrada`, y en `eventos_webhook` con `symbol = 'XAUUSD'`: (a) `recibido_en = '2026-03-02 21:00:05+00'`; (b) y (c)
  con el mismo `bar_time`, dos `alert_name` y `recibido_en` del `2026-03-03 21:00:05+00`; (d) del `2026-03-04` sin `ema50`
  en el `payload`; (e) del `2026-03-05`; todos los demás con `c`, `hi`, `lo` y `ema50` numéricos · Cuando `service_role` llama
  `posiciones_guardian()` · Entonces devuelve 1 fila (la `abierta`) con `estrategia_id = 'E5'`, `variante_gestion = 'be_1r'`,
  `timeframe = '1d'` y `velas` = 2 elementos en orden, del `2026-03-03` y del `2026-03-05`, cada uno con `ts`, `high`,
  `low`, `close` y `ema50`
  · **Verifica:** `supabase/tests/0016_radar_guardian.test.sql` › «C17 · posiciones abiertas con sus velas desde el llenado»
- **C18** · Dado Vault con `supabase_url = 'http://host.docker.internal:54321'` y `service_role_key = 'clave-de-prueba-no-real'`
  · Cuando se llama `lanzar_guardian('2026-06-16 21:10:00+00')` (17:10 EDT) y `lanzar_guardian('2026-01-13 22:10:00+00')`
  (17:10 EST) · Entonces `net.http_request_queue` gana 1 fila por llamada, con `method = 'POST'`,
  `url = 'http://host.docker.internal:54321/functions/v1/guardian'` y
  `headers ->> 'Authorization' = 'Bearer clave-de-prueba-no-real'`. `jobs_runs` gana por cada una 1 fila
  `job = 'lanzar_guardian'`, `estado = 'ok'` con `detalle ->> 'request_id'`. Con `'2026-06-16 22:10:00+00'` (18:10 EDT) y
  `'2026-01-13 21:10:00+00'` (16:10 EST) la cola no crece y `jobs_runs` gana `estado = 'omitido'` con
  `detalle = {"motivo": "fuera_de_hora_ny"}`
  · **Verifica:** `supabase/tests/0016_radar_guardian.test.sql` › «C18 · lanza a las 17:10 de Nueva York en verano e invierno»
- **C19** · Dado Vault sin `service_role_key` · Cuando se llama `lanzar_guardian('2026-06-16 21:10:00+00')` · Entonces la
  cola no crece y `jobs_runs` gana `estado = 'error'` con `detalle = {"motivo": "vault_incompleto"}`. Y
  `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|host\.docker\.internal" supabase/migrations/0016_radar_guardian.sql`
  da `0`, y `node scripts/producto/supabase-validar.mjs` termina con código 0
  · **Verifica:** `supabase/tests/0016_radar_guardian.test.sql` › «C19 · sin la clave en Vault no lanza y deja error», y los dos
  comandos con esa salida

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo sube `supabase/migrations/0016_radar_guardian.sql` (`riesgo.reglas_proyecto` y skill
  `plataforma-datos`). `packages/radar-core/**` y `supabase/functions/guardian/**` irían en bajo o medio. La tanda ya sale
  alta por otros bloques y nunca entra con auto-merge.
- **Escritura irreversible:** cuando Sergio mergee la tanda a `dev`, `supabase-deploy.yml` aplica la migración en
  `iapro-dev` y despliega `guardian` (`functions deploy --yes`). Desde ese día, los dos crons corren de lunes a viernes en
  `iapro-dev`, y cada posición abierta deja filas en `evaluaciones_guardian` y `notificaciones`. Ningún test ni sesión
  escribe en un proyecto remoto (RT-08). pgTAP y Vitest usan la base local o mocks.
- **Seguridad:** la clave viaja solo en la cabecera, igual que en RF-22. Ni `jobs_runs.detalle` ni la respuesta 401/500 la
  traen (C11, C12 y C13). `guardian` compara la clave en tiempo constante. Si la clave de `iapro-dev` es del formato nuevo
  (`sb_secret_…`, no es JWT), `verify_jwt` de la plataforma la rechazaría antes del código. Se resuelve igual que para
  `detectar` (RF-23 y RF-39), no aquí: esta RF no toca `supabase/config.toml`.
- **Riesgo del gate:** `pnpm test` corre `pnpm -r run test` (`scripts/producto/gate-paso.mjs:49`), que no incluye
  `supabase/functions/**`, y `pnpm deno:check` solo revisa `packages/radar-core/src/mod.ts`. Por eso C12 y C13 dan los
  comandos explícitos. Que el gate los cubra es tarea de INT-1 o de la RF que arme el gate de las Edge Functions (P5).
- **pgTAP:** en la nube de la fábrica no hay Docker. C14–C19 quedan NO VERIFICABLE en la sesión y los mide el job `pgtap` de
  `supabase-test.yml` en el PR (`docs/brain/supabase.md`), como en RF-20 y RF-22.
- **S1** · Número `0016`. Lo anterior: `0012` RF-20, `0013` RF-25, `0014` RF-26 y `0015` RF-22 (`01-spec-RF-22.md` S1).
  `supabase-validar.mjs:42` exige numeración correlativa. Si al construir el bloque 3 el siguiente número libre es otro, el
  constructor usa ese correlativo en la migración y en el pgTAP, y lo anota en su informe y en los pendientes del PR (mismo
  precedente que RF-22 S1).
- **S2** · Fuente de precios. Las velas del guardián salen de `eventos_webhook`. Se toman las filas cuyo `symbol` es el
  `instrumento_vivo` del activo y cuyo `recibido_en` cae en o después de `abierta_en`. Se toma una por `bar_time` (la
  primera recibida) y solo si el `payload` trae `c`, `hi`, `lo` y `ema50` numéricos. `ts` = `recibido_en` (≈ cierre de la
  vela), `high` = `hi`, `low` = `lo`, `close` = `c`. Fuentes: RF-30 (el JSON del Pine), Spec §6.3 (`eventos_webhook`) y
  `e5.ts:44` (E5 entra en el `high` de la vela de ruptura, así que `hi`/`lo` son los extremos de la vela). INT-1 debe
  probar que `symbol` e `instrumento_vivo` calzan con lo que escriben RF-21 y RF-23 (los nombres de prueba siguen
  `01-spec-RF-22.md` C2: `symbol = 'XAUUSD'`).
- **S3** · Días. `dias` = día UTC de la última vela menos día UTC de `velas[0]` (la primera vela que cierra después del
  llenado), igual que `gestion.ts:69` y `:98`. Las velas de OANDA cierran a las 21:00 o 22:00 UTC, el mismo día que en
  Nueva York. `dia` de la evaluación = la fecha en Nueva York de la corrida. «La vela de hoy» = la última vela con fecha de
  Nueva York igual a `dia`.
- **S4** · Formato de `horario_mercado`: `{"dias": [1..7], "feriados": ["AAAA-MM-DD"]}` (1 = lunes, ISO). Con `null` se
  toman de lunes a viernes, lo mismo que ya fija el cron (`1-5`, Spec §6.4). Un valor mal formado es un error de esa
  posición (cuenta en `errores` y deja el job en `error`). La Spec da la columna `jsonb` sin formato (§6.2) y nadie la
  llena hoy (FA-51). Ver P2.
- **S5** · pg_cron de Supabase corre en UTC. Por eso `10 17 * * 1-5 America/New_York` (Spec §6.4) se arma con dos jobs
  (21:10 y 22:10 UTC). `lanzar_guardian()` deja pasar solo el que cae a las 17 h de Nueva York y anota el otro como
  `omitido`. El nombre `job = 'lanzar_guardian'` separa el lanzamiento de la corrida (`job = 'guardian'`), que es la que
  mira `RD-watchdog` («`jobs_runs` sin `ok` de … `guardian`», Flujo E), igual que `01-spec-RF-22.md` S4.
- **S6** · Gap. El JSON del Pine no trae `open` (RF-30), y sin API del broker (Spec §7.3) el guardián no sabe si el stop se
  ejecutó ni a qué precio. Por eso no evalúa `gap`. El R real y el `slippage_r` del gap los calcula `cerrar_posicion()` con
  el precio real (RF-26). Ver P1.
- **S7** · BE. `be_1r` usa +1R, `be_1_5r` usa +1,5R, con el mismo toque (`≥`) que `gestion.ts:94-95`. Solo avisa si el stop
  actual aún está del lado de la pérdida respecto de la entrada (largo: `stop_actual < entrada_real`). El precio BE exacto
  (entrada + costos + swap, RN-09) no se calcula aquí, porque `activos` no trae la clase ni la unidad del costo
  (`subir.ts` no los sube). El aviso pide mover el stop a BE (P3).
- **S8** · La notificación 🟠 son dos filas, una por canal (`email` y `pushover`), con `prioridad = 'alta'` en las dos.
  `canal` es una columna de un solo valor (Spec §6.3) y el Flujo D dice «email + Pushover alta».
- **S9** · `guardian.ts` de la función importa radar-core por ruta relativa (`../../../packages/radar-core/src/mod.ts`,
  Spec §2.5). Esa ruta sirve igual en Deno y en Vitest, sin agregar dependencias ni `deno.json`. Si el bloque 2 deja un
  alias `@radar/core` (RT-02), el constructor puede usarlo solo en `index.ts`. `index.ts` habla con PostgREST por `fetch`,
  sin agregar `supabase-js`.
- **S10** · La regla EMA50 va solo para E1, E2 y E5 (RN-11 y RN-32). `gestion.ts:102` la aplica a todo lo que no es E3, o
  sea también a E4. E4 está descartada y no se opera, así que la diferencia no cambia nada en vivo (queda en la captura).

## 7. Preguntas abiertas
- P1 · ¿El guardián debe detectar el «stop ejecutado con gap» de RN-32, aunque el Pine no manda `open` y no hay API del
  broker? Mientras tanto, el gap lo registra `cerrar_posicion()` con el precio real (S6) · **Bloquea:** no · **Se resuelve
  con:** Spec §5.6 RN-32, §4.3 RF-26 y RF-30, §7.3.
- P2 · ¿Qué días y feriados abre el mercado de cada activo (`activos.horario_mercado`)? ¿Los carga Sergio o una RF? Mientras
  tanto, `null` = de lunes a viernes (S4) · **Bloquea:** no · **Se resuelve con:** Spec §6.2 (`horario_mercado jsonb`, sin
  formato ni fuente).
- P3 · El aviso de BE ¿debe traer el precio exacto (entrada + costos + swap, RN-09)? Para calcularlo, `activos` necesita la
  clase y el costo con su unidad (hoy solo están en `instruments.yaml`) · **Bloquea:** no · **Se resuelve con:** Spec §5.1
  RN-09, §6.2.
- P4 · Con la variante `trailing_2atr_tras_1r`, ¿el guardián propone el stop nuevo? RN-32 solo nombra el BE, y en esta spec
  da `ninguna` (C5) · **Bloquea:** no · **Se resuelve con:** Spec §5.6 RN-32, §5.1 RN-09.
- P5 · ¿Qué paso del gate corre los tests y el `deno check` de `supabase/functions/**`? Hoy `gate-paso.mjs` no los toca ·
  **Bloquea:** no · **Se resuelve con:** INT-1 de esta tanda o RF-39 (`deno check` en el PR).
- P6 · En BTC 4h (D-13, solo en papel), ¿qué vela de 4h cuenta como «cierre diario» para la EMA50? Esta spec toma la última
  recibida antes de la corrida · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-19, §15 D-13.

## 8. Fuera de la Spec
- «Mantengo exige motivo y cuenta como desviación (máximo una al mes)» (Flujo D): ninguna RF de §4.3 lo pide. Las columnas
  `posiciones.desviacion` y `motivo_desviacion` existen (§6.3), pero no hay RPC ni pantalla que las escriba. No entra aquí;
  queda como hueco para Sergio.
