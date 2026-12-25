# Pruebas en rojo · tarea 132 · bloque 3/10 «guardián de reglas duras» (RF-24) · vuelta 0

Fecha: 2026-12-25. Datos inventados, base simulada, sin red.

## Cn → test → falla con
Abreviaturas: **CORE** = `packages/radar-core/src/motor/guardian.test.ts` · **FN** = `supabase/functions/guardian/guardian.test.ts`.

| Cn | Archivo | Caso | Falla con |
|---|---|---|---|
| C1 | CORE | `C1 · día 15 sin +1R cierra (t15)` | `TypeError: evaluarGuardian is not a function` |
| C2 | CORE | `C2 · con +1R no hay t15; el día 25 cierra siempre` | `TypeError: evaluarGuardian is not a function` |
| C3 | CORE | `C3 · cierre contra EMA50 en E5, no en E3, también en corto` | `TypeError: evaluarGuardian is not a function` |
| C4 | CORE | `C4 · prioridad de las reglas` | `TypeError: evaluarGuardian is not a function` |
| C5 | CORE | `C5 · BE solo según la variante y si el stop no está en la entrada` | `TypeError: evaluarGuardian is not a function` |
| C6 | CORE | `C6 · igual que gestionarPosicion del backtest` | `TypeError: evaluarGuardian is not a function` |
| C7 | CORE | `C7 · días de mercado del activo` | `TypeError: mercadoAbierto is not a function` |
| C8 | CORE | `C8 · exportado desde mod.ts` | `AssertionError: expected 'undefined' to be 'function'` |
| C9 | FN | `C9 · día 15 registra t15 y cierra el job en ok` (+ «ya existía» y «ninguna») | `Cannot find module './guardian.ts'` (la spec lo crea) |
| C10 | FN | `C10 · mercado cerrado no corre; sin vela de hoy no evalúa` (+ «horario mal formado», S4) | ídem |
| C11 | FN | `C11 · un fallo deja jobs_runs en error sin el texto interno` | ídem |
| C12 | FN | `C12 · solo el service role lanza el guardián` | ídem |
| C13 | FN | `C13 · error sin detalle técnico` | ídem |

## Comandos corridos y resumen
```
pnpm --filter radar-core exec vitest run src/motor/guardian.test.ts
  → Test Files 1 failed (1) · Tests 8 failed (8)
pnpm exec vitest run supabase/functions/guardian/guardian.test.ts
  → Test Files 1 failed (1) · no tests (módulo que no existe)
pnpm typecheck
  → radar-core: TS2305 en guardian.test.ts (evaluarGuardian, mercadoAbierto); solo lo que falta construir
```
Control de los tests: contra una implementación desechable en el scratchpad (fuera del repo, ya borrada) dan 8/8 y 8/8, y
`tsc --noEmit` de radar-core queda limpio.

## Contratos que fijan los tests (la spec no los nombraba)
- `evaluarGuardian({ variante, estrategia, direccion, entrada, stopInicial, stopActual, velas })`, con
  `velas: { ts, high, low, close, ema50 }[]` desde la del llenado → `{ regla, accion, dias, tocado1R, rFlotante }`.
- `mercadoAbierto(fecha 'AAAA-MM-DD', horario | null)` → `boolean`; lanza con un horario mal formado.
- `correrGuardian(db, ahora: Date)` y `manejarPeticion(req, { clave, db, ahora: Date })` → `Response`; el 200 trae el
  resumen (`posiciones`, `evaluadas`, …) en la raíz del JSON.
- `db.iniciarJob(job)` → id · `db.posicionesGuardian()` → filas · `db.registrarEvaluacion({ posicion_id, dia, regla, accion,
  datos })` → `boolean` (true = nueva) · `db.terminarJob(id, { estado, detalle })`.
- Cada fila de `posicionesGuardian()`: `id, activo_id, lado, estrategia_id, variante_gestion, timeframe, entrada_real,
  stop_inicial, stop_actual, abierta_en, horario_mercado, velas`. La RPC de C17 debe entregar esos nombres (o `index.ts`
  los traduce).

## Avisos para el constructor
- `guardian.ts` de la función importa radar-core por ruta relativa (spec S9); vitest desde la raíz no resuelve `@radar/core`.
- `supabase/functions/**` no entra en `pnpm typecheck`: se revisa con el `deno check` de C13.

## Cn sin test de vitest (se verifican con comando o pgTAP)
| Cn | Cómo se verifica | Motivo |
|---|---|---|
| C8 (resto) | el `grep -nE` de la spec y `pnpm deno:check` | búsqueda en el código y chequeo de Deno |
| C13 (resto) | `pnpm exec deno check supabase/functions/guardian/index.ts` | chequeo de Deno |
| C14 a C19 | `pnpm supabase test db` con `supabase/tests/0016_radar_guardian.test.sql` | es pgTAP: el candado no deja al probador escribir `.test.sql`; lo escribe el constructor. En la nube, NO VERIFICABLE (sin Docker) |
| C19 (resto) | el `grep -cE` de la spec y `node scripts/producto/supabase-validar.mjs` | búsqueda en la migración |

Número de migración: hoy el último es `0015`, así que `0016` de la spec calza.

## Candado (el constructor no puede editarlos)
- packages/radar-core/src/motor/guardian.test.ts
- supabase/functions/guardian/guardian.test.ts
