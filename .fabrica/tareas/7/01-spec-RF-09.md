# Spec · tarea 7 · RF-09 · Estrategias E1, E2 y E3 (bloque 4 de la tanda)

Estado: LISTA

- **Interfaz:** IF-01 (núcleo `radar-core`) · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 · **Tanda:** con llave `radar-tanda1-20261125`, bloque 4 (estrategias y estadística) junto con RF-08

## 1. Objetivo
`radar-core` gana las tres estrategias de la Spec: E1, E2 y E3. Son funciones puras que reciben velas cerradas y
devuelven señales (dirección, nivel de entrada, stop, objetivo), con los parámetros de `params.yaml` y nunca por activo.
Son las reglas que el backtest prueba y que después el radar va a operar sin cambios (Spec §1.5 reglas 2 y 3): la señal
la decide este código determinista. Las comprueban casos construidos con resultado conocido.

## 2. Contexto (fuentes)
- Spec §3.3 **RF-09**: requisito y «Listo cuando» (los casos construidos de RF-05 de cada estrategia; E2 sin ninguna
  lectura de volumen, comprobado con grep; E3 sin salida EMA50) · Spec §3.4 bloque 4.
- Spec §5.2 **RN-20** (E1), **RN-21** (E2), **RN-22** (E3), **RN-23** (lo que ninguna estrategia hace).
- Spec §5.1 **RN-06** (entrada: buy-stop o sell-stop en el máximo o mínimo del tramo ± 0,1 ATR) · **RN-07** (stop
  inicial: el más amplio entre el tramo y 1,5 × ATR(14); tope de 2,5 % del precio en índices y oro y de 1,2 % en
  EUR/USD, y si lo supera no se opera) · **RN-08** (objetivo 2R; en E3, la media de Bollinger con ≥ 1,0R) · **RN-11**
  (salida contra la EMA50 en E1 y E2, no en E3) · **RN-18** (indicadores con semilla Pine, los de RF-01).
- Spec §5.8 «Mirar el futuro»: la señal sale de la vela cerrada, el timeframe superior va desplazado una vela y hay un
  test de propiedad · Spec §10 **RNF-02** (determinismo) · Spec §11 **RT-01** (`radar-core` sin `node:*`, `npm:*` ni
  `jsr:*`, con imports relativos `.ts` y `deno check` sobre `src/mod.ts`) · Spec §2.3 **DE-02** y **DE-12** (TypeScript;
  tests con fixtures y sin red) · ADR-002.
- Respuestas del issue: «Motor (RF-05, RF-09)»: casos construidos con resultado conocido, escritos a mano en el fixture,
  sin que nadie revise gráficos. Y la última: «Si algo de la Spec no alcanza para decidir, toma el supuesto más
  conservador (el que no cambia ninguna regla de trading) y déjalo en los pendientes del PR». De ahí salen S1 a S13.
- En esta tanda con llave la fuente del requisito es la Spec. El plan `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md`,
  fila RF-09, no agrega criterios propios y dice que, si algo choca, manda la Spec.
- Specs hermanas de #7 que dejan trabajo a RF-09 o fijan formas que RF-09 usa:
  - `01-spec-RF-05.md` §3 NO: las reglas de la señal de E1, E2 y E3, el tope de stop RN-07 y la comprobación de que las
    velas de cada caso disparan su señal. Su S1 deja a RF-09 completar velas previas de calentamiento sin cambiar el
    resultado esperado. Su §3 SÍ define en `motor/tipos.ts` la `Vela` (`tiempoCierreUtc`, `open`, `high`, `low`,
    `close`, `cierreDiario`), la señal «con la forma de RF-09» y un `Instrumento` del motor (`clase`, `costo`, tasas…)
    sin tope de stop. Sus casos los corren C29 y C30 de `motor/casos.test.ts`.
  - `01-spec-RF-06.md` §3 NO: el objetivo de E3 en la media de Bollinger y la salida de E3 por 15 velas. Su
    `gestionarPosicion(e)` recibe `variante`, `estrategia`, `direccion`, `entrada`, `stopInicial`, `objetivo`, `velas`
    (`{ ts, open, high, low, close }`), `ema50`, `atr14`, `swapAcumuladoPrecio` y `costoIdaVueltaPrecio` (su §3 SÍ), y
    pide a RF-09 `alinearDiario` para la EMA50 diaria en 4h.
  - `01-spec-RF-02.md` §3 NO: el uso de los yaml por las estrategias, y deja a RF-09 las claves `e2.ema_extension`,
    `e3.ema` y `e3.rsi_periodo`. Su C5 fija las claves `e1.*`, `e2.*`, `e3.*`, `entrada.offset_atr`, `stop.*` y
    `objetivo.*` de `params.yaml`; su C8 (e), `stop_tope_pct` por activo; su C9, un comentario `RN-xx` en cada línea con
    número; su C11, el hash de `prereg.md` igual al de los archivos.
  - `01-spec-RF-01.md` §3 NO: el máximo y el mínimo de N velas y el rango de la vela. Su `mod.ts` y
    `fixtures/indicadores/spx.json` (300 velas) los usa C16 y C19.
- Código medido (FA-48): `packages/` no existe en la rama (Glob `packages/**/*.ts` vacío, 27-nov-2026). `radar-core` lo
  crean RF-01 y RF-02 (bloque 1), y `motor/` con `fixtures/casos/` lo crea RF-05 (bloque 3). Nada de RF-09 está hecho.
- Mapa: RF-09, RN-20, RN-21 y RN-22 sin ⚠. Hueco que el mapa no marca: RN-21 y RN-22 nombran períodos (EMA20 de E2,
  EMA50, EMA200 y RSI 14 de E3) que el C5 de RF-02 no pone en `params.yaml` (ver S11 y P6).

