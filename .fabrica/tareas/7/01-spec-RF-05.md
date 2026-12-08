# Spec · tarea 7 · RF-05 Motor de simulación (bloque 3 de la tanda)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 · **Bloque:** 3 (motor) con RF-06 y RF-07

## 1. Objetivo
Construir en `packages/radar-core/src/motor/` el motor que convierte una señal ya decidida en una operación simulada:
llenado de la orden, salida por stop, objetivo o tiempo, costos, financiación, tamaño en pasos reales, escalera de
riesgo por drawdown y límites del portafolio sobre un calendario único. Es el código que después usa el radar (Spec
§1.5 regla 2): lo que aquí se calcula es lo que se opera. Lo prueban casos construidos a mano con resultado conocido.

## 2. Contexto (fuentes)
- Spec §3.3 **RF-05** (requisito y «Listo cuando») · Spec §3.4 bloque 3 · Spec §3.5 (la Tanda 2 importa el motor).
- Reglas de trading que el motor aplica (Spec §5.1): **RN-01** capital · **RN-02** escalera · **RN-03** tamaño ·
  **RN-04** posiciones y clústeres · **RN-06** entrada · **RN-08** objetivo · **RN-10** salidas por tiempo · **RN-14**
  dirección · **RN-15** costos · **RN-16** financiación. Spec §5.2 **RN-22** (salida por tiempo de E3: 15 velas).
  Spec §5.6 **RN-32** (stop con gap: R real). Spec §5.8 (mirar el futuro, costos, financiación, tamaño, portafolio).
- Spec §7.5: valores de `exit_reason` de las operaciones (`stop`, `tp`, `be`, `trail`, `t15`, `t25`, `ema50`, `veto`);
  RF-10 escribe `trades.csv` con esas columnas y RF-14 las copia tal cual.
- Spec §10 **RNF-02** (determinismo, sin `Date.now()`) · Spec §11 **RT-01** (`radar-core` sin `node:*`/`npm:*`/`jsr:*`,
  imports relativos con `.ts`, `deno check` sobre `src/mod.ts`) · Spec §2.3 **DE-02** y **DE-12** (TypeScript; tests con
  fixtures, sin red) · ADR-002.
- Respuestas del issue, «Motor (RF-05, RF-09)»: casos construidos con resultado conocido, escritos a mano en el fixture;
  nadie revisa gráficos. Y «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que no
  cambia ninguna regla de trading) y déjalo en los pendientes del PR».
- Specs hermanas del bloque y de la tanda (lo que dejan a RF-05 con `→ #7 RF-05`, todo en el SÍ de abajo):
  - RF-06 (`gestion.ts`, mismo bloque): `gestionarPosicion` resuelve, desde la vela siguiente a la del llenado, el
    toque de stop y objetivo con `fills.ts`, las salidas al cierre de RN-10 (`tiempo_15`, `tiempo_25`) y de RN-11
    (`ema50`), el BE y el trailing; recibe `costoIdaVueltaPrecio` y `swapAcumuladoPrecio` ya calculados por RF-05. Deja
    a RF-05 `fills.ts`, costos, financiación, R neto, el lazo de simulación y `portafolio.ts`.
  - RF-07 (`vetos.ts`, mismo bloque): se engancha en `simular.ts`, `portafolio.ts` y `tipos.ts`; usa `clase` del
    instrumento ∈ `indice`, `oro`, `plata`, `forex`, `cripto`.
  - RF-09 (bloque 4): `Senal = { estrategia, indice, tiempoCierreUtc, direccion, nivel, stop, objetivo, salidaEma50,
    salidaMaxVelas }`; deja a `simular.ts` la salida de 15 velas de E3 (`salidaMaxVelas`) y puede agregar velas de
    calentamiento a los fixtures de RF-05 sin cambiar `senal` ni el resultado esperado.
  - RF-08 (bloque 4): lee de cada operación `llenado`, `salida`, `resultado_usd`, `r_neto`, `costos_usd`,
    `financiacion_usd`, `riesgo_usd`, y de las saltadas su `motivo` (`riesgo_fuera_de_rango`, `margen`).
- `factory.config.json` → `riesgo.reglas_proyecto`: `packages/radar-core/src/motor/**` es **medio** (excepto tests).
- Mapa de la Spec: RF-05 sin ⚠. Skills de proyecto: `stack-app` §Paquetes (radar-core puro, tests co-ubicados),
  `reglas-proyecto` §Decisiones (§1.5). Fuente del requisito en esta tanda con llave: la Spec (el plan
  `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` dice «Norma: la Spec … si algo choca, manda la Spec»).
