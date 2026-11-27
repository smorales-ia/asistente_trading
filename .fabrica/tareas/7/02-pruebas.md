# Pruebas · tarea 7 · bloque 3/9 (RF-05, RF-06, RF-07)

## Cn → test → falla con
Todos fallan hoy porque los módulos que la spec crea no existen (`motor/*.ts`, `eventos/cargar.ts`,
`fixtures/casos/*.json`) o porque `mod.ts` aún no exporta la gestión: es la razón esperada en rojo. Ningún caso falla
por un typo ni por un mock mal armado.

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| RF-05 · C1–C7 | `packages/radar-core/src/motor/fills.test.ts` | «C1 · buy-stop tocado se llena al nivel» … «C7 · salida en la vela del llenado» | `Cannot find module './fills.ts'` |
| RF-05 · C8 | `.../motor/costos.test.ts` | «C8 · costo ida y vuelta en pt, pips y %», «C8 · el costo por lado en unidades de precio y nunca es negativo» | `Cannot find module './costos.ts'` |
| RF-05 · C9–C11 | `.../motor/financiacion.test.ts` | «C9 · triple viernes en índices», «C10 · …», «C11 · …» | `Cannot find module './financiacion.ts'` |
| RF-05 · C12–C14 | `.../motor/tamano.test.ts` | «C12 · pasos con floor», «C13 · salto por riesgo fuera de rango», «C14 · salto por margen sobre 25 % del capital libre» | `Cannot find module './tamano.ts'` |
| RF-05 · C15–C18 | `.../motor/escalera.test.ts` | «C15 · escalón por drawdown» … «C18 · semana a −3 % y topes» | `Cannot find module './escalera.ts'` |
| RF-05 · C19–C23 | `.../motor/portafolio.test.ts` | «C19 · máximo 3 posiciones» … «C23 · BTC solo largos» | `Cannot find module './portafolio.ts'` |
| RF-05 · C24–C28 (+ C13, C14 y C23 en la simulación) | `.../motor/simular.test.ts` | «C24 · R neto con costos y financiación» … «C28 · calendario único ordenado por hora UTC» | `Cannot find module '/packages/radar-core/src/motor/gestion.ts'` (el `vi.mock` de C25) |
| RF-05 · C29–C30 | `.../motor/casos.test.ts` | «C29 · casos construidos con resultado conocido», «C30 · sin mirar el futuro» | `Cannot find module '../../fixtures/casos/e1.json'` |
| RF-06 · C1–C15 | `.../motor/gestion.test.ts` | «C1 · las cuatro variantes de RN-09 desde mod.ts» … «C15 · 1R se mide con distanciaR desde el llenado» | `TypeError: gestionarPosicion is not a function` (mod.ts aún no la exporta; C1: `expected 'undefined' to be 'function'`) |
| RF-06 · C16–C19 | `.../motor/gestion-simular.test.ts` | «C16 · la simulación aplica la variante declarada» … «C19 · una sola regla del día 15 en el bloque» | `Cannot find module './gestion.ts'` |
| RF-07 · C1–C6 | `.../motor/vetos.test.ts` | «C1 · veta el día previo y el día del evento» … «C6 · el 2 % al colocar la orden» | `Cannot find module './vetos.ts'` |
| RF-07 · C7–C11 | `.../motor/vetos-simular.test.ts` | «C7 · la señal del día previo a FOMC no entra» … «C11 · el viernes al cierre nunca supera 2 %» | `Cannot find module './simular.ts'` |
| RF-07 · C12 | `.../motor/casos.test.ts` | el mismo «C29» ya pasa al motor `vetoMacro` true, `eventosMacro` [], 24 y 2 | ídem C29 |
| RF-07 · C13–C14 | `packages/backtest/src/eventos/cargar.test.ts` | «C13 · carga los eventos macro y falla nombrando el archivo», «C14 · opciones de los vetos desde params.yaml» | `Cannot find module './cargar.ts'` |

