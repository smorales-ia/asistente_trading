VEREDICTO: FALLA

INTEGRACIÓN: FALLA

# Auditoría ciega · tarea 152 · modo tanda (Tanda 3 · ajustes del radar · bloques 1–7)

Medido sobre `HEAD = 833ea94` (rama `claude/152-ajustes-radar-respuestas-specs`), diff contra `origin/dev` (`392c94c`):
`git diff origin/dev...HEAD -- . ':(exclude).fabrica'` → 110 archivos, +7014/−411. Leí solo las 16 specs (`01-spec-RF-*.md`,
`01-spec-INT-1.md`) y lo mío. Fecha: 2026-12-30.

## Por qué FALLA (dos causas, ninguna es un bug del código)

1. **CE1 FALLA** (salida literal de `node scripts/fabrica/alcance.mjs verificar 152`, abajo): 6 archivos fuera de las tablas
   «Archivos a tocar»: `supabase/migrations/0026_radar_notificaciones_ajustes.sql`, `0027_radar_metricas_mensuales.sql`,
   `0028_radar_parametros_mes_chile.sql` y sus tres `supabase/tests/00NN_*.test.sql`. Causa: las specs de RF-29, RF-28 y RF-36
   escribieron `0025`, `0029` y `0030` en §4 y su S1 manda usar «el siguiente número libre»; INT-1 S6 y C15 exigen justamente
   `0023…0028` con esos sufijos (C15 pasa). El contenido está dentro del alcance de cada spec; la herramienta mide la tabla
   literal. Regla del auditor: un CE en FALLA es FAIL. Lo decide el responsable (aceptar la renumeración o corregir §4).
2. **50 criterios pgTAP NO VERIFICABLES, sin evidencia del CI**: en esta nube no hay Docker (`docker info` falla) ni servidor
   Postgres (`psql` existe, `postgres`/`pg_ctl`/`initdb` no), y `.github/workflows/supabase-test.yml` se dispara solo con
   `pull_request` a `dev`/`main` (y `workflow_dispatch`). No hay PR para esta rama (`gh api …/pulls?head=…` vacío; en
   `actions/runs?branch=…` solo corrieron `fabrica-espera` y `fabrica-relevo`). Nunca PASA a ciegas: RF-20 C1–C5, RF-24
   C12–C14, RF-26 C2–C13, RF-28 C1 y C3–C17, RF-29 C1–C5, RF-36 C1–C5, INT-1 C6–C9 (más las partes pgTAP de RF-20 C11,
   RF-24 C15, RF-26 C14, RF-36 C6 e INT-1 C17) quedan `NO VERIFICABLE`.

**Camino para volver a auditar:** abrir el PR a `dev` (corre `gate` y `pgtap`) y resolver CE1; con el job `pgtap` verde y
sin otro cambio de código, todo lo demás de esta auditoría ya está medido en verde.

## Comandos que corrí (gate una sola vez sobre la cabeza, FA-138 aplicada)

| Comando | Resultado |
|---|---|
| `node scripts/fabrica/alcance.mjs verificar 152` | **CE1 FALLA** (6 archivos arriba) · CE2 OK · CE3 OK (aviso: `.claude/agents/revisor-ux.md` 61 líneas, no está en el diff) · CE4 OK: 3 plantillas de `n8n/workflows/prd/` parten de la vigente y no borran nada fuera de la spec; avisos (a «Pendientes» del PR): RD-informe 6 líneas, RD-notificar 1, RD-watchdog 2 de `392c94c` ya no están (las piden RF-28, RF-29 e INT-1/RF-31); la copia puede estar atrasada respecto de producción · carril: completo · EXIT=1 |
| `pnpm test` | EXIT=0 · radar-core 35 archivos/206 tests · dashboard 54/183 · backtest 57/450 (+1 skipped previo: `equivalencia/detectar.test.ts › C13 · sin fixtures de E5`, RT-12) · `supabase/functions` 12/82 · `scripts/n8n` 8/55. Conteo de archivos `*.test.*` por paquete = 35/54/57/12/8: la suite incluyó todos los nuevos |
| `pnpm typecheck` | 1.ª corrida EXIT=2 (`apps/dashboard: instrumentation.ts(5,25) TS2307 Cannot find module '@sentry/nextjs'`: dependencia declarada en `apps/dashboard/package.json:14`, sin instalar; `instrumentation.ts`, `package.json` y lockfile no están en el diff) · tras `pnpm install --frozen-lockfile` (EXIT=0, sin cambios rastreados) → **EXIT=0** (dashboard, radar-core, backtest Done) |
| `pnpm build` | 1.ª corrida EXIT=1 (`Module not found: Can't resolve '@sentry/nextjs'`) · tras el install → **EXIT=0**: rutas `/radar`, `/radar/{journal,journal/contador.csv,metricas,parametros,posiciones,sistema}`, `/backtest/**`, `/entrar`, Proxy |
| `pnpm lint` · `pnpm deno:check` · `pnpm test:hooks` · `pnpm portabilidad:check` · `pnpm spec:check` · `node scripts/n8n/derivar-prd.mjs --check` | todos EXIT=0 |
| `node scripts/producto/supabase-validar.mjs` | `OK · supabase/: 28 migración(es) bien formadas, con RLS y sin secretos` · EXIT=0 |
| `pnpm exec deno check scripts/n8n/plantillas.ts` | EXIT=0 |
| `pnpm radar paridad` | EXIT=2 · `paridad: falta --pine <csv>` |
| `node --test scripts/producto/gate-paso.check.mjs` · `node --test scripts/producto/healthchecks.check.mjs` | EXIT=0 |
| `pnpm supabase test db` (pgTAP) | **NO VERIFICABLE** (sin Docker ni Postgres; job `pgtap` no corrió: sin PR) |

