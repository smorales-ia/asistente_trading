# Spec · bloque 5/7 · Pine y paridad (tarea 152)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-30 · C1». -->

- **Bloque:** 5/7 · **RF:** RF-30 · **Base:** no

---

<!-- 01-spec-RF-30.md -->
# Spec · tarea 152 · RF-30 · Paridad del Pine en dos partes (bloque 5 de la Tanda 3)

Estado: LISTA

- **Interfaz:** IF-02 (transversal: TradingView y CLI del producto) · **Tipo:** feat · **Scope:** radar · **Issue:** #152

## 1. Objetivo
`pnpm radar paridad --pine <csv>` deja de comparar los indicadores del Pine con la serie del backtest. Desde ahora los
compara con radar-core calculado sobre las mismas velas que exporta TradingView (a 1e-6). La señal se sigue comparando
con los fixtures (90 % o más). La diferencia de precios entre TradingView y el backtest se informa y no decide el
resultado. Para Sergio: la paridad mide si el Pine calcula lo mismo que radar-core, aunque OANDA y la fuente del
backtest no tengan precios idénticos (Spec §4.6 RF-30 P3).

## 2. Contexto (fuentes)
- **Spec §4.7** fila RF-30 («paridad en dos partes: indicadores a 1e-6 sobre las velas de TradingView; señal contra los
  fixtures»). Regla de la tanda: «`pine/e5_radar.pine` solo se toca si una respuesta de §4.6 lo pide para esa RF»; lo
  que ya cumple no se toca y sus pruebas siguen pasando.
- **Spec §4.6 bloque 6**, que manda sobre los supuestos de la spec de la Tanda 2 (`.fabrica/tareas/132/01-spec-RF-30.md`):
  - P1: el Pine no manda «cerrar». **Ya cumple**: `pine/e5_radar.pine:31`, `s` es `largo`, `corto` o `ninguna`.
  - P2: sin órdenes simuladas. **Ya cumple**: el archivo no trae `strategy.entry`, `strategy.order`, `strategy.exit` ni
    `strategy.close`. Lo prueba `pine-archivo.test.ts` › «C1 · …».
  - **P3: en dos partes. Es lo único que falta.** Hoy `packages/backtest/src/paridad/pine.ts:176-194` compara los
    indicadores del CSV con la serie del backtest (`fixtures/series/<activo>_<tf>_indicadores.json`, filas con
    `warmup` = 0). Además juzga `hi` y `lo` contra el tramo de esa misma serie (`pine.ts:227-240`). El CSV que lee no
    trae precios (`COLUMNAS`, `pine.ts:24`), y el `log.info()` del Pine tampoco los exporta (`pine/e5_radar.pine:55`).
    Por eso, con Pine Logs, radar-core no puede calcular sobre las velas de TradingView.
  - P4: nadie registra el hash; la versión viaja en `v`. **Ya cumple**: `"v":1` en el `str.format()` del aviso
    (`pine/e5_radar.pine:52`).
  - P5: `t` es el cierre en milisegundos UTC, `sym` es el ticker sin prefijo y `hi`/`lo` siguen el S1 de la spec de
    la Tanda 2. **Ya cumple**: `time_close` con `#`, `syminfo.ticker`, `hi`/`lo` en `pine/e5_radar.pine:35-36,52`.
    Lo prueban «C3 · …» y «C4 · …» de `pine-archivo.test.ts`.
- **Spec §4.3 RF-30** (⚠ en el mapa: también la fila de §4.7). El «Listo cuando» de §4.3 ya trae las dos partes, con
  «export de TradingView o Pine Logs». No chocan: §4.7 solo ubica y §4.6 manda.
- **Spec §4.6 «Para todas las RF»**: el aviso queda con los 13 campos de RF-30, sin agregar ninguno.
- **RNF-01** (Spec §10: ≥ 90 % de coincidencia exacta en la señal del Pine; `pnpm radar paridad`) · **RN-18** (Spec
  §5.1: semilla de Pine, tolerancia 1e-6 relativa tras el warmup) · **Spec §7.5** (export de Pine con
  `plot()` y «Export chart data…» (plan pago) o `log.info()` por vela) · **RT-06** · **RT-12** · DE-12 (sin red).
