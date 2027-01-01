VEREDICTO: PASA

# Auditoría ciega · tarea 134 · Fixtures de E5 en el repositorio (RF-14)

Auditor ciego (etapa 8, DF-007), vuelta 2 de construcción. De la carpeta de la tarea leí solo `01-spec.md`. Diff medido
contra `origin/dev` (traído con `git fetch origin dev`; `dev` avanzó a `040cabe`, Spec v1.2.10, sin tocar archivos de esta
tarea): `git diff origin/dev...HEAD -- . ':(exclude).fabrica'` → 5 archivos, 429 líneas agregadas, 11 borradas.
Commit auditado: `184d311dc7fe482b6798e4d864954c9d496c6053`.

## Criterios estándar (`node scripts/fabrica/alcance.mjs verificar 134`, salida literal)

```
CE1 OK · 31 archivos, todos en la spec o en .fabrica/tareas/134/
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-ui (revisores: seguridad, codigo)
Criterios estándar: CUMPLE
```
CE4 no aplica (el diff no toca `n8n/workflows/prd/**`). El aviso `[tamano]` de CE3 es de un archivo que esta tarea no
cambia (`.claude/**` idéntico a `origin/dev`); viene de la rama de integración.

## Criterios del cambio

| Criterio | OK / FAIL | Evidencia (ruta:línea o comando) |
|---|---|---|
| C1 · fixtures no corre sin pre-registro firmado | OK | `orquestar.ts:103-108` (`firmaYDatos` lanza `ErrorCorrida` «…pre-registro firmado…» antes de `prepararDatos`); `orquestar.ts:239` lo llama antes de cualquier `paso`; test «#134 · C1 · fixtures no corre sin pre-registro firmado» ✓ (ambas pasadas: `[FILA_SIN_FIRMAR]` y `[]`) |
| C2 · datos, gestion, veto y fixtures en orden | OK | `orquestar.ts:225` `BLOQUES_FIXTURES = ['gestion','veto']`; `:240-245` anuncia «corrida: empieza el bloque <b>» / «corrida: empieza fixtures» antes de cada `paso`; `datos-mercado.ts:174,184` da `verificar-datos` → `velas`; test «#134 · C2 …» ✓ (incluye la lista intercalada log/órdenes) |
| C3 · no escribe en la base ni en el bucket | OK | `orquestar.ts:234-251`: `fixtures()` no llama `secuencia`, `bloquesYaCorridos`, `guardarBloque` ni `paso(['subir'…])`; `fixtures.ts:160-165` un solo GET a `combinaciones`; test «#134 · C3 …» ✓ (todas las llamadas GET, sin `/corridas/` ni `/rpc/`, sin `subir|informe|decidir|prueba`) |
| C4 · se corta en el primer paso que falla | OK | `orquestar.ts:94-97` (`paso` lanza «“<orden>” terminó con código N»); `:248` lo convierte en `fallo(out, 'fixtures: …')` conservando el log; test «#134 · C4 …» ✓ |
| C5 · sin secretos ni cuerpos en los errores | OK | `supabase.ts:58-59` nombra la variable que falta sin su valor; `fallo` no incluye el cuerpo de la respuesta; test «#134 · C5 …» ✓ (sin `clave-de-prueba-123` ni `detalle-interno` en stdout/stderr) |
| C6 · el uso nombra fixtures | OK | `orquestar.ts:33-35` `SUBORDENES` y `USO`; `:266` `default` devuelve el uso; test «#134 · C6 …» ✓ |
| C7 · solo a mano | OK | `backtest-fixtures.yml:20-23` (`name: backtest-fixtures`, `on: workflow_dispatch` único); sin `pull_request_target` en el texto; test «#134 · C7 · solo a mano» ✓ |
| C8 · job, environment, permisos y concurrencia | OK | `backtest-fixtures.yml:25-43`: `permissions: contents: read`; `concurrency: group: backtest-corrida, cancel-in-progress: false` (mismo grupo que `backtest-corrida.yml:52`); un solo job `fixtures`, `runs-on: ubuntu-24.04`, `timeout-minutes: 240`, `environment: dev`, permisos `contents/pull-requests/actions: write`; test ✓ |
| C9 · pasos y secretos solo donde se usan | OK | `:45-60` checkout (`persist-credentials: false`) → pnpm → setup-node (`.nvmrc`) → `pnpm install --frozen-lockfile`; `:62-66` el único paso con `SUPABASE_URL`/`SUPABASE_SECRET_KEY` corre `pnpm backtest corrida fixtures`; sin `env` de job; el paso del PR (`:68`) va después; test ✓ (además comprueba que `secrets.SUPABASE_` no aparece fuera de ese paso) |
| C10 · rama propia, PR a dev y gate | OK | `:68-93`: `GH_TOKEN: ${{ github.token }}`, `git add -- packages/backtest/fixtures packages/radar-core/fixtures`, `git diff --cached --quiet` → `exit 0` sin cambios, `backtest-fixtures/$GITHUB_RUN_ID`, `github-actions[bot]`, `::add-mask::`, `git push origin "HEAD:refs/heads/$RAMA"`, `gh pr create --base dev`, título exacto, `gh workflow run gate.yml`; sin `--force` ni push a `dev`/`main`; `gate.yml:49` sí acepta `workflow_dispatch`; test ✓ |
| C11 · sin interpolar en run y acciones por SHA | OK | ningún `run` con `${{`, `set -x`, `printenv` ni `SUPABASE_SECRET_KEY`; los tres `uses` llevan SHA de 40 hex iguales a `supabase-deploy.yml:41,46,73` (`d23441a4…`, `24997072…`, `b906affc…`); test ✓ |
| C12 · la copia en .github es idéntica | OK | `.github/workflows/backtest-fixtures.yml` no existe (`test -f` → no existe); el test avisa «Falta copiar packages/backtest/ci/backtest-fixtures.yml a .github/workflows/ (pendiente del PR)» y pasa; con copia compara bytes (`workflow-fixtures.test.ts:158`) |

