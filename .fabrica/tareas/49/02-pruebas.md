# Pruebas en rojo · tarea 49

## Criterio → test
| Cn | Archivo de test | Caso | Falla con (≤ 3 líneas) |
|---|---|---|---|
| C1 | packages/backtest/src/corrida/workflow.test.ts | «#49 C1 · automatica no exige elegir bloque» | `expected true to be false` (`bloque.required`) |
| C1 | packages/backtest/src/corrida/workflow.test.ts | «C22 · sola al entrar a dev y a mano con bloque y ambiente» (ajustado) | `expected true to be false` |
| C2 | packages/backtest/src/corrida/workflow.test.ts | «#49 C2 · ambiente y modo no cambian» | hoy pasa (guarda de regresión) |
| C3 | packages/backtest/src/corrida/workflow.test.ts | «#49 C3 · automatica ignora bloque y ambiente» | hoy pasa (guarda de regresión) |
| C4 | packages/backtest/src/corrida/orquestar.test.ts | «#49 C4 · manual con bloque vacío no hace nada» | hoy pasa (guarda de regresión; la spec lo anticipa) |
| C5 | packages/backtest/src/corrida/workflow.test.ts | «C26 · la copia en .github es idéntica» (ya existe, sin cambios) | hoy pasa; fallará cuando el constructor cambie `ci/` y hasta que se copie a `.github/` (S1) |
| C6 | los dos archivos | el comando de abajo | hoy sale en 1 solo por C1 y C22 |

## Comando corrido
`pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts` → 53 pasados · 2 fallidos
(C1 y C22, por la aserción sobre `required`, no por imports ni typos).

`pnpm typecheck` → sin errores (radar-core, backtest y dashboard en `Done`).

## Criterios sin test
- C5 (segunda parte) · `cmp .github/workflows/backtest-corrida.yml packages/backtest/ci/backtest-corrida.yml` sale 0 sin
  salida · es verificación de archivos en disco; la parte en vitest ya la cubre «C26».

## Candado (el constructor no puede editarlos)
- packages/backtest/src/corrida/workflow.test.ts
- packages/backtest/src/corrida/orquestar.test.ts
