VEREDICTO: FALLA
# Auditoría ciega · tarea 132 · Tanda 2 (RF-20…RF-39 + INT-1) · modo tanda · 25-dic-2026
INTEGRACIÓN: FALLA

Cabeza auditada: `578330d` en `fabrica/132-radar-oportunidades-en-vivo`, diff contra `origin/dev` (merge-base `7f40b91`),
175 archivos fuera de `.fabrica/`. Specs leídas: las 20 `01-spec-RF-*.md` y `01-spec-INT-1.md` (RF-28 y RF-39 empiezan con
`BLOQUEADO:`). Gate medido por mí en esta cabeza y corroborado por el CI de GitHub sobre el mismo SHA.

## Por qué FALLA (resumen para Sergio)
1. **CE1 FALLA** (`alcance.mjs verificar 132`): 6 archivos fuera de la unión de las tablas «Archivos a tocar». Cuatro son las
   migraciones y pgTAP renumerados `0019_radar_redactar` y `0020_radar_riesgo_abierto` (las specs RF-27 S10 y RF-33 S11 lo
   autorizan si el número libre cambia; `supabase-validar.mjs` da OK y no hay duplicados). Dos no los explica ninguna spec:
   `apps/dashboard/app/backtest/integracion.test.tsx` (un test de la Tanda 1 modificado para excluir `app/radar`,
   `components/radar` y `lib/radar` de su barrido «solo lectura») y `supabase/functions/guardian/deno.json`.
2. **RF-32 · C21 FAIL** y **RF-34 · C17 FAIL**: piden que el diff no toque `apps/dashboard/package.json`, `pnpm-lock.yaml`,
   `lib/formato.ts`, `lib/supabase/servidor.ts` ni `components/ui`; la tanda los toca (RF-37 Sentry, RF-35/RF-32 formato,
   RF-36 `textarea`). INT-1 §6 y P6 lo anticiparon: las dos specs no se reescribieron.
3. **RF-28** (bloque 5) sin criterios: spec `BLOQUEADO: decisión de producto`; nada construido. **RF-39** (bloque 9)
   `BLOQUEADO: candado`: C1–C8 no construidos (no existe `scripts/producto/supabase-deploy.check.mjs`; `docs/brain/supabase.md`
   sin cambios).
4. La línea de integración sale FALLA solo por el alcance (punto 1): las cuatro clases pasan y el gate está en verde.

Todo lo demás —gate completo, las cuatro clases de integración, reglas duras, RLS/RPC, n8n, secretos— está OK y se detalla
abajo. Sergio decide si la tanda entra con los bloques 5 y 9 parciales (DF-003) y con los dos archivos fuera de alcance.

## Aviso al director (efectos de mi medición; no son de la tanda)
- El comando literal de RF-38 C16 `pnpm exec deno check scripts/tv-sim.ts` hizo que deno 2.9.6 «migrara» `pnpm-workspace.yaml`
  y **modificó `package.json` del árbol de trabajo** (agregó `"workspaces": ["packages/*", "apps/*"]`). El candado no me deja
  revertirlo (`git checkout` bloqueado). Antes de cualquier commit: `git checkout -- package.json`. Ese cambio no debe entrar.
- `pnpm deno:check` (gate) dejó `supabase/functions/detectar/deno.lock` sin seguimiento: `detectar/deno.json` es el único de
  los cinco sin `"lock": false`. No commitearlo; conviene que el constructor agregue `"lock": false` como en los otros cuatro
  (hallazgo bajo, no es FAIL de ningún Cn).

## Criterios estándar (salida literal de `node scripts/fabrica/alcance.mjs verificar 132`)
```
CE1 FALLA · archivos fuera de la tabla «Archivos a tocar» (de las 22 specs de la tanda): apps/dashboard/app/backtest/integracion.test.tsx, supabase/functions/guardian/deno.json, supabase/migrations/0019_radar_redactar.sql, supabase/migrations/0020_radar_riesgo_abierto.sql, supabase/tests/0019_radar_redactar.test.sql, supabase/tests/0020_radar_riesgo_abierto.test.sql
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE4 OK · 5 plantilla(s) parten de la vigente y no borran nada fuera de la spec
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: completo (revisores: seguridad, codigo, ux, ui)
Aviso (CE4, va a «Pendientes» del PR): n8n/workflows/prd/RD-{error,informe,notificar,semana,watchdog}.json: plantilla nueva sin versión anterior en origin/dev
Aviso (CE4, va a «Pendientes» del PR): copia de un valor de producción: el repo puede estar atrasado; antes de aplicarla, compárala con el valor vigente en producción
Criterios estándar: FALLA
```