Salida literal de los 12 casos (`npx vitest run --reporter=verbose src/corrida/orquestar.test.ts src/corrida/workflow-fixtures.test.ts`
en `packages/backtest`): los 12 «#134 · C1…C12» con ✓; «Test Files 2 passed (2) · Tests 47 passed (47)».

## Alcance (archivo del diff → dentro / fuera)

| Archivo | Alcance |
|---|---|
| `packages/backtest/ci/backtest-fixtures.yml` (nuevo, 93 líneas) | dentro (§4 crear) |
| `packages/backtest/src/corrida/orquestar.ts` (+66 −11) | dentro (§4 modificar: `SUBORDENES`, `USO`, despachador, `fixtures()`, `firmaYDatos` extraído de `secuencia`, cabecera) |
| `packages/backtest/src/corrida/orquestar.test.ts` (+117) | dentro (§4: C1–C6) |
| `packages/backtest/src/cli.ts` (+2 −1) | dentro (§4: solo el comentario de cabecera; la lógica no cambia) |
| `packages/backtest/src/corrida/workflow-fixtures.test.ts` (nuevo, 161 líneas) | dentro (§4: C7–C12; lee YAML con `yaml` 2.8.1 ya declarado en `packages/backtest/package.json:15`, sin red) |

Alcance NO respetado: `git diff --quiet origin/dev...HEAD -- .claude .github docs/_md packages/backtest/config package.json pnpm-lock.yaml`
→ intactos. `fixtures.ts` y su test, `backtest-corrida.yml` (ci y copia), `docs/brain/**` y ADR-016 no aparecen en el diff.
Sin dependencias nuevas. No se agregó ningún archivo de fixtures (RT-12: los genera Actions).

## Reglas duras

