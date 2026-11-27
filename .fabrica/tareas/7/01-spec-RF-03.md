# Spec · tarea 7 · RF-03 · Descarga reproducible (`pnpm backtest descargar <fuente>`)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 2 «datos», junto con RF-04)

## 1. Objetivo
El CLI del backtest gana dos órdenes: `pnpm backtest descargar <fuente>`, que baja las velas y series de las cinco fuentes
gratuitas mes por mes a `packages/backtest/data/raw/` en CSV canónico, sin volver a bajar lo que ya está, y deja cada
archivo con su sha256 en `data/manifest.json`; y `pnpm backtest verificar-datos`, que falla si un archivo ya no calza con
el manifiesto. Además deja el lector de esos archivos que usa RF-04. Sirve a la corrida en Actions (RF-18) y al PC: es la
base de la reproducibilidad del backtest (RNF-08).

## 2. Contexto (fuentes)
- Spec §3.3 RF-03 (requisito y «Listo cuando») · §3.4 (bloque 2) · §2.5 (árbol de `packages/backtest`: `data/` fuera de git, `data/manifest.json` en git).
- Spec §7.1 (por fuente: endpoint, forma, límites conocidos; Dukascopy por meses con pausa de 2–3 s; Binance con `.CHECKSUM` y timestamps en microsegundos desde 2025-01; Bitstamp paginado; FRED sin clave, con redirecciones y días sin dato vacíos; «los tests nunca usan la red»: respuestas grabadas en `packages/backtest/src/datos/__fixtures__/`).
- Spec §7.5 (CSV canónico: UTF-8, coma, punto decimal, ISO-8601 UTC; columnas `ts_utc, open, high, low, close, volume`): forma de los archivos guardados (S8).
- Spec §15 D-01 ✅ (FRED `DTWEXBGS`, `DGS10`) y D-11 ✅ (Yahoo para `^GSPC`, `^NDX`, `^GDAXI`; plata desde Dukascopy; Stooq no se usa en automático).
- Spec §5 RN-24 (períodos: diseño desde 2005-01-01, prueba hasta 2026-11-01, no vistos con «todo el histórico disponible»): fija el rango por defecto (S5).
- Spec §2.3 DE-12 y §11 RT-12 (la nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Binance; tests con fixtures) · §10 RNF-04 (dependencias fijadas en `pnpm-lock.yaml`), RNF-07 (UTC) y RNF-08 (manifiesto con sha256).
- `issue.md` §Respuestas «Fuentes de datos (RF-03, D-01, D-11)» y «Si algo de la Spec no alcanza… el supuesto más conservador» (S1–S9).
- ADR-002 (backtest en TypeScript; `packages/backtest` es un CLI Node) · skill `stack-app` §Paquetes y §Base (dependencia nueva con versión exacta, solo si la Spec la nombra: RF-03 nombra `dukascopy-node`).
- Specs hermanas de esta tanda que dependen de esta: `01-spec-RF-04.md` §3 NO («el formato de `data/raw/` → RF-03») y S8 («lee lo que deja RF-03 a través de su manifiesto y sus lectores»); `01-spec-RF-17.md` S3 (raíz del manifiesto = arreglo con las 7 claves); `01-spec-INT-1.md` C11 (la CLI conoce `descargar` y `verificar-datos`) y C13 (el escritor del manifiesto de `manifiesto.ts`); `01-spec-RF-18.md` §3 SÍ (el paso de datos invoca `descargar` y `verificar-datos`).
- Premisa medida (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `scripts/producto/gate-paso.mjs:36-40` manda `pnpm backtest <orden>` a `pnpm --filter backtest run cli -- <orden>`; `.gitignore:16-17` ignora `packages/backtest/data/*` salvo `data/manifest.json`. Nada de RF-03 está hecho.
- Mapa: RF-03 sin ⚠. No hay adjuntos.

## 3. Alcance
**SÍ**
- Catálogo fijo de lo que se baja, por fuente: Yahoo `^GSPC`, `^NDX`, `^GDAXI` diario; FRED `DTWEXBGS`, `DGS10`; Dukascopy XAUUSD, EURUSD, USDJPY, XAGUSD, DAX en 1h; Binance BTCUSDT y ETHUSDT en 4h y 1d; Bitstamp BTCUSD 4h (paso 14400) de 2011 a 2017.
- Un descargador por fuente con el endpoint de Spec §7.1 (Yahoo gráfico v8, FRED `fredgraph.csv`, `dukascopy-node`, ZIP mensual de Binance verificado contra su `.CHECKSUM`, Bitstamp `ohlc` paginado).
- Caché por mes: un archivo por fuente + símbolo + timeframe + mes bajo `packages/backtest/data/raw/`; correr dos veces no vuelve a pedir a la red lo que ya está en disco y en el manifiesto.
- Forma de cada archivo guardado: CSV canónico (S8). Velas (Yahoo, Dukascopy, Binance, Bitstamp) con encabezado `ts_utc,open,high,low,close,volume`; FRED con `date_utc,value`; filas en orden ascendente y sin repetidos. Una vela de Yahoo con algún precio `null` no se guarda.
- Lector `leerCrudo` de esos archivos por fuente + símbolo + timeframe, a través del manifiesto, para RF-04.
- Reintentos con espera creciente ante error de red, 429 o 5xx; sin reintento ante otro 4xx.
- Pausa de 2–3 s entre dos meses seguidos de Dukascopy.
- `packages/backtest/data/manifest.json`: arreglo JSON con una entrada por archivo: `path`, `source_url`, `downloaded_at_utc`, `rows`, `first_ts`, `last_ts`, `sha256`.
- Timestamps de Binance en milisegundos o en microsegundos (desde 2025-01) leídos como el mismo instante.
- `pnpm backtest verificar-datos`: recalcula el sha256 de cada archivo del manifiesto y falla si alguno no calza o falta.
- Las órdenes `descargar` y `verificar-datos` en el CLI del paquete; una fuente desconocida falla sin tocar la red.
- La dependencia `dukascopy-node` con versión exacta en `packages/backtest/package.json` y en `pnpm-lock.yaml`.
- Tests co-ubicados que nunca usan la red: respuestas grabadas en `src/datos/__fixtures__/`, `fetch` inyectado y `dukascopy-node` simulado con `vi.mock`.

**NO**
- Correr una descarga real desde la nube de la fábrica (RT-12, DE-12): ni el constructor, ni el probador, ni el auditor ejecutan `pnpm backtest descargar <fuente válida>`.
- Commitear un `data/manifest.json` o archivos de `data/raw/` con datos inventados: el primer manifiesto real lo deja la primera descarga en Actions o en el PC (S6).
- Construir velas 4h/diarias alineadas a `session_close_utc` ni bajar los eventos macro del Fed y del BLS (`events/*.csv`, `data/raw/eventos/`): es RF-04, bloque 2 de esta misma tanda (→ #7 RF-04 · Spec §3.3; su §3 SÍ lo trae).
- Subir o bajar datos del bucket `datos-mercado/` de Storage y el workflow que descarga en Actions (→ #7 RF-18 · Spec §3.3, §7.1; su §3 SÍ trae el paso de datos).
- La pantalla «Datos» que muestra el manifiesto (→ #7 RF-17 · Spec §3.2; su §3 SÍ trae `cargarManifiesto`).
- Respaldos manuales de §7.1 (Stooq, export manual de Dukascopy, Yahoo como último recurso diario, REST `/api/v3/klines` de Binance): Stooq no se usa en automático (D-11) y el resto no lo pide RF-03.
- Empalmar Bitstamp con Binance o rellenar los días vacíos de FRED: RF-03 guarda lo que la fuente entrega.
- Tocar `packages/backtest/config/**` (pre-registro, riesgo alto) o `packages/radar-core/**`: el catálogo de descarga vive en `src/datos/`.
- Otra dependencia nueva: ni lector de ZIP, ni cliente HTTP, ni librería de reintentos, ni de CSV (`node:zlib`, `node:crypto` y `fetch` de Node 22 alcanzan).
- Crear el paquete `packages/backtest` (su `package.json`, `tsconfig`, configuración de Vitest y el CLI base): lo crea RF-02 en el bloque 1 de esta tanda (→ #7 RF-02 · Spec §3.3, §3.4; su §4 crea `packages/backtest/package.json` y `src/cli.ts`); aquí solo se agregan órdenes y una dependencia (S1).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/datos/fuentes.ts` | crear | catálogo por fuente: símbolos, timeframe y rango por defecto |
| `packages/backtest/src/datos/fuentes.test.ts` | crear | C1 |
| `packages/backtest/src/datos/http.ts` | crear | `fetch` inyectable con reintentos y espera creciente (`sleep` inyectable); exporta `MAX_INTENTOS` |
| `packages/backtest/src/datos/http.test.ts` | crear | C10, C11, C12 |
| `packages/backtest/src/datos/manifiesto.ts` | crear | `leerManifiesto`, `escribirManifiesto` (raíz arreglo, orden por `path`) y sha256 de un archivo |
| `packages/backtest/src/datos/manifiesto.test.ts` | crear | C9 |
| `packages/backtest/src/datos/csv.ts` | crear | escribir y leer el CSV canónico de velas y de series (S8) |
| `packages/backtest/src/datos/leer.ts` | crear | `leerCrudo(raiz, { fuente, simbolo, timeframe })` para RF-04 |
| `packages/backtest/src/datos/leer.test.ts` | crear | C24 |
| `packages/backtest/src/datos/yahoo.ts` | crear | descargador Yahoo (gráfico v8) |
| `packages/backtest/src/datos/yahoo.test.ts` | crear | C2 |
| `packages/backtest/src/datos/fred.ts` | crear | descargador FRED (`fredgraph.csv`) |
| `packages/backtest/src/datos/fred.test.ts` | crear | C3 |
| `packages/backtest/src/datos/dukascopy.ts` | crear | descargador Dukascopy vía `dukascopy-node`, mes a mes con pausa |
| `packages/backtest/src/datos/dukascopy.test.ts` | crear | C4 |
| `packages/backtest/src/datos/binance.ts` | crear | ZIP mensual + `.CHECKSUM`; lectura del ZIP con `node:zlib`; ms y µs |
| `packages/backtest/src/datos/binance.test.ts` | crear | C5, C6, C7 |
| `packages/backtest/src/datos/bitstamp.ts` | crear | descargador Bitstamp `ohlc` paginado |
| `packages/backtest/src/datos/bitstamp.test.ts` | crear | C8 |
| `packages/backtest/src/datos/descargar.ts` | crear | orden `descargar <fuente>`: elige el descargador, caché por mes, escribe raw y manifiesto |
| `packages/backtest/src/datos/descargar.test.ts` | crear | C13, C14, C15, C20, C23 |
| `packages/backtest/src/datos/verificar-datos.ts` | crear | orden `verificar-datos` |
| `packages/backtest/src/datos/verificar-datos.test.ts` | crear | C16, C17, C18, C19 |
| `packages/backtest/src/datos/__fixtures__/yahoo-gspc-2024-01.json` | crear | respuesta v8 de prueba, valores inventados (S2) |
| `packages/backtest/src/datos/__fixtures__/fred-dgs10.csv` | crear | `fredgraph.csv` de prueba, con un día vacío (S2) |
| `packages/backtest/src/datos/__fixtures__/dukascopy-xauusd-h1.json` | crear | velas que devuelve el `dukascopy-node` simulado (S2) |
| `packages/backtest/src/datos/__fixtures__/binance-btcusdt-4h-2024-01.csv` | crear | CSV del que el test arma el ZIP y su `.CHECKSUM` (S2) |
| `packages/backtest/src/datos/__fixtures__/bitstamp-btcusd-ohlc.json` | crear | páginas `ohlc` de prueba (S2) |
| `packages/backtest/src/cli.ts` | modificar | enrutar `descargar` y `verificar-datos` (el archivo lo crea RF-02, S1) |
| `packages/backtest/package.json` | modificar | `dukascopy-node` en `dependencies` con versión exacta |
| `pnpm-lock.yaml` | modificar | lo que agrega `pnpm install` por `dukascopy-node` |

Los demás fixtures que un test necesite (otro mes, otro símbolo) se arman dentro del propio test a partir de estos cinco;
un archivo nuevo en `__fixtures__/` fuera de esta tabla es un archivo fuera de alcance (CE1).

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de RF-03). En todos, la carpeta del paquete es una carpeta temporal del test, el reloj
(`ahora`) y la espera (`sleep`) son inyectados y `fetch` es un doble del test. Se corren con
`pnpm --filter backtest exec vitest run src/datos`; el nombre de cada caso empieza con su número.
- **C1** · Dado el catálogo exportado por `fuentes.ts` · Cuando el test lo lee · Entonces trae exactamente estas fuentes y entradas: `yahoo` → `^GSPC`, `^NDX`, `^GDAXI` en `1d`; `fred` → `DTWEXBGS`, `DGS10` en `1d`; `dukascopy` → `XAUUSD`, `EURUSD`, `USDJPY`, `XAGUSD`, `DAX` en `1h`; `binance` → `BTCUSDT` y `ETHUSDT`, cada uno en `4h` y en `1d`, desde `2017-08`; `bitstamp` → `BTCUSD` en `4h` desde `2011-01` hasta `2017-12`; y ninguna fuente llamada `stooq`
  · **Verifica:** `packages/backtest/src/datos/fuentes.test.ts` › «C1 · catálogo de RF-03»
- **C2** · Dado `yahoo-gspc-2024-01.json`, respuesta del gráfico v8 de `^GSPC` para enero de 2024 con 22 velas, una de ellas con `close: null` · Cuando se descarga `yahoo` `^GSPC` del mes `2024-01` · Entonces `fetch` se llama una vez con una URL que empieza por `https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?` y contiene `interval=1d`, `period1=1704067200` y `period2=1706745600`; queda un archivo en `data/raw/yahoo/` cuyo nombre o carpeta contiene `2024-01`, con 21 filas de datos (la del `null` no está), y su entrada del manifiesto tiene `rows` = 21
  · **Verifica:** `packages/backtest/src/datos/yahoo.test.ts` › «C2 · Yahoo un mes con el endpoint v8»
- **C3** · Dado `fred-dgs10.csv` (serie `DGS10` con un día sin dato) · Cuando se descarga `fred` `DGS10` · Entonces `fetch` se llama con una URL que empieza por `https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10`, sin parámetro `api_key`, y sin la opción `redirect: 'manual'` ni `redirect: 'error'`; quedan archivos en `data/raw/fred/` con sus entradas en el manifiesto; y el día sin dato está en su archivo como una fila con `value` vacío
  · **Verifica:** `packages/backtest/src/datos/fred.test.ts` › «C3 · FRED sin clave y siguiendo redirecciones»
- **C4** · Dado `dukascopy-node` simulado con `vi.mock` que devuelve las velas de `dukascopy-xauusd-h1.json` · Cuando se descarga `dukascopy` `XAUUSD` de `2024-01` a `2024-02` · Entonces la función de la librería se llama dos veces (una por mes) con timeframe `h1` y con el primer y último instante de cada mes; entre la primera y la segunda llamada `sleep` se llama con un valor entre 2000 y 3000 ms (ambos incluidos); quedan dos archivos en `data/raw/dukascopy/` con `2024-01` y `2024-02` en su ruta
  · **Verifica:** `packages/backtest/src/datos/dukascopy.test.ts` › «C4 · Dukascopy mes a mes con pausa de 2–3 s»
- **C5** · Dado un ZIP de `BTCUSDT` `4h` de `2024-01` con 186 filas (armado en el test desde `binance-btcusdt-4h-2024-01.csv`) y un `.CHECKSUM` cuyo sha256 calza · Cuando se descarga ese mes · Entonces `fetch` pide `https://data.binance.vision/data/spot/monthly/klines/BTCUSDT/4h/BTCUSDT-4h-2024-01.zip` y la misma URL terminada en `.zip.CHECKSUM`; queda un archivo en `data/raw/binance/` con su entrada en el manifiesto, `rows` = 186 y `source_url` = la URL del `.zip`
  · **Verifica:** `packages/backtest/src/datos/binance.test.ts` › «C5 · Binance ZIP mensual con CHECKSUM que calza»
- **C6** · Dado un ZIP de `ETHUSDT` `1d` de `2024-01` y un `.CHECKSUM` con otro sha256 · Cuando se descarga ese mes · Entonces la descarga se rechaza con un error cuyo mensaje contiene `ETHUSDT-1d-2024-01.zip`, no queda ningún archivo de ese mes en `data/raw/` y el manifiesto no tiene entrada para él
  · **Verifica:** `packages/backtest/src/datos/binance.test.ts` › «C6 · CHECKSUM que no calza no guarda nada»
- **C7** · Dado un ZIP de `BTCUSDT` `1d` de `2025-01` cuyos `open_time` vienen en microsegundos (primera fila `1735689600000000`) · Cuando se descarga ese mes · Entonces la primera fila de datos del archivo guardado empieza por `2025-01-01T00:00:00Z,` y la entrada del manifiesto tiene `Date.parse(first_ts) === 1735689600000`, igual que si el mismo instante viniera en milisegundos (`1735689600000`)
  · **Verifica:** `packages/backtest/src/datos/binance.test.ts` › «C7 · microsegundos desde 2025-01»
- **C8** · Dado dos páginas de `bitstamp-btcusd-ohlc.json` (la primera con 1000 velas y la segunda con 200, sin solaparse) · Cuando se descarga `bitstamp` `BTCUSD` de un mes que las cubre · Entonces hay dos llamadas a `fetch` a una ruta `/api/v2/ohlc/btcusd/` con `step=14400` y `limit=1000`; el `start` de la segunda es mayor que el timestamp de la última vela de la primera; y la suma de `rows` de lo guardado es 1200
  · **Verifica:** `packages/backtest/src/datos/bitstamp.test.ts` › «C8 · Bitstamp paginado»
- **C9** · Dado una descarga terminada con `ahora` = `2026-11-26T20:00:00Z` · Cuando se lee `data/manifest.json` con `JSON.parse` · Entonces la raíz es un arreglo; cada entrada tiene exactamente las claves `path`, `source_url`, `downloaded_at_utc`, `rows`, `first_ts`, `last_ts`, `sha256`; `rows` es un número; `path` empieza por `data/raw/`; `sha256` son 64 caracteres hexadecimales en minúscula iguales al sha256 de los bytes del archivo en disco; `downloaded_at_utc` es `2026-11-26T20:00:00Z` (o el mismo instante con milisegundos); y las entradas van ordenadas por `path`
  · **Verifica:** `packages/backtest/src/datos/manifiesto.test.ts` › «C9 · forma del manifiesto»
- **C10** · Dado un `fetch` que responde 503, luego 503 y luego 200 · Cuando se pide una URL con el cliente de `http.ts` · Entonces `fetch` se llama 3 veces, `sleep` se llama 2 veces con esperas w1 < w2, y se devuelve la respuesta 200
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «C10 · reintento con espera creciente»
- **C11** · Dado un `fetch` que siempre responde 503 · Cuando se pide una URL · Entonces `fetch` se llama exactamente `MAX_INTENTOS` veces (constante exportada por `http.ts`, ≥ 2) y la promesa se rechaza con un error que contiene `503`
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «C11 · se rinde tras MAX_INTENTOS»
- **C12** · Dado un `fetch` que responde 404 · Cuando se pide una URL · Entonces `fetch` se llama 1 vez, `sleep` no se llama y la promesa se rechaza
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «C12 · un 4xx no se reintenta»
- **C13** · Dado una primera descarga completa (para cada una de las 5 fuentes, con sus respuestas de prueba) de un rango de 2 meses · Cuando se corre la misma descarga por segunda vez · Entonces la segunda corrida no llama a `fetch` ni a `dukascopy-node`, y `data/manifest.json` queda byte a byte igual al de la primera
  · **Verifica:** `packages/backtest/src/datos/descargar.test.ts` › «C13 · correr dos veces no vuelve a bajar»
- **C14** · Dado un rango de 3 meses de `yahoo` `^NDX` cuyo tercer mes responde siempre 503 · Cuando se corre `descargar` · Entonces la orden termina en error (promesa rechazada o código de salida distinto de 0), los dos primeros meses quedan en `data/raw/` y en el manifiesto, y el tercero no aparece en ninguno de los dos
  · **Verifica:** `packages/backtest/src/datos/descargar.test.ts` › «C14 · un mes que falla no borra lo ya bajado»
- **C15** · Dado la fuente `desconocida` · Cuando se llama a `descargar('desconocida', …)` · Entonces se rechaza con un mensaje que nombra `yahoo`, `fred`, `dukascopy`, `binance` y `bitstamp`, sin llamar a `fetch` ni escribir en `data/`
  · **Verifica:** `packages/backtest/src/datos/descargar.test.ts` › «C15 · fuente desconocida»
- **C16** · Dado un `data/manifest.json` con 3 entradas cuyos archivos están en disco sin cambios · Cuando se corre `verificar-datos` · Entonces termina sin error (código 0)
  · **Verifica:** `packages/backtest/src/datos/verificar-datos.test.ts` › «C16 · todo calza»
- **C17** · Dado el mismo estado de C16 con un byte cambiado en uno de los 3 archivos · Cuando se corre `verificar-datos` · Entonces termina en error (código distinto de 0) y el mensaje contiene el `path` de ese archivo
  · **Verifica:** `packages/backtest/src/datos/verificar-datos.test.ts` › «C17 · sha256 que no calza hace fallar»
- **C18** · Dado el mismo estado de C16 con uno de los 3 archivos borrado · Cuando se corre `verificar-datos` · Entonces termina en error y el mensaje contiene el `path` del archivo que falta
  · **Verifica:** `packages/backtest/src/datos/verificar-datos.test.ts` › «C18 · archivo que falta hace fallar»
- **C19** · Dado una carpeta sin `data/manifest.json` · Cuando se corre `verificar-datos` · Entonces termina en error y el mensaje contiene `manifest.json`
  · **Verifica:** `packages/backtest/src/datos/verificar-datos.test.ts` › «C19 · sin manifiesto no hay verificación»
- **C20** · Dado `globalThis.fetch` reemplazado (`vi.stubGlobal`) por una función que lanza «red prohibida en tests» y `dukascopy-node` simulado con `vi.mock` · Cuando se corre `descargar` para cada una de las 5 fuentes con el `fetch` inyectado que sirve solo los archivos de `src/datos/__fixtures__/` · Entonces las 5 descargas terminan sin error y la función que lanza nunca se llamó
  · **Verifica:** `packages/backtest/src/datos/descargar.test.ts` › «C20 · los tests no usan la red»
- **C21** · Dado el paquete instalado (`test -d node_modules || pnpm install --frozen-lockfile`) · Cuando se corre `pnpm backtest descargar desconocida` · Entonces termina con código distinto de 0 y la salida nombra `yahoo`, `fred`, `dukascopy`, `binance` y `bitstamp` (no sale a la red: falla antes de elegir descargador)
  · **Verifica:** el comando, en su llamada, seguido de `echo $?` (no se corrió al escribir esta spec: el paquete aún no existe). Por qué no Vitest: prueba el enrutado real del CLI (`scripts/producto/gate-paso.mjs` → `pnpm --filter backtest run cli`). Nunca se corre con una fuente válida (RT-12).
- **C22** · Dado `packages/backtest/package.json` · Cuando se corre `node -e "const p=require('./packages/backtest/package.json');const d={...p.dependencies,...p.devDependencies};const ok=/^\d+\.\d+\.\d+$/.test(d['dukascopy-node']||'')&&!Object.keys(d).some(n=>/zip|retry|axios|got|node-fetch|undici|csv/i.test(n));process.exit(ok?0:1)"` desde la raíz · Entonces sale con código 0 (`dukascopy-node` con versión exacta, sin `^` ni `~`, y ninguna librería de ZIP, HTTP, reintentos o CSV)
  · **Verifica:** el comando (no se corrió al escribir esta spec: el archivo lo crea RF-02 en el bloque 1).
- **C23** · Dado la primera descarga de C13 (5 fuentes, 2 meses) · Cuando se lee cada archivo bajo `data/raw/` · Entonces todos terminan en `.csv` (ningún `.zip` ni `.json`); la primera línea es exactamente `ts_utc,open,high,low,close,volume` en los de `yahoo`, `dukascopy`, `binance` y `bitstamp`, y `date_utc,value` en los de `fred`; cada `ts_utc` calza con `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$` y cada `date_utc` con `^\d{4}-\d{2}-\d{2}$`; las filas van en orden ascendente sin valores repetidos en la primera columna; y los números usan punto decimal (ninguna celda numérica contiene `,` ni `;`)
  · **Verifica:** `packages/backtest/src/datos/descargar.test.ts` › «C23 · formato canónico de data/raw»
- **C24** · Dado un manifiesto con dos meses de `binance` `BTCUSDT` `4h` (`2024-01` con 3 velas y `2024-02` con 2) y un mes de `yahoo` `^GSPC`, con sus archivos en disco · Cuando se llama `leerCrudo(raiz, { fuente: 'binance', simbolo: 'BTCUSDT', timeframe: '4h' })` · Entonces devuelve 5 objetos `{ ts_utc, open, high, low, close, volume }` en orden ascendente de `ts_utc` (primero los de enero), con `open`, `high`, `low`, `close` y `volume` de tipo `number` iguales a los del archivo, y ninguno de `^GSPC`; y con `{ fuente: 'binance', simbolo: 'ETHUSDT', timeframe: '4h' }` (sin entradas) se rechaza con un mensaje que contiene `binance` y `ETHUSDT`
  · **Verifica:** `packages/backtest/src/datos/leer.test.ts` › «C24 · lector de data/raw para RF-04»

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo suben `packages/backtest/package.json` (`**/package.json`) y `pnpm-lock.yaml` en la tabla de `scripts/fabrica/riesgo.mjs`; el resto (`src/datos/**`) es bajo. La tanda completa ya es alta por otros bloques. No hay escrituras a la base (Supabase) ni al orquestador (n8n): nada irreversible; solo lecturas de fuentes públicas y archivos locales fuera de git (`data/` está en `.gitignore`). Seguridad: ninguna fuente pide clave (§7.1), así que no hay secretos que manejar; la dependencia nueva es cadena de suministro, se mitiga con versión exacta y lockfile (RNF-04). Lo subiría más tocar `packages/backtest/config/**` (fuera de alcance).
- **Riesgo de datos:** Yahoo es un endpoint no oficial que puede cambiar o limitar (§7.1); los tests no lo detectan porque usan respuestas de prueba. Una descarga real desde la nube rompería RT-12: nadie de la fábrica corre `descargar` con una fuente válida.
- **Riesgo de equivalencia:** si la forma real de una respuesta difiere del fixture escrito a mano (S2), la primera descarga en Actions falla y `verificar-datos` no llega a pasar: la corrida de RF-18 se detiene antes de usar datos dudosos (salida conservadora). Va a los pendientes del PR.
- **S1** · El paquete `packages/backtest` (con `package.json` de nombre `backtest` y script `cli`, que es lo que llama `scripts/producto/gate-paso.mjs`) y su punto de entrada `packages/backtest/src/cli.ts` los crea RF-02 en el bloque 1 (`01-spec-RF-02.md` §4 y S7). Si al construir el archivo de entrada tiene otro nombre, el enrutado va en ese archivo y el bloque 2 lo cita en su `01-spec.md` compuesto.
- **S2** · Las «respuestas grabadas» de §7.1 no se pueden grabar desde la nube (RT-12): se escriben a mano con la forma documentada de cada fuente y precios inventados; el ZIP de Binance se arma dentro del test a partir de un CSV del fixture. Cambiarlas por grabaciones reales queda en los pendientes del PR (issue §Respuestas, supuesto conservador).
- **S3** · Disposición de la caché: `data/raw/<fuente>/<símbolo sin caracteres fuera de [A-Za-z0-9_-]>/<timeframe>/<AAAA-MM>.csv`, un archivo por mes (RF-03 «caché por mes en `data/raw/`»). FRED, que entrega la serie entera, se parte por mes al guardar. `data/raw/eventos/` es de RF-04 y no entra al manifiesto.
- **S4** · `first_ts`, `last_ts` y `downloaded_at_utc` en ISO-8601 UTC (Spec §7.5 y RNF-07; en FRED, `first_ts` y `last_ts` son la primera y la última `date_utc` del archivo); `rows` = filas de datos del archivo guardado sin encabezado (en FRED cuentan también los días sin dato, que se guardan con `value` vacío; los huecos los trata quien la use).
- **S5** · Rango por defecto de cada fuente: desde 2005-01 para Yahoo (RN-24 diseño desde 2005-01-01; DE-10), 2003-01 para Dukascopy (§7.1 «2003+», cubre «todo el histórico disponible» de los no vistos de RN-24), 2017-08 para Binance (§7.1), 2011-01 a 2017-12 para Bitstamp (RF-03) y la serie completa de FRED; hasta 2026-10, último mes completo antes del fin del período de prueba (RN-24, 2026-11-01). Así ningún mes del rango por defecto está en curso.
- **S6** · Sin `data/manifest.json`, `verificar-datos` falla (C19) y un archivo del manifiesto que falta en disco también (C18): es el supuesto conservador (nada sin verificar pasa como verificado).
- **S7** · `source_url` de Dukascopy: la librería no expone una URL pública; se guarda un identificador reproducible con la versión de la librería, el instrumento, el timeframe y el mes (p. ej. `dukascopy-node@<versión>?i=xauusd&tf=h1&mes=2024-01`).
- **S8** · Cada archivo de `data/raw/` es un CSV canónico de Spec §7.5 (UTF-8, coma, punto decimal, ISO-8601 UTC), no la respuesta cruda: así el sha256 del manifiesto es de un formato que no depende de la fuente, y RF-04 lee un solo formato (`01-spec-RF-04.md` §3 NO y S8 dejan aquí el formato de `data/raw/` y el lector). `ts_utc` es el instante de apertura de la vela que da la fuente, sin redondear (RF-04 S1 marca la vela por su apertura). La integridad de la fuente se comprueba antes de convertir (`.CHECKSUM` de Binance sobre los bytes del ZIP); el ZIP no se guarda.
- **S9** · Una vela de Yahoo con algún precio `null` (día sin cotización en la respuesta) no se guarda: no se inventan precios (issue §Respuestas, supuesto conservador). El volumen `null` se guarda como `0`.

## 7. Preguntas abiertas
- P1 · ¿Quién deja en git el primer `data/manifest.json` real (la corrida de Actions no commitea y deja el manifiesto en el bucket `datos-mercado`)? · **Bloquea:** no · **Se resuelve con:** Spec §2.5 «`data/manifest.json` (en git)» y §7.1 «el mismo manifiesto» en `datos-mercado/`; `01-spec-RF-18.md` P2 pregunta lo mismo y `01-spec-RF-17.md` lee el del bucket; mientras, S6.
- P2 · ¿El rango por defecto de S5 es el que quiere Sergio para Yahoo (2005-01) y Dukascopy (2003-01)? El ejemplo de §7.1 baja Dukascopy desde 2005-01-01 y la misma fila dice «2003+» · **Bloquea:** no · **Se resuelve con:** Spec RN-24 y §7.1; queda en los pendientes del PR (issue §Respuestas, supuesto conservador).

## 8. Fuera de la Spec
- Nada: el issue pide RF-03 tal como está en la Spec §3.3 y §7.1, y sus Respuestas coinciden con D-01 y D-11. El
  lector `leerCrudo` no es una funcionalidad nueva: es la cara de lectura del formato de `data/raw/` que esta RF fija y
  que RF-04 consume (S8).