## Convenciones de la tabla
- **OK (bloque)**: el criterio pide un archivo «sin cambios» que otro bloque de la tanda sí toca; medido entre el commit de
  cierre del bloque anterior y el del bloque propio (regla de RF-21 C4 e INT-1 P2). Commits de cierre: specs `e1a39c0` ·
  b1 `b15ed4b` · b2 `671bef5` · b3 `85c01c3` · b4 `b95d167` · b5 `5a8f8d9` · b6 `6792912` · b7 `733326b`.
- **OK\***: choque literal entre dos specs de la **misma** tanda o de la misma spec; fondo cumplido con la evidencia anotada.
- **NV**: NO VERIFICABLE (pgTAP). Los casos nombrados existen en el archivo indicado; no se corrieron.

## Criterios por RF

| RF · criterio | OK / FAIL | Evidencia |
|---|---|---|
| RF-20 · C1–C5 | NV | `supabase/tests/0023_radar_esquema_ajustes.test.sql` trae «C1 · notas_journal exige exactamente uno» … «C5 · la siguiente versión es la 2»; migración leída: `check num_nonnulls(posicion_id, senal_id) = 1` (`0023:15`), 4 columnas nulas (`:21-25`), 3 activos (`:33-41`), versión 1 `where not exists` (`:117`), `setval` (`:120`) |
| RF-20 · C6 | OK | `packages/backtest/src/parametros-v1.test.ts:14` › «C6 · la versión 1 es copia exacta de params.yaml» · suite backtest verde |
| RF-20 · C7 | OK | `grep -cE "where not exists \(select 1 from public\.parametros\)" …0023…` → `1` |
| RF-20 · C8 · C9 · C10 | OK | `subir.test.ts:253` «RF-20 · C8 · subir copia clase, tope, unidad del paso y costo», `:212` «C5 · activos espejo de instruments.yaml», `:288` «RF-20 · C10 · sin costo en el yaml manda null» · suite verde |
| RF-20 · C11 | OK / NV | por archivo (0012, 0013, 0014, 0016, 0017, 0020, integracion_radar): `+delete from public.parametros` = 1 y líneas `-` con `parametros` = 0 en los 7 · job `pgtap` NV |
| RF-20 · C12 | OK | `git diff --name-only --diff-filter=MD origin/dev...HEAD -- supabase/migrations/` vacío · `supabase-validar.mjs` OK, EXIT=0 |
| RF-20 · C13 | OK | `grep -ciE "create (or replace )?function" …0023…` → `0` |
| RF-21 · C1 | OK | `ingest.test.ts:184` «RF-21 · C1 · contrato del aviso de §4.6 (sym sin prefijo, alert_name = s)» · verde (corrida verbosa) |
| RF-21 · C2 | OK | 4 IPs → `4` · `IPS_TRADINGVIEW.includes` → `1` · `Deno.env.get` en `index.ts` → exactamente `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `TV_SECRET` · grep `e5_\|toLowerCase\|combinacion` vacío |
| RF-21 · C3 | OK | `gate-paso.check.mjs` EXIT=0 · `decidir('deno:check')` incluye `["deno","check","--config","supabase/functions/ingest/deno.json","supabase/functions/ingest/index.ts"]` y `decidir('test')` incluye `["pnpm","exec","vitest","run","--dir","supabase/functions"]` |
| RF-21 · C4 | OK (bloque) | literal contra `origin/dev`: aparece `supabase/config.toml` (RF-24, RF-27, RF-31, INT-1 agregan secciones; `ingest.ts`, `index.ts`, `deno.json` no aparecen) · bloque 2 (`b15ed4b..671bef5`): ninguno de los cuatro · vitest ingest + `_integracion` verde |
| RF-23 · C1 · C2 | OK | `detectar.test.ts:140` «Tanda 3 · C1 · 4h vence a las 21:40 de Chile…», `:168` «Tanda 3 · C2 · BTC corto → sin_corto…» verdes · `git diff … detectar.test.ts \| grep '^-.*toBe('` → solo `'2026-03-04T00:00:00.000Z'` |
| RF-23 · C3 | OK | grep `Date\.now\|new Date()\|Math\.random\|node:\|npm:\|jsr:\|process\.env` en `detectar.ts` vacío · `pnpm deno:check` EXIT=0 |
| RF-23 · C4–C11 | OK | `procesar.test.ts:283-370` «Tanda 3 · C4» … «Tanda 3 · C11» verdes (corrida verbosa) · `procesar.ts` diff: latido único antes del `if (aviso.s === 'ninguna')`, `claseDe`/`topeStopDe` con `activo_sin_clase`/`activo_incompleto` |
| RF-23 · C12 | OK (bloque) | grep `CLASE_POR_ACTIVO\|TOPE_STOP_PCT\|xauusd: '\|indice: 2\.5` vacío · vitest detectar + `_integracion` verde · `deno:check` verde · `flujo-senal.test.ts`: en el bloque 2 solo `+ clase: 'oro', stop_tope_pct: 2.5`; contra `origin/dev` además dos `expect` «ORO (XAU/USD)» → «ORO» (RF-29 §4, bloque 3) |
| RF-24 · C1–C6 | OK | `guardian-ajustes.test.ts:45-133` «C1 · el BE es el precio exacto…» … «C6 · sin series diarias…» verdes |
| RF-24 · C7–C10 | OK | `supabase/functions/guardian/guardian-ajustes.test.ts:76-115` «C7» … «C10 · en 4h cuenta la vela de las 00:00 UTC…» verdes |
| RF-24 · C11 | OK | `pnpm test` y `pnpm deno:check` EXIT=0 |
| RF-24 · C12–C14 | NV | `supabase/tests/0025_radar_guardian_ajustes.test.sql:42` «C12 · posiciones_guardian trae costos…»; `0025.sql`: `posiciones_guardian()` recreada con `clase`, `costo_valor`, `costo_unidad`, tasas, `valor_por_paso`, `pasos`, velas con `cierre`/`atr14`, `security definer`, `search_path = ''`, solo `service_role` (`:97-98`); `registrar_evaluacion_guardian` acepta `mover_stop_trail` (`:121`) |
| RF-24 · C15 | OK (bloque) / NV | bloque 3 (`671bef5..85c01c3`): `--stat` de `0016.sql`, `0016.test.sql` y `pine` vacío · contra `origin/dev`: `pine/e5_radar.pine` (RF-30, b5) y `0016.test.sql` +2 (RF-20 C11, b1) · job `pgtap` NV |
| RF-24 · C16 | OK | `grep -n -A1 '^\[functions\.guardian\]'` → `418:[functions.guardian]` / `verify_jwt = false` · grep de URL/ref en `0025.sql` → `0` · `supabase-validar` EXIT=0 |
| RF-24 · C17 | OK | diff de `guardian.test.ts` solo dentro del `it('C5 · BE solo según la variante…')` (líneas 78-93): `costos` con `valor: 0`, `tasaPct: 0`; sale la línea de `trailing_2atr_tras_1r` |
| RF-26 · C1 | OK | `--diff-filter=MDR` en `supabase/migrations/` vacío · `0024_radar_mover_stop_no_llenada.sql` existe · `supabase-validar` OK |
| RF-26 · C2–C13 | NV | `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` (C2…C13); `0024.sql`: `mover_stop` `security definer`, `search_path = ''`, `es_dueno()` (`:33`), `22023`/`P0002`/`P0001` (`:39-52`), en contra marca `stop_en_contra` sin error (`:62-68`), `grant … to authenticated` (`:77`); `cerrar_posicion` rama `no_llenada` → `cancelada` (`:123-143`) |
| RF-26 · C14 | OK\* | literal: `0014_radar_cerrar_posicion.test.sql` +2 líneas (`-- Sin la versión 1…` + `delete from public.parametros;`), exigidas por RF-20 C11 (mismo bloque); `select plan(90)` intacto · `packages/radar-core` sin cambios en el bloque 1 · `cierre.test.ts` en suite verde · job `pgtap` NV |
| RF-27 · C1 · C2 | OK | `explicacion-ajustes.test.ts:20,42` «RF-27 · C1 …», «RF-27 · C2 …» verdes |
| RF-27 · C3 | OK | `redactar-ajustes.test.ts:26` «RF-27 · C3 · las incoherencias se guardan…» verde |
| RF-27 · C4 | OK | `grep -c '^\[functions\.redactar\]'` → `1` · `428:[functions.redactar]` / `verify_jwt = false` · ingest/ingest-pushover → `2` |
| RF-27 · C5 | OK\* | sdk `1.x` → `1` · `conObservabilidad(manejar` → `1` · `registrar` → `0` · `notificaciones\|pushover\|resend` vacío · `cache_control`: imprime **1 línea**, `packages/radar-core/src/redactor/explicacion-ajustes.test.ts:48` (`expect(claves(peticion)).not.toContain('cache_control')`, el test que exige C2); en código, 0 |
| RF-27 · C6 | OK | `--stat` de los 11 archivos intocables vacío · radar-core, redactar y backtest en la suite verde · `deno:check` verde |
| RF-28 · C1 · C3–C17 | NV | `supabase/tests/0027_radar_metricas_mensuales.test.sql` (C1, C3…C17); `0027.sql`: `caida_maxima_pct` immutable sin execute para nadie (`:61`); `metricas_mensuales_datos` sin permisos (`:290`); vista `metricas_mensuales` `security_barrier`, filtro `current_user = 'service_role' or public.es_lector()` (`:304`), `grant select to authenticated, service_role` (`:310`); `refrescar_metricas` `security definer`, `search_path = ''`, sin execute (`:345`), cron `0 6 1 * *` (`:348`); `revoke insert on parametros from service_role` (`:351`); bucket `informes` privado con política `select` `es_lector()` (`:354-362`); prompt v1 `informe_mensual`, `claude-sonnet-5-5`, `low`, `additionalProperties:false` (`:367-385`) |
| RF-28 · C2 | OK | `caida-fixture.test.ts:16` «RF-28 · C2 · el fixture es drawdownMaxPct» verde |
| RF-28 · C14 (comando) | OK | grep `(insert into\|update\|delete from) +public\.(combinaciones\|parametros)` en `0027.sql` → `0` |
| RF-28 · C16 (comando) | OK | `node --test scripts/producto/healthchecks.check.mjs` EXIT=0 |
| RF-28 · C18–C21 | OK | `scripts/n8n/informe.test.mjs:87-140` «RF-28 · C18» … «RF-28 · C21» · suite `scripts/n8n` verde |
| RF-28 · C22 · C23 | OK | `plantillas.test.ts:345,357` «RF-28 · C22 · informe con métricas y sin narrativa», «RF-28 · C23 · estados de la caída…» verdes |
| RF-28 · C24 | OK | `derivar-prd.mjs --check` EXIT=0 · `workflows.test.mjs` en suite verde |
| RF-29 · C1–C5 | NV | `supabase/tests/0026_radar_notificaciones_ajustes.test.sql:56` «C1 · el primer aviso enviado pasa la señal a notificada» …; `0026.sql`: paso a `notificada` dentro de `marcar_notificacion` solo con `tipo = 'senal'`, uuid válido y `estado = 'nueva'` (`:40-45`); `tomar_notificacion` suma `'unidad', a.paso_unidad` (`:101`); permisos solo `service_role` (`:145-148`) · `grep -c "s.estado = 'notificada'" integracion_radar.test.sql` → `1` |
| RF-29 · C6 | OK\* | grep URL/ref en `0026.sql` → `0` · `^\s*update\s+public\.senales` → `1` · `supabase-validar` EXIT=0 · `--name-only` en `supabase/migrations/`: contra `origin/dev` 6 líneas; en el bloque 3 **2** (`0025` de RF-24, mismo bloque, y `0026`), no 1 |
| RF-29 · C7–C11 | OK | `plantillas.test.ts:198,222,236,295,314` «C7 · 🟢 con el activo corto…», «C8 …», «C9 · el aviso de BE se titula MOVER STOP», «C10 …», «C11 · la semana dice caída» · suite verde |
| RF-29 · C12 | OK | vitest `scripts/n8n` verde · `derivar-prd --check` EXIT=0 · `deno check scripts/n8n/plantillas.ts` EXIT=0 · `MOVER STOP` → 1 en pruebas y 1 en prd · grep `Date\.now\|Math\.random\|fetch\(` vacío |
| RF-29 · C13 | OK | `grep -c "ORO (XAU/USD)"` → `0` y `0` · ambos archivos en la suite verde |
| RF-30 · C1–C9 | OK | `pine.test.ts:126-300` «C1 · indicadores contra radar-core…» … «C9 · determinista y solo lectura» · suite backtest verde · grep `fetch(\|writeFile\|mkdirSync\|appendFile\|rmSync` en `pine.ts` vacío |
| RF-30 · C10 | OK | `pine-archivo.test.ts:140` «C10 · el log.info exporta high, low y close…» verde |
| RF-30 · C11 | OK | diff del Pine filtrado (sin `log.info(` ni comentarios) vacío · C1–C5 de `pine-archivo` en suite verde |
| RF-30 · C12 | OK (bloque) | `from 'radar-core'` → `pine.ts:15` con `atr, ema, maximoPrevio, minimoPrevio, rsi` · backtest test y typecheck verdes · `pnpm radar paridad` EXIT=2 «falta --pine» · `--stat` en bloque 5 (`b95d167..5a8f8d9`) vacío; contra `origin/dev`, `packages/radar-core` tocado por RF-23/24/31 (config, `package.json`, `radar.ts` intactos) |
| RF-31 · C1 | OK | `RD-watchdog.json` pruebas: `30,45 19 * * 1-5`, `*/15 20 * * 1-5`, `0 21 * * 1-5` · `19-21 \* \* 1-5` → 0 y 0 · prd `*/15 20` → 1 · `derivar-prd --check` EXIT=0 · `workflows.test.mjs:122` C21 verde |
| RF-31 · C2 · C3 | OK | `semana.test.ts:16,23` verdes · `crearEscalera(` en `semana.ts` → 0 · grep `node:\|Date\.now\|Math\.random\|process\.env` vacío · `deno:check` verde |
| RF-31 · C4–C6 | OK | `supabase/functions/semana/semana.test.ts:49,71,84` verdes · `semana.ts:95` `compararSecreto`, 401 sin tocar la base, 500 `semana_fallo` |
| RF-31 · C7 | OK | `observabilidad.test.ts` en suite verde · `crearRegistroJobs(` → 1 · `423:[functions.semana]` / `verify_jwt = false` · grep tablas/`SUPABASE_SECRET_KEY`/URL en `semana/*.ts` vacío · `deno:check` verde |
| RF-31 · C8 | OK | `scripts/n8n/semana.test.mjs:59` «RF-31 · C8 · el ejemplo del formato…» verde · grep → `2` · `ls n8n/datos/` → `README.md` |
| RF-31 · C9 | OK\* | `workflows.test.mjs:174` «RF-31 · C9 · infra/n8n/README.md nombra las variables…» verde · `infra/` en el diff: `infra/n8n/README.md` **y** `infra/healthchecks/checks.json` (RF-37, mismo bloque 3) |
| RF-31 · C10 | OK (bloque) | vitest `scripts/n8n`, `detectar.test.ts`, `gate-paso-n8n.check.mjs` (en `test:hooks`), `portabilidad:check` verdes · `--stat` en bloque 3 vacío; contra `origin/dev`: `scripts/n8n/informe.mjs` y `RD-informe.json` (RF-28, bloque 4) |
| RF-32 · C1–C8 | OK | `tarjeta-senal.test.tsx:192-287` «RF-32 · C1» … «RF-32 · C8» verdes (verbosa) · `formato.test.ts:8` «RF-32 · C3 · precio es numero…» · `grafico-tradingview.test.tsx:53` «RF-32 · C7» · `minimumFractionDigits: decimales` vacío · `scripts/n8n/plantillas` en `formato.ts` → 1 · `OANDA` en `grafico-tradingview.tsx` → 0 · `tarjeta-senal.tsx:146-149` sección «Incoherencias» `text-semaforo-ambar` + `TriangleAlert aria-hidden` |
| RF-32 · C9–C13 | OK | `senales.test.ts:47` C9 · `posiciones.test.ts:84` y `tabla-posiciones.test.tsx:29` C10 · `route.test.ts:37` C11 · `navegacion-radar.test.tsx:12` C12 · `navegacion-backtest.test.tsx:12` C13 · suite dashboard verde · `route.ts` redirige a `/radar` e ignora `next` |
| RF-32 · C14 | OK | dashboard vitest 54/183 verde · `pnpm typecheck` EXIT=0 |
| RF-33 · C1–C13 | OK | `posiciones.test.ts` C1, C2 · `page.test.tsx` C3, C4, C5 · `formulario-mover-stop.test.tsx` C6, C7 · `acciones.test.ts` C8, C9, C10, C13 · `formulario-cierre.test.tsx` C11, C12 (todos «Tanda 3 · RF-33 · Cn») verdes · `BE según la variante aprobada` en la app → vacío · `formulario-mover-stop.tsx`: `'use client'`, `useActionState`, `toast.success('Movimos el stop.')`, Regla D (`disabled`, `Loader2 data-icon="inline-start" animate-spin`, «Guardando…», `Alert destructive`), sin `.rpc(` ni comparación de stops · `acciones.ts:82` `rpc('mover_stop')`, rechazo por `stop_actual ≠ nuevo_stop`, canónico en todo error |
| RF-33 · C14 | OK | dashboard vitest y typecheck verdes |
| RF-34 · C1–C6 | OK | `journal.test.ts:18` C1 · `contador.csv/route.test.ts:70` C2 · `metricas.test.ts:16,36` C3, C4 · `metricas/page.test.tsx:152,186` C5, C6 verdes · `page.tsx:152-154` propuesta ámbar con `TriangleAlert` |
| RF-34 · C7 | OK | vitest y typecheck verdes · `RN-43` → vacío · `DD máx` → `0` |
| RF-36 · C1–C5 | NV | `supabase/tests/0028_radar_parametros_mes_chile.test.sql:26` «C1 · RPC con mes de Chile…» …; `0028.sql`: `America/Santiago` (`:21,41`), motivo `btrim … = ''` → `22023` (`:31-33`), `es_dueno()` (`:25`), `security definer`, `search_path = ''`, solo `authenticated` (`:65-66`) |
| RF-36 · C6 | OK / NV | `America/Santiago` en `0022.test.sql` → `2` · `at time zone 'UTC'` → `0` · `select plan(34);` → `1` · job `pgtap` NV |
| RF-36 · C7 | OK | `--diff-filter=MD` vacío · `supabase-validar` EXIT=0 · `0028.sql`: `create function` 1 · `security definer` 1 · `set search_path = ''` 1 |
| RF-36 · C8–C13 | OK | `acciones.test.ts:74,81,54` «RF-36 · C8», «RF-36 · C10», «C20 · camino de error…» · `formulario-parametros.test.tsx:33,70,79` «C17», «RF-36 · C12», «RF-36 · C13» verdes · `acciones.ts:32` `una_vez_al_mes` → `TEXTO_YA_PUBLICASTE`, resto canónico |
| RF-36 · C14 | OK | grep de meses/escrituras en la UI vacío · `una_vez_al_mes` solo en `acciones.ts` y `*.test.ts(x)` |
| RF-36 · C15 | OK | los dos textos solo en `lib/radar/parametros.ts` (+ tests) · «El borrador no es un JSON válido.» → vacío |
| RF-36 · C16 | OK | dashboard vitest verde · `grep -c "^-.*Publicando…"` → `0` |
| RF-37 · C1 · C2 | OK | `healthchecks.check.mjs:112,125` «RF-37 · C1 …», «RF-37 · C2 …» · EXIT=0 · `checks.json`: `gracia_min: 30` en vencer-senales, `aviso: "correo"` ×6, `*/15 20 * * 1-5` |
| RF-37 · C3 | OK | `node --test …healthchecks.check.mjs` EXIT=0 · `pnpm test:hooks` EXIT=0 · `--lista` → 1 · `'P2'` 1 · `'P1'` 1 |
| RF-37 · C4 | OK | `conObservabilidad(` → 1 · `crearRegistroJobs\|registrar:` → 0 · `observabilidad.test.ts` verde · `--stat` de `_shared/*` + `0018` + `RD-despertador` vacío · `reintentar_notificaciones` solo en `0017` |

