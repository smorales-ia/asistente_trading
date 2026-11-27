# Spec · tarea 7 · RF-04 · Construcción de velas alineadas y eventos macro

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 2 «datos», junto con RF-03)

## 1. Objetivo
La CLI del backtest gana la orden `pnpm backtest velas`: arma las velas de 4h y diarias de cada activo de
`instruments.yaml`, cerrando a la hora de cierre de sesión del símbolo (RN-19), y deja los calendarios históricos de
FOMC, CPI y NFP en `packages/backtest/events/`. Lo leen la matriz (RF-10) y el veto macro (RF-07): sin velas alineadas el
backtest no opera lo mismo que el gráfico en vivo, y sin fechas de eventos el veto no se puede probar.

## 2. Contexto (fuentes)
- **RF-04** (Spec §3.3): orden, alineación a `session_close_utc` y eventos `events/{fomc,cpi,nfp}.csv` con scraper,
  caché y archivo de respaldo a mano. «Listo cuando»: la vela diaria de XAUUSD cierra 22:00 UTC (17:00 NY) en invierno y
  21:00 en verano según la tabla de horario; `fomc.csv` trae todas las reuniones 2005–2026 con `date_utc,event,source_url`.
- **RN-19** (Spec §5.1): la vela diaria cierra al cierre de sesión del símbolo (17:00 NY en OANDA); `instruments.yaml`
  guarda `session_close_utc` con horario de verano; Dukascopy se baja en 1h y se re-muestrea con ese offset; Binance 4h ya
  coincide con TradingView; el desfase de los índices cash se calibra en demo (D-03, Spec §15).
- **RN-13** (Spec §5.1): el veto usa las fechas históricas de `events/` (lo aplica RF-07, no esta spec).
- Spec §7.1: fuentes por activo (Yahoo `^GSPC`, `^NDX`, `^GDAXI` diario; Dukascopy XAUUSD, EURUSD, USDJPY, XAGUSD, DAX 1h,
  feed en UTC; Binance 4h y 1d; Fed `fomccalendars.htm` y `fomchistoricalAAAA.htm`; BLS `cpi.htm`, `empsit.htm` y archivo,
  que «puede bloquear user-agents no navegador»; respaldo «archivo a mano en el repo»); los tests nunca usan la red
  (respuestas en `packages/backtest/src/datos/__fixtures__/`); `data/` no va a git.
- Spec §7.5 (CSV canónico: UTF-8, coma, punto decimal, ISO-8601 UTC) · §2.5 (`packages/backtest`: `src/**`, `config/`,
  `events/{fomc,cpi,nfp}.csv`, `data/` fuera de git) · §5.8 «Mirar el futuro» (solo velas cerradas) · RNF-02 y RNF-08
  (determinismo, reproducibilidad) · RNF-07 (un dato que es solo fecha no inventa hora) · DE-12 y RT-12 (la nube de la
  fábrica no descarga).
- Spec §15 D-03 (el backtest usa la vela cash de los índices; re-muestrear a la hora de OANDA se decide midiendo en demo)
  y D-11 ✅ (Yahoo para los índices diarios).
- Issue #7 §Respuestas: «índices diarios desde Yahoo (^GSPC, ^NDX, ^GDAXI)…; oro, forex, plata y DAX 1h desde Dukascopy;
  cripto desde Binance y Bitstamp» y «si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que
  no cambia ninguna regla de trading) y déjalo en los pendientes del PR».
- Specs hermanas de esta tanda: `01-spec-RF-02.md` (crea `packages/backtest/package.json` con el script `cli`,
  `src/cli.ts` y el lector `src/config.ts`; C8 (a) las 9 claves de activo, (g) `session_close_utc` = `{invierno, verano}`
  en texto `HH:MM` para `xauusd, eurusd, usdjpy, xagusd` (22:00/21:00) y `spx, ndx` (21:00/20:00), (h) `null` en `dax,
  btcusdt, ethusdt`) · `01-spec-RF-03.md` (C1 catálogo de fuentes, S3 disposición `data/raw/<fuente>/<símbolo>/<tf>/<AAAA-MM>.<ext>`,
  C9 manifiesto) · `01-spec-RF-07.md` §2 (lee `events/*.csv` con `date_utc` `AAAA-MM-DD`) · `01-spec-RF-10.md` §3 (lee
  `data/velas/<activo>_<tf>.csv`) · `01-spec-RF-18.md` C10 y C14 (la corrida llama `velas` sin argumentos después de
  `verificar-datos` y se corta si sale con código distinto de 0) · `01-spec-INT-1.md` C14 (une RF-02 C8 con el horario de
  esta RF). Grep `→ #7 RF-04` en las demás specs: RF-03 §3 NO (velas y eventos), RF-07 §3 NO (bajar y validar las fechas
  de eventos), RF-18 §3 NO (velas y eventos): los tres están en el SÍ.
