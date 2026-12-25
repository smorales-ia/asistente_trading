# Construcción · tarea 132 · bloque 2/10 «ingesta y detección» (RF-21, RF-22, RF-23, RF-38) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/functions/ingest/ingest.ts | A | RF-21: `crearIngest`, `compararSecreto` (SHA-256 de ambos y ciclo que acumula diferencias, sin salir antes), `IPS_TRADINGVIEW`, `ipDeOrigen`, `nombreAlerta` (S1). Orden 405 → 403 → 500 → 401 → 400 → 200/500 (S3). Payload sin `k` (S5). Solo APIs web |
| supabase/functions/ingest/index.ts | A | RF-21: `Deno.serve`; lee `TV_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`; cliente con service role; `upsert(..., { onConflict: 'alert_name,symbol,bar_time', ignoreDuplicates: true })` en `eventos_webhook` |
| supabase/functions/ingest/deno.json | A | RF-21: `@supabase/supabase-js` → `npm:@supabase/supabase-js@2.119.2`; `"lock": false` (ver Desvíos) |
| supabase/config.toml | M | RF-21: `[functions.ingest]` con `verify_jwt = false` |
| scripts/producto/gate-paso.mjs | M | RF-21 C15–C16: `decidir()` devuelve `{ comandos }` o `{ aviso }`; `correr(comandos)` exportada (en orden, para en el primero que falla); `deno:check` suma cada `supabase/functions/<f>/index.ts` (con `--config` si hay `deno.json`); `test` suma `pnpm exec vitest run --dir supabase/functions` si hay `*.test.ts` ahí. `backtest` también pasa a `{ comandos }` |
| supabase/migrations/0015_radar_lanzar_detectar.sql | A | RF-22: `pg_net`; `public.lanzar_detectar()` (`security definer`, `search_path = ''`) lee `supabase_url` y `service_role_key` de Vault, encola `POST <url>/functions/v1/detectar` con `{evento_id}` y deja `jobs_runs` (`ok` con `{evento_id, request_id}`, `error` con `vault_incompleto` o `no_se_pudo_encolar`); trigger `after insert for each row`; `revoke` a `public`, `anon`, `authenticated`. `timeout_milliseconds := 5000` |
| supabase/tests/0015_radar_lanzar_detectar.test.sql | A | RF-22: pgTAP de C1–C7 (25 asserts). Vault con valores inventados dentro de la transacción; C5 antes de cargar la clave para no tener que borrar secretos |
| packages/radar-core/src/estrategias/e5.ts | M | RF-23: `nivelesE5({ direccion, hi, lo, atr, params, instrumento })` sacada de `senalEn`, que ahora la usa (mismo cálculo, mismas operaciones de coma flotante) |
| packages/radar-core/src/radar/detectar.ts | A | RF-23: `detectarSenal` y `venceEn`. Niveles con `nivelesE5`, escalera con `crearEscalera(capitalBase, 'detener')` (cierres y llenados en orden de tiempo, cierre antes que llenado a la misma hora), tamaño con `calcularTamano`, portafolio con `evaluarPortafolio`; 7 validaciones en el orden de `decidir` de `simular` |
| packages/radar-core/src/mod.ts | M | RF-23: exporta `nivelesE5`, `detectarSenal`, `venceEn` y sus tipos |
| supabase/functions/detectar/procesar.ts | A | RF-23: `procesarEvento(eventoId, db)`: `jobs_runs` al empezar y al terminar; idempotencia por `senales.evento_id`; latido en `alertas_tv`; combinación `activa`; escalera y portafolio desde `posiciones` y señales pendientes; `senales` (`nueva`/`rechazada`), dos `notificaciones` solo para `nueva`, `procesado_en`. Ningún UPDATE a `senales` ni `posiciones` |
| supabase/functions/detectar/index.ts | A | RF-23: `Deno.serve`; cliente PostgREST mínimo con `fetch` (sin dependencias); `alertas_tv` sin UNIQUE → PATCH y, si no tocó filas, POST |
| supabase/functions/detectar/deno.json | A | RF-23: `"@radar/core": "../../../packages/radar-core/src/mod.ts"` (RT-02) |
| scripts/tv-sim.ts | A | RF-38: `simular({ argv, env, fetch, leer, escribir })`; destinos `local`/`dev`, freno de prd, opciones, corte a 3 s, líneas sin secretos; arranca solo si `process.argv[1]` termina en `tv-sim.ts`. Solo `node:fs/promises` y `node:process` |