## Integración (INT-1) · las cuatro clases

Las cuatro clases tienen criterios marcados en la spec: navegación (C10, C11), permisos (C9, C12), estados (C1, C2, C6, C7, C8),
documentos (C3, C4, C5). Mi medición en el diff completo:

| Clase | Criterio | OK / FAIL | Evidencia |
|---|---|---|---|
| navegación | INT-1 · C10 | OK | `integracion-ajustes.test.tsx:116` verde · `navegacion-radar.tsx`: 6 enlaces del `<nav>` → `app/radar/{page,posiciones,journal,metricas,sistema,parametros}/page.tsx` existen; `Consola de Backtest` → `/backtest` fuera del `<nav>` · `navegacion-backtest.tsx`: 4 enlaces → páginas existentes; `Dashboard del Radar` → `/radar` · `auth/confirmar/route.ts:22` → `/radar` · ninguna pantalla nueva sin entrada (no hay páginas nuevas) · `pnpm build` lista todas las rutas |
| navegación | INT-1 · C11 | OK | `integracion-ajustes.test.tsx:134` verde |
| permisos | INT-1 · C9 | NV | `integracion_radar_ajustes.test.sql:367-449`; por código: `mover_stop`/`cerrar_posicion`/`nueva_version_parametros` → `es_dueno()` y solo `authenticated`; `refrescar_metricas` sin execute; vista `metricas_mensuales` con `es_lector()`; `anon` sin grant |
| permisos | INT-1 · C12 | OK | `integracion-ajustes.test.tsx:167` verde · grep `es_dueno\|es_lector\|rol ===\|'dueno'\|'lector'\|stop_actual [<>]` en la app vacío · `contador.csv/route.ts:21` exige usuario → `RUTA_ENTRAR` · `verify_jwt = false` solo en funciones que validan la clave: `detectar/index.ts:91`, `guardian.ts:236`, `redactar.ts:142`, `semana.ts:95` (`compararSecreto`) |
| estados | INT-1 · C1 · C2 | OK | `flujo-ajustes.test.ts:161,179` verdes · transiciones solo en RPC: `nueva→notificada` en `marcar_notificacion` (`0026:40-45`), `ejecutada→cancelada` en `cerrar_posicion` (`0024:141`), stop en `mover_stop` (`0024:57-69`); la app solo `rpc(` (`acciones.ts`), ningún `.update(`/`.insert(` en `apps/dashboard` |
| estados | INT-1 · C6 · C7 · C8 | NV | `integracion_radar_ajustes.test.sql:66-343` (recorrido de punta a punta en la base, existe; no corrió) |
| documentos | INT-1 · C3 · C4 · C5 | OK | `flujo-ajustes.test.ts:212,234,273` verdes · `globalThis.fetch` lanza «red prohibida en tests» (`:155`; dashboard `:100`) · `stop_nuevo` en `plantillas.ts` → 0, `stop_propuesto` → 3 · ningún envío real (mocks de Resend/Pushover/Claude) |
| choques | INT-1 · C14 | OK | `^\[functions\.` → `6` · `verify_jwt = false` → 1 en detectar, guardian, ingest, ingest-pushover, redactar, semana · `index.ts` → `6` |
| choques | INT-1 · C15 | OK | `supabase-validar` OK · duplicados vacío · `002[3-9]…` → `6` · los seis sufijos → `6` · `--diff-filter=MDR` vacío · pgTAP homónimos → `6` |
| choques | INT-1 · C16 | OK | `horaDeNuevaYork` → 1 · `OANDA` en gráfico → 0 · `grafico-tradingview` en `tabla-posiciones.tsx` y `tarjeta-senal.tsx` · `reconstruirEscalera` en `detectar.ts:200` (1) · `ATR_TRAILING` en `gestion.ts:13` (1) |
| gate | INT-1 · C17 | OK / NV | `pnpm test`, `typecheck`, `deno:check`, `test:hooks`, `derivar-prd --check`, `build` EXIT=0 (los dos últimos de compilación, tras `pnpm install --frozen-lockfile`) · `ORO (XAU/USD)` en tests → vacío · job `pgtap` NV |

