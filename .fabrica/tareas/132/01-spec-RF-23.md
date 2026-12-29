# Spec · tarea 132 · RF-23 · Edge Function `detectar` (bloque 2 de la Tanda 2)

Estado: LISTA

- **Interfaz:** IF-02 (transversal: núcleo `radar-core` y Edge Function) · **Tipo:** feat · **Scope:** radar · **Issue:** #132

## 1. Objetivo
Cuando llega el aviso de cierre de vela de TradingView, `detectar` decide con `radar-core` (el mismo código del
backtest) si hay una señal de E5. Si la hay, calcula entrada, stop, objetivo y tamaño, la valida y la guarda en
`senales` como `nueva` o `rechazada`, con su motivo. Si no la hay, deja el latido de la alerta. Es el paso que pone
en vivo lo que aprobó la Puerta 1, sin volver a decidir nada (Spec §1.5 reglas 2, 3 y 7).

## 2. Contexto (fuentes)
- **RF-23** (Spec §4.3): qué hace y «Listo cuando». **Flujo B** (Spec §4.2): ingest → `eventos_webhook` → trigger →
  `detectar` → `senales` → `notificaciones`, sin esperar a Claude.
- **RN-34 a RN-39** (Spec §5.7): las validaciones antes de emitir. Las reglas de fondo: **RN-02** (escalera y topes de
  entradas), **RN-03** (tamaño), **RN-04** (posiciones, clústeres, riesgo abierto), **RN-06**, **RN-07** y **RN-08**
  (entrada, stop y objetivo), **RN-12** y **RN-13** (viernes y veto macro), **RN-14** (BTC solo largos), **RN-23** (Spec §5.1–§5.2).
- **RN-43 ⚠** (el mapa lo marca con dos definiciones): la de Spec §5.2 es la regla de E5 y es la que usa esta RF. La
  de Spec §5.7 es la pausa mensual: es de RF-28 y esta RF no la usa. No chocan en esta RF (ver §8).
- Spec §3.5 (radar-core se importa y no se reescribe; `combinaciones` es la única tabla que dice qué vigilar; 20
  fixtures por estrategia aprobada) · Spec §3.6 (combinaciones `activa` de E5: oro 1d, EUR/USD 1d, BTC 4h).
- Spec §6.3 (columnas de `senales`, `alertas_tv`, `eventos_webhook`, `notificaciones`, `jobs_runs`, `posiciones`,
  `parametros`, `eventos_macro`) · Spec §6.2 (`combinaciones`, `activos`) · Spec §7.5 (fixtures) · RF-30 (campos del
  JSON del Pine: `v, s, sym, t, c, ema20, ema50, ema200, rsi14, atr14, hi, lo, k`).
- **RNF-01** (equivalencia con el backtest, tolerancia 1e-6) · **RNF-02** (determinismo) · **RNF-03** (idempotencia:
  `evento_id` único en `senales`) · **RNF-04** (escribe solo el service role; secretos fuera del código) · **RNF-05**
  (Claude fuera del camino de la notificación) · **RNF-06** (`jobs_runs` en toda función) · **RNF-07** (UTC en la base).
- **RT-01** (`radar-core` sin `node:*`, `npm:*` ni `jsr:*`) · **RT-02** (las Edge Functions importan `radar-core` por la
  ruta relativa de `deno.json`) · **RT-03** · **RT-08** (tests con mocks) · **RT-12** (los fixtures no se generan en la nube).
- ADR-002 (una sola implementación en TypeScript) · ADR-004 (dev y prd, sin qa).
- Spec §15 **D-02** (EUR/USD con `activo_v1 = false`) y **D-13** (BTC 4h solo en papel).
- Bloques de la tanda #132: el bloque 2, «ingesta y detección», junta RF-21, RF-22, RF-23 y RF-38. Spec §4.5 trae el
  mismo reparto.

## 3. Alcance
**SÍ**
- Una función pura en `radar-core` (`detectarSenal`) que recibe el aviso del Pine ya leído y el estado del radar
  (combinación, instrumento, parámetros, posiciones, señales pendientes, cierres, eventos macro) y devuelve una de
  estas respuestas: «ninguna», «sin señal de radar-core» o una señal con estado `nueva` o `rechazada`.
- Niveles de E5 con el código de E5 que ya existe. Se saca de `senalEn` de `e5.ts` una función `nivelesE5` que
  calcula entrada, stop y objetivo, o `null` si R no es positivo o el stop pasa el tope de RN-07. `senalEn` la usa, de
  modo que el backtest y el radar corren el mismo código y los tests de E5 que ya existen siguen en verde.