- Código actual (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `radar-core` y `src/mod.ts` los
  crea RF-01 en el bloque 1. Nada de RF-05 está hecho.

## 3. Alcance
**SÍ**
- `tipos.ts`: `Vela = { tiempoCierreUtc, open, high, low, close, cierreDiario }` (los mismos nombres que RF-06 y
  RF-09); la señal con la forma de RF-09; `Instrumento = { id, clase, permiteCorto, valorPorPaso, costo: { valor,
  unidad: 'pt' | 'usd' | 'pips' | 'pct' }, tasaLargo, tasaCorto, margenPct, clusters: { largo: string[], corto:
  string[] }, usd: { largo, corto } }` con `clase` ∈ `indice`, `oro`, `plata`, `forex`, `cripto` y `usd.*` ∈ `contra`,
  `favor`, `null`; la operación cerrada y la saltada o rechazada con su `motivo`.
- `fills.ts` (RN-06): orden stop válida solo durante la vela siguiente a la de señal; llenado al nivel, o al open si el
  open ya pasó el nivel; sin toque, la orden vence sin operación. Recorrido intravela declarado O→H→L→C: cada orden
  (entrada, stop, objetivo) se ejecuta en el primer tramo que cruza su nivel; si el open ya lo pasó, al open (stop) o
  al nivel (objetivo, S3). En la vela del llenado, el stop y el objetivo se miran en los tramos que siguen al llenado.
- Salida por stop con gap al open y R real (RN-32); salida por objetivo (precio fijo de la señal, RN-08).
- `simular.ts` usa `gestionarPosicion` de `gestion.ts` (RF-06) para la vida de la posición desde la vela siguiente a la
  del llenado, con `entrada` = precio de llenado, la variante pedida (los casos de RF-05 corren con `sin_be`) y las
  series `ema50` y `atr14` que recibe la simulación (si no se le pasan, `null` y sin salida EMA50); le calcula
  `costoIdaVueltaPrecio` y `swapAcumuladoPrecio` en unidades de precio.
- En E3 (`salidaMaxVelas` = 15), 15 velas sin objetivo → cierre de la vela 15 (RN-22), junto con RN-10 de RF-06 (S13).
- `exit_reason` de cada operación con los valores de Spec §7.5: `stop`, `tp`, `be`, `trail`, `t15`, `t25`, `ema50`; la
  salida de 15 velas de E3, `t15v` (S17).
- `costos.ts` (RN-15): medio spread + slippage por instrumento (valor alto del rango, dato del instrumento), en
  `pt`, `usd`, `pips` o `pct` del nocional, cobrado en la entrada y en la salida.
- `financiacion.ts` (RN-16): nocional × tasa / 365 × días, con día triple el viernes en índices y el miércoles en oro,
  plata y forex; tasa negativa = abono; tasa 0 = sin cargo.
- `tamano.ts` (RN-03): `pasos = floor(riesgo ÷ (distancia × valor_por_paso))`; operación saltada si el riesgo real queda
  fuera del rango ejecutable o si el margen supera 25 % del capital libre; queda contada como saltada con motivo.
- `escalera.ts` (RN-02): escalón por drawdown, subida de escalón, rachas de pérdidas, semana a −3 % y topes de 2
  entradas por día y 4 por semana.
- `portafolio.ts` (RN-04, RN-14): máximo 3 posiciones; 1 por clúster en la misma dirección (clústeres de RN-04); riesgo
  abierto + nueva ≤ 3 %; riesgo neto en dirección USD ≤ 2 %; margen usado ≤ 30 % y nocional total ≤ 3× el capital;
  corto en un activo sin `permiteCorto` no se opera; calendario único de los activos ordenado por hora UTC.
- Operación cerrada con `llenado`, `salida`, `precioLlenado`, `precioSalida`, `exit_reason`, `pasos`, `resultado_usd`
  (neto de costos y financiación), `costos_usd`, `financiacion_usd`, `riesgo_usd` (1R en USD) y `r_neto` =
  `resultado_usd` ÷ `riesgo_usd`; una posición sin salida al acabar las velas queda en `abiertas` (S18).
- Casos construidos en `packages/radar-core/fixtures/casos/` (≥ 5 por estrategia, con los 5 tipos que pide RF-05) y su
  test; test de propiedad «sin mirar el futuro».
- Exportar el motor desde `packages/radar-core/src/mod.ts`.

**NO**
- Crear o cambiar `gestion.ts`: variantes `sin_be`, `be_1r`, `be_1_5r`, `trailing_2atr_tras_1r`, BE, trailing, salida
  EMA50 y las salidas al cierre del día 15 y 25 (→ #7 RF-06, mismo bloque 3 · Spec §3.3 RF-06; en su §3 SÍ).
  `simular.ts` la llama y traduce su `motivo`; no escribe una segunda copia de RN-10.
- Veto macro (24 h antes de FOMC, CPI, NFP), viernes sin entradas en índices y oro, y riesgo ≤ 2 % cruzando fin de
  semana (→ #7 RF-07, mismo bloque 3 · Spec §3.3 RF-07 · RN-12 · RN-13).
- Las reglas que deciden la señal de E1, E2, E3 (tendencia, tramo, RSI, Bollinger, stop por tramo o ATR, tope de stop
  RN-07) y la comprobación de que las velas de cada caso disparan la señal de su estrategia (→ #7 RF-09, bloque 4 ·
  Spec §3.3 RF-09 «Los casos construidos de RF-05 de cada estrategia»).
- Indicadores (→ #7 RF-01) · lectura de `params.yaml` o `instruments.yaml` y `canonicalHash` (→ #7 RF-02) · métricas,
  Monte Carlo y estadística (→ #7 RF-08) · matriz de corridas, `trades.csv` y CLI `pnpm backtest correr` (→ #7 RF-10):
  todos Spec §3.3.
- Reducción del 50 % el viernes por evento lunes o martes (RN-12, Fase 3) y reglas del guardián Fase 3 (RN-33).
- Leer archivos, red, `process.env` o la hora del sistema desde `src/motor/` (RT-01, RNF-02). Ninguna dependencia nueva.
- Tocar `packages/backtest/config/**` (incluida una columna `clase` o `clusters` por activo: P7), `supabase/**`,
  `apps/**` o `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/tipos.ts` | crear | vela, señal, instrumento, orden, operación, abierta, saltada o rechazada con `motivo` |
| `packages/radar-core/src/motor/fills.ts` | crear | llenado de la orden stop y recorrido O→H→L→C (RN-06, RN-32) |
| `packages/radar-core/src/motor/fills.test.ts` | crear | C1–C7 |
| `packages/radar-core/src/motor/costos.ts` | crear | costo por lado en `pt`, `usd`, `pips` o `pct` (RN-15) |
| `packages/radar-core/src/motor/costos.test.ts` | crear | C8 |
| `packages/radar-core/src/motor/financiacion.ts` | crear | cargo diario con día triple (RN-16) |
| `packages/radar-core/src/motor/financiacion.test.ts` | crear | C9–C11 |
| `packages/radar-core/src/motor/tamano.ts` | crear | pasos, salto por riesgo y por margen (RN-03) |
| `packages/radar-core/src/motor/tamano.test.ts` | crear | C12–C14 |
| `packages/radar-core/src/motor/escalera.ts` | crear | escalón por drawdown, rachas, semana, topes (RN-02) |
| `packages/radar-core/src/motor/escalera.test.ts` | crear | C15–C18 |
| `packages/radar-core/src/motor/portafolio.ts` | crear | límites de RN-04, RN-14 y calendario único |
| `packages/radar-core/src/motor/portafolio.test.ts` | crear | C19–C23 |
| `packages/radar-core/src/motor/simular.ts` | crear | bucle señal → orden → llenado → `gestionarPosicion` → salida, 15 velas de E3, `exit_reason`, R neto |
| `packages/radar-core/src/motor/simular.test.ts` | crear | C24–C28 |
| `packages/radar-core/src/motor/casos.test.ts` | crear | C29–C30 (corre los fixtures) |
| `packages/radar-core/fixtures/casos/e1.json` | crear | ≥ 5 casos E1 con resultado esperado escrito a mano |
| `packages/radar-core/fixtures/casos/e2.json` | crear | ≥ 5 casos E2 con resultado esperado escrito a mano |
| `packages/radar-core/fixtures/casos/e3.json` | crear | ≥ 5 casos E3 con resultado esperado escrito a mano |
| `packages/radar-core/src/mod.ts` | modificar | exportar el motor (el archivo lo crea RF-01, bloque 1) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

Convenciones de los ejemplos: velas diarias con `tiempoCierreUtc` = cierre de sesión en UTC y `cierreDiario = true`
salvo que se diga otra cosa; «vela i» = la de la señal; precios, fechas y capital inventados; costo 0 y tasa 0 donde el
criterio no da otro valor; tolerancia 1e-6 en toda cifra.

**Del cambio**

*Llenados (RN-06, RN-32, RF-05 `fills.ts`)*
- **C1** · Dado una señal larga al cierre de la vela i con nivel de entrada 100,0 y la vela i+1 con O 99,5 · H 101,0 ·
  L 99,0 · C 100,5 · Cuando el motor procesa la vela i+1 · Entonces la operación se llena con el `tiempoCierreUtc` de
  la vela i+1 y precio 100,0
  · **Verifica:** `packages/radar-core/src/motor/fills.test.ts` › «C1 · buy-stop tocado se llena al nivel»
- **C2** · Dado una señal larga con nivel 100,0 y la vela i+1 con O 100,8 · H 102,0 · L 100,2 · C 101,5; y una señal
  corta con nivel 50,0 y la vela i+1 con O 49,6 · H 49,9 · L 48,0 · C 48,5 · Cuando el motor procesa la vela i+1 ·
  Entonces la larga se llena a 100,8 y la corta a 49,6 (open con gap)
  · **Verifica:** `packages/radar-core/src/motor/fills.test.ts` › «C2 · gap llena al open»
- **C3** · Dado una señal larga con nivel 100,0, la vela i+1 con H 99,9 y la vela i+2 con H 105,0 · Cuando el motor
  procesa las velas i+1 e i+2 · Entonces no hay operación: la orden vence al cierre de la vela i+1 con motivo
  `orden_vencida` y la vela i+2 no la llena
  · **Verifica:** `packages/radar-core/src/motor/fills.test.ts` › «C3 · orden válida una sola vela»
- **C4** · Dado una posición larga llenada a 100,0 con stop 98,0 y objetivo 104,0, y una vela posterior con O 101,0 ·
  H 104,5 · L 97,5 · C 99,0 · Cuando el motor procesa esa vela · Entonces la salida es a 104,0 con `exit_reason` `tp`
  (el tramo O→H cruza el objetivo antes que el tramo H→L cruce el stop)
  · **Verifica:** `packages/radar-core/src/motor/fills.test.ts` › «C4 · misma vela larga: O→H→L→C da objetivo»
- **C5** · Dado una posición corta llenada a 100,0 con stop 102,0 y objetivo 96,0, y una vela posterior con O 99,0 ·
  H 102,5 · L 95,5 · C 97,0 · Cuando el motor procesa esa vela · Entonces la salida es a 102,0 con `exit_reason` `stop`
  · **Verifica:** `packages/radar-core/src/motor/fills.test.ts` › «C5 · misma vela corta: O→H→L→C da stop»
- **C6** · Dado una posición larga llenada a 100,0 con stop 98,0 y objetivo 104,0 · Cuando la vela siguiente abre a
  96,5 (y en otro caso, abre a 105,0) · Entonces sale a 96,5 con `exit_reason` `stop` y R calculado con 96,5 (RN-32);
  en el otro caso sale a 104,0 con `exit_reason` `tp` (supuesto S3)
  · **Verifica:** `packages/radar-core/src/motor/fills.test.ts` › «C6 · gap en la salida»
- **C7** · Dado una señal larga con nivel 100,0, stop 98,0 y objetivo 104,0, y la vela i+1 con O 99,5 · H 101,0 ·
  L 97,5 · C 98,5; y una señal corta con nivel 50,0, stop 51,0 y objetivo 48,0, y la vela i+1 con O 50,2 · H 50,4 ·
  L 49,5 · C 51,2 · Cuando el motor procesa la vela i+1 · Entonces la larga se llena a 100,0 (tramo O→H) y sale en la
  misma vela a 98,0 con `exit_reason` `stop` (tramo H→L); la corta se llena a 50,0 (tramo H→L) y sale en la misma vela a
  51,0 con `exit_reason` `stop` (tramo L→C) (supuesto S2)
  · **Verifica:** `packages/radar-core/src/motor/fills.test.ts` › «C7 · salida en la vela del llenado»

*Costos (RN-15, RF-05 `costos.ts`)*
- **C8** · Dado (a) un instrumento con costo `{ valor: 1,0, unidad: pt }`, `valorPorPaso` 0,01 y 250 pasos; (b) uno con
  `{ valor: 1,4, unidad: pips }`, `valorPorPaso` 1 y 10.000 pasos; (c) uno con `{ valor: 0,15, unidad: pct }`,
  `valorPorPaso` 1, 0,01 pasos, entrada 50.000 y salida 52.000 · Cuando se calcula el costo de cada operación ·
  Entonces (a) cuesta 5,0 USD (2 lados × 1,0 × 250 × 0,01), (b) 2,8 USD (2 lados × 0,00014 × 10.000 × 1) y (c)
  1,53 USD (0,0015 × 500 + 0,0015 × 520) (supuesto S4)
  · **Verifica:** `packages/radar-core/src/motor/costos.test.ts` › «C8 · costo ida y vuelta en pt, pips y %»

*Financiación (RN-16, RF-05 `financiacion.ts`)*
- **C9** · Dado un índice largo con nocional 10.000 USD y tasa 6,39 %, llenado el lunes 2025-03-03 y salida el lunes
  2025-03-10 · Cuando se calcula la financiación · Entonces es 12,254795 USD (cierres lun–jue × 1 y viernes × 3 = 7 días)
  · **Verifica:** `packages/radar-core/src/motor/financiacion.test.ts` › «C9 · triple viernes en índices»
- **C10** · Dado llenado el martes 2025-03-04 y salida el jueves 2025-03-06, nocional 10.000 USD · Cuando se calcula
  para oro largo con tasa 6 %, para plata larga con tasa 6 % y para un índice largo con tasa 6,39 % · Entonces oro =
  6,575342 USD (martes × 1 + miércoles × 3 = 4 días), plata = 6,575342 USD (supuesto S19) e índice = 3,501370 USD (2 días)
  · **Verifica:** `packages/radar-core/src/motor/financiacion.test.ts` › «C10 · triple miércoles en oro, plata y forex»
- **C11** · Dado un índice corto con tasa −1,39 % y nocional 10.000 USD llenado el martes 2025-03-04 y cerrado el
  miércoles 2025-03-05; un instrumento con tasa 0; y una operación llenada y cerrada el mismo día · Cuando se calcula la
  financiación · Entonces la primera es −0,380822 USD (abono), la segunda 0 y la tercera 0 (supuesto S5)
  · **Verifica:** `packages/radar-core/src/motor/financiacion.test.ts` › «C11 · tasa negativa, cero y mismo día»

*Tamaño (RN-03, RF-05 `tamano.ts`)*
- **C12** · Dado capital 5.000 USD, escalón 1 % (50 USD) y `valorPorPaso` 0,01 USD por punto · Cuando la distancia
  entrada–stop es 20 puntos y, en otro caso, 30 puntos · Entonces resultan 250 pasos (riesgo 50 USD = 1,0 %) y 166
  pasos (riesgo 49,8 USD = 0,996 %), ambos ejecutables; y con escalón 0,5 % (25 USD) y 20 puntos resultan 125 pasos
  (0,5 %), ejecutable (supuesto S6)
  · **Verifica:** `packages/radar-core/src/motor/tamano.test.ts` › «C12 · pasos con floor»
- **C13** · Dado capital 5.000 USD y `valorPorPaso` 0,1 USD por USD de precio · Cuando, con escalón 1 %, la distancia es
  300 (1 paso, riesgo 0,6 %) o 600 (0 pasos), y, con escalón 0,5 %, la distancia es 150 (1 paso, riesgo 0,3 %, bajo el
  0,35 % = 70 % de 0,5 %) · Entonces las tres quedan saltadas con motivo `riesgo_fuera_de_rango`, no generan operación y
  suman 3 a las saltadas por tamaño (supuesto S6)
  · **Verifica:** `packages/radar-core/src/motor/tamano.test.ts` › «C13 · salto por riesgo fuera de rango»
- **C14** · Dado capital 5.000 USD sin posiciones abiertas y una operación de nocional 12.500 USD · Cuando el
  `margenPct` del instrumento es 5 % (margen 625 = 12,5 %) y, en otro caso, 20 % (margen 2.500 = 50 %) · Entonces la
  primera es ejecutable y la segunda queda saltada con motivo `margen`
  · **Verifica:** `packages/radar-core/src/motor/tamano.test.ts` › «C14 · salto por margen sobre 25 % del capital libre»

*Escalera (RN-02, RF-05 `escalera.ts`)*
- **C15** · Dado un pico de capital cerrado de 5.000 USD · Cuando el capital cerrado es 4.850 (DD 3 %), 4.800 (4 %),
  4.750 (5 %), 4.650 (7 %), 4.550 (9 %) y 4.500 (10 %) · Entonces el riesgo por operación es 1 %, 0,75 %, 0,75 %,
  0,5 %, 0,5 % y 0 %; con DD 7 % y 9 % toda entrada del mismo mes calendario UTC queda rechazada con motivo
  `escalera_sin_entradas_mes`; con DD 10 % toda entrada posterior queda rechazada con motivo `escalera_revision`
  (supuestos S7 y S8)
  · **Verifica:** `packages/radar-core/src/motor/escalera.test.ts` › «C15 · escalón por drawdown»
- **C16** · Dado el escalón 0,75 % alcanzado con DD 5 % · Cuando el DD vuelve a 3,9 % con 5 operaciones cerradas desde
  que se entró al escalón (y, en otro caso, con 4) · Entonces el riesgo vuelve a 1 % (con 4, sigue en 0,75 %)
  · **Verifica:** `packages/radar-core/src/motor/escalera.test.ts` › «C16 · subir escalón con ≥ 5 cerradas»
- **C17** · Dado DD 0 % · Cuando se cierran 3 pérdidas seguidas (R neto < 0) · Entonces el riesgo es 0,5 % hasta que
  se cierren 2 ganancias seguidas (R neto > 0); y Cuando se cierran 5 pérdidas seguidas, la 5.ª el 2025-03-05, Entonces
  toda entrada con llenado antes del 2025-03-12 queda rechazada con motivo `pausa_semana` (supuesto S7)
  · **Verifica:** `packages/radar-core/src/motor/escalera.test.ts` › «C17 · rachas de pérdidas»
- **C18** · Dado capital 5.000 USD al lunes 2025-03-03 y operaciones cerradas esa semana por −160 USD (−3,2 %) · Cuando
  llega una señal el jueves 2025-03-06 · Entonces queda rechazada con motivo `semana_menos_3`; y Dado 2 entradas
  llenadas el mismo día UTC (o 4 en la misma semana lunes–domingo UTC), Cuando llega la siguiente señal ese día (o esa
  semana), Entonces queda rechazada con motivo `tope_diario` (o `tope_semanal`) (supuesto S14)
  · **Verifica:** `packages/radar-core/src/motor/escalera.test.ts` › «C18 · semana a −3 % y topes»

*Portafolio (RN-04, RN-14, RF-05 `portafolio.ts`)*
- **C19** · Dado 3 posiciones abiertas en BE (riesgo 0) en instrumentos de prueba sin clúster ni dirección USD · Cuando
  llega una 4.ª señal en otro instrumento de prueba · Entonces queda rechazada con motivo `max_posiciones`
  · **Verifica:** `packages/radar-core/src/motor/portafolio.test.ts` › «C19 · máximo 3 posiciones»
- **C20** · Dado los instrumentos S&P, Nasdaq, EUR/USD y oro con los clústeres y la dirección USD de S9 y S11, y una
  posición larga abierta en S&P con riesgo 1 % · Cuando llegan, por separado, señales Nasdaq largo, EUR/USD largo,
  Nasdaq corto y EUR/USD corto, cada una con riesgo real 1 % · Entonces Nasdaq largo queda rechazado
  (`cluster_risk_on`), EUR/USD largo rechazado (`cluster_anti_usd`), y Nasdaq corto y EUR/USD corto aceptados; y Dado
  EUR/USD largo abierto, oro largo queda rechazado (`cluster_anti_usd`) (supuesto S9)
  · **Verifica:** `packages/radar-core/src/motor/portafolio.test.ts` › «C20 · un clúster por dirección»
- **C21** · Dado capital 5.000 USD e instrumentos de prueba sin clúster ni dirección USD, con dos posiciones de riesgo
  1,1 % y 1,0 % (riesgo abierto 2,1 % con el stop actual) · Cuando llega una señal con riesgo real 0,9 % · Entonces queda
  rechazada con motivo `riesgo_abierto` (2,1 % + 1 % > 3 %); y Dado una posición en BE y otra con riesgo 1 %, la misma
  señal queda aceptada (supuesto S10)
  · **Verifica:** `packages/radar-core/src/motor/portafolio.test.ts` › «C21 · riesgo abierto + nueva ≤ 3 %»
- **C22** · Dado capital 5.000 USD, EUR/USD corto (riesgo 1 %) y oro corto (riesgo 1 %) abiertos · Cuando llega una
  señal Nasdaq corto con riesgo real 0,9 % · Entonces queda rechazada con motivo `riesgo_usd` (riesgo neto a favor del
  USD 1 % + 1 % + max(1 %, 0,9 %) = 3 % > 2 %); y Dado instrumentos de prueba sin clúster ni dirección USD y una
  posición abierta en BE de nocional 12.500 USD con `margenPct` 10 % (margen 1.250), una señal con riesgo real 1 %,
  nocional 5.000 USD y `margenPct` 2 % (margen 100; usado 1.350 ≤ 1.500) queda rechazada con motivo `nocional`
  (17.500 > 15.000 = 3 × 5.000) y una con riesgo real 1 %, nocional 2.000 USD y `margenPct` 20 % (margen 400; usado
  1.650 > 1.500 = 30 %) queda rechazada con motivo `margen_portafolio` (supuesto S11)
  · **Verifica:** `packages/radar-core/src/motor/portafolio.test.ts` › «C22 · USD neto, nocional y margen»
- **C23** · Dado una señal corta en un instrumento con `permiteCorto = false` · Cuando el motor la procesa · Entonces
  no se coloca orden y queda rechazada con motivo `sin_corto` (RN-14)
  · **Verifica:** `packages/radar-core/src/motor/portafolio.test.ts` › «C23 · BTC solo largos»

*Simulación y calendario (RF-05 `simular.ts` y `portafolio.ts`)*
- **C24** · Dado capital 5.000 USD, escalón 1 %, un índice con `valorPorPaso` 0,01, `margenPct` 5 %, costo
  `{ valor: 1,0, unidad: pt }` y tasa larga 6,39 %, y una señal larga con nivel 5.000, stop 4.980 y objetivo 5.040,
  llenada el martes 2025-03-04 a 5.000 y que toca el objetivo el miércoles 2025-03-05 · Cuando el motor simula ·
  Entonces la operación trae `pasos` 250, `precioSalida` 5.040, `exit_reason` `tp`, `costos_usd` 5,0,
  `financiacion_usd` 2,188356 (nocional 12.500 × 6,39 % / 365 × 1), `riesgo_usd` 50, `resultado_usd` 92,811644
  (100 − 5 − 2,188356) y `r_neto` 1,856233, y `llenado` y `salida` son los `tiempoCierreUtc` de las velas del
  2025-03-04 y del 2025-03-05
  · **Verifica:** `packages/radar-core/src/motor/simular.test.ts` › «C24 · R neto con costos y financiación»
- **C25** · Dado la señal y el instrumento de C24 · Cuando el motor simula con `gestionarPosicion` espiado
  (`vi.spyOn` sobre el módulo `gestion.ts`) · Entonces recibe `entrada` 5.000, `stopInicial` 4.980, `objetivo` 5.040,
  `variante` `sin_be`, `costoIdaVueltaPrecio` 2,0 (2 lados × 1,0 pt) y `swapAcumuladoPrecio[0]` 0,8753424
  (2,188356 USD ÷ (250 × 0,01)); y con un instrumento de costo `{ valor: 0,15, unidad: pct }` y llenado a 50.000,
  `costoIdaVueltaPrecio` es 150 (2 × 0,0015 × 50.000) (supuesto S4)
  · **Verifica:** `packages/radar-core/src/motor/simular.test.ts` › «C25 · costos y swap en unidades de precio para la gestión»
- **C26** · Dado una posición larga de E1 llenada el lunes 2025-03-03 que no toca +1R · Cuando el motor procesa las
  velas hasta el 2025-03-18 · Entonces sale al cierre de la vela del 2025-03-18 (día 15) con `exit_reason` `t15`; si
  tocó +1R antes, sigue abierta y sale al cierre de la primera vela con fecha ≥ 2025-03-28 (día 25) con `exit_reason`
  `t25`; una posición de E3 en 4h con `salidaMaxVelas` 15 y sin objetivo ni stop sale al cierre de su vela 15 (la de
  llenado es la 1) con `exit_reason` `t15v`; y una posición sin salida al acabar las velas queda en `abiertas` y no en
  las operaciones cerradas (supuestos S12, S13, S17 y S18)
  · **Verifica:** `packages/radar-core/src/motor/simular.test.ts` › «C26 · salidas por tiempo»
- **C27** · Dado una señal larga llenada a 100,0 con stop 95,0 y objetivo 110,0, costo 0, tasa 0, `atr14` 1 en todas las
  velas, la vela siguiente al llenado con O 100 · H 106 · L 100,5 · C 105,5 y la otra con O 105 · H 105,5 · L 99 · C 101
  · Cuando el motor simula con variante `be_1r` y, en otro caso, `trailing_2atr_tras_1r` · Entonces con `be_1r` sale a
  100,0 con `exit_reason` `be`, y con `trailing_2atr_tras_1r` sale a 103,5 con `exit_reason` `trail`; con `sin_be` y un
  stop que nunca se movió, el `exit_reason` es `stop` (supuesto S17)
  · **Verifica:** `packages/radar-core/src/motor/simular.test.ts` › «C27 · exit_reason de Spec §7.5 tras la gestión»
- **C28** · Dado señales largas en S&P (su vela cierra 21:00 UTC) y en oro (su vela cierra 22:00 UTC) el 2025-01-15,
  ambas del clúster `anti_usd` · Cuando el portafolio procesa ese día · Entonces la orden de S&P se coloca y la de oro
  queda rechazada (`cluster_anti_usd`); con las horas invertidas, al revés; y a la misma hora UTC, primero las salidas y
  luego las entradas en orden ascendente del `id` del activo (supuestos S10 y S15)
  · **Verifica:** `packages/radar-core/src/motor/simular.test.ts` › «C28 · calendario único ordenado por hora UTC»

*Casos construidos y propiedades (RF-05 «Listo cuando»)*
- **C29** · Dado `packages/radar-core/fixtures/casos/e1.json`, `e2.json` y `e3.json`, cada uno con ≥ 5 casos que
  cubren los tipos `gap`, `misma_vela`, `financiacion_triple`, `saltado_por_tamano` y `salida_por_tiempo`, con velas
  sintéticas, la `senal` con la forma de RF-09 (`salidaEma50` `true` en E1 y E2, `false` en E3; `salidaMaxVelas` 15 en
  E3), el instrumento, gestión `sin_be`, sin serie `ema50`, y el resultado esperado escrito a mano (`saltada` con su
  motivo, o `llenado`, `precioLlenado`, `salida`, `precioSalida`, `exit_reason` y `r_neto`); y ninguna vela de señal ni
  de llenado de un caso con `clase` `indice` u `oro` cae en viernes UTC · Cuando `casos.test.ts` corre cada caso por
  el motor · Entonces fechas, precios, `exit_reason` y `r_neto` coinciden con lo esperado con tolerancia 1e-6, y el
  test falla si un archivo trae < 5 casos, le falta uno de los 5 tipos o un caso de índice u oro tiene señal o llenado
  en viernes
  · **Respuesta:** issue §Respuestas «Motor (RF-05, RF-09)»
  · **Verifica:** `packages/radar-core/src/motor/casos.test.ts` › «C29 · casos construidos con resultado conocido»
- **C30** · Dado cada caso no saltado de los tres fixtures y una función de señal espía · Cuando se reemplazan todas
  las velas posteriores a la vela de llenado por velas con O, H, L y C iguales al doble del cierre de la vela de
  llenado y se simula otra vez · Entonces la señal y la fecha y el precio de llenado no cambian; y en todas las llamadas
  la función espía nunca recibió una vela con `tiempoCierreUtc` mayor que el de la vela que se está decidiendo
  (supuesto S1)
  · **Verifica:** `packages/radar-core/src/motor/casos.test.ts` › «C30 · sin mirar el futuro»
- **C31** · Dado el motor construido · Cuando, desde la raíz del repo, se corre
  `grep -rnE --include=*.ts --exclude=*.test.ts --exclude-dir=.fabrica "Date\.now|Math\.random|new Date\(\)|process\.env|from ['\"](node|npm|jsr):" packages/radar-core/src/motor`
  y luego `pnpm deno:check` · Entonces el grep no imprime ninguna línea y `pnpm deno:check` termina con código 0 (RT-01,
  RNF-02)
  · **Verifica:** los dos comandos (no son vitest: miden importaciones y el chequeo de Deno sobre `src/mod.ts`); el grep
  se limita a `packages/radar-core/src/motor` y excluye los informes de la tarea (FA-137)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. RF-05 no escribe en Supabase ni en n8n; es código puro y fixtures en el repo.
- **Riesgo de seguridad:** ninguno propio (sin red, sin secretos, sin `process.env`: C31).
- **Nivel esperado:** **medio** por `packages/radar-core/src/motor/**` (`riesgo.reglas_proyecto`, excepto tests). La
  tanda completa queda **alta** por otros bloques (`packages/backtest/config/**`, `package.json`, `supabase/migrations/**`,
  `.github/**`). Subiría a alto en este bloque solo si el constructor tocara `packages/backtest/config/**` (prohibido en §3).
- **Coordinación del bloque 3:** `simular.ts` depende de `gestion.ts` (RF-06) y `gestion.ts` de `fills.ts` (RF-05): el
  constructor arma `tipos.ts` y `fills.ts`, luego `gestion.ts`, luego `simular.ts`. Los `motivo` internos de RF-06
  (`objetivo`, `tiempo_15`, `tiempo_25`) se traducen en `simular.ts` a los de Spec §7.5 (`tp`, `t15`, `t25`); RF-06 no
  cambia. RF-07 agrega sus motivos en `tipos.ts` y sus frenos en `simular.ts` y `portafolio.ts` sin cambiar los de RF-05.
- **Comandos de C31:** no se pudieron correr al escribir la spec (`packages/radar-core/` aún no existe: lo crea RF-01 en
  el bloque 1); el auditor los corre sobre la rama.
- **Supuestos** (todos van a los pendientes del PR, según la Respuesta «Si algo de la Spec no alcanza…»):
  - S1 · La señal la entrega una función que recibe solo las velas cerradas hasta la vela i; en los casos de RF-05 esa
    función devuelve la `senal` escrita en el fixture. Que las velas disparen esa misma señal con E1/E2/E3 lo prueba RF-09
    (puede completar velas previas de calentamiento sin cambiar el resultado esperado). Fuente: Spec §3.3 RF-09 «Los
    casos construidos de RF-05 de cada estrategia» · Spec §5.8 «Mirar el futuro».
  - S2 · O→H→L→C es un recorrido fijo para toda vela, también la del llenado: el stop y el objetivo se miran en los
    tramos posteriores al punto de llenado (en C7, la larga llena en O→H y para en H→L). Fuente: Spec §3.3 RF-05 «según
    O→H→L→C declarado»; es la aplicación literal del recorrido y no agrega regla. RF-06 mira desde la vela siguiente.
  - S3 · Objetivo con gap a favor se llena al nivel del objetivo, no al open (conservador: no suma la ganancia del gap).
    El stop con gap sí sale al open (RN-32). La Spec no dice cómo sale el objetivo con gap. Ver P6.
  - S4 · El costo de RN-15 es por lado y se cobra en la entrada y en la salida (conservador). Fuente: RN-09 habla de
    «costos ida y vuelta»; RN-15 dice «por operación» sin decir si es un lado o los dos. Ver P5. Unidades de RF-02 C8:
    `pt` y `usd` = unidades de precio; `pips` = valor × 0,0001 de precio; `pct` = valor % del nocional de ese lado. Para
    la gestión (BE de RN-09), `costoIdaVueltaPrecio` = 2 × costo por lado en precio (en `pct`, con el precio de llenado) y
    `swapAcumuladoPrecio[k]` = financiación acumulada en USD al cierre de la vela k ÷ (pasos × `valorPorPaso`).
  - S5 · Nocional = pasos × `valorPorPaso` × precio de llenado (activos cotizados en USD); `riesgo_usd` (1R) = pasos ×
    |nivel − stop| × `valorPorPaso`. Los días de financiación son los cierres de sesión que la posición cruza abierta
    entre la fecha de llenado y la de salida (sin contar la de salida), con el día triple: así una semana completa suma
    7 días calendario (RN-16).
  - S6 · El rango ejecutable de RN-03 (0,7–1,1 % con el escalón base de 1 %) se aplica como 70 %–110 % del riesgo del
    escalón vigente (con 0,75 %: 0,525–0,825 %; con 0,5 %: 0,35–0,55 %). La lectura literal (rango fijo sobre el capital)
    haría inejecutable toda operación con escalón 0,5 % y casi toda con 0,75 %: tras 3 pérdidas seguidas (RN-02) el
    backtest no volvería a operar nunca, porque sin operaciones no llegan las 2 ganancias ni baja el drawdown. Eso
    cambiaría en la práctica RN-02; esta lectura no cambia ninguna cifra escrita. Ver P2.
  - S7 · Los límites de banda de RN-02 pertenecen a la banda más baja en riesgo (DD = 4 % → 0,75 %; DD = 6 % → 0,5 %).
    DD = (pico de capital cerrado − capital cerrado) ÷ pico. «Sin entradas el resto del mes» = hasta el día 1 del mes
    calendario UTC siguiente. «Vuelve al umbral anterior» = DD < 4 % (o < 6 % para pasar de 0,5 % a 0,75 %). El riesgo
    final es el menor entre el del escalón y el de la racha. «Una semana de pausa» = 7 días calendario desde la fecha de
    cierre de la 5.ª pérdida. «Hasta 2 ganancias» = 2 ganancias seguidas.
  - S8 · DD entre 8 % y 10 % se trata como la banda 6–8 % (0,5 % y sin entradas el resto del mes): RN-02 no dice qué
    pasa ahí; ver P1. DD ≥ 10 % → 0 % hasta el final de la serie («revisión» es humana).
  - S9 · Clústeres literales de RN-04, por dirección (`clusters.largo` / `clusters.corto` del instrumento): S&P, Nasdaq y
    BTC largo = [`risk_on`, `anti_usd`], S&P y Nasdaq corto = [`risk_on`]; EUR/USD y oro largo = [`anti_usd`], corto = [].
    Dos posiciones chocan solo si comparten un nombre de clúster y van en la misma dirección (RN-04 «en la misma
    dirección»): S&P largo y Nasdaq corto no chocan. Con dos clústeres compartidos, el motivo nombra el primero en el
    orden `risk_on`, `anti_usd`. El motor los lee del instrumento y no los fija por `id`; quién los escribe por activo
    para la corrida real es P7.
  - S10 · La comprobación de riesgo abierto usa max(1 %, riesgo real de la nueva), que cumple a la vez «+ 1 %» (RN-04) y
    «riesgo abierto ≤ 3 %» (RF-05). Las órdenes colocadas y aún no llenadas cuentan como posiciones, con su riesgo
    planificado, hasta que se llenan o vencen; todas las comprobaciones se hacen al colocar la orden.
  - S11 · Dirección USD (`usd.largo` / `usd.corto`): EUR/USD largo, oro largo y largos de S&P, Nasdaq y BTC = `contra`;
    sus cortos = `favor`. Riesgo neto USD = |Σ riesgo `contra` − Σ riesgo `favor`|, incluida la nueva con max(1 %, real).
    Margen usado = Σ nocional × `margenPct`; capital libre = capital − margen usado. Orden de las comprobaciones:
    `sin_corto`, `max_posiciones`, clúster, `riesgo_abierto`, `riesgo_usd`, `nocional`, `margen_portafolio`. Inferido de
    RN-04 (`anti_usd` incluye los largos risk-on); ver P4.
  - S12 · El día 15 y 25 y «tocar +1R» los mide `gestionarPosicion` (RF-06: días calendario entre la fecha UTC de la vela
    y la del llenado, en velas con `cierreDiario`; +1R = |entrada − stopInicial| desde el precio de llenado, contando la
    vela del llenado); si el día justo no tiene vela, sale en la primera posterior.
  - S13 · En E3 rigen a la vez RN-10 (regla común, §5.1) y las 15 velas de RN-22; sale por la que ocurra primero; si
    coinciden en el mismo cierre, gana el motivo de RF-06. Ver P3.
  - S14 · Entradas de un día = llenados con la misma fecha UTC; semana = lunes a domingo UTC; los topes se miran al
    colocar la orden, con los llenados ya ocurridos.
  - S15 · Desempate a la misma hora UTC: salidas antes que entradas; entradas por `id` de activo ascendente. La Spec no
    fija un orden; se elige uno determinista (RNF-02).
  - S16 · La salida por tiempo de RN-10 vive una sola vez, en `gestion.ts` (RF-06); RF-05 exige un caso «con salida por
    tiempo» por estrategia y lo obtiene a través de `simular.ts`.
  - S17 · `exit_reason` (Spec §7.5): `stop` si sale por el stop inicial; `be` si sale por un stop movido con `be_1r` o
    `be_1_5r`; `trail` si sale por un stop movido con `trailing_2atr_tras_1r`; `tp`, `t15`, `t25`, `ema50` para objetivo,
    día 15, día 25 y EMA50. La salida de 15 velas de E3 (RN-22) no tiene valor en §7.5: se usa `t15v`. Ver P8. `veto` no
    se produce (RF-07 P6).
  - S18 · Una posición abierta cuando se acaban las velas no se cierra a la fuerza: queda en `abiertas` y no entra en las
    métricas (no inventa un precio de salida). Ver P10.
  - S19 · La plata (`clase` `plata`) lleva el triple del miércoles como oro y forex (conservador: más costo). RN-16 solo
    nombra oro y forex. Ver P9.

## 7. Preguntas abiertas
Todas con supuesto y sin bloquear (Respuesta del issue: «toma el supuesto más conservador… y déjalo en los pendientes
del PR»). Son para Sergio en la lista de pendientes del PR.
- P1 · RN-02 dice «6–8 % → 0,5 % y sin entradas el resto del mes · ≥ 10 % → cero»: ¿qué riesgo va con un drawdown entre
  8 % y 10 %? · **Bloquea:** no (S8) · **Se resuelve con:** Spec §5.1 RN-02
- P2 · Con escalón 0,75 % o 0,5 % (RN-02), ¿el rango ejecutable 0,7–1,1 % de RN-03 se mide fijo sobre el capital (con
  0,5 % nada se opera) o en proporción al escalón (70 %–110 % de 0,5 % = 0,35–0,55 %)? · **Bloquea:** no (S6) · **Se
  resuelve con:** Spec §5.1 RN-02 y RN-03
- P3 · ¿En E3 también rige la salida del día 15 y 25 de RN-10, o solo sus 15 velas (RN-22)? · **Bloquea:** no (S13) ·
  **Se resuelve con:** Spec §5.1 RN-10 · §5.2 RN-22
- P4 · ¿Qué activos cuentan «en dirección USD» para el límite de 2 % de RN-04 (¿S&P, Nasdaq y BTC largos cuentan como
  contra el USD?) y qué clúster tienen los cortos de EUR/USD y oro? · **Bloquea:** no (S9, S11) · **Se resuelve con:**
  Spec §5.1 RN-04
- P5 · El costo de RN-15 («por operación»), ¿es por lado o ida y vuelta? · **Bloquea:** no (S4) · **Se resuelve con:**
  Spec §5.1 RN-15 · RN-09
- P6 · Un objetivo saltado por gap a favor, ¿sale al open o al nivel del objetivo? · **Bloquea:** no (S3) · **Se
  resuelve con:** Spec §5.1 RN-06 · §5.6 RN-32
- P7 (para RF-02, RF-10 e INT-1) · `instruments.yaml` (spec de RF-02 C8) no trae `clase`, clústeres por dirección ni
  dirección USD, y `activos.cluster` es una sola columna (Spec §6.2) mientras RN-04 pone los largos risk-on en dos
  clústeres: ¿quién escribe esos datos por activo antes de la corrida real, y dónde? · **Bloquea:** no para RF-05 (sus
  tests usan instrumentos de prueba) · **Se resuelve con:** Spec §6.2 · RN-04 · RN-16 · specs de RF-02 y RF-07 (su P5)
- P8 · Spec §7.5 no tiene `exit_reason` para la salida de 15 velas de E3 (RN-22): ¿se agrega `t15v` a §7.5 o se usa
  otro valor? · **Bloquea:** no (S17) · **Se resuelve con:** Spec §7.5 · §5.2 RN-22
- P9 · ¿La plata lleva el triple del miércoles como el oro? · **Bloquea:** no (S19) · **Se resuelve con:** Spec §5.1 RN-16
- P10 · Una posición abierta al terminar el período de una corrida, ¿se deja fuera (S18) o se cierra al último cierre?
  · **Bloquea:** no (S18) · **Se resuelve con:** Spec §5.3 RN-24 · §3.3 RF-10

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-05 tal como está en la Spec §3.3. El orden de desempate a la misma hora
  (S15), el orden de las comprobaciones del portafolio (S11) y el valor `t15v` (S17) no están en la Spec y se fijan solo
  para que el motor sea determinista (RNF-02) y la salida de E3 se distinga; no son reglas de trading nuevas.