- **ADR-017** («Pine: la paridad se mide en dos partes») · ADR-002 (un solo motor, radar-core).
- Código medido (FA-48):
  - radar-core ya exporta `ema`, `rsi`, `atr`, `maximoPrevio` y `minimoPrevio` (`packages/radar-core/src/mod.ts:3,63`),
    con la semilla de Pine (`indicadores.ts:40-104`). No hay que cambiar radar-core.
  - `pnpm radar` ya existe (`package.json:22`, `packages/backtest/src/radar.ts`).
  - Los tests de la Tanda 2 existen: `pine.test.ts` (casos C6–C12) y `pine-archivo.test.ts` (casos C1–C5).
- Specs hermanas de #152: las de RF-21, RF-23 y RF-24 dicen que `pine/**` no se toca para ellas. No leen el CSV de la
  paridad ni el `log.info()`. Grep `→ #152` en las specs de la tanda: ninguna deja trabajo a RF-30.
- Pedido: sin adjuntos. Las «Respuestas» del issue remiten a §4.6, que es lo aplicado arriba.

## 3. Alcance
**SÍ**
- **Indicadores contra radar-core sobre las velas del CSV (P3, parte 1).** La paridad lee del CSV las columnas
  `high`, `low` y `close`. Con ellas, en el orden de las filas, calcula con radar-core `ema(close, 20)`,
  `ema(close, 50)`, `ema(close, 200)`, `rsi(close, 14)` y `atr(high, low, close, 14)`. Compara cada fila desde la 2.001
  con las columnas `ema20`, `ema50`, `ema200`, `rsi14` y `atr14` del CSV, con error relativo ≤ 1e-6 contra el valor de
  radar-core. Los indicadores de la serie del backtest dejan de usarse.
- **La señal contra los fixtures (P3, parte 2):** sin cambios. Mínimo 90 % de las operaciones de
  `e5_<activo>_<tf>_trades.json` con la misma dirección en la fila cuyo `t` es `signal_ts`.
- **`hi` y `lo` contra el tramo de E5 sobre las velas del CSV (P3 + P5, S1).** En cada operación con señal exacta, el
  valor esperado sale de `maximoPrevio` y `minimoPrevio` de radar-core aplicados a las velas del CSV (la ventana sigue
  saliendo de `params.yaml`). En largo, `hi` es el `high` de la fila. En corto, `lo` es el `low` de la fila.
- **La diferencia de precios con el backtest se informa y no decide (P3).** Una línea de la salida compara `high`,
  `low` y `close` del CSV con la serie del backtest, en las filas cuyo `time` es el `ts_utc` de una fila de la serie.
  Dice cuántas velas calzan por fecha y la diferencia relativa máxima. Esa línea no cambia el código de salida.
- **Columnas nuevas obligatorias.** Un CSV sin `high`, `low` o `close` es una orden mal dada (código 2), con el nombre
  de la columna en el mensaje.
- **El `log.info()` del Pine exporta las velas.** Es lo único que cambia en `pine/e5_radar.pine`: así la vía Pine Logs
  de RF-30 puede cumplir P3. La fila pasa a ser `time,t,high,low,close,ema20,ema50,ema200,rsi14,atr14,senal,hi,lo`, y el
  comentario que la describe se actualiza.
- Actualizar a lo anterior los casos de `pine.test.ts` que cambian y sumar los nuevos. Sumar un caso en
  `pine-archivo.test.ts`.

**NO**
- El aviso JSON (`alert()`, `str.format()` con los 13 campos), los `plot()`, la regla de E5, los indicadores de Pine y el
  `strategy()` de `pine/e5_radar.pine`: §4.6 P1, P2, P4 y P5 ya los cumplen y §4.6 «Para todas las RF» fija los 13 campos.
