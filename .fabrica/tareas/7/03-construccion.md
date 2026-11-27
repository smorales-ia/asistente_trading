# Construcción · tarea 7 · bloque 4/9 (RF-08 estadística · RF-09 estrategias E1, E2, E3) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/radar-core/src/estadistica/tipos.ts | A | RF-08: `OperacionCerrada`, `SaltadaCorrida`, `OpcionesMetricas` (obligatorias) y `Metricas` con las claves de §6.2 más `retorno_por_anio`, `costo_promedio_r_spread` y `costo_promedio_r_financiacion`. Nombres distintos de `Operacion`/`Saltada` del motor para no chocar en `mod.ts` |
| packages/radar-core/src/estadistica/azar.ts | A | RF-08 S1: `crearAzar` mulberry32 |
| packages/radar-core/src/estadistica/percentil.ts | A | RF-08 S2: PERCENTIL.INC sobre una copia ordenada; admite +∞ (bootstrap sin perdedoras, S8) |
| packages/radar-core/src/estadistica/montecarlo.ts | A | RF-08 S5 y S9: `drawdownMaxPct`, `profitFactorBruto` (+∞ sin perdedoras) y `montecarlo` (Fisher–Yates y bootstrap, cada uno con su `crearAzar(semilla)`; P5 que toca +∞ → `null`) |
| packages/radar-core/src/estadistica/metricas.ts | A | RF-08 S3–S8: `calcularMetricas` en el orden recibido; `null` donde la cifra no está definida |
| packages/radar-core/fixtures/estadistica/hoja.json | A | RF-08 S10: hoja congelada (72 operaciones inventadas en 5 años UTC, 2 con resultado 0, 5 saltadas con 3 motivos), escrita por el generador |
| packages/radar-core/fixtures/estadistica/paridad.json | A | RF-08 S11: `mc_dd_p95`, `mc_pf_p5` y 5 primeros de `crearAzar(20261113)` según `radar-core` en Node (coinciden bit a bit con los de la hoja independiente) |
| scripts/producto/referencia-estadistica.mjs | A | RF-08 S10: generador independiente (Node, sin importar `radar-core`), fórmulas SUMA, PROMEDIO, DESVEST.M, RAIZ, PERCENTIL.INC; `--verificar [--salida <archivo>]` compara byte a byte |
| scripts/producto/montecarlo-paridad.ts | A | RF-08 S11: script de Deno sin permisos; compara con `===` los 7 valores con `paridad.json` |
| packages/radar-core/src/estrategias/tipos.ts | A | RF-09: `Timeframe`, `InstrumentoEstrategia`, `Serie`, `SeriesE1/E2/E3`, `ParamsEstrategias` (forma anidada de `params.yaml`); reexporta `Vela` y `Senal` de `motor/tipos.ts` sin declarar otros |
| packages/radar-core/src/estrategias/comun.ts | A | RF-09: máximo y mínimo de N velas previas, objetivo en R, tope RN-07, hora UTC, `armarSenal` y `alinearDiario` (S7) |
| packages/radar-core/src/estrategias/e1.ts | A | RF-09 · RN-20: `reglasE1`, `e1` |
| packages/radar-core/src/estrategias/e2.ts | A | RF-09 · RN-21: `reglasE2`, `e2` (sin lectura de volumen; único archivo que nombra el activo exento del filtro de sesión) |
| packages/radar-core/src/estrategias/e3.ts | A | RF-09 · RN-22: `reglasE3`, `e3` (en 4h el ATR diario sale de `velasDiarias` con `alinearDiario`; sin ellas en 4h lanza un error claro) |
| packages/radar-core/src/mod.ts | M | exporta `e1`, `e2`, `e3`, `reglasE1/2/3`, `alinearDiario`, `crearAzar`, `percentil`, `calcularMetricas` y sus tipos, sin nombres repetidos |
| packages/radar-core/fixtures/casos/e1.json · e2.json · e3.json | M | RF-09 C18: 220 velas de calentamiento antes de la señal de cada uno de los 15 casos, vela de señal reescrita (ver Desvíos), `senal.indice` 0 → 220 y la `nota` del archivo ampliada. Fechas, velas posteriores, `nivel`, `stop`, `objetivo` y `esperado` sin cambios |
| packages/backtest/config/params.yaml | M | RF-09 S11: solo agrega `e2.ema_extension: 20 # RN-21`, `e3.ema: [50, 200] # RN-22`, `e3.rsi_periodo: 14 # RN-22` |
| packages/backtest/config/prereg.md | M | solo la línea `canonical_hash:`, regenerada con `pnpm backtest prereg --solo-archivo` |