## 3. Alcance
**SÍ**
- Tipos de `src/estrategias/tipos.ts`:
  - `Vela` y `Senal` se importan de `../motor/tipos.ts` (RF-05 los define, la señal con esta forma). `estrategias/tipos.ts`
    no declara otro tipo con esos nombres ni con el nombre `Instrumento`, para que `mod.ts` no exporte dos tipos iguales.
  - `Senal = { estrategia: 'E1' | 'E2' | 'E3', indice, tiempoCierreUtc, direccion: 'largo' | 'corto', nivel, stop,
    objetivo, salidaEma50: boolean, salidaMaxVelas: number | null }`, con `indice` y `tiempoCierreUtc` de la vela de
    señal. Si a la `Senal` de RF-05 le falta un campo de esta lista, se agrega en `motor/tipos.ts` sin cambiar los que ya
    tiene (S13).
  - `InstrumentoEstrategia = { id: string, stopTopePct: number | null }` (de `stop_tope_pct` de `instruments.yaml`).
  - `Timeframe = '1d' | '4h'` y las series de entrada de cada `reglasEk`.
- Por estrategia, dos funciones puras:
  - `reglasEk(velas, series, params, instrumento[, timeframe])` aplica las reglas sobre series de indicadores ya
    calculadas.
  - `ek(velas, params, instrumento, timeframe[, velasDiarias])` calcula esas series con los indicadores de RF-01 y los
    períodos de `params`, y llama a `reglasEk`.
  - Las dos devuelven `Senal[]` en orden de vela y no modifican la entrada.
- **E1 (RN-20)**:
  - Tendencia en la vela de señal: cierre > EMA50 > EMA200 en largo, o cierre < EMA50 < EMA200 en corto.
  - Tramo: racha de 1 a `e1.tramo_max_velas` velas consecutivas que termina en la vela de señal. En largo cada vela
    tiene mínimo ≤ EMA20 y cierre ≥ EMA50; en corto, máximo ≥ EMA20 y cierre ≤ EMA50.
  - RSI(14) de la vela de señal dentro de `e1.rsi_largo` o `e1.rsi_corto`.
  - |cierre − EMA20| ≤ `e1.extension_atr` × ATR.
  - Entrada: máximo del tramo + `entrada.offset_atr` × ATR (en corto, mínimo del tramo − offset).
  - Stop: el más amplio entre el extremo opuesto del tramo y el nivel ∓ `stop.atr_mult` × ATR.
- **E2 (RN-21)**:
  - Tendencia: cierre > EMA200 (`e2.ema_tendencia`) en largo, o < en corto.
  - Ruptura: cierre > máximo de los `high` de las N velas anteriores (en corto, cierre < mínimo de los `low`), con
    N = `e2.ruptura_velas.1d` o `.4h` según el timeframe.
  - Expansión: rango (máximo − mínimo) ≥ `e2.expansion_atr` × ATR.
  - |cierre − EMA20| ≤ `e2.extension_atr` × ATR.
  - En 4h, la vela de señal cierra entre las horas de `e2.sesion_4h_utc`; `btcusdt` no lleva este filtro.
  - Entrada: máximo de la vela de señal + offset (en corto, mínimo − offset).
  - Stop: el más amplio entre el nivel roto y el nivel ∓ 1,5 ATR.
  - Ninguna lectura de volumen.
- **E3 (RN-22)**:
  - Vela de extremo j: RSI < `e3.rsi_sobreventa` y cierre < banda inferior de Bollinger (`e3.bollinger`); en corto, RSI
    > `e3.rsi_sobrecompra` y cierre > banda superior.
  - Vela de confirmación i = j + 1: su cierre queda dentro de la banda (inferior ≤ cierre ≤ superior). La señal sale en
    i.
  - Sin tendencia en i: |EMA50 − EMA200| < `e3.sin_tendencia_atr` × ATR diario, y |EMA50 − EMA50 de hace
    `e3.pendiente_ema50_velas` velas| < `e3.pendiente_ema50_atr` × ATR diario.
  - Entrada: máximo de las velas j e i + offset (en corto, mínimo − offset).
  - Stop: mínimo de j − 1,5 ATR (en corto, máximo de j + 1,5 ATR).
  - Objetivo: la media de Bollinger en i, solo si |objetivo − nivel| ≥ `objetivo.e3_min_r` × R; si no, no hay señal.
- Comunes a las tres:
  - R = |nivel − stop|. En E1 y E2, objetivo = nivel ± `objetivo.r` × R (RN-08).
  - Tope de RN-07: si |nivel − stop| ÷ nivel × 100 > `instrumento.stopTopePct`, no hay señal. Con `null`, no hay tope.
  - Sin señal mientras una serie que la regla usa no tiene valor (calentamiento: `NaN`).
  - `salidaEma50` es `true` en E1 y E2 y `false` en E3 (RN-11). `salidaMaxVelas` vale `e3.salida_velas` en E3 y `null`
    en E1 y E2 (RN-22).
- Funciones de apoyo en `src/estrategias/comun.ts`:
  - máximo y mínimo de las N velas anteriores.
  - `alinearDiario(tiemposCierre, velasDiarias, serie)`: a cada vela 4h le da el valor de la última vela diaria con
    cierre ≤ el cierre de la vela 4h, o `NaN` si no hay ninguna (S7).
