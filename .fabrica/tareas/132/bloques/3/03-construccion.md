# Construcción · tarea 132 · bloque 3/10 «guardián de reglas duras» (RF-24) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/radar-core/src/motor/guardian.ts | A | `evaluarGuardian()` (regla, acción, días, `tocado1R`, `rFlotante`) y `mercadoAbierto()`, puras. Mismo orden que `gestionarPosicion`: `DIA_MAX` → `DIA_SIN_1R` sin +1R → EMA50 (solo E1, E2 y E5) → BE (solo `be_1r`/`be_1_5r` y si el stop sigue del lado de la pérdida). Importa `DIA_MAX`, `DIA_SIN_1R`, `VarianteGestion` de `gestion.ts` y `diaUtc`/`diaSemana` de `tipos.ts`; no copia los números ni usa reloj ni azar |
| packages/radar-core/src/mod.ts | M | exporta `evaluarGuardian`, `mercadoAbierto` y sus tipos |
| supabase/functions/guardian/guardian.ts | A | `correrGuardian(db, ahora)` y `manejarPeticion(req, { clave, db, ahora })`. `dia` = fecha de Nueva York de la corrida (S3); por posición: mercado cerrado → `omitidas_mercado_cerrado`; sin vela de hoy → `sin_vela`; dato mal formado o escritura fallida → `errores` (no frena a las demás). `jobs_runs` `guardian` al empezar y al terminar (`ok` / `omitido` / `error`) sin texto interno. 401 `{"error":"no_autorizado"}` con `compararSecreto` (tiempo constante, reutilizado de `../ingest/ingest.ts`); 500 `{"error":"guardian_fallo"}` |
| supabase/functions/guardian/index.ts | A | `Deno.serve` + cliente PostgREST mínimo por `fetch` (sin `supabase-js`): `jobs_runs` insert/patch, `rpc/posiciones_guardian`, `rpc/registrar_evaluacion_guardian`. `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` del entorno |
| supabase/migrations/0016_radar_guardian.sql | A | `posiciones_guardian()` (sql, `stable`), `registrar_evaluacion_guardian(uuid, date, text, text, jsonb)` y `lanzar_guardian(timestamptz default now())`, las tres `security definer` con `search_path = ''`; `revoke` a `public`, `anon` y `authenticated` (y a `service_role` en `lanzar_guardian`); `grant execute` a `service_role` en las dos primeras; crons `lanzar_guardian_2110_utc` y `lanzar_guardian_2210_utc` |
| supabase/tests/0016_radar_guardian.test.sql | A | pgTAP de C14–C19 (49 pruebas) |

## Criterios → test que lo cubre
Comandos corridos (código 0 todos): `pnpm --filter radar-core exec vitest run` (183) · `pnpm exec vitest run --dir supabase/functions` (27; los 8 de guardian incluidos) ·
`pnpm typecheck` · `pnpm lint` · `pnpm deno:check` (radar-core, detectar, guardian, ingest) · `node scripts/producto/supabase-validar.mjs` (16 migraciones) ·
`node scripts/fabrica/alcance.mjs verificar 132` (CE1–CE3 CUMPLE, carril sin-ui) · `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/132/01-spec.md` (SIN PLANTILLAS, 0).

- **C1–C7** → `packages/radar-core/src/motor/guardian.test.ts` › «C1 …» a «C7 …» (verdes).
- **C8** → «C8 · exportado desde mod.ts» (verde) · `grep -nE "Date\.now|new Date\(|Math\.random|\b(15|25)\b" packages/radar-core/src/motor/guardian.ts` → salida vacía (código 1) · `pnpm deno:check` 0.
- **C9–C12** → `supabase/functions/guardian/guardian.test.ts` › «C9 …» (3 casos), «C10 …» (2), «C11 …», «C12 …» (verdes).
- **C13** → «C13 · error sin detalle técnico» (verde) · `pnpm exec deno check supabase/functions/guardian/index.ts` 0 (también dentro de `pnpm deno:check`).
- **C14–C19** → `supabase/tests/0016_radar_guardian.test.sql`. **pgTAP NO VERIFICABLE en la nube** (sin Docker); lo mide el job `pgtap` del PR. Humo propio: Postgres 16 local desechable con Vault, `pg_net`, `pg_cron`, las tablas de 0012 y las funciones de pgTAP simuladas (fuera del repo), la migración sin sus `create extension` y el archivo de prueba completo → **49/49 `ok`**. Base borrada y servicio detenido al terminar.
- **C19 (resto)** → `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|host\.docker\.internal" supabase/migrations/0016_radar_guardian.sql` → `0` · `node scripts/producto/supabase-validar.mjs` 0.

