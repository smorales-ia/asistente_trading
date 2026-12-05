# Spec · tarea 46 · Backtest: Yahoo en un pedido por serie y esperas largas ante 429

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** fix · **Scope:** backtest · **Issue:** #46

## 1. Objetivo
La descarga de Yahoo (`pnpm backtest descargar yahoo`) pasa de un pedido por mes (~790 pedidos seguidos) a **un pedido
por serie**, y ante un 429 espera mucho más (15 s que se duplican, respetando `Retry-After`). Es para que la corrida
automática del backtest en GitHub Actions (RF-18) pase el paso de datos, que el 5-dic-2026 se cayó con `HTTP 429 tras 4
intentos` en el primer pedido a Yahoo. La caché por mes, el formato de `data/raw/` y el manifiesto no cambian.

## 2. Contexto (fuentes)
- **Spec RF-03** (§3.3): descarga reproducible de Yahoo (`^GSPC`, `^NDX`, `^GDAXI`, diario, endpoint v8), «caché por mes
  en `data/raw/`, reintentos con espera creciente y `data/manifest.json` (`path, source_url, downloaded_at_utc, rows,
  first_ts, last_ts, sha256`)»; Listo cuando «Correr dos veces no vuelve a bajar lo que ya está … los tests usan
  respuestas grabadas, nunca la red».
- **Spec §7.1** (fila Yahoo): «No oficial: puede cambiar o limitar; bajar **una vez**»; el pedido es
  `GET …/v8/finance/chart/%5EGSPC?interval=1d&period1=…&period2=…`.
- **D-11** (§15, cerrada): Yahoo es la fuente de los tres índices diarios.
- **DE-12** (§2.3) y **RT-12** (§11): las descargas corren en Actions o en el PC; la fábrica solo prueba con datos
  inventados, nunca sale a la red.
- **RN-25** (§5): el pre-registro firmado (tag `prereg-2026-12-05`) cubre `packages/backtest/config/**`, que este cambio no toca.
- **RF-18** (§3.3): la corrida automática hace «datos» antes de los bloques; es la que falló y la que se relanza.
- Spec de origen del descargador: `.fabrica/tareas/7/01-spec-RF-03.md` (C2, C10–C14, S3: caché `data/raw/<fuente>/<símbolo>/<tf>/<AAAA-MM>.csv`; FRED ya baja la serie entera y la parte por mes al guardar).
- ADR-002 (backtest en TypeScript). Skills `stack-app` §Tests (Vitest co-ubicado, sin red) y `reglas-proyecto`.
- Sin ⚠ en las filas del mapa leídas (RF-03, §7.1, D-11, RT-12). Sin adjuntos.

## 3. Alcance
**SÍ**
- `descargarYahoo` hace **un solo `GET`** por serie (símbolo + timeframe) con `period1` = inicio UTC del primer mes
  pendiente y `period2` = inicio UTC del mes siguiente al último pendiente; reparte la respuesta por mes con
  `velasYahoo` y llama `guardar` solo para los meses pendientes que traen velas (issue §Qué se necesita 1).
- Cada mes guardado conserva la ruta, el formato CSV y las 7 claves del manifiesto de hoy; su `source_url` es la URL de
  ese único pedido (RF-03).
- Los meses ya cubiertos que quedan en medio del rango pedido no se reescriben ni cambian su entrada del manifiesto.
- Un mes pendiente sin velas en la respuesta queda anotado en `data/meses-sin-datos.json` como hoy (lo hace
  `descargar.ts`, sin cambios) y no se vuelve a pedir.
- Si no falta ningún mes, no hay pedido (RF-03; issue punto 3).
- `pedirConReintentos` recibe un **cuarto parámetro opcional** de reintentos: `{ intentos, esperaBaseMs, esperaMaxMs }`.
  Con él: hasta `intentos` intentos; espera antes del reintento k (k = 1, 2, …) = `esperaBaseMs × 2^(k−1)`; si la
  respuesta reintentable trae `Retry-After` con un entero de segundos, la espera es
  `min(max(calendario, Retry-After × 1000), esperaMaxMs)`; si `Retry-After` no es un entero de segundos (p. ej. una
  fecha HTTP), se usa el calendario. El error final dice `tras <intentos> intentos` (issue punto 2).
