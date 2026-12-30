# Construcción · tarea 152 · bloque 7/7 «integración» (INT-1) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/config.toml | M | agrega `[functions.detectar]` con `verify_jwt = false` y su comentario, junto a las otras cinco secciones (C14; choque vivo de RF-39 · P2, spec S3). No cambia nada más del archivo |
| supabase/tests/integracion_radar_ajustes.test.sql | A | pgTAP de C6–C9 (spec S5: lo escribe el constructor), 62 aserciones dentro de `begin … rollback`, sin borrar la versión 1 de `parametros` |

No se tocaron las cuatro filas condicionales de §4 (`scripts/n8n/plantillas.ts`, su test y las dos `RD-notificar.json`):
el choque de C4 ya no está vivo (`grep -c stop_nuevo scripts/n8n/plantillas.ts` = 0; `stop_propuesto` = 3), como dice
`02-pruebas.md` y como prevé la spec S2.

## Criterios → test que lo cubre
- C1 → `supabase/functions/_integracion/flujo-ajustes.test.ts` › «INT-1 T3 · C1 · …» (verde: `pnpm exec vitest run --dir supabase/functions _integracion/flujo-ajustes` → 6 pasados)
- C2 → mismo archivo › «INT-1 T3 · C2 · el aviso deja la señal y el latido» (verde)
- C3 → mismo archivo › «INT-1 T3 · C3 · la señal arma el 🟢 con el activo corto y la unidad» (verde)
- C4 → mismo archivo › «INT-1 T3 · C4 · el BE que guarda el guardián llega al 🟠» (verde) y los `grep`: `stop_nuevo` = 0, `stop_propuesto` = 3
- C5 → mismo archivo › «INT-1 T3 · C5 · la foto de semana llega al correo con la caída» (verde)
- C6 → `supabase/tests/integracion_radar_ajustes.test.sql` › «INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre» (pasos 1 a 9, 25 aserciones)
- C7 → mismo archivo › «INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV» (9 aserciones; S2 pasa por `tomar` y las dos `marcar` y queda `notificada` antes de ejecutarse)
- C8 → mismo archivo › «INT-1 T3 · C8 · las métricas del mes usan la versión 1 y dejan fuera la no llenada» (6 aserciones; la caída esperada se calcula como `postgres` con `caida_maxima_pct` y los 5 `resultado_usd` ordenados por `cerrada_en, id`: 5,99 %)
- C9 → mismo archivo › «INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector» (22 aserciones; lector y usuario sin fila reciben `42501`, que es lo que levantan las RPC con `es_dueno()` falso y `refrescar_metricas()` sin `execute`)
- C10 → `apps/dashboard/app/radar/integracion-ajustes.test.tsx` › «INT-1 T3 · C10 · …» (verde: `pnpm --filter dashboard exec vitest run app/radar/integracion-ajustes.test.tsx` → 4 pasados)
- C11 → mismo archivo › «INT-1 T3 · C11 · Posiciones con broker y financiación estimada» (verde)
- C12 → mismo archivo › «INT-1 T3 · C12 · …» (verde) y el `grep` de reglas por rol en la pantalla: no imprime nada
- C13 → mismo archivo › «INT-1 T3 · C13 · la pantalla y los correos dicen lo mismo» (verde)
- C14 → `flujo-ajustes.test.ts` › «cada Edge Function fija verify_jwt = false en config.toml» (era el único rojo; verde) y los comandos: `grep -c '^\[functions\.'` = 6, cada una de las seis = 1, `ls -d supabase/functions/*/index.ts | wc -l` = 6
- C15 → comandos corridos: `supabase-validar.mjs` → `OK · supabase/: 28 migración(es)…` (código 0) · repetidos: nada · `6` · `6` · diff MDR de `supabase/migrations/`: nada · pgTAP por migración 0023–0028: `6`
- C16 → comandos corridos: `1` · `0` · `tabla-posiciones.tsx` y `tarjeta-senal.tsx` · una línea (`detectar.ts:200`) · una línea (`gestion.ts:13`)
- C17 → corridos en la sesión: `pnpm test` (todos los paquetes en verde, incluidos los casos de la Tanda 2), `pnpm typecheck` (0), `pnpm deno:check` (0), `node scripts/n8n/derivar-prd.mjs --check` (`OK · 5 workflows iguales`), `pnpm --filter dashboard build` (0) y el `grep` de `ORO (XAU/USD)` en los tests (nada). `pnpm test:hooks`: ver «Verificación». El job `pgtap` lo mide el PR.

## Verificación del pgTAP (humo, no pgTAP verde)
En la nube no hay Docker: el pgTAP queda **NO VERIFICABLE** en la sesión y lo mide el job `pgtap` de `supabase-test.yml`.
Como humo (`docs/brain/supabase.md`), en el Postgres 16 del sistema con stubs de auth, storage, realtime, cron, pg_net,
Vault y de las funciones de pgTAP que usan los archivos de integración (fuera del repo), más las 28 migraciones y la
semilla:
- `integracion_radar_ajustes.test.sql` → `FIN · plan 62 · corridas 62 · fallas 0 · PLAN OK`.
- `integracion_radar.test.sql` (Tanda 2, sin tocar), en la misma base → `plan 64 · corridas 64 · fallas 0`: el arnés es fiel.
- Mutación de control en una copia temporal (unidad `lote`, riesgo 31,5, 6 operaciones) → 4 `not ok`: las aserciones muerden.

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- Ninguno en el código. En C9 el criterio pide «`42501` en `anon`, error en los otros»; el pgTAP exige `42501` también al
  lector y al usuario sin fila, porque es el código que levantan `mover_stop`, `cerrar_posicion` y
  `nueva_version_parametros` sin `es_dueno()` y el de `refrescar_metricas()` sin `execute`. Es más estricto, no distinto.
- `pnpm deno:check` dejó un `supabase/functions/detectar/deno.lock` sin seguimiento: lo borré (lo generó el comando y no
  es del alcance).

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.

## Notas para el PR (fuera del alcance, FA-128)
- Los pendientes 1 a 4 de la spec §6 siguen para Sergio: `pnpm backtest subir` contra `iapro-dev` tras el despliegue; probar
  en vivo `verify_jwt = false` de `detectar`, `guardian`, `redactar` y `semana`; `estado_sistema()` sin construir (RF-35); y
  los demás de las specs.
- Al llegar a `dev`, `detectar` se publica con `verify_jwt = false`: la única barrera es `compararSecreto`
  (`detectar/index.ts:91`) contra la clave del service role de Vault (spec §6).
- `base-vigente.mjs revisar` sale 0 con avisos de bloques anteriores (`prd/RD-informe.json`, `prd/RD-notificar.json`,
  `prd/RD-watchdog.json`), que este bloque no toca.
