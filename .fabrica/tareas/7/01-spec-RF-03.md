# Spec · tarea 7 · RF-03 · Descarga reproducible (`pnpm backtest descargar <fuente>`)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 2 «datos», junto con RF-04)

## 1. Objetivo
El CLI del backtest gana dos órdenes: `pnpm backtest descargar <fuente>`, que baja las velas y series de las cinco fuentes
gratuitas mes por mes a `packages/backtest/data/raw/`, sin volver a bajar lo que ya está, y deja cada archivo con su
sha256 en `data/manifest.json`; y `pnpm backtest verificar-datos`, que falla si un archivo ya no calza con el manifiesto.
Sirve a la corrida en Actions (RF-18) y al PC: es la base de la reproducibilidad del backtest (RNF-08).

## 2. Contexto (fuentes)
- Spec §3.3 RF-03 (requisito y «Listo cuando») · §3.4 (bloque 2) · §2.5 (árbol de `packages/backtest`: `data/` fuera de git, `data/manifest.json` en git).
- Spec §7.1 (por fuente: endpoint, forma, límites conocidos; Dukascopy por meses con pausa de 2–3 s; Binance con `.CHECKSUM` y timestamps en microsegundos desde 2025-01; Bitstamp paginado; FRED sin clave y con redirecciones; «los tests nunca usan la red»: respuestas grabadas en `packages/backtest/src/datos/__fixtures__/`).
- Spec §15 D-01 ✅ (FRED `DTWEXBGS`, `DGS10`) y D-11 ✅ (Yahoo para `^GSPC`, `^NDX`, `^GDAXI`; plata desde Dukascopy; Stooq no se usa en automático).
- Spec §5 RN-24 (períodos: diseño desde 2005-01-01, prueba hasta 2026-11-01, no vistos con «todo el histórico disponible»): fija el rango por defecto (S5).
- Spec §2.3 DE-12 y §11 RT-12 (la nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Binance; tests con fixtures) · §10 RNF-04 (dependencias fijadas en `pnpm-lock.yaml`) y RNF-08 (manifiesto con sha256).
- `issue.md` §Respuestas «Fuentes de datos (RF-03, D-01, D-11)» y «Si algo de la Spec no alcanza… el supuesto más conservador» (S1–S7).
- ADR-002 (backtest en TypeScript; `packages/backtest` es un CLI Node) · skill `stack-app` §Paquetes y §Base (dependencia nueva con versión exacta, solo si la Spec la nombra: RF-03 nombra `dukascopy-node`).
- Mapa: RF-03 sin ⚠. No hay adjuntos.

## 3. Alcance
**SÍ**
- Catálogo fijo de lo que se baja, por fuente: Yahoo `^GSPC`, `^NDX`, `^GDAXI` diario; FRED `DTWEXBGS`, `DGS10`; Dukascopy XAUUSD, EURUSD, USDJPY, XAGUSD, DAX en 1h; Binance BTCUSDT y ETHUSDT en 4h y 1d; Bitstamp BTCUSD 4h (paso 14400) de 2011 a 2017.
- Un descargador por fuente con el endpoint de Spec §7.1 (Yahoo gráfico v8, FRED `fredgraph.csv`, `dukascopy-node`, ZIP mensual de Binance verificado contra su `.CHECKSUM`, Bitstamp `ohlc` paginado).
- Caché por mes: un archivo por fuente + símbolo + timeframe + mes bajo `packages/backtest/data/raw/`; correr dos veces no vuelve a pedir a la red lo que ya está en disco y en el manifiesto.
- Reintentos con espera creciente ante error de red, 429 o 5xx; sin reintento ante otro 4xx.
- Pausa de 2–3 s entre dos meses seguidos de Dukascopy.
- `packages/backtest/data/manifest.json` con una entrada por archivo: `path`, `source_url`, `downloaded_at_utc`, `rows`, `first_ts`, `last_ts`, `sha256`.
- Timestamps de Binance en milisegundos o en microsegundos (desde 2025-01) leídos como el mismo instante.
- `pnpm backtest verificar-datos`: recalcula el sha256 de cada archivo del manifiesto y falla si alguno no calza o falta.
- Las órdenes `descargar` y `verificar-datos` en el CLI del paquete; una fuente desconocida falla sin tocar la red.
- La dependencia `dukascopy-node` con versión exacta en `packages/backtest/package.json` y en `pnpm-lock.yaml`.
- Tests co-ubicados que nunca usan la red: respuestas grabadas en `src/datos/__fixtures__/`, `fetch` inyectado y `dukascopy-node` simulado con `vi.mock`.