- Sin el cuarto parámetro el comportamiento es el de hoy: `MAX_INTENTOS` (4), esperas 1, 2 y 4 s y `Retry-After` ignorado.
- Yahoo pasa la opción `REINTENTOS_YAHOO = { intentos: 6, esperaBaseMs: 15000, esperaMaxMs: 300000 }` (exportada de
  `yahoo.ts`): esperas 15, 30, 60, 120 y 240 s (los valores del ejemplo del issue).
- Los tests se adaptan (issue §Límites): el servidor falso de Yahoo de `descargar.test.ts` devuelve velas para cada mes
  del rango pedido, y el C14 de RF-03 pasa a probar que una serie que falla no borra la serie ya bajada.

**NO**
- `packages/backtest/config/**` (pre-registro firmado, RN-25; riesgo alto) ni su `canonical_hash`.
- `.github/workflows/backtest-corrida.yml` (ni su `timeout-minutes`), `packages/backtest/src/corrida/**`, ni relanzar la
  corrida: lo hace Sergio con «Run workflow» (issue §Para qué).
- Las demás fuentes (`fred.ts`, `binance.ts`, `bitstamp.ts`, `dukascopy.ts`) y `src/eventos/eventos.ts`: siguen
  llamando `pedirConReintentos` sin el cuarto parámetro.
