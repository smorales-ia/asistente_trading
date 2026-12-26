# Construcción · tarea 132 · bloque 10/10 (INT-1) · vuelta 2
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/tests/0012_radar_esquema.test.sql | M | Pendiente del aprobador. Los conteos de `prompts` de RF-20 C10 (dueño y lector) y de C12 ahora cuentan solo la fila que inserta el propio test (`id = '00000000-0000-4000-8000-000000001212'`). La migración `0019_radar_redactar.sql` (bloque 7) siembra el prompt `explicacion` v1, así que contar todas las filas daba 2. Agregué también una línea de comentario que explica el filtro. |

La vuelta 1 dejó sin cambios `supabase/functions/detectar/procesar.ts`, `scripts/producto/gate-paso.mjs` y `supabase/tests/integracion_radar.test.sql`. En esta vuelta no se tocó ningún otro archivo.

## Criterios → test que lo cubre
Siguen igual que en la vuelta 1. Los volví a medir en esta vuelta:
- C1 a C5 y C10 (contrato de `atr14`) → `supabase/functions/_integracion/flujo-senal.test.ts`. Con `pnpm exec vitest run --dir supabase/functions` da 58/58.
- C6, C8, C12 y C13 → `apps/dashboard/app/radar/integracion.test.tsx`: 4/4.
- C14 → `scripts/producto/gate-paso-n8n.check.mjs`, más `gate-paso.check.mjs` de RF-21. `node --test` da 3 pasados y 0 fallidos.
- C9, C10 y C11 → `supabase/tests/integracion_radar.test.sql`. Pasa en el humo de abajo.
- `pnpm typecheck` → 0.
- `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/132/01-spec.md` → 0. Solo da avisos de que las 5 plantillas de `n8n/workflows/prd/` son nuevas.
- C7, C15 y C16: no cambian en esta vuelta, porque el diff solo toca un pgTAP.

## Pendientes del aprobador (vuelta 2)
- **[rev-codigo] `0012_radar_esquema.test.sql`:244, :262 y :343** → atendido como lo pidió el aprobador.
  - En :244 (ahora :245) y :262 (ahora :263) cambié solo la fila `prompts`, que pasa a `(select count(*)::int from public.prompts where id = '00000000-0000-4000-8000-000000001212')`.
  - En :343 (ahora :344) quedó `(select count(*) = 1 and bool_and(activo) from public.prompts where id = '00000000-0000-4000-8000-000000001212')`.
  - La línea :280 (usuario sin fila, 0) quedó igual. No toqué ninguna otra aserción ni `0019`.
  - **Verificación:** humo local fuera del repo. Es Postgres 16 desechable, con pgTAP y pg_cron reales, pg_net simulado y lo mínimo de Supabase. Apliqué las 22 migraciones más `seed.sql` y corrí `pg_prove` con los 24 `*.test.sql` en la misma base, como `pnpm supabase test db`.
  - **Resultado:** `All tests successful. Files=24, Tests=1241`, `Result: PASS`. Hay 0 fallos: `0012_radar_esquema.test.sql ok`, e `integracion_radar.test.sql ok`, con sus 64 aserciones. Antes de este cambio eran 1241 tests con 3 fallos en 0012.
  - En el PR lo confirma el job `pgtap`. En la nube, `pnpm supabase test db` no se puede verificar porque no hay Docker.

## Desvíos
- **Toqué un test de otro bloque.** `supabase/tests/0012_radar_esquema.test.sql` es del bloque 1, de RF-20. No está en el «Candado» del `02-pruebas.md` de este bloque y está en la §4 de RF-20, así que CE1 no cambia. Lo pidió el aprobador (`06-aprobacion.json`, vuelta 1). Es el mismo tipo de arreglo que hizo el bloque 4 en este archivo (commit 173fe17), que dejó de contar las filas de `jobs_runs` que dejan los triggers.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.

## Notas para el director (FA-128)
- Los hallazgos `baja` de la vuelta 1 siguen abiertos. No eran pendientes del aprobador y no los atendí:
  - rev-codigo: el comentario de `procesar.ts`:56, la constante `ALERTA` y la rama `combinacion_invalida`, y que la rama `combinacion_ambigua` no tiene test;
  - rev-seguridad: `activo_ambiguo`, cuando dos activos tienen el mismo `instrumento_vivo`.
- `supabase/functions/detectar/deno.lock` sigue sin seguimiento. Lo genera `deno check`, no es de §4 y no lo agrego.
- Siguen abiertas para Sergio las preguntas P1 a P7 de la spec. La que más pesa es P1 (a): mientras `activos.instrumento_vivo` no esté cargado, `detectar` responde `activo_desconocido` en vivo.