**NO**
- Correr una descarga real desde la nube de la fábrica (RT-12, DE-12): ni el constructor, ni el probador, ni el auditor ejecutan `pnpm backtest descargar <fuente válida>`.
- Commitear un `data/manifest.json` o archivos de `data/raw/` con datos inventados: el primer manifiesto real lo deja la primera descarga en Actions o en el PC (S6).
- Construir velas 4h/diarias alineadas a `session_close_utc` ni bajar los eventos macro del Fed y del BLS (`events/*.csv`): es RF-04, bloque 2 de esta misma tanda (→ #7 RF-04 · Spec §3.3).
- Subir o bajar datos del bucket `datos-mercado/` de Storage y el workflow que descarga en Actions (→ #7 RF-18 · Spec §3.3, §7.1).
- La pantalla «Datos» que muestra el manifiesto (→ #7 RF-17 · Spec §3.2).
- Respaldos manuales de §7.1 (Stooq, export manual de Dukascopy, Yahoo como último recurso diario, REST `/api/v3/klines` de Binance): Stooq no se usa en automático (D-11) y el resto no lo pide RF-03.
- Tocar `packages/backtest/config/**` (pre-registro, riesgo alto) o `packages/radar-core/**`: el catálogo de descarga vive en `src/datos/`.
- Otra dependencia nueva: ni lector de ZIP, ni cliente HTTP, ni librería de reintentos (`node:zlib`, `node:crypto` y `fetch` de Node 22 alcanzan).
- Crear el paquete `packages/backtest` (su `package.json`, `tsconfig`, configuración de Vitest y el CLI base): lo crea RF-02 en el bloque 1 de esta tanda (→ #7 RF-02 · Spec §3.3, §3.4); aquí solo se agregan órdenes y una dependencia (S1).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/datos/fuentes.ts` | crear | catálogo por fuente: símbolos, timeframe y rango por defecto |
| `packages/backtest/src/datos/fuentes.test.ts` | crear | C1 |
| `packages/backtest/src/datos/http.ts` | crear | `fetch` inyectable con reintentos y espera creciente (`sleep` inyectable) |
| `packages/backtest/src/datos/http.test.ts` | crear | C10, C11, C12 |
| `packages/backtest/src/datos/manifiesto.ts` | crear | leer y escribir `data/manifest.json`, sha256 de un archivo |
| `packages/backtest/src/datos/manifiesto.test.ts` | crear | C9 |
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
| `packages/backtest/src/datos/descargar.test.ts` | crear | C13, C14, C15, C20 |
| `packages/backtest/src/datos/verificar-datos.ts` | crear | orden `verificar-datos` |
| `packages/backtest/src/datos/verificar-datos.test.ts` | crear | C16, C17, C18, C19 |
| `packages/backtest/src/datos/__fixtures__/` | crear | respuestas grabadas, pequeñas y con valores inventados, una por fuente (S2) |
| `packages/backtest/src/cli.ts` | modificar | enrutar `descargar` y `verificar-datos` (el archivo lo crea RF-02, S1) |
| `packages/backtest/package.json` | modificar | `dukascopy-node` en `dependencies` con versión exacta |
| `pnpm-lock.yaml` | modificar | lo que agrega `pnpm install` por `dukascopy-node` |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de RF-03). En todos, la carpeta del paquete es una carpeta temporal del test, el reloj
(`ahora`) y la espera (`sleep`) son inyectados y `fetch` es un doble del test.
- **C1** · Dado el catálogo exportado por `fuentes.ts` · Cuando el test lo lee · Entonces trae exactamente estas fuentes y entradas: `yahoo` → `^GSPC`, `^NDX`, `^GDAXI` en `1d`; `fred` → `DTWEXBGS`, `DGS10`; `dukascopy` → `XAUUSD`, `EURUSD`, `USDJPY`, `XAGUSD`, `DAX` en `1h`; `binance` → `BTCUSDT` y `ETHUSDT`, cada uno en `4h` y en `1d`, desde `2017-08`; `bitstamp` → `BTCUSD` en `4h` desde `2011-01` hasta `2017-12`; y ninguna fuente llamada `stooq`
  · **Verifica:** `packages/backtest/src/datos/fuentes.test.ts` › «C1 · catálogo de RF-03»
- **C2** · Dado una respuesta grabada del gráfico v8 de `^GSPC` para enero de 2024 con 21 velas · Cuando se descarga `yahoo` `^GSPC` del mes `2024-01` · Entonces `fetch` se llama una vez con una URL que empieza por `https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?` y contiene `interval=1d`, `period1=1704067200` y `period2=1706745600`; queda un archivo en `data/raw/yahoo/` cuyo nombre contiene `2024-01`, y su entrada del manifiesto tiene `rows` = 21
  · **Verifica:** `packages/backtest/src/datos/yahoo.test.ts` › «C2 · Yahoo un mes con el endpoint v8»
- **C3** · Dado una respuesta grabada de FRED para `DGS10` · Cuando se descarga `fred` `DGS10` · Entonces `fetch` se llama con una URL que empieza por `https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10`, sin parámetro `api_key`, y sin la opción `redirect: 'manual'` ni `redirect: 'error'`; quedan archivos en `data/raw/fred/` con sus entradas en el manifiesto
  · **Verifica:** `packages/backtest/src/datos/fred.test.ts` › «C3 · FRED sin clave y siguiendo redirecciones»
- **C4** · Dado `dukascopy-node` simulado con `vi.mock` que devuelve velas grabadas · Cuando se descarga `dukascopy` `XAUUSD` de `2024-01` a `2024-02` · Entonces la función de la librería se llama dos veces (una por mes) con timeframe `h1` y con el primer y último instante de cada mes; entre la primera y la segunda llamada `sleep` se llama con un valor entre 2000 y 3000 ms (ambos incluidos); quedan dos archivos en `data/raw/dukascopy/` con `2024-01` y `2024-02` en el nombre
  · **Verifica:** `packages/backtest/src/datos/dukascopy.test.ts` › «C4 · Dukascopy mes a mes con pausa de 2–3 s»
- **C5** · Dado un ZIP de `BTCUSDT` `4h` de `2024-01` con 186 filas y un `.CHECKSUM` cuyo sha256 calza · Cuando se descarga ese mes · Entonces `fetch` pide `https://data.binance.vision/data/spot/monthly/klines/BTCUSDT/4h/BTCUSDT-4h-2024-01.zip` y la misma URL terminada en `.zip.CHECKSUM`; queda un archivo en `data/raw/binance/` con su entrada en el manifiesto y `rows` = 186
  · **Verifica:** `packages/backtest/src/datos/binance.test.ts` › «C5 · Binance ZIP mensual con CHECKSUM que calza»
- **C6** · Dado un ZIP de `ETHUSDT` `1d` de `2024-01` y un `.CHECKSUM` con otro sha256 · Cuando se descarga ese mes · Entonces la descarga se rechaza con un error cuyo mensaje contiene `ETHUSDT-1d-2024-01.zip`, no queda ningún archivo de ese mes en `data/raw/` y el manifiesto no tiene entrada para él
  · **Verifica:** `packages/backtest/src/datos/binance.test.ts` › «C6 · CHECKSUM que no calza no guarda nada»
- **C7** · Dado un ZIP de `BTCUSDT` `1d` de `2025-01` cuyos `open_time` vienen en microsegundos (primera fila `1735689600000000`) · Cuando se descarga ese mes · Entonces la entrada del manifiesto tiene `Date.parse(first_ts) === 1735689600000` (2025-01-01 00:00 UTC), igual que si el mismo instante viniera en milisegundos
  · **Verifica:** `packages/backtest/src/datos/binance.test.ts` › «C7 · microsegundos desde 2025-01»
- **C8** · Dado dos páginas grabadas de Bitstamp (la primera con 1000 velas y la segunda con 200, sin solaparse) · Cuando se descarga `bitstamp` `BTCUSD` de un mes que las cubre · Entonces hay dos llamadas a `fetch` a una ruta `/api/v2/ohlc/btcusd/` con `step=14400` y `limit=1000`; el `start` de la segunda es mayor que el timestamp de la última vela de la primera; y la suma de `rows` de lo guardado es 1200
  · **Verifica:** `packages/backtest/src/datos/bitstamp.test.ts` › «C8 · Bitstamp paginado»
- **C9** · Dado una descarga terminada con `ahora` = `2026-11-26T20:00:00Z` · Cuando se lee `data/manifest.json` · Entonces cada entrada tiene exactamente las claves `path`, `source_url`, `downloaded_at_utc`, `rows`, `first_ts`, `last_ts`, `sha256`; `path` empieza por `data/raw/`; `sha256` son 64 caracteres hexadecimales iguales al sha256 de los bytes del archivo en disco; `downloaded_at_utc` es `2026-11-26T20:00:00Z` (o el mismo instante con milisegundos); y las entradas van ordenadas por `path`
  · **Verifica:** `packages/backtest/src/datos/manifiesto.test.ts` › «C9 · forma del manifiesto»
- **C10** · Dado un `fetch` que responde 503, luego 503 y luego 200 · Cuando se pide una URL con el cliente de `http.ts` · Entonces `fetch` se llama 3 veces, `sleep` se llama 2 veces con esperas w1 < w2, y se devuelve la respuesta 200
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «C10 · reintento con espera creciente»
- **C11** · Dado un `fetch` que siempre responde 503 · Cuando se pide una URL · Entonces `fetch` se llama exactamente `MAX_INTENTOS` veces (constante exportada por `http.ts`, ≥ 2) y la promesa se rechaza
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «C11 · se rinde tras MAX_INTENTOS»
- **C12** · Dado un `fetch` que responde 404 · Cuando se pide una URL · Entonces `fetch` se llama 1 vez, `sleep` no se llama y la promesa se rechaza
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «C12 · un 4xx no se reintenta»
- **C13** · Dado una primera descarga completa (para cada una de las 5 fuentes, con sus respuestas grabadas) de un rango de 2 meses · Cuando se corre la misma descarga por segunda vez · Entonces la segunda corrida no llama a `fetch` ni a `dukascopy-node`, y `data/manifest.json` queda byte a byte igual al de la primera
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
- **C20** · Dado `globalThis.fetch` reemplazado por una función que lanza «red prohibida en tests» y `dukascopy-node` simulado con `vi.mock` · Cuando se corre `descargar` para cada una de las 5 fuentes con el `fetch` inyectado que sirve solo los archivos de `src/datos/__fixtures__/` · Entonces las 5 descargas terminan sin error y la función que lanza nunca se llamó
  · **Verifica:** `packages/backtest/src/datos/descargar.test.ts` › «C20 · los tests no usan la red»
- **C21** · Dado el paquete instalado (`test -d node_modules || pnpm install --frozen-lockfile`) · Cuando se corre `pnpm backtest descargar desconocida` · Entonces termina con código distinto de 0 y la salida nombra `yahoo`, `fred`, `dukascopy`, `binance` y `bitstamp` (no sale a la red: falla antes de elegir descargador)
  · **Verifica:** el comando, en su llamada, seguido de `echo $?` (no se corrió al escribir esta spec: el paquete aún no existe). Por qué no Vitest: prueba el enrutado real del CLI (`scripts/producto/gate-paso.mjs` → `pnpm --filter backtest run cli`). Nunca se corre con una fuente válida (RT-12).
- **C22** · Dado `packages/backtest/package.json` · Cuando se corre `node -e "const p=require('./packages/backtest/package.json');const d={...p.dependencies,...p.devDependencies};const ok=/^\d+\.\d+\.\d+$/.test(d['dukascopy-node']||'')&&!Object.keys(d).some(n=>/zip|retry|axios|got|node-fetch|undici/i.test(n));process.exit(ok?0:1)"` desde la raíz · Entonces sale con código 0 (`dukascopy-node` con versión exacta, sin `^` ni `~`, y ninguna librería de ZIP, HTTP o reintentos)
  · **Verifica:** el comando (no se corrió al escribir esta spec: el archivo lo crea RF-02 en el bloque 1).

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo suben `packages/backtest/package.json` (`**/package.json`) y `pnpm-lock.yaml` en la tabla de `scripts/fabrica/riesgo.mjs`; el resto (`src/datos/**`) es bajo. No hay escrituras a la base ni al orquestador (nada irreversible): solo lecturas de fuentes públicas y archivos locales fuera de git. Seguridad: ninguna fuente pide clave (§7.1), así que no hay secretos que manejar; la dependencia nueva es cadena de suministro, se mitiga con versión exacta y lockfile (RNF-04). Lo subiría más tocar `packages/backtest/config/**` (fuera de alcance).
- **Riesgo de datos:** Yahoo es un endpoint no oficial que puede cambiar o limitar (§7.1); los tests no lo detectan porque usan respuestas grabadas. Una descarga real desde la nube rompería RT-12: nadie de la fábrica corre `descargar` con una fuente válida.
- **S1** · El paquete `packages/backtest` (con `package.json` de nombre `backtest` y script `cli`, que es lo que llama `scripts/producto/gate-paso.mjs`) y su punto de entrada `packages/backtest/src/cli.ts` los crea RF-02 en el bloque 1 (Spec §3.4). Si la spec de RF-02 nombra otro archivo de entrada, el enrutado va en ese archivo y el bloque 2 lo cita en su `01-spec.md` compuesto.
- **S2** · Las «respuestas grabadas» de §7.1 no se pueden grabar desde la nube (RT-12): se escriben a mano con la forma documentada de cada fuente y precios inventados; el ZIP de Binance puede armarse dentro del test a partir de un CSV del fixture. Cambiarlas por grabaciones reales queda en los pendientes del PR (issue §Respuestas, supuesto conservador).
- **S3** · Disposición de la caché: `data/raw/<fuente>/<símbolo sin caracteres fuera de [A-Za-z0-9_-]>/<timeframe>/<AAAA-MM>.<ext>`, un archivo por mes (RF-03 «caché por mes en `data/raw/`»). FRED, que entrega la serie entera, se parte por mes al guardar.
- **S4** · `first_ts`, `last_ts` y `downloaded_at_utc` en ISO-8601 UTC (Spec §7.5 para los CSV canónicos y RNF-07); `rows` = filas de datos del archivo guardado sin encabezado (en FRED cuentan también los días sin dato, que vienen vacíos y se guardan tal cual; los huecos los trata RF-04).
- **S5** · Rango por defecto de cada fuente: desde 2005-01 para Yahoo (RN-24 diseño desde 2005-01-01; DE-10), 2003-01 para Dukascopy (§7.1 «2003+», cubre «todo el histórico disponible» de los no vistos de RN-24), 2017-08 para Binance (§7.1), 2011-01 a 2017-12 para Bitstamp (RF-03) y la serie completa de FRED; hasta 2026-10, último mes completo antes del fin del período de prueba (RN-24, 2026-11-01). Así ningún mes del rango por defecto está en curso.
- **S6** · Sin `data/manifest.json`, `verificar-datos` falla (C19) y un archivo del manifiesto que falta en disco también (C18): es el supuesto conservador (nada sin verificar pasa como verificado).
- **S7** · `source_url` de Dukascopy: la librería no expone una URL pública; se guarda un identificador reproducible con la versión de la librería, el instrumento, el timeframe y el mes (p. ej. `dukascopy-node@<versión>?i=xauusd&tf=h1&mes=2024-01`).

## 7. Preguntas abiertas
- P1 · ¿Quién deja en git el primer `data/manifest.json` real (la corrida de Actions no commitea y la pantalla «Datos», RF-17, lo lee)? · **Bloquea:** no · **Se resuelve con:** spec de RF-18 y RF-17 de esta tanda (Spec §3.2, §7.1 «el mismo manifiesto» en `datos-mercado/`); mientras, S6.
- P2 · ¿El rango por defecto de S5 es el que quiere Sergio para Yahoo (2005-01) y Dukascopy (2003-01)? · **Bloquea:** no · **Se resuelve con:** Spec RN-24 y §7.1; queda en los pendientes del PR (issue §Respuestas, supuesto conservador).

## 8. Fuera de la Spec
- Nada: el issue pide RF-03 tal como está en la Spec §3.3 y §7.1, y sus Respuestas coinciden con D-01 y D-11.
