# Pruebas en rojo · tarea 32 (vuelta 0)

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1 | packages/backtest/src/velas/construir.test.ts | C1 · btcusdt 4h: Bitstamp hasta 2017-08-16 y Binance desde 2017-08-17 | expected [ …(11) ] to have a length of 23 but got 11 |
| C2 | packages/backtest/src/velas/construir.test.ts | C2 · btcusdt diario: Bitstamp 4h re-muestreado hasta 2017-08-16 y Binance 1d desde 2017-08-17 | 24: expected [ …(2) ] to deeply equal [ …(4) ] |
| C3 | packages/backtest/src/velas/construir.test.ts | C3 · falta un tramo del empalme y la orden falla | expected +0 not to be +0 (hoy sale 0 sin Bitstamp) |
| C4 | packages/backtest/src/velas/construir.test.ts | C4 · cierre pendiente: btcusdt sin diario y con 4h | expected [ 'btcusdt_1d.csv', 'btcusdt_4h.csv' ] to deeply equal [ 'btcusdt_4h.csv' ] |
| C5 | packages/backtest/src/velas/origen.test.ts | C5 · btcusdt declara los dos tramos del empalme | expected '{"4h":{"modo":"copia","fuente":"binan…' to contain 'bitstamp' |
| C6 | packages/backtest/src/datos/manifiesto.test.ts | C6 · la costura de BTC queda en el manifiesto | expected [ 'path', 'source_url', …(5) ] to have a length of 8 but got 7 |
| C7 | packages/backtest/src/datos/bitstamp.test.ts | C7 · la descarga de Bitstamp anota la costura | expected undefined to deeply equal { activo: 'btcusdt', …(3) } |
| C8 | packages/backtest/src/datos/verificar-datos.test.ts | C8 · un manifiesto con costura sigue verificando | pasa hoy (guarda de regresión: la spec pide que siga aceptando; no puede estar en rojo) |
| C9 | (gate `pnpm test`) | RF-04 · C10 ajustado: siembra Bitstamp + Binance 4h/1d y `session_close_utc` 00:00 | falla hoy por el mismo motivo que C1 (btcusdt sale solo de Binance) |

Además RF-04 · C9 de `origen.test.ts` se ajustó: la igualdad de `btcusdt` pasa a ser con `ORIGEN.btcusdt` (el detalle lo fija C5) y se quitó «sin bitstamp» global (queda en C5 para los otros 8 activos).

## Comando
`pnpm exec vitest run packages/backtest/src/velas/origen.test.ts packages/backtest/src/velas/construir.test.ts packages/backtest/src/datos/manifiesto.test.ts packages/backtest/src/datos/bitstamp.test.ts packages/backtest/src/datos/verificar-datos.test.ts`
Resumen: 7 fallidos, 13 pasados (20). Los 7 fallan por la aserción del comportamiento que falta. RF-04 · C10 hoy no se ve en rojo por separado (sigue pasando porque el origen aún es Binance; se vuelve exigente al armar C1).
`pnpm typecheck`: sin errores (dashboard, radar-core, backtest).
Se corrió `pnpm install --frozen-lockfile` porque faltaba `node_modules`.

## Sin test
- `alinear.test.ts` no se tocó (spec: opcional); el re-muestreo 4h → 1d queda cubierto a nivel de orden por C2.

## Candado
- packages/backtest/src/velas/origen.test.ts
- packages/backtest/src/velas/construir.test.ts
- packages/backtest/src/datos/manifiesto.test.ts
- packages/backtest/src/datos/bitstamp.test.ts
- packages/backtest/src/datos/verificar-datos.test.ts