## Pendientes del aprobador
- Vuelta 1: no hay.

## Desvíos
- **Número de migración**: `0016`, el que da la spec (S1); el último era `0015`.
- **Motivos y campos que la spec no fija**: `jobs_runs.detalle` de `guardian` en error lleva `motivo: 'lectura_fallida'` si falla `posiciones_guardian`; `lanzar_guardian` en error por `net.http_post` lleva `no_se_pudo_encolar` (igual que 0015). El `payload` de la notificación trae además `evaluacion_id`. `datos` de la evaluación trae `dias`, `r_flotante`, `tocado_1r`, `activo_id`, `lado`, `estrategia_id`, `variante_gestion`, `timeframe`, `stop_actual` y la `vela` evaluada. El 200 trae `estado` además del resumen.
- **Respuesta con errores parciales**: si alguna posición cuenta en `errores`, el job queda en `error` y `manejarPeticion` responde 500 `guardian_fallo` (la spec dice «ante un fallo responde 500»; el resumen queda en `jobs_runs`).
- **Variante o estrategia desconocidas** (p. ej. `combinaciones.variante_gestion` nulo): la posición cuenta en `errores` y el job queda en `error`, que es lo que mira `RD-watchdog`. No se supone `sin_be`: sería decidir la variante.
- **Defensas extra**: `registrar_evaluacion_guardian` rechaza (P0001) regla o acción fuera de lista y una posición inexistente o `cerrada`; `posiciones_guardian` toma `estrategia_id` de la señal si la señal no tiene combinación; `correrGuardian` descarta velas anteriores a `abierta_en` o posteriores a `ahora` (sin mirar el futuro).
- **Timeout de `pg_net`**: 30 s (0015 usa 5 s para `detectar`); el guardián recorre todas las posiciones antes de responder. La Spec no fija uno.
- **`lanzar_guardian` revoca también a `service_role`**: solo la corre pg_cron (postgres). C14 no pide nada de `service_role` para esta función.

## Notas fuera de alcance (FA-128)
- **`activos.instrumento_vivo` sigue sin escritor** (ya anotado en el bloque 2): hasta que alguien lo llene, `posiciones_guardian()` devuelve las posiciones sin velas y el guardián las cuenta en `sin_vela`. Para INT-1.
- **`posiciones_guardian()` no filtra por `alert_name` ni por timeframe** (S2 literal: una vela por `bar_time` del `symbol`). Si un mismo símbolo manda velas de 1d y de 4h (BTC 4h, D-13), se mezclarían. Se suma a P6 para INT-1.
- **La clave de Vault `service_role_key` debe ser igual a `SUPABASE_SERVICE_ROLE_KEY` del runtime** (mismo aviso del bloque 2 para `detectar`): si no, cada corrida queda en 401 y `jobs_runs` solo tendrá `lanzar_guardian` `ok`. Y el `verify_jwt` con una clave `sb_secret_…` (spec §6 Seguridad) se resuelve con `detectar` (RF-23/RF-39), sin tocar `supabase/config.toml` aquí.
- **`pnpm deno:check`** ya incluye `supabase/functions/guardian/index.ts` y `pnpm test` ya corre `vitest --dir supabase/functions` (`gate-paso.mjs`, bloque 2): el riesgo del gate de la spec §6 y la P5 quedaron cubiertos por lo que ya existía.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