## Comandos que corrí (cabeza 578330d, `node_modules` sincronizado con `pnpm install --frozen-lockfile`)
| Comando | Resultado |
|---|---|
| `pnpm typecheck` | 0 (dashboard `next typegen && tsc`, radar-core `tsc`) |
| `pnpm test` | 0 · radar-core 31 archivos/192 tests · dashboard 49/144 · backtest 56/444 + 1 skipped (RF-23 C13 sin fixtures, previsto) · `vitest run --dir supabase/functions` 8/58 · `vitest run --dir scripts/n8n` 8/39 |
| `pnpm test:hooks` | 0 · 1075 tests, 1048 pass, 0 fail, 27 skipped |
| `pnpm deno:check` | 0 · `mod.ts` + los 5 `index.ts` (detectar, guardian, ingest, ingest-pushover, redactar) con su `deno.json` |
| `pnpm brain:check` | 0 (avisos de tamaño en agentes de la fábrica, no errores) |
| `pnpm spec:check` | 0 · 149 archivos · 0 errores · 1 aviso |
| `pnpm portabilidad:check` | 0 |
| `pnpm build` | 0 · lista `/radar`, `/radar/posiciones`, `/radar/journal`, `/radar/journal/contador.csv`, `/radar/metricas`, `/radar/sistema`, `/radar/parametros`, `/backtest*`, `/entrar`, `/auth/confirmar` |
| `pnpm lint` | 0 |
| `node scripts/producto/supabase-validar.mjs` | 0 · «22 migración(es) bien formadas, con RLS y sin secretos» |
| `node scripts/n8n/derivar-prd.mjs --check` | 0 · «5 workflows iguales a su derivación de pruebas/» |
| `ls supabase/migrations \| cut -c1-4 \| sort \| uniq -d` | vacío |
| `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'` | vacío |
| `pnpm exec deno check scripts/n8n/plantillas.ts` | 0 |
| `pnpm exec deno check scripts/tv-sim.ts` | 1 · «Could not find a matching package for 'npm:@types/node'» (y mutó `package.json`, ver aviso) → NO VERIFICABLE en la nube, como prevé RF-38 C16 |
| `node packages/backtest/src/radar.ts paridad` / `otra` | 2 «paridad: falta --pine <csv>» / 1 «radar: orden desconocida «otra»; válidas: paridad» |
| CI GitHub en 578330d (`gh api …/check-runs`) | `gate` success (job 160051662614) · `pgtap` success (job 160051564271; pasos «Aplicar migraciones y semilla desde cero» y «Correr los pgTAP» success) · `validar` success · `secretos` success |

**pgTAP:** no los corrí en la sesión (Docker existe aquí, pero no levanté la base local); los doy por medidos por el job `pgtap`
del CI sobre el mismo SHA, con todos los `supabase/tests/*.test.sql` de la tanda (incluido `integracion_radar.test.sql`). Verifiqué
además que cada `.test.sql` trae los nombres «Cn · …» de su spec (script de cruce en mi scratchpad; 0 faltantes salvo los de RF-39).

## Tabla de criterios · `<RF> · Cn → OK/FAIL → evidencia`
Convenciones: «vitest» = el test con ese nombre literal existe en el archivo que cita la spec y la suite pasó en `pnpm test`;
«pgTAP CI» = nombre literal en el `.test.sql` + job `pgtap` success en 578330d; «cmd» = comando corrido por mí (arriba o aquí).

