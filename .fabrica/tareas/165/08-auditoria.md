VEREDICTO: PASA

# Auditoría ciega · tarea 165 · vuelta 1 · `RD-humo`

Rama `fabrica/165-n8n-rd-humo-rutina` (HEAD `d5f3c8f`) contra `origin/dev`. Leí solo `01-spec.md`, la Spec por el mapa (§9.1–9.3, §12.6), `scripts/n8n/derivar-prd.mjs`, `plataformas/n8n/skill.md` y las skills de proyecto. Carril según el diff: `sin-ui`.

## Criterios del cambio

| Cn | Veredicto | Evidencia |
|---|---|---|
| C1 | OK | `n8n/workflows/pruebas/RD-humo.json:2-39`: `name` `RD-humo`, `id` `RDhumo0000000001`, `active: false`, `settings.timezone` `America/Santiago`; 2 nodos: `n8n-nodes-base.webhook` (`GET`, `pruebas/humo`, `responseNode`) y `n8n-nodes-base.respondToWebhook` (`json`, `{"ok":true,"motor":"n8n"}`, `responseCode: 200`, header `Content-Type: application/json`); `connections["Webhook humo"].main[0][0].node = "Responder humo"`. Test «C1 · RD-humo: webhook GET pruebas/humo con respuesta fija» ✓ (vitest verbose). |
| C2 | OK | Solo dos tipos de nodo, ninguno con `credentials`; el texto no contiene `$env`, `http://`, `https://`, `radar-n8n-prd`, `supabase.co`, `/rest/v1/`, `jobs_runs`, correos ni claves; `path` no empieza con `prd/`. Test «C2 · RD-humo sin credenciales, sin servicios y sin host de prd» ✓. |
| C3 | OK | `n8n/workflows/prd/RD-humo.json:18` `"path": "prd/humo"`; resto idéntico al de `pruebas/` (deep-equal a `derivar(pruebas)`); `responseBody` igual. Test «C3 · el derivado de prd/ es igual salvo el prefijo del webhook» ✓. |
| C4 | OK | `scripts/n8n/derivar-prd.mjs:16` `WORKFLOWS = ['RD-error','RD-humo','RD-informe','RD-notificar','RD-semana','RD-watchdog']`. `node scripts/n8n/derivar-prd.mjs --check` → `OK · n8n/workflows/prd/: 6 workflows iguales a su derivación de pruebas/`, EXIT=0. Test «C4 · RD-humo se deriva y el script reproduce el archivo de prd/» ✓ (copia temporal sin `prd/RD-humo.json`, `--raiz`, `derivar-prd: 6 workflows escritos…`, bytes idénticos) y «RF-31 · C27» ✓ con la lista de seis. |
| C5 | OK | `pnpm exec vitest run --dir scripts/n8n` → 8 archivos / 59 tests pasados, EXIT=0. `git diff origin/dev...HEAD --stat -- n8n scripts/n8n ':(exclude)…RD-humo.json' … ':(exclude).fabrica'` → sin salida. `git diff origin/dev...HEAD --numstat -- scripts/n8n/derivar-prd.mjs ':(exclude).fabrica'` → `2 2 scripts/n8n/derivar-prd.mjs`. |
| C6 | OK | `docs/INSTALL.md:148` «Los seis workflows vienen exportados» (1); `:149` «(`RD-error`, `RD-humo`, `RD-informe`, `RD-notificar`, `RD-semana`, `RD-watchdog`)» (1); `:252` `/webhook/prd/humo` (1); `:253` `{"ok":true,"motor":"n8n"}` (1); `todavía no|Por ahora comprueba n8n` → 0 coincidencias (Grep sobre el archivo). |

## Criterios estándar (`node scripts/fabrica/alcance.mjs verificar 165`)

```
CE1 OK · 27 archivos, todos en la spec o en .fabrica/tareas/165/
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE4 OK · 1 plantilla(s) parten de la vigente y no borran nada fuera de la spec
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-ui (revisores: seguridad, codigo)
Aviso (CE4, va a «Pendientes» del PR): n8n/workflows/prd/RD-humo.json: plantilla nueva sin versión anterior en origin/dev
Aviso (CE4, va a «Pendientes» del PR): copia de un valor de producción: el repo puede estar atrasado; antes de aplicarla, compárala con el valor vigente en producción (n8n/workflows/prd/RD-humo.json)
Criterios estándar: CUMPLE
```

El aviso `[tamano] .claude/agents/revisor-ux.md` es preexistente (el diff no toca `.claude/`); no es de esta tarea.

## Alcance (diff `origin/dev...HEAD -- . ':(exclude).fabrica'`, 6 archivos)

