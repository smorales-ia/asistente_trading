# Construcción · tarea 7 · bloque 5/9 (RF-10 matriz de corridas · RF-11 clasificación) · vuelta 2
Estado: LISTA

## Vuelta 2
### Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| (ninguno de código) | — | El único pendiente era del probador-rojo y ya lo atendió él en `packages/backtest/src/matriz/corrida.test.ts` (commit a0369be). El aprobador pidió expresamente no tocar `corrida.ts`. Esta vuelta solo verifica. |
| `.fabrica/tareas/7/03-construccion.md` | M | este informe |

### Pendientes del aprobador (06-aprobacion.json, vuelta 1)
- `[probador-rojo] corrida.test.ts:93` → **atendido por el probador-rojo**: la línea 93 ahora afirma `operaciones[0].indicadores.ema200` `toBeNull()` y la comparación con `ema(cierres, 200)[j]` se hace sobre `operaciones[1]` (señal del 2018-12-31). No cambié `corrida.ts`. Lo medí en este turno:
  - `pnpm --filter backtest exec vitest run src/matriz/corrida.test.ts` → 1 archivo, 1 test, 1 pasado.
  - `pnpm --filter backtest exec vitest run` → 31 archivos, **95/95**.
  - `pnpm --filter radar-core exec vitest run` → 25 archivos, **131/131**.
  - `pnpm typecheck` → código 0 (radar-core y backtest).
  - `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/7/01-spec.md` → código 0 («SIN PLANTILLAS»).
- RF-10 · C12 → `matriz/corrida.test.ts`: ahora verde. Los demás Cn, igual que en la vuelta 1 (abajo).

### Desvíos y tests que creo mal (vuelta 2)
- Ninguno nuevo. Los desvíos de la vuelta 1 siguen igual.

---

# Vuelta 1 (historia)

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| `packages/radar-core/src/clasificacion/clasificar.ts` | A | `clasificarBacktest(fila, criterios, contexto)` y sus tipos (RF-11 C1–C9). Función pura, sin `node:`/`npm:`/`jsr:` (RT-01). Grupo de criterios según `periodo` (S1), motivo `<ruta>: valor <v>, umbral <op> <u>` con `String(n)`, en orden fijo; `null` no cumple (S2); `guardian` y cualquier otro periodo sin criterios → descartada con motivo fijo (S5) |
| `packages/radar-core/src/mod.ts` | M | exporta `clasificarBacktest` y los tipos `Clasificacion`, `ContextoClasificacion`, `Criterios`, `FilaClasificable`, `ResultadoClasificacion` |
| `packages/radar-core/fixtures/clasificacion/filas.json` | A | `criterios` (= `criteria.yaml`) y 30 filas con su `esperado` escrito a mano desde la spec; cubre todo lo que pide C10 (18 criterios fallando solos, umbral, `dias_promedio` > 10, métrica `null`, `prueba` con y sin diseño previo, `guardian`, `gestion`/`veto`/`sesgo`/`portafolio`, 4 agrupadas, una con 3 motivos) |
| `supabase/migrations/0004_backtests.sql` | A | `criterios` (un solo vigente) y `backtests` con el esquema de C12 (unicidad `nulls not distinct`), RLS de solo lectura con `es_lector()`, `revoke` a anon y authenticated; `clasificar_backtest()` `security definer`, `search_path = ''`, trigger `before insert for each row`; ayudante `clasificar_backtest_criterio()` (misma regla y mismo texto que TS, números con `trim_scale`); sin criterio vigente → `P0001`. 0004 era el correlativo libre |
| `supabase/tests/0004_backtests.test.sql` | A | pgTAP de C12–C15 (53 pruebas): esquema, índice, RLS, permisos, las 30 filas del fixture insertadas como service role con `aprobada`/`{}` que el trigger pisa, checks, unicidades, `P0001`, función y trigger |
| `packages/backtest/src/matriz/plan.ts` | A | `planDeBloque(bloque, params, ctx)`: los 8 bloques con las cantidades de RN-26, `codigo` de C2/S6, fechas desde `params.periodos` (C31, S5), variantes de robustez validadas (6 entradas a ≤ 20 % de su base; S9) |
| `packages/backtest/src/matriz/elecciones.ts` | A | `varianteGestionElegida`, `vetoElegido`, `vivasTrasDiseno`, `vivasTrasRobustez`, `vivasTrasNoVistos`, `agrupar`, `pfPorCombinacion`, `codigosNoVistos` (S3, S4, S8, S10); el clasificador de RF-11 se inyecta |
| `packages/backtest/src/matriz/entrada.ts` | A | `leerVelasCorrida` (CSV de RF-04 → `Vela`, cierre por `velas/horario.ts`, S18), `armarInstrumento` (S16), `seriesGestion` (EMA50 y ATR diarios; en 4h con `alinearDiario`, S19), `rangoArchivo` |
| `packages/backtest/src/matriz/corrida.ts` | A | `correrCorrida`: estrategia sobre todas las velas (calentamiento), filtro de período por la vela de señal, motor de RF-05/06/07, métricas de RF-08; agrupadas por combinación (S3), `portafolio` junto; `OperacionDetallada` con señal, capital previo e indicadores |
| `packages/backtest/src/matriz/salida.ts` | A | `escribirCorrida`: `trades.csv` (§7.5 con `activo,timeframe`), `equity.csv`, `metrics.json`, `params_hash.txt`, `equity.svg`, `operaciones.json` y `summary.csv` (S11, S12, S15, S17) |
| `packages/backtest/src/matriz/oos.ts` | A | pre-registro vigente por REST y `PATCH` atómico de `oos_corrido` (S13); sin clave ni cuerpo de la base en los mensajes (C22) |
| `packages/backtest/src/matriz/correr.ts` | A | `ejecutarCorrer`: argumentos, `sesgo` sin correr (S7), requisitos entre bloques (solo si hay vivas), validación previa (velas, instrumentos, eventos), orden de `prueba` de S13, escritura de cada corrida |
| `packages/backtest/src/cli.ts` | M | registra la orden `correr` (C24) |

