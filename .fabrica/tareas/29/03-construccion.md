# Construcción · tarea 29 · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/matriz/plan.ts | M | `todasDiseno` (lo usan `base`, `gestion` y `veto`) filtra `TIMEFRAMES` por `ORIGEN[activo][tf]` de `velas/origen.ts`: sin `spx-4h` ni `ndx-4h` (decisión pregunta 2 = A, `issue.md` l. 18). Reutiliza lo que ya declara qué velas se construyen (FA-125 · S3), así el plan y `velas` no pueden divergir. El orden se mantiene (activo, luego `1d` antes de `4h`): mismos bytes para la misma entrada. |

Los tres archivos de test de §4 los dejó el probador-rojo (candado); no los toqué. `correr.ts`, `origen.ts`,
`config/**` y los bloques que dependen de las vivas siguen iguales (alcance NO).

## Criterios → test que lo cubre
- C1 → packages/backtest/src/matriz/plan.test.ts › «C1 · plan base sin 4h de índices: 24 corridas» (verde)
- C2 → packages/backtest/src/matriz/plan.test.ts › «C2 · gestion y veto agrupan solo las 8 combinaciones con datos» (verde)
- C3 → packages/backtest/src/matriz/correr.test.ts › «C3 · base corre sin velas 4h de índices» (verde)
- C4 → packages/backtest/src/matriz/correr.test.ts › «C4 · gestion corre sin velas 4h de índices» (verde)
- C5 → packages/backtest/src/matriz/correr.test.ts › «C5 · falta una vela con datos: el bloque no corre» (verde; `validar` de `correr.ts` sin cambios)
- C6 → packages/backtest/src/matriz/plan.test.ts › «C6 · el plan de diseño pide solo velas que se construyen» (verde)
- C7 → packages/backtest/src/matriz/rendimiento.test.ts › «C7 · bloque base del tamaño real sin 4h de índices en < 120 s» (verde)

Verificación: `pnpm --filter backtest exec vitest run src/matriz` → 8 archivos, 37 tests en verde; suite completa
de `backtest` → 46 archivos, 206 tests en verde; `pnpm typecheck` sin errores; `pnpm lint` sin errores;
`node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/29/01-spec.md` → salida 0 (sin plantillas).

## Pendientes del aprobador (vuelta 2 o 3)
- no aplica (vuelta 1)

## Desvíos
- ninguno. Notas para el PR (fuera de alcance, FA-128): el texto de RN-26 («base = 30») y el «Listo cuando» de
  RF-18 («30 filas») quedan para SE-06 (spec §8); el plan ahora arma 24 corridas `base`.

## Tests que creo mal (no los toqué: decide el aprobador)
- ninguno