- Validaciones en un orden fijo, el mismo de la simulación del backtest (`simular`, `decidir`; S3):
  1. `mismo_activo` (RN-04): `posicion_abierta`.
  2. `viernes` (RN-37 · RN-12): `viernes`.
  3. `veto_macro` (RN-34): `veto_macro`.
  4. `direccion` (RN-14): `sin_corto`.
  5. `escalera` (RN-39 · RN-02): el motivo de la escalera de radar-core.
  6. `tamano` (RN-38 · RN-03): `no_ejecutable`.
  7. `portafolio` (RN-35 · RN-36 · RN-37): `cluster_lleno` o el motivo de `evaluarPortafolio`.
  La primera que falla deja la señal `rechazada` con su motivo. Las que siguen quedan `no_evaluada`.
- Tamaño con `calcularTamano`, escalera con `crearEscalera` (política `detener`) y portafolio con `evaluarPortafolio`
  de radar-core. Ninguna fórmula nueva.
- `vence_en` = cierre de la vela siguiente (S5).
- Edge Function `supabase/functions/detectar/`. Recibe la llamada del trigger, lee el evento y el estado de la base, llama
  a `detectarSenal` y escribe:
  - el latido en `alertas_tv` (señal «ninguna»);
  - la fila en `senales` (`nueva` o `rechazada`);
  - dos filas `pendiente` en `notificaciones` (solo para `nueva`);
  - `eventos_webhook.procesado_en`;
  - `jobs_runs` al empezar y al terminar.
- Combinación que no está `activa` para la estrategia, el activo y el timeframe del aviso: no crea la señal y deja en
  `jobs_runs` el motivo `combinacion_inactiva`.
- Idempotencia: un evento que ya tiene su señal no crea otra ni vuelve a encolar avisos (RNF-03).
- Camino de error: aviso mal formado o falla de la base → `jobs_runs` con `estado = error`, respuesta HTTP 500 y
  ninguna señal a medias. El detalle nunca trae el payload ni el secreto `k`.
- `input_snapshot` sin el campo `k`.
- Equivalencia con los 20 fixtures de E5 (Listo cuando de RF-23): un test que recorre los archivos reales cuando
  existen y un caso hecho a mano que corre siempre.

**NO**
- Crear o cambiar tablas, columnas, `UNIQUE`, RLS, Realtime o RPC. Es RF-20, bloque 1 de esta misma tanda #132 (Spec
  §4.3 RF-20 · §6.3). Esta RF lee y escribe las columnas de §6.3 con los nombres que fije ese bloque. Ningún archivo de
  `supabase/migrations/**` ni de `supabase/tests/**` entra en este diff.
- La Edge Function `ingest`, el trigger que llama a `detectar` y el simulador `scripts/tv-sim.ts`. Son RF-21, RF-22 y
  RF-38 de este mismo bloque 2 (Spec §4.3).
- Enviar el email o el push (RF-29, bloque 4), redactar la explicación con Claude (RF-27, bloque 7), pasar una señal a
  `notificada`, `ejecutada`, `ignorada` o `vencida` (RF-25, bloque 1), el guardián (RF-24) y el Pine (RF-30, bloque 6).
- Sentry y healthchecks.io (RF-37, bloque 4). Aquí solo `jobs_runs`.
- `supabase-deploy.yml` y cualquier archivo de `.github/` (RF-39, bloque 9; el candado no deja escribirlos).
- Generar los fixtures de E5 (`packages/radar-core/fixtures/e5/` y `fixtures/series/`). Salen de `pnpm backtest
  fixtures` (RF-14) en Actions o en el PC, nunca en la nube de la fábrica (RT-12). Ningún archivo de datos de fixtures
  entra en este diff.
- Cambiar las reglas o los parámetros de E5, los indicadores, el motor o la escalera, y tocar
  `packages/backtest/config/**` (pre-registro firmado).