| Criterio | Resultado | Evidencia |
|---|---|---|
| RF-20 · C1–C15 | OK | pgTAP CI · `supabase/tests/0012_radar_esquema.test.sql` |
| RF-20 · C16 | OK | cmd: los tres `grep` sobre `0012_radar_esquema.sql` dan `0`,`0`,`0` |
| RF-20 · C17 | OK | cmd: diff `--diff-filter=MD` de `supabase/migrations/` vacío |
| RF-21 · C1–C11 | OK | vitest `supabase/functions/ingest/ingest.test.ts` |
| RF-21 · C12 | OK | cmd: grep de `radar-core|.rpc(|fetch(` vacío · `.from('eventos_webhook')` única · `Deno.` en `ingest.ts` = 0 |
| RF-21 · C13 | OK | cmd: `Deno.env.get` = {TV_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY} · `ignoreDuplicates: true` = 1 · `onConflict` = 1 · sin ref/URL |
| RF-21 · C14 | OK | cmd: `[functions.ingest]` → `verify_jwt = false` · `deno.json` fija `2.119.2` · `supabase-validar.mjs` 0 |
| RF-21 · C15–C16 | OK | `node --test` en `pnpm test:hooks` (`scripts/producto/gate-paso.check.mjs`) |
| RF-21 · C17 | OK | cmd: `pnpm deno:check` 0 y nombra `supabase/functions/ingest/index.ts` · `vitest run --dir supabase/functions` 0 |
| RF-22 · C1–C7 | OK | pgTAP CI · `0015_radar_lanzar_detectar.test.sql` |
| RF-22 · C8 | OK | cmd: grep de URL/ref/`host.docker.internal` en `0015` = `0` · validar 0 |
| RF-23 · C1–C11 | OK | vitest `packages/radar-core/src/radar/detectar.test.ts` · C11 grep vacío (cmd) |
| RF-23 · C12 | OK | vitest `e5.test.ts` · radar-core suite completa 0 |
| RF-23 · C13 | OK | `it.skip` previsto (sin fixtures de E5 en el repo, RT-12): backtest «1 skipped» |
| RF-23 · C14–C21 | OK | vitest `supabase/functions/detectar/procesar.test.ts` · C21: `deno:check` 0, diff sin `supabase.co` ni ref (cmd) |
| RF-24 · C1–C7 | OK | vitest `packages/radar-core/src/motor/guardian.test.ts` |
| RF-24 · C8 | OK | cmd: grep `Date.now|new Date(|Math.random|\b(15|25)\b` en `guardian.ts` vacío · `deno:check` 0 · `mod.ts` exporta |
| RF-24 · C9–C13 | OK | vitest `supabase/functions/guardian/guardian.test.ts` · `deno check guardian/index.ts` 0 (gate) |
| RF-24 · C14–C18 | OK | pgTAP CI · `0016_radar_guardian.test.sql` |
| RF-24 · C19 | OK | pgTAP CI + cmd: grep en `0016` = `0` · validar 0 |
| RF-25 · C1–C14 | OK | pgTAP CI · `0013_radar_decidir_senal.test.sql` |
| RF-26 · C1–C5 | OK | vitest `packages/radar-core/src/motor/cierre.test.ts` |
| RF-26 · C6 | OK | vitest `packages/backtest/src/cierre-fixture.test.ts` |
| RF-26 · C7–C16 | OK | pgTAP CI · `0014_radar_cerrar_posicion.test.sql` |
| RF-26 · C17 | OK | cmd: `pnpm deno:check` 0 |
| RF-27 · C1–C9 | OK | vitest `packages/radar-core/src/redactor/explicacion.test.ts` · C9 grep vacío, `deno:check` 0, radar-core 0 (cmd) |
| RF-27 · C10–C15 | OK | vitest `supabase/functions/redactar/redactar.test.ts` |
| RF-27 · C16 | OK | cmd: `OPCIONES_CLAUDE` en `index.ts` = 3 · `deno.json` = `npm:@anthropic-ai/sdk@1.8.0` · `temperature` = 0 en los 4 · `deno check redactar/index.ts` 0 · diff sin `supabase.co`/ref/`sk-ant-` |
| RF-27 · C17 | OK | vitest `redactar.test.ts` «C17 · el prompt de la migración es el de radar-core» (lee `0019_radar_redactar.sql`) |
| RF-27 · C18–C22 | OK (archivo renumerado) | pgTAP CI · `supabase/tests/0019_radar_redactar.test.sql` (la spec decía `0020`; S10 autoriza el correlativo) · C22 grep en `0019` = `0` |
| RF-27 · C23–C24 | OK | vitest `packages/backtest/src/redactor/evaluar.test.ts` |
| RF-27 · C25 | NO VERIFICABLE (previsto) | se cierra fuera de la nube con `ANTHROPIC_API_KEY` (RT-08 · RT-12); pendiente del PR |
| RF-28 · (sin Cn) | FAIL · no construido | `01-spec-RF-28.md:1` «BLOQUEADO: decisión de producto — …»; no hay `metricas_mensuales` ni `refrescar_metricas` en el diff |
| RF-29 · C1–C11 | OK | pgTAP CI · `0017_radar_notificaciones.test.sql` |
| RF-29 · C12 | OK | cmd: grep en `0017` = `0` · validar 0 |
| RF-29 · C13–C17 | OK | vitest `scripts/n8n/plantillas.test.ts` · C17: `vitest run scripts/n8n` 0, `deno check plantillas.ts` 0, grep vacío (cmd) |
| RF-29 · C18–C20 | OK | vitest `scripts/n8n/notificar.test.mjs` · C20 `timingSafeEqual` = 2 (cmd) |
| RF-29 · C21–C24 | OK | vitest `supabase/functions/ingest-pushover/confirmar.test.ts` · C24 `crypto.subtle` = 3, `Deno.` = 0 (cmd) |
| RF-29 · C25 | OK (con salvedad) | cmd: `Deno.env.get` = {N8N_HMAC_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY} · `confirmar_notificacion` = 3 · `verify_jwt = false` · `2.119.2` · `deno check` 0 · el único `supabase.co` del diff de `scripts/n8n/*` es la aserción negativa `expect(t, nombre).not.toContain('supabase.co')` de `workflows.test.mjs` (no es un host en código) |
| RF-30 · C1–C5 | OK | vitest `packages/backtest/src/paridad/pine-archivo.test.ts` |
| RF-30 · C6–C12 | OK | vitest `packages/backtest/src/paridad/pine.test.ts` · C12 grep (`fetch(|writeFile|…`) vacío en `pine.ts` y `radar.ts` |
| RF-30 · C13 | OK | cmd: `scripts.radar = "node packages/backtest/src/radar.ts"` · `paridad` → 2 «paridad: falta --pine <csv>» · `otra` → 1 «radar: orden desconocida «otra»; válidas: paridad» |
| RF-30 · C14 | OK | cmd: `mod.ts:63` exporta `maximoPrevio, minimoPrevio` · `pine.ts` lo usa (4) · `comun.ts` sin cambios · deno/radar-core/backtest/typecheck 0 |
| RF-31 · C1, C3–C6 | OK | vitest `scripts/n8n/notificar.test.mjs` |
| RF-31 · C2, C18–C24 | OK | vitest `scripts/n8n/workflows.test.mjs` · corroborado con inspección propia de los 10 JSON: credenciales solo `name`, sin host prd/correo/clave, `tz America/Santiago`, `errorWorkflow` = id de RD-error, webhook `pruebas/notificar` → `prd/notificar`, ninguna URL a detectar/guardian/ingest/tradingview, ningún método ≠ GET sobre senales/posiciones |
| RF-31 · C7 | OK | vitest `scripts/n8n/watchdog.test.mjs` |
| RF-31 · C8–C10 | OK | vitest `scripts/n8n/semana.test.mjs` |
| RF-31 · C11–C15 | OK | vitest `scripts/n8n/informe.test.mjs` |
| RF-31 · C16–C17 | OK | vitest `scripts/n8n/error.test.mjs` |
| RF-31 · C25–C27 | OK | vitest `scripts/n8n/derivar-prd.test.mjs` · cmd `derivar-prd.mjs --check` 0 · `prd/` = exactamente los 5 RD-* |
| RF-31 · C28 | OK | cmd: `pnpm portabilidad:check` 0 · diff de `RD-despertador.json` vacío |
| RF-32 · C1–C2 | OK | vitest `apps/dashboard/app/radar/layout.test.tsx` |
| RF-32 · C3, C14, C15 | OK | vitest `apps/dashboard/lib/radar/senales.test.ts` · `senales.ts:149` `{ config: { private: true } }` |
| RF-32 · C4 | OK | vitest `apps/dashboard/app/radar/page.test.tsx` |
| RF-32 · C5–C11 | OK | vitest `apps/dashboard/components/radar/tarjeta-senal.test.tsx` · C6: `tarjeta-senal.tsx:11` importa `plantillaSenal` de `scripts/n8n/plantillas`, sin literal «(buy-stop) ·» · C10: `'use client'`, toasts «Registramos la señal como ejecutada/ignorada.» |
| RF-32 · C12 | OK | vitest `grafico-tradingview.test.tsx` |
| RF-32 · C13, C16 | OK | vitest `senales-en-vivo.test.tsx` · `'use client'`, usa `suscribirSenales`, `crearClienteNavegador`, `aplicarCambio` |
| RF-32 · C17–C18 | OK | vitest `apps/dashboard/app/radar/acciones.test.ts` |
| RF-32 · C19 | OK | vitest `apps/dashboard/lib/formato.test.ts` |
| RF-32 · C20 | OK | vitest `lib/supabase/navegador.test.ts` y `servidor.test.ts` |
| RF-32 · C21 | **FAIL** | la parte vitest pasa (`page.test.tsx`), pero `git diff --name-only origin/dev...HEAD -- 'apps/dashboard/package.json' 'pnpm-lock.yaml' 'apps/dashboard/next.config.ts' ':(exclude).fabrica'` imprime `apps/dashboard/package.json` y `pnpm-lock.yaml` (RF-37: `"@sentry/nextjs": "10.78.2"`). INT-1 §6/P6 lo anticipó; la spec no se reescribió |
| RF-33 · C1–C6 | OK (archivo renumerado) | pgTAP CI · `supabase/tests/0020_radar_riesgo_abierto.test.sql` (la spec decía `0021`; S11 autoriza el correlativo) |
| RF-33 · C7–C8 | OK | vitest `apps/dashboard/lib/radar/posiciones.test.ts` |
| RF-33 · C9–C13, C21 | OK | vitest `apps/dashboard/app/radar/posiciones/page.test.tsx` |
| RF-33 · C14–C16 | OK | vitest `apps/dashboard/app/radar/posiciones/acciones.test.ts` |
| RF-33 · C17–C18 | OK | vitest `formulario-cierre.test.tsx` · `'use client'`, «Registramos el cierre de la posición.», importa `cerrarPosicion` |
| RF-33 · C19–C20 | OK | vitest `grafico-tradingview.test.tsx` |
| RF-34 · C1–C6 | OK | vitest `apps/dashboard/app/radar/journal/page.test.tsx` |
| RF-34 · C7–C8 | OK | vitest `apps/dashboard/lib/radar/journal.test.ts` |
| RF-34 · C9–C10 | OK | vitest `app/radar/journal/contador.csv/route.test.ts` |
| RF-34 · C11 | OK | vitest `lib/radar/metricas.test.ts` |
| RF-34 · C12–C16 | OK | vitest `app/radar/metricas/page.test.tsx` |
| RF-34 · C17 | **FAIL** | los dos `grep` salen vacíos (OK), pero `git diff origin/dev...HEAD --stat -- 'apps/dashboard/lib/formato.ts' 'apps/dashboard/lib/supabase/servidor.ts' 'apps/dashboard/components/ui' 'apps/dashboard/package.json' ':(exclude).fabrica'` lista `components/ui/textarea.tsx` (+17), `lib/formato.ts` (+43), `lib/supabase/servidor.ts` (+6), `package.json` (+1). Son cambios de RF-32, RF-35, RF-36 y RF-37; INT-1 P6 lo anticipó |
| RF-35 · C1–C5 | OK | pgTAP CI · `0021_radar_sistema.test.sql` |
| RF-35 · C6–C7 | OK | vitest `lib/radar/sistema.test.ts` |
| RF-35 · C8 | OK | vitest `lib/formato.test.ts` |
| RF-35 · C9–C11 | OK | vitest `components/radar/vista-sistema.test.tsx` · C11 grep Radix/asChild/hex vacío, `use client` = 0 en `vista-sistema.tsx` y `sistema/page.tsx` (cmd) |
| RF-35 · C12 | OK | vitest `boton-reintentar.test.tsx` · `'use client'`, toasts y «Reintentando…» |
| RF-35 · C13 | OK | vitest `app/radar/sistema/acciones.test.ts` |
| RF-35 · C14–C15 | OK | vitest `app/radar/sistema/page.test.tsx` |
| RF-35 · C16 | OK | cmd: grep en `0021_radar_sistema.sql` = `0` · validar 0 · diff de `000*`, `0010_*`, `0011_*` vacío |
| RF-35 · C17 | OK | `pnpm test` (dashboard 49/144) y `pnpm typecheck` 0 |
| RF-36 · C1–C9 | OK | pgTAP CI · `0022_radar_parametros.test.sql` |
| RF-36 · C10–C13 | OK | vitest `lib/radar/parametros.test.ts` |
| RF-36 · C14–C16 | OK | vitest `app/radar/parametros/page.test.tsx` |
| RF-36 · C17–C18 | OK | vitest `formulario-parametros.test.tsx` · `useActionState`, toasts, `Textarea` de `../ui/textarea`, «Publicando…» |
| RF-36 · C19–C20 | OK | vitest `app/radar/parametros/acciones.test.ts` |
| RF-36 · C21 | OK | cmd: grep `una_vez_al_mes|emergencia &&|getUTCMonth|getMonth|.update(…` en los 5 archivos vacío |
| RF-36 · C22 | OK | cmd: `0022` da `1`,`1`,`1` · diff MD de migraciones vacío |
| RF-37 · C1–C6, C9 | OK | vitest `supabase/functions/_shared/observabilidad.test.ts` · C9 corroborado: los 5 `index.ts` tienen `conObservabilidad(` e importan `../_shared/sentry.ts`; `ingest` e `ingest-pushover` además `crearRegistroJobs(` |
| RF-37 · C7 | OK | vitest `supabase/functions/_shared/jobs.test.ts` |
| RF-37 · C8 | OK | cmd: `npm:@sentry/deno@10.78.2` · `Deno.env.get` = {SENTRY_DSN, SENTRY_ENVIRONMENT} · patrón de `init` = 5 · `Deno.|npm:` = 0 en `observabilidad.ts` y `jobs.ts` |
| RF-37 · C10 | OK | cmd: los grep de RF-21 C12/C13 y RF-29 C25 siguen iguales · `pnpm deno:check` 0 y nombra los cinco `index.ts` |
| RF-37 · C11–C17 | OK | pgTAP CI · `0018_radar_observabilidad.test.sql` · C15 grep en `0018` = `0` (cmd) |
| RF-37 · C18 | OK | `node --test scripts/producto/healthchecks.check.mjs` dentro de `pnpm test:hooks` 0 · `test-hooks.mjs --lista` nombra `healthchecks.check.mjs` |
| RF-37 · C19–C20 | OK | `node --test` `scripts/producto/healthchecks.check.mjs` (test:hooks 0 fail) |
| RF-37 · C21 | OK | vitest `apps/dashboard/lib/observabilidad.test.ts` |
| RF-37 · C22 | OK | vitest `apps/dashboard/instrumentation.test.ts` |
| RF-37 · C23 | OK | cmd: `"@sentry/nextjs": "10.78.2"` = `npm:@sentry/deno@10.78.2` · lockfile 3 · sin `NEXT_PUBLIC_SENTRY|@radix-ui` · sin `instrumentation-client.ts`/`sentry.client.config.ts` · `next.config.ts` sin cambios · typecheck/test/build 0 |
| RF-37 · C24 | OK | cmd: `portabilidad:check` 0 · `vitest run --dir supabase/functions` 0 |
| RF-38 · C1–C15 | OK | `node --test scripts/producto/tv-sim.check.mjs` (test:hooks 0 fail) · C15 grep: imports solo `node:*`, sin ref/URL, `process.argv[1]` = 1 (cmd) |
| RF-38 · C16 | OK parcial / NO VERIFICABLE | `node --test tv-sim.check.mjs` 0 y `test-hooks.mjs --lista` trae «corre · scripts/producto/tv-sim.check.mjs»; el tercer comando `pnpm exec deno check scripts/tv-sim.ts` sale 1 («Could not find a matching package for 'npm:@types/node'»): la spec lo deja NO VERIFICABLE en la nube. Además el comando mutó `package.json` (ver aviso) |
| RF-39 · C1–C6 | FAIL · no construido | `01-spec-RF-39.md:1` «BLOQUEADO: candado»; `scripts/producto/supabase-deploy.check.mjs` no existe (`test -f` → 1); `.github/` sin cambios (correcto por candado) |
| RF-39 · C7 | FAIL | `test-hooks.mjs --lista` no trae `supabase-deploy.check.mjs` |
| RF-39 · C8 | FAIL | `docs/brain/supabase.md` no está en el diff (`git diff --name-only … -- docs/brain` vacío) |
| INT-1 · C1–C5 | OK | vitest `supabase/functions/_integracion/flujo-senal.test.ts` (dentro de `vitest run --dir supabase/functions`, 8 archivos/58 tests) |
| INT-1 · C6, C8, C12, C13 | OK | vitest `apps/dashboard/app/radar/integracion.test.tsx:109,129,189,205` · C8 grep de `es_dueno|es_lector|rol ===|'dueno'|'lector'` en `app/radar`, `components/radar`, `lib/radar` (sin tests) vacío |
| INT-1 · C7 | OK | cmd: `pnpm build` 0 y lista las 7 rutas `/radar*` + `/backtest*`, `/entrar`, `/auth/confirmar` · `horaDeNuevaYork` exportada 1 vez en `lib/formato.ts` · `test -f grafico-tradingview.tsx` 0 · lo importan `tabla-posiciones.tsx` y `tarjeta-senal.tsx` |
| INT-1 · C9–C11 | OK | pgTAP CI · `supabase/tests/integracion_radar.test.sql` |
| INT-1 · C14 | OK | `node --test scripts/producto/gate-paso-n8n.check.mjs` (test:hooks) · el gate real corrió `vitest run --dir scripts/n8n` tras `--dir supabase/functions` |
| INT-1 · C15 | OK | cmd: `supabase-validar.mjs` 0 · sin números duplicados · diff MD de migraciones vacío |
| INT-1 · C16 | OK | cmd: `vitest run --dir supabase/functions` 0 (incluye `_shared/observabilidad.test.ts`) · `vitest run --dir scripts/n8n` 0 · `pnpm deno:check` 0 y nombra `supabase/functions/redactar/index.ts` y los otros cuatro |