- Cambios en `packages/radar-core/**` (los indicadores y el tramo ya existen) o en `packages/backtest/config/**`
  (pre-registro, Spec §4.7: «no cambia ninguna regla de trading, parámetro pre-registrado ni criterio»).
- El umbral de la señal (90 %), la tolerancia (1e-6), el warmup de 2.000 filas, la lectura de `time` (S4 de la Tanda 2) o
  los mensajes de orden mal dada que ya existen.
- Generar fixtures (`pnpm backtest fixtures`, RT-12) o correr la paridad con datos reales de TradingView: lo hace Sergio
  fuera de la nube (pendiente del PR, §6).
- Registrar cada alerta con su hash y su vencimiento en `alertas_tv` (Spec §4.6 RF-30 P4: «es un pedido aparte»).
- `supabase/**`, `ingest`, `detectar` y `guardian`: esta RF no lee ni escribe la base.
- Dependencias nuevas; cambios en `package.json`, `packages/backtest/src/radar.ts`, `pnpm-lock.yaml`, `tsconfig*`,
  `vitest.config.*`, `factory.config.json` o `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/paridad/pine.ts` | modificar | indicadores y `hi`/`lo` sobre las velas del CSV; línea de precios que informa; columnas `high`, `low`, `close` obligatorias |
| `packages/backtest/src/paridad/pine.test.ts` | modificar | C1–C9 (los casos de la Tanda 2 que cambian se rehacen y se renumeran) |
| `pine/e5_radar.pine` | modificar | solo el `log.info()` y su comentario: suma `high`, `low` y `close` |
| `packages/backtest/src/paridad/pine-archivo.test.ts` | modificar | C10 (caso nuevo); C1–C5 de la Tanda 2 quedan iguales |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto ·
CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

No hay pantalla ni botón, así que no aplican la Regla D ni el mensaje canónico de la UI. El camino de error es el
código de salida y el texto de la CLI.

**Nombres de los casos.** `pine-archivo.test.ts` ya trae los casos «C1 · …» a «C5 · …» de la Tanda 2. No se renombran
y siguen pasando (C11). Los de `pine.test.ts` llevan los números de esta spec. Un criterio se cita con su archivo.

**Datos de la paridad** (inventados, en una carpeta temporal `raiz` que se pasa como `raizRadarCore`; en el texto los
decimales van con coma y en el código con punto). Con `i` de 0 a 2.299:
- **Serie** `raiz/fixtures/series/xauusd_1d_indicadores.json` (2.300 filas), igual a la de la Tanda 2:
  - `ts_utc` = `2016-01-04T22:00:00.000Z` + `i` días;
  - `open` 95 + `i`, `high` 100 + `i`, `low` 90 + `i`, `close` 95 + `i`, `volume` 0;
  - `ema20` 1.000 + `i`, `ema50` 2.000 + `i`, `ema200` 3.000 + `i`, `rsi14` 50, `atr14` 5. Son valores que radar-core
    no da con esas velas: así se prueba que la paridad ya no los usa;
  - `bb_mid`, `bb_up` y `bb_lo` 0; `warmup` 1 si `i` < 2.000 y 0 si no.
- **Operaciones** `raiz/fixtures/e5/e5_xauusd_1d_trades.json` (20 filas), iguales a las de la Tanda 2:
  - `trade_id` 1 a 20, en las velas `i` = 2.279 + `trade_id`;
  - `signal_ts` = `ts_utc` de esa vela + 24 h;
  - `side` es `largo` si `trade_id` es impar y `corto` si es par.
