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