- Leer `activo_v1` de EUR/USD o aplicar D-13 (BTC 4h solo en papel) dentro de `detectar` (ver P4).
- Sesgo macro RN-42 (`sesgo_entrada`), pausa mensual RN-43 de §5.7 y protocolo humano RN-41.
- Dependencias nuevas (ni `@supabase/supabase-js`: la función habla con PostgREST por `fetch`) y cambios en
  `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` o `supabase/config.toml`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/radar/detectar.ts` | crear | `detectarSenal`: lectura de los campos del aviso, niveles con `nivelesE5`, `vence_en`, escalera reconstruida, tamaño, portafolio, validaciones en orden fijo y resultado |
| `packages/radar-core/src/radar/detectar.test.ts` | crear | C1–C11 |
| `packages/radar-core/src/estrategias/e5.ts` | modificar | sacar `nivelesE5` de `senalEn` (mismo resultado) |
| `packages/radar-core/src/estrategias/e5.test.ts` | modificar | C12 |
| `packages/radar-core/src/mod.ts` | modificar | exportar `detectarSenal`, `nivelesE5` y sus tipos |
| `packages/backtest/src/equivalencia/detectar.test.ts` | crear | C13 (los 20 fixtures reales de E5) |
| `supabase/functions/detectar/procesar.ts` | crear | `procesarEvento(eventoId, db)`: lecturas, llamada a `detectarSenal` y escrituras, con el cliente de la base inyectado |
| `supabase/functions/detectar/procesar.test.ts` | crear | C14–C21 |
| `supabase/functions/detectar/index.ts` | crear | `Deno.serve`: lee `evento_id` del cuerpo, arma el cliente PostgREST con `fetch` y la clave del entorno, y llama a `procesarEvento` |
| `supabase/functions/detectar/deno.json` | crear | mapa `"@radar/core": "../../../packages/radar-core/src/mod.ts"` (RT-02) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto ·
CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Datos de prueba de C1–C11** (inventados y verificados a mano). En el texto los decimales van con coma; en el código,
con punto. Las fechas van en UTC.
- **Instrumento «oro de prueba»:** `id` `xauusd`, clase `oro`, `permiteCorto` true, `valorPorPaso` 0,1,
  `margenPct` 5, `stopTopePct` 2,5, clústeres largo `['anti_usd']` y corto `[]`, USD largo `contra` y corto `favor`.
- **Parámetros:** `entrada.offset_atr` 0,1, `stop.atr_mult` 1,5, `objetivo.r` 2 y `e5.ventana_velas` `{1d: 252, 4h: 1512}`.
- **Estado del radar:**
  - capital base 5.000 USD, sin cierres ni llenados, sin posiciones abiertas ni señales pendientes;
  - sin eventos macro y veto macro de la combinación `false`;
  - `horasPreviasVeto` 24 y `riesgoMaxFinDeSemanaPct` 2;
  - timeframe `1d`.
- **«Aviso base»:** `s` `largo`, `t` `2026-03-03T22:00:00Z` (martes), `c` 1.995, `hi` 2.000, `lo` 1.990 y `atr14` 20.

**Del cambio** (solo lo propio de esta tarea):

- **C1** · Dado el aviso base y el estado de partida · Cuando se llama a `detectarSenal` · Entonces devuelve:
  - una señal `nueva`, `lado` `largo`;
  - `entrada` 2.002, `stop` 1.972, `objetivo` 2.062;
  - `pasos` 16, `riesgo_real_pct` 0,96 y `margen_pct` 3,2032 (tolerancia 1e-9);
  - `vence_en` `2026-03-04T22:00:00Z`;
  - `motivo_rechazo` `null`;
  - `validaciones`: 7 elementos en el orden `mismo_activo`, `viernes`, `veto_macro`, `direccion`, `escalera`, `tamano`,
    `portafolio`, todos con `resultado` `ok`, salvo `veto_macro`, que queda `no_aplica`.
  · **Verifica:** `packages/radar-core/src/radar/detectar.test.ts` › «C1 · señal nueva con los niveles de E5 y el tamaño de RN-03»

- **C2** · Dado el estado de partida y el aviso base con `s` `ninguna` · Cuando se llama a `detectarSenal` · Entonces
  devuelve `{ tipo: 'ninguna' }`, sin niveles ni validaciones.
  · **Verifica:** `detectar.test.ts` › «C2 · señal ninguna»

- **C3** · Dado el estado de partida más una posición abierta con estos datos:
  - instrumento `eurusd`, clase `forex`, clústeres largo `['anti_usd']`, `valorPorPaso` 1.000, `margenPct` 3,33;
  - lado `largo`, entrada 1,1000, stop actual 1,0950, `pasos` 1, llenada el `2026-03-02T22:30:00Z`.

  · Cuando se llama a `detectarSenal` con el aviso base (oro largo) · Entonces la señal queda `rechazada`, con
  `motivo_rechazo` `cluster_lleno`. La validación `portafolio` trae `resultado` `falla` y en su detalle el motivo de
  radar-core `cluster_anti_usd`. Las seis validaciones anteriores quedan `ok` (`veto_macro` queda `no_aplica`).
  · **Verifica:** `detectar.test.ts` › «C3 · clúster lleno → rechazada con cluster_lleno»

- **C4** · Dado el estado de partida con veto macro de la combinación `true` y un evento `{ fechaUtc: '2026-03-04',
  impacto: 'alto' }` · Cuando se llama con el aviso base · Entonces queda `rechazada` con `motivo_rechazo`
  `veto_macro`. Las validaciones `direccion`, `escalera`, `tamano` y `portafolio` quedan `no_evaluada`.
  · **Verifica:** `detectar.test.ts` › «C4 · veto macro RN-34»

- **C5** · Dado el estado de partida · Cuando se llama con el aviso base y `t` `2026-03-05T22:00:00Z` (jueves) ·
  Entonces `vence_en` es `2026-03-06T22:00:00Z` y la señal queda `rechazada` con `motivo_rechazo` `viernes` (RN-37: la
  señal del jueves no se coloca en oro).
  · **Verifica:** `detectar.test.ts` › «C5 · jueves en oro → viernes»

- **C6** · Dado el estado de partida · Cuando se llama con el aviso base y `t` `2026-03-06T22:00:00Z` (viernes) ·
  Entonces `vence_en` es `2026-03-09T22:00:00Z` (lunes) y la señal queda `nueva`.
  · **Verifica:** `detectar.test.ts` › «C6 · viernes → vence al cierre del lunes»

- **C7** · Dado el estado de partida con un instrumento `btcusdt`: clase `cripto`, `permiteCorto` false, `stopTopePct`
  `null`, `valorPorPaso` 0,00001 · Cuando se llama con `s` `corto`, `hi` 60.000, `lo` 59.000, `c` 59.500, `atr14` 1.000,
  `t` `2026-03-03T20:00:00Z` y timeframe `4h` · Entonces:
  - la señal queda `rechazada` con `motivo_rechazo` `sin_corto`;
  - `vence_en` es `2026-03-04T00:00:00Z`.
  · **Verifica:** `detectar.test.ts` › «C7 · BTC corto → sin_corto; 4h vence a las 4 horas»

- **C8** · Dado el estado de partida con un instrumento igual al oro de prueba pero con `valorPorPaso` 1 · Cuando se
  llama con el aviso base · Entonces:
  - `pasos` es 1 y `riesgo_real_pct` es 0,6 (bajo 0,7);
  - la señal queda `rechazada` con `motivo_rechazo` `no_ejecutable`;
  - la validación `tamano` trae en su detalle `riesgo_fuera_de_rango`.
  · **Verifica:** `detectar.test.ts` › «C8 · tamaño no ejecutable RN-38»

- **C9** · Dado el estado de partida con dos llenados el `2026-03-03` (a las 01:00 y a las 02:00 UTC) y sin posiciones
  abiertas · Cuando se llama con el aviso base · Entonces la señal queda `rechazada` con `motivo_rechazo`
  `tope_diario` (RN-02 · RN-39: máximo 2 entradas por día).
  · **Verifica:** `detectar.test.ts` › «C9 · tope de 2 entradas por día»

- **C10** · Dado el estado de partida · Cuando se llama con el aviso base y `atr14` 60 · Entonces devuelve
  `{ tipo: 'sin_senal_core' }`, sin fila que guardar. Con esos datos, nivel 2.006, stop 1.916 y R = 90, que es 4,49 %
  del nivel, sobre el tope de 2,5 % (RN-07: si supera el tope, no se opera). Con el aviso base sin cambios (R = 30,
  1,4985 %), la misma llamada devuelve la señal de C1.
  · **Verifica:** `detectar.test.ts` › «C10 · stop sobre el tope → sin señal»

- **C11** · Dado el aviso base · Cuando se llama a `detectarSenal` dos veces con la misma entrada · Entonces los dos
  resultados son iguales con `toStrictEqual`. Además, `packages/radar-core/src/radar/detectar.ts` no contiene
  `Date.now`, `new Date()` sin argumento, `Math.random`, `import … from 'node:`, `npm:` ni `jsr:` (RNF-02 · RT-01).
  · **Verifica:** `detectar.test.ts` › «C11 · determinista», y `grep -nE "Date\.now|new Date\(\)|Math\.random|from 'node:|npm:|jsr:" packages/radar-core/src/radar/detectar.ts`
  sin salida.

