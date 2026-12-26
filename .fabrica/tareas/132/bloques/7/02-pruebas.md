# Pruebas en rojo · tarea 132 · bloque 7/10 «Claude redactor y set de evaluación» (RF-27) · vuelta 0

Fecha: 2026-12-25. Datos inventados, sin red, sin base remota, sin llamadas a Claude.

## Para el constructor (léelo antes)
- **Número de migración:** el último es `0018`, así que corresponde `0019_radar_redactar.sql` y
  `0019_radar_redactar.test.sql`, no `0020` (spec S10). Anótalo en tu informe y en los pendientes del PR. C17 busca
  `*_radar_redactar.sql`, sin fijar el número.
- **Gate:** `pnpm test` hoy sí corre `supabase/functions/**` (`scripts/producto/gate-paso.mjs`), a diferencia de lo que
  dice la spec §6.
- **Firmas que la spec no nombra y los tests fijan** (cabecera de cada archivo):
  - `manejarPeticion(req, { clave, db, claude })`, con `claude` = `{ crear(params) }` o `null`;
  - `db.iniciarJob(job, detalle)`, `leerSenal(id)`, `promptActivo()`, `guardarExplicacion(senalId, explicacion, promptId,
    llmRechazado)` y `terminarJob(id, { estado, detalle })`; `leerSenal` y `promptActivo` dan `null` sin filas;
  - `construirCasos({ results, runIds })` da `[{ id, entrada, inyeccion? }]`;
  - `ejecutarEvaluarRedactor({ argv, results, env, fetch, sleep })`; `results` es la carpeta `results/`.

## Cn → test
Archivos: RC `packages/radar-core/src/redactor/explicacion.test.ts` · FN `supabase/functions/redactar/redactar.test.ts` ·
EV `packages/backtest/src/redactor/evaluar.test.ts`. Hoy los tres fallan al cargar, por el módulo que crea la spec.

| Cn | Archivo | Caso | Falla con |
|---|---|---|---|
| C1 a C9 | RC | un caso por Cn, `C1 · …` a `C9 · …` | `Cannot find module './explicacion.ts'` |
| C10 a C14 | FN | `C10 · …` a `C14 · …` (C11 y C14 tienen dos) | `Cannot find module '…/redactor/explicacion.ts'` (y `./base.ts`, `./redactar.ts`) |
| C15 | FN | base sin UPDATE directo · sin filas `null` · 500 sin la clave | ídem |
| C16 | FN | `C16 · timeout 20 s y 1 reintento` | ídem (luego `index.ts` y `deno.json`) |
| C17 | FN | `C17 · el prompt de la migración es el de radar-core` | ídem (luego falta la migración) |
| C23 | EV | casos · de qué base sale cada uno · 299 filas o sin clave | `Cannot find module './evaluar.ts'` |
| C24 | EV | Batch y métricas · 57 sí y 56 no · cifra inventada · inyección fallida | ídem |

## Comandos corridos y resumen
```
pnpm exec vitest run packages/radar-core/src/redactor supabase/functions/redactar packages/backtest/src/redactor
  Test Files  3 failed (3) · Tests  no tests
  Cannot find module './explicacion.ts' · './evaluar.ts' · '…/radar-core/src/redactor/explicacion.ts'
pnpm typecheck                    → radar-core: explicacion.test.ts TS2307 './explicacion.ts' (ahí se detiene)
pnpm --filter backtest typecheck  → evaluar.test.ts TS2305 peticionClaude y PROMPT_EXPLICACION_V1 · TS2307 './evaluar.ts'
```
Todos los errores de tipos son de lo que falta crear.

**No verificado:** al no cargar los módulos, ninguna aserción llegó a correr. Quise probarlas contra una implementación
desechable en el scratchpad, pero el candado bloqueó el comando y no lo rodeé. Si al construir un test parece mal armado
(mocks de `fetch`, orden de llamadas, firmas), anótalo en `03-construccion.md` para el aprobador.

## Sin test de vitest
| Cn | Verificación | Motivo |
|---|---|---|
| C9 (resto) | el `grep -nE` de la spec, `pnpm deno:check`, `pnpm --filter radar-core test` | búsqueda en el código y Deno |
| C16 (resto) | `pnpm exec deno check supabase/functions/redactar/index.ts` y el `git diff` de la spec | Deno y estado de la rama |
| C18 a C21, C22 (SQL) | `pnpm supabase test db` (`supabase/tests/0019_radar_redactar.test.sql`) | pgTAP: el probador no escribe `.sql`; lo escribe el constructor. En la nube, NO VERIFICABLE (sin Docker) |
| C22 (resto) | el `grep -cE` de la spec y `node scripts/producto/supabase-validar.mjs` | texto SQL |
| C25 | `pnpm backtest evaluar-redactor <run_id>` | necesita la clave de Claude y la red (RT-08); queda pendiente de Sergio |

La orden `evaluar-redactor` en `cli.ts` (§4) no tiene Cn propio ni test: `cli.ts` se ejecuta al importarlo.

## Candado (el constructor no puede editarlos)
- packages/radar-core/src/redactor/explicacion.test.ts
- supabase/functions/redactar/redactar.test.ts
- packages/backtest/src/redactor/evaluar.test.ts
