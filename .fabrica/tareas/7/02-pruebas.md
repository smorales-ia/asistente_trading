# Pruebas en rojo · tarea 7 · bloque 5/9 · RF-10 (matriz de corridas) y RF-11 (clasificación)

La spec no nombra las funciones de `src/matriz/`; los tests fijan este contrato (el constructor lo implementa tal cual):

- `plan.ts`: `planDeBloque(bloque, params, ctx?) → CorridaPlan[]`; `CorridaPlan = { codigo, estrategia_id ('E1'..), activo_id, timeframe, periodo, variante, variante_gestion, veto_macro, fecha_inicio, fecha_fin, combinaciones[{ activo, timeframe, fecha_inicio, fecha_fin }], params? }`. `ctx = { variantesGestion?, vetoElegido?, vivas? ({E1: ['spx-1d',…]}), rangoVelas?(activo, tf) → [ini, fin] }`. Lanza `Error` con `params.robustez.variantes` si faltan o están a más de 20 %.
- `elecciones.ts`: `varianteGestionElegida(results, params)`, `vetoElegido(results)`, `vivasTrasDiseno({results, params, criterios, clasificar})`, `vivasTrasRobustez(deps, vivas)`, `vivasTrasNoVistos(deps, vivas)`, `agrupar(codigos, results, { calcularMetricas? }?)`, `pfPorCombinacion(carpetaDeLaCorrida, { calcularMetricas? }?)`. Claves `E1|E2|E3`; todas síncronas; `params` por defecto de `<raíz>/config/params.yaml` con raíz = `dirname(results)`.
- `entrada.ts`: `leerVelasCorrida(raiz, activo, tf, instruments)`, `armarInstrumento(activo, instruments, params)` (`Instrumento` + `stopTopePct`).
- `corrida.ts`: `correrCorrida(corrida, { raiz, params, instruments, estrategias?, motor? }) → { operaciones: OperacionDetallada[], saltadas, metricas }`, sincrónica; `OperacionDetallada` = `Operacion` + `{ timeframe, senal, capitalAntes, indicadores{ema20,ema50,ema200,rsi14,atr14} }`. Exporta también los tipos `ResultadoCorrida` y `OperacionDetallada`.
- `salida.ts`: `escribirCorrida(raiz, corrida, resultado, params): Promise<void>` (escribe la carpeta y regenera `results/summary.csv`).
- `correr.ts`: `ejecutarCorrer({ argv, raiz, env, fetch, simular?, clasificar? }) → Promise<{ codigo, stdout, stderr }>`; `simular(corrida)` una llamada por corrida del plan; `clasificar(fila, criterios, contexto)` es la de RF-11. Con vivas vacías, `robustez`, `no_vistos`, `portafolio` y `prueba` terminan en 0 con «ninguna combinación viva» aunque falten las carpetas del bloque anterior; el error de requisito solo aplica si hay vivas.
- `clasificar.ts` (radar-core): `clasificarBacktest(fila, criterios, { expectativaDisenoR })`. Fixture `filas.json` = `{ criterios, filas: [{ codigo, fila, esperado }] }`, con `fila` trayendo `estrategia_id, activo_id, timeframe, periodo, variante, params_hash, preregistro_id` y las métricas.

## Cn → test → falla con

