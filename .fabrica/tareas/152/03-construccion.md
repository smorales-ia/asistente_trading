# Construcción · tarea 152 · bloque 3/7 «guardián, notificaciones y n8n» (RF-24, RF-29, RF-31, RF-37) · vuelta 2
Estado: LISTA

## Archivos (vuelta 2)
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/radar-core/src/motor/guardian.ts | M | El recorrido de velas guarda el `ts` de la **primera** vela que tocó +1R (`toque1R`) y +1,5R (`toque15R`). El BE se calcula con `financiacionUsd` desde `velas[0].ts` hasta esa vela (no hasta la última), así queda fijo como en `gestionarPosicion` (`beHecho`, gestion.ts:106-108) y no sale un «MOVER STOP» nuevo cada día. `financiacionUsd` y `financiacionR` del resultado siguen hasta la última vela. `tocado1R` del resultado = `toque1R !== null` (sin cambio de API) |
| scripts/n8n/plantillas.ts | M | `plantillaCerrar`: `accion = 'mover_stop_trail'` se titula «🟠 MOVER STOP», regla «trailing según la variante aprobada» (llega con `regla = 'be'`, se distingue por la acción), acción «mover el stop a <precio> en tu ventana» o, sin `stop_propuesto`, «mover el stop en tu ventana». `precio` redondea a 5 decimales antes de contarlos (`Number(n.toFixed(5))`) |
| n8n/workflows/pruebas/RD-notificar.json | M | tramo `<rd-plantillas>` de «Armar envío» igual a la transpilación nueva (2 ediciones puntuales; comprobado contra `ts.transpileModule` con las opciones del test C18: iguales) |
| n8n/workflows/prd/RD-notificar.json | M | regenerado con `node scripts/n8n/derivar-prd.mjs` (los otros 4 `prd/` salieron iguales) |

Los archivos de la vuelta 1 (tabla completa en el commit 8185f7d) no cambian.

## Pendientes del aprobador → cómo se atendieron
- **[rev-codigo] guardian.ts:137-142 · swap del BE hasta el toque** → hecho como pide el pendiente. Test: `guardian-ajustes.test.ts` › «RF-24 · BE con el swap hasta el toque…» (verde, para `be_1r` y `be_1_5r`; stop 100,62 → `ninguna`; stop 95 → `be`/`mover_stop_be`/100,62 = `stops[2]` de `gestionarPosicion`; financiación devuelta 0,10 USD / 0,01R).
- **[rev-codigo · rev-ux] plantillas.ts · aviso de trailing y `precio`** → hecho. Tests: `plantillas.test.ts` › «RF-24 · P4 · el aviso de trailing se titula MOVER STOP y trae el stop» y la aserción nueva de «C9» (100,62000000000002 → «BE (100,62)»), verdes. Tramo del JSON re-transpilado y prd regenerado.
- **[probador-rojo] ×2** → los escribió el probador (02-pruebas «Vuelta 2»); no los toqué.

## Criterios → test (vuelta 2)
- RF-24 · C1–C6, C17 y el caso nuevo del BE → `packages/radar-core/src/motor/guardian-ajustes.test.ts` y `guardian.test.ts` (verdes).
- RF-24 · C7–C10 → `supabase/functions/guardian/guardian-ajustes.test.ts` (verdes).
- RF-29 · C7–C11 y RF-24 · P4 → `scripts/n8n/plantillas.test.ts` (verdes). RF-29 · C12 / RF-31 · C18 → `workflows.test.mjs` › «C18» (verde).
- RF-29 · C13 → `flujo-senal.test.ts` y `tarjeta-senal.test.tsx` (verdes).
- El resto (RF-31, RF-37, pgTAP) sin cambio respecto de la vuelta 1.

Corridas:
- `pnpm exec vitest run packages/radar-core/src/motor/guardian packages/radar-core/src/radar supabase/functions/guardian supabase/functions/semana scripts/n8n supabase/functions/_integracion` → 16 archivos, **98 pasados, 0 fallidos**.
- `pnpm exec vitest run packages/radar-core supabase/functions scripts` → 54 archivos, 343 pasados.
- `pnpm --filter dashboard exec vitest run components/radar/tarjeta-senal.test.tsx` → 7 pasados · `node --test scripts/producto/healthchecks.check.mjs` → 4 pasados.
- `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm deno:check` 0 · `pnpm exec deno check scripts/n8n/plantillas.ts` 0 · `pnpm brain:check` 0.
- `node scripts/n8n/derivar-prd.mjs --check` 0 · `grep -c "trailing según la variante aprobada"` = 1 en `pruebas/` y 1 en `prd/RD-notificar.json`.
- `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/152/01-spec.md` → 0 (avisos: líneas cambiadas de `prd/RD-notificar.json` y `prd/RD-watchdog.json`, las que pide el alcance; copia de producción que puede estar atrasada).

## Desvíos
- Ninguno nuevo en esta vuelta. Los de la vuelta 1 siguen (clave `stop_propuesto`, migraciones 0025/0026, pgTAP sin Docker).
- **CE1 por el número 0026** (para_el_director del aprobador): no es del constructor; la tabla «Archivos a tocar» de `01-spec-RF-29.md` sigue nombrando 0025 y no puedo editar la spec.

## Notas para el PR (fuera del alcance, FA-128)
- **Texto del aviso de trailing para que Sergio lo confirme** (01-spec-RF-29.md P2 · 01-spec-INT-1.md P1): «🟠 MOVER STOP · ORO · día 12» / «Posición largo del 29 oct · Regla: trailing según la variante aprobada» / «Flotante +1,0R · financiación estimada 0,05R · Acción: mover el stop a 4.100,25 en tu ventana».
- Sigue la deuda que anota el aprobador: el trailing compara la propuesta de hoy solo con `stopActual` (gestionarPosicion conserva el máximo de las propuestas anteriores); `semana.ts` duplica cierres y llenados de `procesar.ts`; lectura de posiciones sin paginar en `semana`; ref de dev fijo en `RD-despertador.json`; título largo de la tarjeta hasta el bloque 6.
- Las notas de la vuelta 1 siguen vigentes (riesgo de datos en `dev` hasta `pnpm backtest subir`, `estado_sistema()` pendiente, cambios de healthchecks.io para Sergio, nombre de `N8N_BLOCK_ENV_ACCESS_IN_NODE`).
- `supabase/functions/detectar/deno.lock` sigue sin seguimiento (lo deja `deno check`; no va al commit).

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