- **CSV base** `raiz/e5_xauusd_1d_pine.csv`. Cabecera `time,t,high,low,close,ema20,ema50,ema200,rsi14,atr14,senal,hi,lo`
  y 2.300 filas en el orden de la serie:
  - `time` = `ts_utc` en milisegundos y `t` = `time` + 86.400.000;
  - `high`, `low` y `close` iguales a los de la serie;
  - `ema20`, `ema50`, `ema200`, `rsi14` y `atr14` = lo que dan `ema`, `rsi` y `atr` de radar-core sobre esas
    2.300 velas (la columna entera, en el orden de las filas);
  - `senal` = 1 en las velas de operaciones `largo`, −1 en las `corto` y 0 en las demás;
  - `hi`/`lo`:
    - en `largo`, `high` y 99 + `i` (el máximo de los 252 `high` anteriores);
    - en `corto`, `i` − 162 (el mínimo de los 252 `low` anteriores) y `low`;
    - en las demás, `high` y `low`.
- **CSV escalado**: el CSV base con `high`, `low` y `close` de todas las filas por 1,01. Los cinco indicadores y `hi`/`lo`
  se rehacen con la misma regla sobre esas velas escaladas. `time`, `t` y `senal` no cambian.
- La ventana sale de `params.yaml` (252) con `leerConfiguracion()`. La orden es siempre
  `ejecutarParidad({ argv: ['--pine', '<raiz>/e5_xauusd_1d_pine.csv'], raizRadarCore: raiz })`.

**La paridad** (`packages/backtest/src/paridad/pine.test.ts`):

- **C1** · Dado la serie, las operaciones y el CSV base · Cuando se corre la orden · Entonces:
  - `codigo` es 0;
  - `stdout` contiene `300 velas comparadas`, `radar-core sobre las velas del CSV`, `20/20` y `20 operaciones con hi/lo`;
  - la última línea de `stdout` es `paridad E5 xauusd 1d: PASA`;
  - el `fetch` simulado no se llamó.
  · **Verifica:** `packages/backtest/src/paridad/pine.test.ts` › «C1 · indicadores contra radar-core sobre las velas del CSV → PASA»

- **C2** · Dado el CSV base con `ema50` de la fila `i` = 2.150 multiplicado por 1,000002 · Cuando se corre la orden ·
  Entonces:
  - `codigo` es 1;
  - la salida nombra `ema50` y la fecha de esa vela, `2021-11-23T22:00:00.000Z`;
  - la última línea de `stdout` es `paridad E5 xauusd 1d: FALLA`.

  Los demás casos:
  - con el factor 1,0000005 da `codigo` 0;
  - con `ema200` = 0 en la fila `i` = 10 da `codigo` 0;
  - cada uno de `ema20`, `ema50`, `ema200`, `rsi14` y `atr14` por 1,000002 en la fila 2.150 da `codigo` 1, y la salida
    nombra el indicador;
  - `ema20` por 1,000002 en la fila `i` = 2.000 da `codigo` 1, y en la fila `i` = 1.999 da `codigo` 0;
  - el CSV base recortado a sus primeras 2.000 filas da `codigo` 1, y `stdout` contiene `0 velas comparadas`.
  · **Verifica:** `pine.test.ts` › «C2 · indicador fuera de 1e-6 tras el warmup → FALLA»

- **C3** · Dado el CSV base, pero con `ema20`, `ema50`, `ema200`, `rsi14` y `atr14` de cada fila copiados de la serie
  (1.000 + `i`, 2.000 + `i`, 3.000 + `i`, 50 y 5) · Cuando se corre la orden · Entonces `codigo` es 1 y la última
  línea de `stdout` es `paridad E5 xauusd 1d: FALLA`. La vara son los indicadores de radar-core sobre las velas del
  CSV, no los del backtest (Spec §4.6 RF-30 P3).
  · **Verifica:** `pine.test.ts` › «C3 · los indicadores del backtest ya no son la vara»

