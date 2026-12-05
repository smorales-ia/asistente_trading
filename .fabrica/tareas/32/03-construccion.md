# Construcción · tarea 32 · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/velas/origen.ts | M | Nuevo tipo `Empalme` (`modo: 'empalme'`, `costura`, `antes`, `despues`) y constante `COSTURA_BTC` (`activo`, `bitstamp_hasta`, `binance_desde`, `ajuste_precio`), única fuente de las fechas (recomendación §6 de la spec). `btcusdt` 4h = empalme de copia Bitstamp BTCUSD 4h + copia Binance BTCUSDT 4h; 1d = empalme de re-muestreo Bitstamp BTCUSD 4h + copia Binance BTCUSDT 1d. `remuestreo()` acepta fuente y timeframe (por defecto Dukascopy 1h: los otros 8 activos no cambian). Cabecera al día. |
| packages/backtest/src/velas/construir.ts | M | Un empalme arma cada tramo por su lado (lee el crudo, filtra por apertura antes o desde la costura, copia o re-muestrea, vuelve a filtrar) y los junta sin tocar precios ni rellenar el hueco. La revisión de `session_close_utc` se aplica si algún tramo se re-muestrea: con `null` el diario de btcusdt queda con aviso y el 4h sale. Si falta un tramo, `leerCrudo` lanza «sin datos de bitstamp/binance …» y la orden falla sin escribir. |
| packages/backtest/src/velas/alinear.ts | M | Opción `timeframeFuente` (`1h` por defecto o `4h`, este solo para armar diario): el cierre de la última vela de origen es apertura + duración de la fuente, así el día 2017-08-16 sale aunque Bitstamp termine a las 20:00. Combinación no soportada → error. |
| packages/backtest/src/datos/manifiesto.ts | M | `textoManifiesto` agrega `costura` (copia de `COSTURA_BTC`, como octava y última clave) solo a los archivos del mes de la costura de cada serie de los empalmes de `ORIGEN.btcusdt` (calculados con `rutaMes`: Bitstamp BTCUSD 4h, Binance BTCUSDT 4h y 1d, `2017-08`). `EntradaManifiesto.costura` opcional. Como todo escritor pasa por `textoManifiesto`, `actualizarManifiesto` y `descargar` la anotan. |

## Criterios → test que lo cubre
(verde en local con `pnpm exec vitest run` de los 5 archivos de `02-pruebas.md` + `alinear.test.ts`: 26/26; `pnpm typecheck` sin errores; `pnpm lint` en verde)
- C1 → packages/backtest/src/velas/construir.test.ts › «C1 · btcusdt 4h: Bitstamp hasta 2017-08-16 y Binance desde 2017-08-17»
- C2 → packages/backtest/src/velas/construir.test.ts › «C2 · btcusdt diario: Bitstamp 4h re-muestreado hasta 2017-08-16 y Binance 1d desde 2017-08-17»
- C3 → packages/backtest/src/velas/construir.test.ts › «C3 · falta un tramo del empalme y la orden falla»
- C4 → packages/backtest/src/velas/construir.test.ts › «C4 · cierre pendiente: btcusdt sin diario y con 4h»
- C5 → packages/backtest/src/velas/origen.test.ts › «C5 · btcusdt declara los dos tramos del empalme»
- C6 → packages/backtest/src/datos/manifiesto.test.ts › «C6 · la costura de BTC queda en el manifiesto»
- C7 → packages/backtest/src/datos/bitstamp.test.ts › «C7 · la descarga de Bitstamp anota la costura»
- C8 → packages/backtest/src/datos/verificar-datos.test.ts › «C8 · un manifiesto con costura sigue verificando»
- C9 → `pnpm exec vitest run packages/backtest`: 46 archivos, 210 tests en verde (incluye RF-04 · C9 a C14 y RF-03 · C8, C9, C16 a C19). El paso `test` del gate completo es de la etapa 4.

## Pendientes del aprobador (vuelta 2 o 3)
- no aplica (vuelta 1)

## Desvíos
- `alinear.test.ts` no se tocó (la spec lo deja opcional y el probador no lo usó); el 4h → 1d queda cubierto por C2.
- `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/32/01-spec.md` → 0 («SIN PLANTILLAS»).
- Ninguno más.

## Tests que creo mal (no los toqué: decide el aprobador)
- ninguno

## Notas (FA-128, fuera de alcance)
- Si el bucket `datos-mercado` ya tiene un `data/manifest.json` anterior, sus entradas de la costura no traen `costura` hasta que se reescriba (riesgo ya anotado en §6 de la spec); las velas salen igual con el empalme.