- **C12** · Dado `nivelesE5` exportado desde `mod.ts`, los parámetros de prueba de `e5.test.ts` (ventana de 3 velas)
  y el fixture `packages/radar-core/fixtures/indicadores/xauusd.json` · Cuando se compara, en cada señal que `e5()` saca
  de ese fixture (al menos una), el resultado de `nivelesE5` con el `nivel`, el `stop` y el `objetivo` de esa señal.
  `nivelesE5` recibe `hi` y `lo` armados como en S1 · Entonces los tres valores son iguales (`toBe`). Además,
  `pnpm --filter radar-core test` pasa completo, con los tests de E5 que ya existían sin cambios en sus expectativas.
  · **Verifica:** `packages/radar-core/src/estrategias/e5.test.ts` › «C12 · nivelesE5 da lo mismo que la señal de E5»
  · `pnpm --filter radar-core test` termina con código 0.

- **C13** · Dado cada par de fixtures `packages/radar-core/fixtures/e5/e5_<activo>_<tf>_trades.json` y su serie
  `packages/radar-core/fixtures/series/<activo>_<tf>_indicadores.json` · Cuando el test arma, por cada operación, el
  aviso que mandaría el Pine (S1) y llama a `detectarSenal` · Entonces:
  - `entrada`, `stop` y `objetivo` coinciden con `entry_level`, `stop_level` y `tp_level` con error relativo ≤ 1e-6;
  - el capital se deriva de la operación: `steps` × |`entry_level` − `stop_level`| × `valor_por_paso` × 100 ÷ `risk_pct`,
    con `valor_por_paso` de `instruments.yaml` leído con `leerConfiguracion`;
  - con ese capital existe un escalón de `ESCALONES_PCT` (1; 0,75; 0,5) con el que `pasos` = `steps`;
  - `riesgo_real_pct` difiere de `risk_pct` en ≤ 1e-6 relativo (P1).

  Cuando `fixtures/e5/` no tiene archivos, el caso queda **omitido** (`it.skip`), con el nombre «C13 · sin fixtures de
  E5 en el repo (RT-12: se generan en Actions o en el PC)». Se cierra cuando llegan los fixtures, fuera de la nube.
  · **Verifica:** `packages/backtest/src/equivalencia/detectar.test.ts` › «C13 · los 20 fixtures de E5: misma entrada, stop, objetivo y tamaño»
  · en la nube, `pnpm --filter backtest exec vitest run src/equivalencia/detectar.test.ts` informa el caso como skipped.

