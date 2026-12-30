# Construcción · tarea 152 · bloque 5/7 (RF-30 · Pine y paridad) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/paridad/pine.ts | M | P3 en dos partes: los indicadores se comparan con `ema`, `rsi` y `atr` de radar-core calculados sobre `high`, `low` y `close` del CSV (filas desde la 2.001, 1e-6); `hi`/`lo` contra `maximoPrevio`/`minimoPrevio` sobre las velas del CSV (S1); la señal sigue contra los fixtures (≥ 90 %); nueva línea `precios contra el backtest: …` que informa y no decide; `high`, `low` y `close` obligatorias en el CSV (código 2 con el nombre de la columna). La serie del backtest pasa a exigir solo `ts_utc`, `high`, `low` y `close` (S4: sigue obligatoria, solo para los precios) |
| pine/e5_radar.pine | M | solo el `log.info()` (13 marcadores `{0`…`{12`, con `high`, `low` y `close` en `{2`…`{4` como `#0.##########`) y su comentario con la cabecera `time,t,high,low,close,ema20,ema50,ema200,rsi14,atr14,senal,hi,lo` |

No toqué `pine.test.ts` ni `pine-archivo.test.ts` (candado), ni radar-core, `config/**`, `package.json` o `radar.ts`.

## Criterios → test que lo cubre
Verde en local: `pnpm exec vitest run packages/backtest/src/paridad/pine.test.ts packages/backtest/src/paridad/pine-archivo.test.ts` → 15/15. `pnpm --filter backtest test` → 450 pasados, 1 omitido. `pnpm typecheck` sin errores en los tres paquetes.
- RF-30 · C1 → `pine.test.ts` › «C1 · indicadores contra radar-core sobre las velas del CSV → PASA»
- RF-30 · C2 → `pine.test.ts` › «C2 · indicador fuera de 1e-6 tras el warmup → FALLA» (el detalle dice `vela <ISO> · <indicador>`)
- RF-30 · C3 → `pine.test.ts` › «C3 · los indicadores del backtest ya no son la vara»
- RF-30 · C4 → `pine.test.ts` › «C4 · la diferencia de precios con el backtest se informa y no decide»
- RF-30 · C5 → `pine.test.ts` › «C5 · hi/lo contra el tramo de E5 sobre las velas del CSV»
- RF-30 · C6 → `pine.test.ts` › «C6 · señal exacta ≥ 90 % de las operaciones (RNF-01)»
- RF-30 · C7 → `pine.test.ts` › «C7 · orden mal dada, columnas que faltan o sin fixtures»
- RF-30 · C8 → `pine.test.ts` › «C8 · time en milisegundos, segundos o ISO»
- RF-30 · C9 → `pine.test.ts` › «C9 · determinista y solo lectura»; el `grep -nE "fetch\(|writeFile|mkdirSync|appendFile|rmSync"` sobre `pine.ts` no imprime nada
- RF-30 · C10 → `pine-archivo.test.ts` › «C10 · el log.info exporta high, low y close para la paridad»
- RF-30 · C11 → el `git diff -U0 … 'pine/e5_radar.pine'` con los filtros de la spec no imprime nada (corrido contra `origin/dev...HEAD` y contra el árbol de trabajo); «C1 · …» a «C5 · …» de `pine-archivo.test.ts` en verde sin cambios
- RF-30 · C12 → `grep -n "from 'radar-core'" pine.ts` da la línea 15 con `atr, ema, maximoPrevio, minimoPrevio, rsi`; `pnpm --filter backtest test` y `pnpm typecheck` en 0; `pnpm radar paridad` sale con 2 e imprime `paridad: falta --pine <csv>`. El `git diff --stat origin/dev...HEAD -- 'packages/radar-core' …` **sí imprime**: ver «Tests que creo mal»

`node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/152/01-spec.md` → código 0 (sus avisos son de los JSON de n8n del bloque 3, no de este bloque).

## Pendientes del aprobador (vuelta 2 o 3)
- no aplica (vuelta 1)

## Desvíos
- La primera línea de la salida ahora nombra `radar-core`, `fixtures/e5_…_trades.json (señal)` y `fixtures/series/… (precios)`. La spec no fija ese texto; lo cambié porque ya no compara contra la serie.
- El comentario de cabecera del Pine (líneas 10-11: «los compara pnpm radar paridad --pine <csv> con los fixtures del backtest») quedó igual. La spec acota el cambio del Pine al `log.info()` y a su comentario. Ese texto quedó a medias de exacto (los indicadores ya no se comparan con los fixtures). Si se quiere corregir, es un cambio de comentario y el filtro de C11 lo deja pasar.

## Tests que creo mal (no los toqué: decide el aprobador)
- **RF-30 · C12, primer comando** (`git diff --stat origin/dev...HEAD -- 'packages/radar-core' 'packages/backtest/config' 'package.json' 'packages/backtest/src/radar.ts' ':(exclude).fabrica'`). En esta tanda no puede salir vacío: los bloques 2, 3 y 4 ya cambiaron `packages/radar-core/**` con sus propias RF (commits a7da980, 8185f7d, 0862099 y sus vueltas). Este bloque no toca ninguna de esas rutas: `git diff --stat HEAD -- <mismas rutas>` sale vacío. Propongo medir C12 sobre el diff del bloque (desde el commit de cierre del bloque 4, `b95d167`, o con `git diff HEAD`) y no sobre toda la rama.