| Archivo | Dentro / fuera |
|---|---|
| `n8n/workflows/pruebas/RD-humo.json` (nuevo, 40 líneas) | dentro (§4) |
| `n8n/workflows/prd/RD-humo.json` (nuevo, 66 líneas) | dentro (§4, generado por el script: C4 lo reproduce byte a byte) |
| `scripts/n8n/derivar-prd.mjs` (+2 −2) | dentro (§4; solo `WORKFLOWS` y su comentario; `derivar()`, `revisar()` y `escribir()` sin cambios) |
| `scripts/n8n/derivar-prd.test.mjs` (+26 −2) | dentro (§4) |
| `scripts/n8n/workflows.test.mjs` (+66) | dentro (§4) |
| `docs/INSTALL.md` (+8 −7) | dentro (§4). Observación: además de §3.3 y la nota de `RD-humo`, cambia «todavía no» → «aún no» en la línea 7 (D-09) y la 166 (`aplicar.mjs`), dos frases ajenas a `RD-humo`; lo fuerza el grep de C6 (`todavía no` = 0), que la spec escribió sin acotar al tramo. Sentido intacto, no es FAIL. |

Intocables: `docs/_md/`, `CLAUDE.md`, `docs/CLAUDE.md`, `.claude/`, `.github/`, `plataformas/`, `packages/backtest/config/`, `pine/`, `supabase/` → sin cambios en el diff (git diff --stat vacío). Nada de `.fabrica/` fuera de `tareas/165/` (CE1).

## Reglas duras

- `reglas-proyecto` (auditor): §1.5 intacto (no hay reglas de trading, números ni señales en el cambio); `docs/_md/` sin cambios; nada decidido fuera de `radar-core`; sin mensajes al usuario (no hay pantalla). OK.
- `plataforma-automatizacion`: n8n no decide (sin `IF`, sin Code, sin HTTP); `prd/` derivado por script y no a mano (C4); sin credenciales ni host de prd en `pruebas/` (C2); sin secretos en ningún JSON; `timezone` `America/Santiago`; no se tocó ninguna instancia. **Choque reportado:** la skill dice «todo webhook que recibe n8n verifica la firma HMAC-SHA256» sin excepción, y `RD-humo` no la verifica. Lo sostiene la Spec §9.2 (fila `RD-humo`, credenciales «—», Spec:1211), §12.6 regla 6 («una instancia n8n limpia; `RD-humo` responde», Spec:1366-1367) y `plataformas/n8n/skill.md:10-11` («la única excepción es una prueba de humo sin datos que la app no llama»). La propia skill cede ante la Spec («si choca con la Spec, mandan ellos»). No es FAIL; la skill del proyecto quedó sin la excepción que la plataforma ya trae (P2 de la spec). El webhook no recibe datos, no lee secretos y responde un texto fijo.
- `plataforma-datos`: no toca base, migraciones ni RPC. OK.
- `stack-app`: sin `@radix-ui`, `asChild` ni `tailwind.config` en el diff; `radar-core` sin tocar; sin dependencias nuevas. OK.
- Ids: `id` `RDhumo0000000001`, nodos `0a1f0006-…` y `webhookId` `…0006` no chocan con los otros workflows de `pruebas/` (Grep de `id|webhookId`, sin duplicados). `typeVersion` 2 / 1.1, iguales a los de `RD-notificar`.

## Comandos que corrí (nube, `node_modules` presente)

| Comando | Resultado |
|---|---|
| `node scripts/fabrica/alcance.mjs verificar 165` | CUMPLE (arriba) |
| `pnpm exec vitest run --dir scripts/n8n` | 8 archivos, 59 tests ✓, EXIT=0 |
| `pnpm exec vitest run scripts/n8n/derivar-prd.test.mjs scripts/n8n/workflows.test.mjs --reporter=verbose` | 18 tests ✓, incl. C1–C4 de la tarea y C25–C27 de RF-31 |
| `node scripts/n8n/derivar-prd.mjs --check` | `OK · … 6 workflows iguales…`, EXIT=0 |
| `pnpm test` | 12 archivos / 82 tests ✓ + gate-paso n8n 59 ✓, EXIT=0 |
| `pnpm typecheck` | dashboard, radar-core, backtest: Done, EXIT=0 |
| `pnpm lint` | EXIT=0 |
| `pnpm test:hooks` | pass 1063, fail 0, EXIT=0 |
| `pnpm spec:check` | mapa al día, 157 archivos, 0 errores, EXIT=0 |
| `pnpm portabilidad:check` | EXIT=0 |
| `pnpm brain:check` | vía CE3: sin errores |
| `pnpm build` | no corrido: el diff no toca páginas ni configuración (`.json` de n8n, `.mjs` de scripts, `.md`) |
| `pnpm deno:check` | no corrido: el diff no toca `radar-core` ni `supabase/functions` |

## Pendientes para el PR (no son FAIL)

1. Riesgo esperado alto (`n8n/workflows/prd/**`): lo revisa Sergio; nunca auto-merge.
2. Avisos CE4 de `base-vigente.mjs` sobre `prd/RD-humo.json` (plantilla nueva; comparar con producción antes de aplicarla).
3. P2: anotar en `.claude/skills/plataforma-automatizacion/SKILL.md` la excepción de la prueba de humo (hoy solo está en `plataformas/n8n/skill.md:10`).
4. P4: bump de la Spec (RF-31 suma `RD-humo`) en una sesión de Sergio; la factory no puede tocar `docs/_md/**`.
