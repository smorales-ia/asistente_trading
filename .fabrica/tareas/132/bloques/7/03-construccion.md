# Construcción · tarea 132 · bloque 7/10 (RF-27 · Claude redactor y set de evaluación) · vuelta 2
Estado: LISTA

## Archivos
Vuelta 2 (sobre lo de la vuelta 1):

| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/radar-core/src/redactor/explicacion.ts | M | pendiente 1: en `SISTEMA_V1`, «que el riesgo real quede entre el 0,7 % y el 1,1 % del capital» pasa a «que el riesgo real no pase del 1,1 % del capital (puede ser menor cuando el sistema reduce el riesgo)». Pendiente 2: `validarExplicacion` saca `direccion` de las cifras citables (`const { direccion: _codigo, ...citables } = entrada`) |
| supabase/migrations/0019_radar_redactar.sql | M | pendiente 1: el mismo texto en el bloque `$sistema$` y el `hash` recalculado con `canonicalHash(PROMPT_EXPLICACION_V1)`: `710597f9c43ae76b3c74de33876fcfef9c8b25dec69edda0ab82a0d867d63c27` (antes `4b14ddf0…`). La migración no está en `origin/dev` (ahí la última es `0011`), así que se edita y no hace falta una versión 2 |

Lo de la vuelta 1, sin cambios:

| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/radar-core/src/redactor/explicacion.ts | A | `ESQUEMA_EXPLICACION_V1`, `PROMPT_EXPLICACION_V1` (system v1 redactado por mí, P1), `MAX_TOKENS_EXPLICACION` (1024), `entradaRedactor`, `peticionClaude`, `leerSalidaClaude`, `validarExplicacion` (patrón y tolerancia de S6). Sin dependencias, sin reloj ni azar |
| packages/radar-core/src/mod.ts | M | exporta las siete piezas y sus tipos |
| supabase/functions/redactar/redactar.ts | A | `OPCIONES_CLAUDE` `{ timeout: 20000, maxRetries: 1 }`, `redactarSenal` y `manejarPeticion` (401/400/500 sin texto interno; `jobs_runs` al empezar y al terminar). Reutiliza `compararSecreto` de `ingest.ts` |
| supabase/functions/redactar/base.ts | A | `crearBase`: lee `senales` (solo estado y números, ningún texto externo) y el prompt activo; escribe solo por `rpc/guardar_explicacion` y `jobs_runs` |
| supabase/functions/redactar/index.ts | A | `Deno.serve` con el SDK armado con `OPCIONES_CLAUDE`; sin `ANTHROPIC_API_KEY`, `claude = null`. Envuelto con `conObservabilidad` e `iniciarSentry('redactar')` |
| supabase/functions/redactar/deno.json | A | `npm:@anthropic-ai/sdk@1.8.0` y `"lock": false` |
| supabase/migrations/0019_radar_redactar.sql | A | `guardar_explicacion()` (security definer, `search_path = ''`, solo `service_role`), `lanzar_redactar()` + trigger `notificaciones_lanzar_redactar`, fila 1 de `prompts` con el hash de `canonicalHash` |
| supabase/tests/0019_radar_redactar.test.sql | A | pgTAP de C18–C22 (41 aserciones) |
| packages/backtest/src/redactor/evaluar.ts | A | `construirCasos` y `ejecutarEvaluarRedactor` (Batch por `fetch`, métricas, informe) |
| packages/backtest/src/cli.ts | M | orden `evaluar-redactor` |

## Criterios → test que lo cubre
- C1–C9 → `packages/radar-core/src/redactor/explicacion.test.ts` (verde). C9, además: `pnpm deno:check` sale 0 y `pnpm --filter radar-core test` da 192 tests en verde.
- C10–C17 → `supabase/functions/redactar/redactar.test.ts` (verde; C17 compara el texto y el hash nuevo de la migración con `PROMPT_EXPLICACION_V1`).
- C18–C22 → `supabase/tests/0019_radar_redactar.test.sql`. Sin Docker en la nube, `pnpm supabase test db` queda **NO VERIFICABLE**; lo corre el job `pgtap` del PR. El pgTAP no compara el texto del prompt ni el hash, así que el cambio de esta vuelta no lo afecta. `supabase-validar.mjs`: «19 migración(es) bien formadas, con RLS y sin secretos».
- C23–C24 → `packages/backtest/src/redactor/evaluar.test.ts` (verde; el caso sembrado `riesgo_fuera` con 1,5 sigue pasando).
- C25 → pendiente de Sergio, fuera de la nube: `pnpm backtest evaluar-redactor <run_id de E5>` con `ANTHROPIC_API_KEY`.
- Vuelta 2: `pnpm exec vitest run packages/radar-core/src/redactor supabase/functions/redactar packages/backtest/src/redactor` → 3 archivos, 28 tests en verde. `pnpm typecheck` 0, `pnpm lint` 0, `pnpm deno:check` 0, `base-vigente.mjs revisar --spec .fabrica/tareas/132/01-spec.md` 0.

