# Construcción · tarea 49 · vuelta 1
BLOQUEADO: falta copiar `packages/backtest/ci/backtest-corrida.yml` a `.github/workflows/backtest-corrida.yml` (una línea); `.github/` está bajo el candado de la fábrica y la copia la hace una sesión con el OK de Sergio (spec S1). Hasta entonces «C26» sale rojo y el gate también.

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/ci/backtest-corrida.yml | M | `on.workflow_dispatch.inputs.bloque.required`: `true` → `false` (una línea, línea 32). Sin `default`, con su `type: choice` y sus 8 opciones; `description`, cabecera, `if`, `environment`, permisos, `concurrency`, `timeout-minutes` y artefactos sin tocar (C1, alcance NO) |
| .github/workflows/backtest-corrida.yml | M (pendiente, no hecho) | Debe quedar idéntico byte a byte a la copia de `ci/` (C5). El Edit lo negó el candado: «está bajo candado (CI, workflows y auto-merge)». La diferencia de hoy es solo esa línea: `-        required: true` / `+        required: false` en la línea 32 (`git diff --no-index .github/workflows/backtest-corrida.yml packages/backtest/ci/backtest-corrida.yml`) |

No se tocó ningún `.ts` de producción (la `huella_codigo` de los bloques guardados no cambia), `packages/backtest/config/**` ni los tests del candado. La corrida no se disparó (RO-02).

## Criterios → test que lo cubre
Comando: `pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts` → `Tests 1 failed | 54 passed (55)`; la única falla es «C26» (lo anticipa S1). `pnpm typecheck` sin errores (radar-core, backtest, dashboard en `Done`).
- C1 → `workflow.test.ts` › «#49 C1 · automatica no exige elegir bloque» y «C22 · sola al entrar a dev y a mano con bloque y ambiente»: verdes (antes rojos).
- C2 → `workflow.test.ts` › «#49 C2 · ambiente y modo no cambian»: verde.
- C3 → `workflow.test.ts` › «#49 C3 · automatica ignora bloque y ambiente»: verde.
- C4 → `orquestar.test.ts` › «#49 C4 · manual con bloque vacío no hace nada»: verde (guarda de regresión, sin cambio de código).
- C5 → `workflow.test.ts` › «C26 · la copia en .github es idéntica»: **rojo** hasta que una persona copie el archivo; luego `cmp .github/workflows/backtest-corrida.yml packages/backtest/ci/backtest-corrida.yml` debe salir 0 y sin salida.
- C6 → el comando de arriba: todos los demás casos en verde (RF-18 «C23», «C24», «C25» y los de la tarea 30); queda en 1 solo por «C26».
- Estándar: `node scripts/fabrica/alcance.mjs verificar 49` → CE1, CE2 y CE3 OK, «Criterios estándar: CUMPLE»; `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/49/01-spec.md` → «SIN PLANTILLAS», salida 0 (CE4 no aplica).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Lo que falta y quién lo hace
- Una sesión con el OK de Sergio, en esta misma rama: copiar tal cual `packages/backtest/ci/backtest-corrida.yml` sobre `.github/workflows/backtest-corrida.yml` (es cambiar `required: true` por `required: false` en el input `bloque`), commitear y comprobar `cmp` sin salida y «C26» en verde. El PR queda riesgo alto por `.github/**`: el merge es de Sergio.

## Desvíos
- Ninguno respecto de la spec. Nota fuera de alcance (FA-128), no aplicada: en la pantalla de GitHub el menú de `bloque` igual se ve con la primera opción puesta (S2); el job `automatica` no la lee (C3) y con `manual` sin bloque la CLI sale en 1 sin hacer nada (C4).

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