## Comando y resultado
`pnpm exec vitest run packages/radar-core/src/motor packages/backtest/src/eventos/cargar.test.ts` → 13 archivos fallidos
(13 de 13), 15 casos fallidos de `gestion.test.ts` que sí llegan a ejecutarse (15 de 15, `gestionarPosicion is not a function`);
0 pasados. Los otros 12 archivos caen en el import del módulo que la spec crea.

`pnpm typecheck`: solo quedan errores `TS2307` (módulo inexistente, 28) y su cascada `TS7006` («parámetro implícitamente
`any`», en callbacks sobre `simular`, que no resuelve aún). No hay errores de tipos propios de los tests: desaparecen al existir los módulos.

## Contrato de API que fijan los tests (la spec de RF-05 no nombra estas funciones; RF-06 y RF-07 sí las suyas)
- `fills.ts`: `llenarOrdenStop(direccion, nivel, vela) → { precio, tramo } | null` y
  `resolverSalida(direccion, stop, objetivo, vela, desdeTramo) → { precio, motivo: 'stop' | 'objetivo', tramo } | null`;
  `Tramo` = 0 (open/gap) · 1 (O→H) · 2 (H→L) · 3 (L→C). Tras un llenado en el tramo t se mira desde t + 1.
- `costos.ts`: `costoPorLadoPrecio(costo, precio)` y `costoOperacionUsd({ costo, valorPorPaso, pasos, precioEntrada, precioSalida })`.
- `financiacion.ts`: `financiacionUsd({ clase, nocional, tasaPct, llenadoUtc, salidaUtc })` (tasa en % anual, como `instruments.yaml`).
- `tamano.ts`: `calcularTamano({ capital, riesgoPct, distancia, valorPorPaso, precio, margenPct, margenUsadoUsd })` →
  `{ ejecutable, motivo?, pasos, riesgoUsd, riesgoRealPct, nocional, margenUsd }` (porcentajes como número: 1 = 1 %).
- `escalera.ts`: `crearEscalera(capitalInicial)` con `registrarCierre({ tiempoCierreUtc, resultadoUsd, rNeto })`,
  `registrarLlenado(tiempoUtc)`, `riesgoPct()`, `evaluarEntrada(tiempoUtc) → { permitida: true } | { permitida: false, motivo }`,
  `capitalCerrado()`. «Cerradas desde que se entró al escalón» (C16) = las posteriores a la que lo hizo entrar.
- `portafolio.ts`: `evaluarPortafolio({ capital, posiciones, nueva, riesgoMaxFinDeSemanaPct? }) → { ok: true } | { ok: false, motivo }`
  con posiciones `{ instrumento, direccion, riesgoPct, nocional }`.
- `simular.ts`: `simular({ capitalInicial, activos: [{ instrumento, velas, senal: (velasCerradas) => Senal | null, ema50?, atr14? }],
  varianteGestion?, vetoMacro, eventosMacro, horasPreviasVeto, riesgoMaxFinDeSemanaPct }) → { operaciones, abiertas, saltadas, rechazadas }`.
  `operaciones[]` = `{ activo, llenado, salida, precioLlenado, precioSalida, exit_reason, motivo, pasos, resultado_usd, costos_usd,
  financiacion_usd, riesgo_usd, r_neto }`; `abiertas[]` = `{ activo, llenado, precioLlenado, pasos, riesgo_usd }`;
  `saltadas[]` (solo `riesgo_fuera_de_rango` y `margen`) y `rechazadas[]` (todo lo demás: `orden_vencida`, `viernes`,
  `veto_macro`, `sin_corto`, `cluster_*`, `escalera_*`, etc.) = `{ activo, tiempoCierreUtc, motivo }`, disjuntas.
  Las cuatro opciones de RF-07 son obligatorias en la configuración. `gestionarPosicion` la llama `simular.ts` por el
  binding de `./gestion.ts` (el test la espía con `vi.mock` que deja pasar al original).