## Integración · `clase → Cn → OK/FAIL → evidencia` (medida por mí en el diff completo)
| Clase | Cn de INT-1 | Resultado | Lo que medí |
|---|---|---|---|
| navegación | C6, C7 | OK | `navegacion-radar.tsx:6-13` lista 6 `href`; existen `app/radar/{page,posiciones/page,journal/page,metricas/page,sistema/page,parametros/page}.tsx` y `layout.tsx`; enlaces `/radar/metricas` (journal), `/radar/journal` (métricas) y `/radar/journal/contador.csv`; `pnpm build` lista las 7 rutas; ninguna pantalla nueva sin entrada desde el menú |
| permisos | C8, C9 | OK | `app/radar/layout.tsx` llama `exigirSesion` (cubre `/radar`); cada `page.tsx` de posiciones/journal/metricas/sistema/parametros llama `exigirSesion`; `journal/contador.csv/route.ts:21` redirige a `RUTA_ENTRAR` sin usuario; la UI no decide por rol (grep vacío); el lector recibe el canónico en las 4 Server Actions (`integracion.test.tsx` C8); pgTAP C9 (dueño/lector/sin fila/anon) en CI; `0012:233-249` revoca escritura directa a `anon`, `authenticated` y, en `senales/posiciones/parametros/prompts`, también a `service_role` |
| estados | C1–C3, C10, C11, C14–C16 | OK | las únicas escrituras del dashboard son `rpc('decidir_senal'\|'cerrar_posicion'\|'reintentar_notificacion'\|'nueva_version_parametros')` (grep: cero `.update/.insert/.upsert/.delete`); Edge Functions sin `PATCH/.update` a `senales`/`posiciones` (redactar escribe por `guardar_explicacion`); `detectar` decide con `detectarSenal` y `guardian` con `evaluarGuardian` de `radar-core` (`procesar.ts:11`, `guardian.ts:8`); n8n sin método ≠ GET sobre senales/posiciones ni llamadas a detectar/guardian/ingest; recorrido punta a punta en `flujo-senal.test.ts` (C1–C3) y `integracion_radar.test.sql` (C10, C11, pgTAP CI) |
| documentos | C4, C5, C12, C13 | OK | `renderizar`/`plantillaSenal` probados con datos inventados; `fetch` prohibido («red prohibida»/`stubGlobal`) en `flujo-senal.test.ts`, `integracion.test.tsx` y los tests de páginas; ningún test llama a Resend, Pushover, n8n, Claude ni Supabase reales (grep de hosts reales en tests: solo aserciones negativas); pgTAP dentro de `begin … rollback` |

