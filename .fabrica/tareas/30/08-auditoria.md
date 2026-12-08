VEREDICTO: PASA

# Auditoría ciega · tarea 30 · vuelta 1 · relanzar la corrida automática sin volver a firmar (SC-01 y SC-02)

- Commit auditado: `cc5d83402ea09c3415464a2c6bf760df51025dc0` (rama `fabrica/30-relanzar-corrida-sin-firmar`).
- Diff medido: `git fetch origin dev` y `git diff origin/dev...HEAD -- . ':(exclude).fabrica'` → 3 archivos, +123/−8.
- Leído de la carpeta de la tarea: solo `01-spec.md`. Nada de `02`–`07`, `estado.json`, `contexto.md` ni `issue.md`.
- Carril según `alcance.mjs verificar 30`: `sin-ui` → gate completo medido por mí (no aplica el liviano).

## Criterios estándar (salida literal de `node scripts/fabrica/alcance.mjs verificar 30`)

```
CE1 OK · 24 archivos, todos en la spec o en .fabrica/tareas/30/
CE2 OK · ninguna línea agregada con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-ui (revisores: seguridad, codigo)
Criterios estándar: CUMPLE
```

El aviso `[tamano]` de CE3 no es de esta tarea: `.claude/agents/revisor-ux.md` no está en el diff
(`git diff origin/dev...HEAD --stat -- .claude/agents/revisor-ux.md` → vacío) y en `origin/dev` ya tiene 61 líneas
(`git show origin/dev:.claude/agents/revisor-ux.md | wc -l` → 61). `pnpm brain:check` sale 0 con seis avisos de tamaño,
todos en `.claude/agents/*.md` de `dev`. CE4 no aplica (el diff no toca `n8n/workflows/prd/**`).

## Criterios del cambio

| Cn | Veredicto | Evidencia |
|---|---|---|
| C1 | OK | `packages/backtest/ci/backtest-corrida.yml:40-45`: `modo` con `type: choice`, `required: true`, `default: manual`, `options: [manual, automatica]`; `bloque` (línea 33) y `ambiente` (línea 39) conservan sus `options`. Test «C1 · workflow_dispatch trae la opción modo» ✓ (`workflow.test.ts:158-168`) |
| C2 | OK | `backtest-corrida.yml:55-58` y `:137-139`: jobs solo `automatica` y `manual`; `jobs.automatica.if` = `${{ github.event_name == 'push' \|\| inputs.modo == 'automatica' }}`, `environment: dev` (línea 62); `jobs.manual.if` = `${{ github.event_name == 'workflow_dispatch' && inputs.modo == 'manual' }}`. Tests «C2 · cada modo corre un solo job» ✓ y «C23 · jobs, environments y permisos» ✓ ajustado (`workflow.test.ts:66,69`) |
| C3 | OK | `backtest-corrida.yml:86-91`: paso `id: firma` con `if: ${{ github.event_name == 'push' }}`; `:93-94`: paso del tag con `if: ${{ github.event_name == 'push' && steps.firma.outputs.ya_firmado == '0' }}`. Test «C3 · a mano no firma ni empuja tag» ✓ (`workflow.test.ts:177-185`) |
| C4 | OK | `backtest-corrida.yml:107-117`: corrida e issue con `if: ${{ github.event_name == 'workflow_dispatch' \|\| steps.firma.outputs.ya_firmado == '0' }}`; `run` idénticos a los de hoy (`pnpm backtest corrida automatica --mencion "$MENCION"`, `gh issue create --title "Puerta 1" --body-file packages/backtest/results/puerta1.md --repo "$GITHUB_REPOSITORY"`); orden firma (86) → tag (93) → corrida (107) → issue (113) → artefactos (119, 128). Test «C4 · a mano relanza la secuencia completa» ✓ (`workflow.test.ts:187-201`) |
| C5 | OK | `backtest-corrida.yml:119-126` (job `automatica`) y `:171-178` (job `manual`): `actions/upload-artifact@b7c566a772e6b6bfb58ed0dc250532a479d7789f`, `if: ${{ always() }}`, `name: events`, `path: packages/backtest/events/*.csv`, `retention-days: 14`; después de la corrida (107 / 166) y antes de `results` (128 / 180), que sigue siendo el último paso en ambos. Test «C5 · sube events como artefacto» ✓ (`workflow.test.ts:203-219`). Los tres CSV existen en el repo (`ls packages/backtest/events/` → `cpi.csv fomc.csv nfp.csv`) |
| C6 | OK | `orquestar.test.ts:164-173`: doble de `fetch` devuelve `FILA_FIRMADA` (`firmado_en: '2026-11-27T02:00:00Z'`, línea 21 y 86) para el pre-registro vigente; `ejecutarCorrida(['automatica','--mencion','usuario-de-prueba'])` → `codigo 0`; `ejecutadas` no contiene `['prereg']`; ninguna URL del doble contiene `/rest/v1/rpc/firmar_preregistro` (afirmado dos veces, por `llamadas` y por `fetchDoble.mock.calls`); gemelo de presencia: sí consultó el pre-registro vigente. Test «C6 · el relanzamiento no vuelve a firmar» ✓ |
| C7 | OK | `orquestar.test.ts:175-184`: doble de `ejecutar` devuelve 1 para `['correr','--bloque','prueba']`; `codigo 1`; `stderr` contiene `correr --bloque prueba`; última orden `['correr','--bloque','prueba']`; ningún `subir`/`informe`/`decidir`; `results/puerta1.md` no existe; gemelo: `portafolio` sí corrió. Test «C7 · un relanzamiento tras prueba se corta ahí» ✓ |
| C8 | OK | `pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts` → `Test Files 2 passed (2) · Tests 31 passed (31)`, salida 0. C22, C24, C25 ✓; C26 ✓ con el aviso «Falta copiar packages/backtest/ci/backtest-corrida.yml a .github/workflows/ (pendiente del PR)» (`.github/workflows/backtest-corrida.yml` no existe: `test -f` → no existe) |