**Edge Function** (C14–C21). El cliente de la base es un mock de `db` en `procesar.test.ts`. El evento es
`11111111-1111-1111-1111-111111111111`; su payload es el aviso base más `sym` `XAUUSD`, `v` 1 y `k`
`clave-de-prueba`; `alert_name` es `e5_xauusd_1d`. La combinación es E5 · `xauusd` · `1d`, `activa`, con
`params_hash` `hash-prueba`. La versión vigente de `parametros` es la 3.

- **C14** · Dado el evento con el aviso base, la combinación activa y la base sin posiciones · Cuando se llama a
  `procesarEvento` · Entonces:
  - se hace un solo insert en `senales`, con:
    - `evento_id` = el del evento, `combinacion_id` = el de la combinación;
    - `activo_id` `xauusd`, `estrategia_id` `E5`, `lado` `largo`, `estado` `nueva`;
    - `entrada` 2.002, `stop` 1.972, `objetivo` 2.062, `pasos` 16;
    - `parametros_version` 3, `params_hash` `hash-prueba`, `vence_en` `2026-03-04T22:00:00Z`;
    - `validaciones` con 7 elementos y un `input_snapshot`;
  - se hacen dos inserts en `notificaciones`, uno con `canal` `email` y otro con `canal` `pushover`, los dos con
    `tipo` `senal`, `prioridad` `normal`, `estado` `pendiente` y `payload.senal_id` = el id de la señal;
  - se actualiza `eventos_webhook` con `procesado_en` no nulo para ese evento.
  · **Verifica:** `supabase/functions/detectar/procesar.test.ts` › «C14 · señal nueva: senales, dos notificaciones y procesado_en»

- **C15** · Dado el mismo caso de C14 · Cuando se lee el `input_snapshot` del insert a `senales` · Entonces no tiene la
  clave `k` en ningún nivel. `JSON.stringify` de todos los argumentos pasados al mock no contiene `clave-de-prueba`.
  · **Verifica:** `procesar.test.ts` › «C15 · el secreto k no se guarda ni se registra»