La línea `INTEGRACIÓN: FALLA` sale por el alcance (CE1), no por las clases ni por el gate.

## Alcance · archivo del diff → dentro / fuera
- **Dentro (169 archivos):** todo `apps/dashboard/**` de RF-32…RF-37 e INT-1 (incluidos `lib/formato.ts`, `lib/supabase/servidor.ts`, `components/ui/textarea.tsx`, `instrumentation*.ts`, `package.json` del dashboard y `pnpm-lock.yaml`, que RF-32/RF-35/RF-36/RF-37 traen en su §4), `infra/healthchecks/checks.json`, los 10 JSON de `n8n/workflows/{pruebas,prd}/`, `package.json` raíz (RF-30), `packages/backtest/**`, `packages/radar-core/**`, `pine/e5_radar.pine`, `scripts/n8n/**`, `scripts/producto/{gate-paso.mjs,gate-paso.check.mjs,gate-paso-n8n.check.mjs,healthchecks.check.mjs,tv-sim.check.mjs}`, `scripts/tv-sim.ts`, `supabase/config.toml`, `supabase/functions/**` (salvo el `deno.json` de guardian), las migraciones `0012`–`0018`, `0021`, `0022` y sus pgTAP, `supabase/tests/integracion_radar.test.sql`.
- **Dentro por el correlativo que la spec autoriza (CE1 las marca):** `supabase/migrations/0019_radar_redactar.sql` + test (RF-27 decía `0020`, S10), `supabase/migrations/0020_radar_riesgo_abierto.sql` + test (RF-33 decía `0021`, S11).
- **Fuera (ninguna spec los nombra):**
  - `apps/dashboard/app/backtest/integracion.test.tsx` — test de la Tanda 1 modificado (+14/−4): excluye `app/radar`, `components/radar` y `lib/radar` del barrido «la consola entera es de solo lectura». INT-1 §3 NO prohíbe tocar tests de otros bloques; aquí es de otra tanda. Lo hace necesario que IF-02 escriba por RPC, pero debió declararse en una spec (INT-1 §4) y no ocurrió.
  - `supabase/functions/guardian/deno.json` — RF-24 S9 decía «sin agregar `deno.json`»; existe con `imports: {}` y `lock: false` (lo usa `gate-paso.mjs` para `deno check --config`).