- `params.yaml`: tres claves nuevas, con su cita en un comentario en la misma línea, que RN-21 y RN-22 nombran y RF-02
  no puso: `e2.ema_extension: 20`, `e3.ema: [50, 200]` y `e3.rsi_periodo: 14`. Después, `canonical_hash:` de
  `prereg.md` se regenera con `pnpm backtest prereg --solo-archivo` (S11).
- En los fixtures de RF-05 (`fixtures/casos/e1.json`, `e2.json`, `e3.json`) se pueden agregar velas de calentamiento
  anteriores, `timeframe`, `velasDiarias` y `stopTopePct`. Al anteponer k velas, `senal.indice` y todo índice de vela del
  caso suben en k; fechas, `direccion`, `nivel`, `stop`, `objetivo` y el resultado esperado (llenado, salida,
  `exit_reason`, `r_neto` o `saltada` con su motivo) no cambian. Si un caso no se puede alcanzar así, se reemplaza por
  otro del mismo tipo, con su resultado escrito a mano.
- Exportar desde `src/mod.ts`: `e1`, `e2`, `e3`, sus `reglasEk`, `alinearDiario`, `InstrumentoEstrategia` y los tipos de
  series.

**NO**
- Ejecutar la salida por tiempo de 15 velas de E3 dentro de la simulación. RF-09 la declara en `salidaMaxVelas`; la
  ejecuta `simular.ts` (→ #7 RF-05 · Spec §3.3 RF-05; está en su §3 SÍ: «En E3 (`salidaMaxVelas` = 15), 15 velas sin
  objetivo → cierre de la vela 15 (RN-22)»).
