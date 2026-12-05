# Construcción · tarea 30 · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/ci/backtest-corrida.yml | M | `workflow_dispatch` gana el input `modo` (`choice`, requerido, `default: manual`, `[manual, automatica]`); `jobs.automatica.if` = `push \|\| inputs.modo == 'automatica'` y `jobs.manual.if` = `workflow_dispatch && inputs.modo == 'manual'`; el paso `firma` solo en `push`; el tag solo en `push` con `ya_firmado == '0'`; la corrida y el issue «Puerta 1» con `workflow_dispatch \|\| ya_firmado == '0'` (sus `run` sin cambios); paso `events` (misma `upload-artifact@b7c566a…`, `always()`, `packages/backtest/events/*.csv`, 14 días, `if-no-files-found: ignore`) en los dos jobs, entre la corrida y `results`; cabecera al día con el modo nuevo y el artefacto |

No se tocó ningún `.ts` de producción, `packages/backtest/config/**`, `.github/` ni los tests del candado.

## Criterios → test que lo cubre
Verde en local: `pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts` → `Test Files 2 passed (2) · Tests 31 passed (31)`. `pnpm typecheck` sin errores (dashboard, radar-core, backtest).
- C1 → `packages/backtest/src/corrida/workflow.test.ts` › «C1 · workflow_dispatch trae la opción modo» (y «C22» sigue verde)
- C2 → `workflow.test.ts` › «C2 · cada modo corre un solo job» y «C23 · jobs, environments y permisos»
- C3 → `workflow.test.ts` › «C3 · a mano no firma ni empuja tag»
- C4 → `workflow.test.ts` › «C4 · a mano relanza la secuencia completa» (y «C24» del orden RF-18)
- C5 → `workflow.test.ts` › «C5 · sube events como artefacto»
- C6 → `packages/backtest/src/corrida/orquestar.test.ts` › «C6 · el relanzamiento no vuelve a firmar» (regresión, sin cambio de código)
- C7 → `orquestar.test.ts` › «C7 · un relanzamiento tras prueba se corta ahí» (regresión, sin cambio de código)
- C8 → el comando de arriba: 31/31, incluidos «C22», «C24», «C25» (ningún `run` con `${{`, `set -x`, `printenv` ni `SUPABASE_SECRET_KEY`; acciones por SHA) y «C26» (salta con aviso: aún no existe `.github/workflows/backtest-corrida.yml`)
- Estándar: `node scripts/fabrica/alcance.mjs verificar 30` → CE1, CE2 y CE3 OK, «Criterios estándar: CUMPLE»; `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/30/01-spec.md` → «SIN PLANTILLAS», salida 0 (CE4 no aplica).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- Ninguno. Notas fuera de alcance (FA-128), no aplicadas:
  - En un disparo a mano con `modo = automatica`, GitHub igual pide elegir `bloque` (es `required` sin `default` y la spec dice conservarlo); el job lo ignora (S1). Si molesta, darle un `default` sería otra tarea.
  - En `push`, `inputs.modo` llega vacío: `jobs.manual.if` da falso y `jobs.automatica.if` verdadero por el `push`, sin cambio de comportamiento.
  - Cuando el paso `firma` se salta (disparo a mano), sus salidas quedan vacías: el tag no corre (`push` falso) y la corrida y el issue corren por `workflow_dispatch`.
  - La copia byte por byte a `.github/workflows/backtest-corrida.yml` sigue siendo de una persona (PR #20); hasta entonces «C26» avisa y salta.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