- **C4** · Dado el CSV base · Cuando se corre la orden · Entonces:
  - `stdout` tiene una línea que empieza con `precios contra el backtest:`;
  - esa línea contiene `2300 velas con la misma fecha`, `diferencia relativa máxima en high, low y close 0.0e+0` y
    `(se informa, no decide)`.

  Los demás casos:
  - con el CSV escalado, esa línea contiene `1.0e-2` (número con `toExponential(1)`), `codigo` es 0 y la última línea
    es `paridad E5 xauusd 1d: PASA`;
  - con el CSV base y `time` + 3.600.000 en todas las filas, esa línea contiene `ninguna vela del CSV calza por fecha
    con la serie del backtest`, `codigo` es 0 y la última línea es `paridad E5 xauusd 1d: PASA`.

  Fuente: Spec §4.6 RF-30 P3 y §4.3 RF-30 («se informa y no juzga»).
  · **Verifica:** `pine.test.ts` › «C4 · la diferencia de precios con el backtest se informa y no decide»

- **C5** · Dado el CSV base con `lo` de la vela de `trade_id` 1 (`largo`) aumentado en 0,01 · Cuando se corre la orden ·
  Entonces `codigo` es 1 y la salida nombra `trade_id 1` y `lo`.

  Los demás casos:
  - con `hi` de la vela de `trade_id` 2 (`corto`) aumentado en 0,01, `codigo` es 1 y la salida nombra `trade_id 2`
    y `hi`;
  - si además la vela de `trade_id` 1 tiene `senal` = 0, `stdout` contiene `19 operaciones con hi/lo` y `codigo` es 0;
  - con el CSV escalado, pero `hi` y `lo` sin escalar (los del CSV base, que calzan con la serie del backtest), `codigo`
    es 1 y la salida nombra `hi` o `lo`. El tramo esperado sale de las velas del CSV (S1).
  · **Verifica:** `pine.test.ts` › «C5 · hi/lo contra el tramo de E5 sobre las velas del CSV»

- **C6** · Dado el CSV base con `senal` = 0 en las velas de `trade_id` 1 y 2 · Cuando se corre la orden · Entonces
  `codigo` es 0 y `stdout` contiene `18/20`. Esta parte no cambia: es el caso C8 de la Tanda 2, renumerado.

  Los demás casos dan `codigo` 1 y `17/20`:
  - `senal` = 0 también en la de `trade_id` 3;
  - el CSV base sin las filas de `trade_id` 1, 2 y 3;
  - `senal` al revés en las de `trade_id` 1, 2 y 3.
  · **Verifica:** `pine.test.ts` › «C6 · señal exacta ≥ 90 % de las operaciones (RNF-01)»

- **C7** · Dado la misma `raiz` · Cuando se llama a `ejecutarParidad` con cada caso · Entonces:
  - `[]` → `codigo` 2 y `stderr` contiene `paridad: falta --pine <csv>`;
  - una ruta que no existe → `codigo` 2 y `no existe`;
  - `pine.csv` → `codigo` 2 y `<estrategia>_<activo>_<tf>`;
  - `e1_xauusd_1d_pine.csv` → `codigo` 2 y `solo E5`;
  - el CSV base sin la columna `senal` → `codigo` 2 y `senal`;
  - **el CSV base sin la columna `close`** → `codigo` 2 y `close` (sin `high` → `high`; sin `low` → `low`);
  - el CSV base con `raizRadarCore` = una carpeta vacía → `codigo` 1, `faltan los fixtures` y `RT-12`.

  En ninguno, `stderr` contiene `    at ` (una traza de pila).
  · **Verifica:** `pine.test.ts` › «C7 · orden mal dada, columnas que faltan o sin fixtures»

- **C8** · Dado el CSV base con `time` en segundos Unix (`time` ÷ 1.000) y, en otro caso, en ISO-8601 (el `ts_utc` de la
  serie) · Cuando se corre la orden · Entonces los dos dan `codigo` 0 y el mismo `stdout` que C1.
  · **Verifica:** `pine.test.ts` › «C8 · time en milisegundos, segundos o ISO»

- **C9** · Dado el caso de C1 · Cuando se corre dos veces · Entonces los dos resultados son iguales con
  `toStrictEqual`, los archivos de `raiz` no cambian y el `fetch` simulado no se llamó. Además,
  `grep -nE "fetch\(|writeFile|mkdirSync|appendFile|rmSync" packages/backtest/src/paridad/pine.ts` no imprime nada.
  · **Verifica:** `pine.test.ts` › «C9 · determinista y solo lectura», y el `grep` sin salida.

