# Construcción · tarea 7 · bloque 2/9 (RF-03, RF-04) · vuelta 2
Estado: LISTA

## Archivos de la vuelta 2
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/datos/dukascopy.ts | M | `wafMode: 'off'` y `wafTokenCache: false` en `getHistoricalRates` (pendiente del aprobador): sin Chromium headless ni token en `~/.dukascopy-node/`; ante un desafío del WAF la librería falla con error y la corrida se detiene |

Verificación de la vuelta 2: `grep -n "wafMode: 'off'"` → línea 65; `grep -n "wafTokenCache: false"` → línea 66;
`pnpm typecheck` limpio; `pnpm --filter backtest exec vitest run src/datos src/velas src/eventos` → 18 archivos, 45 casos
verdes (RF-03 · C4 incluido); `base-vigente.mjs revisar` → 0; `alcance.mjs verificar 7` → CE1 a CE3 OK.

## Archivos (vuelta 1)
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/datos/fuentes.ts | A | catálogo de RF-03 (C1), rango por defecto (S5), contrato `Descargador` y utilidades de meses |
| packages/backtest/src/datos/http.ts | A | `pedirConReintentos` (4 intentos, espera 1 s · 2 s · 4 s; 429/5xx/red reintentan; otro 4xx no) y `MAX_INTENTOS` |
| packages/backtest/src/datos/manifiesto.ts | A | lectura/escritura del manifiesto (raíz arreglo, orden por `path`, 7 claves fijas), sha256, disposición S3 |
| packages/backtest/src/datos/csv.ts | A | CSV canónico de velas y de series (S8), números sin exponente, ISO UTC sin milisegundos |
| packages/backtest/src/datos/leer.ts | A | `leerCrudo` para RF-04 (por manifiesto, ascendente, sin entradas rechaza nombrando fuente y símbolo) |
| packages/backtest/src/datos/yahoo.ts | A | gráfico v8 por mes; vela con precio `null` fuera; volumen `null` = 0 (S9) |
| packages/backtest/src/datos/fred.ts | A | `fredgraph.csv?id=…` sin clave, redirecciones por defecto; día sin dato con `value` vacío; partido por mes |
| packages/backtest/src/datos/dukascopy.ts | A | `dukascopy-node` (import dinámico), mes a mes, pausa 2500 ms entre pedidos; `source_url` = identificador S7 |
| packages/backtest/src/datos/binance.ts | A | ZIP mensual + `.CHECKSUM` (sha256 de los bytes del ZIP), lector de ZIP con `node:zlib`, ms y µs |
| packages/backtest/src/datos/bitstamp.ts | A | `ohlc` paginado (`start` = última + paso; corta con página < `limit`), guardado por mes |
| packages/backtest/src/datos/descargar.ts | A | orden `descargar`: fuente desconocida falla sin tocar red ni disco; caché por mes; escribe raw + manifiesto mes a mes |
| packages/backtest/src/datos/verificar-datos.ts | A | orden `verificar-datos`: sha256 de cada entrada; falta o no calza → código 1 con el `path`; sin manifiesto → 1 |
| packages/backtest/src/datos/__fixtures__/yahoo-gspc-2024-01.json | A | respuesta v8 inventada, 22 velas, una con `close: null` |
| packages/backtest/src/datos/__fixtures__/fred-dgs10.csv | A | `fredgraph.csv` inventado con un día vacío |
| packages/backtest/src/datos/__fixtures__/dukascopy-xauusd-h1.json | A | 24 velas h1 inventadas con la forma `format: 'json'` de la librería |
| packages/backtest/src/datos/__fixtures__/binance-btcusdt-4h-2024-01.csv | A | 186 klines inventadas (12 columnas, ms) |
| packages/backtest/src/datos/__fixtures__/bitstamp-btcusd-ohlc.json | A | dos páginas `ohlc` de muestra (3 y 2 velas; ver Desvíos) |
| packages/backtest/src/datos/__fixtures__/eventos/fomccalendars.htm | A | estructura del calendario vigente del Fed (2025 y 2026, 8 reuniones cada uno, una «April/May 30-1») |
| packages/backtest/src/datos/__fixtures__/eventos/fomchistorical2008.htm | A | estructura de un año histórico con una reunión «(unscheduled)» |
| packages/backtest/src/datos/__fixtures__/eventos/bls-cpi.htm · bls-empsit.htm | A | tabla `release-list` del BLS |
| packages/backtest/src/velas/horario.ts | A | `cierreSesionUtc` con `Intl` y `America/New_York` (reglas antes y desde 2007) |
| packages/backtest/src/velas/alinear.ts | A | copia y re-muestreo 1h → 1d / 4h al cierre de sesión; sin vela a medio formar |
| packages/backtest/src/velas/origen.ts | A | tabla `ORIGEN` (C9) |
| packages/backtest/src/velas/construir.ts | A | `ejecutarVelas`: valida todo antes de escribir; `null` = aviso y sigue; luego `actualizarEventos` de los 3 eventos |
| packages/backtest/src/eventos/fed.ts · bls.ts | A | lectores de páginas (calendario y archivo del BLS) |
| packages/backtest/src/eventos/eventos.ts | A | `paginaEnCache`, `validarEventos`, `actualizarEventos` (respaldo a mano si no baja o no valida) |
| packages/backtest/events/fomc.csv · cpi.csv · nfp.csv | A | solo el encabezado (RF-04 S4) |
| packages/backtest/src/cli.ts | M | órdenes `descargar <fuente> [--desde --hasta --simbolo --timeframe]`, `verificar-datos`, `velas` |
| packages/backtest/package.json | M | `dukascopy-node` `1.51.1` exacta en `dependencies` |
| pnpm-lock.yaml | M | lo que agregó `pnpm install --lockfile-only` (dukascopy-node y sus dependencias) |