`INTEGRACIÓN: FALLA` por el alcance (CE1) y porque la clase **estados** (C6–C8) y **permisos** (C9) en la base no están
medidas (pgTAP sin correr); las cuatro clases pasan en todo lo que sí pude medir.

## Alcance

- `alcance.mjs verificar 152` → **CE1 FALLA** con los 6 archivos de arriba. Los otros 104 archivos del diff están en alguna
  tabla §4 de las 16 specs (`apps/dashboard/app/radar/page.test.tsx` y `senales-en-vivo.test.tsx` en RF-32; `scripts/n8n/semana.test.mjs`
  en RF-31; `supabase/functions/semana/**` en RF-31; `n8n/datos/README.md`, `infra/n8n/README.md` en RF-31; `pine/e5_radar.pine` en RF-30).
- Fuera de alcance por regla dura: ninguno. `docs/`, `.claude/`, `.github/`, `packages/backtest/config/`, `package.json`,
  `pnpm-lock.yaml`, `supabase/seed.sql`, `factory.config.json` → `git diff --name-only` vacío.

## Reglas duras (sección «auditor» de las skills)

| Regla | Resultado | Evidencia |
|---|---|---|
| §1.5 intacto: nunca opera solo, stop solo a favor, parámetros versionados, la base decide, n8n transporta | OK | `mover_stop` en contra no mueve (`0024:62-68`); el guardián solo propone (`0025:11`); `parametros` solo-agregar por RPC; la UI solo `rpc(`; `RD-informe` sin `IF` de negocio (lee la vista y arma el correo) |
| `docs/_md/` sin cambios | OK | `git diff --name-only … -- docs` vacío · `spec:check` EXIT=0 |
| Ninguna señal decidida fuera de `radar-core`; RN-40 | OK | `procesar.ts` sigue llamando `detectarSenal`; `redactar` intacto (RF-27 C6); el prompt del informe solo cita cifras del JSON |
| `@radix-ui`, `asChild`, `tailwind.config`, hex suelto | OK | grep en los archivos tocados de `apps/dashboard` vacío · `radix` en `package.json`/lockfile → 0 |
| `radar-core` sin dependencias, sin `node:`/`Date.now`/azar; `deno check` | OK | RF-23 C3, RF-31 C3 · `pnpm deno:check` EXIT=0 (incluye `mod.ts` y los 6 `index.ts`) |
| `pnpm build` si toca páginas/configuración | OK | EXIT=0 tras instalar dependencias |
| RLS/RPC: `security definer` + `search_path = ''` + `es_dueno()`; sin `UPDATE` directo; permisos mínimos | OK | 0024, 0025, 0026, 0027, 0028 leídas (citas arriba); el único `update public.senales` nuevo vive dentro de `marcar_notificacion` |
| Secretos: ninguno en código, tests, JSON, README | OK | CE2 OK · migraciones sin URL/ref (RF-24 C16, RF-29 C6) · `semana/index.ts` lee `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` del entorno · `infra/n8n/README.md` nombra variables sin valor (RF-31 C9 verde) |
| n8n: `prd/` derivado, sin hosts de prd en `pruebas/`; webhooks firmados | OK | `derivar-prd --check` EXIT=0 · líneas agregadas en `pruebas/`: solo `https://api.anthropic.com/`, `https://api.pushover.net/1/messages.json` y el nombre `$env.N8N_HMAC_SECRET`; ningún `radar-n8n-prd`/`railway.app` |
| Mensaje canónico, Regla D, semáforo con texto/icono | OK | `MENSAJE_ERROR` en `lib/utils.ts:5` usado por `acciones.ts`; Regla D en `formulario-mover-stop.tsx`; ámbar con `TriangleAlert` + texto en tarjeta y Métricas |