- `descargar.ts`, `fuentes.ts` (catálogo y rango por defecto), `manifiesto.ts`, `csv.ts`: sin cambios.
- Una pausa entre series o entre fuentes, o un caché de la respuesta completa: el issue no lo pide.
- Los tests C10, C11 y C12 de `http.test.ts` y el C2 de `yahoo.test.ts`: se conservan tal cual (solo se agregan casos).
- Dependencias nuevas.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/datos/yahoo.ts` | modificar | un pedido por serie; `REINTENTOS_YAHOO`; comentario de cabecera |
| `packages/backtest/src/datos/http.ts` | modificar | cuarto parámetro opcional de reintentos con `Retry-After` |
| `packages/backtest/src/datos/yahoo.test.ts` | modificar | casos C1–C5 (se agregan; C2 de RF-03 intacto) |
| `packages/backtest/src/datos/http.test.ts` | modificar | casos C6–C10 (se agregan; C10–C12 de RF-03 intactos) |
| `packages/backtest/src/datos/descargar.test.ts` | modificar | servidor falso con velas en cada mes; C14 adaptado (C11); caso C12 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 46`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/46/` · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas).

**Del cambio** (los casos nuevos van en un `describe('#46 · …')` para no chocar con los nombres C1..Cn de RF-03):

- **C1** · Dado una raíz temporal vacía y un `fetch` falso que, para cualquier pedido a `query1.finance.yahoo.com`,
  devuelve 3 velas diarias inventadas al inicio de cada mes entre `period1` y `period2` (días 1, 2 y 3 a las 00:00 UTC)
  · Cuando se corre `descargar('yahoo', { desde: '2024-01', hasta: '2024-03', simbolo: '^GSPC', … })` · Entonces `fetch`
  se llama 1 vez, con `period1=1704067200`, `period2=1711929600` e `interval=1d`; quedan 3 archivos
  `data/raw/yahoo/GSPC/1d/2024-01.csv`, `2024-02.csv` y `2024-03.csv`; `data/manifest.json` tiene 3 entradas, cada una con
  `rows` = 3, `first_ts` = `<mes>-01T00:00:00Z` y `source_url` igual a la URL de ese único pedido
  · **Verifica:** `packages/backtest/src/datos/yahoo.test.ts` › «#46 · …» › «C1 · un solo pedido para varios meses»
- **C2** · Dado el `fetch` de C1 y una primera corrida `desde: '2024-02', hasta: '2024-02'` con `ahora` =
  `2026-11-26T20:00:00Z` · Cuando se corre otra vez con `desde: '2024-01', hasta: '2024-03'` y `ahora` =
  `2026-11-27T08:00:00Z` · Entonces la segunda corrida hace 1 pedido con `period1=1704067200` y `period2=1711929600`;
  la entrada del manifiesto de `2024-02` es idéntica a la de la primera corrida (mismo `downloaded_at_utc`
  `2026-11-26T20:00:00Z` y mismo `sha256`), y las de `2024-01` y `2024-03` llevan `2026-11-27T08:00:00Z`
  · **Verifica:** `packages/backtest/src/datos/yahoo.test.ts` › «#46 · …» › «C2 · meses ya bajados en medio del rango»
- **C3** · Dado un `fetch` falso que devuelve velas para enero y marzo de 2024 y ninguna para febrero · Cuando se corre
  `descargar('yahoo', { desde: '2024-01', hasta: '2024-03', simbolo: '^GSPC', … })` y después la misma orden otra vez ·
  Entonces tras la primera hay archivos de `2024-01` y `2024-03` y no de `2024-02`; `data/meses-sin-datos.json` vale
  `{ "data/raw/yahoo/GSPC/1d/": ["2024-02"] }`; y la segunda orden no llama a `fetch`
  · **Verifica:** `packages/backtest/src/datos/yahoo.test.ts` › «#46 · …» › «C3 · mes sin velas dentro del rango»
- **C4** · Dado la raíz que dejó una corrida completa de C1 · Cuando se corre la misma orden otra vez · Entonces `fetch`
  no se llama y `data/manifest.json` queda byte a byte igual
  · **Verifica:** `packages/backtest/src/datos/yahoo.test.ts` › «#46 · …» › «C4 · sin meses pendientes no hay pedido»
- **C5** · Dado un `fetch` falso que a Yahoo siempre responde 429 sin `Retry-After` y un `sleep` espía · Cuando se corre
  `descargar('yahoo', { desde: '2024-01', hasta: '2024-03', simbolo: '^GSPC', … })` · Entonces la promesa se rechaza con un
  error que contiene `HTTP 429 tras 6 intentos`; `fetch` se llamó 6 veces; `sleep` recibió en orden
  `[15000, 30000, 60000, 120000, 240000]`; no hay archivos en `data/raw/yahoo/` ni existe `data/meses-sin-datos.json`
  · **Verifica:** `packages/backtest/src/datos/yahoo.test.ts` › «#46 · …» › «C5 · Yahoo usa la espera larga ante 429»
- **C6** · Dado un `fetch` que siempre responde 429 sin cabeceras · Cuando se llama
  `pedirConReintentos(url, { fetch, sleep }, undefined, { intentos: 6, esperaBaseMs: 15000, esperaMaxMs: 300000 })` ·
  Entonces `fetch` se llama 6 veces, `sleep` recibe `[15000, 30000, 60000, 120000, 240000]` y la promesa se rechaza con un
  error que contiene `429` y `tras 6 intentos`
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «#46 · …» › «C6 · 429 seguido: 6 intentos con 15 a 240 s»
- **C7** · Dado un `fetch` que responde 429 con `Retry-After: 90` y luego 200 · Cuando se llama `pedirConReintentos` con la
  opción de C6 · Entonces `sleep` se llama 1 vez con `90000` y se devuelve la respuesta 200
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «#46 · …» › «C7 · Retry-After en segundos»
- **C8** · Dado, con la opción de C6, tres casos de un 429 seguido de 200: `Retry-After: 5`, `Retry-After: 100000` y
  `Retry-After: Wed, 21 Oct 2026 07:28:00 GMT` · Cuando se llama `pedirConReintentos` en cada uno · Entonces `sleep` se
  llama 1 vez con `15000`, `300000` y `15000` respectivamente
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «#46 · …» › «C8 · Retry-After bajo el calendario, sobre el tope o con fecha»
- **C9** · Dado un `fetch` que siempre responde 429 con `Retry-After: 90` · Cuando se llama
  `pedirConReintentos(url, { fetch, sleep })` sin cuarto parámetro · Entonces `fetch` se llama `MAX_INTENTOS` (4) veces,
  `sleep` recibe `[1000, 2000, 4000]` y el error contiene `tras 4 intentos`
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «#46 · …» › «C9 · sin la opción, las esperas de siempre»
- **C10** · Dado un `fetch` que responde 404 · Cuando se llama `pedirConReintentos` con la opción de C6 · Entonces `fetch`
  se llama 1 vez, `sleep` no se llama y la promesa se rechaza con un error que contiene `404`
  · **Verifica:** `packages/backtest/src/datos/http.test.ts` › «#46 · …» › «C10 · con la opción, un 404 no se reintenta»
- **C11** · Dado el servidor falso de `descargar.test.ts` que a `^NDX` (ruta con `%5ENDX`) siempre responde 503 y a los
  demás símbolos devuelve velas en cada mes · Cuando se corre `descargar('yahoo', { desde: '2024-01', hasta: '2024-03', … })`
  sin filtro de símbolo · Entonces la promesa se rechaza; `data/raw/yahoo/GSPC/1d/` tiene `2024-01.csv`, `2024-02.csv` y
  `2024-03.csv`; el manifiesto tiene exactamente esas 3 entradas; ninguna ruta en disco ni en el manifiesto contiene `NDX`
  ni `GDAXI`; los pedidos con `%5ENDX` son 6 (issue §Límites: «que falle la segunda serie y la primera quede guardada»)
  · **Verifica:** `packages/backtest/src/datos/descargar.test.ts` › «descargar · orden completa» › «C14 · una serie que falla no borra lo ya bajado»
- **C12** · Dado el servidor falso de `descargar.test.ts` sin fallas · Cuando se corre `descargar('yahoo', …)` con
  `RANGO` (`2024-01` a `2024-02`) sin filtro de símbolo · Entonces hay 3 pedidos a `query1.finance.yahoo.com` (uno por
  símbolo) y 6 archivos en `data/raw/yahoo/` (3 símbolos × 2 meses), y C13, C20 y C23 de RF-03 siguen pasando
  · **Verifica:** `packages/backtest/src/datos/descargar.test.ts` › «#46 · …» › «C12 · Yahoo, un pedido por serie en la orden completa» y `pnpm --filter backtest exec vitest run src/datos/` en verde
- **C13** · Dado la rama terminada · Cuando se corre
  `git diff origin/dev...HEAD -- packages/backtest/src/datos/http.test.ts packages/backtest/src/datos/yahoo.test.ts ':(exclude).fabrica' | grep -cE '^-($|[^-])'`
  · Entonces imprime `0` (los casos C10–C12 de `http.test.ts` y C2 de `yahoo.test.ts`, de RF-03, no pierden líneas: solo se agregan casos)
  · **Verifica:** el comando, con su salida `0` (no es un caso de Vitest: mide el diff)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguna escritura a Supabase, Storage ni n8n; los tests escriben solo en carpetas temporales
  (`mkdtempSync`) y nunca salen a la red (DE-12, RT-12). Ningún secreto involucrado.
- **Riesgo de operación:** en el peor caso sin `Retry-After`, Yahoo espera 465 s por serie (≈ 23 min las tres); con
  `Retry-After` siempre sobre el tope, 5 × 300 s = 25 min por serie (≈ 75 min). El job `automatica` tiene
  `timeout-minutes: 240` y también baja Dukascopy (~1.300 meses con pausa, comentario del workflow, RF-18 S7): en el peor
  caso puede no alcanzar. No se cambia el workflow (issue §Límites); si pasa, el fallo se ve en el log y se relanza.
- **Riesgo de que no baste:** si Yahoo sigue respondiendo 429 a las IP de GitHub tras 6 intentos, la corrida se cae
  igual en el paso de datos; el respaldo de §7.1 (CSV a mano / bucket `datos-mercado/`) no es de esta tarea.
- **Nivel esperado: bajo.** Solo `packages/backtest/src/datos/**` (sin regla de `riesgo.reglas_proyecto`); lo subiría a
  medio pasar de 400 líneas de código (`frenos.limite_lineas_riesgo`, sin contar tests) y a alto tocar
  `packages/backtest/config/**`, `.github/**` o `package.json`.
- **S1** · Un solo pedido v8 con `interval=1d` devuelve la serie diaria completa de 2005-01 a 2026-10 (issue: «Verificado
  desde el PC el 5-dic-2026: un solo pedido `^GDAXI` 2005-01 → 2026-10 devuelve 5.552 velas diarias»).
- **S2** · Los valores 6 intentos, 15 s base y tope de 300 s para `Retry-After` son técnicos, no de producto: el issue da
  «por ejemplo 15, 30, 60, 120, 240 s» («del orden de 15 s que se duplica») y deja abierto el número exacto. El tope evita
  que un `Retry-After` muy grande cuelgue el job.
- **S3** · `Retry-After` se respeta solo con la opción (issue punto 2: «sin cambiar el comportamiento por defecto de
  `pedirConReintentos`»), y como mínimo de espera (nunca acorta el calendario), para no volver antes a una IP limitada.
  La forma de fecha HTTP se ignora (http.ts no recibe un reloj inyectado).
- **S4** · `source_url` de cada mes = la URL del pedido por serie: es de donde salieron sus bytes (RF-03 pide la clave,
  no una URL por mes). `verificar-datos` compara solo `sha256` (`.fabrica/tareas/7/01-spec-RF-03.md`).

## 7. Preguntas abiertas
- Ninguna que bloquee.

## 8. Fuera de la Spec
- Relanzar la corrida (`Run workflow`, `modo=automatica`) y medir si Yahoo deja pasar desde Actions: lo hace Sergio; la
  Spec no fija una tasa de éxito (issue §Para qué).
