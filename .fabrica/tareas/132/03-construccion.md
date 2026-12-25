# Construcción · tarea 132 · bloque 7/10 (RF-27 · Claude redactor y set de evaluación) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/radar-core/src/redactor/explicacion.ts | A | `ESQUEMA_EXPLICACION_V1`, `PROMPT_EXPLICACION_V1` (system v1 redactado por mí, P1), `MAX_TOKENS_EXPLICACION` (1024), `entradaRedactor`, `peticionClaude`, `leerSalidaClaude`, `validarExplicacion` (patrón y tolerancia de S6). Sin dependencias, sin reloj ni azar |
| packages/radar-core/src/mod.ts | M | exporta las siete piezas y sus tipos |
| supabase/functions/redactar/redactar.ts | A | `OPCIONES_CLAUDE` `{ timeout: 20000, maxRetries: 1 }`, `redactarSenal` y `manejarPeticion` (401/400/500 sin texto interno; `jobs_runs` al empezar y al terminar). Reutiliza `compararSecreto` de `ingest.ts` |
| supabase/functions/redactar/base.ts | A | `crearBase`: lee `senales` (solo estado y números, ningún texto externo) y el prompt activo, escribe solo por `rpc/guardar_explicacion` y `jobs_runs` |
| supabase/functions/redactar/index.ts | A | `Deno.serve` con el SDK armado con `OPCIONES_CLAUDE`; sin `ANTHROPIC_API_KEY`, `claude = null`. Envuelto con `conObservabilidad` e `iniciarSentry('redactar')` (ver Desvíos) |
| supabase/functions/redactar/deno.json | A | `npm:@anthropic-ai/sdk@1.8.0` (única `1.8.x` en npm, medida con `pnpm view`; S11) y `"lock": false` |
| supabase/migrations/0019_radar_redactar.sql | A | `guardar_explicacion()` (security definer, `search_path = ''`, solo `service_role`, una vez por señal, valida la forma), `lanzar_redactar()` + trigger `notificaciones_lanzar_redactar` (AFTER UPDATE; la primera notificación `senal` que pasa a `enviada`; Vault; `jobs_runs`), fila 1 de `prompts` con el hash de `canonicalHash` |
| supabase/tests/0019_radar_redactar.test.sql | A | pgTAP de C18–C22 (41 aserciones) |
| packages/backtest/src/redactor/evaluar.ts | A | `construirCasos` (300+ base, 60 incoherentes, 20 de inyección) y `ejecutarEvaluarRedactor` (Batch por `fetch`, consultas cada 60 s con corte a 24 h, métricas, informe `results/evaluacion_redactor.json`) |
| packages/backtest/src/cli.ts | M | orden `evaluar-redactor` en `ORDENES` y en `ejecutar` |

