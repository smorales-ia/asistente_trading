# Construcción · tarea 7 · bloque 4/9 (RF-08 estadística · RF-09 estrategias E1, E2, E3) · vuelta 2
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| (ninguno de código) | — | Los 4 pendientes de `06-aprobacion.json` (vuelta 1) son del probador-rojo (3) y del gate (1). El probador-rojo ya corrigió los tests en `176d2c5`; medido antes de tocar nada (FA-48), el código de la vuelta 1 queda en verde sin cambios. Solo se reescribe este informe |

El detalle de los archivos de la vuelta 1 (estadística, estrategias, fixtures, `params.yaml`, `prereg.md`, generador y script de paridad) está en el commit `0c9bfbd`; no cambió.

## Criterios → test o comando que lo cubre
Comando de la tarea: `pnpm exec vitest run packages/radar-core/src/estadistica packages/radar-core/src/estrategias packages/backtest/src/estrategias.test.ts`
→ **11 de 11 archivos, 35 de 35 tests en verde**. Suite de `packages/` completa: 46 archivos, 182 de 182.

RF-08
- C1, C3, C4, C5 → `estadistica/metricas.test.ts`: verdes. C2 → «C2 · t-stat con desvío muestral»: **verde** (antes rojo por el literal redondeado).
- C6 → `azar.test.ts`. C7 → `percentil.test.ts`: **verde** (antes rojo por la permutación). C8, C9, C12 → `montecarlo.test.ts`. C10 → `hoja.test.ts`: verdes.
- C11 → `node scripts/producto/referencia-estadistica.mjs --verificar`: código 0.
- C13 → `pnpm exec deno run scripts/producto/montecarlo-paridad.ts`: `paridad montecarlo: OK`, código 0.
- C14 → `pnpm deno:check`: código 0 (grep de pureza sin cambios desde la vuelta 1).

RF-09
- C1–C5, C16 → `e1.test.ts`; C6–C10, C16 → `e2.test.ts`; C11–C16 → `e3.test.ts`; C15 → `comun.test.ts`: verdes.
- C10 (grep) → `grep -niE "volum" packages/radar-core/src/estrategias/e2.ts`: sin salida (código 1).
- C17 → `packages/backtest/src/estrategias.test.ts`: verde; `git diff --exit-code -- packages/backtest/config/prereg.md`: código 0.
- C18, C19 → `casos.test.ts`: verdes.
- C21 → **`pnpm typecheck` código 0** (antes 2, por los 22 TS2345 de los tests); `pnpm deno:check` código 0.

Estándar: `node scripts/fabrica/alcance.mjs verificar 7` → CE1, CE2, CE3 OK, carril `sin-ui`. `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/7/01-spec.md` → código 0 («SIN PLANTILLAS»).

## Pendientes del aprobador (vuelta 2 o 3)
- [probador-rojo] helper `velas` de `e1/e2/e3.test.ts` (TS2345) → lo corrigió el probador-rojo (`176d2c5`); medido: `pnpm typecheck` código 0, sin aflojar `Vela`.
- [probador-rojo] `metricas.test.ts:64` (C2, tolerancia) → lo corrigió el probador-rojo; medido: `metricas.test.ts` en verde.
- [probador-rojo] `percentil.test.ts:9` (C7, permutación) → lo corrigió el probador-rojo; medido: `percentil.test.ts` en verde.
- [gate] repetir el gate completo y correr los revisores seguridad y código → no es del constructor: va a las etapas 4 y 5. Dejo medidos aquí typecheck, la suite de `packages/` y `deno:check` en verde.

## Desvíos
- Ninguno en esta vuelta. Los desvíos de la vuelta 1 (velas de señal de los casos de RF-05 reescritas, fixtures escritos por script) siguen como los dejé en el commit `0c9bfbd`.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
