# Spec · bloque 3/7 · guardián, notificaciones y n8n (tarea 152)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-24 · C1». -->

- **Bloque:** 3/7 · **RF:** RF-24, RF-29, RF-31, RF-37 · **Base:** no

---

<!-- 01-spec-RF-24.md -->
# Spec · tarea 152 · RF-24 · Guardián: BE exacto, financiación estimada, aviso según la variante y BTC 4h

Estado: LISTA

- **Interfaz:** transversal (radar-core, Edge Function `guardian` y Supabase; Flujo D de IF-02) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 3/7 (guardián, notificaciones y n8n)

## 1. Objetivo
El guardián de la Tanda 2 ya corre en `dev`, pero se construyó antes de las respuestas de Spec §4.6. Esta spec agrega
solo lo que esas respuestas cambian: el aviso de BE trae el precio exacto de BE calculado con radar-core. La evaluación
guarda la financiación estimada. Con la variante trailing, el guardián propone el stop nuevo. En BTC 4h cuenta la vela
que cierra el día (00:00 UTC) y no evalúa la EMA50. Sergio recibe en el aviso 🟠 el mismo cálculo que se backtesteó
(Spec §1.5 reglas 2, 4 y 8).

## 2. Contexto (fuentes)
- RF-24 (Spec §4.3, ⚠ en el mapa: fila de §4.3 y guía de §4.7). Las dos no chocan: §4.3 da el requisito y §4.7 dice qué
  revisar contra §4.6 («precio exacto de BE y financiación estimada guardada; aviso según la variante de gestión
  aprobada; regla de la EMA50 en BTC 4h»). Manda §4.6.
- Spec §4.6, bloques 3 y 4:
  - RF-24 P3: el aviso trae el precio exacto de BE, calculado con radar-core, y el guardián guarda en su evaluación la
    financiación estimada que usó.
  - RF-24 P4: con BE avisa el BE. Con trailing propone el stop nuevo con el mismo cálculo de radar-core. Sin BE no avisa
    nada.
  - RF-24 P6: cuenta la vela de 4h que cierra el día de BTC (00:00 UTC) y la EMA50 diaria. Mientras el Pine de 4h no
    mande la EMA50 diaria, en BTC esa regla no se evalúa.
  - RF-24 P1 (el gap no se detecta), P2 (sin dato = de lunes a viernes) y P5 (el gate lo amplía RF-21): ya los cumple
    el código de `dev` (medido abajo) y no cambian.
  - RF-39 P2: «RF-23, RF-24, RF-27 y `semana` fijan su sección en `supabase/config.toml` con `verify_jwt = false`».
  - RF-29 P2 y RF-33 P2: el 🟠 y la pantalla muestran la financiación estimada que guarda el guardián. Sin dato, el
    tramo se omite o se muestra «—».
  - «Para todas las RF»: el aviso de TradingView queda con sus 13 campos (no se agrega la EMA50 diaria al Pine de 4h).
    `activos` suma `clase` y la unidad del costo (RF-20), y `pnpm backtest subir` las copia con `spread_costo`.
- Spec §4.7: solo la diferencia con `dev`. Las migraciones 0001–0022 no se editan, y los cambios de esquema van desde
  la 0023 con su pgTAP. No cambia ninguna regla de trading, parámetro ni criterio.
- RN-09 (BE = entrada + costos ida y vuelta + swap acumulado; variantes `sin_be`, `be_1r`, `be_1_5r`,
  `trailing_2atr_tras_1r`) · RN-16 y RN-17 (financiación con la tasa de `activos`) · RN-23 (el stop solo a favor) ·
  RN-32 (reglas duras; «BE solo según la variante aprobada») · Spec §5.6.
- Spec §6.2 (`activos`: `tasa_largo`, `tasa_corto`, `spread_costo` con su unidad, `clase`) · §6.3 (`evaluaciones_guardian`
  con `regla {ema50, t15, t25, gap, be, ninguna}`, `accion` sin lista cerrada, y `eventos_webhook.bar_time` = cierre
  de la vela) · §6.4 (`lanzar_guardian()`, sin cambios).
- Código medido (FA-48), rama `dev`:
  - `packages/radar-core/src/motor/guardian.ts:82-84` compara el stop con la **entrada**, no con el BE exacto, y no
    calcula precio ni financiación.
  - `:83` trata `trailing_2atr_tras_1r` como «ninguna».
  - `:79` evalúa la EMA50 en todo timeframe.
  - `supabase/functions/guardian/guardian.ts:119-124` toma como «vela de hoy» la última con fecha de Nueva York. En 4h esa
    vela es la de las 20:00 UTC y la EMA50 es la de 4h.
  - `supabase/migrations/0016_radar_guardian.sql:18-77`: `posiciones_guardian()` no devuelve `pasos`, costo, tasas ni
    `clase`, y sus velas no traen `atr14` ni `bar_time`. `:106` acepta solo las acciones `cerrar`, `mover_stop_be` y
    `ninguna`.
  - `supabase/config.toml:402-408` tiene la sección de `ingest` y la de `ingest-pushover`, y no la de `guardian`.
  - Lo reutilizable ya existe: `precioBreakEven` (`gestion.ts:57`), `costoPorLadoPrecio` (`costos.ts:6`),
    `financiacionUsd` (`financiacion.ts:35`) y el trailing de `gestion.ts:110-115` con `ATR_TRAILING = 2` (`gestion.ts:13`,
    hoy sin exportar). El backtest los arma así en `simular.ts:197-200`: el swap es `financiacionUsd / (pasos ×
    valor_por_paso)`, el costo ida y vuelta es `2 × costoPorLadoPrecio`, y el ATR y la EMA50 de la gestión son diarios
    (`packages/backtest/src/matriz/entrada.ts:130-145`).
  - La plantilla 🟠 ya lee `evaluacion.financiacion_r` (`scripts/n8n/plantillas.ts:184`), y `tomar_notificacion()` le
    pasa `evaluaciones_guardian.datos` (`0017_radar_notificaciones.sql:161-166`).
  - El gate ya corre las pruebas de `supabase/functions/` y el `deno check` de cada Edge Function con su `deno.json`
    (`scripts/producto/gate-paso.mjs:78-92`).
- Spec de la Tanda 2: `.fabrica/tareas/132/01-spec-RF-24.md` (P1–P6 y S1–S10, que §4.6 responde).
- Skills `plataforma-datos` (RPC `security definer` con `search_path = ''`, pgTAP por RPC, migración nueva y nunca
  editada) y `stack-app` (radar-core puro, tests co-ubicados, `deno check`).
- Specs hermanas de esta tanda: ninguna escrita al redactar (`tanda.md`, «Specs de la fase solo specs»). Las líneas del
  NO con `→ #152 · RF-xx` citan la fila de §4.7 o la respuesta de §4.6 que nombra al dueño. Grep `→ #152` en
  `.fabrica/tareas/`: ningún resultado.
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- **radar-core · BE exacto (P3).** `evaluarGuardian` recibe los costos del activo y de la posición (`CostosGuardian`:
  `clase`, `costo` {valor, unidad}, `tasaPct` del lado, `pasos`, `valorPorPaso`). Con `be_1r` o `be_1_5r` y el toque de
  +1R o +1,5R, calcula el BE con `precioBreakEven`. El costo ida y vuelta es `2 × costoPorLadoPrecio(costo, entrada)` y
  el swap es `financiacionUsd / (pasos × valorPorPaso)`, igual que `simular.ts`. Propone `mover_stop_be` solo si el
  stop actual está del lado de la pérdida respecto de ese BE. Devuelve `stopPropuesto` = el BE.
- **radar-core · financiación estimada (P3).** Con costos, devuelve `financiacionUsd` y `financiacionR`. El cálculo es
  `financiacionUsd` de `financiacion.ts` con nocional = `pasos × valorPorPaso × entrada`, desde `velas[0].ts` hasta la
  última vela. `financiacionR` = `financiacionUsd` ÷ (1R × `pasos` × `valorPorPaso`). Sin costos, los dos son `null`.
  Si hace falta el BE y no hay costos, lanza un error.
- **radar-core · trailing (P4).** Con `trailing_2atr_tras_1r` y +1R tocado, propone `cierre − signo × ATR_TRAILING ×
  atr14` de la última vela, solo a favor del stop actual (RN-23), con `regla = 'be'` y `accion = 'mover_stop_trail'`
  (S3). El factor sale de `ATR_TRAILING`, que `gestion.ts` exporta. Si la última vela no trae `atr14`, lanza un error.
- **radar-core · 4h (P6).** `evaluarGuardian` acepta `sinSeriesDiarias: true`. Con eso no evalúa la regla EMA50 ni el
  trailing (S4). Las reglas t25, t15 y BE corren igual.
- **Edge Function `guardian`.** Arma `CostosGuardian` con los campos nuevos de `posiciones_guardian()`. Si falta alguno,
  usa `null`. Usa `tasa_largo` en un largo y `tasa_corto` en un corto. Pasa `atr14` de cada vela y guarda en `datos`
  `stop_propuesto`, `financiacion_usd` y `financiacion_r` en toda evaluación. Una posición que necesita el BE sin costos
  cuenta en `errores` y no se registra.
- **Edge Function `guardian` · 4h (P6).** Con `timeframe = '4h'`, la vela del día es la de `cierre` = 00:00:00 UTC de la
  fecha UTC de la corrida. Se evalúa con las velas hasta esa, usando su `cierre` como `ts` y `sinSeriesDiarias: true`.
  Sin esa vela, cuenta en `sin_vela`. Cualquier otro `timeframe` sigue el camino de hoy. El resumen del job conserva sus
  6 claves.
- **Migración nueva** (S1):
  - `posiciones_guardian()` se recrea con la misma firma, seguridad y permisos. Suma `clase`, `costo_valor`,
    `costo_unidad`, `tasa_largo`, `tasa_corto`, `valor_por_paso` y `pasos`. Cada vela suma `cierre` (= `bar_time`) y
    `atr14` (número o `null`), y conserva `ts` = `recibido_en` y los mismos filtros.
  - `registrar_evaluacion_guardian()` acepta además la acción `mover_stop_trail`, con la misma firma y el mismo aviso 🟠.
- **pgTAP** de la migración nueva.
- **`supabase/config.toml`:** sección `[functions.guardian]` con `verify_jwt = false` (RF-39 P2).
- **Tests anteriores.** El caso «C5» de la Tanda 2 en `packages/radar-core/src/motor/guardian.test.ts` se ajusta a P3 y
  P4 (C17). Las demás pruebas de la Tanda 2 del guardián siguen pasando sin cambios.

**NO**
- Detectar el stop ejecutado con gap: lo registra «Cerré» con el precio real (Spec §4.6 RF-24 P1). `regla = 'gap'` sigue
  sin usarse.
- Llenar `activos.horario_mercado` o cargar feriados: es un pedido aparte (Spec §4.6 RF-24 P2).
- Agregar la EMA50 o el ATR diarios al aviso del Pine de 4h: el JSON queda con 13 campos (Spec §4.6 «Para todas las RF»
  y RF-30 P1). `pine/**` no se toca.
- Las columnas `clase` y unidad del costo en `activos`, y que `pnpm backtest subir` las copie con `spread_costo` (→ #152 ·
  RF-20 · Spec §4.7, fila RF-20, y §4.6 «Activos»).
- Los textos del aviso 🟠: el título «MOVER STOP» para BE, la palabra «estimada» junto a la financiación y cómo se
  muestra el stop propuesto en el mensaje. Viven en `scripts/n8n/plantillas.ts` (→ #152 · RF-29 · Spec §4.7, fila RF-29,
  y §4.6 RF-29 P1 y P2, con el dato de RF-24 P3). Esta RF solo deja el dato en `evaluaciones_guardian.datos` (C14).
- La financiación estimada y el texto «Mover el stop a breakeven (BE)» en `/radar/posiciones` (→ #152 · RF-33 · Spec §4.7,
  fila RF-33, y §4.6 RF-33 P2 y P4).
- La RPC `mover_stop()`: el sistema solo avisa y propone, nunca mueve el stop (→ #152 · RF-26 · Spec §4.7, fila RF-26, y
  §1.5 regla 4).
- `lanzar_guardian()`, sus dos crons, `index.ts`, el envoltorio de observabilidad y Sentry (RF-37). Tampoco las
  migraciones `0001`–`0022`, sus pgTAP ni `supabase/tests/0016_radar_guardian.test.sql`.
- La distancia de 1R: el guardián usa `|entrada − stopInicial|` y el backtest `|nivel − stop|` (`simular.ts:193`). §4.6 no
  lo pide; queda en §6 como observación.
