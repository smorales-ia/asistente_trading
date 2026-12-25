# Construcción · tarea 49 · vuelta 1
Estado: LISTA

Reanudada el 25-dic-2026 tras el desbloqueo: la copia a `.github/workflows/` la hizo una sesión con el OK de Sergio
(commit `74066fc`, PR 140). Medido en esta sesión (FA-172): `cmp .github/workflows/backtest-corrida.yml
packages/backtest/ci/backtest-corrida.yml` sale 0 y sin salida.

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/ci/backtest-corrida.yml | M | `on.workflow_dispatch.inputs.bloque.required`: `true` → `false` (una línea, línea 32). Sin `default`, con su `type: choice` y sus 8 opciones; `description`, cabecera, `if`, `environment`, permisos, `concurrency`, `timeout-minutes` y artefactos sin tocar (C1, alcance NO) |
| .github/workflows/backtest-corrida.yml | M | Copia byte a byte de la de `ci/` (C5). No la escribió el constructor (candado de `.github/`): la escribió una sesión con el OK de Sergio en esta rama (S1 de la spec, commit `74066fc`). El diff frente a `origin/dev` es la misma línea que en `ci/` |

No se tocó ningún `.ts` de producción (la `huella_codigo` de los bloques guardados no cambia), `packages/backtest/config/**`
ni los tests del candado (`workflow.test.ts` y `orquestar.test.ts` son del probador-rojo). La corrida no se disparó (RO-02).

## Criterios → test que lo cubre
Comando: `pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts` →
`Test Files 2 passed (2)` · `Tests 55 passed (55)`. `pnpm typecheck` sin errores (radar-core, backtest y dashboard en `Done`).
- C1 → `workflow.test.ts` › «#49 C1 · automatica no exige elegir bloque» y «C22 · sola al entrar a dev y a mano con bloque y ambiente»: verdes (antes rojos).
- C2 → `workflow.test.ts` › «#49 C2 · ambiente y modo no cambian»: verde.
- C3 → `workflow.test.ts` › «#49 C3 · automatica ignora bloque y ambiente»: verde.
- C4 → `orquestar.test.ts` › «#49 C4 · manual con bloque vacío no hace nada»: verde (guarda de regresión, sin cambio de código).
- C5 → `workflow.test.ts` › «C26 · la copia en .github es idéntica»: verde; y `cmp` de las dos copias sale 0 y sin salida.
- C6 → el comando de arriba: 55 de 55 en verde, incluidos RF-18 «C23», «C24», «C25» y los de la tarea 30 «C1» a «C5».
- Estándar: `node scripts/fabrica/alcance.mjs verificar 49` → CE1 (17 archivos, todos en la spec o en la carpeta de la tarea),
  CE2 y CE3 OK, «Criterios estándar: CUMPLE», carril `sin-ui`. `node scripts/fabrica/base-vigente.mjs revisar --spec
  .fabrica/tareas/49/01-spec.md` → «SIN PLANTILLAS», salida 0 (CE4 no aplica).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- Ninguno respecto de la spec. La fila `.github/workflows/backtest-corrida.yml` la escribió una persona, como dice S1.
- Nota fuera de alcance (FA-128), no aplicada: en la pantalla de GitHub el menú de `bloque` igual se ve con la primera
  opción puesta (S2); el job `automatica` no la lee (C3) y con `manual` sin bloque la CLI sale en 1 sin hacer nada (C4).
- Aviso de `brain:check` ajeno a la tarea (no lo toqué; `.claude/` está bajo candado): `[tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)`.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
