# Pruebas · tarea 152 · bloque 5/7 «Pine y paridad» (RF-30)

Estado: ROJO confirmado. Los 10 casos nuevos o rehechos fallan por el comportamiento que la spec pide y todavía no existe.

## Cn → test

`pine.test.ts` y `pine-archivo.test.ts` están en `packages/backtest/src/paridad/`.

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1 | `pine.test.ts` | «C1 · indicadores contra radar-core sobre las velas del CSV → PASA» | `codigo` 1: 1500 fuera de tolerancia (compara con la serie del backtest) |
| C2 | `pine.test.ts` | «C2 · indicador fuera de 1e-6 tras el warmup → FALLA» | ninguna línea nombra `ema20` en `2021-11-23T22:00:00.000Z` |
| C3 | `pine.test.ts` | «C3 · los indicadores del backtest ya no son la vara» | `codigo` 0 con los indicadores de la serie; se espera 1 |
| C4 | `pine.test.ts` | «C4 · la diferencia de precios con el backtest se informa y no decide» | no hay línea `precios contra el backtest:` |
| C5 | `pine.test.ts` | «C5 · hi/lo contra el tramo de E5 sobre las velas del CSV» | `codigo` 1 donde se espera 0 (indicadores contra la serie) |
| C6 | `pine.test.ts` | «C6 · señal exacta ≥ 90 % de las operaciones (RNF-01)» | `codigo` 1 donde se espera 0 (ídem) |
| C7 | `pine.test.ts` | «C7 · orden mal dada, columnas que faltan o sin fixtures» | sin la columna `close`: `codigo` 1, se espera 2 |
| C8 | `pine.test.ts` | «C8 · time en milisegundos, segundos o ISO» | `codigo` 1 donde se espera 0 (indicadores contra la serie) |
| C9 | `pine.test.ts` | «C9 · determinista y solo lectura» | `codigo` 1 donde se espera 0 (ídem) |
| C10 | `pine-archivo.test.ts` | «C10 · el log.info exporta high, low y close para la paridad» | los argumentos del `log.info()` no traen `high`, `low` ni `close` |

Los casos C6–C12 de la Tanda 2 en `pine.test.ts` se rehicieron y renumeraron como C1–C9 (spec §4).

## Corrida

```
pnpm exec vitest run packages/backtest/src/paridad/pine.test.ts packages/backtest/src/paridad/pine-archivo.test.ts
```
10 fallidos, 5 pasados (15). Los 5 que pasan son los «C1 · …» a «C5 · …» de `pine-archivo.test.ts` (parte de C11).

`pnpm typecheck`: sin errores en los tres paquetes. La primera corrida falló en `apps/dashboard` porque faltaba
`@sentry/nextjs` en `node_modules`; se arregló con `pnpm install --frozen-lockfile` (no cambia archivos del repo).

## Sin test de vitest

| Cn | Motivo | Verificación |
|---|---|---|
| C9 (parte) | búsqueda en el código | `grep -nE "fetch\(\|writeFile\|mkdirSync\|appendFile\|rmSync" packages/backtest/src/paridad/pine.ts` sin salida |
| C11 | mira el diff de git | el `git diff … 'pine/e5_radar.pine'` de la spec sin salida, y `pnpm --filter backtest test` en verde |
| C12 | diff, grep y CLI | los cuatro comandos de la spec |

## Lo que el constructor necesita saber

1. La paridad debe escribir en `stdout` el texto `radar-core sobre las velas del CSV`, y conservar `N velas comparadas`,
   `N operaciones con hi/lo` y `exactas/total`.
2. La línea de precios empieza en la columna 0 con `precios contra el backtest:` (textos exactos en C4 de la spec).
3. El detalle de cada falla va en una sola línea: la fecha ISO de la vela junto al indicador, y `trade_id N` junto a
   `hi` o `lo` (así está hoy).

## Candado

- `packages/backtest/src/paridad/pine.test.ts`
- `packages/backtest/src/paridad/pine-archivo.test.ts`