- Las reglas G2–G7 (RN-33), Claude en el guardián, n8n, Resend o Pushover, y cualquier dependencia nueva.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/guardian.ts` | modificar | `CostosGuardian`, `atr14` en `VelaGuardian`, `sinSeriesDiarias`, BE exacto, financiación, trailing; reutiliza `gestion.ts`, `costos.ts` y `financiacion.ts` |
| `packages/radar-core/src/motor/gestion.ts` | modificar | solo `export` de `ATR_TRAILING` (sin cambio de valor ni de lógica) |
| `packages/radar-core/src/mod.ts` | modificar | exportar el tipo `CostosGuardian` y `ATR_TRAILING` |
| `packages/radar-core/src/motor/guardian-ajustes.test.ts` | crear | tests de C1–C6 |
| `packages/radar-core/src/motor/guardian.test.ts` | modificar | solo el caso «C5» de la Tanda 2 (C17) |
| `supabase/functions/guardian/guardian.ts` | modificar | costos desde la fila, `datos` nuevos y la vela del día en 4h |
| `supabase/functions/guardian/guardian-ajustes.test.ts` | crear | tests de C7–C10 (base simulada) |
| `supabase/migrations/0025_radar_guardian_ajustes.sql` | crear | recrea `posiciones_guardian()` y `registrar_evaluacion_guardian()` (número: S1) |
| `supabase/tests/0025_radar_guardian_ajustes.test.sql` | crear | pgTAP de C12–C14 |
| `supabase/config.toml` | modificar | `[functions.guardian]` con `verify_jwt = false` |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Sin pantalla ni botón, así que no aplican la Regla D ni el mensaje canónico. El camino de error es el
siguiente: la posición cuenta en `errores` y el job queda en `error` sin texto interno (C9), `evaluarGuardian` lanza un
error (C3 y C4) y Postgres rechaza la acción (C13). Todos los datos son inventados.

Posición base «P» de C1–C6 (la de la Tanda 2):
- `largo`, E5, `entrada = 100`, `stopInicial = 95` (1R = 5), `stopActual = 95`.
- Una vela por día hábil con `ts` a las `21:00:00Z`, desde `2026-03-02` (lunes, `velas[0]`).
- Cada vela con `high = 104`, `low = 96`, `close = 101`, `ema50 = 98` y `atr14 = 1.5`, salvo donde se diga.

Costos base «K»: `{ clase: 'oro', costo: { valor: 0.3, unidad: 'usd' }, tasaPct: 3.65, pasos: 2, valorPorPaso: 1 }`.
Con K, nocional = 200, la financiación es 0,02 USD por día de financiación, el costo ida y vuelta es 0,6 y 1R vale 10 USD.
Los números decimales se comparan con tolerancia 1e-9.
- **C1** · Dado P con `be_1r`, K y la última vela `2026-03-04` con `high = 105` y `close = 102` (2 días de
  financiación: lunes y martes) · Cuando se llama `evaluarGuardian` · Entonces devuelve `regla = 'be'`,
  `accion = 'mover_stop_be'`, `stopPropuesto = 100.62`, `financiacionUsd = 0.04` y `financiacionR = 0.004`.
  `stopPropuesto` es igual a `precioBreakEven('largo', 100, 2 * costoPorLadoPrecio(K.costo, 100), 0.04 / 2)`.
  · **Verifica:** `packages/radar-core/src/motor/guardian-ajustes.test.ts` › «C1 · el BE es el precio exacto de radar-core con costos y swap»
- **C2** · Dado la serie de C1 · Cuando se llama `evaluarGuardian` con otro `stopActual` · Entonces:
  - con `stopActual = 100.5` devuelve `regla = 'be'` (el stop está sobre la entrada, pero bajo el BE);
  - con `100.62` y con `101` devuelve `regla = 'ninguna'`.
  - Corto: `entrada = 100`, `stopInicial = 105`, `ema50 = 103` en todas las velas, la última `2026-03-04` con
    `low = 95` y `close = 98`, y K. Con `stopActual = 105` y con `99.5` devuelve `be` con `stopPropuesto = 99.38`. Con
    `99.38` devuelve `ninguna`.
  · **Verifica:** `packages/radar-core/src/motor/guardian-ajustes.test.ts` › «C2 · avisa BE mientras el stop no llegue al BE exacto, en largo y en corto»
- **C3** · Dado la serie de C1 sin costos (`costos` ausente) · Cuando se llama `evaluarGuardian` con `be_1r` ·
  Entonces lanza un error cuyo mensaje contiene `costos`. Con `sin_be` y sin costos devuelve `regla = 'ninguna'`,
  `stopPropuesto = null`, `financiacionUsd = null` y `financiacionR = null`. Con `sin_be` y K devuelve
  `regla = 'ninguna'`, `stopPropuesto = null` y `financiacionR = 0.004`.
  · **Verifica:** `packages/radar-core/src/motor/guardian-ajustes.test.ts` › «C3 · sin costos no hay BE; la financiación es null»
- **C4** · Dado P con `trailing_2atr_tras_1r`, sin costos, `high = 105` en la vela `2026-03-04` y la última vela
  `2026-03-05` con `close = 104` y `atr14 = 1.5` · Cuando se llama `evaluarGuardian` · Entonces:
  - devuelve `regla = 'be'`, `accion = 'mover_stop_trail'` y `stopPropuesto = 101`;
  - con `stopActual = 101` y con `101.5` devuelve `ninguna`, porque el stop solo se mueve a favor (RN-23);
  - sin el toque de +1R (todas las velas con `high = 104`) devuelve `ninguna`;
  - con +1R y `atr14 = null` en la última vela, lanza un error;
  - con `be_1r` en lugar de trailing y K, la misma serie devuelve `accion = 'mover_stop_be'`.
  · **Verifica:** `packages/radar-core/src/motor/guardian-ajustes.test.ts` › «C4 · con trailing propone el stop nuevo de radar-core, solo a favor»
- **C5** · Dadas dos series de P con `open` = `close` de la vela anterior, `objetivo = 110`, sin toque de stop ni de
  objetivo y +1R tocado en `2026-03-04`: una con `be_1r` y K, y otra con `trailing_2atr_tras_1r` y `atr14 = 1.5`.
  `gestionarPosicion` recibe el mismo `costoIdaVueltaPrecio = 0.6`, `swapAcumuladoPrecio[i] = financiacionUsd(oro, 200,
  3.65, velas[0].ts, velas[i].ts) / 2` y la misma serie `atr14` · Cuando se llama `evaluarGuardian` sobre cada prefijo
  `velas[0..k]` con `stopActual = 95` · Entonces el primer `k` con `regla ≠ 'ninguna'` es el primer índice `i` con
  `stops[i] ≠ 95` en `gestionarPosicion`, y `stopPropuesto` es igual a `stops[i]`. Así se avisa lo que se backtesteó
  (Spec §1.5 reglas 2 y 8; §4.6 RF-24 P4).
  · **Verifica:** `packages/radar-core/src/motor/guardian-ajustes.test.ts` › «C5 · igual que gestionarPosicion en BE y en trailing»
- **C6** · Dado P con la última vela `2026-03-09` con `close = 97.9` y `ema50 = 98` · Cuando se llama `evaluarGuardian`
  con `sinSeriesDiarias: true` · Entonces devuelve `regla = 'ninguna'` (sin la opción devuelve `ema50`). Además:
  - la serie de C4 con `sinSeriesDiarias: true` y `atr14 = null` devuelve `ninguna` sin lanzar error;
  - P sin cambios hasta `2026-03-17` (15 días, sin +1R) con `sinSeriesDiarias: true` devuelve `t15`.
  · **Verifica:** `packages/radar-core/src/motor/guardian-ajustes.test.ts` › «C6 · sin series diarias no evalúa EMA50 ni trailing»
- **C7** · Dado una base simulada con una fila de `posiciones_guardian()`:
  - id inventado, `activo_id = 'xauusd'`, `lado = 'largo'`, E5, `be_1r`, `timeframe = '1d'`;
  - `entrada_real = 100`, `stop_inicial = 95`, `stop_actual = 95`, `pasos = 2`;
  - `abierta_en = 2026-03-02T21:30:00Z`, `horario_mercado = null`;
  - `clase = 'oro'`, `costo_valor = 0.3`, `costo_unidad = 'usd'`, `tasa_largo = 3.65`, `tasa_corto = 3.65`,
    `valor_por_paso = 1`;
  - velas del `2026-03-02` al `2026-03-04` con `ts` a las `22:00:05Z`, `cierre` a las `22:00:00Z`, `high = 104`
    (`105` el `03-04`), `low = 96`, `close = 101` (`102` el `03-04`), `ema50 = 98` y `atr14 = 1.5`.
  · Cuando se llama `correrGuardian(db, 2026-03-04T22:10:00Z)` · Entonces `registrarEvaluacion` se llama una vez con
  `dia = '2026-03-04'`, `regla = 'be'`, `accion = 'mover_stop_be'` y `datos` con `stop_propuesto = 100.62`,
  `financiacion_usd = 0.04` y `financiacion_r = 0.004`. `terminarJob` recibe `estado = 'ok'` y
  `detalle = {posiciones: 1, evaluadas: 1, nuevas: 1, omitidas_mercado_cerrado: 0, sin_vela: 0, errores: 0}`. La misma
  fila con `sin_be` registra `regla = 'ninguna'`, `stop_propuesto = null` y `financiacion_r = 0.004`.
  · **Verifica:** `supabase/functions/guardian/guardian-ajustes.test.ts` › «C7 · la evaluación guarda el BE exacto y la financiación estimada»
- **C8** · Dado la fila de C7 con `trailing_2atr_tras_1r` y una vela más, del `2026-03-05`, con `high = 104`,
  `close = 104` y `atr14 = 1.5` · Cuando se llama `correrGuardian(db, 2026-03-05T22:10:00Z)` · Entonces
  `registrarEvaluacion` recibe `regla = 'be'`, `accion = 'mover_stop_trail'` y `datos.stop_propuesto = 101`.
  · **Verifica:** `supabase/functions/guardian/guardian-ajustes.test.ts` › «C8 · con trailing registra el stop propuesto»
- **C9** · Dado la fila de C7 con `costo_valor = null` · Cuando se llama `correrGuardian(db, 2026-03-04T22:10:00Z)` ·
  Entonces `registrarEvaluacion` no se llama, y `terminarJob` recibe `estado = 'error'` y
  `detalle = {posiciones: 1, evaluadas: 0, nuevas: 0, omitidas_mercado_cerrado: 0, sin_vela: 0, errores: 1}`. Con
  `sin_be` y `costo_valor = null`, registra `regla = 'ninguna'` con `financiacion_usd = null` y `financiacion_r = null`, y
  el job queda en `ok`.
  · **Verifica:** `supabase/functions/guardian/guardian-ajustes.test.ts` › «C9 · sin costos no avisa un BE sin precio»
- **C10** · Dado una fila con estos datos:
  - `activo_id = 'btcusdt'`, E5, `sin_be`, `timeframe = '4h'`, `largo`;
  - `entrada_real = 100`, `stop_inicial = 95`, `stop_actual = 95`, `pasos = 1`, `costo_valor = null`;
  - `abierta_en = 2026-03-16T01:00:00Z`;
  - velas cada 4 h con `cierre` de `2026-03-16T04:00:00Z` a `2026-03-17T20:00:00Z` (`ts` = `cierre` + 5 s), con
    `high = 104`, `low = 96`, `close = 101` y `ema50 = 98`, salvo la de `cierre` `2026-03-17T00:00:00Z`, con
    `close = 97`.
  · Cuando se llama `correrGuardian(db, 2026-03-17T21:10:00Z)` · Entonces `registrarEvaluacion` se llama una vez con
  `dia = '2026-03-17'`, `regla = 'ninguna'`, `datos.dias = 1` y `datos.vela.ts = '2026-03-17T00:00:00.000Z'`. La EMA50
  no se evalúa en 4h (§4.6 RF-24 P6). La misma fila sin la vela de `cierre` `2026-03-17T00:00:00Z` no registra nada, y
  `terminarJob` recibe `estado = 'ok'` con `sin_vela = 1`.
  · **Verifica:** `supabase/functions/guardian/guardian-ajustes.test.ts` › «C10 · en 4h cuenta la vela de las 00:00 UTC y no evalúa la EMA50»
- **C11** · Dado el código de esta spec · Cuando se corren `pnpm test` y `pnpm deno:check` · Entonces los dos terminan
  con código 0. `pnpm test` corre radar-core y `vitest run --dir supabase/functions` (`gate-paso.mjs:92`). Eso incluye
  los dos `guardian.test.ts` de la Tanda 2 (C1–C4 y C6–C8 de radar-core, y C9–C13 de la función) sin cambios fuera de lo
  que dice C17. `pnpm deno:check` revisa `mod.ts` y `supabase/functions/guardian/index.ts` con su `deno.json`.
  · **Verifica:** esos dos comandos con código 0
- **C12** · Dado la base local con todas las migraciones y estos datos (como `postgres`):
  - `activos.xauusd` con `instrumento_vivo = 'XAUUSD'`, `clase = 'oro'`, `spread_costo = 0.3`, unidad del costo `usd`
    (columnas de RF-20, S2), `tasa_largo = 3.65`, `tasa_corto = 3.65` y `valor_por_paso = 1`;
  - una posición `abierta` con `pasos = 2`, de una combinación E5 · xauusd · 1d;
  - en `eventos_webhook`, (a) `bar_time = '2026-03-03 22:00:00+00'`, `recibido_en = '2026-03-03 22:00:05+00'` y
    `payload` con `c`, `hi`, `lo`, `ema50` y `atr14 = 1.5`;
  - y (b) `bar_time = '2026-03-04 22:00:00+00'` sin `atr14`.
  · Cuando `service_role` llama `posiciones_guardian()` · Entonces la fila trae `clase = 'oro'`, `costo_valor = 0.3`,
  `costo_unidad = 'usd'`, `tasa_largo = 3.65`, `tasa_corto = 3.65`, `valor_por_paso = 1` y `pasos = 2`.
  `velas -> 0 ->> 'cierre'` es `2026-03-03 22:00:00+00`, `velas -> 0 ->> 'atr14'` es `1.5` y `velas -> 1 -> 'atr14'` es
  JSON `null`. `velas -> 0 ->> 'ts'` sigue siendo `recibido_en`. La función tiene `prosecdef = true` y `proconfig` con
  `search_path=""`. `anon` y `authenticated` no la ejecutan y `service_role` sí.
  · **Verifica:** `supabase/tests/0025_radar_guardian_ajustes.test.sql` › «C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14»
- **C13** · Dado la posición de C12 · Cuando `service_role` llama
  `registrar_evaluacion_guardian(<posicion>, '2026-03-05', 'be', 'mover_stop_trail', '{"dias":3,"stop_propuesto":101,"financiacion_r":0.01}')`
  · Entonces devuelve `true` y `notificaciones` gana exactamente 2 filas con `tipo = 'cerrar'`, `prioridad = 'alta'` y
  `estado = 'pendiente'`, una por `email` y otra por `pushover`, con `payload ->> 'accion' = 'mover_stop_trail'`. Con la
  acción `'mover_stop_x'` la llamada falla con `P0001` y el mensaje `registrar_evaluacion_guardian: acción inválida`.
  · **Verifica:** `supabase/tests/0025_radar_guardian_ajustes.test.sql` › «C13 · acepta mover_stop_trail y encola el 🟠»
- **C14** · Dado la notificación `email` creada en C13 · Cuando se llama `tomar_notificacion(<su id>)` · Entonces
  `-> 'datos' -> 'evaluacion' ->> 'stop_propuesto'` es `101` y `->> 'financiacion_r'` es `0.01`. El aviso lleva el precio
  y la financiación estimada que guardó el guardián (§4.6 RF-24 P3).
  · **Verifica:** `supabase/tests/0025_radar_guardian_ajustes.test.sql` › «C14 · el aviso trae el stop propuesto y la financiación»
- **C15** · Dado el diff de la rama · Cuando se corre
  `git diff origin/dev...HEAD --stat -- supabase/migrations/0016_radar_guardian.sql supabase/tests/0016_radar_guardian.test.sql pine ':(exclude).fabrica'`
  · Entonces la salida es vacía. Además, el job `pgtap` de `supabase-test.yml` pasa en el PR con
  `supabase/tests/0016_radar_guardian.test.sql` sin cambios: la migración nueva conserva lo que ese test afirma.
  · **Verifica:** ese comando (salida vacía) y el job `pgtap` del PR
- **C16** · Dado `supabase/config.toml` · Cuando se corre `grep -n -A1 '^\[functions\.guardian\]' supabase/config.toml` ·
  Entonces imprime 2 líneas: `[functions.guardian]` y `verify_jwt = false`. Además:
  - `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|host\.docker\.internal" supabase/migrations/0025_radar_guardian_ajustes.sql`
    da `0`;
  - `node scripts/producto/supabase-validar.mjs` termina con código 0.
  · **Verifica:** esos tres comandos con esa salida
- **C17** · Dado el caso «C5 · BE solo según la variante y si el stop no está en la entrada» de
  `packages/radar-core/src/motor/guardian.test.ts` · Cuando se ajusta a P3 y P4 · Entonces:
  - cada llamada con `be_1r` o `be_1_5r` recibe `costos` con `costo = { valor: 0, unidad: 'usd' }` y `tasaPct = 0` (el
    BE exacto es la entrada);
  - la línea de `trailing_2atr_tras_1r` sale, porque la cubre C4;
  - el resto del caso pasa con las mismas expectativas;
  - `git diff origin/dev...HEAD -- packages/radar-core/src/motor/guardian.test.ts ':(exclude).fabrica'` solo toca líneas
    dentro de ese `it`.
  · **Verifica:** `packages/radar-core/src/motor/guardian.test.ts` › «C5 · BE solo según la variante y si el stop no está en la entrada» y el comando de la última viñeta

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo sube `supabase/migrations/0025_radar_guardian_ajustes.sql`
  (`riesgo.reglas_proyecto`: `supabase/migrations/**` alto). `packages/radar-core/src/motor/**` y `supabase/functions/**`
  son medio. `supabase/config.toml` no está en la tabla de `riesgo.mjs`. La tanda ya sale alta por otros bloques y nunca
  entra con auto-merge.
