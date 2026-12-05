# Spec · tarea 32 · Backtest: empalme de BTC Bitstamp hasta 2017-08-16 y Binance desde 2017-08-17 (SC-24)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #32

## 1. Objetivo
Las velas de `btcusdt` que arma `pnpm backtest velas` (4h y diario) pasan a salir de Bitstamp BTCUSD hasta el
2017-08-16 y de Binance BTCUSDT desde el 2017-08-17, sin tocar ningún precio, y la costura queda anotada en
`data/manifest.json`. Así el diseño de BTC (RN-24, 2017–2021) tiene datos desde enero de 2017 y la EMA200 calienta
antes; hoy `btcusdt` sale solo de Binance y pierde siete meses y medio.

## 2. Contexto (fuentes)
- **RN-24** (Spec §5.3): diseño de BTC 2017–2021. Binance trae desde 2017-08 (Spec §7.1), así que enero–agosto de
  2017 solo existe con otra fuente.
- **Spec §7.1**: «BTCUSD 2011–2017 | Bitstamp | `GET /api/v2/ohlc/btcusd/?step=14400…`» (4h) y «BTCUSDT, ETHUSDT 4h y
  1d (2017-08+) | Binance». **RF-03** (Spec §3.3): Bitstamp 2011–2017 (BTCUSD) entre las fuentes y la forma de
  `data/manifest.json` (`path, source_url, downloaded_at_utc, rows, first_ts, last_ts, sha256`).
- **RF-04** (Spec §3.3) y **RN-19**: velas 4h y diarias alineadas a `session_close_utc` del activo; `btcusdt` cierra
  `00:00 / 00:00` UTC en `packages/backtest/config/instruments.yaml` (fila `session_close_utc` de btcusdt) y su
  `fuente_datos` ya lista `{fuente: bitstamp, simbolo: BTCUSD, timeframe: 4h}` (no hay que tocar `config/`).
- **Spec §5.8**: solo velas cerradas.
- **Pedido** (issue #32 §«Qué se necesita»; mismo texto que `docs/_planes/RESPUESTAS_TANDA1-20261128.md` §3 SC-24 y
  la fila «RF-04 · P4» de su §2, que es un ID de ese plan y no la RF-04 de la Spec): fecha de la costura, «sin ajustar
  precios» y «la costura anotada en `data/manifest.json`». Manda en el detalle (fecha y forma), no crea la regla: la
  regla sale de RN-24 + §7.1.
