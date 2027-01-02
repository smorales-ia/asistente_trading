VEREDICTO: PASA

# Auditoría ciega · tarea 42 · vuelta 1

- Rama: `fabrica/42-riesgo-medio-workflow-matriz` · commit auditado: `46ec362` · base: `origin/dev` (fetch 2027-01-02 18:30 UTC).
- Leído de la carpeta: solo `01-spec.md`. No leí `contexto.md`, `00-recepcion.md`, `02`–`07`, `estado.json` ni `issue.md`.
- Carril según `alcance.mjs verificar 42`: **sin-codigo** (el diff fuera de `.fabrica` es solo `docs/brain/INDICE.md`) → gate liviano (`test:hooks`, `brain:check`, `spec:check`), medido por mí.

## Criterios

| Criterio | Veredicto | Evidencia (comando y salida, medidos por mí en la rama) |
|---|---|---|
| C1 | OK | `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/ci/backtest-corrida.yml` → `"nivel": "medio"`, `regla`: `fuente del workflow de la corrida: firma el pre-registro (irreversible) y escribe en iapro-dev al copiarse a .github/workflows/ (packages/backtest/ci/**)` · exit 0 |
| C2 | OK | `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/ci/backtest-fixtures.yml` → `"nivel": "medio"`, misma regla de `packages/backtest/ci/**` · exit 0 |
| C3 | OK | `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/matriz/plan.ts` → `"nivel": "medio"`, `regla`: `arma la matriz de corridas: decide qué cubre el bloque prueba, que corre una sola vez (RN-25) (packages/backtest/src/matriz/**)` · exit 0 |
| C4 | OK | `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/matriz/plan.test.ts,packages/backtest/src/velas/construir.ts` → `"nivel": "bajo"`, `"motivos": []`, `"archivos": 2` · exit 0 |
| C5 | OK | `node --test --test-name-pattern="solo suben" scripts/fabrica/config.check.mjs scripts/fabrica/riesgo.check.mjs` → `# tests 2 · # pass 2 · # fail 0` (corrieron las dos pruebas que la spec nombra) · exit 0 |
| C6 | OK | `node scripts/fabrica/config.mjs validar` → `OK · factory.config.json válido` · exit 0 |
| C7 | OK | `grep -c 'todavía no lo nombra' docs/brain/INDICE.md` → `0` · `grep -c 'packages/backtest/ci/\*\*. es riesgo medio' docs/brain/INDICE.md` → `1` · `grep -c 'packages/backtest/src/matriz/\*\*. es riesgo medio, sin sus tests' docs/brain/INDICE.md` → `1` · `git diff --numstat origin/dev...HEAD -- docs/brain/INDICE.md ':(exclude).fabrica'` → una sola línea `2<TAB>2<TAB>docs/brain/INDICE.md` (visto con `cat -A`: `2^I2^Idocs/brain/INDICE.md$`). En el diff, las únicas filas tocadas son la 23 (backtest) y la 32 (workflow fuera de `.github/`); el resto de ambas filas (C26, #30, #134, #49, `.github/README.md`) quedó igual. |
| CE1 | OK | `alcance.mjs verificar 42`: `CE1 OK · 22 archivos, todos en la spec o en .fabrica/tareas/42/` |
| CE2 | OK | `CE2 OK · ninguna línea agregada calza con un patrón de secreto` |
| CE3 | OK | `CE3 OK · brain:check sin errores` (la línea `[tamano] .claude/agents/revisor-ux.md — 61 líneas` que imprime al lado es un aviso preexistente de un archivo que este diff no toca) |
| CE4 | OK (no aplica) | el diff no toca `n8n/workflows/prd/**` |

Salida literal de `node scripts/fabrica/alcance.mjs verificar 42`:
```
CE1 OK · 22 archivos, todos en la spec o en .fabrica/tareas/42/
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-codigo (revisores: seguridad, codigo)
Criterios estándar: CUMPLE
```

## Alcance (diff `origin/dev...HEAD -- . ':(exclude).fabrica'`)

| Archivo | Cambio | Dentro / fuera |
|---|---|---|
| `docs/brain/INDICE.md` | 2 insertadas, 2 borradas (filas 23 y 32) | dentro (única fila de §4 de la spec) |

Ningún otro archivo fuera de `.fabrica/tareas/42/`. Alcance NO respetado: `factory.config.json`, `scripts/fabrica/riesgo.mjs`, `scripts/fabrica/config.mjs`, `*.check.mjs`, `packages/backtest/ci/*.yml`, `packages/backtest/src/matriz/*.ts`, `.github/workflows/`, `docs/_md/**`, las skills y `docs/aprendizajes.md` no aparecen en el diff (`git diff origin/dev...HEAD --stat -- docs/_md factory.config.json .claude .github scripts/fabrica ':(exclude).fabrica' | wc -l` → `0`). `.fabrica/manifiesto.json` no nombra `docs/brain/INDICE.md` (`grep -c` → `0`): FA-150 no aplica, como dice la spec.

## Reglas duras

- `reglas-proyecto` (auditor): §1.5 intacto (no se toca producto); `docs/_md/` sin cambios; ninguna señal ni número fuera de `radar-core` (el diff no toca código).
- `stack-app` (auditor): sin `@radix-ui`, `asChild` ni `tailwind.config` (el diff es solo `.md`); no toca páginas ni configuración → `pnpm build` no aplica al carril sin código.
- `plataforma-datos` / `plataforma-automatizacion`: ninguna migración, RPC, workflow ni secreto en el diff.
- Intocables (R4): Spec (`docs/_md/**`), `factory.config.json`, `.claude/**`, `.github/**`, `scripts/fabrica/**` sin cambios frente a `origin/dev`.
- El texto nuevo del INDICE cita hechos que yo medí (las dos reglas están en `factory.config.json` → `riesgo.reglas_proyecto`, con `excepto_tests` `true` para `matriz/**` y `false` para `ci/**`): no es un dato del brain falso.

## Comandos del gate (liviano, carril sin-codigo) corridos por mí

| Paso | Resultado |
|---|---|
| `test -d node_modules` | presente (FA-138) |
| `pnpm test:hooks` | `# tests 1101 · # pass 1074 · # fail 0 · # skipped 27` · exit 0 |
| `pnpm brain:check` | `ERRORES (0) · AVISOS (38)` · exit 0 (avisos de tamaño y `[excepcion-nucleo]` en `.claude/**`, archivos que este diff no toca) |
| `pnpm spec:check` | `✔ docs/brain/spec-mapa.md al día (sha b9911cfd894944c2)` · `158 archivos revisados · 0 errores · 0 avisos` · exit 0 |

`pnpm test`, `pnpm typecheck` y `pnpm build` no se exigen en el carril sin-codigo (DF-023): el diff no toca TS/TSX, configuración ni dependencias.

## FAIL

Ninguno.

## Notas (no son FAIL)

- La spec §6 anticipa nivel **alto** y sin auto-merge porque `docs/brain/INDICE.md` es alto en el contrato de riesgo de la referencia; lo mergea el responsable. No leí `07-riesgo.json`: lo digo por el contrato, no por el informe.
- Los 38 avisos de `brain:check` (agentes con más de 60 líneas, citas a ADR-024/ADR-107 exceptuadas en `.claude/hooks/CLAUDE.md`) ya estaban en `origin/dev`; quedan como deuda fuera de esta tarea.
