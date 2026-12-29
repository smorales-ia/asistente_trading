# Pruebas en rojo · tarea 152 · bloque 1/7 (esquema y RPC: RF-20, RF-26)

## Tabla Cn → test

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| RF-20 · C6 | `packages/backtest/src/parametros-v1.test.ts` | `C6 · la versión 1 es copia exacta de params.yaml` | `falta supabase/migrations/0023_radar_esquema_ajustes.sql: expected false to be true` |
| RF-20 · C8 | `packages/backtest/src/subir.test.ts` | `RF-20 · C8 · subir copia clase, tope, unidad del paso y costo` | `expected { paso: 0.01, …(11) } to match object { clase: 'indice', …(4) }` |
| RF-20 · C9 | `packages/backtest/src/subir.test.ts` | `C5 · activos espejo de instruments.yaml` (ajustado) | `claves de spx: expected [ 'cluster', 'margen_pct', …(10) ] to deeply equal [ 'clase', 'cluster', …(15) ]` |
| RF-20 · C10 | `packages/backtest/src/subir.test.ts` | `RF-20 · C10 · sin costo en el yaml manda null` | `expected { paso: 0.1, …(10) } to match object { spread_costo: null, …(2) }` |

## Comando y resumen

`pnpm exec vitest run packages/backtest/src/subir.test.ts packages/backtest/src/parametros-v1.test.ts`

2 archivos fallidos · **4 fallidos, 17 pasados** (21). Los 4 fallos son la aserción del comportamiento que falta.

`pnpm typecheck` (tras `pnpm install --frozen-lockfile`): en verde en `radar-core`, `backtest` y `dashboard`. Antes de
instalar fallaba en `apps/dashboard/instrumentation.ts` por `@sentry/nextjs` sin instalar (entorno, no el test).

## Cn sin test de vitest

Los pgTAP (`supabase/tests/*.test.sql`) los escribe el constructor (spec RF-20 S7): el probador solo escribe
`.test.ts`/`.test.tsx`. No corren en la nube de la fábrica (sin Docker): los mide el job `pgtap` del PR. Los comandos se
corren tras construir.

| Cn | Verificación | Motivo |
|---|---|---|
| RF-20 · C1 a C5 | pgTAP `supabase/tests/0023_radar_esquema_ajustes.test.sql` (casos C1..C5 de la spec) | esquema y RPC en Postgres |
| RF-20 · C7 | `grep -cE "where not exists \(select 1 from public\.parametros\)" supabase/migrations/0023_radar_esquema_ajustes.sql` → `1` | comando que fija la spec |
| RF-20 · C11 | job `pgtap` y los dos `git diff -U0 origin/dev...HEAD -- <archivo>` de la spec, por cada uno de los 7 archivos | pgTAP existentes |
| RF-20 · C12 | `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'` vacío y `node scripts/producto/supabase-validar.mjs` → 0 | comando |
| RF-20 · C13 | `grep -ciE "create (or replace )?function" supabase/migrations/0023_radar_esquema_ajustes.sql` → `0` | comando |
| RF-26 · C1 | `git diff origin/dev...HEAD --diff-filter=MDR --name-only -- supabase/migrations ':(exclude).fabrica'` vacío y `supabase-validar.mjs` → 0 | comando |
| RF-26 · C2 a C13 | pgTAP `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` | esquema y RPC en Postgres |
| RF-26 · C14 | diff vacío de `0014_…test.sql` y `packages/radar-core`; `pnpm vitest run packages/radar-core/src/motor/cierre.test.ts`; job `pgtap` | prueba de no regresión con tests que ya existen; no se corrió en esta etapa |

## Candado

- `packages/backtest/src/subir.test.ts`
- `packages/backtest/src/parametros-v1.test.ts`