- Ejecutar la salida contra la EMA50, el BE y el trailing (→ #7 RF-06 · Spec §3.3 RF-06). RF-09 solo marca
  `salidaEma50`.
- Llenado de la orden, vencimiento a la vela siguiente, costos, tamaño, escalera y límites de portafolio y de clúster
  (→ #7 RF-05 · Spec §3.3). Veto macro y viernes sin entradas (→ #7 RF-07 · Spec §3.3).
- Cambiar los campos que RF-05 ya puso en `Vela`, `Senal` o en su `Instrumento` de `motor/tipos.ts`, o cualquier otro
  archivo de `motor/` (→ #7 RF-05 · Spec §3.3).
- Indicadores `sma`, `ema`, `rma`, `rsi`, `atr` y `bollinger`: se importan de RF-01 y no se reescriben (→ #7 RF-01 ·
  Spec §3.3).
- Leer `params.yaml` o `instruments.yaml` desde `radar-core` (RT-01). La lectura la hace `packages/backtest/src/config.ts`
  (→ #7 RF-02); armar las corridas por activo, timeframe y bloque, y pasar `stop_tope_pct` a `InstrumentoEstrategia`, es
  de la matriz (→ #7 RF-10 · Spec §3.3).
- Estadística y métricas (→ #7 RF-08, mismo bloque 4 · Spec §3.3).
- Cambiar en `params.yaml` cualquier valor que ya exista, o tocar `criteria.yaml`, `instruments.yaml` o el texto de
  `prereg.md` fuera de la línea `canonical_hash:`.
- Parámetros distintos por activo, volumen en cualquier estrategia, filtro de sesión en 1d, sesgo macro (RN-42, bloque
  `sesgo`) y reglas Fase 3 del guardián (RN-33).
- `pine/**`: el Pine solo se escribe para la estrategia que apruebe (Spec §5.2).
- Dependencias nuevas, `Date.now()`, azar, `process.env` o red en `src/estrategias/`. Tampoco se tocan los tests de
  bloques anteriores.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/estrategias/tipos.ts` | crear | `InstrumentoEstrategia`, `Timeframe`, series de entrada por estrategia; reexporta `Vela` y `Senal` de `motor/tipos.ts` |
| `packages/radar-core/src/estrategias/comun.ts` | crear | máximo y mínimo de N velas previas, objetivo en R, tope RN-07, `alinearDiario` |
| `packages/radar-core/src/estrategias/comun.test.ts` | crear | C15 (parte de `alinearDiario`) |
| `packages/radar-core/src/estrategias/e1.ts` | crear | `reglasE1`, `e1` (RN-20) |
| `packages/radar-core/src/estrategias/e1.test.ts` | crear | C1–C5, C16 (E1) |
| `packages/radar-core/src/estrategias/e2.ts` | crear | `reglasE2`, `e2` (RN-21) |
| `packages/radar-core/src/estrategias/e2.test.ts` | crear | C6–C10, C16 (E2) |
| `packages/radar-core/src/estrategias/e3.ts` | crear | `reglasE3`, `e3` (RN-22) |
| `packages/radar-core/src/estrategias/e3.test.ts` | crear | C11–C15, C16 (E3) |
| `packages/radar-core/src/estrategias/casos.test.ts` | crear | C18, C19 |
| `packages/radar-core/src/motor/tipos.ts` | modificar | solo si a `Senal` de RF-05 le falta un campo de §3 (S13); sin cambiar los existentes |
| `packages/radar-core/src/mod.ts` | modificar | exportar estrategias y tipos (el archivo lo crea RF-01) |
| `packages/radar-core/fixtures/casos/e1.json` | modificar | calentamiento y campos de C18 (el archivo lo crea RF-05) |
| `packages/radar-core/fixtures/casos/e2.json` | modificar | ídem |
| `packages/radar-core/fixtures/casos/e3.json` | modificar | ídem (con `velasDiarias` si un caso es 4h) |
| `packages/backtest/config/params.yaml` | modificar | solo agregar `e2.ema_extension`, `e3.ema`, `e3.rsi_periodo` con su cita (S11) |
| `packages/backtest/config/prereg.md` | modificar | solo la línea `canonical_hash:` regenerada |
| `packages/backtest/src/estrategias.test.ts` | crear | C17 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Convenciones**
- `P` = los parámetros de RF-02 C5 más las tres claves de S11. «P con X» = una copia de P con solo ese cambio, hecha
  dentro del test.
- Velas en formato O/H/L/C. Las velas diarias cierran a las 21:00Z de fechas consecutivas desde el 2025-01-06, salvo que
  el criterio diga otra cosa.
- Instrumento `spx` = `{ id: 'spx', stopTopePct: 2.5 }`.
- Las series de indicadores se dan escritas en el test, vela por vela; un valor único significa el mismo en todas las
  velas.
- Tolerancia de 1e-9 en precios.
- «Sin señal» = `[]`.

*E1 · Pullback en tendencia (RN-20, RN-06, RN-07, RN-08)*
- **C1** · Dado:
  - series EMA20 100, EMA50 98, EMA200 95 y ATR 1.
  - velas 0 · 101/101,8/100,6/101,5 (RSI 62) · 1 · 101,5/101,6/99,8/100,2 (RSI 52) · 2 · 100,2/100,9/99,6/100,4 (RSI 48).

  Cuando se llama `reglasE1(velas, series, P, spx)` · Entonces devuelve dos señales largas:
  - `indice` 1: `nivel` 101,7, `stop` 99,8, `objetivo` 105,5.
  - `indice` 2: `nivel` 101,7, `stop` 99,6, `objetivo` 105,9.

  Ambas con `estrategia` `E1`, `salidaEma50` `true` y `salidaMaxVelas` `null`. La vela 2 cierra un tramo de 2 velas.
  · **Verifica:** `packages/radar-core/src/estrategias/e1.test.ts` › «C1 · E1 largo: tramo, nivel, stop y objetivo 2R»
- **C2** · Dado:
  - series EMA20 100, EMA50 102, EMA200 105 y ATR 1.
  - velas 0 · 99/99,4/98,2/98,5 (RSI 38) · 1 · 98,5/100,2/98,4/99,8 (RSI 50).

  Cuando se llama `reglasE1` · Entonces devuelve una sola señal corta: `indice` 1, `nivel` 98,3, `stop` 100,2 y
  `objetivo` 94,5.
  · **Verifica:** `packages/radar-core/src/estrategias/e1.test.ts` › «C2 · E1 corto»
- **C3** · Dado el caso de C1 · Cuando se cambia una sola cosa por vez · Entonces:
  - (a) RSI de la vela 1 = 56: no hay señal en 1 y la de 2 queda igual que en C1.
  - (b) RSI de la vela 1 = 55: la señal en 1 existe (el rango es inclusivo).
  - (c) EMA200 = 99 en todas las velas: sin señal.
  - (d) ATR de la vela 1 = 0,15: no hay señal en 1, porque |100,2 − 100| > 0,15.
  - (e) EMA200 de la vela 1 = `NaN`: no hay señal en 1.

  · **Verifica:** `packages/radar-core/src/estrategias/e1.test.ts` › «C3 · E1 sin señal si falla una condición»
- **C4** · Dado las series de C1, la vela 0 de C1 y, de la 1 a la 7, siete velas iguales a 101,5/101,6/99,8/100,2 con RSI
  50 · Cuando se llama `reglasE1` · Entonces hay señales largas en los índices 1 a 5 y ninguna en 6 ni en 7 (el tramo
  supera `e1.tramo_max_velas` = 5).
  · **Verifica:** `packages/radar-core/src/estrategias/e1.test.ts` › «C4 · tramo de más de 5 velas no da señal»
- **C5** · Dado el caso de C1 · Cuando el instrumento es `{ id: 'eurusd', stopTopePct: 1.2 }` y, en otro caso,
  `{ id: 'btcusdt', stopTopePct: null }` · Entonces:
  - con 1,2 no hay ninguna señal: 1,9 ÷ 101,7 = 1,87 % y 2,1 ÷ 101,7 = 2,06 %, ambos sobre 1,2 %.
  - con `null` salen las mismas dos señales de C1.

  · **Verifica:** `packages/radar-core/src/estrategias/e1.test.ts` › «C5 · tope de stop RN-07»

*E2 · Ruptura con expansión de rango (RN-21)*
- **C6** · Dado P con `e2.ruptura_velas.1d` = 3, timeframe `1d`, series EMA200 90, EMA20 100 y ATR 1, y las velas:
  0 · 99/100/98,5/99,5 · 1 · 99,5/100,5/99/100 · 2 · 100/100,8/99,5/100,2 · 3 · 100,2/102/100,1/101,5.

  Cuando se llama `reglasE2(velas, series, P, spx, '1d')` · Entonces devuelve una sola señal larga: `indice` 3, `nivel`
  102,1, `stop` 100,6 (gana 1,5 ATR sobre el nivel roto 100,8), `objetivo` 105,1, `salidaEma50` `true` y
  `salidaMaxVelas` `null`.

  Y con ATR 0,5 y EMA20 101 en la vela 3, la señal tiene `nivel` 102,05, `stop` 100,8 (gana el nivel roto) y `objetivo`
  104,55.
  · **Verifica:** `packages/radar-core/src/estrategias/e2.test.ts` › «C6 · E2 largo: ruptura, nivel, stop más amplio»
- **C7** · Dado P con `e2.ruptura_velas.1d` = 3, series EMA200 110, EMA20 100 y ATR 1, y las velas:
  0 · 101/101,5/100/100,5 · 1 · 100,5/101/99,5/100 · 2 · 100/100,5/99,2/99,8 · 3 · 99,8/99,9/98/98,5.

  Cuando se llama `reglasE2` en `1d` · Entonces devuelve una sola señal corta: `indice` 3, `nivel` 97,9, `stop` 99,4 y
  `objetivo` 94,9.
  · **Verifica:** `packages/radar-core/src/estrategias/e2.test.ts` › «C7 · E2 corto»
- **C8** · Dado el caso de C6 (con ATR 1) · Cuando se cambia una sola cosa de la vela 3 · Entonces no hay señal en
  ninguno de estos casos:
  - (a) H 101,6 y L 100,5: el rango 1,1 queda bajo 1,2 ATR.
  - (b) EMA20 99,4: |101,5 − 99,4| = 2,1 > 2 ATR.
  - (c) EMA200 102.
  - (d) cierre 100,8, igual al máximo previo: la ruptura es estricta.

  · **Verifica:** `packages/radar-core/src/estrategias/e2.test.ts` › «C8 · E2 sin señal si falla una condición»
- **C9** · Dado el caso de C6 con timeframe `4h` y P con `e2.ruptura_velas` = `{ 1d: 3, 4h: 3 }` · Cuando la vela 3
  cierra a las 23:00Z o a las 21:00Z · Entonces:
  - a las 23:00Z con `spx`: sin señal.
  - a las 23:00Z con `{ id: 'btcusdt', stopTopePct: null }`: la misma señal de C6.
  - a las 21:00Z con `spx`: la misma señal de C6.

  Y con P con `e2.ruptura_velas` = `{ 1d: 3, 4h: 5 }`: en `4h` no hay señal y en `1d` sí.
  · **Verifica:** `packages/radar-core/src/estrategias/e2.test.ts` › «C9 · E2 en 4h: sesión UTC, BTC sin filtro y N de 4h»
- **C10** · Dado el caso de C6 · Cuando se agrega a cada vela un campo `volume` con valores 0, 1e9, `NaN` y 5, o se
  quita el campo · Entonces la salida de `reglasE2` y de `e2` es idéntica en todos los casos. Y
  `grep -niE "volum" packages/radar-core/src/estrategias/e2.ts` no imprime nada.
  · **Verifica:** `packages/radar-core/src/estrategias/e2.test.ts` › «C10 · E2 no lee volumen», y el grep, con salida
  vacía

*E3 · Reversión en rango (RN-22)*
- **C11** · Dado P con `e3.pendiente_ema50_velas` = 2, timeframe `1d`, series EMA50 100, EMA200 100,3, ATR 0,5 y ATR
  diario 0,5, y las velas:

  | Vela | O/H/L/C | RSI | Bollinger inferior/media/superior |
  |---|---|---|---|
  | 0 | 100/100,4/99,6/100 | 50 | 98,6/100/101,4 |
  | 1 | 100/100,1/99,4/99,5 | 42 | 98,6/100/101,4 |
  | 2 (extremo) | 98,9/99/98,2/98,4 | 25 | 98,6/100/101,4 |
  | 3 (confirmación) | 98,5/98,9/98,3/98,7 | 32 | 98,5/103/107,5 |

  Cuando se llama `reglasE3(velas, series, P, spx)` · Entonces devuelve una sola señal larga: `indice` 3, `nivel` 99,05,
  `stop` 97,45, `objetivo` 103, `estrategia` `E3`, `salidaEma50` `false` y `salidaMaxVelas` 15.
  · **Verifica:** `packages/radar-core/src/estrategias/e3.test.ts` › «C11 · E3 largo: extremo, confirmación, objetivo en la media»
- **C12** · Dado P con `e3.pendiente_ema50_velas` = 2, series EMA50 100, EMA200 99,7, ATR 0,5 y ATR diario 0,5, y las
  velas:

  | Vela | O/H/L/C | RSI | Bollinger inferior/media/superior |
  |---|---|---|---|
  | 0 | 100/100,4/99,6/100 | 50 | 98,6/100/101,4 |
  | 1 | 100/100,6/99,9/100,5 | 58 | 98,6/100/101,4 |
  | 2 | 101,1/101,8/101/101,6 | 75 | 98,6/100/101,4 |
  | 3 | 101,5/101,7/101,1/101,3 | 68 | 92,5/97/101,5 |

  Cuando se llama `reglasE3` · Entonces devuelve una sola señal corta: `indice` 3, `nivel` 100,95, `stop` 102,55 y
  `objetivo` 97.
  · **Verifica:** `packages/radar-core/src/estrategias/e3.test.ts` › «C12 · E3 corto»
- **C13** · Dado el caso de C11 · Cuando se cambia una sola cosa por vez · Entonces:
  - (a) media de Bollinger de la vela 3 = 100,6 (distancia 1,55 < 1R = 1,6): sin señal.
  - (b) esa media = 100,7: la señal sale con `objetivo` 100,7.
  - (c) EMA200 101 en la vela 3: sin señal.
  - (d) EMA50 de la vela 1 = 99,7 (pendiente 0,3 ≥ 0,25): sin señal.
  - (e) cierre de la vela 3 = 98,45, bajo la banda inferior: sin señal.
  - (f) RSI de la vela 2 = 30: sin señal.
  - (g) P sin cambiar (`e3.pendiente_ema50_velas` = 10): sin señal, porque la EMA50 de hace 10 velas no existe.

  · **Verifica:** `packages/radar-core/src/estrategias/e3.test.ts` › «C13 · E3 sin señal si falla una condición»
- **C14** · Dado la señal de C11 · Cuando se pasa a `gestionarPosicion` (RF-06) con:
  - `variante` `sin_be`, `estrategia` = `senal.estrategia`, y `direccion`, `entrada` (= `nivel`), `stopInicial` (=
    `stop`) y `objetivo` de la señal.
  - `velas` con la forma de entrada de RF-06 (`ts`, `open`, `high`, `low`, `close`): 2025-01-10T21:00Z 99/99,3/98,9/99,2
    y 2025-01-13T21:00Z 99,2/99,6/98,8/99.
  - `ema50` [100, 100], `atr14` [0,5, 0,5], `swapAcumuladoPrecio` [0, 0] y `costoIdaVueltaPrecio` 0,2.

  Entonces `motivo` es `abierta`, y la misma llamada con `estrategia` `E1` da `motivo` `ema50`. Además, en las salidas de
  C1, C2, C6 y C7 todas las señales traen `salidaEma50` `true` y `salidaMaxVelas` `null` (RN-11, RN-22).
  · **Verifica:** `packages/radar-core/src/estrategias/e3.test.ts` › «C14 · E3 sin salida EMA50»
- **C15** · Dado velas diarias que cierran el 2025-01-14T21:00Z (ATR 5) y el 2025-01-15T21:00Z (ATR 7) · Cuando se llama
  `alinearDiario` con los cierres 4h 2025-01-14T17:00Z, 2025-01-15T13:00Z, 2025-01-15T21:00Z y 2025-01-16T01:00Z ·
  Entonces devuelve `[NaN, 5, 7, 7]`.

  Y en el caso de C11 con timeframe `4h`, ATR del timeframe 0,5 y ATR diario 0,2 no hay señal, porque 0,3 no es < 0,2.
  Con ATR diario 0,5 sale la señal de C11, con el mismo `stop` 97,45, calculado con el ATR del timeframe.
  · **Verifica:** `packages/radar-core/src/estrategias/comun.test.ts` › «C15 · alinearDiario sin mirar el futuro» y
  `e3.test.ts` › «C15 · E3 en 4h usa el ATR diario para el filtro de tendencia»

*Parámetros desde `params.yaml`, nunca por activo*
- **C16** · Dado las 300 velas de `packages/radar-core/fixtures/indicadores/spx.json` (RF-01) · Cuando se llama cada
  `ek` con P cambiado así:
  - `e1.ema` = [10, 30, 100], `e1.rsi_periodo` = 7 y `stop.atr_periodo` = 10.
  - `e2.ema_tendencia` = 100 y `e2.ema_extension` = 10.
  - `e3.ema` = [30, 100], `e3.rsi_periodo` = 7 y `e3.bollinger` = { periodo: 10, desvios: 1,5 }.

  Entonces cada salida es idéntica a la de su `reglasEk` con las series calculadas directamente con las funciones de
  RF-01 y esos períodos (en `1d`, ATR diario = ATR).
  · **Verifica:** `e1.test.ts`, `e2.test.ts` y `e3.test.ts` de `packages/radar-core/src/estrategias/` › «C16 · ek usa los
  períodos de params»
- **C17** · Dado `packages/backtest/config/params.yaml` leído con `config.ts` (RF-02) · Cuando el test lee las claves
  nuevas y llama `e1`, `e2` y `e3` sobre las velas de `fixtures/indicadores/spx.json` con `params` del yaml y con el
  objeto P escrito a mano · Entonces:
  - las claves valen `e2.ema_extension` 20, `e3.ema` [50, 200] y `e3.rsi_periodo` 14, y cada una de esas líneas del yaml
    trae un comentario con `RN-21` o `RN-22`.
  - las salidas con los dos objetos son idénticas.
  - `pnpm backtest prereg --solo-archivo && git diff --exit-code -- packages/backtest/config/prereg.md ':(exclude).fabrica'`
    sale con código 0: el hash de `prereg.md` es el de los archivos con las claves nuevas.

  · **Verifica:** `packages/backtest/src/estrategias.test.ts` › «C17 · params.yaml alimenta las estrategias», y el
  comando
- **C18** · Dado cada caso de `packages/radar-core/fixtures/casos/e1.json`, `e2.json` y `e3.json` (≥ 5 por archivo, con
  los 5 tipos de RF-05) · Cuando `casos.test.ts` llama la estrategia del archivo con P, las velas del caso, su
  instrumento como `{ id, stopTopePct }`, su `timeframe` (por defecto `1d`) y sus `velasDiarias` si las trae · Entonces:
  - la primera señal que devuelve tiene `indice` y `tiempoCierreUtc` de la vela de señal del caso, y `direccion`,
    `nivel`, `stop` y `objetivo` iguales a los de `senal` del caso, con tolerancia 1e-6.
  - el caso trae ≥ 200 velas antes de la vela de señal.
  - los tests C29 y C30 de RF-05 (`packages/radar-core/src/motor/casos.test.ts`) siguen en verde.

  · **Respuesta:** issue §Respuestas «Motor (RF-05, RF-09)»
  · **Verifica:** `packages/radar-core/src/estrategias/casos.test.ts` › «C18 · <estrategia> reproduce los casos construidos de RF-05», y `pnpm --filter radar-core test`, con código 0
- **C19** · Dado las velas de cada caso de C18 y las 300 de `fixtures/indicadores/spx.json` · Cuando, para cada k desde 0
  hasta la última vela, se llama la estrategia con `velas[0..k]` · Entonces las señales con `indice` ≤ k de la serie
  completa son idénticas a las de la serie cortada. Y reemplazar todas las velas posteriores a k por 50/50/50/50 no
  cambia esas señales (Spec §5.8, sin mirar el futuro).
  · **Verifica:** `packages/radar-core/src/estrategias/casos.test.ts` › «C19 · sin mirar el futuro»
- **C20** · Dado los cinco archivos de código de §4 en `packages/radar-core/src/estrategias/` (`tipos.ts`, `comun.ts`,
  `e1.ts`, `e2.ts` y `e3.ts`) · Cuando se corren los dos comandos siguientes, que nombran cada archivo (sin `-r`) y
  excluyen los informes de la tarea · Entonces:
  - `grep -nwE --exclude-dir=.fabrica "spx|ndx|xauusd|eurusd|dax|usdjpy|ethusdt|xagusd" packages/radar-core/src/estrategias/tipos.ts packages/radar-core/src/estrategias/comun.ts packages/radar-core/src/estrategias/e1.ts packages/radar-core/src/estrategias/e2.ts packages/radar-core/src/estrategias/e3.ts`
    no imprime nada.
  - `grep -ln --exclude-dir=.fabrica "btcusdt" packages/radar-core/src/estrategias/tipos.ts packages/radar-core/src/estrategias/comun.ts packages/radar-core/src/estrategias/e1.ts packages/radar-core/src/estrategias/e2.ts packages/radar-core/src/estrategias/e3.ts`
    imprime solo `packages/radar-core/src/estrategias/e2.ts` (la excepción de sesión que RN-21 nombra).

  · **Verifica:** los dos greps (RF-09 «nunca por activo» y RN-23). No son vitest: miden texto del código fuente.
- **C21** · Dado los mismos cinco archivos de C20 y `packages/radar-core/src/mod.ts` · Cuando se corren los cinco
  comandos siguientes · Entonces:
  - `grep -nE --exclude-dir=.fabrica "from ['\"](node|npm|jsr):|Date\.now|Math\.random|new Date\(\)|process\.env" packages/radar-core/src/estrategias/tipos.ts packages/radar-core/src/estrategias/comun.ts packages/radar-core/src/estrategias/e1.ts packages/radar-core/src/estrategias/e2.ts packages/radar-core/src/estrategias/e3.ts`
    no imprime nada.
  - `grep -nE "(type|interface) (Vela|Senal|Instrumento)\b" packages/radar-core/src/estrategias/tipos.ts` no imprime
    nada: esos tipos vienen de `motor/tipos.ts`.
  - `grep -cE "e1|e2|e3|alinearDiario" packages/radar-core/src/mod.ts` da ≥ 1.
  - `pnpm typecheck` y `pnpm deno:check` terminan con código 0: `mod.ts` no exporta dos miembros con el mismo nombre
    (RT-01, RNF-02).

  · **Verifica:** los cinco comandos. No son vitest: miden importaciones, tipos y el chequeo de Deno sobre `src/mod.ts`.

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. RF-09 no escribe en Supabase ni en n8n; es código puro, fixtures y un archivo de
  configuración del repo.
- **Riesgo de producto:** lo que se programe aquí es la señal que el radar va a operar (§1.5 reglas 2 y 3). Un supuesto
  mal tomado entre S1 y S10 cambia las operaciones de toda la matriz. Por eso todos van a los pendientes del PR para que
  Sergio los vea antes de mergear, porque el merge firma el pre-registro.
- **Riesgo del pre-registro:** C17 agrega 3 claves a `params.yaml` y cambia el hash de `prereg.md`. Eso está permitido
  porque el PR aún no se mergea y la firma es el merge (Respuesta «Pre-registro (RF-02)»). Ningún valor existente
  cambia (§3 NO). RF-02 C9 (comentario con cita en cada línea con número) y C11 (hash igual a los archivos) siguen en
  verde si el constructor cumple C17.
- **Riesgo de coordinación (bloque 3 → 4):** RF-05 define `Vela`, `Senal` e `Instrumento` en `motor/tipos.ts`; esta
  RF los reusa y usa `InstrumentoEstrategia` para no chocar en `mod.ts` (C21). Los fixtures de RF-05 cambian de índices
  al anteponer calentamiento, no de resultado (§3 SÍ y C18).
- **Nivel esperado: alto.**
  - Lo sube `packages/backtest/config/**` (`riesgo.reglas_proyecto`, alto).
  - `packages/radar-core/src/estrategias/**` sola sería **medio** (excepto tests); `motor/tipos.ts` (S13) también es
    **medio** (`packages/radar-core/src/motor/**`).
  - La tanda completa ya es alta por otros bloques.
  - Si el responsable decide no tocar `params.yaml` (P6), este bloque bajaría a medio.
- **Comandos de C10, C17, C20 y C21:** no los corrí al escribir la spec, porque `packages/` aún no existe (lo crean los
  bloques 1 y 3). El auditor los corre sobre la rama. Los greps de C20 y C21 nombran archivo por archivo (sin `-r`) y
  llevan `--exclude-dir=.fabrica`, para no leer los informes de la tarea (FA-137).
- **Supuestos** (todos van a los pendientes del PR, según la Respuesta «Si algo de la Spec no alcanza…»):
  - S1 · El «tramo» de RN-06 en E2 es la vela de ruptura, y en E3 son las velas de extremo y de confirmación. Para el
    largo se toma el máximo de las dos, que da una entrada más alta y es la lectura pesimista. RN-21 y RN-22 no tienen
    fila «Entrada». Ver P1.
  - S2 · En el stop, «1,5 ATR» se mide desde el nivel de entrada y «el más amplio» es el más lejano del nivel (RN-07). En
    E3 el stop es el que fija RN-22, sin la alternativa de 1,5 ATR desde el nivel. En E2, «bajo el nivel roto» = el
    nivel roto mismo, sin margen extra.
  - S3 · Todo «ATR» de las estrategias es el ATR(14) de RN-07 (`stop.atr_periodo`) en la vela de señal. En E3, el filtro
    de tendencia usa el ATR diario (S7).
  - S4 · El tramo de E1 es la racha máxima de velas consecutivas que cumplen la condición y termina en la vela de señal.
    Si supera `e1.tramo_max_velas`, no hay señal. Tendencia, RSI y extensión se miden en la vela de señal. Sale una señal
    por cada vela que cumple: la validez de la orden por una vela (RN-06) y los límites son del motor (RF-05).
  - S5 · Bordes inclusivos: rangos de RSI de E1, extensión (≤), expansión (≥), sesión 07:00–21:00 y objetivo de E3
    (≥ 1R). Bordes estrictos: tendencia, ruptura, RSI < 30 y > 70, «sin tendencia» (<) y el tope de RN-07 (no se opera
    solo si lo supera).
  - S6 · El «máximo de las últimas 20 velas» de RN-21 son los `high` de las N velas anteriores a la de señal (sin ella).
    El «nivel roto» es ese máximo.
  - S7 · En E3 el filtro de tendencia se mide en la vela de confirmación. En 4h, EMA50 y EMA200 son del 4h y el ATR es
    el diario (RN-22 «ATR(14) diario»), tomado de la última vela diaria cerrada (§5.8 «timeframe superior desplazado»).
    La pendiente usa el mismo ATR diario. El ATR del nivel y del stop es el del timeframe propio. Ver P2.
  - S8 · El objetivo de E3 es la media de Bollinger en la vela de señal y queda fijo, coherente con RF-05 («precio fijo
    de la señal») y RF-06 («objetivo como número fijo»). Ver P5.
  - S9 · El tope de RN-07 se mide como |nivel − stop| ÷ nivel. Un instrumento con `stop_tope_pct` `null` (BTC y los no
    vistos, RF-02 C8 (j)) va sin tope, porque RN-07 solo da tope a índices, oro y EUR/USD. Ver P4.
  - S10 · Del filtro de sesión de 4h queda exento solo `btcusdt`, como dice RN-21 al pie de la letra. ETH (no visto) lo
    lleva. Ver P3.
  - S11 · RN-21 nombra la EMA20 de E2 y RN-22 nombra EMA50, EMA200 y RSI 14 de E3, pero el C5 de RF-02 no los pone en
    `params.yaml`. Se agregan `e2.ema_extension: 20 # RN-21`, `e3.ema: [50, 200] # RN-22` y `e3.rsi_periodo: 14 # RN-22`.
    No se inventa ningún valor: son los de la Spec. RF-02 §3 NO lo deja a esta RF. Ver P6.
  - S12 · La salida de 15 velas de E3 viaja en `salidaMaxVelas`; la ejecuta `simular.ts` de RF-05 (su S13 la combina
    con RN-10).
  - S13 · `Senal` es una sola: la de `motor/tipos.ts` (RF-05 §3 SÍ, «la señal con la forma de RF-09»). Si al construir el
    bloque 4 le falta un campo de la lista de §3, se agrega allí sin tocar los demás; no se crea una segunda señal en
    `estrategias/`. Es técnico, no de producto: no va a los pendientes.

## 7. Preguntas abiertas
Todas tienen supuesto y ninguna bloquea (Respuesta del issue: «toma el supuesto más conservador… y déjalo en los
pendientes del PR»). Son para Sergio, en la lista de pendientes del PR.
- P1 · ¿Dónde va la orden de entrada de E2 y E3, que no tienen fila «Entrada» en RN-21 y RN-22? Se toma: E2 en el
  máximo o mínimo de la vela de ruptura ± 0,1 ATR; E3 en el máximo o mínimo de las velas de extremo y confirmación
  ± 0,1 ATR · **Bloquea:** no (S1) · **Se resuelve con:** Spec §5.1 RN-06 · §5.2 RN-21, RN-22
- P2 · En E3 en 4h, ¿«ATR(14) diario» significa el ATR de las velas diarias también para la pendiente de la EMA50, y las
  EMA son del 4h? · **Bloquea:** no (S7) · **Se resuelve con:** Spec §5.2 RN-22 · §5.8
- P3 · ¿ETH/USDT (no visto) también queda sin filtro de sesión en 4h, como BTC? · **Bloquea:** no (S10) · **Se resuelve
  con:** Spec §5.2 RN-21
- P4 · ¿BTC y los activos no vistos operan sin tope de stop, porque RN-07 solo lo da para índices, oro y EUR/USD?
  · **Bloquea:** no (S9) · **Se resuelve con:** Spec §5.1 RN-07
- P5 · El objetivo de E3 (media de Bollinger), ¿queda fijo al valor de la vela de señal o sigue a la media mientras la
  posición está abierta? · **Bloquea:** no (S8) · **Se resuelve con:** Spec §5.1 RN-08 · §5.2 RN-22
- P6 (para RF-02 e INT-1) · El C5 de RF-02 no lista la EMA20 de E2 ni la EMA50, EMA200 y RSI 14 de E3; esta spec los
  agrega a `params.yaml` en el bloque 4 y regenera el hash (RF-02 §3 NO ya se lo deja). Si se prefiere, RF-02 los puede
  traer desde el bloque 1 y esta RF solo los lee · **Bloquea:** no (S11) · **Se resuelve con:** Spec §5.2 RN-21, RN-22 ·
  `01-spec-RF-02.md` C5

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-09 tal como está en la Spec §3.3. Los huecos de detalle quedan como S1 a
  S13 y P1 a P6, sin reglas de trading nuevas.