## Alcance (archivo del diff → dentro / fuera)

| Archivo | Alcance |
|---|---|
| `packages/backtest/ci/backtest-corrida.yml` | dentro (§4 fila 1) |
| `packages/backtest/src/corrida/workflow.test.ts` | dentro (§4 fila 2) |
| `packages/backtest/src/corrida/orquestar.test.ts` | dentro (§4 fila 3) |
| `.fabrica/tareas/30/**` (21 archivos) | dentro (carpeta de la tarea, CE1) |

Alcance NO respetado: `git diff origin/dev...HEAD --name-only -- docs/_md packages/backtest/config .github package.json
pnpm-lock.yaml packages/backtest/src/corrida/orquestar.ts packages/backtest/src/corrida/firmar.ts
packages/backtest/src/matriz/oos.ts` → 0 archivos. Ningún `.ts` de producción, ninguna dependencia ni acción nueva (el
artefacto `events` reutiliza el mismo SHA de `upload-artifact`); `concurrency`, `permissions` y `timeout-minutes` sin cambio
(`backtest-corrida.yml:47-53,61,141`). Sin commit de `events/*.csv` desde el workflow ni PR automático.

## Reglas duras

- Spec (`docs/_md/`) intacta (R4): 0 archivos en el diff. §1.5 intacto; ninguna señal ni número decidido fuera de `radar-core` (el diff no toca `radar-core` ni `.ts` de producción).
- `plataforma-datos`: la firma (`firmar_preregistro`, irreversible) queda solo en `push` (C3); el relanzamiento no escribe
  nada que el código de hoy no escribiera ya; los tests usan dobles de `fetch` y `ejecutar` (`orquestar.test.ts:57-60`
  prohíbe la red global). Ninguna URL ni ref de proyecto fija.
- Secretos: CE2 OK; test «C25» verifica que ningún `run` contiene `${{`, `set -x`, `printenv` ni `SUPABASE_SECRET_KEY`
  y que las acciones van por SHA de 40 hex; `SUPABASE_URL` y `SUPABASE_SECRET_KEY` solo por `env:` del job (`:66-68`, `:146-148`).
- `stack-app`: sin `@radix-ui`, `asChild` ni `tailwind.config` en el diff (`grep -ciE` → 0). `radar-core` sin tocar.
- Scope de commits: 8 de 9 con `(backtest)` (IF-01); `873fae5 chore(radar): inicia #30` es el commit de apertura del
  director, scope por defecto (`commits.scope_por_defecto`), coherente con `reglas-proyecto`.
- Semántica de los `if` (GitHub Actions): en `push`, `inputs` está vacío → `inputs.modo == 'automatica'` es falso y
  `automatica` corre solo por `github.event_name == 'push'`; `manual` no corre. En `workflow_dispatch` con
  `modo = manual` el job `automatica` no corre (`push` falso, `inputs.modo` ≠ `automatica`). En `workflow_dispatch` con
  `modo = automatica`, `firma` y tag se saltan y la corrida/issue entran por la primera cláusula; con `firma` saltado
  `steps.firma.outputs.ya_firmado` queda vacío, pero el `||` cortocircuita. Comportamiento en `push` idéntico al de `dev`.

## Comandos que corrí (todos en esta sesión, HEAD `cc5d834`)

| Comando | Resultado |
|---|---|
| `node scripts/fabrica/alcance.mjs verificar 30` | CE1–CE3 OK · CUMPLE · carril `sin-ui` |
| `pnpm typecheck` | 0 · `apps/dashboard`, `packages/radar-core`, `packages/backtest` Done |
| `pnpm test` | 0 · radar-core 25 archivos / 131 tests · dashboard 20 / 63 · backtest 46 / 209, todos passed |
| `pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts` | 0 · 2 archivos, 31 tests passed |
| `pnpm lint` | 0 |
| `pnpm test:hooks` | 0 · 953 tests, 929 pass, 0 fail, 24 skipped |
| `pnpm spec:check` | 0 · mapa al día (sha 7fb5f4cd8cbed0e4) · 118 archivos, 0 errores, 0 avisos |
| `pnpm portabilidad:check` | 0 · 2 pass |
| `pnpm deno:check` | 0 · `Check packages/radar-core/src/mod.ts` |
| `pnpm brain:check` | 0 · 6 avisos `[tamano]` en `.claude/agents/*.md`, todos previos a esta rama |
| `pnpm build` | no corrido: el diff no toca páginas ni configuración de la app (solo un YAML de `packages/backtest/ci/` y dos tests) |

## Observaciones (no son FAIL)

1. `with.if-no-files-found: ignore` en los dos pasos del artefacto `events` (`backtest-corrida.yml:126,178`) no está en C5
   ni lo prohíbe el alcance; copia el patrón del artefacto `results`. Como los tres CSV están versionados en el repo, el
   artefacto nunca queda vacío tras el checkout.
2. Con `modo = automatica` el input `bloque` sigue siendo `required: true` sin `default` (`:29-33`): quien relanza debe
   elegir un bloque que se ignora (S1). Es una aspereza de uso, no un criterio; si molesta, es un pedido aparte para Sergio.
3. Pendiente ya declarado por la spec (Alcance NO): la copia a `.github/workflows/backtest-corrida.yml` la hace una persona
   en el PR #20; mientras no exista, C26 avisa y salta.