Reutilizado sin tocar (FA-125): `config.ts` y `hashPrereg` (RF-02), `datos/csv.ts` (`leerVelas`, `isoUtc`), `velas/horario.ts` (RF-04), `eventos/cargar.ts` (`cargarEventosMacro`, `opcionesVetos`, RF-07) y de `radar-core` `e1/e2/e3`, `simular`, `calcularMetricas`, `ema`, `atr`, `rsi`, `alinearDiario`, `canonicalHash`.

## Criterios → test que lo cubre
Comandos: `pnpm --filter backtest exec vitest run src/matriz src/clasificacion-fixture.test.ts` → **9 archivos, 33 de 34 tests en verde** (el rojo es C12, ver «Tests que creo mal»). `pnpm --filter radar-core exec vitest run src/clasificacion` → **10 de 10**. `pnpm test` (suite de `packages/`): radar-core 131/131, backtest 94/95 (el mismo C12).

RF-10
- C1, C6, C9 (al correr), C11, C13, C14, C17 → `matriz/correr.test.ts`: verdes.
- C2, C3, C9 (plan), C10 (plan), C31 → `matriz/plan.test.ts`: verdes.
- C4, C5, C7, C8, C10 (evaluación), C25 → `matriz/elecciones.test.ts`: verdes.
- C26, C27, C28, C29 → `matriz/entrada.test.ts`: verdes.
- C12 → `matriz/corrida.test.ts`: **rojo solo en la línea 93** (aserción de `ema200`, imposible de cumplir: ver abajo). Medí el resto del caso con una copia temporal del test sin esa línea (borrada después): calentamiento desde 2004-06-01, solo las señales del 2005-01-03 y 2018-12-31, salida en 2019, `ema20`/`rsi14`/`atr14`, `capitalAntes` y 2 operaciones → verde; `ema200` de la primera operación = `null` y la de la segunda calza con `ema(cierres, 200)`.
- C15, C16, C30 → `matriz/salida.test.ts`: verdes.
- C18–C22 → `matriz/oos.test.ts`: verdes.
- C23 → `matriz/rendimiento.test.ts`: verde en **8,4 s** (límite 120 s).
- C24 → `grep -n "correr" packages/backtest/src/cli.ts`: línea 10 `import { ejecutarCorrer } from './matriz/correr.ts'`, línea 14 (`ORDENES`) y línea 50 `case 'correr':`.