- **Escritura irreversible:** cuando Sergio mergee la tanda a `dev`, `supabase-deploy.yml` aplica la migración en
  `iapro-dev` y despliega `guardian`.
  - `posiciones_guardian()` se borra y se recrea (cambia su tipo de retorno). Es solo lectura, así que no pierde datos.
  - Desde ese día, una posición `trailing` con +1R deja filas 🟠 nuevas en `notificaciones`.
  - Ningún test ni sesión escribe en un proyecto remoto (RT-08): pgTAP usa la base local y Vitest usa mocks.
- **Riesgo de datos en `dev`:** el BE exacto necesita `clase`, `spread_costo` y su unidad en `activos`, que llena
  `pnpm backtest subir` después de RF-20. Hasta que alguien lo corra contra `iapro-dev`, una posición `be_1r` o
  `be_1_5r` que toque +1R cuenta como error (C9). El job queda en `error` y `RD-watchdog` lo avisa. Es preferible a un
  BE sin precio, pero va en los pendientes del PR.
- **Observación (no se construye):** el guardián mide 1R como `|entrada_real − stop_inicial|` y el backtest como
  `|nivel − stop|` (`simular.ts:193`). Con deslizamiento de entrada, el toque de +1R y `financiacion_r` pueden diferir un
  poco del backtest. §4.6 no lo pide; queda para Sergio en la captura.
- **pgTAP:** en la nube de la fábrica no hay Docker. C12–C15 quedan NO VERIFICABLE en la sesión y los mide el job `pgtap`
  de `supabase-test.yml` en el PR, como en la Tanda 2.
- **S1** · Número `0025`, si RF-20 y RF-26 (bloque 1) usan `0023` y `0024`. `supabase-validar.mjs` exige numeración
  correlativa. Si al construir el bloque 3 el siguiente libre es otro, el constructor usa ese número en la migración y
  en el pgTAP, con el mismo sufijo `_radar_guardian_ajustes`. Lo anota en su informe y en los pendientes del PR, con el
  mismo precedente que la Tanda 2 (`.fabrica/tareas/132/01-spec-RF-24.md` S1).
- **S2** · `clase` y la unidad del costo son las columnas que suma RF-20 a `activos` (Spec §6.2 y §4.6 «Activos»), y
  `spread_costo` es el valor del costo por lado (`costo_por_operacion.valor` de `instruments.yaml`, la misma cifra que
  usa `costoPorLadoPrecio`). Si RF-20 les da otro nombre, la migración lee ese nombre. Lo que fija esta spec es el nombre
  de salida de `posiciones_guardian()` (`clase`, `costo_valor`, `costo_unidad`).
- **S3** · Trailing con `regla = 'be'`. Spec §6.3 cierra `regla` en `{ema50, t15, t25, gap, be, ninguna}` sin `trail`, y
  RN-32 tiene una sola regla de stop: «BE solo según la variante aprobada». Por eso la propuesta de trailing usa
  `regla = 'be'` y la distingue la `accion` (`mover_stop_trail`), que §6.3 no cierra. Así no se toca el `check` de la
  tabla ni la Spec. Ver P1.
- **S4** · 4h sin EMA50 ni trailing. P6 dice que en BTC la EMA50 no se evalúa mientras el Pine de 4h no mande la diaria,
  y el JSON no suma campos. El trailing del backtest usa el ATR **diario** (`entrada.ts:130-145`), y el `atr14` que manda
  el Pine de 4h es el de 4 h. Por eso, en 4h el trailing tampoco se evalúa y queda en papel: no da error ni manda un
  🔴 diario. t25, t15 y BE corren igual sobre la vela de las 00:00 UTC. Ver P2.
- **S5** · En 4h, la «vela del día» es la de `cierre` = 00:00:00 UTC de la fecha UTC de la corrida. La corrida es a las
  21:10 o 22:10 UTC, así que esa vela cierra el día BTC anterior. `dia` de la evaluación sigue siendo la fecha de Nueva
  York (spec de la Tanda 2, S3). `cierre` sale de `eventos_webhook.bar_time`, que es `t` = `time_close`
  (`pine/e5_radar.pine:52`, Spec §6.3). El cron corre de lunes a viernes, así que el cierre del sábado (00:00 UTC del
  domingo) no se evalúa. t15 y t25 usan `≥`, de modo que una regla que se cumple ese día sale el lunes.
- **S6** · Financiación estimada desde `velas[0].ts`, que es la primera vela cerrada después de `abierta_en`, hasta la
  última vela evaluada. Así lo hace el backtest, con `llenado` = cierre de la vela del llenado (`simular.ts:250`). La
  clase decide el día triple (`financiacion.ts`). `tasaPct` es `tasa_largo` o `tasa_corto` según el lado (RN-16 y RN-17).

## 7. Preguntas abiertas
- P1 · La propuesta de trailing se guarda con `regla = 'be'` y `accion = 'mover_stop_trail'`, porque §6.3 no trae `trail`
  en `evaluaciones_guardian.regla` (S3). ¿Basta así, o se suma `trail` a esa lista? Si se suma, cambian la Spec y el
  `check` de la tabla, y los textos de RF-29 y RF-33 la nombrarían aparte · **Bloquea:** no · **Se resuelve con:** Spec
  §6.3, RN-32 y §4.6 RF-24 P4.
- P2 · En BTC 4h, ¿el trailing tampoco se evalúa mientras el Pine de 4h no mande el ATR diario, como la EMA50 en P6? Esta
  spec lo deja sin evaluar (S4). Solo importa si la combinación activa de BTC 4h tiene la variante
  `trailing_2atr_tras_1r` · **Bloquea:** no · **Se resuelve con:** Spec §4.6 RF-24 P6 y `combinaciones.variante_gestion`
  de BTC 4h en `iapro-dev`.
- P3 · El mensaje 🟠 debe mostrar el stop propuesto (P3). ¿La spec de RF-29 de esta tanda lo trae en su SÍ, con su texto?
  Esta RF deja el dato en `datos.stop_propuesto` (C14), y el texto es de las plantillas (§4.6 RF-29 P1) · **Bloquea:**
  no · **Se resuelve con:** `01-spec-RF-29.md` de esta tarea, y si falta, INT-1.

## 8. Fuera de la Spec
- «Mantengo exige motivo y cuenta como desviación (máximo una al mes)» (Flujo D, Spec §4.2) sigue sin RF que lo pida (ya
  anotado en la spec de la Tanda 2). No entra aquí.
- Escalar la vara de RN-46 por la raíz de las operaciones: el issue lo deja pendiente y esta RF no lo necesita.

---

<!-- 01-spec-RF-29.md -->
# Spec · tarea 152 · RF-29 · Ajustes de la cola `notificaciones` y de las plantillas tras §4.6

Estado: LISTA

- **Interfaz:** transversal (Supabase y n8n de IF-02, Flujos B, D y E) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 3/7 (guardián, notificaciones y n8n; con RF-24, RF-31 y RF-37)

## 1. Objetivo
RF-29 ya está en `dev` (Tanda 2). Aquí entra solo lo que las respuestas de Spec §4.6 cambian. La señal pasa de `nueva` a
`notificada` dentro de `marcar_notificacion` cuando su primer aviso queda enviado. Los mensajes que lee Sergio cambian así:
el activo va corto («ORO»), el aviso de BE se titula «MOVER STOP», el 🔴 dice «El aviso de señal» o «El aviso de cierre»,
la financiación del 🟠 dice «estimada», el 🟢 muestra la unidad del paso y el correo semanal dice «caída». La base decide
el estado y n8n solo transporta (Spec §1.5 regla 10).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-29** (fila de la definición), con ⚠ en el mapa: dos filas, la de §4.3 y la de la guía de §4.7. No se
  contradicen. §4.7 dice qué revisar y, según §4.6, manda §4.6.
- **Spec §4.7**, fila RF-29 de la guía: «paso a `notificada` dentro de `marcar_notificacion`; textos de RF-29 P1;
  financiación «estimada» en el 🟠; unidad del paso en el 🟢». Reglas de la tanda: solo la diferencia con `dev`, las
  migraciones 0001–0022 no se editan y los cambios de esquema van desde la 0023 con su pgTAP.
- **Spec §4.6** (manda):
  - RF-29 · P1: el BE se titula «MOVER STOP», no «CERRAR»; el 🔴 dice «El aviso de señal» o «El aviso de cierre», no la
    palabra interna; el activo va corto («ORO»), sin paréntesis; «caída» en vez de «drawdown»; las horas, en hora de Chile.
  - RF-29 · P2: el 🟠 muestra la financiación estimada que guarda el guardián (RF-24 P3), con la palabra «estimada». Sin
    dato, ese tramo se omite.
  - RF-29 · P3: `paso_unidad` va en `activos` y el 🟢 muestra la unidad.
  - RF-29 · P4: si la fila ya no está pendiente, `RD-notificar` termina sin enviar, y sus llamadas a Resend y Pushover
    cortan antes de 60 s.
  - RF-29 · P5 → RF-35. RF-29 · P6 → RF-31.
  - INT-1 · P4: dentro de `marcar_notificacion`, cuando el primer aviso de la señal queda enviado, la señal pasa de
    `nueva` a `notificada` en la misma transacción.
  - INT-1 · P7: el paso a `notificada` va en RF-29.
  - RF-20 · P1: ese paso se escribe solo por RPC, nunca con `UPDATE` directo.
  - «Activos»: RF-20 suma `paso_unidad` a `activos`.
  - RF-24 · P3 y P4: el aviso trae el precio exacto de BE y el guardián guarda la financiación estimada que usó.
  - RF-31 · P2: los textos se arman en `RD-notificar` con las plantillas de RF-29, y RF-31 copia las plantillas
    compiladas a un nodo, con su prueba de identidad.
- **Spec §6.3**: `senales.estado {nueva, notificada, …}`, sin `UPDATE` directo, estados por RPC. `notificaciones` y
  `evaluaciones_guardian` (`datos jsonb`, `regla`, `accion`). **Spec §8.3**: formato literal de los mensajes (🟢 SEÑAL ·
  ORO · largo) y tarjeta de Señales. **Spec §9.2 y §9.3**: `RD-notificar`, el bloque copiado en el JSON y `prd/`
  derivado con `derivar-prd.mjs`. **RNF-03** (marca repetida sin efecto) · **RNF-07** (UTC en la base, hora de Chile al
  mostrar).
- **ADR-017**: las respuestas de §4.6 entran en la Tanda 3. Nombra «el paso a `notificada` dentro de
  `marcar_notificacion`» y «la unidad del paso en el 🟢».
- Skills: `plataforma-datos` (RPC `security definer` con `search_path = ''`, sin `UPDATE` directo a `senales`, pgTAP por
  RPC, migración nueva y nunca editar una aplicada), `plataforma-automatizacion` (n8n no decide; bloque copiado idéntico al
  módulo; `prd/` derivado, nunca editado a mano), `stack-app` (Vitest co-ubicado, `deno check`), `reglas-proyecto`
  (§Mensajes: español con tildes, sin exclamaciones, sin palabras internas).
- **Premisa medida (FA-48), código de `dev`:**
  - `supabase/migrations/0017_radar_notificaciones.sql`: `marcar_notificacion` deja la notificación `enviada` y no toca
    `senales`. Nadie pasa una señal a `notificada`: con Grep, `'notificada'` solo aparece en listas de estados, en
    0012, 0013 y `supabase/functions/detectar/procesar.ts:73`. `tomar_notificacion` arma `datos.activo` con `nombre` y
    `paso`, sin `unidad`.
  - `scripts/n8n/plantillas.ts`:
    - `plantillaSenal` y `plantillaCerrar` usan `activo.nombre.toUpperCase()`, que da «ORO (XAU/USD)».
    - `plantillaCerrar` titula siempre «🟠 CERRAR» y escribe «financiación 0,17R», sin «estimada».
    - `plantillaSistema` escribe «El aviso senal» o «El aviso cerrar».
    - `plantillaSemana` escribe «drawdown».
    - `plantillaSenal` ya acepta `activo.unidad` y `renderizar` ya la pasa, pero la base no la manda.
  - El tramo `<rd-plantillas>` de `n8n/workflows/pruebas/RD-notificar.json` es la transpilación de `plantillas.ts`
    (`scripts/n8n/workflows.test.mjs` › «RF-31 · C18 · el tramo rd-plantillas…»). `prd/RD-notificar.json` sale de
    `scripts/n8n/derivar-prd.mjs`.
  - También usan las plantillas `apps/dashboard/components/radar/tarjeta-senal.tsx` (la tarjeta de Señales usa
    `plantillaSenal`) y dos tests que fijan «ORO (XAU/USD)»: `tarjeta-senal.test.tsx:46,61,143` y
    `supabase/functions/_integracion/flujo-senal.test.ts:269,288`.
  - Dos pgTAP quedan desactualizados con el cambio: `supabase/tests/0017_radar_notificaciones.test.sql:208-212` exige
    `datos.activo` igual a `{nombre, paso}`, y `supabase/tests/integracion_radar.test.sql:135-142` exige «la señal sigue
    nueva» después de marcar el email como enviado.
  - **Ya cumple, no se toca:**
    - RF-29 P4: `armarEnvio(null)` devuelve `null`, y los nodos «Enviar por Resend» y «Enviar por Pushover» tienen
      `timeout` 30000.
    - «Horas en hora de Chile»: las plantillas no muestran horas, y las fechas van en `America/Santiago` (`diaMes`, test
      «del 2 mar»).
    - P5: ya existe `reintentar_notificacion` (`integracion_radar.test.sql:406`).
    - P6: ya existe `scripts/producto/gate-paso-n8n.check.mjs`.
- **Specs hermanas:** las demás RF de esta tanda aún no tienen spec escrita (la fase specs corre en paralelo). Grep
  `→ #152` en las specs de las tareas: sin resultados. La spec de RF-29 de la Tanda 2
  (`.fabrica/tareas/132/01-spec-RF-29.md`) es la base: sus C1–C25 siguen valiendo, salvo los literales que cambian aquí.
- Pedido: sin adjuntos. El issue trae «Respuestas»: remite a §4.6, aplicada arriba. Para RF-29 no trae nada propio.

## 3. Alcance
**SÍ**
- Migración nueva (S1) que redefine con `create or replace`, con la misma firma, `security definer`,
  `set search_path = ''` y los mismos permisos:
  - `public.marcar_notificacion(uuid, text, text)`. Igual que en 0017, más un paso: cuando la notificación pasa de
    `pendiente` a `enviada`, es `tipo = 'senal'` y su `payload ->> 'senal_id'` es un uuid de una señal en estado `nueva`,
    esa señal pasa a `notificada` en la misma llamada. No cambia ninguna otra columna de la señal. Con `fallida`, con una
    marca repetida, con otro `tipo`, sin `senal_id` válido o con la señal en otro estado, `senales` no cambia y la
    notificación sigue la regla de 0017.
  - `public.tomar_notificacion(uuid)`. Igual que en 0017, pero `datos.activo` de una fila `senal` trae además
    `unidad` = `activos.paso_unidad`, o `null` si no hay dato.
- El pgTAP de la migración, y en los dos pgTAP existentes solo las aserciones que el cambio deja desactualizadas:
  `datos.activo` de C4 en 0017 y el paso (5) de C10 en `integracion_radar`.
