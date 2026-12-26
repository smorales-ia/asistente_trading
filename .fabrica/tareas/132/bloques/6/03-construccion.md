# Construcción · tarea 132 · bloque 6/10 (RF-30 · Pine v6 y paridad) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| pine/e5_radar.pine | A | Pine v6 de E5: `strategy()` con `calc_on_every_tick = false` y sin órdenes; los 5 indicadores con `ta.*`; `ventana` 252 (1D, multiplicador 1) / 1512 (240) y `runtime.error` en otro timeframe; `techo`/`piso` con `ta.highest/lowest(…)[1]`; `s`, `hi`/`lo` según S1; aviso JSON con `str.format()` (13 campos en el orden de RF-30, llaves literales `'{'`…`'}'`, números con `#` / `#0.##########`: sin separador de miles, cero a la izquierda y hasta 10 decimales) y `alert(aviso, alert.freq_once_per_bar_close)` dentro de `barstate.isconfirmed`; `clave = input.string("", …)`; 9 `plot()` con los títulos de §7.5 (los que no son precio con `display.data_window` para no romper la escala) y un `log.info()` por vela con `time,t,ema20,ema50,ema200,rsi14,atr14,senal,hi,lo` (sin `clave` ni `aviso`) |
| packages/backtest/src/paridad/pine.ts | A | `ejecutarParidad({ argv, raizRadarCore })` → `Promise<Resultado>`: valida la orden (código 2), lee el CSV (S4: `time` en ms, s o ISO; columnas por título, ignora las que sobran), lee los dos fixtures JSON (código 1 con «faltan los fixtures … RT-12»), la ventana de `params.yaml` con `leerConfiguracion()`, y compara indicadores (filas ≥ 2.001 que calzan por `time` con una fila `warmup` = 0, error relativo ≤ 1e-6), señal exacta (≥ 9/10, en enteros) y `hi`/`lo` de las exactas con `maximoPrevio`/`minimoPrevio` de radar-core. Todo error inesperado sale como `paridad: <mensaje>` sin traza. Solo lee |
| packages/backtest/src/radar.ts | A | Entrada de `pnpm radar <orden>`, calcada de `cli.ts`: quita un `--` inicial, orden `paridad` con `raizRadarCore` = `packages/radar-core`; orden desconocida → código 1 |
| package.json | M | script `"radar": "node packages/backtest/src/radar.ts"` (solo scripts: no cambia el lockfile) |
| packages/radar-core/src/mod.ts | M | una línea `export { maximoPrevio, minimoPrevio } from './estrategias/comun.ts'` (con su comentario); `comun.ts` sin cambios |

## Criterios → test que lo cubre
- C1–C5 → `packages/backtest/src/paridad/pine-archivo.test.ts` › «C1 · …» a «C5 · …» (verde: `pnpm exec vitest run packages/backtest/src/paridad` → 2 archivos, 12/12)
- C6–C12 → `packages/backtest/src/paridad/pine.test.ts` › «C6 · …» a «C12 · …» (verde, misma corrida)
- C12 (grep) → `grep -nE "fetch\(|writeFile|mkdirSync|appendFile|rmSync" packages/backtest/src/paridad/pine.ts packages/backtest/src/radar.ts` sin salida (código 1)
- C13 → `pnpm -s radar paridad` imprime `paridad: falta --pine <csv>` (más la línea de uso) y sale 2; `pnpm -s radar otra` imprime `radar: orden desconocida «otra»; válidas: paridad` y sale 1; `scripts.radar` exacto
- C14 → `grep -nE "maximoPrevio|minimoPrevio" packages/radar-core/src/mod.ts` → `63:export { maximoPrevio, minimoPrevio } from './estrategias/comun.ts'`; `grep -c maximoPrevio …/pine.ts` → 4; `pnpm deno:check` 0; `pnpm --filter radar-core test` 0 (30 archivos, 183 tests); `pnpm --filter backtest test` 0 (55 archivos, 437 + 1 omitido); `pnpm --filter backtest typecheck` 0; `git diff origin/dev...HEAD -- packages/radar-core/src/estrategias/comun.ts` vacío
- Además: `pnpm typecheck` 0 · `base-vigente.mjs revisar --spec <T>/01-spec.md` 0 · `portabilidad:check` verde · con el repo real, `pnpm radar paridad --pine <csv E5 xauusd 1d>` da código 1 y «faltan los fixtures … (RT-12)» (no hay fixtures de E5 en el repo, como dice la spec)

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- **Tolerancia de `hi`/`lo`:** la spec dice «contra los valores que salen de la serie» sin tolerancia; uso el mismo error relativo ≤ 1e-6 de los indicadores (C9: +0,01 sobre ~2.379 = 4e-6 → FALLA).
- **Cero velas comparadas = FALLA:** si ninguna fila del CSV calza con la serie tras el warmup (p. ej. un export corto o con otra hora), la paridad de indicadores no queda probada y el resultado es FALLA con «ninguna fila del CSV calza con la serie». La spec no lo dice; sin esto pasaría un CSV vacío. Igual con 0 operaciones en el fixture.
- **Vela de la operación en la serie:** para `hi`/`lo` tomo la última fila de la serie que abre antes de `signal_ts` (el cierre de la vela), sin depender de la columna `time` del CSV.
- **Timeframe diario:** la línea de `ventana` exige además `timeframe.multiplier == 1`, para que un gráfico de 2D o 3D no use 252 (spec: «en otro timeframe, `runtime.error`»).
- Borré `supabase/functions/detectar/deno.lock`: lo generó mi `pnpm deno:check` y está fuera del bloque.

## Notas para el director y el aprobador (FA-128)
- `alcance.mjs verificar 132` da CE1 FALLA por `supabase/functions/guardian/deno.json`, que entró en el commit 67d02c4 (bloque 4) y no está en la tabla de ninguna spec de la tanda. No es de este bloque; queda para INT-1 o para el bloque que lo dejó.
- Sin intérprete de Pine en la nube: compila o no solo en TradingView. Lo que más conviene que Sergio mire al pegarlo: que `str.format` acepte las llaves `'{'`/`'}'` y que «Export chart data…» incluya los `plot()` con `display.data_window` (`t`, `senal`, `hi`, `lo`, `rsi14`, `atr14`). Si no salen, la alternativa es Pine Logs (el `log.info()` ya trae esas columnas). Si la clave pegada trae una comilla doble, rompe el JSON.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