## Criterios → test que lo cubre
Verde en local: `pnpm exec vitest run src/datos src/velas src/eventos` (en `packages/backtest`) → 18 archivos, 45 casos; la
suite completa del paquete, 20 archivos y 58 casos. `pnpm typecheck` y `pnpm lint` limpios; `pnpm deno:check` y
`pnpm portabilidad:check` verdes; `node scripts/fabrica/alcance.mjs verificar 7` → CE1 a CE3 OK; `base-vigente.mjs revisar` → 0.
- RF-03 · C1 → `datos/fuentes.test.ts` › «C1 · catálogo de RF-03»
- RF-03 · C2 → `datos/yahoo.test.ts` › «C2 · …» · C3 → `datos/fred.test.ts` · C4 → `datos/dukascopy.test.ts`
- RF-03 · C5, C6, C7 → `datos/binance.test.ts` · C8 → `datos/bitstamp.test.ts` · C9 → `datos/manifiesto.test.ts`
- RF-03 · C10, C11, C12 → `datos/http.test.ts`
- RF-03 · C13, C14, C15, C20, C23 → `datos/descargar.test.ts`
- RF-03 · C16 a C19 → `datos/verificar-datos.test.ts` · C24 → `datos/leer.test.ts`
- RF-03 · C21 → `pnpm backtest descargar desconocida; echo $?` → «descargar: fuente desconocida «desconocida»; válidas: yahoo, fred, dukascopy, binance, bitstamp» y `salida=1`
- RF-03 · C22 → el `node -e` de la spec → `C22=0`
- RF-04 · C1, C2 → `velas/horario.test.ts` · C3 a C8 → `velas/alinear.test.ts` · C9 → `velas/origen.test.ts`
- RF-04 · C10 a C14 → `velas/construir.test.ts`
- RF-04 · C15 → `eventos/fed.test.ts` (los dos casos) · C16 → `eventos/bls.test.ts` (los dos casos)
- RF-04 · C17 a C21 → `eventos/eventos.test.ts`
- RF-04 · C22 → `grep -n "velas" packages/backtest/src/cli.ts` → línea 11 `import { ejecutarVelas } from './velas/construir.ts'` y línea 47 `case 'velas':`

