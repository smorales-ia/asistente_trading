# Pruebas en rojo · tarea 30

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1 | packages/backtest/src/corrida/workflow.test.ts | C1 · workflow_dispatch trae la opción modo | `expected undefined to be defined` (falta el input `modo`) |
| C2 | idem | C2 · cada modo corre un solo job (y C23 · jobs, environments y permisos, ajustado) | `if` recibido `${{ github.event_name == 'push' }}`, esperado con `|| inputs.modo == 'automatica'` |
| C3 | idem | C3 · a mano no firma ni empuja tag | `firma.if` esperado `${{ github.event_name == 'push' }}`, recibido `undefined` |
| C4 | idem | C4 · a mano relanza la secuencia completa | esperado `... == 'workflow_dispatch' \|\| steps.firma...`, recibido `${{ steps.firma.outputs.ya_firmado == '0' }}` |
| C5 | idem | C5 · sube events como artefacto | `automatica: expected [] to have a length of 1 but got +0` |
| C6 | packages/backtest/src/corrida/orquestar.test.ts | C6 · el relanzamiento no vuelve a firmar | pasa ya (regresión: el código ya cumple, spec §2 «Código medido») |
| C7 | idem | C7 · un relanzamiento tras prueba se corta ahí | pasa ya (regresión, igual motivo) |
| C8 | (comando) | los casos C22, C24, C25, C26 ya existentes siguen verdes | verificación por comando, no es un caso nuevo |

C8 es el comando mismo: hoy 6 fallan y 25 pasan; quedará verde cuando el constructor edite el YAML.

## Comando
`pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts`
Resumen: 31 tests, 25 pasados, 6 fallidos (todos en workflow.test.ts: C23, C1, C2, C3, C4, C5). `orquestar.test.ts`: 21/21 pasan.
`pnpm typecheck`: sin errores (dashboard, radar-core, backtest).

## Cn sin test en rojo
- C6 y C7: pasan desde el inicio a propósito; la spec dice que no se toca ningún `.ts` de producción, son pruebas de regresión.
- C8: es el comando de verificación, no un caso.

## Candado
- packages/backtest/src/corrida/workflow.test.ts
- packages/backtest/src/corrida/orquestar.test.ts
