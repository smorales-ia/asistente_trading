# Pruebas en rojo · tarea 132 · bloque 2/10 «ingesta y detección» (RF-21, RF-22, RF-23, RF-38) · vuelta 0

Fecha: 2026-12-25. Todo con mocks, sin red ni base.

## Cn → test → falla con
Abreviaturas de archivo: **ING** = `supabase/functions/ingest/ingest.test.ts` · **GATE** = `scripts/producto/gate-paso.check.mjs` ·
**DET** = `packages/radar-core/src/radar/detectar.test.ts` · **E5** = `packages/radar-core/src/estrategias/e5.test.ts` ·
**EQ** = `packages/backtest/src/equivalencia/detectar.test.ts` · **PRO** = `supabase/functions/detectar/procesar.test.ts` ·
**SIM** = `scripts/producto/tv-sim.check.mjs`.

| Cn | Archivo | Caso | Falla con |
|---|---|---|---|
| RF-21 · C1 a C11 | ING | `C1 · IP fuera de la lista o sin cabecera → 403` … `C11 · responde en menos de 300 ms` (un caso por Cn) | `Cannot find module './ingest.ts'` (el archivo entero; la spec lo crea) |
| RF-21 · C15 | GATE | `C15 · deno:check suma las Edge Functions` | `AssertionError`: se esperaba `{ comandos: [...] }` y `decidir` devuelve otra forma |
| RF-21 · C16 | GATE | `C16 · test suma las pruebas de las Edge Functions` | `AssertionError`: se esperaba `{ comandos: [...] }` |
| RF-23 · C1 a C11 | DET | un caso por Cn (`C1 · señal nueva…` … `C11 · determinista`) | `Cannot find module './detectar.ts'` (la spec lo crea) |
| RF-23 · C12 | E5 | `C12 · nivelesE5 da lo mismo que la señal de E5` | `TypeError: niveles is not a function` (los 8 casos de E5 que ya existían pasan) |
| RF-23 · C13 | EQ | `C13 · caso hecho a mano: misma entrada, stop, objetivo y tamaño` | `TypeError: detectar is not a function` |
| RF-23 · C13 | EQ | `C13 · sin fixtures de E5 en el repo (RT-12: …)` | omitido (`it.skip`), como pide la spec; con fixtures corre `C13 · los 20 fixtures de E5…` |
| RF-23 · C14 a C21 | PRO | un caso por Cn (`C14 · señal nueva…` … `C21 · jobs_runs al empezar y al terminar`) | `Cannot find module './procesar.ts'` (la spec lo crea) |
| RF-38 · C1 a C13 | SIM | un caso por Cn | `Cannot find module '…/scripts/tv-sim.ts'` |
| RF-38 · C14 | SIM | `C14 · corre con node y al importarse no envía nada` | código de salida distinto de 2 (el script no existe) |
| RF-38 · C15 | SIM | `C15 · solo node:* y sin URL de proyecto` | `ENOENT … scripts/tv-sim.ts` |

## Comandos corridos y resumen
```
pnpm exec vitest run supabase/functions/ingest/ingest.test.ts supabase/functions/detectar/procesar.test.ts
  → Test Files 2 failed (2) · no tests (módulos que no existen)
pnpm --filter radar-core exec vitest run src/radar/detectar.test.ts src/estrategias/e5.test.ts
  → Test Files 2 failed (2) · Tests 1 failed | 8 passed (9)
pnpm --filter backtest exec vitest run src/equivalencia/detectar.test.ts
  → Tests 1 failed | 1 skipped (2)
node --test scripts/producto/gate-paso.check.mjs scripts/producto/tv-sim.check.mjs
  → tests 17 · pass 0 · fail 17
pnpm typecheck  → radar-core: TS2305 (nivelesE5) y TS2307 (./detectar.ts)
pnpm --filter backtest run typecheck → TS2305 (detectarSenal)
```
Los tres errores de tipos son solo lo que falta construir. `supabase/functions/**` y `scripts/**` no entran en `typecheck`.

## Contratos que fijan los tests (la spec no los nombraba)
- **`detectarSenal`** y **su salida**: cabecera de DET. `aviso.t` es texto ISO. `llenados` trae todos los llenados (también
  los de posiciones abiertas). Cada validación es `{ regla, resultado, detalle? }`.
- **`nivelesE5({ direccion, hi, lo, atr, params, instrumento })`** → `{ nivel, stop, objetivo } | null`, exportado en `mod.ts`.
- **`procesarEvento(eventoId, db)`** → `{ status }` (200 o 500), con `db.select / insert / update / upsert` (cabecera de PRO).
- **`simular`**: `leer` devuelve una promesa; `escribir` recibe líneas.
- **`insertar(fila)`** de `ingest` resuelve `{ error }`; `correr(comandos)` de `gate-paso.mjs` devuelve el código de salida.

## Avisos para el constructor
- `procesar.ts` tiene que importar `radar-core` por ruta relativa (`../../../packages/radar-core/src/mod.ts`): vitest, desde
  la raíz, no resuelve `@radar/core` y no hay `vitest.config` en §4. El `deno.json` de §4 puede quedar igual.
- `alertas_tv` no tiene `UNIQUE` (0012): el `upsert` de `index.ts` no puede usar `on_conflict` de PostgREST; va como
  actualizar y, si no había fila, insertar.
- `activos` no tiene clase ni tope de stop, y `params.yaml` tampoco: `procesar.ts` los saca de otra parte (spec RF-23 S8).

## Cn sin test de vitest ni node (se verifican con comando)
| Cn | Cómo se verifica | Motivo |
|---|---|---|
| RF-21 · C12, C13, C14 | los `grep` de la spec y `node scripts/producto/supabase-validar.mjs` | son búsquedas en el código y la config (C4 suma su `grep -c "crypto.subtle.digest"`) |
| RF-21 · C17 | `pnpm deno:check` y `pnpm exec vitest run --dir supabase/functions` | estado de la rama |
| RF-22 · C1 a C7 | `pnpm supabase test db` con `supabase/tests/0015_radar_lanzar_detectar.test.sql` | es pgTAP: el candado no deja al probador escribir `.test.sql`; lo escribe el constructor. En la nube, NO VERIFICABLE (sin Docker) |
| RF-22 · C8 | el `grep -cE` de la spec y `supabase-validar.mjs` | búsqueda en la migración |
| RF-23 · C21 (resto) | `pnpm exec deno check supabase/functions/detectar/index.ts` y el `git diff` de la spec | chequeo de Deno y del diff |
| RF-38 · C16 | `node --test …`, `node scripts/producto/test-hooks.mjs --lista`, `pnpm exec deno check scripts/tv-sim.ts` | estado de la rama |

Número de migración: hoy el último es `0014`, así que `0015` de la spec RF-22 calza.

## Candado (el constructor no puede editarlos)
- supabase/functions/ingest/ingest.test.ts
- supabase/functions/detectar/procesar.test.ts
- packages/radar-core/src/radar/detectar.test.ts
- packages/radar-core/src/estrategias/e5.test.ts
- packages/backtest/src/equivalencia/detectar.test.ts
- scripts/producto/gate-paso.check.mjs
- scripts/producto/tv-sim.check.mjs
