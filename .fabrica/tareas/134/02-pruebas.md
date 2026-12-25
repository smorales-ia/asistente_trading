# Pruebas · tarea 134 · Fixtures de E5 en el repositorio (RF-14) · vuelta 0

Todos los casos llevan el prefijo «#134 · ». Dobles de `correr`, `ejecutar` y `fetch`; sin red. Los de
`workflow-fixtures.test.ts` solo leen archivos.

## Cn → test

En la tabla, `orq` = `packages/backtest/src/corrida/orquestar.test.ts` y `wf` =
`packages/backtest/src/corrida/workflow-fixtures.test.ts`.

| Cn | Archivo | Caso | Falla con |
|---|---|---|---|
| C1 | orq | C1 · fixtures no corre sin pre-registro firmado | `expected 'corrida: subórden desconocida «fixtur…' to contain 'pre-registro firmado'` |
| C2 | orq | C2 · datos, gestion, veto y fixtures en orden | `stderr` = «subórden desconocida «fixtures»…», se esperaba '' |
| C3 | orq | C3 · fixtures no escribe en la base ni en el bucket | `expected 1 to be +0` (código) |
| C4 | orq | C4 · fixtures se corta en el primer paso que falla | `stderr` no contiene «correr --bloque veto» terminó con código 1 |
| C5 | orq | C5 · fixtures sin secretos ni cuerpos en los errores | `stderr` no contiene 'SUPABASE_SECRET_KEY' |
| C6 | orq | C6 · el uso de corrida nombra fixtures | `stderr` no contiene 'fixtures' |
| C7 | wf | C7 · solo a mano | `falta packages/backtest/ci/backtest-fixtures.yml` |
| C8 | wf | C8 · job, environment, permisos y concurrencia | igual que C7 |
| C9 | wf | C9 · pasos y secretos solo donde se usan | igual que C7 |
| C10 | wf | C10 · rama propia, PR a dev y gate | igual que C7 |
| C11 | wf | C11 · sin interpolar en run y acciones por SHA | igual que C7 |
| C12 | wf | C12 · la copia en .github es idéntica | igual que C7 |

El archivo `backtest-fixtures.yml` lo crea la spec (§4): su ausencia es la razón correcta del rojo en C7 a C12.

## Comandos

`pnpm exec vitest run packages/backtest/src/corrida/orquestar.test.ts packages/backtest/src/corrida/workflow-fixtures.test.ts`

Resumen: 2 archivos fallan · **12 fallidos, 35 pasados** (47). Los 12 fallidos son C1 a C12; los 35 pasados son los que
ya traía `orquestar.test.ts`.

`pnpm typecheck` → verde (radar-core, backtest y dashboard).

## Cn sin test

Ninguno de C1 a C12. CE1 a CE3 los mide `node scripts/fabrica/alcance.mjs verificar 134`. El «Listo cuando» del issue
corre fuera de la fábrica (Actions, RO-02).

## Notas para el constructor

- C9 exige que `secrets.SUPABASE_*` aparezca solo en el `env` del paso cuyo `run` es `pnpm backtest corrida fixtures`
  (spec §3 «Los secretos de Supabase solo en el paso que corre la subórden»): no va en el `env` del job, a diferencia
  de `backtest-corrida.yml`.
- C10 busca el texto literal `backtest-fixtures/$GITHUB_RUN_ID` (sin llaves) y exige el orden `git add --` →
  `--cached --quiet` → `git push origin`.
- C2 exige que cada anuncio «corrida: empieza …» salga antes de su orden, también con `registrar`.

## Candado

- `packages/backtest/src/corrida/orquestar.test.ts` (solo se agregó el `describe('corrida fixtures')` al final)
- `packages/backtest/src/corrida/workflow-fixtures.test.ts` (nuevo)
