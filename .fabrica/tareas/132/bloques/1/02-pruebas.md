# Pruebas en rojo · tarea 132 · bloque 1/10 (RF-20, RF-25, RF-26)

## Criterio → test
| Cn | Archivo de test | Caso | Falla con (≤ 3 líneas) |
|---|---|---|---|
| RF-26 · C1 | packages/radar-core/src/motor/cierre.test.ts | «C1 · stop con gap registra slippage_r» | `Cannot find module './cierre.ts'` (la spec lo crea) |
| RF-26 · C2 | packages/radar-core/src/motor/cierre.test.ts | «C2 · objetivo en corto con abono y salida a mercado» | `Cannot find module './cierre.ts'` |
| RF-26 · C3 | packages/radar-core/src/motor/cierre.test.ts | «C3 · casos del fixture» | `Cannot find module './cierre.ts'` |
| RF-26 · C4 | packages/radar-core/src/motor/cierre.test.ts | «C4 · datos imposibles lanzan error» | `Cannot find module './cierre.ts'` |
| RF-26 · C5 | packages/radar-core/src/motor/cierre.test.ts | «C5 · propiedades: identidad de R y determinismo» | `Cannot find module './cierre.ts'` |
| RF-26 · C6 | packages/backtest/src/cierre-fixture.test.ts | «C6 · fixture, pgTAP y radar-core puro» | `falta packages/radar-core/fixtures/cierre/casos.json: expected false to be true` |

## Comando corrido
`pnpm exec vitest run packages/radar-core/src/motor/cierre.test.ts packages/backtest/src/cierre-fixture.test.ts`
→ 0 pasados · 1 fallido (C6) y 1 archivo que no carga (C1 a C5) por el módulo que crea la spec.

`pnpm typecheck` → solo dos errores, los dos en `cierre.test.ts` y por archivos que crea la spec (`TS2307` de `./cierre.ts`
y de `../../fixtures/cierre/casos.json`). El paso recursivo se corta ahí.

**Aserciones comprobadas:** en una copia fuera del repo, con una `calcularCierre` de referencia, un fixture de 7 casos y un
pgTAP mínimo, los 6 casos pasan y `tsc` de `radar-core` y `backtest` sale en 0.

## Contrato que fijan los tests (para el constructor)
- `calcularCierre(datos)` en `cierre.ts`, exportada también desde `mod.ts` (la misma función). Un solo objeto con:
  `lado, entrada, entrada_real, stop_inicial, stop_actual, objetivo, pasos, valor_por_paso, abierta_en, precio, motivo,
  swap_usd, cerrada_en, dolar_observado`. `entrada` es la entrada del plan; `dolar_observado` es número o `null`.
- Devuelve: `riesgoUsd, rPlanificado, rReal, slippageR, costoTotalUsd, dias, resultadoUsd, resultadoClp`.
- `packages/radar-core/fixtures/cierre/casos.json`: `{ "casos": [ { "id", "datos": {los 14 campos},
  "esperado": {los 8 campos de salida, todos} } ] }`. El pgTAP `0014` debe traer cada `id` literal.

## Criterios sin test
El candado del probador solo permite `*.test.ts(x)`: los pgTAP (`*.test.sql`) de la tabla §4 los escribe el constructor,
con los nombres de caso que da cada spec. No tienen rojo previo y en la nube no hay Docker (NO VERIFICABLE en la sesión).

- RF-20 · C1 a C15 · `pnpm supabase test db` (`supabase/tests/0012_radar_esquema.test.sql`, job `pgtap` de `supabase-test.yml`) · es SQL
- RF-20 · C16 · los tres `grep` de la spec sobre `supabase/migrations/0012_radar_esquema.sql`, mismo número · texto SQL
- RF-20 · C17 · `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'` vacío · estado de la rama
- RF-25 · C1 a C14 · `pnpm supabase test db` (`supabase/tests/0013_radar_decidir_senal.test.sql`) · es SQL
- RF-26 · C7 a C16 · `pnpm supabase test db` (`supabase/tests/0014_radar_cerrar_posicion.test.sql`) · es SQL
- RF-26 · C17 · `pnpm deno:check` sale en 0 · chequeo de Deno, no de vitest

## Candado (el constructor no puede editarlos)
- packages/radar-core/src/motor/cierre.test.ts
- packages/backtest/src/cierre-fixture.test.ts
