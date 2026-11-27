# Pruebas en rojo · tarea 7 · bloque 4/9 (RF-08 estadística, RF-09 estrategias E1, E2, E3)

## Comando y resumen
`pnpm exec vitest run packages/radar-core/src/estadistica packages/radar-core/src/estrategias packages/backtest/src/estrategias.test.ts`
→ 11 archivos fallidos, 0 pasados (los módulos y fixtures aún no existen: los crea la spec). `pnpm typecheck`: los únicos
errores de mis archivos son TS2307 de esos módulos y fixtures inexistentes.

Aviso del entorno: `packages/backtest/src/estrategias.test.ts` falla hoy también con «Cannot find package 'radar-core'»
(el enlace de workspace no está instalado en este runner; `prereg.test.ts` falla igual). No es un rojo del comportamiento:
tras `pnpm install` el rojo será la falta de `e1`, `e2`, `e3` en `mod.ts`.

## Tabla Cn → test → falla con
Todos los archivos fallan por import de un módulo o fixture que la spec crea (`Cannot find module './<archivo>.ts'`).

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| RF-08 · C1 | `packages/radar-core/src/estadistica/metricas.test.ts` | C1 · profit factor, retorno, acierto, ratio, expectativa y mayor ganadora | Cannot find module './metricas.ts' |
| RF-08 · C2 | ídem | C2 · t-stat con desvío muestral | ídem |
| RF-08 · C3 | ídem | C3 · drawdown, racha y retorno por año | ídem |
| RF-08 · C4 | ídem | C4 · costo en R, días y saltadas por tamaño | ídem |
| RF-08 · C5 | ídem | C5 · casos sin cifra definida | ídem |
| RF-08 · C6 | `packages/radar-core/src/estadistica/azar.test.ts` | C6 · mulberry32 con semilla fija | Cannot find module './azar.ts' |
| RF-08 · C7 | `packages/radar-core/src/estadistica/percentil.test.ts` | C7 · PERCENTIL.INC | Cannot find module './percentil.ts' |
| RF-08 · C8 | `packages/radar-core/src/estadistica/montecarlo.test.ts` | C8 · Monte Carlo con resultado conocido | Cannot find module './metricas.ts' |
| RF-08 · C9 | ídem | C9 · misma semilla, mismo resultado | ídem |
| RF-08 · C12 | ídem | C12 · paridad en Node | ídem |
| RF-08 · C10 | `packages/radar-core/src/estadistica/hoja.test.ts` | C10 · valores contra la hoja congelada | Cannot find module './metricas.ts' |
| RF-09 · C1–C5, C16 | `packages/radar-core/src/estrategias/e1.test.ts` | C1 · E1 largo… · C2 · E1 corto · C3 · E1 sin señal si falla una condición · C4 · tramo de más de 5 velas no da señal · C5 · tope de stop RN-07 · C16 · ek usa los períodos de params | Cannot find module './e1.ts' |
| RF-09 · C6–C10, C16 | `packages/radar-core/src/estrategias/e2.test.ts` | C6 · E2 largo… · C7 · E2 corto · C8 · E2 sin señal… · C9 · E2 en 4h… · C10 · E2 no lee volumen · C16 · ek usa los períodos de params | Cannot find module './e2.ts' |
| RF-09 · C11–C16 y C14 | `packages/radar-core/src/estrategias/e3.test.ts` | C11 · E3 largo… · C12 · E3 corto · C13 · E3 sin señal… · C14 · E3 sin salida EMA50 · C15 · E3 en 4h usa el ATR diario… · C16 · ek usa los períodos de params | Cannot find module './e1.ts' |
| RF-09 · C15 | `packages/radar-core/src/estrategias/comun.test.ts` | C15 · alinearDiario sin mirar el futuro | Cannot find module './comun.ts' |
| RF-09 · C18, C19 | `packages/radar-core/src/estrategias/casos.test.ts` | C18 · E1/E2/E3 reproduce los casos construidos de RF-05 · C19 · sin mirar el futuro | Cannot find module './e1.ts' |
| RF-09 · C17 | `packages/backtest/src/estrategias.test.ts` | C17 · params.yaml alimenta las estrategias | Cannot find package 'radar-core' (entorno); luego, `e1` no exportada |