RF-11
- C1–C10 → `radar-core/src/clasificacion/clasificar.test.ts`: verdes.
- C11 → `backtest/src/clasificacion-fixture.test.ts`: verde; `pnpm deno:check` código 0.
- C12–C15 → `supabase/tests/0004_backtests.test.sql`. Sin Docker en la nube no corre `pnpm supabase test db`; lo medí en un Postgres 16 local de usar y tirar (fuera del repo, con roles `anon`/`authenticated`/`service_role`, `auth.uid()` de relleno y pgTAP del sistema), aplicando 0001–0004 y `seed.sql`: **53 de 53 `ok`**, y los pgTAP de 0001, 0002 y 0003 siguen en verde (9, 10 y 36). Supabase local usa Postgres 17 (`config.toml`); `trim_scale` e `indnullsnotdistinct` existen desde 13 y 15. `node scripts/producto/supabase-validar.mjs` → OK, 4 migraciones.

Estándar y gate parcial: `pnpm typecheck` código 0 · `pnpm deno:check` código 0 · `pnpm lint` sin errores · `node scripts/fabrica/alcance.mjs verificar 7` → CE1, CE2, CE3 OK, carril `sin-ui` · `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/7/01-spec.md` → código 0 («SIN PLANTILLAS») · `pnpm brain:check` sin errores (solo los avisos de tamaño de dos agentes, que ya existían) · `pnpm portabilidad:check` en verde.

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica: es la vuelta 1.

## Desvíos
- **RF-11 C7 · un solo motivo de expectativa en `prueba`.** La spec pide «un solo motivo» para `expectativa_r` 0.14 con `expectativaDisenoR` 0.4, pero con una regla independiente 0.14 también falla la fracción (umbral 0.5 × 0.4 = 0.2): habría dos motivos. Lo resolví como `diseno` hace con su expectativa (C3, «solo una de las dos»): si `expectativa_r` no llega a `prueba.expectativa_r_min`, la fracción del diseño no se informa. La fila queda `descartada` igual y la regla es la misma en TS y en SQL. No cambia ninguna decisión, solo la lista de motivos.
- **Eventos con el veto apagado (C29).** `opcionesVetos` de RF-07 deja `eventosMacro = []` sin veto, pero C29 pide que la corrida sin veto reciba los mismos 3 eventos. `corrida.ts` los carga igual si existen (y `[]` si no); el motor no los mira con `vetoMacro = false`.
- **Mismo activo en 1d y 4h dentro de `portafolio`.** El motor exige ids de activo únicos; si las vivas de una estrategia traen `spx-1d` y `spx-4h`, en el motor el id lleva el timeframe (`spx-1d`) y la operación vuelve con `activo = spx`. Así cada timeframe cuenta como una posición aparte en los límites de RN-04. Elegir entre 4h y diario (RN-05) sigue siendo de RF-16. Va a pendientes del PR.
- **Tipo de `simular` en `ejecutarCorrer`.** Para que typecheckeen los tests de la etapa 2, que pasan `ReturnType<typeof vi.fn>` (Vitest también lo declara construible), el tipo admite `FnSimular | (new (...args: never[]) => unknown)`. Al llamarla se usa como `FnSimular`. No cambia el comportamiento.
- **0004 trae una función ayudante** (`clasificar_backtest_criterio`, `immutable`, `search_path = ''`, sin `execute` para public, anon ni authenticated) que la spec no nombra: es la manera de escribir los 19 criterios en un solo formato sin repetirlo.

## Tests que creo mal (no los toqué: decide el aprobador)
- **`packages/backtest/src/matriz/corrida.test.ts:93`** (RF-10 · C12). Pide `indicadores.ema200` de la primera operación `toBeCloseTo(ema(cierres, 200)[i], 9)`. Esa señal (2005-01-03) es la vela ~153 de un archivo que empieza el 2004-06-01, así que la EMA200 todavía no tiene valor (`NaN`, RN-18). Con Vitest, `toBeCloseTo` falla con `NaN` esperado, reciba lo que reciba: lo medí, falla con `NaN` y también con `null`. Ninguna implementación puede pasarlo. Propongo una de estas dos: (a) `expect(res.operaciones[0]?.indicadores.ema200).toBeNull()` (celda vacía, como pide C30), o (b) afirmar `ema200` sobre `res.operaciones[1]` (señal del 2018-12-31, índice ~3.800). Con las dos la copia temporal quedó en verde.