## Pendientes del aprobador (vuelta 2 o 3)
- **[rev-codigo] explicacion.ts:54 · texto del riesgo** → atendido. `SISTEMA_V1` y el `$sistema$` de `0019_radar_redactar.sql` dicen ahora «que el riesgo real no pase del 1,1 % del capital (puede ser menor cuando el sistema reduce el riesgo)», y el hash de la migración se recalculó con `canonicalHash(PROMPT_EXPLICACION_V1)`. Verificado: `grep -c "0,7 %"` da 0 en los dos archivos; «C17 · el prompt de la migración es el de radar-core» en verde; C24 (con `riesgo_fuera` = 1,5) en verde.
- **[rev-codigo] explicacion.ts:203 · `direccion` citable** → atendido. `validarExplicacion` compara solo contra `entrada`, `stop`, `objetivo`, `pasos`, `riesgo_real_pct` y `margen_pct`. Verificado con node: `validarExplicacion({ ...SALIDA, linea_4: 'Riesgo real de 1 % del capital.' }, ENTRADA)` con riesgo 0,96 da `{"ok":false,"motivo":"cifra_fuera_del_input","cifra":1}`, y lo mismo con riesgo 0,5 y `direccion` -1. Una salida correcta sigue dando `{"ok":true}`. C4 a C9 en verde.

## Desvíos
- **S6 se aplica sin `direccion`** (pendiente 2 del aprobador): las cifras citables son los números de la señal, no el código de dirección (1 o -1). Si `direccion` contara, cualquier «1» inventado pasaría siempre, y eso va contra RN-40. El prompt ya le prohíbe a Claude citar `direccion`. Un «1» sigue pasando cuando de verdad está en el input (por ejemplo, `pasos` = 1).
- **Migración `0019`, no `0020`** (S10): el último número era `0018` y `supabase-validar.mjs` exige números correlativos. Hay que anotarlo en los pendientes del PR (el aprobador lo deja para la §4 de INT-1).
- **`index.ts` lleva Sentry** aunque la spec RF-27 deja Sentry en su NO: lo exigen RF-37 C9 y RF-37 P4 (el aprobador lo descartó con esa razón).
- **Motivos extra** que la spec no nombra: `prompt_invalido`, `senal_incompleta` y `base_fallo`. Los tres terminan en `error` y 500, sin texto interno.
- **El comando de C16 sin `--config` no sirve** (no resuelve `npm:@sentry/deno` y Deno reescribe `package.json`). El que vale es el del gate, con `--config supabase/functions/redactar/deno.json`, y sale 0.
- **pgTAP sin `eventos_webhook` ni `combinaciones`:** esas columnas de `senales` aceptan nulos, y un evento nuevo dispararía `lanzar_detectar` y movería la cola de pg_net que miden C20 y C21.
- **S9 · cabecera beta:** no hace falta en el SDK 1.8.0 (`output_config` está en los parámetros normales).
- **`timeout_milliseconds` de pg_net en `lanzar_redactar`:** 60 s (`redactar` puede esperar a Claude 2 × 20 s).
- **Efecto del chequeo que limpié:** `pnpm deno:check` volvió a generar `supabase/functions/detectar/deno.lock`. Lo borré; `git status` queda solo con los tres archivos de esta vuelta.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno. Ningún test del candado fija el texto del prompt ni deja pasar una cifra por `direccion`, así que los dos cambios no tocaron ningún test.

## Notas fuera de alcance (FA-128)
- El `deno.json` de `detectar` no trae `"lock": false`, así que cada `pnpm deno:check` vuelve a dejar un `deno.lock` sin seguimiento. Arreglarlo es una línea en un archivo de otro bloque.
- INT-1 debería comprobar que `marcar_notificacion` (RF-29) pasa la fila a `enviada` con un `UPDATE`, para que el trigger lo vea. Ya está así en 0017 (S1).
- Para INT-1: hoy ningún test de Vitest prueba que una cifra igual a `direccion` (1) se rechace. Convendría un caso propio en la integración.
