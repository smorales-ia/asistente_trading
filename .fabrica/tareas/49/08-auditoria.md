VEREDICTO: PASA

# Auditoría ciega · tarea 49 · vuelta 1 · relanzar la corrida automática sin elegir un bloque (SC-01)

Rama `fabrica/49-relanzar-corrida-automatica-backtest` (HEAD `730b78d`) contra `origin/dev`. Leí solo `01-spec.md`,
la Spec por el mapa (RF-18, línea 292), las skills de proyecto y el código; todo comando lo corrí yo (25-dic-2026).

## Criterios del cambio

| Cn | Veredicto | Evidencia |
|---|---|---|
| C1 | OK | `packages/backtest/ci/backtest-corrida.yml:29-33`: `bloque` con `type: choice`, `required: false`, sin `default`, `options: [base, gestion, veto, sesgo, robustez, no_vistos, portafolio, prueba]`. `workflow.test.ts:56` ahora espera `required` `false` en «C22»; caso «#49 C1 · automatica no exige elegir bloque» (`workflow.test.ts:61-67`) comprueba las cuatro cosas, incluido `Object.keys(bloque)` sin `default`. Pasa en el comando de C6 |
| C2 | OK | `backtest-corrida.yml:34-45`: `ambiente` `choice`/`required: true`/`default: dev`/`[dev, prd]`; `modo` `choice`/`required: true`/`default: manual`/`[manual, automatica]`. Diff del yml: una sola línea cambiada (`required: true` → `false`). Caso «#49 C2 · ambiente y modo no cambian» (`workflow.test.ts:69-73`) pasa |
| C3 | OK | Job `automatica` (`backtest-corrida.yml:56-135`) no contiene `inputs.bloque` ni `inputs.ambiente` (solo `inputs.modo` en el `if`, línea 58); job `manual` líneas 166-169: `env.BLOQUE: ${{ inputs.bloque }}` y `run: pnpm backtest corrida manual --bloque "$BLOQUE"`. Caso «#49 C3 · automatica ignora bloque y ambiente» (`workflow.test.ts:75-83`) pasa |
| C4 | OK | `supabase.ts:206-211` (`bandera` devuelve `null` si el valor es vacío) y `orquestar.ts:205-208` (`manual` devuelve `fallo(...)` con «no es un bloque; válidos: base, gestion, …, prueba; no se hizo nada» antes de cualquier `fetch` o `ejecutar`). Caso «#49 C4 · manual con bloque vacío no hace nada» (`orquestar.test.ts:405-424`): código 1, `stderr` con la lista y «no se hizo nada», `fetchDoble`, `ejecutar` y `globalFetch` sin llamadas, más gemelo de presencia con `gestion` (código 0, dobles sí llamados). Pasa |
| C5 | OK | `cmp .github/workflows/backtest-corrida.yml packages/backtest/ci/backtest-corrida.yml` → sin salida, `exit=0`. Caso «C26 · la copia en .github es idéntica» (`workflow.test.ts:245-250`) pasa y no entra a la rama del aviso «Falta copiar…» porque la copia existe |
| C6 | OK | `pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts` → `Test Files 2 passed (2)`, `Tests 55 passed (55)`, `exit=0`; ningún «failed» (incluye C22–C26 de RF-18 y C1–C5 de la tarea 30) |

## Criterios estándar (`node scripts/fabrica/alcance.mjs verificar 49`, salida literal)

```
CE1 OK · 27 archivos, todos en la spec o en .fabrica/tareas/49/
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-ui (revisores: seguridad, codigo)
Criterios estándar: CUMPLE
```
CE4 no aplica (el diff no toca `n8n/workflows/prd/**`). La línea `[tamano]` de CE3 es un aviso de `brain:check` sobre
archivos de `.claude/agents/` que esta rama no toca (ya están así en `dev`); `pnpm brain:check` sale con `exit=0`.

## Alcance (archivos del diff fuera de `.fabrica/`, `git diff origin/dev...HEAD -- . ':(exclude).fabrica'`)

