# Construcción · tarea 134 · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/corrida/orquestar.ts | M | `fixtures` en `SUBORDENES` (y por tanto en `USO`) y en el despachador; función `fixtures`: pre-registro firmado → datos → anuncio + `correr --bloque gestion` → anuncio + `correr --bloque veto` → anuncio + `fixtures`, cortando en el primer paso ≠ 0 (reusa `paso`). Sin `subir`, sin `guardarBloque`, sin `bloquesYaCorridos`: nada se escribe ni se borra en la base o el bucket. El arranque común (cliente, pre-registro firmado, `prepararDatos`) se extrajo de `secuencia` a `firmaYDatos` para no duplicarlo (FA-125); `automatica` y `manual` quedan igual. Comentario de cabecera actualizado |
| packages/backtest/src/cli.ts | M | solo el comentario de cabecera: `corrida <firmar\|automatica\|manual\|fixtures>` y `backtest-fixtures.yml` |
| packages/backtest/ci/backtest-fixtures.yml | A | workflow `backtest-fixtures`: solo `workflow_dispatch`, concurrencia `backtest-corrida`, job `fixtures` en `dev` (240 min, `contents/pull-requests/actions: write`), acciones por los SHA de `supabase-deploy.yml`, secretos de Supabase solo en el paso `pnpm backtest corrida fixtures`; el paso del PR (solo `GH_TOKEN`) hace `git add --` de las dos carpetas, sale en 0 sin rama ni PR si `git diff --cached --quiet`, y si hay cambios: rama `backtest-fixtures/$GITHUB_RUN_ID`, autor `github-actions[bot]`, credencial con `::add-mask::` solo para el push (mismo patrón que `backtest-corrida.yml`), `gh pr create --base dev` y `gh workflow run gate.yml --ref` la rama |

## Criterios → test que lo cubre
Verde en local con `pnpm exec vitest run packages/backtest/src/corrida/` (8 archivos, 143 tests) y `pnpm typecheck` en verde.
- C1 → orquestar.test.ts › «#134 · C1 · fixtures no corre sin pre-registro firmado»
- C2 → orquestar.test.ts › «#134 · C2 · datos, gestion, veto y fixtures en orden»
- C3 → orquestar.test.ts › «#134 · C3 · fixtures no escribe en la base ni en el bucket»
- C4 → orquestar.test.ts › «#134 · C4 · fixtures se corta en el primer paso que falla»
- C5 → orquestar.test.ts › «#134 · C5 · fixtures sin secretos ni cuerpos en los errores»
- C6 → orquestar.test.ts › «#134 · C6 · el uso de corrida nombra fixtures»
- C7 → workflow-fixtures.test.ts › «#134 · C7 · solo a mano»
- C8 → workflow-fixtures.test.ts › «#134 · C8 · job, environment, permisos y concurrencia»
- C9 → workflow-fixtures.test.ts › «#134 · C9 · pasos y secretos solo donde se usan»
- C10 → workflow-fixtures.test.ts › «#134 · C10 · rama propia, PR a dev y gate»
- C11 → workflow-fixtures.test.ts › «#134 · C11 · sin interpolar en run y acciones por SHA»
- C12 → workflow-fixtures.test.ts › «#134 · C12 · la copia en .github es idéntica» (hoy pasa con el aviso: la copia no existe)

Además: `pnpm exec vitest run packages/backtest` 51 archivos / 419 tests en verde; `pnpm lint` en verde;
`base-vigente.mjs revisar` = 0 (sin plantillas); `alcance.mjs verificar 134` → CE1, CE2 y CE3 OK, carril `sin-ui`.

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- Ninguno frente al alcance SÍ. El refactor `firmaYDatos` es interno a `orquestar.ts` (archivo de §4) y no cambia el
  comportamiento de `automatica` ni de `manual` (sus 35 tests siguen en verde).

## Notas fuera de alcance (FA-128)
- Pendiente del PR para Sergio (spec §3 NO y S5): copiar `packages/backtest/ci/backtest-fixtures.yml` tal cual a
  `.github/workflows/backtest-fixtures.yml` en una sesión con su OK, y activar «Allow GitHub Actions to create and
  approve pull requests» (Settings → Actions → General).
- El checkout es superficial (profundidad 1, como en `backtest-corrida.yml`); GitHub acepta el push de una rama nueva
  desde ahí porque el padre ya está en el servidor.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