- En `scripts/n8n/plantillas.ts`:
  - Activo corto en 🟢 y 🟠: el texto de `activos.nombre` antes del primer « (», sin espacios en los bordes, en
    mayúsculas.
  - 🟠 con `accion = 'mover_stop_be'`: la primera línea dice «🟠 MOVER STOP · <ACTIVO> · día N». Si la evaluación trae
    `stop_nuevo` (S3), la acción dice el precio.
  - 🟠: «financiación estimada <x>R» en vez de «financiación <x>R». Sin el dato, el tramo se omite (como hoy).
  - 🔴 `notificacion_fallida`: «El aviso de señal», «El aviso de cierre», «El aviso semanal» o «El aviso del informe
    mensual», según `tipo_original` (S4).
  - Correo semanal: «caída» en vez de «drawdown».
  - Su test, con los literales nuevos.
- La copia transpilada de `plantillas.ts` en el tramo `<rd-plantillas>` de `n8n/workflows/pruebas/RD-notificar.json`, y
  `n8n/workflows/prd/RD-notificar.json` regenerado con `node scripts/n8n/derivar-prd.mjs`. Parte de la versión vigente en
  `origin/dev` (`node scripts/fabrica/base-vigente.mjs vigente n8n/workflows/prd/RD-notificar.json`). Solo cambia el
  texto del nodo Code «Armar envío», entre `<rd-plantillas>` y `</rd-plantillas>`. No se quita ningún enlace, variable
  `{{ … }}` ni `$env.*`.
- En los tests que fijan el nombre largo, el literal «ORO (XAU/USD)» pasa a «ORO»:
  `supabase/functions/_integracion/flujo-senal.test.ts` y `apps/dashboard/components/radar/tarjeta-senal.test.tsx`.
  Así la tarjeta de Señales muestra «🟢 SEÑAL · ORO · largo», como en §8.3.

**NO**
- Editar las migraciones `0001`–`0022` (§4.7).
- Llenar `activos.paso_unidad`: la columna, su carga y `pnpm backtest subir` son de RF-20, bloque 1 de esta tanda (§4.6
  «Activos»). La spec de RF-20 aún no existe: si al construir la columna no está, ver S2.
- Calcular o guardar en `evaluaciones_guardian` la financiación estimada o el precio de BE (RF-24, mismo bloque · §4.6
  RF-24 P3). Aquí solo se muestran.
- Un aviso de trailing (RF-24 P4) con texto propio: sin `accion` nueva en la base, la plantilla no la inventa (P2).
- Cambiar `avisar_n8n`, el trigger, `reintentar_notificaciones`, `confirmar_notificacion`, la espera 1/5/15, los 3
  intentos, la firma HMAC o el contrato `{"notificacion_id"}` (ya cumplen).
- Pasar a `notificada` las señales `nueva` que ya existen en `iapro-dev` (sin relleno retroactivo).
- Tocar `scripts/n8n/notificar.mjs`, los demás `RD-*.json`, `supabase/functions/ingest-pushover/**`, la pantalla
  `tarjeta-senal.tsx` (la unidad en la tarjeta, ver P3), `reintentar_notificacion` (RF-35) o el gate (`gate-paso.mjs`,
  RF-31).
- El texto «Vence: próximo cierre» del 🟢 (literal de §8.3; ver P4).
- Dependencias nuevas, `package.json`, `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0025_radar_notificaciones_ajustes.sql` | crear | `create or replace` de `marcar_notificacion` (paso a `notificada`) y `tomar_notificacion` (`unidad`). El número sale de S1 |
| `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` | crear | pgTAP de C1–C5 |
| `supabase/tests/0017_radar_notificaciones.test.sql` | modificar | solo la aserción de `datos.activo` de C4 (líneas 208-212), ahora con `"unidad": null` |
| `supabase/tests/integracion_radar.test.sql` | modificar | solo el paso (5) de C10 (líneas 135-142): la señal queda `notificada` |
| `scripts/n8n/plantillas.ts` | modificar | activo corto, «MOVER STOP», «financiación estimada», 🔴 sin palabra interna, «caída» |
| `scripts/n8n/plantillas.test.ts` | modificar | C7–C12 y los literales de C14, C15 y C16 de la Tanda 2 que cambian |
| `n8n/workflows/pruebas/RD-notificar.json` | modificar | tramo `<rd-plantillas>` del nodo «Armar envío» = transpilación nueva de `plantillas.ts` |
| `n8n/workflows/prd/RD-notificar.json` | modificar | regenerado con `node scripts/n8n/derivar-prd.mjs`, nunca a mano. Parte de la vigente en `origin/dev` |
| `supabase/functions/_integracion/flujo-senal.test.ts` | modificar | líneas 269 y 288: «ORO (XAU/USD)» → «ORO» |
| `apps/dashboard/components/radar/tarjeta-senal.test.tsx` | modificar | líneas 46, 61 y 143: «ORO (XAU/USD)» → «ORO» |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
- CE1: el diff solo trae archivos de §4 y de la carpeta de la tarea.
- CE2: ninguna línea agregada trae un secreto.
- CE3: `brain:check` sin errores.
- CE4: `n8n/workflows/prd/RD-notificar.json` parte de la vigente en `dev` y no borra enlaces ni variables.

**Del cambio.** Datos inventados:
- Activo `xauusd`, con `nombre = 'Oro (XAU/USD)'`, `paso = 0.1` y `paso_unidad = 'oz'`.
- Señal `00000000-0000-4000-8000-000000002501`.
- Notificaciones `…2511` (email) y `…2512` (pushover).
- Los pgTAP corren con `pnpm supabase test db` en la base local, dentro de `begin … rollback` (pg_net no envía nada).
- En la nube de la fábrica no hay Docker, así que C1–C5 quedan NO VERIFICABLE en la sesión: los mide el job `pgtap` del
  CI en el PR (`docs/brain/supabase.md`).
- No hay pantalla nueva ni botón: no aplican la Regla D ni el mensaje canónico.

*Base de datos (pgTAP · `supabase/tests/0025_radar_notificaciones_ajustes.test.sql`)*
- **C1** · Dado la señal `…2501` en estado `nueva` (`entrada = 4088.5`, `stop = 4021`, `objetivo = 4223.5`, `pasos = 6`,
  `vence_en` mañana) y dos notificaciones `tipo = 'senal'` `pendiente` (email `…2511` y pushover `…2512`) con
  `payload = {"senal_id": "…2501"}` · Cuando `service_role` llama `marcar_notificacion('…2511', 'enviada', null)` y después
  `marcar_notificacion('…2512', 'enviada', null)` · Entonces:
  - la primera devuelve `'enviada'`, la notificación `…2511` queda `enviada` y la señal `…2501` queda
    `estado = 'notificada'`, con `entrada`, `stop`, `objetivo`, `pasos`, `vence_en`, `explicacion` y `prompt_id` iguales a
    los de antes;
  - la segunda devuelve `'enviada'` y la señal sigue `notificada`, sin error;
  - una tercera llamada `marcar_notificacion('…2511', 'enviada', null)` devuelve `'enviada'` y no cambia nada.
  · **Verifica:** `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` › «C1 · el primer aviso enviado pasa la señal a notificada»
- **C2** · Dado otra señal `nueva` con su notificación `senal` `pendiente` e `intentos = 1` · Cuando `service_role` la marca
  `fallida` con `'resend 500'` · Entonces la notificación sigue `pendiente` (regla de 0017) y la señal sigue `nueva`. Con
  `intentos = 3`, la marca `fallida` deja la notificación `fallida`, nace su 🔴 y la señal sigue `nueva`.
  · **Verifica:** `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` › «C2 · un aviso fallido no notifica la señal»
- **C3** · Dado cinco señales en `ejecutada`, `ignorada`, `rechazada`, `vencida` y `cancelada`, cada una con su
  notificación `senal` `pendiente`, más una notificación `cerrar` `pendiente` y una `senal` con
  `payload = {"senal_id": "no-es-uuid"}` · Cuando `service_role` marca cada una `enviada` · Entonces cada llamada
  devuelve `'enviada'` sin lanzar, cada notificación queda `enviada` y el estado de las cinco señales no cambia.
  · **Verifica:** `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` › «C3 · solo nueva pasa a notificada»
- **C4** · Dado `xauusd` con `paso_unidad = 'oz'`, `ndx` con `paso_unidad` nulo y una notificación `senal` `pendiente`
  por cada uno · Cuando `service_role` llama `tomar_notificacion` · Entonces `datos -> 'activo'` es
  `{"nombre": "Oro (XAU/USD)", "paso": 0.1, "unidad": "oz"}` para la primera y trae `"unidad": null` para la segunda. Las
  claves de primer nivel siguen siendo `id`, `tipo`, `prioridad`, `canal`, `intentos`, `payload` y `datos`.
  · **Verifica:** `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` › «C4 · tomar_notificacion trae la unidad del paso»
- **C5** · Dado la base con todas las migraciones · Cuando se consulta el catálogo y se llama como `authenticated` ·
  Entonces:
  - `marcar_notificacion(uuid, text, text)` y `tomar_notificacion(uuid)` tienen `prosecdef = true` y `proconfig` con
    `search_path=""`;
  - `has_function_privilege` da `false` para `anon` y `authenticated` y `true` para `service_role` en las dos;
  - un `authenticated` que llama `marcar_notificacion` recibe `42501`.

  Además `pnpm supabase test db` termina con código 0 en toda la carpeta `supabase/tests/`: incluye la aserción nueva de
  0017 C4 (`datos.activo` con `"unidad": null`) y el paso (5) de `integracion_radar` C10, que ahora exige
  `s.estado = 'notificada'`.
  · **Verifica:** `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` › «C5 · seguridad y permisos sin cambio», y
  `grep -c "s.estado = 'notificada'" supabase/tests/integracion_radar.test.sql` imprime 1 o más.
- **C6** · Dado la migración nueva · Cuando se corren estos comandos · Entonces:
  - `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|railway\.app" supabase/migrations/0025_radar_notificaciones_ajustes.sql`
    imprime `0`;
  - `grep -ciE "^\s*update\s+public\.senales" supabase/migrations/0025_radar_notificaciones_ajustes.sql` imprime `1` (el
    único `UPDATE` a `senales` está dentro de la RPC);
  - `node scripts/producto/supabase-validar.mjs` termina con código 0;
  - `git diff --name-only origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'` imprime una sola línea, la
    migración nueva.
  · **Verifica:** esos cuatro comandos, con esa salida (es texto SQL, no pgTAP).

*Plantillas (Vitest · `scripts/n8n/plantillas.test.ts`).* En el texto los decimales van con coma; en el código, con punto.
- **C7** · Dado `plantillaSenal` con la señal de 132 C13 (`entrada = 4088.5`, `stop = 4021`, `objetivo = 4223.5`,
  `pasos = 6`, `riesgo_real_pct = 0.95`, 8 validaciones `ok`) y `activo = {nombre: 'Oro (XAU/USD)', paso: 0.1, unidad: 'oz'}`
  · Cuando se llama · Entonces `texto` es exactamente:
  ```
  🟢 SEÑAL · ORO · largo
  Entrada 4.088,5 (buy-stop) · Stop 4.021,0 · Objetivo 4.223,5
  Tamaño 6 pasos (0,6 oz) · riesgo 0,95 % · Vence: próximo cierre
  Validaciones: 8 de 8 ✓
  ```
  Con otros nombres, la primera línea cambia así:

  | `nombre` | Primera línea |
  |---|---|
  | `'Bitcoin (spot, solo largos)'` | `🟢 SEÑAL · BITCOIN · largo` |
  | `'EUR/USD'` | `🟢 SEÑAL · EUR/USD · largo` |
  | `'Nasdaq 100'` | `🟢 SEÑAL · NASDAQ 100 · largo` |

  Con `unidad: null`, la línea 3 dice `Tamaño 6 pasos (0,6) · …`. Y `renderizar` con
  `datos.activo = {nombre: 'Oro (XAU/USD)', paso: 0.1, unidad: 'oz'}` (la forma de C4) da el mismo `texto`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C7 · 🟢 con el activo corto y la unidad del paso»
- **C8** · Dado `plantillaCerrar` con activo `nombre = 'Oro (XAU/USD)'`, `lado = 'largo'`,
  `abierta_en = '2026-10-29T23:00:00Z'`, `dias = 15`, `regla = 't15'`, `accion = 'cerrar'`, `r_flotante = 0.4` y
  `financiacion_r = 0.17` · Cuando se llama · Entonces `texto` es exactamente:
  ```
  🟠 CERRAR · ORO · día 15
  Posición largo del 29 oct · Regla: 15 días sin tocar +1R
  Flotante +0,4R · financiación estimada 0,17R · Acción: cerrar a mercado en tu ventana
  ```
  Sin `financiacion_r`, la línea 3 es `Flotante +0,4R · Acción: cerrar a mercado en tu ventana`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C8 · 🟠 con el activo corto y la financiación estimada»
- **C9** · Dado `plantillaCerrar` con `accion = 'mover_stop_be'`, `regla = 'be'`, `dias = 12`, `r_flotante = 1`,
  `financiacion_r = 0.05`, `stop_nuevo = 4100.25` y el mismo activo · Cuando se llama · Entonces `texto` es exactamente:
  ```
  🟠 MOVER STOP · ORO · día 12
  Posición largo del 29 oct · Regla: BE según la variante aprobada
  Flotante +1,0R · financiación estimada 0,05R · Acción: mover el stop a BE (4.100,25) en tu ventana
  ```
  Sin `stop_nuevo`, la acción es `Acción: mover el stop a BE en tu ventana`. Y `renderizar` de una fila `cerrar` con
  `payload.accion = 'mover_stop_be'` y `datos.evaluacion = {r_flotante: 1, financiacion_r: 0.05, stop_nuevo: 4100.25}`
  da el mismo `texto`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C9 · el aviso de BE se titula MOVER STOP»
- **C10** · Dado `plantillaSistema` con `payload = {motivo: 'notificacion_fallida', tipo_original: <t>}` y
  `datos = {posiciones_abiertas: 1}` · Cuando se llama con cada `<t>` · Entonces la línea 1 es `🔴 SISTEMA · aviso no enviado`
  y la línea 2 es la de la tabla:

  | `<t>` | Línea 2 |
  |---|---|
  | `senal` | `El aviso de señal no salió después de 3 intentos · Revisa el dashboard del radar` |
  | `cerrar` | `El aviso de cierre no salió después de 3 intentos · Revisa el dashboard del radar` |
  | `semana` | `El aviso semanal no salió después de 3 intentos · Revisa el dashboard del radar` |
  | `informe` | `El aviso del informe mensual no salió después de 3 intentos · Revisa el dashboard del radar` |

  En ninguno de los cuatro, `texto` calza con `/aviso (senal|cerrar|semana|informe)\b/`. El caso de `RD-watchdog`
  (`{problema: 'notificacion_fallida', sujeto: 'sujeto-de-prueba'}`, sin `tipo_original`) sigue conteniendo
  `sujeto-de-prueba`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C10 · el 🔴 nombra el aviso sin la palabra interna»
- **C11** · Dado `plantillaSemana` con el `payload` de 132 C16 (`escalon_riesgo_pct = 1`, `drawdown_pct = 3.2`, …) ·
  Cuando se llama · Entonces la línea 2 es `Escalón de riesgo 1,00 % · caída 3,2 %` y las demás líneas siguen iguales.
  Sin `drawdown_pct`, la línea 2 termina en `· caída sin dato`. En los dos casos, `texto` no contiene `drawdown`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C11 · la semana dice caída»
- **C12** · Dado `plantillas.ts` cambiado · Cuando se corren estos comandos · Entonces terminan con código 0:
  - `pnpm exec vitest run scripts/n8n`, que incluye los casos de la Tanda 2 «RF-29 · C13» a «RF-29 · C17» con sus literales
    nuevos y «RF-31 · C18 · el tramo rd-plantillas del JSON es la transpilación de plantillas.ts»;
  - `node scripts/n8n/derivar-prd.mjs --check`;
  - `pnpm exec deno check scripts/n8n/plantillas.ts`.

  Además `grep -c "MOVER STOP" n8n/workflows/pruebas/RD-notificar.json n8n/workflows/prd/RD-notificar.json` imprime 1 o
  más en cada archivo, y `grep -nE "Date\.now|Math\.random|fetch\(" scripts/n8n/plantillas.ts` no imprime nada.
  · **Verifica:** esos comandos, con esa salida.

*Quienes usan las plantillas*
- **C13** · Dado los tests que fijaban «ORO (XAU/USD)» · Cuando se corren
  `pnpm exec vitest run supabase/functions/_integracion/flujo-senal.test.ts` y
  `pnpm --filter dashboard exec vitest run components/radar/tarjeta-senal.test.tsx app/radar/integracion.test.tsx` ·
  Entonces terminan con código 0, «C4 · la señal de detectar arma el 🟢 de §8.3» espera `🟢 SEÑAL · ORO · largo` y
  «C5 · el 🟠 del guardián arma el texto de §8.3» espera `🟠 CERRAR · ORO · día 15`. Y
  `grep -c "ORO (XAU/USD)" supabase/functions/_integracion/flujo-senal.test.ts apps/dashboard/components/radar/tarjeta-senal.test.tsx`
  imprime `0` en los dos.
  · **Verifica:** esos comandos, con esa salida.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo suben dos archivos:
  - `supabase/migrations/0025_radar_notificaciones_ajustes.sql` (`riesgo.reglas_proyecto` y skill `plataforma-datos`). Además,
    una RPC que cambia una transición de `senales` es al menos `medio`.
  - `n8n/workflows/prd/RD-notificar.json` (`n8n/workflows/prd/**`, alto).

  `n8n/workflows/pruebas/**` es medio (cambia un nodo Code). `supabase/functions/_integracion/*.test.ts`, `scripts/n8n/**`
  y el test del dashboard son bajos. La tanda ya sale alta y nunca entra con auto-merge.
- **Escritura irreversible:**
  - Al mergear a `dev`, `supabase-deploy.yml` aplica la migración en `iapro-dev`. Desde ahí, cada primer aviso enviado
    pasa su señal de `nueva` a `notificada`. `decidir_senal` y `vencer_senales` ya aceptan `notificada` (0013), así que
    «Ejecuté», «Ignoré» y el vencimiento siguen igual. Las señales `nueva` anteriores no se tocan.
  - El JSON de `prd/` llega a n8n-prd solo por Actions al llegar a `main`, y solo con `N8N_PRD_APLICAR_HABILITADO=true`.
    La copia del repo puede estar atrasada respecto del workflow real de producción: antes de aplicarla hay que
    compararla con el valor vigente en producción (aviso de CE4, va a «Pendientes» del PR).
  - Ningún test llama a n8n, Resend, Pushover ni a un proyecto remoto (RT-08).
- **Seguridad:** sin cambios de permisos (C5). El nuevo `UPDATE` a `senales` vive dentro de una RPC `security definer`
  que solo ejecuta `service_role` (RF-20 P1).
- **S1** · Número `0025`: los bloques 1 y 2 van antes y sus migraciones usan desde la `0023` (§4.7), pero sus specs aún
  no existen. Al construir, el constructor usa el siguiente número libre (correlativo: `supabase-validar.mjs`). Si no es
  `0025`, renombra la migración y su pgTAP con el mismo sufijo `_radar_notificaciones_ajustes`, corrige las rutas en C4–C6
  y lo anota. Fuente: `scripts/producto/supabase-validar.mjs:42`; precedente: `.fabrica/tareas/132/01-spec-RF-29.md` S1.
- **S2** · `activos.paso_unidad` es texto y lo crea RF-20 en el bloque 1 (§4.6 «Activos»; RF-29 P3). El bloque 3 se
  construye después y la columna ya existe. Si no existe, C4 falla y se avisa como choque entre specs para INT-1. Fuente:
  Spec §4.6, §4.7 (orden de bloques).
- **S3** · Datos del guardián que lee el 🟠 en `evaluaciones_guardian.datos`:
  - `financiacion_r`: la financiación estimada en R. Es la clave que ya lee la plantilla. §8.3 la muestra en R
    («financiación 0,17R»).
  - `stop_nuevo`: el precio exacto de BE, o el stop que propone el guardián.

  Los dos los escribe RF-24 en este mismo bloque (§4.6 RF-24 P3 y P4). Si la spec de RF-24 elige otras claves, se ajusta
  la plantilla en el mismo bloque o en INT-1 (§4.7: «arregla los choques entre specs»). Ver P1.
- **S4** · Textos del 🔴 que §4.6 no trae literales: «El aviso semanal» y «El aviso del informe mensual» (`tipo_original`
  `semana` e `informe`). Siguen la forma «El aviso de …» de RF-29 P1, con los nombres de §4.2 Flujo A («RADAR · Semana»)
  y de RF-28 («Informe mensual»). Con otro `tipo_original` o sin él, queda «El aviso» o el `sujeto` (como hoy). Fuente:
  Spec §4.6 RF-29 P1.
- **S5** · El activo corto es el texto de `activos.nombre` antes del primer « (». Con los nombres de `supabase/seed.sql:13-20`
  da «ORO», «BITCOIN», «EUR/USD» y «NASDAQ 100». No se agrega una columna nueva, porque §4.6 no la pide. Fuente: Spec §4.6
  RF-29 P1 («ORO», sin paréntesis) y §8.3.
- **S6** · El precio de `stop_nuevo` se escribe con la regla de precios de 132 S9: `.` de miles, `,` de decimales y
  d = mín(5, máx(1, decimales del número)). Fuente: `.fabrica/tareas/132/01-spec-RF-29.md` S9; Spec §8.3.

## 7. Preguntas abiertas
- P1 · ¿La spec de RF-24 de esta tanda guarda la financiación estimada en `evaluaciones_guardian.datos.financiacion_r`
  (en R) y el precio de BE en `datos.stop_nuevo`? · **Bloquea:** no · **Se resuelve con:** la spec de RF-24 de #152
  (bloque 3) o INT-1 (§4.7).
- P2 · Con la variante trailing (RF-24 P4), ¿el 🟠 también se titula «MOVER STOP»? Hoy la base solo acepta `accion` en
  `cerrar`, `mover_stop_be` o `ninguna` (`0016_radar_guardian.sql:106`) · **Bloquea:** no · **Se resuelve con:** la spec
  de RF-24 de #152 y una respuesta de Sergio.
- P3 · La tarjeta de Señales (`tarjeta-senal.tsx:45`) llama a `plantillaSenal` sin `unidad` y muestra «(0,6)». §8.3 pide
  «pasos (y unidades)» en la tarjeta · **Bloquea:** no · **Se resuelve con:** la spec de RF-32 de #152 (bloque 6) o INT-1.
- P4 · En BTC 4h la señal vence al fin de la próxima ventana (RF-23 P4), pero el 🟢 dice siempre «Vence: próximo
  cierre» (literal de §8.3). ¿Se queda así? · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio y Spec §8.3.
- P5 · ¿Confirmas «El aviso semanal» y «El aviso del informe mensual» (S4)? · **Bloquea:** no · **Se resuelve con:**
  respuesta de Sergio.

## 8. Fuera de la Spec
- Pasar a `notificada` las señales `nueva` que ya existen en `iapro-dev` (la Spec pide el paso al enviar el aviso, no un
  relleno).
- No aplican en esta RF la Regla D ni el mensaje canónico de la UI: no hay botón ni pantalla nueva.

---

<!-- 01-spec-RF-31.md -->
# Spec · tarea 152 · RF-31 · Ajustes de los workflows de n8n tras §4.6: horario del watchdog, Edge Function `semana`, CSV de eventos y variables de n8n-pruebas

Estado: LISTA

- **Interfaz:** transversal (n8n y Supabase de IF-02, Flujos A y E) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 3/7 (guardián, notificaciones y n8n; con RF-24, RF-29 y RF-37)

## 1. Objetivo
RF-31 ya está en `dev` (Tanda 2). Aquí entra solo lo que las respuestas de Spec §4.6 cambian o dejan a RF-31 y que `dev`
aún no tiene:
- `RD-watchdog` corre cada 15 minutos de 19:30 a 21:00 de Chile, como el Flujo E.
- Nace la Edge Function `semana`, que `RD-semana` ya llama: calcula con radar-core la caída desde el máximo de capital y
  el escalón de riesgo de la semana, y deja la foto en `parametros_semana`.
- Queda escrito el formato del CSV trimestral de eventos macro que Sergio carga.
- Quedan escritas las variables de la instancia `radar-n8n-pruebas`, incluida la que deja leer `$env` en los nodos.

n8n sigue sin decidir nada (Spec §1.5 regla 10, §9.1).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-31** (fila 383): los cinco workflows en `n8n/workflows/pruebas/*.json`, derivados a `prd/` (§9); cada uno
  con su prueba de bloque Code; ningún JSON de `pruebas/` trae credenciales ni el host de prd. El mapa no marca ⚠ en RF-31.
- **Spec §4.7**, reglas: solo la diferencia entre `dev` y §4.6 / §9.2 (corregida en la v1.2.12); lo que ya cumple no se
  toca; «Fuera: RF-22, RF-25, RF-35, RF-38 y RF-39 … si aparece una diferencia con §4.6 en una de ellas, se anota en los
  pendientes del PR y no se construye». Guía, fila «RF-31, RF-37»: «horario del watchdog (§9.2) y un problema una sola vez
  al día; pruebas de `scripts/n8n` en el gate; gracias de healthchecks de RF-37 P5; cron `refrescar_metricas`». Fila
  RF-28: «toda la RF: … `RD-informe` y el informe sin narrativa si Claude falla».
- **Spec §4.6** (manda sobre §4.7):
  - RF-31 · P1: `estado_sistema()` va en RF-35; **la Edge Function `semana` en RF-31**; el bucket `informes` en RF-28;
    **el formato y el lector del CSV de eventos en RF-31**. Las fechas reales las carga Sergio cada trimestre. **El sesgo
    macro queda vacío en esta tanda.**
  - RF-31 · P2: los textos se arman en `RD-notificar` con las plantillas de RF-29, copiadas a un nodo con prueba de identidad.
  - RF-31 · P3 y RF-29 · P6: las pruebas de `scripts/n8n` las suma RF-31 a `gate-paso.mjs`.
  - RF-31 · P4: **manda el Flujo E: cada 15 minutos de 19:30 a 21:00 de Chile (§9.2).**
  - RF-31 · P5: `estado_sistema()` devuelve cada problema una sola vez al día.
  - RF-31 · P6: el informe sale igual, con las métricas y la línea «Sin narrativa este mes.»
  - RF-31 · P7: **lo suma `infra/n8n/README.md` y lo toma RF-31, solo para la instancia de pruebas** (la variable que deja
    leer `$env` en los nodos, P7 de la Tanda 2).
  - RF-31 · P8: cuerpo `{"notificacion_id"}`, `marcar_notificacion(id, 'enviada' o 'fallida', error)` y callback con firma.
  - RF-35 · P3: `estado_sistema()` la construye RF-35, reutilizando `semaforo_alertas_tv()`.
  - RF-39 · P2: «RF-23, RF-24, RF-27 y **`semana`** fijan su sección en `supabase/config.toml` con `verify_jwt = false`,
    porque validan la clave ellas mismas».
  - RF-23 · P3: vale la escalera de radar-core reconstruida con las posiciones, como el backtest; `parametros_semana` queda
    como foto informativa.
  - INT-1 · P7: van en esta tanda el paso a `notificada` en RF-29, `estado_sistema()` en RF-35 y **`semana` en RF-31**.
- **Spec §4.2 Flujo A**: `RD-semana` carga `eventos_macro` → llama a la Edge Function `semana` (radar-core: caída desde el
  máximo de capital → escalón de riesgo de la semana, RN-39) → `parametros_semana` → email «RADAR · Semana NN».
  **Flujo E**: `RD-watchdog` cada 15 min entre 19:30 y 21:00 de Chile.
- **Spec §9.2**: `RD-watchdog`, Schedule `30,45 19 * * 1-5`, `*/15 20 * * 1-5` y `0 21 * * 1-5` (America/Santiago).
  **§9.3**: `prd/` derivado con `derivar-prd.mjs`, nunca a mano. **§9.5**: variables de `infra/n8n/README.md`
  (`N8N_ENCRYPTION_KEY` distinta por instancia, `NODE_FUNCTION_ALLOW_BUILTIN=crypto`, `GENERIC_TIMEZONE=America/Santiago`,
  `EXECUTIONS_DATA_MAX_AGE=336`, `N8N_DIAGNOSTICS_ENABLED=false`, `PORT=5678` con chequeo `/healthz`).
- **Spec §7.6**: lista trimestral `n8n/datos/eventos-macro-AAAA-QN.csv`; solo FOMC, CPI y NFP con impacto «alto»; el BCE se
  anota y no veta (RN-34). **§6.3**: `eventos_macro (fecha_utc, pais, evento, impacto, fuente)`, `parametros_semana (semana
  (lunes), escalon_riesgo_pct, drawdown_pct, sesgo jsonb, calculado_en)`. **RN-39** (escalón de la semana, RN-02) ·
  **RN-02** (escalera por caída) · **RNF-01** (un solo código) · **RNF-06** · **RT-08**.
- **ADR-017** (las respuestas de §4.6 entran en la Tanda 3) · **ADR-003** (n8n solo transporta) · **ADR-002** (un solo
  motor en radar-core).
- Skills: `plataforma-automatizacion` (n8n no decide; `prd/` derivado; secretos nunca en un JSON ni en un README),
  `plataforma-datos` (escritura con service role; URL y claves por variable de entorno; nunca un remoto en tests),
  `stack-app` (radar-core sin dependencias ni `node:*`; Vitest co-ubicado; `deno check` si se toca radar-core),
  `reglas-proyecto`.
- **Premisa medida (FA-48), código de `dev`:**
  - `n8n/workflows/pruebas/RD-watchdog.json:15-16`: crones `*/15 19-21 * * 1-5` y `45 19 * * 1-5` (corre hasta las 21:45
    y repite las 19:45). `scripts/n8n/workflows.test.mjs:127` fija esos dos crones. **Diferencia con §9.2.**
  - `RD-semana.json:107` llama `POST $env.SUPABASE_URL/functions/v1/semana` con `{}` y lee `escalon_riesgo_pct` y
    `drawdown_pct` de su respuesta (nodo «Armar semana»). **No existe `supabase/functions/semana/`** (Glob). Diferencia.
  - El lector del CSV existe: `parsearEventosMacro` en `scripts/n8n/semana.mjs:38` (cabecera
    `fecha_utc,pais,evento,impacto,fuente`), con su test. **No existe `n8n/datos/`** y el formato no está escrito en
    ningún lado. `RD-semana.json:42` baja el CSV de `$env.EVENTOS_MACRO_CSV_URL`. Diferencia.
  - **No existe `infra/n8n/`** (Glob: solo `infra/healthchecks/checks.json`). Los JSON de `pruebas/` leen
    `$env.SUPABASE_URL`, `$env.EVENTOS_MACRO_CSV_URL`, `$env.RADAR_EMAIL_DE`, `$env.RADAR_EMAIL_PARA`,
    `$env.HEALTHCHECKS_PING_RD_*` y una variable `$env.N8N_…` en `RD-notificar`. Diferencia.
  - `supabase/config.toml:402-408`: solo `[functions.ingest]` e `[functions.ingest-pushover]`. Diferencia (para `semana`).
  - La escalera de `detectar` se arma en `packages/radar-core/src/radar/detectar.ts:154` (`reconstruirEscalera`, no
    exportada) con `crearEscalera(capitalBase, 'detener')`; el capital base sale de `parametros.contenido.capital.base_usd`
    (`supabase/functions/detectar/procesar.ts:203`) y los cierres de `posiciones` con `cerrada_en` y `resultado_usd`
    (`procesar.ts:240-246`).
  - `parametros_semana` no tiene `UNIQUE`; `service_role` tiene `insert` (`0012_radar_esquema.sql:23-30, 246-249`).
  - **Ya cumple, no se toca:**
    - P2: tramo `<rd-plantillas>` de `RD-notificar.json` con su prueba (`workflows.test.mjs:79`).
    - P3 y RF-29 P6: `scripts/producto/gate-paso.mjs:93` corre `vitest run --dir scripts/n8n`, con
      `scripts/producto/gate-paso-n8n.check.mjs`.
    - P8: `scripts/n8n/notificar.mjs` (cuerpo `notificacion_id`, `argumentosMarca` → `enviada`/`fallida`, callback con
      `firma`) y `workflows.test.mjs:61`.
  - **`estado_sistema()` no existe en la base** (Grep: solo aparece en `watchdog.mjs`, `workflows.test.mjs` y los dos
    `RD-watchdog.json`). Ver P1.
- **Specs hermanas:** `01-spec-RF-29.md` (mismo bloque) toca `plantillas.ts` y `RD-notificar.json`; esta spec no los toca.
  `01-spec-RF-24.md` (mismo bloque) suma `[functions.guardian]` a `supabase/config.toml`; esta suma `[functions.semana]` al
  mismo archivo, otra sección. `01-spec-RF-23.md` (bloque 2) cambia `venceEn` en `detectar.ts`; esta solo exporta
  `reconstruirEscalera`. Grep `→ #152` en las specs de la tanda: ninguna deja algo a RF-31. RF-28 y RF-37 aún no tienen spec.
- Pedido: sin adjuntos. El issue trae «Respuestas»: remite a §4.6, aplicada arriba. Para RF-31 no trae nada propio.

## 3. Alcance
**SÍ**
- `RD-watchdog` con los tres crones de §9.2 en su nodo `scheduleTrigger`: `30,45 19 * * 1-5`, `*/15 20 * * 1-5` y
  `0 21 * * 1-5`. Nada más cambia en el JSON. `prd/RD-watchdog.json` se regenera con `node scripts/n8n/derivar-prd.mjs`,
  partiendo de la vigente en `origin/dev` (`node scripts/fabrica/base-vigente.mjs vigente n8n/workflows/prd/RD-watchdog.json`).
  El test C21 de `workflows.test.mjs` pasa a esperar esos tres crones.
- En radar-core:
  - `reconstruirEscalera` de `detectar.ts` se exporta, sin cambiar su cuerpo. Su parámetro pasa a ser solo
    `{ capitalBase, cierres, llenados }`, la parte de `EntradaDetectar` que ya usa.
  - Archivo nuevo `radar/semana.ts`, con `estadoSemana({ capitalBase, cierres, llenados })` →
    `{ escalonRiesgoPct, drawdownPct }`:
    - `escalonRiesgoPct` = `reconstruirEscalera(...).riesgoPct()`, la misma escalera de `detectar` (RNF-01, RF-23 P3).
    - `drawdownPct` = caída del capital cerrado desde su máximo, en %. Se recorren los cierres en orden de tiempo,
      partiendo de `capitalBase` (S2). Sin cierres, 0.
  - Se exporta desde `mod.ts`.
- Edge Function nueva `supabase/functions/semana/` (Deno):
  - Atiende el `POST` de `RD-semana`. Solo con la clave del service role (`Authorization: Bearer …`, comparada en tiempo
    constante con `compararSecreto`); otra clave → 401 sin tocar la base.
  - Lee los parámetros vigentes (`capital.base_usd`) y las posiciones, y arma cierres y llenados igual que `detectar`.
  - Llama `estadoSemana`.
  - Inserta una fila en `parametros_semana`: `semana` = lunes siguiente en America/Santiago (S3), `escalon_riesgo_pct`,
    `drawdown_pct` y `sesgo = null` (§4.6 RF-31 P1).
  - Responde 200 con `{ semana, escalon_riesgo_pct, drawdown_pct }`.
  - Falla en cerrado: sin parámetros vigentes o sin `capital.base_usd` numérico, responde 500 `{"error":"semana_fallo"}`
    sin insertar y sin texto interno (RNF-04, RNF-06).
  - Va envuelta con `conObservabilidad`, Sentry y `crearRegistroJobs` (`jobs_runs` con `job = 'semana'`; RF-37 P4, Flujo A).
- `supabase/config.toml`: sección `[functions.semana]` con `verify_jwt = false` (RF-39 P2).
- `n8n/datos/README.md` (nuevo), con el formato del CSV trimestral:
  - nombre `eventos-macro-AAAA-QN.csv` en `n8n/datos/`;
  - cabecera exacta `fecha_utc,pais,evento,impacto,fuente`;
  - `fecha_utc` en ISO 8601 UTC con `Z`;
  - `impacto = alto` solo para FOMC, CPI y NFP; el BCE con `medio`, porque se anota y no veta (S4);
  - `RD-semana` lo baja de `EVENTOS_MACRO_CSV_URL`;
  - las fechas reales las carga Sergio cada trimestre;
  - un bloque de ejemplo ` ```csv ` con fechas de 2099 y eventos marcados «(ejemplo)».

  Un test lee ese bloque con `parsearEventosMacro`.
- `infra/n8n/README.md` (nuevo), solo para `radar-n8n-pruebas`:
  - las variables de §9.5 con sus valores fijos;
  - `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` (S5), para que los nodos lean `$env`;
  - por nombre y sin valor, cada variable `$env.*` que leen los cinco JSON de `pruebas/` y `N8N_ENCRYPTION_KEY`
    (distinta por instancia, en Doppler).

  Un test compara la lista con los JSON.

**NO**
- La RPC `estado_sistema()` y su regla «cada problema una sola vez al día»:
  - §4.6 RF-31 P1 y RF-35 P3 se la dan a RF-35, y §4.7 deja RF-35 fuera de esta tanda («se anota en los pendientes del PR y
    no se construye»);
  - va a los pendientes del PR y a P1;
  - `RD-watchdog` sigue llamándola por nombre, con `active: false`, como en `dev`.
- «Sin narrativa este mes.» en el informe y todo `RD-informe` (→ RF-28 de esta tanda, bloque 4 · Spec §4.7, fila RF-28: «toda
  la RF: … `RD-informe` y el informe sin narrativa si Claude falla»). La spec de RF-28 aún no existe: ver P2.
- Las gracias de healthchecks (`infra/healthchecks/checks.json`) y el cron `refrescar_metricas` (→ RF-37 y RF-28 de esta
  tanda · Spec §4.6 RF-37 P3 y P5; §4.7 guía).
- Tocar `scripts/n8n/{notificar,watchdog,semana,informe,error,plantillas}.*` (salvo el test nuevo de `semana.test.mjs`),
  `RD-notificar.json`, `RD-semana.json`, `RD-informe.json`, `RD-error.json` ni `scripts/producto/gate-paso.mjs`: ya cumplen
  P2, P3 y P8, o son de RF-28 y RF-29.
- Renombrar el nodo «Cada 15 min 19-21 h y 19:45» de `RD-watchdog` o cambiar otro nodo.
- El sesgo macro (RN-45) en `semana`: queda `null` (§4.6 RF-31 P1).
- Un CSV con fechas reales, o cualquier archivo `n8n/datos/eventos-macro-*.csv`: las fechas las carga Sergio.
- `infra/n8n/{pruebas,prd}/Dockerfile`, cualquier archivo de `infra/n8n/prd/**`, `scripts/n8n/aplicar.mjs` y
  `.github/workflows/n8n-prd.yml` (§9.4, §9.5; P7 se limita a la instancia de pruebas).
- Cambiar la lógica de `crearEscalera`, `detectarSenal`, `venceEn` o de `procesar.ts` (RF-23); una migración; un `UNIQUE` en
  `parametros_semana`.
- Probar contra `radar-n8n-pruebas`, Supabase remoto, healthchecks o Sentry reales (RT-08).
- Dependencias nuevas, `package.json`, `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `n8n/workflows/pruebas/RD-watchdog.json` | modificar | solo `parameters.rule.interval` del `scheduleTrigger`: los tres crones de §9.2 |
| `n8n/workflows/prd/RD-watchdog.json` | modificar | regenerado con `node scripts/n8n/derivar-prd.mjs`, nunca a mano; parte de la vigente en `origin/dev` |
| `scripts/n8n/workflows.test.mjs` | modificar | C21 con los tres crones (C1); caso nuevo de variables de `infra/n8n/README.md` (C9) |
| `scripts/n8n/semana.test.mjs` | modificar | caso nuevo: el ejemplo de `n8n/datos/README.md` (C8) |
| `n8n/datos/README.md` | crear | formato del CSV trimestral de eventos macro (C8) |
| `infra/n8n/README.md` | crear | variables de `radar-n8n-pruebas` (C9) |
| `packages/radar-core/src/radar/detectar.ts` | modificar | solo `export` de `reconstruirEscalera` y su parámetro `{ capitalBase, cierres, llenados }` |
| `packages/radar-core/src/radar/semana.ts` | crear | `estadoSemana` (C2, C3) |
| `packages/radar-core/src/radar/semana.test.ts` | crear | C2, C3 |
| `packages/radar-core/src/mod.ts` | modificar | exporta `estadoSemana` y `reconstruirEscalera` |
| `supabase/functions/semana/semana.ts` | crear | `manejarPeticion(req, { clave, db, ahora })` (C4–C6) |
| `supabase/functions/semana/semana.test.ts` | crear | C4–C6 |
| `supabase/functions/semana/index.ts` | crear | entrada Deno: cliente PostgREST mínimo con `fetch`, `conObservabilidad`, Sentry, `crearRegistroJobs` (C7) |
| `supabase/functions/semana/deno.json` | crear | `imports` como `supabase/functions/detectar/deno.json` |
| `supabase/config.toml` | modificar | `[functions.semana]` con `verify_jwt = false` (C7) |

Plantilla copia de producción (CE4, F12): `n8n/workflows/prd/RD-watchdog.json` está en `rutas.plantillas_produccion`.
Parte de `node scripts/fabrica/base-vigente.mjs vigente n8n/workflows/prd/RD-watchdog.json`. Solo cambia la lista de
expresiones cron del nodo «Cada 15 min 19-21 h y 19:45» (de dos a tres). No se quita ningún nodo, credencial, conexión,
`$env.*` ni expresión `{{ … }}`.

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 `n8n/workflows/prd/RD-watchdog.json` parte de la vigente en `dev` y no borra nada que esta
spec no nombre.

**Del cambio.** Antes de correr pruebas en la nube: `test -d node_modules || pnpm install --frozen-lockfile`. Datos
inventados, sin red, con dobles de la base (RT-08). Sin pantalla ni botón: no aplican la Regla D ni el mensaje canónico.

*Horario del watchdog*
- **C1** · Dado `n8n/workflows/pruebas/RD-watchdog.json` · Cuando se leen las expresiones cron de su nodo
  `n8n-nodes-base.scheduleTrigger` · Entonces son exactamente, en este orden, `['30,45 19 * * 1-5', '*/15 20 * * 1-5',
  '0 21 * * 1-5']`; `settings.timezone` sigue `"America/Santiago"` y los demás nodos y `connections` son iguales a los de
  `origin/dev`. Además:
  - `node scripts/n8n/derivar-prd.mjs --check` termina con código 0;
  - `grep -c "19-21 \* \* 1-5" n8n/workflows/pruebas/RD-watchdog.json n8n/workflows/prd/RD-watchdog.json` imprime `0`
    en los dos (el cron viejo ya no está; el nombre del nodo no lleva `* * 1-5`);
  - `grep -c "\*/15 20 \* \* 1-5" n8n/workflows/prd/RD-watchdog.json` imprime `1`.

  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «RF-31 · C21 · disparos, zona horaria y error workflow» (con los tres
  crones nuevos) y esos comandos.

*Escalón y caída de la semana · `packages/radar-core/src/radar/semana.test.ts`*
- **C2** · Dado `capitalBase = 5000`, `llenados = ['2026-11-02T21:10:00Z', '2026-11-10T21:10:00Z', '2026-11-17T21:10:00Z',
  '2026-12-01T21:10:00Z']` y `cierres` (en desorden a propósito):
  - `{ tiempoCierreUtc: '2026-11-19T21:00:00Z', resultadoUsd: -150, rNeto: -0.5 }`
  - `{ tiempoCierreUtc: '2026-11-05T21:00:00Z', resultadoUsd: 200, rNeto: 0.8 }`
  - `{ tiempoCierreUtc: '2026-11-12T21:00:00Z', resultadoUsd: -300, rNeto: -1 }`

  · Cuando se llama `estadoSemana({ capitalBase, cierres, llenados })` · Entonces:
  - `escalonRiesgoPct` es `0.5`: capital 4750 contra un máximo de 5200, caída de 8,65 %, banda 6–10 % de RN-02;
  - `drawdownPct` vale `450 / 5200 × 100` (`toBeCloseTo(8.653846, 5)`);
  - `escalonRiesgoPct` es igual a `reconstruirEscalera({ capitalBase, cierres, llenados }).riesgoPct()`.

  · **Verifica:** `packages/radar-core/src/radar/semana.test.ts` › «RF-31 · C2 · escalón y caída desde el máximo con la
  escalera de detectar»
- **C3** · Dado `capitalBase = 5000` · Cuando se llama `estadoSemana` con `cierres = []` y `llenados = []` · Entonces
  devuelve exactamente `{ escalonRiesgoPct: 1, drawdownPct: 0 }`. Con un solo cierre `+300` devuelve
  `{ escalonRiesgoPct: 1, drawdownPct: 0 }` (el máximo sube con el capital). Además:
  - `grep -c "crearEscalera(" packages/radar-core/src/radar/semana.ts` imprime `0` (usa `reconstruirEscalera`, no arma otra);
  - `grep -nE "from 'node:|Date\.now|Math\.random|process\.env" packages/radar-core/src/radar/semana.ts` no imprime nada;
  - `pnpm deno:check` termina con código 0.

  · **Verifica:** `packages/radar-core/src/radar/semana.test.ts` › «RF-31 · C3 · sin cierres y con ganancia: escalón 1 %
  y caída 0», y esos comandos.

*Edge Function `semana` · `supabase/functions/semana/semana.test.ts`.* El doble `db` expone `parametrosVigentes()` (fila de
`parametros` con `vigente = true` o `null`), `posiciones()` (filas de `posiciones`) y `guardarSemana(fila)` (el único
`insert`, en `parametros_semana`). `clave = 'clave-de-prueba-no-real'` y `ahora = new Date('2026-12-27T22:30:00Z')`
(domingo 19:30 de Chile).
- **C4** · Dado `parametrosVigentes()` → `{ version: 1, contenido: { capital: { base_usd: 5000 } } }` y `posiciones()` con
  cuatro filas:
  - tres cerradas, cada una con `abierta_en` = un llenado de C2 y `cerrada_en`, `resultado_usd` y `r_real` = los cierres
    de C2;
  - una `abierta` con `abierta_en = '2026-12-01T21:10:00Z'`, `cerrada_en = null` y `resultado_usd = null`.

  · Cuando llega `POST` con `Authorization: Bearer clave-de-prueba-no-real` y cuerpo `{}` · Entonces:
  - responde 200 con JSON `{ semana: '2026-12-28', escalon_riesgo_pct: 0.5, drawdown_pct: <≈ 8.653846> }`;
  - `guardarSemana` se llamó una vez, con `{ semana: '2026-12-28', escalon_riesgo_pct: 0.5, drawdown_pct: <el mismo>,
    sesgo: null }`.

  Una posición cerrada con `resultado_usd = null` (`no_llenada`, §6.3) no cuenta como cierre: agregarla no cambia la
  respuesta.
  · **Verifica:** `supabase/functions/semana/semana.test.ts` › «RF-31 · C4 · calcula con radar-core y guarda la foto de la
  semana»
- **C5** · Dado el `db` de C4 · Cuando llega el `POST` con `Authorization: Bearer otra-clave`, y después sin `Authorization` ·
  Entonces cada uno responde 401 con `{"error":"no_autorizado"}`, y `parametrosVigentes`, `posiciones` y `guardarSemana` no
  se llamaron. Con `clave = ''` (falta la variable del entorno) responde 500 `{"error":"semana_fallo"}` sin llamar al `db`.
  · **Verifica:** `supabase/functions/semana/semana.test.ts` › «RF-31 · C5 · solo con la clave del service role»
- **C6** · Dado `parametrosVigentes()` → `null`; después `{ contenido: { capital: {} } }`; después
  `posiciones()` que rechaza con `new Error('PostgREST respondió 500 detalle-interno-de-prueba')` · Cuando llega el `POST`
  con la clave buena en cada caso · Entonces los tres responden 500 con exactamente `{"error":"semana_fallo"}`,
  `guardarSemana` no se llamó y ningún cuerpo contiene `detalle-interno-de-prueba` (RNF-04).
  · **Verifica:** `supabase/functions/semana/semana.test.ts` › «RF-31 · C6 · sin parámetros o con un fallo no guarda nada»
- **C7** · Dado los archivos nuevos · Cuando se corren estos comandos · Entonces:
  - `pnpm exec vitest run supabase/functions/_shared/observabilidad.test.ts` termina con código 0: la revisión de cada
    `index.ts` ya incluye `semana`, con `conObservabilidad(` y la importación de `../_shared/sentry.ts`;
  - `grep -c "crearRegistroJobs(" supabase/functions/semana/index.ts` imprime `1` o más;
  - `grep -n -A1 '^\[functions\.semana\]' supabase/config.toml` imprime la sección y, en la línea siguiente,
    `verify_jwt = false`;
  - `grep -nE "senales|evaluaciones_guardian|notificaciones|combinaciones|SUPABASE_SECRET_KEY|https?://" supabase/functions/semana/index.ts supabase/functions/semana/semana.ts`
    no imprime nada: no escribe señales ni avisa, y la URL sale de `SUPABASE_URL` del entorno;
  - `pnpm deno:check` termina con código 0 (incluye `supabase/functions/semana/index.ts`).

  · **Verifica:** esos comandos, con esa salida.

*CSV de eventos y variables de n8n-pruebas*
- **C8** · Dado `n8n/datos/README.md` · Cuando el test toma su primer bloque cercado ` ```csv ` y llama
  `parsearEventosMacro(bloque, '2099-01-01T00:00:00Z')` · Entonces:
  - la primera línea del bloque es exactamente `fecha_utc,pais,evento,impacto,fuente`;
  - el bloque trae al menos 3 líneas de datos y todas vuelven en `filas`, con `descartadas = 0`;
  - cada `fecha_utc` empieza con `2099-` y termina en `Z`, y cada `evento` termina en `(ejemplo)`;
  - toda fila con `impacto = 'alto'` tiene un `evento` que empieza con `FOMC`, `CPI` o `NFP`;
  - hay al menos una fila `BCE` con `impacto = 'medio'`.

  Además
  `grep -cE "eventos-macro-AAAA-QN\.csv|EVENTOS_MACRO_CSV_URL" n8n/datos/README.md` imprime `2` o más, y
  `ls n8n/datos/` muestra solo `README.md`.
  · **Verifica:** `scripts/n8n/semana.test.mjs` › «RF-31 · C8 · el ejemplo del formato se lee con parsearEventosMacro», y
  esos comandos.
- **C9** · Dado `infra/n8n/README.md` y los cinco JSON de `n8n/workflows/pruebas/RD-{notificar,watchdog,semana,informe,error}.json`
  · Cuando el test junta los nombres de `/\$env\.([A-Z][A-Z0-9_]*)/g` de los cinco JSON · Entonces:
  - cada nombre aparece en el README, más `N8N_ENCRYPTION_KEY`;
  - el README contiene `radar-n8n-pruebas`;
  - los pares `NOMBRE=valor` del README (regex ``/\b[A-Z][A-Z0-9_]+=[^\s`|]+/g``) son exactamente estos seis:
    `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`, `NODE_FUNCTION_ALLOW_BUILTIN=crypto`,
    `GENERIC_TIMEZONE=America/Santiago`, `EXECUTIONS_DATA_MAX_AGE=336`, `N8N_DIAGNOSTICS_ENABLED=false` y `PORT=5678`.
    Ningún secreto, URL ni correo lleva valor.

  `git diff --name-only origin/dev...HEAD -- 'infra/' ':(exclude).fabrica'` imprime solo `infra/n8n/README.md`.
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «RF-31 · C9 · infra/n8n/README.md nombra las variables que leen los
  workflows de pruebas», y ese comando.

*Lo que ya cumplía sigue igual*
- **C10** · Dado el cambio completo · Cuando se corren estos comandos · Entonces terminan con código 0:
  - `pnpm exec vitest run scripts/n8n`: incluye «RF-31 · C18 · el bloque rd-puro…», «RF-31 · C18 · el tramo
    rd-plantillas…», «RF-31 · C22 · RD-notificar usa el contrato de las RPC de RF-29» y los C1–C17 de la Tanda 2, sin cambios;
  - `pnpm exec vitest run packages/radar-core/src/radar/detectar.test.ts`;
  - `node --test scripts/producto/gate-paso-n8n.check.mjs`;
  - `pnpm portabilidad:check`.

  Además
  `git diff --stat origin/dev...HEAD -- scripts/n8n/notificar.mjs scripts/n8n/watchdog.mjs scripts/n8n/semana.mjs scripts/n8n/informe.mjs scripts/n8n/error.mjs scripts/producto/gate-paso.mjs n8n/workflows/pruebas/RD-semana.json n8n/workflows/pruebas/RD-informe.json n8n/workflows/pruebas/RD-error.json ':(exclude).fabrica'`
  sale vacío.
  · **Verifica:** esos comandos, con esa salida.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.**
  - Lo sube `n8n/workflows/prd/RD-watchdog.json` (`riesgo.reglas_proyecto` y skill `plataforma-automatizacion`: al llegar a
    `main` se aplica en producción).
  - Son medio `supabase/functions/semana/**` (lógica del radar en vivo) y `n8n/workflows/pruebas/RD-watchdog.json`.
  - `supabase/config.toml` no está en la tabla de `riesgo.mjs`. `packages/radar-core/src/radar/**`, los README y los
    tests son bajos.
  - La tanda ya sale alta y nunca entra con auto-merge.
- **Escrituras irreversibles:**
  - Al mergear a `dev`, `supabase-deploy.yml` despliega la función `semana` en `iapro-dev`. Desde ahí, cada `POST` con la
    clave del service role inserta una fila en `parametros_semana`. La llama solo `RD-semana`, que está `active: false` y no
    se importa sola a n8n-pruebas.
  - Si `RD-semana` corre dos veces el mismo domingo, quedan dos fotos de la misma semana. La tabla no tiene `UNIQUE` y
    §4.7 no pide migración; ninguna lógica lee `parametros_semana` (RF-23 P3).
  - El JSON de `prd/` llega a n8n-prd solo por Actions al llegar a `main`, y con `N8N_PRD_APLICAR_HABILITADO=true`. La
    copia del repo puede estar atrasada respecto de producción: antes de aplicarla hay que compararla con el workflow
    vigente en producción (aviso de CE4, va a «Pendientes» del PR).
  - Ningún test llama a Supabase, n8n, healthchecks ni Sentry reales (RT-08).
- **Seguridad:**
  - `semana` exige la clave del service role en tiempo constante (C5) y no devuelve texto de la base (C6).
  - Los README nombran variables sin valor secreto (C9).
  - `verify_jwt = false` es lo que pide RF-39 P2, porque la función valida la clave ella misma.
- **S1** · `RD-semana` manda en «Calcular semana» la credencial `RD-supabase-service`, con `Authorization: Bearer <clave
  del service role>`, igual que en sus demás nodos. Así llega a `semana` como a `guardian`. Fuente: `RD-semana.json:107-115`;
  `supabase/functions/guardian/guardian.ts:177-184`.
- **S2** · «Caída desde el máximo de capital» (Flujo A) es la del capital cerrado: parte de `capitalBase`
  (`parametros.contenido.capital.base_usd`, el mismo de `detectar`) y suma cada `resultado_usd` en orden de cierre. Es la
  misma cuenta con que la escalera elige su banda (`escalera.ts:70-73`). Las posiciones abiertas no cuentan. Fuente: Spec
  §4.2 Flujo A, RN-02, RN-39; `procesar.ts:203, 240-246`.
- **S3** · `semana` = el lunes siguiente a `ahora` en America/Santiago, la misma regla que `lunesYSemana` de
  `scripts/n8n/semana.mjs` (C9 de la Tanda 2: domingo 27-dic-2026 19:30 → `2026-12-28`). Así el email y la fila
  hablan de la misma semana. Fuente: Spec §4.2 Flujo A («Semana NN»), §6.3 (`semana (lunes, date)`).
- **S4** · El BCE va con `impacto = medio`: `detectar` solo veta con `impacto = 'alto'` (`procesar.ts:276`) y §7.6 dice que
  el BCE «se anota y no veta». El valor `medio` es el de la columna `impacto` que el lector ya acepta. Fuente: Spec §7.6,
  RN-34.
- **S5** · La variable de n8n que deja leer `$env` en los nodos se llama `N8N_BLOCK_ENV_ACCESS_IN_NODE` (`false` = permite),
  según la documentación de n8n. Si la versión fijada en Railway la nombra distinto, el constructor usa el nombre real, ajusta
  C9 y lo anota. Fuente: §4.6 RF-31 P7; Tanda 2 `01-spec-RF-31.md` S1 y P7.
- **S6** · `reconstruirEscalera` exportada con parámetro `{ capitalBase, cierres, llenados }`: `detectarSenal` la sigue
  llamando con su `EntradaDetectar`, que tiene esas tres claves. Ningún resultado de `detectar` cambia (C10). Fuente:
  `detectar.ts:154-162`; RNF-01.

## 7. Preguntas abiertas
- P1 · `estado_sistema()` no existe en `dev`. §4.6 (RF-31 P1, RF-35 P3, INT-1 P7) se la da a RF-35, que §4.7 deja fuera de esta
  tanda. Pero la guía de §4.7 pide a «RF-31, RF-37» «un problema una sola vez al día», y eso solo lo puede cumplir esa RPC.
  Esta spec la deja en los pendientes del PR (regla de §4.7), así que `RD-watchdog` queda sin con qué trabajar. ¿La construye
  una tarea aparte, o RF-31 en esta tanda con un pedido nuevo? · **Bloquea:** no (el resto de RF-31 no depende de ella) ·
  **Se resuelve con:** respuesta de Sergio; Spec §4.6 RF-35 P3, §4.7 «Fuera», §9.2.
- P2 · La línea «Sin narrativa este mes.» (§4.6 RF-31 P6) queda en RF-28 por la guía de §4.7 («el informe sin narrativa si
  Claude falla»). Hoy `plantillaInforme` dice «La narrativa de este mes no está disponible · Las métricas están en el
  dashboard del radar» (`scripts/n8n/plantillas.ts:276`). La spec de RF-28 tiene que incluirla en su SÍ; si no, la cierra
  INT-1 · **Bloquea:** no · **Se resuelve con:** spec de RF-28 de #152 (bloque 4) o INT-1 (§4.7).

## 8. Fuera de la Spec
- Renombrar el nodo «Cada 15 min 19-21 h y 19:45» para que diga el horario nuevo: la Spec no lo pide.
- Un `UNIQUE (semana)` en `parametros_semana` para que dos corridas del mismo domingo no dejen dos fotos: la Spec no lo pide
  y §4.7 limita los cambios de esquema a lo que §4.6 cambia.

---

<!-- 01-spec-RF-37.md -->
# Spec · tarea 152 · RF-37 · Ajustes de observabilidad tras §4.6 (gracias y aviso de healthchecks)

Estado: LISTA

- **Interfaz:** transversal (healthchecks.io y Edge Functions de IF-02, Flujo E) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 3/7 (guardián, notificaciones y n8n; con RF-24, RF-29 y RF-31)

## 1. Objetivo
RF-37 ya está en `dev` (Tanda 2). Aquí entra solo lo que cambian las respuestas de Spec §4.6 RF-37 P1–P5 y el horario
del watchdog de §9.2. El inventario de checks de healthchecks.io, que Sergio usa para crearlos, pasa a decir: 30 minutos
de gracia en `vencer_senales`, aviso por correo y no con alarma, y un cron del check de `RD-watchdog` que calza con el
nuevo horario de 19:30 a 21:00. Así ninguna noche llega un aviso falso. Lo demás de RF-37 ya cumple y no se toca.

## 2. Contexto (fuentes)
- **Spec §4.3 RF-37**: «healthchecks.io (un check por cron + keep-alive)». Listo cuando: «Un cron que no hace ping en su
  ventana genera aviso en healthchecks». El mapa no marca ⚠ en RF-37.
- **Spec §4.7**: fila «RF-31, RF-37» de la guía: «horario del watchdog (§9.2) y un problema una sola vez al día; pruebas
  de `scripts/n8n` en el gate; gracias de healthchecks de RF-37 P5; cron `refrescar_metricas`». Reglas de la tanda: solo
  la diferencia con `dev`; lo que ya cumple no se toca y sus pruebas siguen pasando.
- **Spec §4.6** (manda):
  - RF-37 · P1: el keep-alive va al mover `RD-despertador` a la instancia de pruebas, en una tarea aparte. En esta tanda
    no se toca.
  - RF-37 · P2: el cron `reintentar_notificaciones` queda sin check propio y sin escribir una fila por minuto.
  - RF-37 · P3: el cron de RF-28 se llama `refrescar_metricas` y escribe `jobs_runs` con ese nombre.
  - RF-37 · P4: `redactar` usa el envoltorio común y el Sentry de RF-37, sin registrar dos veces.
  - RF-37 · P5: las gracias sirven, con dos cambios: `vencer_senales` con 30 minutos de gracia, y healthchecks avisa por
    correo, no con alarma.
  - RF-31 · P4: manda el Flujo E: cada 15 minutos de 19:30 a 21:00 de Chile (§9.2).
  - RF-29 · P6 y RF-31 · P3: las pruebas de `scripts/n8n` en el paso `test` del gate son de RF-31, no de RF-37.
- **Spec §9.2** fila `RD-watchdog`: Schedule `30,45 19 * * 1-5`, `*/15 20 * * 1-5` y `0 21 * * 1-5` (America/Santiago),
  con ping a healthchecks.io. **§6.4**: `refrescar_metricas()` con pg_cron `0 6 1 * *`. **§12.2**: healthchecks.io, «un
  check por cron + keep-alive», `HEALTHCHECKS_PING_*`. **RNF-06**: healthchecks.io como testigo externo.
- **ADR-017** (lista «Guardián y avisos»: «horario del watchdog; gracias de healthchecks») · **ADR-003** (healthchecks
  solo recibe pings; el keep-alive llega con `RD-despertador`).
- Skills: `plataforma-automatizacion` (n8n no decide; nada de hosts ni secretos en un JSON), `plataforma-datos` (URL de
  ping solo en Vault o Doppler), `stack-app` (`node --test` para los `*.check.mjs` del producto, sin red).
- **Premisa medida (FA-48), código de `dev`:**
  - `infra/healthchecks/checks.json`: 6 checks. `vencer-senales` trae `gracia_min: 10`. `rd-watchdog` trae
    `cron: "*/15 19-21 * * 1-5"`, que espera pings a las 21:15, 21:30 y 21:45. Con el horario de §9.2, que termina a las
    21:00, ese check avisaría en falso cada día hábil. Ningún check dice por qué canal avisa.
  - `scripts/producto/healthchecks.check.mjs`: el caso «C19 · un check por cron con su ventana» compara el inventario
    con `ESPERADO` (`deepEqual`), así que todo cambio del JSON exige cambiar `ESPERADO`. `revisar(raiz)` y `SIN_CHECK`
    (`reintentar_notificaciones: 'P2'`, `RD-despertador: 'P1'`) no necesitan cambios.
  - `n8n/workflows/pruebas/RD-watchdog.json:15-16`: hoy dispara con `*/15 19-21 * * 1-5` y `45 19 * * 1-5`. El cambio
    al horario de §9.2 es de RF-31.
  - **Ya cumple, no se toca:**
    - P1: `RD-despertador.json` sin ping y en `SIN_CHECK`.
    - P2: `reintentar_notificaciones()` escribe `jobs_runs` solo si tocó filas (`0017_radar_notificaciones.sql:247,282`)
      y está en `SIN_CHECK`.
    - P3: el check `refrescar-metricas` ya existe, con `fuente`, `job` y `vault` `refrescar_metricas` y cron
      `0 6 1 * *` (§6.4). `ping_healthchecks()` de `0018` hace ping a cualquier `job` que tenga su clave en Vault. Ningún
      `cron.schedule('refrescar_metricas'` existe aún: lo crea RF-28.
    - P4: `supabase/functions/redactar/index.ts:34` usa `conObservabilidad` e `iniciarSentry('redactar')` sin
      `registrar`. `jobs_runs` lo escribe solo `redactarSenal` (`redactar.ts:107,123`). El caso «RF-37 · C9 · toda Edge
      Function lleva Sentry» ya recorre `redactar`.
    - Gate: `scripts/producto/gate-paso.mjs` ya suma `vitest run --dir scripts/n8n` (`gate-paso-n8n.check.mjs`).
- **Specs hermanas:** `01-spec-RF-24.md` deja «el envoltorio de observabilidad y Sentry (RF-37)» en su NO, sin pedir
  cambios. Esta spec tampoco los toca. Grep `→ #152` en `.fabrica/tareas/`: ninguna spec deja algo a RF-37. RF-28 y
  RF-31 de esta tanda aún no tienen spec. La base es la spec de RF-37 de la Tanda 2
  (`.fabrica/tareas/132/01-spec-RF-37.md`): sus C1–C24 siguen valiendo, salvo la tabla de su C19, que cambia aquí.
- Pedido: sin adjuntos. El issue trae «Respuestas», que remiten a §4.6 (aplicada arriba). Para RF-37 no trae nada propio.

## 3. Alcance
**SÍ**
- En `infra/healthchecks/checks.json`:
  - `vencer-senales` pasa a `gracia_min: 30` (§4.6 RF-37 P5).
  - Cada check trae una clave nueva, `aviso`, con el valor `"correo"` (§4.6 RF-37 P5: correo, no alarma) (S1).
  - `rd-watchdog` pasa a `cron: "*/15 20 * * 1-5"`, que calza dentro del horario de §9.2 (S2).
  - Lo demás queda igual: nombres, fuentes, jobs, zonas, variables, vault y las otras gracias.
- En `scripts/producto/healthchecks.check.mjs`:
  - `ESPERADO` con la tabla nueva, y un caso que exige `aviso: "correo"` en cada check.
  - Un caso que prueba que el cron `refrescar_metricas` de RF-28 queda cubierto por su check y que otro nombre no
    (§4.6 RF-37 P3).
  - `revisar(raiz)` y `SIN_CHECK` no cambian.

**NO**
- Crear el cron `refrescar_metricas`, la función `refrescar_metricas()` ni su fila de `jobs_runs` con
  `job = 'refrescar_metricas'` (→ #152 · RF-28 · Spec §4.6 RF-37 P3, «el cron de RF-28», y §4.7, fila RF-28; el issue lo
  pide con palabras en `issue.md:17`, «RF-28 se construye completa»). RF-28 aún no tiene spec: si su cron usa otro
  nombre, C2 lo hace fallar en el bloque 4.
- Cambiar el horario de `RD-watchdog.json` (pruebas o prd), `estado_sistema()` o el «un problema una sola vez al día»
  (→ #152 · RF-31 · Spec §4.6 RF-31 P4 y P5, y §4.7, fila «RF-31, RF-37»). RF-31 aún no tiene spec. El check de C1
  calza con el horario de hoy y con el de §9.2 (S2).
- Las pruebas de `scripts/n8n` en el gate (`gate-paso.mjs`): ya están, y según §4.6 RF-31 P3 son de RF-31.
- El keep-alive y `RD-despertador.json` (§4.6 RF-37 P1, tarea aparte). El check `reintentar_notificaciones` y su
  `jobs_runs` (§4.6 RF-37 P2: queda como está).
- `supabase/functions/_shared/**`, los `index.ts` de las Edge Functions, `redactar` (P4 ya cumple),
  `apps/dashboard/instrumentation.ts`, `apps/dashboard/lib/observabilidad.ts` y la migración `0018` (ni ninguna de
  `0001`–`0022`, §4.7).
- Una migración nueva: RF-37 no cambia el esquema. `ping_healthchecks()` ya sirve para `refrescar_metricas`.
- Crear o cambiar los checks en healthchecks.io, su integración de correo, o cargar URLs en Doppler o Vault: lo hace
  Sergio, y va a los pendientes del PR (§6). Ningún script llama a la API de healthchecks.io.
- Una prueba que compare el cron de cada check con el schedule de su workflow (no lo pide la Spec, ver §8).
- Dependencias nuevas, `package.json`, `.github/**`, `factory.config.json`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `infra/healthchecks/checks.json` | modificar | `gracia_min` 30 en `vencer-senales`, `aviso: "correo"` en los seis, cron `*/15 20 * * 1-5` en `rd-watchdog` |
| `scripts/producto/healthchecks.check.mjs` | modificar | `ESPERADO` nuevo y los casos de C1 y C2. `revisar` y `SIN_CHECK` sin cambios |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/152/` · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca `n8n/workflows/prd/**`).

**Del cambio.** Sin red. `node --test` corre sin dependencias. No hay pantalla, botón ni mutación: no aplican la Regla D ni
el mensaje canónico de la UI.

- **C1** · Dado `infra/healthchecks/checks.json` con este cambio · Cuando se lee y se compara · Entonces es un arreglo de
  exactamente 6 objetos. Cada uno trae exactamente las claves `nombre`, `fuente`, `job`, `cron`, `tz`, `gracia_min`, `aviso`,
  `variable` y `vault`, con estos valores, en este orden de filas:

  | nombre | fuente | job | cron | tz | gracia_min | aviso | variable | vault |
  |---|---|---|---|---|---|---|---|---|
  | `vencer-senales` | `vencer_senales` | `vencer_senales` | `*/15 * * * *` | `UTC` | 30 | `correo` | `HEALTHCHECKS_PING_VENCER_SENALES` | `healthchecks_vencer_senales` |
  | `guardian` | `lanzar_guardian_2110_utc`, `lanzar_guardian_2210_utc` | `guardian` | `10 17 * * 1-5` | `America/New_York` | 30 | `correo` | `HEALTHCHECKS_PING_GUARDIAN` | `healthchecks_guardian` |
  | `refrescar-metricas` | `refrescar_metricas` | `refrescar_metricas` | `0 6 1 * *` | `UTC` | 60 | `correo` | `HEALTHCHECKS_PING_REFRESCAR_METRICAS` | `healthchecks_refrescar_metricas` |
  | `rd-watchdog` | `RD-watchdog` | `null` | `*/15 20 * * 1-5` | `America/Santiago` | 10 | `correo` | `HEALTHCHECKS_PING_RD_WATCHDOG` | `null` |
  | `rd-semana` | `RD-semana` | `null` | `30 19 * * 0` | `America/Santiago` | 60 | `correo` | `HEALTHCHECKS_PING_RD_SEMANA` | `null` |
  | `rd-informe` | `RD-informe` | `null` | `0 7 1 * *` | `America/Santiago` | 1500 | `correo` | `HEALTHCHECKS_PING_RD_INFORME` | `null` |

  En cada fila con `job`, `vault` es `healthchecks_` + `job`. El texto del archivo no calza (sin distinguir mayúsculas)
  con `http`, `hc-ping`, `pushover`, `emergency` ni un UUID. El caso de la Tanda 2 «C19 · un check por cron con su
  ventana» compara contra esta misma tabla (`ESPERADO`) y pasa.
  · **Verifica:** `scripts/producto/healthchecks.check.mjs` › «RF-37 · C1 · 30 min de gracia en vencer_senales, aviso por correo y watchdog de 19:30 a 21:00»
- **C2** · Dado `revisar(raiz)`, exportada de `healthchecks.check.mjs`, y una carpeta temporal con una copia de
  `infra/healthchecks/checks.json` del repo · Cuando se agrega una migración
  `supabase/migrations/0099_x.sql` con `select cron.schedule('refrescar_metricas', '0 6 1 * *', $$select public.refrescar_metricas()$$);`
  y se corre `revisar` · Entonces devuelve `[]`. Con la misma migración pero con el nombre `'refrescar_metricas_mes'`,
  devuelve exactamente 1 problema, que contiene `refrescar_metricas_mes`. Y `revisar` sobre el repositorio devuelve `[]`.
  · **Verifica:** `scripts/producto/healthchecks.check.mjs` › «RF-37 · C2 · el cron refrescar_metricas de RF-28 tiene su check»
- **C3** · Dado la rama con esta RF · Cuando se corren estos comandos · Entonces:
  - `node --test scripts/producto/healthchecks.check.mjs` termina con código 0, con los casos de la Tanda 2 «C19 · un
    check por cron con su ventana» y «C20 · ningún cron sin su check», y los de C1 y C2;
  - `pnpm test:hooks` termina con código 0 y `node scripts/producto/test-hooks.mjs --lista` imprime una línea con
    `scripts/producto/healthchecks.check.mjs`;
  - `grep -c "reintentar_notificaciones: 'P2'" scripts/producto/healthchecks.check.mjs` y
    `grep -c "'RD-despertador': 'P1'" scripts/producto/healthchecks.check.mjs` imprimen `1` cada uno (P1 y P2 siguen sin
    check).
  · **Verifica:** esos comandos, con esa salida.
- **C4** · Dado lo que ya cumple (§4.6 RF-37 P1, P2 y P4) · Cuando se corren estos comandos · Entonces:
  - `grep -c "conObservabilidad(" supabase/functions/redactar/index.ts` imprime `1`, y
    `grep -cE "crearRegistroJobs|registrar:" supabase/functions/redactar/index.ts` imprime `0` (P4: un solo registro);
  - `pnpm exec vitest run supabase/functions/_shared/observabilidad.test.ts` termina con código 0, con el caso
    «RF-37 · C9 · toda Edge Function lleva Sentry»;
  - `git diff --stat origin/dev...HEAD -- supabase/functions/_shared/observabilidad.ts supabase/functions/_shared/sentry.ts supabase/functions/_shared/jobs.ts supabase/migrations/0018_radar_observabilidad.sql n8n/workflows/pruebas/RD-despertador.json ':(exclude).fabrica'`
    no imprime nada;
  - `grep -lE "cron\.schedule\('reintentar_notificaciones'|function public\.reintentar_notificaciones" supabase/migrations/*.sql`
    imprime solo `supabase/migrations/0017_radar_notificaciones.sql` (P2: ninguna migración nueva le cambia el cron ni el
    registro).
  · **Verifica:** esos comandos, con esa salida. Antes de Vitest en la nube: `test -d node_modules || pnpm install --frozen-lockfile`.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: bajo** para esta RF: `infra/healthchecks/**` y `scripts/producto/*.check.mjs` no están en
  el contrato de riesgo ni en `riesgo.reglas_proyecto`. Subiría a medio si tocara `n8n/workflows/pruebas/**` con un cambio
  de firma, y a alto si tocara una migración, `n8n/workflows/prd/**` o `infra/n8n/prd/**` (nada de eso entra aquí). La
  tanda ya sale alta por otros bloques y nunca entra con auto-merge.
- **Escrituras irreversibles:** ninguna. No hay migración ni escritura a la base o al orquestador. Ningún test llama a
  healthchecks.io (RT-08).
- **Seguridad:** las URL de ping son secretas. Siguen fuera del inventario (C1: sin `http`, `hc-ping` ni UUID) y fuera de
  toda migración.
- **Pendientes del PR para Sergio** (fuera de la nube; el repo solo deja el inventario):
  1. En healthchecks.io, poner la gracia de `vencer-senales` en 30 minutos.
  2. Cambiar el cron del check `rd-watchdog` a `*/15 20 * * 1-5` (America/Santiago) cuando RF-31 cambie el horario del
     workflow. Con el horario de hoy, el check viejo también sirve.
  3. Dejar los seis checks avisando por correo (integración Email), sin Pushover ni alarma.
- **S1** · `aviso: "correo"` es el lugar del repo donde queda la respuesta P5 («avisa por correo, no con alarma»). El
  inventario ya es lo que Sergio usa para crear los checks (Tanda 2, `01-spec-RF-37.md` §3), y el canal se configura en
  healthchecks.io, no en el código. Fuente: Spec §4.6 RF-37 P5.
- **S2** · healthchecks.io acepta un solo cron por check, y el horario de §9.2 necesita tres expresiones. Se elige
  `*/15 20 * * 1-5`, porque sus disparos (20:00, 20:15, 20:30 y 20:45) son a la vez del horario de §9.2 y del de hoy
  (`*/15 19-21`). Un ping a las 19:30, 19:45 o 21:00 llega antes de lo esperado y healthchecks lo acepta. Después del
  último ping, el siguiente esperado es al otro día hábil a las 20:00. Así no hay aviso falso, y si el watchdog no corre
  en la noche, healthchecks avisa a las 20:10 (gracia 10). Fuente: Spec §9.2 fila `RD-watchdog`, §4.6 RF-31 P4, §4.3
  RF-37 «Listo cuando».
- **S3** · El nombre `refrescar_metricas` y `job = 'refrescar_metricas'` en `jobs_runs` los pone RF-28 (§4.6 RF-37 P3).
  Si su spec usa otro, C2 y el caso «C20» fallan en el bloque 4, e INT-1 arregla el choque (§4.7).

## 7. Preguntas abiertas
Ninguna. §4.6 RF-37 P1–P5 cubre todo; el cron del check del watchdog es técnico (S2).

## 8. Fuera de la Spec
- Una prueba que compare el cron de cada check con el schedule de su workflow o de su `cron.schedule`: evitaría otro aviso
  falso como el de `rd-watchdog`, pero la Spec no la pide. Va como mejora en los pendientes del PR.
- El ping de falla inmediata (`/fail`) y las reglas de alerta de Sentry siguen fuera, igual que en la Tanda 2.