Todos los casos fallan hoy por la misma razón: el módulo que la spec crea aún no existe (`Cannot find module './<archivo>.ts'`). C11 falla por la aserción `falta packages/radar-core/fixtures/clasificacion/filas.json` (el archivo lo crea el constructor).

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| RF-10 · C2 | `packages/backtest/src/matriz/plan.test.ts` | C2 · plan base de 30 corridas | Cannot find module './plan.ts' |
| RF-10 · C3 | `plan.test.ts` | C3 · planes gestion y veto agrupados | ídem |
| RF-10 · C9 (plan) | `plan.test.ts` | C9 · plan robustez con las 6 variantes declaradas · C9 · robustez sin las 6 variantes… no se arma | ídem |
| RF-10 · C10 (plan) | `plan.test.ts` | C10 · planes no_vistos, portafolio y prueba | ídem |
| RF-10 · C31 | `plan.test.ts` | C31 · períodos leídos de params.yaml | ídem |
| RF-10 · C4 | `packages/backtest/src/matriz/elecciones.test.ts` | C4 · variante de gestión por mayor PF agregado | Cannot find module './elecciones.ts' |
| RF-10 · C5 | `elecciones.test.ts` | C5 · el veto se quita solo si empeora el PF | ídem |
| RF-10 · C7 | `elecciones.test.ts` | C7 · vivas tras el diseño | ídem |
| RF-10 · C8 | `elecciones.test.ts` | C8 · robustez pasa o no pasa en las 6 variantes | ídem |
| RF-10 · C10 (evaluación) | `elecciones.test.ts` | C10 · evaluación de no vistos con agrupar | ídem |
| RF-10 · C25 | `elecciones.test.ts` | C25 · agrupar y PF por combinación exportados | ídem |
| RF-10 · C26 | `packages/backtest/src/matriz/entrada.test.ts` | C26 · velas del CSV al tipo Vela con su cierre | Cannot find module './corrida.ts' |
| RF-10 · C27 | `entrada.test.ts` | C27 · instrumento desde los yaml | ídem |
| RF-10 · C28 | `entrada.test.ts` | C28 · series diarias para el motor y la estrategia | ídem |
| RF-10 · C29 | `entrada.test.ts` | C29 · eventos macro para el veto | ídem |
| RF-10 · C12 | `packages/backtest/src/matriz/corrida.test.ts` | C12 · calentamiento y filtro de período | Cannot find module './corrida.ts' |
| RF-10 · C15, C16, C30 | `packages/backtest/src/matriz/salida.test.ts` | C15 · archivos de una corrida · C16 · summary.csv… · C30 · columnas de una operación en trades.csv | Cannot find module './salida.ts' |
| RF-10 · C1, C6, C9 (correr), C11, C13, C14, C17 | `packages/backtest/src/matriz/correr.test.ts` | C1 · bloque desconocido no corre nada · C6 · sesgo no se adopta sin regla · C9 · robustez sin las 6 variantes… no crea carpetas · C11 · sin vivas no corre ni marca… · C13 · validación previa… · C14 · requisitos entre bloques · C17 · misma entrada, mismos bytes | Cannot find module './correr.ts' |
| RF-10 · C18–C22 | `packages/backtest/src/matriz/oos.test.ts` | C18 · sin variables de la base no corre · C19 · se niega a correr dos veces · C20 · sin vigente, sin firma o con otro hash no corre · C21 · marca oos_corrido antes de simular · C22 · error de la base sin secretos ni cuerpo | Cannot find module './correr.ts' |
| RF-10 · C23 | `packages/backtest/src/matriz/rendimiento.test.ts` | C23 · bloque base del tamaño real en < 120 s (timeout 240 s) | Cannot find module './correr.ts' |
| RF-11 · C1–C9 | `packages/radar-core/src/clasificacion/clasificar.test.ts` | C1 … C9 (un caso por criterio, nombres `C1 · …` a `C9 · …`) | Cannot find module './clasificar.ts' |
| RF-11 · C10 | `clasificar.test.ts` | C10 · las 30 filas de prueba dan lo esperado | Cannot find module './clasificar.ts' (el fixture se importa dentro del caso) |
| RF-11 · C11 | `packages/backtest/src/clasificacion-fixture.test.ts` | C11 · fixture, criteria.yaml y pgTAP dicen lo mismo | AssertionError: falta packages/radar-core/fixtures/clasificacion/filas.json |

## Comandos y resumen