- **Intocables, intactos:** `docs/_md/**` (Spec), `docs/brain/**`, `.github/**`, `.claude/**`, `packages/backtest/config/**`, migraciones `0001`–`0011`, `packages/radar-core/src/estrategias/comun.ts`, `n8n/workflows/pruebas/RD-despertador.json`, `apps/dashboard/next.config.ts`: ninguno en el diff.

## Reglas duras (parte «auditor» de las skills)
| Regla | Resultado | Evidencia |
|---|---|---|
| Spec §1.5 y `docs/_md/` intactos | OK | `git diff --name-only … -- docs/_md docs/brain` vacío |
| Ninguna señal decidida fuera de `radar-core`; Claude no cambia números (RN-40) | OK | `procesar.ts:11` importa `detectarSenal`; `guardian.ts:8` `evaluarGuardian`; `validarExplicacion` + `guardar_explicacion` solo escribe `explicacion/prompt_id/llm_rechazado` (pgTAP C19 CI) |
| Nada de `@radix-ui`, `asChild`, `tailwind.config.*` | OK | grep en `apps/dashboard` vacío; `pnpm-lock.yaml` 0 `@radix-ui`; sin `tailwind.config.*` |
| `radar-core` sin dependencias ni `node:/npm:/jsr:`, sin `Date.now()`/azar | OK | `packages/radar-core/package.json` sin `dependencies`; grep en `src/` (sin tests) vacío |
| Secretos: nada en `NEXT_PUBLIC_*`, service role fuera de la pantalla, sin ref/URL fijos | OK | grep en dashboard: solo aserciones negativas en tests; Edge Functions leen por nombre (`Deno.env.get`); CE2 OK; `supabase-validar.mjs` «sin secretos» |
| RLS en todas las tablas; RPC `security definer` con `search_path = ''`; sin `UPDATE` directo a `senales/posiciones/parametros/prompts` | OK | `0012`: 12 `enable row level security`, 13 políticas (12 + `realtime.messages`), `revoke all … from anon, authenticated, service_role` y solo `insert` al service role en las solo-agregar; en `0013`–`0022` #`create function` = #`security definer` = #`set search_path = ''` (0021: 2 fn, 1 definer + 1 `security invoker` por spec) |
| n8n solo transporta; firma HMAC; sin credenciales ni host prd en JSON; `prd/` derivado | OK | inspección propia de los 10 JSON + `workflows.test.mjs` + `derivar-prd.mjs --check` 0 |
| Regla D en toda mutación; mensaje canónico literal | OK | `Loader2 data-icon="inline-start"` en tarjeta-senal (2), formulario-cierre, boton-reintentar, formulario-parametros; `MENSAJE_ERROR` en `lib/utils.ts:5`; tests C8/C17/C12/C18 de cada RF |
| `pnpm build` (toca páginas y configuración) · `deno check` (toca `radar-core`) | OK | ambos 0 (tabla de comandos) |
| Dependencias nuevas con versión exacta y solo si la spec lo dice | OK | `@sentry/nextjs 10.78.2` (RF-37 §4), `npm:@sentry/deno@10.78.2`, `npm:@anthropic-ai/sdk@1.8.0` (RF-27, 1.8.x), `@supabase/supabase-js@2.119.2` |