## Observaciones (no cambian el veredicto; para el responsable)

- **Choque skill ↔ Spec (lo reporto, manda la Spec):** `plataforma-automatizacion` §revisor-seguridad marca «un nodo que llame a
  Claude» como hallazgo; la Spec §4.6 RF-28 y §7.8 diseñan `RD-informe` llamando a Claude por Batch, y el flujo ya estaba en `dev`.
  La skill quedó vieja en ese punto.
- Texto del 🟠 y de Posiciones para la propuesta de trailing (`accion = 'mover_stop_trail'`): sigue sin decisión de producto
  (INT-1 P1, RF-24 P1, RF-29 P2, RF-33 P2). Hoy la plantilla le pondría «🟠 CERRAR» y «Acción: mover_stop_trail en tu ventana».
- `procesar.ts:254` y `semana.ts` dejan fuera de los llenados una orden `no_llenada`: coherente con Spec §6.3, no listado en el SÍ de RF-23.
- Avisos CE4 (copias de producción posiblemente atrasadas) y los pendientes 1–4 de INT-1 §6 van a «Pendientes» del PR.
- El entorno de la nube traía `apps/dashboard` sin dependencias instaladas: `typecheck` y `build` salen rojos hasta
  `pnpm install --frozen-lockfile` (FA-138). No es un defecto del diff.