## Pendientes del aprobador (vuelta 2 o 3)
- [rev-seguridad] `dukascopy.ts:53` sin `wafMode` → agregados `wafMode: 'off'` y `wafTokenCache: false` en la llamada
  (líneas 65 y 66, con un comentario de por qué). El tipo `WafMode = 'auto' | 'off'` de la librería los acepta sin cast.
  No agregué la aserción `expect(arg?.wafMode).toBe('off')` que sugería el revisor: `dukascopy.test.ts` está en el
  candado y un archivo de test nuevo saldría de la tabla §4 de la spec (CE1). Queda como sugerencia para el aprobador
  (ver «Tests que creo mal»). La nota para el PR va en «Notas para el PR».

## Desvíos
- **`data/meses-sin-datos.json` (estado de caché, fuera de git):** con solo el manifiesto, un mes que la fuente entrega
  vacío (C13 de RF-03: Bitstamp sirve 3 velas de enero y nada de febrero) se volvería a pedir en cada corrida, y C13 exige
  que la segunda corrida no llame a `fetch`. `descargar` anota ahí los meses pedidos, ya terminados, que llegaron vacíos.
  No es un archivo del repo (vive en `data/`, ignorado) ni entra al manifiesto ni a `verificar-datos`. Si se borra, lo
  único que pasa es que esos meses se piden otra vez.
- **Un mes que aún no termina (según `ahora`) no se baja:** quedaría a medias y cacheado para siempre. El rango por
  defecto termina en 2026-10 (S5), así que no cambia nada en una corrida normal.
- **Fixture de Bitstamp de muestra (3 + 2 velas), no 1000 + 200:** los tests no leen los fixtures de RF-03 (el probador
  armó los datos de C2, C5 y C8 dentro de cada test, 02-pruebas.md §Decisiones), y 1200 velas en JSON escrito a mano con
  Write era un archivo de ~120 KB sin uso. El de Binance sí trae las 186 filas de C5. Los cinco son forma de prueba, con
  datos inventados (S2). El de Yahoo y el de Bitstamp llevan una clave `_leeme` que lo dice.
- **BLS:** además del calendario vigente (`bls.gov/schedule/news_release/<cpi|empsit>.htm`), se lee el archivo de
  publicaciones `bls.gov/bls/news-release/<cpi|empsit>.htm` (enlaces `cpi_MMDDAAAA.htm`), porque el calendario solo trae el
  año en curso y la validación pide 2005–2026. Esa URL del archivo no está escrita en la Spec (§7.1 dice «archivo»): si en
  Actions no calza, el resultado no valida, `events/*.csv` queda intacto y `velas` falla (salida conservadora de RF-04 §6).
  En la caché se guarda como `archivo-cpi.htm` / `archivo-empsit.htm` para no pisar la del calendario (mismo último tramo).
- **FOMC:** una «notation vote» del calendario no se cuenta como reunión; las «(unscheduled)» sí, con `event` =
  «FOMC (no programada)». En «April/May 30-1» el último día es del segundo mes solo si el tramo da la vuelta.
- **Un activo de `instruments.yaml` que no está en la tabla de origen** hace fallar `velas` (no se inventa su origen).

## Notas para el PR (fuera de alcance, FA-128)
- Los fixtures y las páginas del Fed y del BLS son imitaciones escritas a mano (S2); cambiarlos por grabaciones reales
  desde Actions o el PC queda pendiente.
- `events/{fomc,cpi,nfp}.csv` llegan solo con el encabezado (RF-04 S4 · P2): si el scraper falla en la primera corrida,
  `velas` termina en error y RF-18 se detiene.
- P1 a P5 de RF-04 y P1, P2 de RF-03 siguen para Sergio (sin cambio en este bloque).
- **`playwright-core` entra como dependencia transitiva de `dukascopy-node` 1.51.1** (una librería para manejar un
  navegador). El descargador la deja apagada (`wafMode: 'off'`, `wafTokenCache: false`): si Dukascopy pide
  verificación, la descarga falla con error en vez de abrir un navegador. Activar ese modo WAF sería decisión de Sergio.

## Tests que creo mal (no los toqué: decide el aprobador)
- `datos/dukascopy.test.ts` › «C4 · …» no está mal, pero no fija `wafMode`: propongo que el probador agregue
  `expect(arg?.wafMode).toBe('off')` y `expect(arg?.wafTokenCache).toBe(false)` en la revisión de argumentos que ya
  hace, para que un cambio futuro no vuelva a encender el navegador sin que falle un test.