## Cada FAIL con su causa y archivo
1. **CE1** · `apps/dashboard/app/backtest/integracion.test.tsx` y `supabase/functions/guardian/deno.json` fuera de toda tabla §4; `0019_*`/`0020_*` renumerados (autorizado por RF-27 S10 y RF-33 S11, pero el script compara con la tabla literal).
2. **RF-32 · C21** · el diff toca `apps/dashboard/package.json` y `pnpm-lock.yaml` (RF-37). Causa: la spec de RF-32 no se reescribió tras INT-1 P6.
3. **RF-34 · C17** · el diff toca `lib/formato.ts`, `lib/supabase/servidor.ts`, `components/ui/textarea.tsx`, `apps/dashboard/package.json`. Misma causa.
4. **RF-28** · spec BLOQUEADA (decisión de producto sobre RN-43/RF-28); sin criterios ni construcción. La pantalla `/radar/metricas` queda con `metricas_mensuales` simulada (INT-1 S5).
5. **RF-39 · C1–C8** · spec BLOQUEADA por el candado de `.github/`; ni la prueba `supabase-deploy.check.mjs` ni `docs/brain/supabase.md`.

## Pendientes que detecto para el PR (no son FAIL)
- `package.json` del árbol de trabajo modificado por `deno check scripts/tv-sim.ts` y `supabase/functions/detectar/deno.lock` sin seguimiento creado por el gate (restaurar / no commitear; sumar `"lock": false` a `detectar/deno.json`).
- RF-38 C16 tercer comando y RF-27 C25: se cierran fuera de la nube.
- CE4: los 5 `n8n/workflows/prd/*.json` son nuevos; comparar con producción cuando exista n8n-prd.
- Lo que las specs dejan a Sergio en vivo: `TV_SECRET`, Vault (`supabase_url`, `service_role_key`, `n8n_notificar_url`, `n8n_webhook_secret`, `healthchecks_*`), `ANTHROPIC_API_KEY`, `SENTRY_DSN`, `activos.instrumento_vivo`, filtro de IP de `ingest` detrás del gateway.