- **C16** · Dado el evento con `s` `ninguna` · Cuando se llama a `procesarEvento` · Entonces:
  - se hace un upsert en `alertas_tv` con `activo_id` `xauusd`, `alert_name` `e5_xauusd_1d`, `ultimo_latido`
    `2026-03-03T22:00:00Z` y `estado` `sana`;
  - no hay ningún insert en `senales` ni en `notificaciones`;
  - `jobs_runs` termina con `estado` `ok`.
  · **Verifica:** `procesar.test.ts` › «C16 · ninguna → latido en alertas_tv»

- **C17** · Dado el evento de C14 y la combinación E5 · `xauusd` · `1d` con `decision` `descartada` (y aparte el caso
  sin fila de combinación) · Cuando se llama a `procesarEvento` · Entonces, en los dos casos:
  - no hay insert en `senales` ni en `notificaciones`;
  - la fila de `jobs_runs` del job `detectar` termina con `estado` `omitido` y `detalle.motivo` `combinacion_inactiva`.
  · **Verifica:** `procesar.test.ts` › «C17 · combinación descartada → no se crea, combinacion_inactiva en jobs_runs»

- **C18** · Dado el evento de C14 y una posición abierta de `eurusd` largo (datos de C3) que el mock devuelve · Cuando
  se llama a `procesarEvento` · Entonces:
  - hay un insert en `senales` con `estado` `rechazada` y `motivo_rechazo` `cluster_lleno`;
  - no hay ningún insert en `notificaciones` (S7).
  · **Verifica:** `procesar.test.ts` › «C18 · rechazada por clúster: se guarda y no se avisa»

- **C19** · Dado que el mock ya tiene una fila de `senales` con `evento_id` = el evento de C14 · Cuando se llama a
  `procesarEvento` · Entonces:
  - no hay insert nuevo en `senales` ni en `notificaciones`;
  - `jobs_runs` termina con `estado` `omitido` y `detalle.motivo` `ya_procesado` (RNF-03).
  · **Verifica:** `procesar.test.ts` › «C19 · evento repetido no duplica»

- **C20** · Dado que la lectura de `posiciones` en el mock falla (rechaza con `Error('fallo de red')`) · Cuando se llama
  a `procesarEvento` · Entonces:
  - devuelve `{ status: 500 }`;
  - no hay insert en `senales` ni en `notificaciones`;
  - `jobs_runs` termina con `estado` `error` y un `detalle` que no contiene `clave-de-prueba` ni el payload.

  Con un payload sin `t`, el resultado es el mismo y `detalle.motivo` vale `payload_invalido`.
  · **Verifica:** `procesar.test.ts` › «C20 · falla de la base o payload inválido → error en jobs_runs y 500»

- **C21** · Dado cualquier llamada de C14 a C20 · Cuando se mira el orden de las llamadas al mock · Entonces:
  - la primera escritura es un insert en `jobs_runs` con `job` `detectar` e `inicio` no nulo;
  - la última es su cierre, con `fin` no nulo y el `estado` del caso;
  - `procesar.ts` no llama a `UPDATE` sobre `senales` ni sobre `posiciones`.
  · **Verifica:** `procesar.test.ts` › «C21 · jobs_runs al empezar y al terminar» ·
  `pnpm exec vitest run supabase/functions/detectar/procesar.test.ts` termina con código 0 ·
  `pnpm exec deno check supabase/functions/detectar/index.ts` termina con código 0 ·
  `git diff origin/dev...HEAD -- 'supabase/functions/detectar/*.ts' ':(exclude).fabrica'` no muestra una URL de
  proyecto ni un ref fijos (ni `supabase.co` ni `vhqszrayahmkgaeofhvr`).

## 6. Riesgos y supuestos
- **Riesgo de datos:** `detectar` escribe con el service role en `senales`, `notificaciones`, `alertas_tv`, `jobs_runs`
  y `eventos_webhook` de `iapro-dev` cuando se despliegue (RF-39). Una señal insertada no se borra (las rechazadas
  también quedan, §1.5 regla 7). En este PR no se escribe en ninguna base: todo es mock (RT-08). Ninguna llamada al
  orquestador: la fila en `notificaciones` la toma RF-29.
- **Riesgo de seguridad:** el payload trae el secreto `k` (RF-21 ya lo validó). Si llegara a `input_snapshot`, a
  `jobs_runs` o a un log, quedaría a la vista del dashboard. C15 y C20 lo cierran. La clave secreta sale de `Deno.env`
  y nunca va fija en el código. Los nombres están en `docs/brain/ambientes.md`.
