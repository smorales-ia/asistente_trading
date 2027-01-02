VEREDICTO: PASA

# Auditoría ciega · tarea 48 · vuelta 1

- Rama: `fabrica/48-aviso-freno-viernes-preregistro` · HEAD auditado: `afa82e9` · base: `origin/dev`
- Diff medido: `git fetch origin dev` + `git diff origin/dev...HEAD -- . ':(exclude).fabrica'` → 2 archivos nuevos, 295 líneas agregadas, 0 borradas.
- Leído de la carpeta de la tarea: solo `01-spec.md`. Los demás informes no se leyeron (ceguera).

## Criterios del cambio

| Cn | Resultado | Evidencia |
|---|---|---|
| C1 | OK | `scripts/producto/prereg-viernes.mjs:48-58` (`clasesViernes`: solo el cuerpo de `bloqueaViernes`, literal comparado con `clase`, sin repetir). Test «C1 · clases de bloqueaViernes» (`prereg-viernes.check.mjs:77-82`) lee `vetos.ts` real y espera `['indice','oro','plata']`, texto inventado con `'indice'`,`'oro'` (y `esCfd` con `'oro'`) → `['indice','oro']`, texto sin `bloqueaViernes` → `[]`. `node --test …check.mjs`: `ok 1`. |
| C2 | OK | `revisar` (`prereg-viernes.mjs:113-115`) → `analizar` (`:85-111`); la viñeta se corta en la siguiente `- **` o línea en blanco (`:61-71`), así la «plata» de «Dirección (RN-14)» no cuenta. Test «C2 · falta una clase en la viñeta» (`check.mjs:84-87`) afirma exactamente 1 aviso con prefijo, `plata` y `packages/backtest/config/prereg.md`: `ok 2`. Un segundo test C2 (palabra entera y tras línea en blanco) también `ok 3`. |
| C3 | OK | Test «C3 · la viñeta se lee entera» (`check.mjs:102-106`) con la viñeta en dos líneas (`COMPLETA`, `:52`) → `[]`: `ok 4`. |
| C4 | OK | `prereg-viernes.mjs:100-102` (aviso con el rótulo y «Fin de semana (RN-12, RN-37)»). Test «C4 · sin la viñeta» (`check.mjs:108-112`): `ok 5`. |
| C5 | OK | `PALABRAS` (`prereg-viernes.mjs:24`) sin `forex` → aviso en `:106-107`. Test «C5 · clase sin palabra conocida» (`check.mjs:114-118`): `ok 6`. |
| C6 | OK | `leer` (`prereg-viernes.mjs:74-82`) devuelve aviso con la ruta relativa si falta el archivo; `:92-93` avisa «no se encontraron clases». Test «C6 · archivos que faltan o sin clases» (`check.mjs:120-133`) cubre (a), (b) y (c), afirma prefijo y ruta: `ok 7`. |
| C7 | OK | CLI (`prereg-viernes.mjs:117-132`) imprime avisos y `process.exit(0)` siempre (también en `catch`). Test «C7 · la CLI avisa y sale 0» (`check.mjs:135-139`) con `spawnSync(process.execPath, [SCRIPT, '--raiz', carpeta])`: `ok 8`. |
| C8 | OK | Comando: `node scripts/producto/prereg-viernes.mjs` → `prereg-viernes: ok · 3 clases (indice, oro, plata)`, exit 0, sin `AVISO`. Test «C8 · repo real» (`check.mjs:142-146`) afirma solo `status === 0` y reenvía cada línea `AVISO` con `t.diagnostic`: `ok 9`. Test adicional «C8 · repo real: sin --raiz…» (`:148-156`) comprueba la raíz por `import.meta.url` y la línea `ok`: `ok 10`. |
| C9 | OK | `node scripts/producto/test-hooks.mjs --lista` → línea 90: `  corre · scripts/producto/prereg-viernes.check.mjs`. `node --test scripts/producto/prereg-viernes.check.mjs` → `# tests 11 · # pass 11 · # fail 0`, exit 0. |
| C10 | OK | `grep -cE "writeFile\|appendFile\|rmSync\|unlink\|renameSync" scripts/producto/prereg-viernes.mjs` → `0` (grep exit 1 = sin coincidencias). El script importa solo `existsSync, readFileSync` (`:12`). |