**El Pine** (`packages/backtest/src/paridad/pine-archivo.test.ts`, con las funciones `sinComentarios` y `llamadas` que
el archivo ya trae):

- **C10** · Dado `pine/e5_radar.pine` · Cuando el test toma las llamadas `log.info(` del código sin comentarios ·
  Entonces:
  - hay exactamente una;
  - sus argumentos después del primero son, en este orden: `time`, `time_close`, `high`, `low`, `close`, `ema20`,
    `ema50`, `ema200`, `rsi14`, `atr14`, `senal`, `hi`, `lo`;
  - su primer argumento (la plantilla) trae los marcadores `{0` a `{12` y ninguno `{13`;
  - en la plantilla, los marcadores `{2`, `{3` y `{4` van seguidos de `,number,#0.`, para que los precios no lleven
    separador de miles (S2 de la Tanda 2);
  - ninguna línea con `log.info(` nombra `clave`;
  - el archivo contiene el comentario con la cabecera
    `time,t,high,low,close,ema20,ema50,ema200,rsi14,atr14,senal,hi,lo`.
  · **Verifica:** `packages/backtest/src/paridad/pine-archivo.test.ts` › «C10 · el log.info exporta high, low y close para la paridad»

- **C11** · Dado el Pine cambiado · Cuando se mira qué cambió y se corren las pruebas del archivo · Entonces:
  - `git diff -U0 origin/dev...HEAD -- 'pine/e5_radar.pine' ':(exclude).fabrica' | grep -E '^[+-]' | grep -vE '^(\+\+\+|---) ' | grep -vE 'log\.info\(|^[+-][[:space:]]*//'`
    no imprime nada: solo cambian la línea del `log.info()` y comentarios;
  - los casos «C1 · …» a «C5 · …» de `pine-archivo.test.ts` siguen en verde sin cambios: aviso de 13 campos,
    `strategy()`, regla de E5, `hi`/`lo` y secreto (Spec §4.6 P1, P2, P4 y P5).
  · **Verifica:** el comando, sin salida, y `pnpm --filter backtest test` en verde.

**Sin tocar el núcleo** (comandos):

- **C12** · Dado el diff de la tarea · Cuando se corren estos comandos desde la raíz del repo · Entonces:
  - `git diff --stat origin/dev...HEAD -- 'packages/radar-core' 'packages/backtest/config' 'package.json' 'packages/backtest/src/radar.ts' ':(exclude).fabrica'`
    no imprime nada;
  - `grep -n "from 'radar-core'" packages/backtest/src/paridad/pine.ts` imprime una línea que nombra `ema`, `rsi`,
    `atr`, `maximoPrevio` y `minimoPrevio`;
  - `pnpm --filter backtest test` y `pnpm --filter backtest typecheck` terminan con código 0;
  - `pnpm radar paridad` (sin `--pine`) termina con código 2 e imprime `paridad: falta --pine <csv>`.
  · **Verifica:** los comandos, con esa salida y ese código.

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. La paridad solo lee archivos locales y no escribe en la base ni en n8n. El cambio del
  Pine llega a TradingView solo cuando Sergio pega el archivo a mano (Spec §12.4). El aviso que reciben `ingest` y
  `detectar` no cambia, porque `alert()` y su `str.format()` quedan iguales (C11).
- **Riesgo de seguridad:** el `log.info()` sigue sin la clave `k` (C10). Las columnas nuevas son precios públicos.
- **Nivel esperado: alto.** Lo da `pine/**` (`riesgo.reglas_proyecto`: «lo que dispara la alerta en vivo»). La tanda
  ya es alta por `supabase/migrations/**` (bloque 1). `packages/backtest/src/paridad/**` es bajo. Lo subiría aún más
  tocar `packages/backtest/config/**` (pre-registro).