- **Nivel esperado:** **medio** por esta RF. Lo dan `packages/radar-core/src/estrategias/**` y `supabase/functions/**`
  en `riesgo.reglas_proyecto`. La tanda entera sale **alto** por `supabase/migrations/**` (bloque 1) y `pine/**` (bloque
  6). Esta RF lo subiría a alto si tocara `supabase/functions/ingest/**`, `supabase/migrations/**`, `package.json` o
  `packages/backtest/config/**`.
- **Gate:** `pnpm test` corre `vitest` por paquete de `pnpm-workspace.yaml`, así que no corre
  `supabase/functions/detectar/procesar.test.ts`, y `pnpm deno:check` solo revisa `radar-core`. C21 da los dos comandos
  exactos. Que el gate los corra es de RF-39 (P5).
- **S1 · Campos del aviso** (RF-30 los nombra, no dice qué significa cada uno):
  - `s` ∈ {`largo`, `corto`, `ninguna`} es la señal y `t` es el cierre de la vela en ISO-8601 UTC;
  - `hi` y `lo` son los extremos del tramo, como `tramo_high` y `tramo_low` de Spec §7.5. En E5, el tramo va del nivel
    roto al extremo de la vela de ruptura: en un largo, `hi` = máximo de la vela y `lo` = máximo de las 252 velas
    anteriores (1.512 en 4h); en un corto, `lo` = mínimo de la vela y `hi` = mínimo de las 252 anteriores.

  Así RN-06 («máximo del tramo + 0,1 ATR») y RN-07 («mínimo del tramo o 1,5 ATR, el más amplio») dan exactamente la
  entrada y el stop de E5 (RN-43, Spec §5.2) con los campos de RF-30, sin agregar uno. La spec de RF-30 (bloque 6)
  tiene que mandar lo mismo. INT-1 lo prueba de punta a punta.
- **S2 · Estrategia y timeframe** salen de `eventos_webhook.alert_name` con la forma `<estrategia>_<activo>_<tf>` (p. ej.
  `e5_xauusd_1d`). El activo sale de `activos.instrumento_vivo` = `sym`. Contrato con RF-21 y RF-30. Fuente: Spec §7.2
  (una alerta por activo aprobado).
- **S3 · Orden fijo** = el de `simular` (`decidir`) del backtest, porque lo que se opera es lo que se backtesteó (§1.5
  regla 2, RNF-01) y `evaluarPortafolio` junta RN-35, RN-36 y el 2 % de RN-37 en una sola comprobación que no se
  reescribe. RF-23 dice «RN-34..RN-39 en orden fijo», sin decir cuál (P2).
- **S4 · Escalera, capital y topes:** se reconstruyen con `crearEscalera(capitalBase, 'detener')`.
  - Cada posición aporta su `abierta_en` como llenado y, si está cerrada, su `cerrada_en`, `resultado_usd` y `r_real`
    como cierre, en orden de tiempo.
  - El capital base es `parametros` vigente → `contenido.capital.base_usd` (forma de `params.yaml`). Es el «capital
    cerrado» que usa el backtest. RN-39 nombra `parametros_semana` como fuente (P3).
  - `horasPreviasVeto` y `riesgoMaxFinDeSemanaPct` salen del mismo `contenido` (`veto_macro.horas_previas` y
    `fin_de_semana.riesgo_max_pct`). Los parámetros de E5 salen de `combinaciones.params` y el veto macro, de
    `combinaciones.veto_macro`.
- **S5 · `vence_en`:**
  - 1d: `t` + 24 h, salvo que la vela sea de viernes y el activo no sea `cripto`, en cuyo caso es `t` + 72 h (lunes,
    RN-37);
  - 4h: `t` + 4 h.

  No se ajustan feriados ni el cambio de horario de verano. RF-25 vence las señales «en velas de mercado abierto» (P6).
- **S6 · Portafolio:**
  - riesgo de cada posición abierta (`abierta`, `breakeven`, `reducida`) = máx(0, signo × (`entrada_real` −
    `stop_actual`)) × `pasos` × `valor_por_paso`, en % del capital (RN-04: BE aporta 0);
  - las señales `nueva` o `notificada` aún no vencidas cuentan como órdenes colocadas, con su riesgo planificado. Así lo
    hace el backtest (portafolio.ts, S10);
  - `margen_pct` de la señal = margen en USD ÷ capital × 100.
- **S7 · Avisos:** solo una señal `nueva` encola `notificaciones` (email y Pushover, prioridad normal, Flujo B). Una
  `rechazada` queda en `senales` y en el journal, sin aviso. El 🟢 de Flujo B es una señal que se puede colocar (P7).