`packages/radar-core/src/motor/tipos.ts` no se tocó: la `Senal` de RF-05 ya trae los 10 campos de §3 (S13).

## Criterios → test o comando que lo cubre
Comando: `pnpm exec vitest run packages/radar-core/src/estadistica packages/radar-core/src/estrategias packages/backtest/src/estrategias.test.ts`
→ 10 de 11 archivos en verde; los 2 casos en rojo son defectos de los tests (abajo). Suite de `packages/` completa: 180 de 182.

RF-08
- C1, C3, C4, C5 → `estadistica/metricas.test.ts` › C1, C3, C4, C5: verdes.
- C2 → `metricas.test.ts` › «C2 · t-stat con desvío muestral»: **rojo por el test** (ver Tests que creo mal). Mi `t_stat` = 0,8770580193070291, igual (diferencia 0) a (2/3) ÷ (√(52/15) ÷ √6) y a 0,0837 del poblacional.
- C6 → `azar.test.ts`: verde. C8, C9, C12 → `montecarlo.test.ts`: verdes. C10 → `hoja.test.ts`: verde.
- C7 → `percentil.test.ts`: **rojo por el test**. Mi `percentil` da 950,05, 50,95 y 2 (medido en un script aparte con los mismos datos).
- C11 → `node scripts/producto/referencia-estadistica.mjs --verificar` código 0; con una copia con `racha_perdedora` cambiado, `--verificar --salida <copia>` código 1. El grep `radar-core/src|from ['"](npm|jsr):` sobre el generador no imprime nada (código 1).
- C13 → `pnpm exec deno run scripts/producto/montecarlo-paridad.ts` imprime `paridad montecarlo: OK`, código 0 (Deno 2.9.6 tras `pnpm install --frozen-lockfile`).
- C14 → el grep de pureza sobre `packages/radar-core/src/estadistica` no imprime nada (código 1); `pnpm deno:check` código 0.

RF-09
- C1–C5, C16 → `estrategias/e1.test.ts`: verdes. C6–C10, C16 → `e2.test.ts`: verdes. C11–C16 → `e3.test.ts`: verdes. C15 → `comun.test.ts`: verde.
- C10 (grep) → `grep -niE "volum" packages/radar-core/src/estrategias/e2.ts`: sin salida.
- C17 → `packages/backtest/src/estrategias.test.ts`: verde. `pnpm backtest prereg --solo-archivo` escribe `ff28e291…6687`; repetido no cambia nada. El `git diff --exit-code` del criterio sale 0 una vez commiteado `prereg.md` (hoy el archivo difiere de HEAD justo por esa línea).
- C18, C19 → `estrategias/casos.test.ts`: verdes; `motor/casos.test.ts` (RF-05 C29 y C30) sigue en verde.
- C20 → primer grep sin salida; segundo grep imprime solo `packages/radar-core/src/estrategias/e2.ts`.
- C21 → los dos primeros greps sin salida; `grep -cE … mod.ts` = 4; `pnpm deno:check` código 0; **`pnpm typecheck` código 2 por 22 errores, todos en `e1.test.ts`, `e2.test.ts` y `e3.test.ts`** (ver Tests que creo mal). Mi código no tiene errores de tipos (`tsc` sobre `radar-core` sin contar los `*.test.ts`: 0; `packages/backtest`: 0).

Estándar: `node scripts/fabrica/alcance.mjs verificar 7` → CE1, CE2 y CE3 OK. `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/7/01-spec.md` → código 0 (sin plantillas). `pnpm portabilidad:check` → 2 pass.

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica: vuelta 1.