Nota: los casos de RF-08 C6 y C10 y de RF-08 C9/C12 también necesitan `fixtures/estadistica/hoja.json` y `paridad.json`
(los crea el constructor, §4 de la spec; yo no puedo escribir JSON).

## Contrato asumido (la spec no fija nombres; el constructor debe calzar con esto)
- RF-08: `calcularMetricas(operaciones, saltadas, { capital_inicial, semilla, remuestreos })`; saltada `{ activo, tiempoCierreUtc, motivo }`;
  `hoja.json` = `{ opciones, operaciones, saltadas, azar_primeros, esperado }`; `paridad.json` = `{ mc_dd_p95, mc_pf_p5, azar_primeros }`.
  `retorno_por_anio` es un objeto con años como texto. `esperado` y el resultado deben tener las mismas claves.
- RF-09: series de `reglasE1` = `{ ema20, ema50, ema200, rsi, atr }`; de `reglasE2` = `{ ema20, ema200, atr }`; de `reglasE3` =
  `{ ema50, ema200, rsi, atr, atrDiario, bollinger: { inferior, media, superior } }`. `params` con la forma anidada de `params.yaml`.
  `alinearDiario(cierres4h: string[], velasDiarias: Vela[], serie: number[]): number[]`. En los casos de fixtures, `stopTopePct`
  va en el caso o dentro de `instrumento`; `timeframe` y `velasDiarias` opcionales.
- El grep de «volum» en `e2.ts` no va en el test (radar-core no tiene tipos de Node): lo mide el comando de C10.

## Cn sin test (comandos de la spec)
- RF-08 · C11 (`node scripts/producto/referencia-estadistica.mjs --verificar` y su grep), C13 (`pnpm exec deno run scripts/producto/montecarlo-paridad.ts`)
  y C14 (grep de pureza y `pnpm deno:check`): no son vitest; el candado me impide los `*.check.mjs`.
- RF-09 · C20 y C21 (greps de nombres de activo, importaciones, tipos duplicados, `pnpm typecheck`, `pnpm deno:check`) y la parte de C17
  `pnpm backtest prereg --solo-archivo && git diff --exit-code -- packages/backtest/config/prereg.md` (modifica archivos; es comando) y el
  grep de C10 sobre `e2.ts`.

## Candado
Archivos de test creados (el constructor no puede editarlos):
- `packages/radar-core/src/estadistica/metricas.test.ts`
- `packages/radar-core/src/estadistica/azar.test.ts`
- `packages/radar-core/src/estadistica/percentil.test.ts`
- `packages/radar-core/src/estadistica/montecarlo.test.ts`
- `packages/radar-core/src/estadistica/hoja.test.ts`
- `packages/radar-core/src/estrategias/e1.test.ts`
- `packages/radar-core/src/estrategias/e2.test.ts`
- `packages/radar-core/src/estrategias/e3.test.ts`
- `packages/radar-core/src/estrategias/comun.test.ts`
- `packages/radar-core/src/estrategias/casos.test.ts`
- `packages/backtest/src/estrategias.test.ts`

## Vuelta 2 · correcciones de tests (pendientes del aprobador)
- e1/e2/e3.test.ts: helper `velas` tipado `readonly (readonly number[])[]` con campos `as number` (sin aflojar `Vela`); `pnpm typecheck` código 0.
- metricas.test.ts C2: `cerca(muestral, 0.877058)` reemplazada por tolerancia 1e-5; líneas siguientes intactas.
- percentil.test.ts C7: permutación `(i * 377 + 1) % 1000` (el primero deja de ser 1).
- Comando: `pnpm exec vitest run packages/radar-core/src/estadistica packages/radar-core/src/estrategias` → 10 archivos, 34 pasados, 0 fallidos.
- Candado: los mismos archivos de la lista anterior (tocados: e1, e2, e3, metricas, percentil).