## Criterios → test que lo cubre
Comandos corridos en la sesión (todos con código 0 salvo lo marcado):
`pnpm exec vitest run supabase/functions` (2 archivos, 19 tests) · `pnpm --filter radar-core exec vitest run` (29 archivos, 175) ·
`pnpm --filter backtest exec vitest run src/equivalencia/detectar.test.ts` (1 pasa, 1 omitido) · `node --test scripts/producto/gate-paso.check.mjs scripts/producto/tv-sim.check.mjs` (2 + 15) ·
`pnpm typecheck` · `pnpm test` (radar-core 175, dashboard 63, backtest 421 + 1 omitido, functions 19) · `pnpm deno:check` · `pnpm lint` · `pnpm test:hooks` (1045 pasan, 0 fallan) ·
`pnpm brain:check` · `pnpm portabilidad:check` · `node scripts/producto/supabase-validar.mjs` (15 migraciones) · `node scripts/fabrica/alcance.mjs verificar 132` (CE1–CE3 CUMPLE) ·
`node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/132/01-spec.md` (SIN PLANTILLAS, 0).

- **RF-21 · C1–C11** → `supabase/functions/ingest/ingest.test.ts` › un caso por Cn (verde).
- **RF-21 · C4 (grep)** → `grep -c "crypto.subtle.digest" supabase/functions/ingest/ingest.ts` = 1.
- **RF-21 · C12** → los tres greps: el primero sin salida; `.from('eventos_webhook')` única; `grep -c "Deno\." ingest.ts` = 0.
- **RF-21 · C13** → tres `Deno.env.get` (`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `TV_SECRET`); `ignoreDuplicates: true` = 1; `onConflict` = 1; grep de refs sin salida.
- **RF-21 · C14** → `[functions.ingest]` seguido de `verify_jwt = false`; la línea del `npm:` en `deno.json`; `supabase-validar.mjs` 0.
- **RF-21 · C15, C16** → `scripts/producto/gate-paso.check.mjs` (verde).
- **RF-21 · C17** → `pnpm deno:check` (0, nombra `supabase/functions/ingest/index.ts`) y `pnpm exec vitest run --dir supabase/functions` (0).
- **RF-22 · C1–C7** → `supabase/tests/0015_radar_lanzar_detectar.test.sql`. **NO VERIFICABLE en la sesión** (sin Docker ni pgTAP/pg_net/Vault en el Postgres local); lo corre `supabase-test.yml` en el PR. Hice un humo de la migración en un Postgres 16 desechable con `vault` y `net` simulados: C1 (security definer, `search_path=""`, `trigger`, AFTER/INSERT/ROW), C2 (POST, URL, Authorization, Content-Type, cuerpo `{evento_id}`), C3 (claves `{evento_id, request_id}`), C4 (el duplicado no encola ni deja job; 1 fila), C5 (`vault_incompleto`, cola en 0) y C6 (`anon`/`authenticated` sin `execute`) dieron lo esperado.
- **RF-22 · C8** → `grep -cE "https?://|…|host\.docker\.internal" 0015_…sql` = 0; `supabase-validar.mjs` 0.
- **RF-23 · C1–C11** → `packages/radar-core/src/radar/detectar.test.ts` (verde); grep de C11 sin salida.
- **RF-23 · C12** → `packages/radar-core/src/estrategias/e5.test.ts` › C12 (verde); `pnpm --filter radar-core test` 0, los 8 de E5 sin cambios.
- **RF-23 · C13** → `packages/backtest/src/equivalencia/detectar.test.ts`: el caso a mano pasa; el de los 20 fixtures queda `skipped` (no hay `fixtures/e5/`, RT-12).
- **RF-23 · C14–C21** → `supabase/functions/detectar/procesar.test.ts` (verde); `pnpm exec deno check supabase/functions/detectar/index.ts` 0; sin `supabase.co` ni ref en `supabase/functions/detectar/*.ts`.
- **RF-38 · C1–C15** → `scripts/producto/tv-sim.check.mjs` (verde); los tres greps de C15 dan lo pedido.
- **RF-38 · C16** → `node --test …tv-sim.check.mjs` 0; `test-hooks.mjs --lista` trae `  corre · scripts/producto/tv-sim.check.mjs`; `pnpm exec deno check scripts/tv-sim.ts` **NO VERIFICABLE**: falla con «Could not find a matching package for 'npm:@types/node' in the node_modules directory» (pnpm no deja `@types/node` en la raíz). Ver «Desvíos».

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- **`supabase/functions/ingest/deno.json` con `"lock": false`**: `deno check` creaba `supabase/functions/ingest/deno.lock`, archivo fuera de §4 (CE1). La versión sigue fijada en el `npm:…@2.119.2`. Borré el `deno.lock` que se generó.
- **`pnpm exec deno check scripts/tv-sim.ts` reescribe `package.json`**: Deno ve `pnpm-workspace.yaml` y agrega `"workspaces": ["packages/*", "apps/*"]` a `package.json` («Migrated its workspace configuration…»). Me pasó al correr el C16; lo deshice con Edit y `package.json` quedó igual que en `dev` (sin diff). Quien corra ese comando (auditor, CI) debe saberlo. El `deno check` con `--config` de las funciones y el de `radar-core` no lo hacen.
- **`detectar` acepta `t` como texto ISO o como milisegundos**: `procesar.ts` (`horaIso`) pasa a ISO el `t` en ms que guarda `ingest` (RF-21 C5). Así queda resuelta una parte de la P3 de RF-38 sin cambiar `detectarSenal`, que recibe siempre ISO.
- **Clase, tope de stop y unidad del costo** (S8 · P8): `activos` no los trae y `parametros` tampoco. Puse en `procesar.ts` una tabla chica: la clase de los 9 activos de §6.2 (RN-12 · RN-14), el tope por clase de RN-07 (índice y oro 2,5; forex 1,2; cripto sin tope; plata 2,5, como en instruments.yaml) y la unidad del costo de RN-15. INT-1 debe comprobar que coincida con `instruments.yaml`.
- **Clústeres y USD de cada activo**: `procesar.ts` repite la regla de `armarInstrumento` (`packages/backtest/src/matriz/entrada.ts`) con `parametros.portafolio`. No importé esa función porque está en un paquete de Node con `node:fs` y no corre en Deno. Moverla a `radar-core` se sale del alcance: queda como nota.
- **Motivos de `jobs_runs` que la spec no fija**: `evento_inexistente`, `activo_desconocido`, `activo_sin_clase`, `sin_parametros`, `parametros_incompletos`, `error_interno` (todos `error` → 500) y `estrategia_sin_detector` (`omitido`). En 0015, un fallo de `net.http_post` deja `no_se_pudo_encolar` (S5: no revierte el evento).
- **Señal rechazada antes del tamaño**: `pasos`, `riesgo_real_pct` y `margen_pct` quedan `null` (la regla `tamano` queda `no_evaluada`).

## Notas para el aprobador y para INT-1 (fuera de alcance, FA-128)
- **`detectar` no revisa quién la llama**: la plataforma le pide un JWT (no hay `verify_jwt = false` para ella), pero la clave publishable también pasa ese filtro. Alguien que la tenga puede mandar un `evento_id`: el evento se procesa una sola vez (idempotente) y deja una fila en `jobs_runs`. Si la clave de `iapro-dev` es del formato nuevo `sb_secret_…`, el `verify_jwt` de la plataforma la rechaza (spec RF-22 §6). Hay que revisarlo en INT-1 o en RF-37.
- **Import fuera de `supabase/functions/`**: `procesar.ts` importa `../../../packages/radar-core/src/mod.ts` (02-pruebas: vitest no resuelve `@radar/core`). Falta probar que `supabase functions deploy` empaquete archivos fuera de `supabase/functions` (RF-39 / INT-1).
- **P3 sigue abierta**: `ingest` guarda `alert_name = s` (RF-21 S1) y `symbol` = `sym` tal cual (`OANDA:XAUUSD`). En cambio, `detectar` espera `alert_name` `e5_<activo>_<tf>` y busca `sym` en `activos.instrumento_vivo` (RF-23 S2). Con avisos reales, `detectar` deja hoy `jobs_runs` en `error` (`payload_invalido` o `activo_desconocido`): no inventa una señal. Lo debe fijar RF-30 o INT-1.
- Quedó un clúster de Postgres detenido en `/var/lib/postgresql/humo0015` (fuera del repo). El candado no me dejó borrarlo por carpeta.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