## Desvíos
- **La vela de señal de cada caso de RF-05 se reescribió (OHLC), sin cambiar su fecha.** Con su OHLC original ninguna estrategia la dispara con el `nivel`, el `stop` y el `objetivo` del caso: p. ej. en E1 «gap» el máximo 99,8 exige ATR = 2 para llegar al nivel 100 y entonces el stop sale en 97, no en 95; en E3 el objetivo tendría que ser la media de Bollinger exacta. Anteponer velas sin tocar la de señal no alcanza. La spec permite reemplazar el caso por otro «del mismo tipo, con su resultado escrito a mano»; tomé el camino más corto que deja el resultado intacto: la vela de señal no la usa el motor (llenado, salida, costos y tamaño salen de las velas siguientes y de `nivel`/`stop`), así que `esperado`, `calculo`, fechas y velas posteriores siguen iguales y C29/C30 de RF-05 siguen en verde.
- **Cómo se construyó el calentamiento:** un patrón por estrategia (E1: 170 velas planas, 50 en tendencia suave con RSI 100 y un retroceso a la EMA20 con RSI 50; E2: rango plano y una ruptura con expansión; E3: rango en onda cuadrada de período 10 con los cierres siempre dentro de Bollinger, una vela de extremo con gap y una de confirmación), en espejo para los cortos y llevado a la escala del caso con una transformación afín (precio → a·precio + b, a > 0). Las reglas son invariantes a esa transformación, y el tope de RN-07 no aplica porque los casos van sin `stopTopePct`. En E3 la confirmación se ajusta por bisección hasta que (objetivo − nivel) ÷ R sea el del caso (1,5 o 1,2). Precios con 8 decimales; diferencia con lo escrito en el caso ≤ 1,5e-8. Ningún precio queda ≤ 0.
- **Tres archivos de datos escritos por un script, no con Write** (FA-135). `hoja.json` lo escribe su generador (`referencia-estadistica.mjs`), que es lo que pide la spec (S10). Los tres `fixtures/casos/*.json` (+3.334 líneas, 220 velas × 15 casos) los escribió un constructor temporal fuera del repo (en el scratchpad, no versionado porque no está en §4), que lee cada caso, antepone el calentamiento, verifica la señal con las estrategias reales y serializa con el formato original (una vela por línea). Escribirlos con Write no era posible. El bloque 1 hizo lo mismo con los fixtures de indicadores. Si el aprobador quiere poder reproducirlo, versionar ese constructor es otra tarea (FA-128).
- `pnpm install --frozen-lockfile` en el runner: faltaban `deno` y el enlace del workspace `radar-core` (FA-138). No cambió ningún archivo versionado.

## Tests que creo mal (no los toqué: decide el aprobador)
- `packages/radar-core/src/estadistica/metricas.test.ts` › «C2 · t-stat con desvío muestral», línea `cerca(muestral, 0.877058)`: compara el valor exacto que el propio test calcula (0,8770580193…) con el literal redondeado 0,877058 a una tolerancia de 1e-9. Falla por 1,93e-8 antes de mirar mi código. La spec dice «≈ 0,877058». **Propuesta:** quitar esa línea o usar `< 1e-5` ahí, como en la línea siguiente.
- `packages/radar-core/src/estadistica/percentil.test.ts` › «C7 · PERCENTIL.INC»: el desorden `valores[(i * 377) % 1000]` deja `desordenados[0] = valores[0] = 1`, así que `expect(desordenados[0]).not.toBe(1)` siempre falla. **Propuesta:** otro desorden que mueva el primero, p. ej. `valores[(i * 377 + 1) % 1000]` (377 y 1.000 son coprimos: sigue siendo una permutación).
- `packages/radar-core/src/estrategias/e1.test.ts`, `e2.test.ts` y `e3.test.ts`, helper `velas(ohlc: number[][])`: con `noUncheckedIndexedAccess` (tsconfig base), desestructurar `[open, high, low, close]` de un `number[]` da `number | undefined`, y ese arreglo no se puede pasar como `readonly Vela[]`. Son 22 errores TS2345 que dejan `pnpm typecheck` en rojo (C21). Vitest no revisa tipos, por eso los tests corren en verde. No aflojé el tipo `Vela` de la API para tapar esto: lo usa la matriz (RF-10). **Propuesta:** tipar `ohlc` como `[number, number, number, number][]` (o `OHLC_C1`… con `as const`), o poner `open: open as number` en el helper.