- **Pendiente del PR para Sergio (fuera de la nube):**
  - con los fixtures de E5 generados (RF-14, en Actions o en el PC), exportar el Pine de cada gráfico (OANDA XAUUSD 1D,
    EURUSD 1D y el BTC en 4h) con «Export chart data…» o Pine Logs;
  - correr `pnpm radar paridad --pine <archivo>.csv` por cada uno: es el «Listo cuando» de RF-30 con datos reales;
  - para la vía Pine Logs, pegar de nuevo `pine/e5_radar.pine` en TradingView (el `log.info()` trae ahora las velas).
    Las alertas creadas siguen mandando el mismo JSON.
- **S1 · `hi` y `lo` contra las velas del CSV.** P5 confirma qué son `hi` y `lo` (el S1 de la Tanda 2). P3 manda comparar
  lo que calcula el Pine con radar-core «sobre las mismas velas que exporta TradingView». También dice que la diferencia
  de precios con el backtest «se informa». `hi` y `lo` son precios que el Pine calcula. Si se comparan contra la serie
  del backtest, la paridad juzgaría por la diferencia de precios, que P3 no deja juzgar. Por eso el tramo esperado
  sale de las velas del CSV con `maximoPrevio`/`minimoPrevio`. Fuente: Spec §4.6 RF-30 P3 y P5. Ver P1.
- **S2 · Columnas de precio del CSV.** «Export chart data…» de TradingView trae las columnas `time`, `open`, `high`,
  `low` y `close` antes de las de cada `plot()`. Para Pine Logs, la cabecera es la de C10, y se copian las filas del
  `log.info()` sin la hora que agrega TradingView (S4 de la Tanda 2). `open` no se usa: ningún indicador de RN-18 que
  compara RF-30 lo lee. Fuente: Spec §7.5; `indicadores.ts:66-104`.
- **S3 · Orden y warmup.** Las filas del CSV van en orden de tiempo, como las exporta TradingView, y la paridad no las
  reordena. Las primeras 2.000 filas no se comparan en indicadores (S5 de la Tanda 2). Pine siembra sus medias en la
  primera vela que carga TradingView. Si el CSV empieza más tarde (Pine Logs guarda una parte), radar-core siembra en la
  primera fila del CSV. En 2.000 velas esa diferencia de semilla queda muy por debajo de 1e-6: la EMA200 la multiplica
  por (199/201)^2000 ≈ 2·10⁻⁹. Fuente: RN-18 («tras el warmup»).
- **S4 · La serie del backtest sigue siendo obligatoria.** Sin ella no hay con qué informar la diferencia de precios.
  El mensaje «faltan los fixtures» (C7) queda igual. Fuente: código actual `pine.ts:150-161`, Spec §4.7 (lo que ya cumple
  no se toca).
- **No corrido por el redactor:** esta sesión no tiene `Bash`. Los comandos de C9, C11 y C12 no se corrieron.
  - El `grep` de C9 lo revisé leyendo `pine.ts`: no trae ninguna de esas llamadas.
  - El `git diff` de C11 lo escribí con la forma que usa la spec de RF-24 de esta tanda.
  - El probador y el auditor lo corren tal cual.

## 7. Preguntas abiertas
- P1 · Esta spec compara `hi` y `lo` del Pine contra el tramo calculado sobre las velas de TradingView, y lo juzga a 1e-6
  (S1). La otra lectura de §4.6 P3 es comparar `hi`/`lo` contra la serie del backtest y solo informar la diferencia.
  ¿Te sirve así? · **Bloquea:** no · **Se resuelve con:** Spec §4.6 RF-30 P3 y P5

## 8. Fuera de la Spec
- El formato de la línea de precios (`toExponential(1)`, «se informa, no decide») y la cabecera exacta del `log.info()`.
  La Spec pide informar la diferencia y exportar con Pine Logs, pero no fija el texto ni las columnas.
- Escalar la vara por la raíz de las operaciones: el issue lo deja pendiente y esta RF no lo usa.