- Antecedente: la pregunta P4 de la spec de RF-04 (tarea #7, `tanda.md` de #7) dejó `btcusdt` solo con Binance a la
  espera de esta respuesta; RF-03 de #7 dejó fuera «empalmar Bitstamp con Binance».
- DE-12 y RT-12 (issue §Límites · skill `stack-app` §Tests): los tests usan datos inventados y `fetch` simulado,
  nunca la red. ADR-002 (backtest en TypeScript). RO de `docs/brain/reglas/tests.md` (tests sin red).

## 3. Alcance
**SÍ**
- `btcusdt` 4h: las velas con apertura antes de `2017-08-17T00:00:00Z` salen de Bitstamp BTCUSD 4h (copia) y las de
  apertura desde `2017-08-17T00:00:00Z` salen de Binance BTCUSDT 4h (copia); ninguna vela de Bitstamp con apertura
  desde esa hora entra, y un hueco en la costura no se rellena.
- `btcusdt` diario: hasta el día 2017-08-16 se arma re-muestreando Bitstamp BTCUSD 4h al cierre de sesión de
  `btcusdt` (RN-19; 00:00 UTC en `instruments.yaml`); desde el día 2017-08-17 se copia Binance BTCUSDT 1d. El día
  2017-08-16 sale aunque Bitstamp termine en la vela de `2017-08-16T20:00:00Z`.
- Sin ajuste de precio: cada vela de salida trae los mismos open, high, low, close y volumen que su fuente (o su
  agregado OHLC en el diario de Bitstamp), sin factor ni desplazamiento en la costura.
- Si falta en el manifiesto uno de los dos tramos de `btcusdt` (Bitstamp BTCUSD 4h o Binance BTCUSDT), la orden
  `velas` falla sin escribir velas, como hoy con un activo sin datos de origen.
- Con `session_close_utc: null` en `btcusdt`, el diario de `btcusdt` no se arma (aviso) y el 4h sí, como hoy con
  cualquier re-muestreo pendiente.
- La tabla de origen (`ORIGEN` de `origen.ts`) declara los dos tramos de `btcusdt`; los otros 8 activos no cambian.
- `data/manifest.json`: las entradas de `data/raw/bitstamp/BTCUSD/4h/2017-08.csv`,
  `data/raw/binance/BTCUSDT/4h/2017-08.csv` y `data/raw/binance/BTCUSDT/1d/2017-08.csv` llevan una clave más,
  `costura`; ninguna otra entrada la lleva y `verificar-datos` sigue aceptando el manifiesto.
- Los tests vigentes que dejan de calzar por el empalme (RF-04 · C9 de `origen.test.ts`, que hoy exige «sin
  bitstamp», y RF-04 · C10 de `construir.test.ts`, que siembra solo Binance para `btcusdt`) se ajustan al empalme sin
  perder lo que comprueban para los demás activos.

**NO**
- Tocar `packages/backtest/config/**` (pre-registro, riesgo alto; issue §Límites): `fuente_datos` de btcusdt ya
  trae Bitstamp 4h.
- Cambiar el catálogo de descarga (`fuentes.ts`: Bitstamp sigue `4h` de `2011-01` a `2017-12`; Binance desde
  `2017-08`) ni agregar Bitstamp en diario: el diario anterior a la costura sale del 4h.
- Empalmar o tocar `ethusdt` u otro activo; cambiar el re-muestreo de Dukascopy.
- Bajar datos reales o correr `pnpm backtest descargar` contra la red (RT-12); escribir en el bucket `datos-mercado`.
- Cambiar períodos (RN-24), parámetros, estrategias ni el motor de `radar-core`.
- Cambiar la Spec (`docs/_md/`): la nota de la costura en §7.1 o RF-03 queda para una SE de Sergio (§8).
- El orden respecto del PR #20 (el issue lo nombra como momento de la firma, no como alcance de esta tarea).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/velas/origen.ts` | modificar | `btcusdt` con dos tramos (Bitstamp BTCUSD 4h hasta la costura, Binance BTCUSDT desde la costura); comentario de cabecera al día |
| `packages/backtest/src/velas/origen.test.ts` | modificar | RF-04 · C9 al empalme + C5 |
| `packages/backtest/src/velas/construir.ts` | modificar | arma `btcusdt_4h.csv` y `btcusdt_1d.csv` juntando los dos tramos |
| `packages/backtest/src/velas/construir.test.ts` | modificar | RF-04 · C10 siembra los dos tramos; C1 a C4 |
| `packages/backtest/src/velas/alinear.ts` | modificar | re-muestreo diario desde velas de 4h (el último día cerrado de un tramo 4h sí se emite) |
| `packages/backtest/src/velas/alinear.test.ts` | modificar | caso 4h → 1d de C2 a nivel de función, si el probador lo quiere aparte |
| `packages/backtest/src/datos/manifiesto.ts` | modificar | clave `costura` en las tres entradas de la costura al escribir el manifiesto |
| `packages/backtest/src/datos/manifiesto.test.ts` | modificar | C6 |
| `packages/backtest/src/datos/bitstamp.test.ts` | modificar | C7 |
| `packages/backtest/src/datos/verificar-datos.test.ts` | modificar | C8 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 32`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Datos de prueba comunes** (inventados; forma de `sembrar` en `construir.test.ts`: la fila *i* de una serie con
base *B* tiene open = *B*+*i*, high = *B*+*i*+2,5, low = *B*+*i*−1,5, close = *B*+*i*+0,5, volumen = 10 + (*i* mod 5)):
- **Bitstamp**: `bitstamp` `BTCUSD` `4h`, desde `2017-08-15T00:00:00Z`, 24 velas cada 4 h (hasta `2017-08-18T20:00:00Z`), base 4000.
- **Binance 4h**: `binance` `BTCUSDT` `4h`, desde `2017-08-17T04:00:00Z`, 11 velas cada 4 h (hasta `2017-08-18T20:00:00Z`), base 4300.
- **Binance 1d**: `binance` `BTCUSDT` `1d`, desde `2017-08-17T00:00:00Z`, 2 velas diarias, base 4300.
- `instruments.yaml` de prueba con `btcusdt` y `session_close_utc: {invierno: "00:00", verano: "00:00"}`; `fetch` que lanza error si se llama.

**Del cambio**
- **C1** · Dado el manifiesto con Bitstamp, Binance 4h y Binance 1d · Cuando se corre `ejecutarVelas` · Entonces el
  código es 0 y `data/velas/btcusdt_4h.csv` tiene 23 filas: las 12 primeras con `ts_utc` de `2017-08-15T00:00:00Z` a
  `2017-08-16T20:00:00Z` y open 4000 a 4011 (iguales, en los seis campos y comparadas como número, a las filas 0–11 de
  Bitstamp) y las 11 siguientes con `ts_utc` de `2017-08-17T04:00:00Z` a `2017-08-18T20:00:00Z` y open 4300 a 4310
  (iguales a las 11 de Binance 4h); no hay fila con `ts_utc` `2017-08-17T00:00:00Z` ni ninguna con open entre 4012 y
  4023 (las velas de Bitstamp desde la costura no entran y el hueco no se rellena)
  · **Pedido:** issue #32 §«Qué se necesita» (fecha y «sin ajustar precios»)
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C1 · btcusdt 4h: Bitstamp hasta 2017-08-16 y Binance desde 2017-08-17»
- **C2** · Dado el mismo manifiesto · Cuando se corre `ejecutarVelas` · Entonces `data/velas/btcusdt_1d.csv` tiene
  exactamente 4 filas, comparadas como número: `2017-08-15T00:00:00Z` open 4000, high 4007,5, low 3998,5, close
  4005,5, volumen 70 · `2017-08-16T00:00:00Z` open 4006, high 4013,5, low 4004,5, close 4011,5, volumen 71 (las dos,
  agregado de las seis velas 4h de Bitstamp de ese día) · `2017-08-17T00:00:00Z` 4300, 4302,5, 4298,5, 4300,5, 10 ·
  `2017-08-18T00:00:00Z` 4301, 4303,5, 4299,5, 4301,5, 11 (las dos, copia de Binance 1d). Y con Bitstamp de solo 12
  velas (de `2017-08-15T00:00:00Z` a `2017-08-16T20:00:00Z`), el archivo trae las mismas 4 filas (el día 2017-08-16
  sale aunque Bitstamp termine ahí)
  · **Pedido:** issue #32 §«Qué se necesita»
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C2 · btcusdt diario: Bitstamp 4h re-muestreado hasta 2017-08-16 y Binance 1d desde 2017-08-17»
- **C3** · Dado un manifiesto con Binance 4h y Binance 1d pero sin ninguna entrada de `data/raw/bitstamp/` (y, en un
  segundo caso, con Bitstamp pero sin ninguna de `data/raw/binance/BTCUSDT/`) · Cuando se corre `ejecutarVelas` ·
  Entonces el código es distinto de 0, la salida contiene `btcusdt` y `bitstamp` (en el segundo caso, `btcusdt` y
  `binance`) y `data/velas/` no tiene ningún archivo
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C3 · falta un tramo del empalme y la orden falla»
- **C4** · Dado el manifiesto de C1 y `btcusdt` con `session_close_utc: null` · Cuando se corre `ejecutarVelas` ·
  Entonces el código es 0, se escribe `btcusdt_4h.csv` con las mismas 23 filas de C1, no se escribe `btcusdt_1d.csv`
  y la salida contiene `btcusdt` y `session_close_utc`
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C4 · cierre pendiente: btcusdt sin diario y con 4h»
- **C5** · Dado `ORIGEN` de `origen.ts` · Cuando el test lo lee · Entonces las entradas de `spx`, `ndx`, `dax`,
  `xauusd`, `eurusd`, `usdjpy`, `xagusd` y `ethusdt` son iguales a las que exige hoy RF-04 · C9; `JSON.stringify(ORIGEN.btcusdt)`
  contiene `bitstamp`, `BTCUSD`, `binance`, `BTCUSDT` y `2017-08-17`; el texto de las otras 8 entradas no contiene
  `bitstamp`; y el texto de `ORIGEN` no contiene `fred`
  · **Verifica:** `packages/backtest/src/velas/origen.test.ts` › «C5 · btcusdt declara los dos tramos del empalme»
- **C6** · Dado cuatro entradas de manifiesto sin `costura`, con `path` `data/raw/bitstamp/BTCUSD/4h/2017-08.csv`,
  `data/raw/binance/BTCUSDT/4h/2017-08.csv`, `data/raw/binance/BTCUSDT/1d/2017-08.csv` y
  `data/raw/binance/BTCUSDT/4h/2017-09.csv` · Cuando se llama a `actualizarManifiesto(raiz, entradas)` y se lee
  `data/manifest.json` · Entonces las tres primeras traen, como octava y última clave, `costura` igual a
  `{"activo": "btcusdt", "bitstamp_hasta": "2017-08-16", "binance_desde": "2017-08-17", "ajuste_precio": false}` (en
  ese orden de claves), y la de `2017-09` trae exactamente las 7 claves de RF-03, sin `costura`
  · **Pedido:** issue #32 §«Qué se necesita» («con la costura anotada en `data/manifest.json`»)
  · **Verifica:** `packages/backtest/src/datos/manifiesto.test.ts` › «C6 · la costura de BTC queda en el manifiesto»
- **C7** · Dado un `fetch` simulado que sirve velas 4h de Bitstamp de todo agosto de 2017 · Cuando se corre
  `descargar('bitstamp', { desde: '2017-08', hasta: '2017-08', simbolo: 'BTCUSD', timeframe: '4h', … })` · Entonces la
  entrada `data/raw/bitstamp/BTCUSD/4h/2017-08.csv` de `data/manifest.json` trae `costura` igual al objeto de C6 y su
  `sha256` es el del archivo escrito (el archivo crudo guarda todo agosto: el corte es al armar las velas)
  · **Verifica:** `packages/backtest/src/datos/bitstamp.test.ts` › «C7 · la descarga de Bitstamp anota la costura»
- **C8** · Dado un manifiesto de 3 archivos cuyos `sha256` calzan y donde la entrada
  `data/raw/bitstamp/BTCUSD/4h/2017-08.csv` trae `costura` · Cuando se corre `verificarDatos({ raiz })` · Entonces el
  código es 0 y la salida contiene `3 archivos calzan con data/manifest.json`
  · **Verifica:** `packages/backtest/src/datos/verificar-datos.test.ts` › «C8 · un manifiesto con costura sigue verificando»
- **C9** · Dado el paquete instalado (`test -d node_modules || pnpm install --frozen-lockfile`) · Cuando se corre
  `pnpm test` · Entonces termina con código 0, incluidos RF-04 · C9 a C14 (`origen.test.ts`, `construir.test.ts`) y
  RF-03 · C8, C9 y C16 a C19, con RF-04 · C10 sembrando para `btcusdt` los dos tramos y `session_close_utc` 00:00
  · **Verifica:** `pnpm test` (salida del gate: paso `test` en verde)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguna escritura a la base, a Storage ni al orquestador; todo queda en `data/` local (gitignored).
  Sí **cambia el resultado de la corrida de BTC** (más velas en el diseño, la EMA200 calienta antes): por eso el issue
  pide que entre antes de la primera corrida.
- **Riesgo de bucket viejo:** si el bucket `datos-mercado` ya tuviera un `data/manifest.json` de antes de este
  cambio, la corrida lo baja tal cual (`corrida/datos-mercado.ts`) y sus entradas de la costura no traerían
  `costura`; las velas salen igual con el empalme (el corte es al armar velas). Arreglarlo sería borrar ese
  manifiesto del bucket: lo decide y lo hace Sergio, no esta tarea.
- **Nivel esperado: bajo.** Todo está en `packages/backtest/src/**` (no figura en el contrato de riesgo ni en
  `riesgo.reglas_proyecto`). Lo subiría: tocar `packages/backtest/config/**` (alto), `package.json` o el lockfile
  (alto), `.github/**` (alto) o pasar `frenos.limite_lineas_riesgo` líneas de código (medio). El revisor-riesgo puede
  subirlo a medio por cambiar resultados del backtest.
- **S1** · La costura es por apertura de vela: antes de `2017-08-17T00:00:00Z` Bitstamp, desde esa hora Binance
  (issue #32: «Bitstamp BTCUSD hasta 2017-08-16 y Binance BTCUSDT desde 2017-08-17»).
- **S2** · El diario anterior a la costura sale de re-muestrear Bitstamp 4h y no de bajar Bitstamp diario: §7.1 da
  Bitstamp con `step=14400` y `fuente_datos` de btcusdt en `config/` solo lista `bitstamp BTCUSD 4h`; agregar otra
  fuente obligaría a tocar `config/` (prohibido por el issue).
- **S3** · El re-muestreo usa el `session_close_utc` de btcusdt (00:00 UTC, RN-19), con lo que la vela diaria abre a
  `AAAA-MM-DDT00:00:00Z`, igual que la de Binance 1d (`instruments.yaml`, comentario de la fila: «la vela diaria de
  Binance y TradingView cierra 00:00 UTC»).
- **S4** · La forma del objeto `costura` (C6) es técnica: el issue fija qué se anota (la costura y que no hay ajuste),
  no el nombre de las claves. El manifiesto sigue siendo un arreglo para que `leerManifiesto`, `verificar-datos` y la
  validación de `path` de `corrida/datos-mercado.ts` no cambien.
- **S5** · El hueco de Binance 4h entre `2017-08-17T00:00:00Z` y `04:00:00Z` (Binance empezó a cotizar BTCUSDT a esa
  hora) no se rellena con Bitstamp: «sin ajustar precios» y Spec §5.8 (solo velas reales y cerradas).
- Recomendación al constructor (no es criterio): las fechas de la costura en una sola constante que usen
  `origen.ts` y `manifiesto.ts`, para que no queden dos copias.

## 7. Preguntas abiertas
- P1 · ¿El período de diseño de BTC (RN-24: 2017–2021) solapa la prueba 2019-01-01 a 2026-11-01? El empalme no lo
  cambia ni lo usa; el plan lo deja como SE-11 opcional · **Bloquea:** no · **Se resuelve con:** Sergio · Spec §5.3
  RN-24 · `docs/_planes/RESPUESTAS_TANDA1-20261128.md` SE-11.

## 8. Fuera de la Spec
- La Spec no dice la fecha de la costura, que no se ajustan precios ni que el manifiesto anota la costura (RF-03
  lista 7 campos; §7.1 solo da los rangos «2011–2017» y «2017-08+»). Entra por el issue #32 (detalle de una regla
  que sí sale de RN-24 + §7.1); dejarlo escrito en §7.1 y en RF-03 es una SE con bump de versión que aprueba Sergio.