## Criterios estándar (`node scripts/fabrica/alcance.mjs verificar 48`, salida literal)

```
CE1 OK · 23 archivos, todos en la spec o en .fabrica/tareas/48/
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-ui (revisores: seguridad, codigo)
Criterios estándar: CUMPLE
```

CE4 no aplica (el diff no toca `n8n/workflows/prd/**`). El aviso `[tamano]` de CE3 es de un archivo que el diff no toca (`.claude/**` no aparece en el diff): viene de `dev`, no de esta tarea.

## Alcance

| Archivo del diff (fuera de `.fabrica/`) | §4 de la spec | Dentro / fuera |
|---|---|---|
| `scripts/producto/prereg-viernes.mjs` (nuevo, 132 líneas) | crear | dentro |
| `scripts/producto/prereg-viernes.check.mjs` (nuevo, 163 líneas) | crear | dentro |

Alcance NO comprobado intacto en el diff (`git diff origin/dev...HEAD --stat -- <rutas>` vacío): `packages/backtest/config/**`, `packages/radar-core/**`, `package.json`, `factory.config.json`, `scripts/producto/test-hooks.mjs`, `scripts/producto/gate-paso.mjs`, `.github/**`, `docs/_md/**`. Sin dependencias nuevas (solo `node:*`); el chequeo no importa `radar-core` (lee el texto, S2).

## Reglas duras

- `reglas-proyecto` (auditor): Spec §1.5 intacta; `docs/_md/` sin cambios; ninguna señal decidida fuera de `radar-core` (el chequeo no decide nada, solo compara textos); ningún número cambiado. OK.
- `stack-app` (auditor): `grep -rn "radix\|asChild\|tailwind.config"` en los dos archivos → sin coincidencias. `radar-core` sin cambios (no hace falta `deno check`). Sin páginas ni configuración tocadas → `pnpm build` no requerido. `node --test` para `*.check.mjs`, sin red, sin dependencias nuevas: OK. `pnpm portabilidad:check` en verde.
- `plataforma-datos` / `plataforma-automatizacion`: no aplican (sin Supabase, n8n ni variables de entorno en el diff).
- Secretos: ninguno (CE2 OK; el script no lee `process.env`).

## Comandos corridos por el auditor (nube, Node v22.24.0, `node_modules` presente)

| Comando | Resultado |
|---|---|
| `node scripts/fabrica/alcance.mjs verificar 48` | CUMPLE (arriba) |
| `node --test scripts/producto/prereg-viernes.check.mjs` | 11/11 pass, exit 0 |
| `node scripts/producto/test-hooks.mjs --lista \| grep prereg-viernes` | `90:  corre · scripts/producto/prereg-viernes.check.mjs` |
| `node scripts/producto/prereg-viernes.mjs` | `prereg-viernes: ok · 3 clases (indice, oro, plata)`, exit 0 |
| `grep -cE "writeFile\|appendFile\|rmSync\|unlink\|renameSync" scripts/producto/prereg-viernes.mjs` | `0` |
| `pnpm test` | verde (backtest 57 archivos / 450 tests + 1 skipped; supabase/functions 12/82; scripts/n8n 8/55), exit 0 |
| `pnpm typecheck` | verde (radar-core, backtest, dashboard), exit 0 |
| `pnpm test:hooks` | `89 archivos · # tests 1101 · # pass 1074 · # fail 0 · # skipped 27`, exit 0 |
| `pnpm lint` | verde, exit 0 |
| `pnpm portabilidad:check` | `# fail 0`, exit 0 |
| `pnpm spec:check` | mapa al día, `158 archivos revisados · 0 errores · 0 avisos`, exit 0 |
| `pnpm build` | no corrido: el diff no toca páginas ni configuración (solo `scripts/producto/**`). |

## FAIL

Ninguno.

## Observaciones (no bloquean)

- El test «C8 · repo real» corre la CLI con `cwd: tmpdir()`, lo que además prueba que la raíz sale de `import.meta.url` y no del directorio de trabajo, como pide la spec §3.
- El aviso `[tamano] .claude/agents/revisor-ux.md — 61 líneas` de `brain:check` es deuda previa de `dev`, fuera del alcance de #48.