## Criterios → test que lo cubre
- C1–C9 → `packages/radar-core/src/redactor/explicacion.test.ts` (9/9 en verde). C9, además: el `grep -nE` no imprime nada, `pnpm deno:check` sale 0 y `pnpm --filter radar-core test` da 31 archivos y 192 tests en verde.
- C10–C17 → `supabase/functions/redactar/redactar.test.ts` (12/12 en verde). C16, además: `grep -c OPCIONES_CLAUDE index.ts` = 1, la línea del SDK en `deno.json` = 1, `temperature` da `:0` en los cuatro archivos, `deno check --config supabase/functions/redactar/deno.json supabase/functions/redactar/index.ts` sale 0 y el `git diff origin/dev` de `supabase/functions/redactar/*` no trae `supabase.co`, los dos refs ni `sk-ant-` (0 coincidencias).
- C18–C22 → `supabase/tests/0019_radar_redactar.test.sql`. Aquí no hay Docker, así que `pnpm supabase test db` queda **NO VERIFICABLE**; lo corre el job `pgtap` del PR. Para no dejarlo sin ejecutar, apliqué la migración en un Postgres 16 desechable con stubs mínimos de Vault, pg_net, roles y pgTAP: **41/41 ok**. También probé a mano cinco rechazos de forma de `guardar_explicacion` (clave extra, línea en blanco, incoherencia que no es texto, rechazada con texto, `incoherencias` que no es lista). C22, además: el `grep -cE` de URLs y refs da 0 y `supabase-validar.mjs` dice «19 migraciones bien formadas».
- C23–C24 → `packages/backtest/src/redactor/evaluar.test.ts` (7/7 en verde con `pnpm --filter backtest exec vitest run src/redactor/evaluar.test.ts`).
- C25 → pendiente de Sergio, fuera de la nube: `pnpm backtest evaluar-redactor <run_id de E5>` con `ANTHROPIC_API_KEY`.
- También corrí `pnpm typecheck` (0), `pnpm lint` (0), `pnpm --filter backtest test` (56 archivos, 444 tests, 1 omitido), `vitest run --dir supabase/functions` (7 archivos, 52 tests; incluye RF-37 C9 con `redactar`), `portabilidad:check`, `brain:check` (0) y `base-vigente.mjs revisar` (0).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- **Migración `0019`, no `0020`** (S10): el último número era `0018` y `supabase-validar.mjs` exige números correlativos. Los nombres son `0019_radar_redactar.sql` y `0019_radar_redactar.test.sql`. Hay que anotarlo en los pendientes del PR.
- **`index.ts` lleva Sentry** aunque la spec RF-27 deja Sentry en su NO. RF-37 C9 (`_shared/observabilidad.test.ts`, bloque 4) exige que toda Edge Function con `index.ts` use `conObservabilidad(` y `../_shared/sentry.ts`, y RF-37 P4 lo pide para `redactar`. Sin eso, una prueba que ya existe se pone en rojo. No le agregué `registrar`, porque `redactar` ya escribe su propio `jobs_runs`.
- **Motivos extra** que la spec no nombra, para casos que no tienen test: `prompt_invalido` (la fila activa no trae `system`, `modelo`, `effort` o `schema_json`), `senal_incompleta` (a la señal le falta un número), `base_fallo` (falló PostgREST). Los tres terminan en `error` y 500, sin texto interno.
- **El comando de C16 sin `--config` no sirve:** `pnpm exec deno check supabase/functions/redactar/index.ts`, tal como lo escribe la spec, falla en este repo para cualquier función, porque no resuelve `npm:@sentry/deno` (lo mismo pasa con `guardian` y `detectar`). Además Deno **reescribe `package.json`** (le agrega `workspaces`). Revertí ese cambio con Edit; `git diff package.json` queda vacío. El comando que vale es el del gate, con `--config supabase/functions/redactar/deno.json`, y sale 0.
- **pgTAP sin `eventos_webhook` ni `combinaciones`:** la spec dice que cada caso inserta también esas filas, pero esas columnas de `senales` aceptan nulos. Un evento nuevo dispararía `lanzar_detectar` (migración 0015) con Vault completo y movería la cola de pg_net que miden C20 y C21. Lo dejé escrito en la cabecera del test.
- **S9 · cabecera beta:** no hace falta. En el SDK 1.8.0, `output_config` (con `effort` y `format`) está en los parámetros normales de `messages` y de la Batch API, no en `beta`. Por eso la evaluación manda solo `x-api-key`, `anthropic-version: 2023-06-01` y `content-type`.
- **`timeout_milliseconds` de pg_net en `lanzar_redactar`:** 60 s, no los 5 s de `lanzar_detectar`. `redactar` puede esperar a Claude 2 × 20 s (Spec §7.8).
- **Efectos de los chequeos que limpié:** `pnpm deno:check` generó `supabase/functions/detectar/deno.lock` y lo borré. El Postgres desechable quedó apagado en `/var/lib/postgresql/radar-prueba` (fuera del repo): el candado no dejó borrar la carpeta y no lo forcé.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
- Una nota sobre C16: la lista de comandos de la spec trae `deno check` sin `--config` (ver Desvíos). El test de Vitest está bien. El gate (`gate-paso.mjs`) ya usa `--config`.

## Notas fuera de alcance (FA-128)
- El `deno.json` de `detectar` no trae `"lock": false`, así que cada `pnpm deno:check` vuelve a dejar un `deno.lock` sin seguimiento. Arreglarlo es una línea en un archivo de otro bloque.
- INT-1 debería comprobar que `marcar_notificacion` (RF-29) pasa la fila a `enviada` con un `UPDATE`, para que el trigger lo vea. Ya está así en 0017 (S1).