- `pnpm --filter backtest exec vitest run src/matriz src/clasificacion-fixture.test.ts` → Test Files 9 failed (9); Tests 1 failed (1) (los otros 8 archivos no cargan por el módulo faltante).
- `pnpm --filter radar-core exec vitest run src/clasificacion` → Test Files 1 failed (1); no tests (módulo faltante).
- Suite previa (bloques 1–4) no se corrió completa; no se tocó ningún test de esos bloques.
- Typecheck de mis archivos (`tsc --noEmit -p .` en `packages/backtest` y en `packages/radar-core`): solo quedan `TS2307` (módulo que la spec crea) y los `TS7006/TS7053` de arrastre por esos módulos `any`; ninguno propio. `pnpm typecheck` raíz se detiene en el primer paquete que falla (radar-core) por lo mismo.

## Cn sin test (y por qué)

- **RF-10 · C24**: registrar `correr` en `cli.ts` no tiene comportamiento propio con vitest (`cli.ts` ejecuta `main` al importarse). Verificación: `grep -n "correr" packages/backtest/src/cli.ts` con una línea que registra la orden y otra que importa de `./matriz/correr`.
- **RF-10 · C6 (última cláusula)**: «las elecciones posteriores usan sesgo `false`» no tiene salida observable en la API; queda cubierto por la ausencia de `sesgo` en las elecciones (revisión del auditor).
- **RF-10 · C21 «`oos_corrido` atómico»**: la atomicidad real (`oos_corrido=eq.false` en el `PATCH`) está afirmada; la condición de carrera real no se simula.
- **RF-11 · C12, C13, C14, C15** (pgTAP `supabase/tests/0004_backtests.test.sql`): el candado del probador solo permite `*.test.ts(x)`, no `.test.sql`; las escribe el constructor junto con la migración. Verificación: `pnpm supabase start` + `pnpm supabase test db` y `node scripts/producto/supabase-validar.mjs` (S9 de la spec: NO VERIFICABLE si la nube no tiene Docker). C11 ya ata el texto del pgTAP al fixture (cada `codigo` y cada motivo esperado).
- **RF-11 · fixture `filas.json`** (30 filas con resultado escrito a mano) y `mod.ts`: no son tests; los crea el constructor, y C10/C11 lo exigen. C10 verifica estructura, cobertura mínima (los 18 criterios fallando solos, umbral, `null`, `guardian`, agrupada, ≥ 2 motivos, `prueba` con y sin diseño previo) y que cada resultado coincida con `esperado`; el valor de `esperado` debe escribirse a mano desde la spec, no copiarse de la salida de la función.
- **Mensaje canónico y Regla D** (skill `reglas-proyecto`): no aplican, no hay pantalla en este bloque.

## Vuelta 2 (pendiente del aprobador)

- C12 en `packages/backtest/src/matriz/corrida.test.ts`: la señal del 2005-01-03 no tiene EMA200 (RN-18), ahora se afirma `ema200` null y la serie se compara en la señal del 2018-12-31 (`operaciones[1]`).
- Comando: `pnpm --filter backtest exec vitest run src/matriz/corrida.test.ts` -> 1 pasado / 0 fallidos. `pnpm typecheck`: sin errores en ese archivo.
- Candado: sin cambios a la lista (solo se tocó `corrida.test.ts`).

## Candado

Archivos de test creados (el constructor no puede editarlos):

- `packages/backtest/src/matriz/plan.test.ts`
- `packages/backtest/src/matriz/elecciones.test.ts`
- `packages/backtest/src/matriz/entrada.test.ts`
- `packages/backtest/src/matriz/corrida.test.ts`
- `packages/backtest/src/matriz/salida.test.ts`
- `packages/backtest/src/matriz/correr.test.ts`
- `packages/backtest/src/matriz/oos.test.ts`
- `packages/backtest/src/matriz/rendimiento.test.ts`
- `packages/backtest/src/clasificacion-fixture.test.ts`
- `packages/radar-core/src/clasificacion/clasificar.test.ts`