- `cargar.ts` (backtest): `cargarEventosMacro(dir, eventos)` y `opcionesVetos(params, vetoMacro, dir)`, **síncronas**.
- Fixtures `fixtures/casos/e1|e2|e3.json`: `{ estrategia, casos: [{ nombre, tipo, instrumento, capitalInicial, velas, senal,
  esperado }] }` con los tipos `gap`, `misma_vela`, `financiacion_triple`, `saltado_por_tamano`, `salida_por_tiempo`;
  `esperado` = `{ saltada: motivo }` o `{ llenado, precioLlenado, salida, precioSalida, exit_reason, r_neto }`.
  En E3 `senal.salidaMaxVelas` = 15 y en E1/E2 `senal.salidaEma50` = true (E3 false).
- Cada operación lleva a la vez `exit_reason` (§7.5: `tp`, `t15`, `t25`, `t15v`…) y `motivo` (el de `gestionarPosicion`:
  `objetivo`, `tiempo_dia_15`…): reconcilia RF-05 C24/C26 (`tp`, `t15`) con RF-06 C19 (`tiempo_dia_15`).

## Conflicto entre specs (a la vista del aprobador)
- RF-05 C25 pone el swap de un día (0,8753424) en `swapAcumuladoPrecio[0]` (vela del llenado) y RF-06 C17 lo pone en el
  índice 1 («un día de financiación» al cierre de la vela siguiente al llenado; BE = 100,3). No se pueden cumplir las dos.
  Los tests fijan la de RF-06 C17 (resultado de punta a punta: stop 100,3 y R neto −0,02) y C25 solo exige que 0,8753424
  esté en la serie y que su largo sea el de las velas.

## Cn sin test de Vitest (comandos de la spec)
- RF-05 · C31, RF-06 · C20 y RF-07 · C15: `grep` de pureza (sin `Date.now`, `Math.random`, `process.env`, `new Date()` ni
  `node:`/`npm:`/`jsr:`) y `pnpm deno:check`; no son vitest, los corre el auditor sobre la rama.
- RF-05 · C29: las comprobaciones que dependen del contenido de los fixtures (≥ 5 casos, 5 tipos, sin viernes, resultado)
  están dentro del test; los JSON los escribe el constructor (no son `.test.ts`).
- RF-07 · C12: lo cubre «C29» de `casos.test.ts`, que ya pasa las cuatro opciones; el comando
  `pnpm --filter radar-core exec vitest run src/motor/casos.test.ts` debe dar código 0.

## Candado (archivos de test creados; el constructor no los edita)
- `packages/radar-core/src/motor/fills.test.ts`
- `packages/radar-core/src/motor/costos.test.ts`
- `packages/radar-core/src/motor/financiacion.test.ts`
- `packages/radar-core/src/motor/tamano.test.ts`
- `packages/radar-core/src/motor/escalera.test.ts`
- `packages/radar-core/src/motor/portafolio.test.ts`
- `packages/radar-core/src/motor/simular.test.ts`
- `packages/radar-core/src/motor/casos.test.ts`
- `packages/radar-core/src/motor/gestion.test.ts`
- `packages/radar-core/src/motor/gestion-simular.test.ts`
- `packages/radar-core/src/motor/vetos.test.ts`
- `packages/radar-core/src/motor/vetos-simular.test.ts`
- `packages/backtest/src/eventos/cargar.test.ts`

## Vuelta 2 · correcciones de tests (pendientes del aprobador)
- `simular.test.ts`: `beforeEach(() => { espia.mockClear() })` con llaves (el espía devuelto se tomaba como limpieza).
- `escalera.test.ts`: `conCapital` cierra el viernes 2025-03-07 (semana anterior a la entrada del 12-mar, mismo mes); aserciones intactas.
- Comando: `pnpm exec vitest run packages/radar-core/src/motor/simular.test.ts packages/radar-core/src/motor/escalera.test.ts` → 2 archivos, 12 pasados, 0 fallidos. `pnpm typecheck`: sin errores en esos archivos.
- Candado: los mismos dos archivos.