- Sin ⚠ en el mapa para RF-04, RN-13 ni RN-19. Sin RO del tema (`docs/brain/reglas/` no trae RO de backtest). Sin adjuntos.
- Premisa medida (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `package.json` ya trae el script
  `backtest`, que delega en `pnpm --filter backtest run cli -- <orden>` (`scripts/producto/gate-paso.mjs`); `.gitignore`
  ignora `packages/backtest/data/*` (salvo `data/manifest.json`) y `packages/backtest/results/`, no `events/`. Nada de
  RF-04 está hecho.

## 3. Alcance
**SÍ**
- Cierre de sesión en UTC por fecha y activo: toma el valor `invierno` o `verano` de `session_close_utc` según el horario
  de verano de Nueva York vigente esa fecha (reglas de antes y desde 2007).
- Tabla de origen por activo, en código de `src/velas/` (no en `config/`): `spx`, `ndx` y `dax` 1d copian Yahoo `^GSPC`,
  `^NDX`, `^GDAXI` (Respuestas, D-11); `dax` 4h y `xauusd`, `eurusd`, `usdjpy`, `xagusd` 4h y 1d se re-muestrean de
  Dukascopy 1h; `btcusdt` y `ethusdt` 4h y 1d copian Binance; `spx` y `ndx` no tienen 4h (P3); nada sale de Bitstamp ni de
  FRED.
- Re-muestreo 1h → 1d: la vela de la sesión D junta las velas 1h que abren desde el cierre de la sesión anterior hasta
  antes del cierre de D. 1h → 4h: ventanas de 4 horas que terminan en el cierre de D, en cierre − 4h, cierre − 8h…; una
  vela 1h cae en la ventana que contiene su apertura. Apertura = open de la primera, máximo y mínimo del grupo, cierre =
  close de la última, volumen = suma; `ts_utc` = hora de apertura de la ventana.
- Copia sin re-muestrear de lo que ya viene en el timeframe pedido (Yahoo 1d, Binance 4h y 1d).
- Una sesión o ventana sin ninguna vela de origen no produce vela; una vela cuya hora de cierre queda después del cierre
  de la última vela de origen (a medio formar) no se emite.
- Lectura de los datos de origen que deja RF-03 en `data/raw/` (disposición de RF-03 S3), del mismo bloque.
- Salida en `packages/backtest/data/velas/<activo>_<tf>.csv` (`activo` = clave de `instruments.yaml`, `tf` = `4h` o `1d`),
  CSV canónico con encabezado `ts_utc,open,high,low,close,volume`, ordenado por `ts_utc`, igual byte a byte en dos
  corridas con la misma entrada.
- Activo cuya fila de la tabla pide re-muestrear y cuyo `session_close_utc` es `null` (pendiente de RF-02 C8 h): sin las
  velas que dependen del cierre, con un aviso que nombra el activo; la orden sigue con el resto y termina con código 0.
- Error de configuración o de datos: `session_close_utc` ausente o mal formado (sin `invierno` o `verano`, o un valor que
  no es `HH:MM` de 00:00 a 23:59) en un activo que lo necesita, o un activo de la tabla sin datos de origen, hace terminar
  la orden con código distinto de 0 nombrando el activo, sin escribir ninguna vela.
- Lectores de las páginas del Fed (calendario vigente e históricos por año, con las reuniones no programadas) y del BLS
  (calendarios de CPI y de «Employment Situation» = NFP), que devuelven filas `date_utc,event,source_url`.
- Caché de las páginas en `packages/backtest/data/raw/eventos/`: una página ya guardada no se vuelve a pedir.
- Escritura de `packages/backtest/events/{fomc,cpi,nfp}.csv` solo si el resultado pasa la validación; si la descarga
  falla o no valida, el archivo del repo queda intacto (es el respaldo a mano) y se valida él.
- Validación de un archivo de eventos: encabezado exacto `date_utc,event,source_url`; `date_utc` con forma `AAAA-MM-DD`;
  filas en orden ascendente y sin fechas repetidas; `event` no vacío; `source_url` del dominio de su fuente; cada año
  2005–2026 presente y, en `fomc.csv`, con al menos 8 filas por año.
- Los tests no salen a la red: `fetch` se inyecta y se simula.
- La orden `velas` registrada en la CLI de `packages/backtest` (`pnpm backtest velas`, sin argumentos, como la llama
  RF-18), que hace las dos cosas: velas y eventos.

**NO**
- La descarga de datos de mercado, el manifiesto, `verificar-datos` y el formato de `data/raw/` (→ #7 RF-03 · Spec §3.3);
  RF-04 lee lo que RF-03 dejó y no vuelve a verificar el sha256 (lo hace `verificar-datos` antes, RF-18 C10).
- El contenido de `packages/backtest/config/instruments.yaml` y su lector `src/config.ts` (→ #7 RF-02 · Spec §3.3):
  RF-04 lee `session_close_utc`; no agrega ni cambia ningún valor de `config/**` (pre-registro, riesgo alto). Llenar el
  `null` de `dax` es de RF-02 o de Sergio antes del merge (P5).
- Aplicar el veto macro o el de fin de semana a una señal (→ #7 RF-07 · Spec §3.3, RN-12, RN-13).
- Re-muestrear los índices a la hora de OANDA desde 1h de Dukascopy (lo decide la medición en demo de D-03, Spec §15).
- Inventar velas 4h de `spx` o `ndx`: Yahoo solo trae diario (Spec §7.1); ver P3.
- Re-muestrear 4h → 1d y empalmar Bitstamp (2011–2017) con Binance (2017-08+) en una sola serie de `btcusdt`: RF-04 no lo
  pide; ver P4.
- Series de FRED (`DTWEXBGS`, `DGS10`) y sus días vacíos: no son velas, y el bloque `sesgo` no corre (`01-spec-RF-10.md`
  S7).
- Escribir a mano las fechas 2005–2026 de FOMC, CPI o NFP en `events/*.csv` desde la memoria del modelo: serían datos
  sin comprobar (ver S4 y P2).
- Correr `pnpm backtest velas` real en la nube de la fábrica o grabar páginas reales desde ella (DE-12, RT-12).
- Subir velas o eventos a Supabase o a Storage (→ #7 RF-18 · Spec §3.3) y agregar los eventos al manifiesto de RF-03.
- Dependencias nuevas (parser de HTML, librería de zonas horarias): la hora de Nueva York sale de `Intl` de Node 22.
- Tocar `radar-core` (esta orden vive en `packages/backtest`, Spec §2.5).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/velas/horario.ts` | crear | cierre de sesión UTC por fecha y activo (invierno/verano de Nueva York) |
| `packages/backtest/src/velas/horario.test.ts` | crear | tests de C1 y C2 |
| `packages/backtest/src/velas/alinear.ts` | crear | re-muestreo 1h → 4h/1d y copia de lo nativo |
| `packages/backtest/src/velas/alinear.test.ts` | crear | tests de C3 a C8 |
| `packages/backtest/src/velas/origen.ts` | crear | tabla de origen por activo (fuente, símbolo, timeframe, copia o re-muestreo) |
| `packages/backtest/src/velas/origen.test.ts` | crear | test de C9 |
| `packages/backtest/src/velas/construir.ts` | crear | orden `velas`: lee `instruments.yaml` y `data/raw`, escribe `data/velas/*.csv` y llama a eventos |
| `packages/backtest/src/velas/construir.test.ts` | crear | tests de C10 a C14 |
| `packages/backtest/src/eventos/fed.ts` | crear | lector de las páginas del Fed |
| `packages/backtest/src/eventos/fed.test.ts` | crear | test de C15 |
| `packages/backtest/src/eventos/bls.ts` | crear | lector de las páginas del BLS (CPI y NFP) |
| `packages/backtest/src/eventos/bls.test.ts` | crear | test de C16 |
| `packages/backtest/src/eventos/eventos.ts` | crear | descarga con caché, validación, respaldo y escritura de `events/*.csv` |
| `packages/backtest/src/eventos/eventos.test.ts` | crear | tests de C17 a C21 |
| `packages/backtest/src/datos/__fixtures__/eventos/fomccalendars.htm` | crear | página de prueba con la estructura del calendario vigente del Fed |
| `packages/backtest/src/datos/__fixtures__/eventos/fomchistorical2008.htm` | crear | página de prueba de un año histórico con al menos una reunión no programada |
| `packages/backtest/src/datos/__fixtures__/eventos/bls-cpi.htm` | crear | página de prueba del calendario de CPI |
| `packages/backtest/src/datos/__fixtures__/eventos/bls-empsit.htm` | crear | página de prueba del calendario de «Employment Situation» |
| `packages/backtest/events/fomc.csv` | crear | solo el encabezado `date_utc,event,source_url` (respaldo a mano; ver S4) |
| `packages/backtest/events/cpi.csv` | crear | ídem |
| `packages/backtest/events/nfp.csv` | crear | ídem |
| `packages/backtest/src/cli.ts` | modificar | registrar la orden `velas` (el archivo lo crea RF-02 en el bloque 1) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (C1 a C21 se corren con `pnpm --filter backtest exec vitest run src/velas src/eventos`; el nombre del
caso empieza con su número; en C10 a C14 y C17 a C21 la raíz del paquete es una carpeta temporal del test):

*Horario*
- **C1** · Dado un activo con `session_close_utc` `{invierno: "22:00", verano: "21:00"}` · Cuando se pide el cierre de
  sesión de las fechas 2024-01-15, 2024-07-15, 2024-03-08, 2024-03-11, 2024-11-01 y 2024-11-04 · Entonces devuelve, en
  ese orden, `2024-01-15T22:00:00Z`, `2024-07-15T21:00:00Z`, `2024-03-08T22:00:00Z`, `2024-03-11T21:00:00Z`,
  `2024-11-01T21:00:00Z` y `2024-11-04T22:00:00Z`
  · **Verifica:** `packages/backtest/src/velas/horario.test.ts` › «C1 · invierno y verano de Nueva York desde 2007»
- **C2** · Dado el mismo activo · Cuando se pide el cierre de 2006-03-20, 2006-04-03, 2006-10-27 y 2006-10-30 (antes de
  2007 el verano iba del primer domingo de abril al último de octubre) · Entonces devuelve `2006-03-20T22:00:00Z`,
  `2006-04-03T21:00:00Z`, `2006-10-27T21:00:00Z` y `2006-10-30T22:00:00Z`
  · **Verifica:** `packages/backtest/src/velas/horario.test.ts` › «C2 · reglas de horario de verano anteriores a 2007»

*Re-muestreo y copia*
- **C3** · Dadas 25 velas 1h de XAUUSD que abren cada hora desde `2024-01-14T22:00:00Z` hasta `2024-01-15T22:00:00Z`,
  con open de la primera 2050, close de la de `21:00Z` 2060, un high máximo de 2075 y un low mínimo de 2040 entre las
  24 primeras, volumen 10 cada una, y la de `22:00Z` con high 2100 · Cuando se re-muestrea a 1d con cierre invierno
  `22:00` · Entonces la vela de la sesión 2024-01-15 tiene `ts_utc` `2024-01-14T22:00:00Z`, open 2050, high 2075, low
  2040, close 2060 y volumen 240 (la vela 1h de `22:00Z` no entra)
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C3 · vela diaria de invierno cierra a las 22:00 UTC»
- **C4** · Dadas 24 velas 1h de XAUUSD que abren desde `2024-07-14T21:00:00Z` hasta `2024-07-15T20:00:00Z` y una más a
  `2024-07-15T21:00:00Z` · Cuando se re-muestrea a 1d con cierre verano `21:00` · Entonces la vela de la sesión
  2024-07-15 tiene `ts_utc` `2024-07-14T21:00:00Z`, su close es el de la vela 1h de `20:00Z` y no incluye la de `21:00Z`
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C4 · vela diaria de verano cierra a las 21:00 UTC»
- **C5** · Dadas las 24 primeras velas 1h de C3 (sesión 2024-01-15) · Cuando se re-muestrea a 4h · Entonces salen 6
  velas con `ts_utc` `2024-01-14T22:00:00Z`, `2024-01-15T02:00:00Z`, `06:00Z`, `10:00Z`, `14:00Z` y `18:00Z`, y la de
  `18:00Z` junta exactamente las velas 1h de `18:00Z`, `19:00Z`, `20:00Z` y `21:00Z`; y con las 24 velas de C4 (verano)
  las 6 velas 4h abren a `2024-07-14T21:00:00Z`, `2024-07-15T01:00:00Z`, `05:00Z`, `09:00Z`, `13:00Z` y `17:00Z`
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C5 · velas 4h que terminan en el cierre de sesión»
- **C6** · Dadas velas 1h de XAUUSD del viernes 2024-01-12 hasta su cierre (la última abre `21:00Z`), ninguna el sábado,
  y velas desde el domingo `2024-01-14T23:00:00Z` · Cuando se re-muestrea a 1d · Entonces no hay vela para las sesiones
  del sábado 2024-01-13 ni del domingo 2024-01-14, y las velas del domingo desde `23:00Z` quedan en la vela de la sesión
  2024-01-15
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C6 · fin de semana sin vela y domingo al lunes»
- **C7** · Dadas velas 1h de XAUUSD que abren desde `2024-01-14T22:00:00Z` y la última a `2024-01-15T15:00:00Z` (cierra
  `16:00Z`) · Cuando se re-muestrea · Entonces no se emite la vela 1d de la sesión 2024-01-15 ni la 4h de `14:00Z`, y sí
  la 4h de `10:00Z` (cierra `14:00Z`)
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C7 · vela a medio formar no se emite»
- **C8** · Dadas 3 velas 1d y 3 velas 4h de BTCUSDT (Binance) y 3 velas 1d de `^GSPC` (Yahoo) · Cuando se arman las
  velas de esos timeframes por copia · Entonces la salida tiene las mismas filas, con el mismo `ts_utc` y los mismos
  open, high, low, close y volume que la entrada
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C8 · Binance y Yahoo se copian sin re-muestrear»

*Tabla de origen y orden `velas`*
- **C9** · Dada la tabla exportada por `origen.ts` · Cuando el test la lee · Entonces tiene exactamente las 9 claves
  `spx, ndx, xauusd, eurusd, btcusdt, dax, usdjpy, ethusdt, xagusd` y: `spx` 1d copia de `yahoo` `^GSPC` 1d, `ndx` 1d
  copia de `yahoo` `^NDX` 1d, ambos sin 4h; `dax` 1d copia de `yahoo` `^GDAXI` 1d y 4h re-muestreo de `dukascopy` `DAX`
  1h; `xauusd`, `eurusd`, `usdjpy` y `xagusd` 4h y 1d re-muestreo de `dukascopy` `XAUUSD`, `EURUSD`, `USDJPY` y `XAGUSD`
  1h; `btcusdt` y `ethusdt` 4h y 1d copia de `binance` `BTCUSDT` y `ETHUSDT` en el mismo timeframe; y ninguna entrada
  usa `bitstamp` ni `fred`
  · **Verifica:** `packages/backtest/src/velas/origen.test.ts` › «C9 · de dónde sale cada vela»
- **C10** · Dados un `instruments.yaml` de prueba con `xauusd` (`session_close_utc` `{invierno: "22:00", verano:
  "21:00"}`) y `btcusdt` (`session_close_utc: null`), datos de origen de prueba de Dukascopy `XAUUSD` 1h y Binance
  `BTCUSDT` 4h y 1d en `data/raw/` y el lector de eventos simulado · Cuando corre la orden `velas` · Entonces termina con
  código 0 y quedan `data/velas/xauusd_4h.csv`, `xauusd_1d.csv`, `btcusdt_4h.csv` y `btcusdt_1d.csv`, cada uno con
  primera línea `ts_utc,open,high,low,close,volume`, `ts_utc` ISO-8601 UTC con `Z`, punto decimal y filas en orden
  ascendente; y una segunda corrida con la misma entrada deja los cuatro archivos con el mismo sha256
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C10 · archivos de velas canónicos y reproducibles»
- **C11** · Dados tres `instruments.yaml` de prueba en los que `xauusd` (re-muestreo de 1h) (a) no tiene la clave
  `session_close_utc`, (b) la tiene como `{invierno: "22:00"}` sin `verano`, (c) la tiene como `{invierno: "25:00",
  verano: "21:00"}` · Cuando corre la orden `velas` con cada uno · Entonces en los tres casos termina con código distinto
  de 0, el mensaje de error contiene `xauusd` y `data/velas/` queda sin archivos
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C11 · cierre de sesión ausente o mal formado hace
  fallar la orden»
- **C12** · Dados un `instruments.yaml` de prueba con `dax` (`session_close_utc: null`) y `xauusd` con su cierre, datos
  de origen de prueba de Yahoo `^GDAXI` 1d, Dukascopy `DAX` 1h y Dukascopy `XAUUSD` 1h, y el lector de eventos simulado ·
  Cuando corre la orden `velas` · Entonces termina con código 0, quedan `data/velas/dax_1d.csv` (con las mismas filas que
  `^GDAXI` 1d), `xauusd_4h.csv` y `xauusd_1d.csv`, no existe `data/velas/dax_4h.csv`, y la salida de la orden contiene
  `dax` y `session_close_utc`
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C12 · cierre pendiente: sin 4h de dax y la orden sigue»
- **C13** · Dados un `instruments.yaml` de prueba con `xauusd` y `btcusdt` y datos de origen solo de `XAUUSD` (ninguno
  de Binance) · Cuando corre la orden `velas` · Entonces termina con código distinto de 0, el mensaje de error contiene
  `btcusdt` y `data/velas/` queda sin archivos
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C13 · activo sin datos de origen hace fallar la orden»
- **C14** · Dado `packages/backtest/config/instruments.yaml` del repo, leído con `packages/backtest/src/config.ts` (los
  crea RF-02 en el bloque 1) · Cuando se pide el cierre de sesión de `xauusd` para 2024-01-15 y 2024-07-15 · Entonces
  devuelve `2024-01-15T22:00:00Z` y `2024-07-15T21:00:00Z`
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C14 · XAUUSD cierra 22:00 en invierno y 21:00 en
  verano con la tabla de horario real»

*Eventos macro*
- **C15** · Dadas las páginas `fomccalendars.htm` y `fomchistorical2008.htm` de `src/datos/__fixtures__/eventos/` ·
  Cuando el lector del Fed las procesa · Entonces devuelve una fila por cada reunión de la página (incluida la marcada
  como no programada en la de 2008), con `date_utc` = último día de la reunión en forma `AAAA-MM-DD`, `event` no vacío y
  `source_url` igual a la URL de la página leída, que empieza con `https://www.federalreserve.gov/`; el test compara
  contra la lista de fechas escrita a mano en el propio test
  · **Verifica:** `packages/backtest/src/eventos/fed.test.ts` › «C15 · reuniones del Fed con las no programadas»
- **C16** · Dadas `bls-cpi.htm` y `bls-empsit.htm` · Cuando el lector del BLS las procesa · Entonces devuelve una fila
  por publicación con `date_utc` `AAAA-MM-DD` (sin hora, RNF-07), `event` no vacío y `source_url` que empieza con
  `https://www.bls.gov/`, igual a la lista de fechas escrita a mano en el test
  · **Verifica:** `packages/backtest/src/eventos/bls.test.ts` › «C16 · publicaciones de CPI y NFP»
- **C17** · Dada la página `fomccalendars.htm` ya guardada en `data/raw/eventos/` de la carpeta temporal y un `fetch`
  simulado · Cuando se piden los eventos FOMC · Entonces el `fetch` simulado no se llama para esa página y las filas
  salen del archivo guardado; con la caché vacía se llama una vez y la página queda guardada
  · **Verifica:** `packages/backtest/src/eventos/eventos.test.ts` › «C17 · caché de páginas»
- **C18** · Dados archivos de eventos de prueba · Cuando se validan · Entonces se acepta un `fomc.csv` con 8 filas por
  año de 2005 a 2026; se rechaza, con un mensaje que nombra el año, uno al que le falta 2011, uno con 7 filas en 2015 y
  uno de CPI sin filas en 2019; y se rechaza uno con encabezado distinto de `date_utc,event,source_url`, uno con una
  fecha repetida, uno con filas fuera de orden y uno con una fila de `fomc.csv` cuyo `source_url` no empieza con
  `https://www.federalreserve.gov/`
  · **Verifica:** `packages/backtest/src/eventos/eventos.test.ts` › «C18 · validación de archivos de eventos»
- **C19** · Dado un `fetch` simulado que entrega páginas con 8 reuniones en cada año de 2005 a 2026 · Cuando se
  actualizan los eventos FOMC · Entonces `events/fomc.csv` de la carpeta temporal queda con encabezado
  `date_utc,event,source_url`, 176 filas en orden ascendente y sin fechas repetidas
  · **Verifica:** `packages/backtest/src/eventos/eventos.test.ts` › «C19 · escribe el archivo cuando la descarga valida»
- **C20** · Dado un `events/fomc.csv` de prueba válido (2005–2026) y un `fetch` simulado que responde 403 · Cuando se
  actualizan los eventos FOMC · Entonces el archivo queda byte a byte igual, la orden termina con código 0 y el aviso
  nombra `fomc.csv`; con el mismo 403 y un `fomc.csv` que solo tiene el encabezado, la orden termina con código distinto
  de 0 y el mensaje nombra `fomc.csv` y los años faltantes
  · **Verifica:** `packages/backtest/src/eventos/eventos.test.ts` › «C20 · respaldo a mano cuando la descarga falla»
- **C21** · Dado `globalThis.fetch` reemplazado (`vi.stubGlobal`) en `eventos.test.ts` por una función que lanza error ·
  Cuando corren C17 a C20 · Entonces pasan igual y esa función nunca se llamó, porque solo usan el `fetch` inyectado y los
  fixtures
  · **Verifica:** `packages/backtest/src/eventos/eventos.test.ts` › «C21 · sin red en los tests»

*CLI*
- **C22** · Dada la CLI de `packages/backtest` · Cuando se busca la orden · Entonces `velas` está registrada y llama a la
  función de `src/velas/construir.ts`
  · **Verifica:** `grep -n "velas" packages/backtest/src/cli.ts` devuelve al menos una línea que registra la orden y
  otra que importa desde `./velas/construir` (es un grep porque registrar una orden no tiene comportamiento propio que
  probar aparte de C10; INT-1 C11 prueba el despachador con todas las órdenes).

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguna escritura a la base (Supabase) ni al orquestador (n8n). La orden escribe solo en
  `packages/backtest/data/` (fuera de git) y en `packages/backtest/events/`. Sale a la red (Fed y BLS) solo cuando la corre
  Actions (RF-18) o el PC; en la nube de la fábrica nadie corre `pnpm backtest velas` real (DE-12): los tests inyectan
  `fetch`.
- **Riesgo de seguridad:** sin secretos (las páginas son públicas). Si el cliente manda un `User-Agent`, es genérico y
  sin datos de contacto de nadie.
- **Riesgo de equivalencia:** las páginas de `__fixtures__/eventos/` las escribe la fábrica imitando la estructura
  publicada, no se graban (la nube no descarga; Spec §7.1 habla de «respuestas grabadas»). Si la página real difiere, el
  lector no saca filas en Actions; el diseño lo frena: el resultado no valida, el archivo del repo queda intacto y, como
  en este PR trae solo encabezado, `velas` falla y la corrida automática (RF-18 C11) se detiene antes de usar un veto sin
  fechas. Es la salida conservadora (no cambia ninguna regla de trading), pero puede impedir que la primera corrida tras
  el merge llegue al issue «Puerta 1»: va a los pendientes del PR (P2).
- **Riesgo de corrida:** con el `instruments.yaml` de RF-02, `dax` llega con `session_close_utc: null`; por C12 la orden
  no se corta, pero no hay `dax_4h.csv` y el bloque `no_vistos` de DAX en 4h no tendrá velas (P5).
- **Nivel esperado:** bajo por ruta (`packages/backtest/src/**` y `packages/backtest/events/*.csv` no están en la tabla de
  alto de `scripts/fabrica/riesgo.mjs` ni en `riesgo.reglas_proyecto`); probablemente **medio** por tamaño (las líneas de
  código y de las páginas de prueba `.htm` pueden pasar `frenos.limite_lineas_riesgo` = 400). La tanda completa queda
  **alta** por otros bloques (`packages/backtest/config/**`, `package.json`, `supabase/migrations/**`, `.github/**`). Lo
  subiría a alto en esta RF tocar `packages/backtest/config/instruments.yaml` (pre-registro), que esta spec deja en el NO.
- **S1** · La salida marca cada vela por su hora de apertura (`ts_utc`), igual que las velas 1h de Dukascopy y las de
  Binance que entran; fuente: RN-19 (velas que coinciden con TradingView) y §7.5 (`ts_utc`).
- **S2** · RF-02 crea `packages/backtest/package.json` (nombre `backtest`, script `cli`) y `packages/backtest/src/cli.ts`
  como despachador de órdenes; RF-04 solo registra `velas`. Fuente: `01-spec-RF-02.md` §4 y `scripts/producto/gate-paso.mjs`.
- **S3** · `session_close_utc` es `{invierno: "HH:MM", verano: "HH:MM"}` o `null`, y se lee con `src/config.ts`. Fuente:
  `01-spec-RF-02.md` C8 (g) y (h); Spec §6.2 (`session_close_utc jsonb` por temporada). INT-1 C14 prueba que calzan.
- **S4** · El «archivo de respaldo a mano» de RF-04 y Spec §7.1 es el propio `events/<evento>.csv` del repo. Este PR lo
  deja solo con encabezado, porque la fábrica no puede comprobar 22 años de fechas sin descargar (DE-12, RT-12) y
  escribirlas de memoria sería un dato sin fuente. Lo llena la primera corrida de `velas` en Actions o en el PC (y se
  commitea después), o Sergio a mano. Supuesto conservador según issue #7 §Respuestas.
- **S5** · Una reunión de FOMC de dos días se anota con el último día (el del comunicado), una fila por reunión; las no
  programadas también entran («todas las reuniones», RF-04). Fuente: RF-04 «Listo cuando»; la fecha exacta a usar no
  está en la Spec (P1).
- **S6** · La «tabla de horario» del «Listo cuando» es el par invierno/verano de `session_close_utc`, y «verano» es el
  horario de verano de Nueva York porque el cierre es 17:00 NY (RN-19). La hora de Nueva York sale de `Intl` con la zona
  `America/New_York` (Node 22 trae los datos de zonas): sin dependencia nueva (skill `stack-app`).
- **S7** · `fomc.csv` completo = cada año 2005–2026 con al menos 8 filas: el Fed tiene 8 reuniones programadas por año
  (página `fomccalendars.htm`, fuente de §7.1). Para CPI y NFP solo se exige cada año presente: el BLS puede mover o
  suspender publicaciones, y la Spec no fija cuántas por año.
- **S8** · La tabla de origen (C9) sale de §7.1, D-11 y las Respuestas del issue («índices diarios desde Yahoo»; «DAX 1h
  desde Dukascopy»); por eso `dax` 1d copia Yahoo `^GDAXI` y solo su 4h se re-muestrea de Dukascopy. Vive en `src/velas/`
  y no en `config/` porque no es un parámetro de trading (no cambia el hash del pre-registro).
- **S9** · Un `session_close_utc: null` es un pendiente declarado (RF-02 C9: `# pendiente`), no un error: se avisa y se
  sigue (C12). Una clave ausente o un valor mal formado sí es error (C11). Supuesto conservador: no se inventa un cierre
  y no se detiene la corrida entera por un activo no visto.

## 7. Preguntas abiertas
- P1 · Una reunión de FOMC de dos días: ¿`date_utc` es el día del comunicado (segundo día) o el primero? Cambia desde
  cuándo corren las «24 h previas» del veto (RN-13, RF-07). · **Bloquea:** no (se toma S5: el día del comunicado) ·
  **Se resuelve con:** Sergio, al leer los pendientes del PR; Spec §5.1 RN-13.
- P2 · `events/{fomc,cpi,nfp}.csv` llegan a `dev` solo con el encabezado y los lectores se probaron con páginas imitadas:
  si el scraper falla en Actions (el BLS puede bloquear, §7.1), la corrida automática de RF-18 se detiene en `velas`.
  ¿Sergio carga el respaldo a mano o se corre `pnpm backtest velas` en el PC y se commitean los tres archivos antes del
  merge? · **Bloquea:** no (pendiente del PR) · **Se resuelve con:** Spec §7.1 (respaldo «archivo a mano en el repo») y
  RF-18.
- P3 · La matriz base pide 5 activos × 2 timeframes (RN-26), pero `^GSPC` y `^NDX` solo tienen diario (Yahoo, §7.1 y
  D-11): ¿de dónde salen sus velas 4h? RF-04 no las inventa. · **Bloquea:** no para RF-04 (afecta a RF-10, su P5) ·
  **Se resuelve con:** Sergio; Spec §5.4 RN-26, §7.1 y D-03.
- P4 · El diseño de BTC empieza el 2017-01-01 (RN-24) y Binance trae desde 2017-08 (§7.1); las Respuestas dicen «cripto
  desde Binance y Bitstamp», pero ni RF-04 ni RF-03 piden empalmar las dos series. ¿`btcusdt` usa Bitstamp BTCUSD hasta
  julio de 2017 y Binance desde agosto? Mientras, `btcusdt` sale solo de Binance (C9). · **Bloquea:** no · **Se resuelve
  con:** Sergio; Spec §5.3 RN-24, §7.1, §3.3 RF-03.
- P5 · `dax` tiene `session_close_utc: null` en RF-02 (C8 h), pero D-03 dice que el DAX de Dukascopy «ya viene» a la hora
  de OANDA (17:00 NY): ¿su cierre es `{invierno: "22:00", verano: "21:00"}`? Sin él no hay `dax_4h.csv` (C12). Se llena en
  `instruments.yaml` antes del merge (el merge firma el pre-registro). · **Bloquea:** no · **Se resuelve con:** Sergio;
  Spec §15 D-03, §5.1 RN-19, `01-spec-RF-02.md` C8 (h).

## 8. Fuera de la Spec
- Nada: el issue #7 solo nombra RF-04 y remite a la Spec. El empalme Bitstamp + Binance, las velas 4h de índices y el
  cierre de `dax` quedan en el NO y en P3 a P5 porque la Spec no los fija en RF-04.
