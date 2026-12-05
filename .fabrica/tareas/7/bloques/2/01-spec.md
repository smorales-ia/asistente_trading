# Spec · bloque 2/9 · datos: descargas, velas alineadas, eventos macro, manifiesto (tarea 7)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-03 · C1». -->

- **Bloque:** 2/9 · **RF:** RF-03, RF-04 · **Base:** sí

---

<!-- 01-spec-RF-03.md -->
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

---

<!-- 01-spec-RF-04.md -->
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