- **S8 · Mapeo de `activos` a `Instrumento`:** `procesar.ts` arma el `Instrumento` y el `InstrumentoEstrategia` de
  radar-core con las columnas de `activos` que deje RF-20. Las que hoy no existen (clase, clústeres por dirección,
  dirección USD, tope de stop, costo) las agrega RF-20 o salen de `parametros`. INT-1 comprueba que calcen (P8).
- **S9 · Latido:** solo una señal «ninguna» actualiza `alertas_tv`, como dicen RF-23 y §6.3 (P9).
- **S10 · Veto macro:** cuentan los eventos de `eventos_macro` con `impacto` = `alto`, de cualquier país, como el veto
  del backtest con FOMC, CPI y NFP (RN-13). Su fecha se pasa como `AAAA-MM-DD` (P10).

## 7. Preguntas abiertas
- P1 · Los fixtures de RF-14 (Spec §7.5) no traen el capital ni el escalón con que se dimensionó cada operación. C13
  deriva el capital y acepta cualquiera de los tres escalones. ¿Se agrega una columna `capital_usd` a §7.5 para
  comparar el tamaño sin ambigüedad? · **Bloquea:** no · **Se resuelve con:** Spec §7.5 · RNF-01
- P2 · ¿El «orden fijo» de RN-34..RN-39 es el del backtest (S3) o el de la numeración? Si es el de la numeración, el
  motivo guardado cambia cuando fallan dos reglas a la vez, pero no cambia qué señal queda rechazada · **Bloquea:** no ·
  **Se resuelve con:** Spec §4.3 RF-23 · §1.5 regla 2
- P3 · RN-39 nombra `parametros_semana` como fuente del escalón. La spec usa la escalera de radar-core reconstruida con
  las posiciones (S4), que el lunes da el mismo escalón y además aplica a mitad de semana las rachas y los topes, como el
  backtest. ¿Vale así, o el escalón queda fijo toda la semana? · **Bloquea:** no · **Se resuelve con:** Spec §5.7
  RN-39 · §4.2 Flujo A
- P4 · EUR/USD está `activa` con `activo_v1 = false` (D-02) y BTC 4h es solo papel (D-13). La spec no le pide a
  `detectar` nada distinto para esas dos: crea la señal como para el oro y Sergio decide «Ignoré». ¿Así, o una señal de
  EUR/USD debe quedar `rechazada` mientras D-02 siga abierta? · **Bloquea:** no · **Se resuelve con:** Spec §3.6 · §15 D-02 y D-13
- P5 · El gate no corre los tests de `supabase/functions/**` ni hace `deno check` de las funciones. ¿Lo agrega RF-39
  (`supabase db lint`, `deno check`) a `gate.completo`? · **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-39
- P6 · `vence_en` no contempla feriados ni el cambio de hora de Nueva York (S5). ¿Se toma `activos.horario_mercado` y
  `session_close_utc` cuando RF-20 los deje? · **Bloquea:** no · **Se resuelve con:** Spec §6.2 `activos` · RN-19
- P7 · ¿Una señal `rechazada` avisa a Sergio (email o push) o solo queda en el journal (S7)? · **Bloquea:** no ·
  **Se resuelve con:** Spec §4.2 Flujo B · §8.3
- P8 · ¿Qué columnas de `activos` trae RF-20 para clase, clústeres por dirección, dirección USD, tope de stop y costo
  (S8)? · **Bloquea:** no · **Se resuelve con:** spec de RF-20 de esta tanda · Spec §6.2
- P9 · Si solo «ninguna» deja latido, un activo que dio señal hoy saldría «sin latido» en Sistema (RF-35, rojo). ¿Una
  señal también cuenta como latido? · **Bloquea:** no · **Se resuelve con:** Spec §6.3 `alertas_tv` · RF-35
- P10 · RN-34 dice «para el activo»; `eventos_macro.pais` no se cruza hoy con ningún activo. ¿Todo evento de alto
  impacto veta todos los activos, como en el backtest (S10)? · **Bloquea:** no · **Se resuelve con:** Spec §5.7 RN-34 · RN-13

## 8. Fuera de la Spec
- Cómo llegan a `detectar` el máximo y el mínimo de las 252 velas de E5: RF-30 no define qué son `hi` y `lo`. La spec
  usa el supuesto S1, que encaja con RN-06 y RN-07 sin agregar campos.
- La pausa mensual de RN-43 (§5.7) no entra en `detectar`. El ⚠ de RN-43 es un mismo ID con dos reglas distintas (E5 en
  §5.2 y la pausa en §5.7); en esta RF no chocan. Cuando se toque la Spec, conviene renumerar una de las dos.
