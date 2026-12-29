# Construcción · tarea 152 · bloque 1/7 (esquema y RPC: RF-20, RF-26) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/migrations/0023_radar_esquema_ajustes.sql | A | RF-20: `check` `notas_journal_un_dueno` (`num_nonnulls(posicion_id, senal_id) = 1`); 4 columnas nulables en `activos` (`clase`, `stop_tope_pct`, `paso_unidad`, `spread_costo_unidad`); `instrumento_vivo`/`broker` de xauusd, eurusd y btcusdt; versión 1 de `parametros` (JSON de params.yaml entre `$params_v1$`, vigente, sin emergencia, con motivo) solo si la tabla está vacía; `setval` para que la próxima sea la 2. Sin funciones. |
| supabase/tests/0023_radar_esquema_ajustes.test.sql | A | RF-20: pgTAP C1..C5 (plan 25) |
| packages/backtest/src/subir.ts | M | RF-20: `ESPEJO_ACTIVOS` suma `clase`, `stop_tope_pct`, `paso_unidad`; el PATCH suma `spread_costo`/`spread_costo_unidad` desde `costo_por_operacion.valor`/`.unidad` (null sin el dato). Nunca `instrumento_vivo` ni `broker`. |
| supabase/tests/0012_radar_esquema.test.sql | M | RF-20 C11: `delete from public.parametros;` antes de su inserción vigente (sin tocar afirmaciones) |
| supabase/tests/0013_radar_decidir_senal.test.sql | M | ídem |
| supabase/tests/0014_radar_cerrar_posicion.test.sql | M | ídem (ver Desvíos: choca con RF-26 C14) |
| supabase/tests/0016_radar_guardian.test.sql | M | ídem |
| supabase/tests/0017_radar_notificaciones.test.sql | M | ídem |
| supabase/tests/0020_radar_riesgo_abierto.test.sql | M | ídem |
| supabase/tests/integracion_radar.test.sql | M | ídem, antes de `nueva_version_parametros` de C10 (1) (como postgres, antes del `set local role`) |
| supabase/migrations/0024_radar_mover_stop_no_llenada.sql | A | RF-26: `posiciones_motivo_cierre_check` con `no_llenada`; RPC `mover_stop(uuid, numeric)` `security definer`, `search_path = ''`, `es_dueno()`, a favor mueve, en contra marca `desviacion`/`stop_en_contra` sin error, inválidos 22023; `cerrar_posicion()` redefinida (misma firma) con la rama `no_llenada` (sin resultado, señal `cancelada`) y el resto copiado tal cual de 0014; permisos solo `authenticated`. |
| supabase/tests/0024_radar_mover_stop_no_llenada.test.sql | A | RF-26: pgTAP C2..C13 (plan 40) |

No toqué `subir.test.ts` ni `parametros-v1.test.ts` (candado; ya los dejó el probador).

## Criterios → test que lo cubre
- RF-20 · C1..C5 → `supabase/tests/0023_radar_esquema_ajustes.test.sql` › «C1 · …» a «C5 · …». pgTAP NO VERIFICABLE en la nube (sin Docker); lo mide el job `pgtap`. Humo en Postgres 16 del sistema con stubs de Supabase y de pgTAP: 25/25.
- RF-20 · C6 → `packages/backtest/src/parametros-v1.test.ts` › «C6 · la versión 1 es copia exacta de params.yaml» (verde).
- RF-20 · C7 → `grep -cE "where not exists \(select 1 from public\.parametros\)" …0023…sql` = `1`.
- RF-20 · C8 → `subir.test.ts` › «RF-20 · C8 · …» (verde) · C9 → «C5 · activos espejo de instruments.yaml» (verde) · C10 → «RF-20 · C10 · …» (verde). `pnpm exec vitest run packages/backtest/src/subir.test.ts packages/backtest/src/parametros-v1.test.ts`: 21/21.
- RF-20 · C11 → por cada uno de los 7 archivos: `+delete from public.parametros` = 1 y líneas borradas con `parametros` = 0 (medido sobre el diff de trabajo). Humo: 0012 (424), 0013 (65), 0014 (90), 0016 (49), 0017 (74), 0020 (42), 0022 (34), integracion_radar (64) sin fallas; el 0016 de `origin/dev` sin el borrado falla con `parametros_una_vigente`.
- RF-20 · C12 y RF-26 · C1 → `git diff --name-only --diff-filter=MDR … supabase/migrations/` vacío; `node scripts/producto/supabase-validar.mjs` → `OK · supabase/: 24 migración(es) bien formadas, con RLS y sin secretos`, código 0.
- RF-20 · C13 → `grep -ciE "create (or replace )?function" …0023…sql` = `0`.
- RF-26 · C2..C13 → `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C2 · …» a «C13 · …». NO VERIFICABLE en la nube; humo 40/40.
- RF-26 · C14 → `pnpm exec vitest run packages/radar-core/src/motor/cierre.test.ts` verde; `packages/radar-core` sin cambios; pgTAP 0014 en el humo 90/90 con la `cerrar_posicion` de 0024. El diff del 0014 **no** queda vacío (Desvíos).
- Además: `pnpm typecheck` verde · `pnpm exec vitest run packages/backtest` 447 verdes, 1 omitido · `pnpm brain:check` código 0 · `base-vigente.mjs revisar` → «SIN PLANTILLAS», 0.

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- **RF-26 · C14 vs RF-20 · C11 (choque entre specs del mismo bloque):** C14 pide `git diff … supabase/tests/0014_radar_cerrar_posicion.test.sql` sin salida, y C11 manda agregarle `delete from public.parametros;`. Sin ese borrado el 0014 falla con `23505` en `parametros_una_vigente` (lo medí con el 0016 original), así que seguí C11: una línea de borrado y un comentario, ninguna afirmación cambiada; los 90 pasan en el humo. Lo que C14 protege (que el pgTAP y sus afirmaciones de igualdad no cambien) se cumple; su diff vacío, no. Ya está en tanda.md (INT-1 · P2).
- **RF-20 · C5 y la secuencia:** `nextval` no se deshace con el `rollback`, y `supabase test db` corre todos los archivos en una sola base: 0012…0022 insertan en `parametros` antes que el 0023, así que en el CI la RPC devolvería una versión mayor que 2. El pgTAP de C5 vuelve la secuencia al estado que deja 0023 en una base nueva (`setval(…, 1)`) antes de llamar a la RPC. La sentencia de la migración se midió aparte en el humo con base recién creada: `nextval` = 2.
- El humo no es pgTAP real: stubs propios de `plan/ok/is/throws_ok/lives_ok/col_type_is/col_is_null/policies_are/has_function`; los chequeos de esquema de otros archivos (`has_table`, `fk_ok`, `table_privs_are`, `columns_are`…) se dieron por buenos sin medir. 0015 y 0005 no corrieron en el humo por el stub (sin `has_extension`, permisos de `storage`); no los toqué. Lo que manda es el job `pgtap` del PR.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno de los del candado. El criterio RF-26 · C14 (diff vacío del pgTAP 0014) no puede cumplirse junto con RF-20 · C11; propongo medir C14 por «los 90 pasan y ninguna línea borrada del 0014», igual que C11.