| Archivo | §4 de la spec | Dentro / fuera |
|---|---|---|
| `packages/backtest/ci/backtest-corrida.yml` (+1/-1) | sí · modificar | dentro |
| `packages/backtest/src/corrida/workflow.test.ts` (+26/-2) | sí · modificar | dentro |
| `packages/backtest/src/corrida/orquestar.test.ts` (+21) | sí · modificar | dentro |
| `.github/workflows/backtest-corrida.yml` (+1/-1) | sí · modificar (copia byte a byte, S1) | dentro |

Alcance NO respetado: ningún cambio en la Spec, ADR ni RO (`git diff --stat` sobre `docs/_md`, `docs/brain/reglas`,
`docs/brain/decisiones`: vacío); `bloque` sin `default`; `description`, `if`, `environment`, permisos, `concurrency`,
`timeout-minutes` y artefactos iguales (diff del yml es una línea); sin paso ni `if` nuevo en el job `manual`;
`packages/backtest/src/**` sin cambios fuera de los dos tests (`huella_codigo` intacta); `packages/backtest/config/**`
sin cambios; no se disparó la corrida (RO-02).

## Reglas duras

- Spec §1.5 intacto y `docs/_md/` sin cambios (R4): diff vacío sobre esa carpeta; el cambio calza con RF-18
  («`automatica` … ignora `bloque` y `ambiente` y no exige elegir un bloque», Spec §3.3 línea 292).
- Ninguna señal decidida fuera de `radar-core`, ningún número cambiado: el diff no toca `radar-core` ni parámetros.
- `stack-app`: sin `@radix-ui`, `asChild` ni `tailwind.config` en el diff (grep: ninguno); `radar-core` no se toca
  (no hace falta `deno:check`). No toca páginas, `next.config`, `package.json` ni lockfile → `pnpm build` no aplica.
- `plataforma-datos` / RT-08: los tests nuevos usan dobles (`fetchDoble`, `ejecutar`, `globalFetch` no llamado); ninguna
  escritura a `iapro-dev` ni a prd desde tests. Secretos del workflow siguen solo por `env:` y environments (líneas
  66-68, 146-148 sin cambios).
- `.claude/`, `scripts/fabrica/`, hooks: sin cambios (diff vacío sobre `.claude`).

## Comandos que corrí

| Comando | Resultado |
|---|---|
| `git fetch origin dev` · `git diff origin/dev...HEAD -- . ':(exclude).fabrica'` | 4 archivos, +49/-4 |
| `node scripts/fabrica/alcance.mjs verificar 49` | CE1–CE3 OK · CUMPLE · carril sin-ui |
| `pnpm typecheck` | `exit=0` (dashboard, radar-core, backtest: Done) |
| `pnpm test` | `exit=0` · dashboard 63/63 · radar-core 158/158 · backtest 423/423 |
| `pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts` | `exit=0` · 55 passed |
| `pnpm lint` | `exit=0` |
| `pnpm brain:check` | `exit=0` (5 avisos `[tamano]` en `.claude/agents/*.md`, fuera de este diff) |
| `cmp .github/workflows/backtest-corrida.yml packages/backtest/ci/backtest-corrida.yml` | `exit=0`, sin salida |

## Observaciones (no son FAIL)

- La copia a `.github/workflows/backtest-corrida.yml` entró en el commit `74066fc` con autor «Claude»: S1 lo admite
  (una sesión con el OK de Sergio, como en la tarea 30). Ciego, no puedo comprobar ese OK; lo que sí mido es que el
  contenido es idéntico byte a byte al de `packages/backtest/ci/` (C5) y que el cambio es la única línea que pide §4.
  El riesgo queda alto por `.github/**` y el merge es de Sergio, así que el OK se da al mergear.
- S2 (un `choice` sin `required` acepta `gh workflow run` sin ese campo) es comportamiento de GitHub Actions; no se
  verifica sin disparar la corrida (RO-02), que esta tarea no hace. La guarda de C3/C4 cubre el lado del código.