- **reglas-proyecto (auditor):** Spec §1.5 intacto (`docs/_md/` sin cambios); ninguna señal ni número decidido fuera de
  `radar-core` (la tarea no toca estrategias ni parámetros); `packages/backtest/config/**` intacto (ADR-016). Una RF por
  tarea (RF-14). Scope de commits `backtest` en los commits de la tarea.
- **stack-app (auditor):** sin `@radix-ui`, `asChild` ni `tailwind.config` (grep del diff: sin resultados; no hay archivos
  de pantalla). `radar-core` sin cambios (`pnpm deno:check` igual verde). `pnpm build` no corresponde: no toca páginas ni
  configuración.
- **plataforma-datos / seguridad:** ningún ref ni host de proyecto fijo en el diff (grep de `vhqszrayahmkgaeofhvr`,
  `dhlwmeqvybuzncdsmpxd` y `supabase.co`: solo `https://${{ secrets.SUPABASE_PROJECT_REF }}.supabase.co`, como en
  `backtest-corrida.yml:67`). La `SUPABASE_SECRET_KEY` llega solo al paso que la usa; el paso de git/PR solo recibe
  `github.token`; la credencial del push va enmascarada (`::add-mask::`) y por `GIT_CONFIG_*` de ese proceso, no a
  `.git/config` (`persist-credentials: false`). Sin migraciones ni `UPDATE` directos. Tests con dobles y sin red.
- **RO-01 (`docs/brain/reglas/corrida.md`):** la subórden anuncia cada bloque antes de correrlo y **no toca marcas**:
  no restaura ni guarda ni borra (`fixtures()` no usa `bloquesYaCorridos`/`guardarBloque`); `prueba` no se corre. `gestion`
  no tiene requisito y `veto` solo necesita `gestion` (`matriz/correr.ts:132-135`): el orden `gestion → veto → fixtures`
  funciona con `results/` vacío en el runner. **RO-02:** la corrida la lanza Sergio por `workflow_dispatch`; la fábrica
  solo construyó.
- Escritura heredada: si el bucket no tuviera `data/manifest.json`, `prepararDatos` descarga y sube las fuentes
  (`datos-mercado.ts:175-180`); es el comportamiento vigente de RF-18, la spec lo declara en §6 y el YAML lo documenta.

## Comandos que corrí (medidos por mí en la nube, `node_modules` presente)

| Comando | Resultado |
|---|---|
| `node scripts/fabrica/alcance.mjs verificar 134` | CUMPLE (salida arriba) |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0 |
| `pnpm test` | exit 0 · dashboard 63/63 · radar-core 158/158 · backtest 419/419 |
| `pnpm test:hooks` | exit 0 |
| `pnpm deno:check` | exit 0 |
| `pnpm brain:check` | exit 0 (aviso `[tamano]` heredado de `dev`, ver CE3) |
| `pnpm spec:check` | exit 0 |
| `pnpm portabilidad:check` | exit 0 |
| `npx vitest run --reporter=verbose` (2 archivos de la tarea) | 47/47, los 12 «#134» por nombre |
| `pnpm build` | no corrido: el diff no toca páginas ni configuración (skill `stack-app` §auditor) |

## FAIL

Ninguno.

## Observaciones (no cambian el veredicto)

- C12, rama «sin copia»: el test llama `console.warn` él mismo y luego afirma sobre el espía; cumple la letra de la spec
  («escribe un aviso… que nombra la ruta») pero la afirmación no prueba nada que el propio test no haya hecho. Vale como
  recordatorio en el log; la rama «con copia» sí compara bytes.
- Pendientes que la spec ya anota para después del merge y que no mide el auditor: copiar el YAML a `.github/workflows/`
  (sesión con OK de Sergio) y habilitar «Allow GitHub Actions to create and approve pull requests».
- `dev` ya está en Spec v1.2.10 (`040cabe`); la rama parte de v1.2.9. No hay choque: la tarea no toca `docs/`.
