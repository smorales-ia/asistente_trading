# Spec · bloque 3/9 · motor: simulación, costos, tamaño, escalera, vetos (tarea 7)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-05 · C1». -->

- **Bloque:** 3/9 · **RF:** RF-05, RF-06, RF-07 · **Base:** sí

---

<!-- 01-spec-RF-05.md -->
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

---

<!-- 01-spec-RF-06.md -->
# Spec · tarea 7 · RF-06 · Gestión de posición como variante declarada

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave, bloque 3 · motor, con RF-05 y RF-07)

## 1. Objetivo
El motor del backtest (y después el radar, que importa el mismo `radar-core`) gana el módulo que maneja una posición
ya abierta: mueve el stop según la variante de gestión declarada (`sin_be`, `be_1r`, `be_1_5r`, trailing de 2 ATR tras
1R), la cierra por tiempo (día 15 y día 25) o contra la EMA50 (E1 y E2), y la simulación de RF-05 lo usa. Sin esto el
bloque `gestion` de la matriz (RN-26, RF-10) no puede comparar variantes y el guardián v1 (RN-32) no tendría una sola
implementación (Spec §1.5 regla 2).

## 2. Contexto (fuentes)
- **Spec §3.3 RF-06**: variantes `{sin_be, be_1r, be_1_5r, trailing_2atr}`; BE = entrada + costos ida y vuelta + swap
  acumulado (RN-09); salidas por tiempo día 15 y 25 (RN-10); salida contra EMA50 en E1 y E2 (RN-11). Listo cuando: un
  test por variante con una operación cuyo resultado difiere entre variantes; el día 15 cuenta días calendario desde
  el llenado.
- **Spec §5.1 RN-09** (variante declarada `{sin_be, be_1r, be_1_5r, trailing_2atr_tras_1r}`; BE nunca el precio
  exacto) · **RN-10** (día 15 calendario sin tocar +1R → cerrar al cierre; día 25 → cerrar siempre) · **RN-11**
  (cierre diario contra la EMA50 → cerrar; E1 y E2, no E3) · **RN-08** (objetivo).
- **Spec §5.6 RN-32**: reglas duras al cierre diario; BE solo según la variante aprobada; stop con gap → R real.
- **Spec §5.2 RN-23** y **§1.5 regla 8**: el stop solo se mueve a favor.
- **Spec §5.8** filas «Mirar el futuro» y «Gestión sin probar».
- **Spec §7.5**: `exit_reason` ∈ `{stop,tp,be,trail,t15,t25,ema50,veto}` (de ahí `be` y `trail`; ver P6).
- **Spec §2.5** y **RT-01** (skill `stack-app` §Paquetes): `radar-core` TS puro, cero dependencias, imports relativos
  con `.ts`, sin `node:*`, sin `Date.now()` ni azar (RNF-02); `deno check` sobre `src/mod.ts`. **ADR-002**.
- Specs hermanas del bloque 3 (leídas en esta rama): `01-spec-RF-05.md` (§3 NO deja a RF-06 las variantes, la salida
  EMA50 y el test «el día 15 cuenta días calendario»; S5 y S12 fijan la distancia de 1R; S16: RN-10 se implementa una
  sola vez en el bloque; C24 fija los motivos `tiempo_dia_15` y `tiempo_dia_25`) y `01-spec-RF-07.md` (patrón de
  enganche en `simular.ts`, `tipos.ts` y `mod.ts`). `01-spec-RF-09.md` §3 NO deja a RF-06 la salida EMA50, el BE y el
  trailing, y su C14 llama `gestionarPosicion` sin `distanciaR` ni `cierreDiario`. `01-spec-RF-10.md` corre la matriz
  «con el motor (RF-05, RF-06, RF-07)» y elige la variante por `variante_gestion`.
- Issue #7 §Respuestas, último punto: si la Spec no alcanza, el supuesto más conservador que no cambie ninguna regla
  de trading, y queda en los pendientes del PR (base de S1–S10 y P1–P7). Plan de la llave
  (`docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` línea 12): «si algo choca, manda la Spec».
- Mapa: RF-06 sin ⚠. Choque de nombre que el mapa no marca: RF-06 dice `trailing_2atr` y RN-09
  `trailing_2atr_tras_1r` (P1).
- Código actual (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `radar-core`, `mod.ts`,
  `tipos.ts` y `simular.ts` los crean RF-01 y RF-05 en esta tanda. Nada de RF-06 está hecho.

## 3. Alcance
**SÍ**
- `packages/radar-core/src/motor/gestion.ts` exporta `VARIANTES_GESTION` con los cuatro identificadores de RN-09, en
  este orden: `sin_be`, `be_1r`, `be_1_5r`, `trailing_2atr_tras_1r` (S1), y `src/mod.ts` reexporta
  `VARIANTES_GESTION`, `precioBreakEven` y `gestionarPosicion`.
- `precioBreakEven(direccion, entrada, costoIdaVueltaPrecio, swapAcumuladoPrecio)`: largo
  `entrada + costoIdaVueltaPrecio + swapAcumuladoPrecio`; corto `entrada − costoIdaVueltaPrecio − swapAcumuladoPrecio`
  (RN-09). El swap va como costo en unidades de precio (positivo = se paga).
- `gestionarPosicion(e)`, función pura. Entrada: `variante`, `estrategia` (`E1` | `E2` | `E3`), `direccion`
  (`largo` | `corto`), `entrada` (precio de llenado), `stopInicial`, `objetivo`, `distanciaR` (opcional; si falta,
  `|entrada − stopInicial|`), `velas` (`{ ts, open, high, low, close, cierreDiario? }[]`, `ts` = cierre de la vela en
  UTC como en `tipos.ts` de RF-05, `cierreDiario` por defecto `true`, `velas[0]` = vela del llenado), `ema50`
  (`(number | null)[]`), `atr14` (`number[]`), `swapAcumuladoPrecio` (`number[]`) y `costoIdaVueltaPrecio`; arreglos
  alineados con `velas`.
- Salida: `{ indiceSalida, tsSalida, precioSalida, motivo, rBruto, stops }`, con `motivo` ∈ `stop`, `objetivo`, `be`,
  `trail`, `tiempo_dia_15`, `tiempo_dia_25`, `ema50`, `abierta`. `be` = tocó el stop ya llevado a BE; `trail` = tocó el
  stop ya movido por el trailing; `stop` = tocó el stop inicial (§7.5; S7). Sin salida dentro de `velas`: `abierta` e
  `indiceSalida`, `tsSalida`, `precioSalida` y `rBruto` en `null`. `rBruto = s × (precioSalida − entrada) / distanciaR`,
  con s = +1 en largo y −1 en corto. `stops[i]` = stop vigente tras el cierre de `velas[i]` (el que rige en `velas[i+1]`).
- Toque de stop u objetivo dentro de una vela: desde `velas[1]`, con la resolución de `fills.ts` (RF-05: O→H→L→C, gap
  al open); el precio de salida es el nivel tocado o el open si hay gap.
- «Tocar +kR»: largo `high ≥ entrada + k·distanciaR`; corto `low ≤ entrada − k·distanciaR`, desde `velas[0]` (S2;
  igual que RF-05 S12).
- Al cierre de cada vela con `cierreDiario = true` (RN-32; S3), en este orden:
  1. salida por tiempo: días calendario = diferencia entre la fecha UTC (AAAA-MM-DD) del `ts` de la vela y la de
     `velas[0]`; ≥ 25 → `tiempo_dia_25`; ≥ 15 y nunca tocó +1R → `tiempo_dia_15` (RN-10; S4);
  2. salida de tendencia en E1 y E2, si `ema50[i]` no es `null`: largo `close < ema50[i]`, corto `close > ema50[i]` →
     `ema50` (RN-11; S5); nunca en E3;
  3. si no salió: `be_1r` (al tocar +1R) y `be_1_5r` (al tocar +1,5R) llevan el stop a `precioBreakEven` con el
     `swapAcumuladoPrecio[i]` de esa vela, una sola vez (S6); `trailing_2atr_tras_1r`, desde que tocó +1R, propone
     `close − 2·atr14[i]` (largo) o `close + 2·atr14[i]` (corto) (P2); `sin_be` no mueve nada.
  Las salidas al cierre salen al `close` de esa vela.
- El stop nunca se mueve en contra: en largo `stops[i] ≥ stops[i−1]`, en corto `stops[i] ≤ stops[i−1]` (RN-23).
- Sin mirar el futuro: la salida y `stops[0..k]` dependen solo de `velas[0..k]` (§5.8).
- Enganche en `simular.ts` (RF-05): la configuración de la simulación trae `varianteGestion` (por defecto `sin_be`) y,
  por instrumento, las series opcionales `ema50` y `atr14` alineadas con sus velas; cada posición abierta se gestiona
  con las reglas de `gestion.ts` y su operación lleva el `motivo` de arriba. `simular.ts` le pasa: `entrada` = precio de
  llenado, `distanciaR` = |nivel − stop| (RF-05 S5), `costoIdaVueltaPrecio` = 2 × costo por lado en unidades de precio
  (puntos: el valor; %: % × precio de llenado) (S8) y `swapAcumuladoPrecio[i]` = financiación de RF-05 que pagaría la
  posición si saliera en la vela i, en USD, ÷ (pasos × valor_por_paso) (S9). Sin serie `ema50` no hay salida EMA50 y
  los casos de RF-05 (gestión `sin_be`, sin EMA50) no cambian (S10). `trailing_2atr_tras_1r` sin serie `atr14` lanza un
  `Error` cuyo mensaje contiene `atr14`.
- La salida por tiempo de RN-10 tiene una sola implementación en el bloque 3 (RF-05 S16): `simular.ts` y
  `gestionarPosicion` dan la misma salida para las mismas velas.
- `tipos.ts` (RF-05) suma los motivos de salida `be`, `trail` y `ema50` y la opción `varianteGestion`.
- `gestion.ts` sin imports `node:*`, `npm:*`, `jsr:*`, sin `Date.now()`, `Math.random()` ni `process.env` (RT-01, RNF-02).

**NO**
- Resolver dentro de la vela el llenado, el gap o el stop y objetivo en la misma vela: lo hace `fills.ts`
  (→ #7 RF-05 · Spec §3.3, su §3 SÍ). Si `fills.ts` aún no existe al construir, se construye primero RF-05: RF-06 no
  escribe su propia copia.
- Costos, financiación, tamaño, escalera, R neto y límites de portafolio (incluido «BE aporta 0» al riesgo abierto, RN-04)
  (→ #7 RF-05 · Spec §3.3, su §3 SÍ y C18). RF-06 solo convierte costos y financiación a precio para el BE.
- La salida de E3 por 15 velas sin objetivo (→ #7 RF-05 · Spec §5.2 RN-22, su §3 SÍ) y el objetivo de E3 en la media de
  Bollinger (→ #7 RF-09 · Spec §5.1 RN-08, su C12). RF-06 recibe `objetivo` como número fijo.
- Calcular las series `ema50` y `atr14` (indicadores → #7 RF-01; alineación diaria en 4h → #7 RF-09 `alinearDiario`) y
  pasarlas a la simulación por corrida (ver P7).
- Elegir la mejor variante en el agregado in-sample y fijarla (→ #7 RF-10 · Spec §5.4 RN-26, su C4).
- Declarar las variantes en `packages/backtest/config/params.yaml` (pre-registro, riesgo alto) (→ #7 RF-02 · Spec §3.3,
  su S2 `gestion.variantes`).
- Veto macro y viernes sin entradas (→ #7 RF-07 · Spec §3.3, RN-12, RN-13, su §3 SÍ).
- Reducir 50 % el viernes una posición no en BE (RN-12): Fase 3 en backtest (bloque `guardian`, Spec §5.4 RN-26); RF-07
  también la excluye. Reglas G2–G7 (RN-33) y el guardián en vivo (Tanda 2, Spec §3.1).
- Traducir los motivos a los valores de §7.5 (`tp`, `t15`, `t25`) o cambiar los de RF-05 (P6).
- Refactorizar otros módulos de `motor/` más allá del enganche de `simular.ts` y `tipos.ts`, o agregar dependencias.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/gestion.ts` | crear | `VARIANTES_GESTION`, `precioBreakEven`, `gestionarPosicion` |
| `packages/radar-core/src/motor/gestion.test.ts` | crear | C1–C15 |
| `packages/radar-core/src/motor/gestion-simular.test.ts` | crear | C16–C19 (simulación con la gestión) |
| `packages/radar-core/src/motor/simular.ts` | modificar (lo crea RF-05) | opción `varianteGestion`, series `ema50` y `atr14`, gestión de cada posición abierta |
| `packages/radar-core/src/motor/tipos.ts` | modificar (lo crea RF-05) | motivos `be`, `trail`, `ema50`; opción `varianteGestion`; series por instrumento |
| `packages/radar-core/src/mod.ts` | modificar (lo crea RF-01) | reexportar `VARIANTES_GESTION`, `precioBreakEven`, `gestionarPosicion` |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Escenario base **A** (C2–C6, C14): largo, E1, `entrada` 100, `stopInicial` 95 (sin `distanciaR`:
R = 5), `objetivo` 110, `costoIdaVueltaPrecio` 0,2, `swapAcumuladoPrecio` [0; 0,05; 0,10; 0,15; 0,20; 0,25], `atr14` 1
y `ema50` 90 en todas las velas, sin `cierreDiario` (vale `true`), `ts` a las 21:00Z de cada fecha. Velas (O/H/L/C):
0 · 2024-03-04 · 99/100,5/98,5/100 · 1 · 2024-03-05 · 100/106/100,5/105,5 · 2 · 2024-03-06 · 105/105,5/100/101 ·
3 · 2024-03-07 · 101/108/100,5/107 · 4 · 2024-03-08 · 107/107,5/99/99,5 · 5 · 2024-03-11 · 99,5/100/94/94,5.
En C9–C13 y C15, salvo que el criterio diga otro valor: `costoIdaVueltaPrecio` 0,2, `swapAcumuladoPrecio` 0, `atr14` 1
y `ema50` 90 en todas las velas, `ts` a las 21:00Z. Instrumento **P** (C16–C19): de prueba, sin clúster ni dirección
USD, `permite_corto` true, clase `forex`, `valor_por_paso` 1, `margen_pct` 5 %, costo por lado 0,1 en puntos de precio,
tasas 0; capital 5.000 USD, escalón 1 %. Tolerancia numérica 1e-6 en precios y R.

*Variantes y BE (`gestion.test.ts`)*
- **C1** · Dado `packages/radar-core/src/mod.ts` · Cuando el test importa de él `VARIANTES_GESTION`, `precioBreakEven` y
  `gestionarPosicion` · Entonces las dos funciones existen y `VARIANTES_GESTION` es exactamente
  `['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r']`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C1 · las cuatro variantes de RN-09 desde mod.ts»
- **C2** · Dado el escenario A con `variante = 'sin_be'` · Cuando se llama `gestionarPosicion` · Entonces devuelve
  `indiceSalida` 5, `tsSalida` `2024-03-11T21:00:00Z`, `precioSalida` 95, `motivo` `stop`, `rBruto` −1, y ese `rBruto`
  es distinto del de C3, C4 y C5
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C2 · sin_be deja correr hasta el stop inicial»
- **C3** · Dado el escenario A con `variante = 'be_1r'` · Cuando se llama `gestionarPosicion` · Entonces `stops[1]` es
  100,25 (100 + 0,2 + 0,05) y devuelve `indiceSalida` 2, `precioSalida` 100,25, `motivo` `be`, `rBruto` 0,05, distinto
  del de C2, C4 y C5
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C3 · be_1r mueve a BE al tocar 1R»
- **C4** · Dado el escenario A con `variante = 'be_1_5r'` · Cuando se llama `gestionarPosicion` · Entonces `stops[1]` y
  `stops[2]` son 95, `stops[3]` es 100,35 (100 + 0,2 + 0,15) y devuelve `indiceSalida` 4, `precioSalida` 100,35,
  `motivo` `be`, `rBruto` 0,07, distinto del de C2, C3 y C5
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C4 · be_1_5r mueve a BE al tocar 1,5R»
- **C5** · Dado el escenario A con `variante = 'trailing_2atr_tras_1r'` · Cuando se llama `gestionarPosicion` · Entonces
  `stops[0]` es 95, `stops[1]` es 103,5 (105,5 − 2 × 1) y devuelve `indiceSalida` 2, `precioSalida` 103,5, `motivo`
  `trail`, `rBruto` 0,7, distinto del de C2, C3 y C4
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C5 · trailing de 2 ATR tras 1R»
- **C6** · Dado el escenario A recortado a las velas 0 a 3 (y los arreglos a sus 4 primeros valores), con
  `variante = 'trailing_2atr_tras_1r'` y las velas 2 y 3 cambiadas a 105,5/106/104/104,5 y 104,5/107/104/106,8 · Cuando
  se llama `gestionarPosicion` · Entonces `stops` es [95; 103,5; 103,5; 104,8] (en la vela 2 la propuesta 102,5 no baja
  el stop; en la vela 3 sube a 104,8) y `motivo` es `abierta`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C6 · el trailing nunca baja el stop»
- **C7** · Dado ningún estado previo · Cuando se llama `precioBreakEven('corto', 100, 0.2, 0.15)` y
  `precioBreakEven('largo', 100, 0.2, 0.15)` · Entonces devuelven 99,65 y 100,35, y ninguno es igual a 100
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C7 · BE incluye costos y swap, nunca el precio exacto»
- **C8** · Dado un corto E1 con `variante = 'be_1r'`, `entrada` 100, `stopInicial` 105, `objetivo` 90,
  `costoIdaVueltaPrecio` 0,2, `swapAcumuladoPrecio` [0; 0,05; 0,10], `ema50` 110, `atr14` 1, y las velas 2024-03-04
  101/101,5/99,5/100 · 2024-03-05 100/100,5/94,5/95,5 · 2024-03-06 95,5/100/95/99,8 · Cuando se llama
  `gestionarPosicion` · Entonces `stops[1]` es 99,75 y devuelve `indiceSalida` 2, `precioSalida` 99,75, `motivo` `be`,
  `rBruto` 0,05
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C8 · be_1r en corto»

*Salidas por tiempo y por EMA50 (`gestion.test.ts`)*
- **C9** · Dado un largo E1 `sin_be` con `entrada` 100, `stopInicial` 95, `objetivo` 110 y una vela por día hábil
  (lunes a viernes) del 2024-04-01 al 2024-04-30, todas 100/102/98/100,5 · Cuando se llama `gestionarPosicion` ·
  Entonces devuelve `indiceSalida` 11, `tsSalida` `2024-04-16T21:00:00Z` (15 días calendario, 11 velas), `precioSalida`
  100,5 y `motivo` `tiempo_dia_15`; la vela del 2024-04-15 (14 días) no cierra
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C9 · día 15 cuenta días calendario desde el llenado»
- **C10** · Dado el caso de C9 con la vela del 2024-04-03 cambiada a 100/105,5/98/101 (toca +1R) · Cuando se llama
  `gestionarPosicion` · Entonces no cierra el 2024-04-16 y devuelve `tsSalida` `2024-04-26T21:00:00Z` (25 días),
  `precioSalida` 100,5 y `motivo` `tiempo_dia_25`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C10 · tocar 1R evita el día 15; el día 25 cierra siempre»
- **C11** · Dado el caso de C9 con el llenado el viernes 2024-04-05 (velas desde esa fecha al 2024-04-30) · Cuando se
  llama `gestionarPosicion` · Entonces la vela del viernes 2024-04-19 (14 días) no cierra y devuelve `tsSalida`
  `2024-04-22T21:00:00Z` (17 días, primera vela con ≥ 15) y `motivo` `tiempo_dia_15`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C11 · día 15 en fin de semana cierra la vela siguiente»
- **C12** · Dado un largo `sin_be` con `entrada` 100, `stopInicial` 95, `objetivo` 110 y las velas 2024-03-04
  99/100,5/98,5/100 (`ema50` 90) · 2024-03-05 100/101/99/99,4 (`ema50` 99,5) · 2024-03-06 99,4/100/99/99,8 (`ema50`
  99,5) · Cuando se llama `gestionarPosicion` con `estrategia` `E1`, luego `E2` y luego `E3` · Entonces E1 y E2 devuelven
  `indiceSalida` 1, `precioSalida` 99,4, `motivo` `ema50`, y E3 devuelve `motivo` `abierta`; y con el espejo en corto E2
  (`entrada` 100, `stopInicial` 105, `objetivo` 90, velas 2024-03-04 101/101,5/99,5/100 con `ema50` 110 y 2024-03-05
  100/101/99/100,6 con `ema50` 100,5) devuelve `indiceSalida` 1, `precioSalida` 100,6 y `motivo` `ema50`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C12 · salida contra EMA50 en E1 y E2, no en E3»
- **C13** · Dado un largo E1 `be_1r` con `entrada` 100, `stopInicial` 95, `objetivo` 110 y velas de 4 h del 2024-03-04:
  13:00Z (`cierreDiario` false, `ema50` null) 99/100,5/98,5/100 · 17:00Z (false, `ema50` 105,6) 100/106/100/105,5 ·
  21:00Z (true, `ema50` 90) 105,5/105,8/104/105 · Cuando se llama `gestionarPosicion` · Entonces la vela de las 17:00Z
  no cierra por EMA50 aunque su `close` quede bajo `ema50`, `stops` es [95; 95; 100,2] (el BE se aplica recién en el
  cierre diario) y `motivo` es `abierta`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C13 · en 4 h las reglas corren solo al cierre diario»
- **C14** · Dado el escenario A con `variante = 'be_1r'` (sale en el índice 2) · Cuando las velas 3, 4 y 5 se reemplazan
  por 50/50/50/50 y se vuelve a llamar `gestionarPosicion` · Entonces `indiceSalida`, `precioSalida`, `motivo`, `rBruto`
  y `stops[0..2]` son idénticos a los de C3
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C14 · sin mirar el futuro»
- **C15** · Dado un largo E1 `be_1r` llenado con gap: `entrada` 101, `stopInicial` 95, `distanciaR` 5 (nivel 100),
  `objetivo` 110 y las velas 2024-03-04 101/101,5/100,5/101 · 2024-03-05 101/106,2/101/106 · 2024-03-06 106/106/101/101,5
  · Cuando se llama `gestionarPosicion` · Entonces `stops[1]` es 101,2 (tocó 106 = 101 + 5; con R = 6 no habría tocado
  107) y devuelve `indiceSalida` 2, `precioSalida` 101,2, `motivo` `be` y `rBruto` 0,04 (0,2 ÷ 5)
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C15 · 1R se mide con distanciaR desde el llenado»

*Enganche en la simulación (`gestion-simular.test.ts`)*
- **C16** · Dado el instrumento P, una señal larga E1 con vela de señal 2024-03-01 99/99,6/98,6/99, nivel 100, stop 95 y
  objetivo 110, las seis velas del escenario A después de ella y las series `ema50` 90 y `atr14` 1 en todas las velas ·
  Cuando se simula con `varianteGestion` `sin_be`, `be_1r`, `be_1_5r` y `trailing_2atr_tras_1r` · Entonces las cuatro
  se llenan el 2024-03-04 a 100 con 10 pasos y salen, en ese orden, el 2024-03-11 a 95 (`stop`, R neto −1,04), el
  2024-03-06 a 100,2 (`be`, R neto 0), el 2024-03-08 a 100,2 (`be`, R neto 0) y el 2024-03-06 a 103,5 (`trail`, R neto
  0,66); sin `varianteGestion` el resultado es el de `sin_be`; y con `trailing_2atr_tras_1r` sin serie `atr14` la
  simulación lanza un `Error` cuyo mensaje contiene `atr14`
  · **Verifica:** `packages/radar-core/src/motor/gestion-simular.test.ts` › «C16 · la simulación aplica la variante declarada»
- **C17** · Dado el caso de C16 con `be_1r` y el instrumento P cambiado a clase `cripto` y tasa larga 36,5 % (nocional
  1.000 USD → 1 USD por día = 0,1 de precio por día con 10 pasos) · Cuando se simula · Entonces el stop pasa a 100,3 al
  cierre del 2024-03-05 (100 + 0,2 de costos + 0,1 de un día de financiación) y la operación sale el 2024-03-06 a 100,3
  con `motivo` `be` y R neto −0,02 ((3 − 2 − 2) ÷ 50)
  · **Verifica:** `packages/radar-core/src/motor/gestion-simular.test.ts` › «C17 · el BE de la simulación incluye la financiación»
- **C18** · Dado el caso de C16 con `sin_be` y la serie `ema50` en 102 para la vela 2024-03-06 · Cuando se simula con la
  señal de estrategia `E1`, luego con `E3` y luego con `E1` sin serie `ema50` · Entonces E1 sale el 2024-03-06 a 101 con
  `motivo` `ema50` y R neto 0,16; E3 y E1 sin serie salen el 2024-03-11 a 95 con `motivo` `stop`
  · **Verifica:** `packages/radar-core/src/motor/gestion-simular.test.ts` › «C18 · la simulación sale contra la EMA50 en E1»
- **C19** · Dado el instrumento P, una señal larga E1 `sin_be` con vela de señal 2024-03-29 99/99,6/98,6/99, nivel 100,
  stop 95, objetivo 110 y después las velas de C9 · Cuando se simula y, aparte, se llama `gestionarPosicion` con esas
  velas desde el llenado · Entonces las dos salen el 2024-04-16 a 100,5 con `motivo` `tiempo_dia_15`
  · **Verifica:** `packages/radar-core/src/motor/gestion-simular.test.ts` › «C19 · una sola regla del día 15 en el bloque»

*Pureza (RT-01)*
- **C20** · Dado `gestion.ts` construido · Cuando, desde la raíz del repo, se corre
  `grep -nE "from ['\"](node|npm|jsr):|Date\.now|Math\.random|process\.env" packages/radar-core/src/motor/gestion.ts`
  y luego `pnpm deno:check` · Entonces el grep no imprime nada (código de salida 1) y `pnpm deno:check` termina con
  código 0
  · **Verifica:** los dos comandos (RT-01 no se prueba con vitest; no se pudieron correr al redactar porque el archivo
  aún no existe: los corre el auditor sobre la rama)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. Código puro sin escrituras a la base (Supabase) ni al orquestador (n8n); sin red. No hay
  camino de error de red ni mutación de UI: el mensaje canónico y la Regla D no aplican.
- **Riesgo de producto:** lo que se programe aquí es lo que el radar operará (RNF-01, §1.5 regla 2): un supuesto mal
  tomado en S1–S10 cambia el resultado del bloque `gestion` y la variante que quede fija. Cada uno va a los pendientes
  del PR para que Sergio lo confirme antes de la corrida.
- **Riesgo de coordinación:** `simular.ts` y `tipos.ts` los crea RF-05 y los modifica también RF-07 en el mismo bloque;
  los casos de RF-05 (su C26) y de RF-07 deben seguir verdes con la gestión enganchada (por eso `sin_be` por defecto y
  EMA50 solo con serie, S10).
- **Nivel esperado:** **medio** para esta RF: `packages/radar-core/src/motor/**` está en `riesgo.reglas_proyecto`
  (medio, excepto tests); `src/mod.ts` es bajo. La tanda completa sale **alta** por otros archivos
  (`packages/backtest/config/**`, `supabase/migrations/**`, `.github/**`, `package.json`). Subiría a alto si esta RF
  tocara `packages/backtest/config/**` (lo excluye §3 NO).
- **S1** · El identificador de la variante de trailing es `trailing_2atr_tras_1r` (RN-09 es la regla de trading y la
  única que dice «tras 1R»; RF-06 lo abrevia; RF-02 S5 y RF-10 C3 usan el mismo). Fuente: Spec §5.1 RN-09; ver P1.
- **S2** · El máximo (mínimo) de la vela del llenado cuenta para «tocar +1R» y la distancia de 1R es |nivel − stop|
  medida desde el llenado. Fuente: RF-05 S5 y S12; issue #7 §Respuestas (supuesto conservador).
- **S3** · BE, trailing, salidas por tiempo y EMA50 se evalúan solo en velas con cierre diario; en diario son todas.
  Fuente: RN-11 («cierre diario») y RN-32 («se ejecutan al cierre diario»); ver P3.
- **S4** · Si el día 15 o 25 cae sin vela, cierra la primera vela diaria con ≥ 15 (≥ 25) días calendario. Rige en E1,
  E2 y E3. Fuente: RN-10 (regla común); RF-05 S12 y S13; ver P5.
- **S5** · Un `close` igual a la EMA50 no cierra («contra» = estrictamente del otro lado). Fuente: RN-11.
- **S6** · El BE se calcula una vez, con el swap acumulado al cierre de la vela que lo activa, y no se recalcula después
  (C17 muestra el efecto: R neto −0,02). Fuente: RN-09; ver P4.
- **S7** · Si en el mismo cierre aplica más de una salida, el `motivo` sigue el orden `tiempo_dia_25`, `tiempo_dia_15`,
  `ema50` (el precio es el mismo `close`); un toque de stop u objetivo dentro de la vela ocurre antes del cierre y manda.
  `be` y `trail` separan el stop movido del inicial como `exit_reason` de §7.5. Solo fija etiquetas; no cambia precios.
- **S8** · Costo ida y vuelta en precio = 2 × costo por lado de RF-05 (S4 de RF-05: por lado, en la entrada y en la
  salida); para costos en %, sobre el precio de llenado. Fuente: RN-09 «costos ida y vuelta», RN-15.
- **S9** · Swap acumulado en precio en la vela i = la financiación que RF-05 cobraría si la posición saliera en esa vela
  (sus días, RF-05 S5), ÷ (pasos × valor_por_paso). Una tasa negativa (abono) baja el BE. Fuente: RN-09, RN-16.
- **S10** · La salida EMA50 corre solo si la simulación recibe la serie `ema50` (y la vela tiene valor); `sin_be` es la
  variante por defecto. Así los casos de RF-05, que corren «con gestión `sin_be` y sin salida EMA50», no cambian.
  Fuente: `01-spec-RF-05.md` §3 NO.

## 7. Preguntas abiertas
- P1 · ¿El nombre de la variante es `trailing_2atr` (RF-06) o `trailing_2atr_tras_1r` (RN-09)? · **Bloquea:** no ·
  **Se resuelve con:** Spec §5.1 RN-09 (regla de trading) frente a §3.3 RF-06; se usa el de RN-09 (S1) y se avisa en el PR.
- P2 · ¿El trailing de 2 ATR se mide desde el cierre de cada día (`close − 2·ATR14`) o desde el máximo desde el
  llenado? · **Bloquea:** no · **Se resuelve con:** la Spec no lo dice (RN-09); se toma el cierre diario, coherente con
  RN-32 (las reglas corren al cierre), y queda en los pendientes del PR (issue #7 §Respuestas, último punto).
- P3 · En 4 h, ¿las reglas de gestión y salida corren en cada vela de 4 h o solo al cierre diario, y con qué EMA50 y
  ATR? · **Bloquea:** no · **Se resuelve con:** RN-11 y RN-32 dicen «cierre diario»; se toma eso (S3) y la serie la
  pasa quien arma la corrida (P7).
- P4 · ¿El BE se actualiza con el swap que se sigue acumulando después de activarse? · **Bloquea:** no · **Se resuelve
  con:** RN-09 no lo dice; se fija al activarse (S6); C17 deja a la vista que entonces un BE tocado al día siguiente
  pierde un poco.
- P5 · ¿Qué pasa si el día 15 o 25 cae en fin de semana o feriado? · **Bloquea:** no · **Se resuelve con:** RN-10
  «cerrar al cierre»; se cierra en la primera vela diaria con ≥ 15 (≥ 25) días (S4), igual que RF-05 S12.
- P6 (para RF-05, RF-14 e INT-1) · Spec §7.5 fija `exit_reason` ∈ `{stop,tp,be,trail,t15,t25,ema50,veto}`, pero RF-05
  usa `objetivo`, `tiempo_dia_15` y `tiempo_dia_25` (su C24) y RF-14 copia el motivo tal cual al CSV: ¿se traducen al
  escribir `trades.csv` o se renombran en el motor? RF-06 sigue los nombres de RF-05 para no chocar en el bloque y usa
  `be`, `trail` y `ema50` de §7.5 · **Bloquea:** no · **Se resuelve con:** Spec §7.5; `01-spec-RF-05.md` C24;
  `01-spec-RF-14.md` §3 NO.
- P7 (para RF-10 e INT-1) · ¿Quién calcula y pasa a la simulación las series `ema50` y `atr14` por activo (en 4h, la
  EMA50 diaria alineada con `alinearDiario` de RF-09)? RF-10 dice que corre «con el motor (RF-05, RF-06, RF-07)» pero no
  nombra esas series; sin ellas la corrida no sale por EMA50 y el trailing falla con el error de C16 · **Bloquea:** no
  · **Se resuelve con:** `01-spec-RF-10.md` §3 SÍ; Spec §5.1 RN-11; spec INT-1.

## 8. Fuera de la Spec
- Nada: el issue #7 pide RF-06 tal como está en la Spec §3.3; los huecos de detalle quedan como S1–S10 y P1–P7.

---

<!-- 01-spec-RF-07.md -->
# Spec · tarea 7 · RF-07 · Veto macro y fin de semana (bloque 3 de la tanda)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 3 · motor, con RF-05 y RF-06)

## 1. Objetivo
El motor de `radar-core` gana tres frenos de entrada: no entra en las 24 h previas a FOMC, CPI o NFP cuando la
variante «con veto» está activa (RN-13), no entra el viernes en índices y oro, y no deja que el riesgo abierto en CFD
supere el 2 % (el que cruza el fin de semana, RN-12). El backtest gana además la carga de `events/*.csv` y de los valores
de `params.yaml` que esos frenos usan. Así el bloque `veto` de la matriz (RN-26) compara con y sin veto, y el radar, que
importa el mismo motor, frena lo mismo que se probó (Spec §1.5 reglas 2 y 5).

## 2. Contexto (fuentes)
- **Spec §3.3 RF-07** (requisito y «Listo cuando»: la señal del día previo a FOMC no entra; la señal de un viernes en
  ^SPX no entra; el riesgo abierto el viernes al cierre nunca supera 2 %) · **§3.4** bloque 3 (motor, vetos).
- **Spec §5.1 RN-12** (fin de semana: sin entradas nuevas en índices y oro el viernes; riesgo abierto en CFD cruzando
  fin de semana ≤ 2 %; la reducción del 50 % es Fase 3) · **RN-13** (veto macro 24 h; fechas históricas en `events/`;
  con y sin; `veto_macro: true/false` tras el bloque «veto») · **RN-04** (riesgo abierto con el stop actual, BE aporta
  0) · **RN-14** (BTC solo spot) · **§5.4 RN-26** (bloque `veto`) · **§1.5 regla 5** (≤ 2 % cruzando fin de semana).
- **Spec §5.7 RN-34 y RN-37** (las mismas validaciones en el radar, antes de emitir): leídas para que backtest y radar
  frenen igual; RN-37 choca en un detalle con RF-07 (ver P1).
- **Spec §7.3** (OANDA: instrumentos CFD) · **§11 RT-11** (BTC nunca en CFD) · **§7.5** (`exit_reason` trae `veto`; P5).
- **Spec §10 RNF-02** y **§11 RT-01** (radar-core puro, sin `node:*`/`npm:*`/`jsr:*`, sin `Date.now()`) · **ADR-002**.
- Specs hermanas de la tanda (leídas en esta vuelta):
  - `01-spec-RF-05.md` §3 SÍ: `tipos.ts` ya trae `Instrumento.clase` ∈ `indice`, `oro`, `plata`, `forex`, `cripto`;
    `simular.ts` y `portafolio.ts` colocan, llenan y rechazan con `motivo`; las órdenes colocadas cuentan con su riesgo
    planificado (S10) y el orden de comprobaciones es el de su S11. Su §3 NO deja a RF-07 el veto macro, el viernes y el
    2 %; su §6 dice que RF-07 agrega motivos y frenos «sin cambiar los de RF-05». Su C29 ya exige que ningún caso de
    índice u oro tenga vela de señal o de llenado en viernes.
  - `01-spec-RF-02.md` C5 (`fin_de_semana.riesgo_max_pct` 2, `veto_macro.horas_previas` 24, `veto_macro.eventos`
    [fomc, cpi, nfp], `veto_macro.variantes` [true, false]) y C8 (h) (`clase` por activo en `instruments.yaml`); su §3 NO
    deja «el uso de los yaml por … los vetos» a RF-07 (entre otras).
  - `01-spec-RF-04.md` §3 SÍ: `events/{fomc,cpi,nfp}.csv` con encabezado `date_utc,event,source_url` y `date_utc` =
    `AAAA-MM-DD`, sin hora; su §1 dice que los leen la matriz (RF-10) y el veto macro (RF-07); su §3 NO deja a RF-07
    «aplicar el veto macro o el de fin de semana a una señal».
  - `01-spec-RF-10.md` §3 SÍ: una corrida simula «con el motor (RF-05, RF-06, RF-07)» y cada corrida lleva `veto_macro`
    (bloque `veto` con `true` y `false`); no nombra la lectura de `events/*.csv` (ver P7 y §6).
  - `01-spec-RF-06.md` y `01-spec-RF-09.md` §3 NO dejan a RF-07 el veto macro y el viernes; Grep `→ #7 RF-07` en las demás
    specs no trae nada más.
- Issue #7 §Respuestas, último punto: si la Spec no alcanza, el supuesto más conservador (el que no cambia ninguna
  regla de trading) y va a los pendientes del PR. Base de S1–S9 y P1–P7.
- Mapa: RF-07, RN-12 y RN-13 sin ⚠. Fuente del requisito en esta tanda con llave: la Spec (el plan
  `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` solo asigna RF-07 al bloque 3).
- Código actual (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `radar-core` lo crea RF-01,
  `packages/backtest` RF-02, `src/eventos/` RF-04 y `motor/` RF-05, en esta misma tanda. Nada de RF-07 está hecho.

## 3. Alcance
**SÍ**
- `packages/radar-core/src/motor/vetos.ts` (funciones puras):
  - `vetoMacro(tiempoSenalUtc, eventos, horasPrevias)` → `true` si algún evento de la lista cae en la ventana: un
    evento con fecha E ocupa el día UTC entero `[E 00:00Z, E+1 00:00Z)` y veta si `tiempoSenalUtc + horasPrevias ≥
    E 00:00Z` y `tiempoSenalUtc < E+1 00:00Z` (S3). `eventos` = `{ fechaUtc: 'AAAA-MM-DD', evento: string }[]`.
  - `bloqueaViernes(clase, tiempoCierreVelaUtc)` → `true` si `clase` es `indice` u `oro` y la fecha UTC de
    `tiempoCierreVelaUtc` es viernes (S1, S4).
  - `esCfd(clase)` → `true` salvo `cripto` (S5).
  - `riesgoAbiertoCfd(posiciones)` → suma de `max(0, riesgoPct)` de las posiciones y órdenes colocadas con clase CFD
    (`{ clase, riesgoPct }[]`, `riesgoPct` con el stop actual; RN-04, S6).
  - `cabeEnFinDeSemana(riesgoAbiertoCfdPct, riesgoNuevaPct, clase, riesgoMaxPct)` → `true` si la clase no es CFD o si
    `riesgoAbiertoCfdPct + riesgoNuevaPct ≤ riesgoMaxPct` (S6, S7).
- En `tipos.ts`: los motivos de rechazo `veto_macro`, `viernes` y `fin_de_semana_riesgo`, y en la configuración de la
  simulación `vetoMacro` (boolean, la variante de RN-13), `eventosMacro`, `horasPreviasVeto` y `riesgoMaxFinDeSemanaPct`,
  los cuatro obligatorios (sin valor por defecto dentro del motor: los valores salen de `params.yaml`). `Instrumento.clase`
  ya lo trae RF-05 y no se cambia.
- Enganche en la simulación (`simular.ts` / `portafolio.ts`), con estos motivos de rechazo:
  - al colocar la orden de una señal: `viernes` si `bloqueaViernes(clase, cierre de la vela de señal)`; `veto_macro` si
    `vetoMacro` está activo y `vetoMacro(cierre de la vela de señal, eventosMacro, horasPreviasVeto)` da `true`;
    `fin_de_semana_riesgo` si `cabeEnFinDeSemana(...)` da `false` con el riesgo real de la nueva;
  - al procesar la vela siguiente (la del llenado): si `bloqueaViernes(clase, cierre de esa vela)`, la orden vence sin
    llenarse con motivo `viernes` (RN-12 «sin entradas nuevas el viernes»; S4).
- Las reglas del viernes y del 2 % rigen siempre; el veto macro solo con `vetoMacro = true` (RN-13 se prueba con y sin).
- Exportar las funciones de `vetos.ts` desde `packages/radar-core/src/mod.ts`.
- `vetos.ts` sin imports `node:*`, `npm:*`, `jsr:*`, sin `Date.now()`, `new Date()` sin argumento, `Math.random()` ni
  `process.env` (RT-01, RNF-02).
- `packages/backtest/src/eventos/cargar.ts` (Node; lo que `radar-core` no puede hacer por RT-01):
  - `cargarEventosMacro(dirEventos, eventos)` lee `<dirEventos>/<e>.csv` por cada `e` de la lista (p. ej. `['fomc',
    'cpi', 'nfp']`) y devuelve `{ fechaUtc, evento: e }[]` ordenado por `fechaUtc` y luego por `evento`; falla con un
    error que nombra el archivo si falta, si su encabezado no es `date_utc,event,source_url`, si una `date_utc` no es
    `AAAA-MM-DD` o si no tiene filas (S9). No repite la validación de años de RF-04 ni la modifica.
  - `opcionesVetos(params, vetoMacro, dirEventos)` arma las cuatro opciones de la simulación desde `params.yaml` ya
    parseado: `horasPreviasVeto` = `veto_macro.horas_previas`, `riesgoMaxFinDeSemanaPct` = `fin_de_semana.riesgo_max_pct`,
    `eventosMacro` = `cargarEventosMacro(dirEventos, veto_macro.eventos)` y `vetoMacro` el que recibe (la corrida de
    RF-10 lo toma de su `veto_macro`). Con `vetoMacro = false` no lee archivos y deja `eventosMacro = []`.

**NO**
- Llenado, gap, costos, financiación, tamaño, escalera, topes y los límites de RN-04 y RN-14 (`fills.ts`, `costos.ts`,
  `financiacion.ts`, `tamano.ts`, `escalera.ts`, el resto de `portafolio.ts`) (→ #7 RF-05 · Spec §3.3, su §3 SÍ): RF-07
  solo agrega sus tres frenos y no cambia ningún resultado de esos módulos ni sus fixtures `fixtures/casos/*.json`.
- Reducir 50 % el viernes una posición no en BE ante un evento del lunes o martes: es Fase 3 en backtest y solo aviso en
  v1 (Spec §5.1 RN-12; bloque `guardian` «Fase 3», Spec §5.4 RN-26). La excluyen también RF-05, RF-06 e INT-1.
- Cerrar o achicar posiciones el viernes para bajar el riesgo a 2 %: la Spec no define esa salida (P2); tampoco una
  salida con motivo `veto` (P5).
- Llamar `opcionesVetos` desde la corrida y pasar sus opciones al motor en cada corrida y bloque, incluido el `veto` con
  y sin (→ #7 RF-10 · Spec §3.3 RF-10, RN-26; su §3 SÍ «con el motor (RF-05, RF-06, RF-07)» y `veto_macro` por corrida).
  Ver P7.
- Escribir o cambiar `packages/backtest/config/**` (`params.yaml`, `instruments.yaml`: pre-registro, riesgo alto),
  incluida la `clase` por activo (→ #7 RF-02 · Spec §3.3, su C5 y C8 h).
- Bajar, validar por año o escribir las fechas de eventos, y tocar `packages/backtest/src/eventos/eventos.ts`, `fed.ts`,
  `bls.ts` o `packages/backtest/events/*.csv` (→ #7 RF-04 · Spec §3.3, su §3 SÍ).
- Las validaciones del radar en vivo RN-34 y RN-37, incluida «la señal del viernes se coloca el domingo» (Tanda 2, Spec
  §3.1 y §5.7).
- Dependencias nuevas, refactor de otros módulos de `motor/` o tocar `supabase/**`, `apps/**` o `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/vetos.ts` | crear | `vetoMacro`, `bloqueaViernes`, `esCfd`, `riesgoAbiertoCfd`, `cabeEnFinDeSemana` |
| `packages/radar-core/src/motor/vetos.test.ts` | crear | C1–C6 |
| `packages/radar-core/src/motor/vetos-simular.test.ts` | crear | C7–C11 (simulación con los frenos) |
| `packages/radar-core/src/motor/tipos.ts` | modificar (lo crea RF-05 en el bloque 3) | motivos `veto_macro`, `viernes`, `fin_de_semana_riesgo`; opciones `vetoMacro`, `eventosMacro`, `horasPreviasVeto`, `riesgoMaxFinDeSemanaPct` |
| `packages/radar-core/src/motor/simular.ts` | modificar (lo crea RF-05) | llamar a `vetoMacro` y `bloqueaViernes` al colocar y al llenar |
| `packages/radar-core/src/motor/portafolio.ts` | modificar (lo crea RF-05) | llamar a `riesgoAbiertoCfd` y `cabeEnFinDeSemana` tras los límites de RN-04 |
| `packages/radar-core/src/motor/casos.test.ts` | modificar (lo crea RF-05) | solo pasar al motor las cuatro opciones de C12; ningún caso ni resultado esperado cambia |
| `packages/radar-core/src/mod.ts` | modificar (lo crea RF-01) | exportar las funciones de `vetos.ts` |
| `packages/backtest/src/eventos/cargar.ts` | crear | `cargarEventosMacro` y `opcionesVetos` |
| `packages/backtest/src/eventos/cargar.test.ts` | crear | C13–C14 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

Convenciones: horas en UTC; 2024-02-29 es jueves, 2024-03-04 lunes, 2024-03-05 martes, 2024-03-06 miércoles, 2024-03-07
jueves, 2024-03-08 viernes, 2024-03-11 lunes, 2024-03-19 martes y 2024-03-20 miércoles. En C7–C11, «instrumento de
prueba» = sin clúster ni dirección USD, `permiteCorto` true, `valorPorPaso` 1, `margenPct` 5 %, costos y tasas 0;
capital 5.000 USD, drawdown 0 (escalón 1 %), gestión `sin_be`, `horasPreviasVeto` 24 y `riesgoMaxFinDeSemanaPct` 2.
«Señal de prueba» = larga con nivel 100, stop 85 y objetivo 130 (3 pasos, riesgo real 45 USD = 0,9 %, nocional 300 USD),
y «vela de llenado» = O 99,5 · H 101 · L 99 · C 100,5 (llena a 100 y no toca stop ni objetivo). Los porcentajes de
riesgo son del capital (1 = 1 %); tolerancia 1e-9.

**Del cambio**

*Veto macro (RN-13)*
- **C1** · Dado `eventos = [{ fechaUtc: '2024-03-20', evento: 'fomc' }]` y `horasPrevias = 24` · Cuando se llama
  `vetoMacro` con `'2024-03-19T20:00:00Z'` (cierre diario del día previo), `'2024-03-19T00:00:00Z'` (borde),
  `'2024-03-19T01:00:00Z'` (vela 4h del día previo) y `'2024-03-20T16:00:00Z'` (el mismo día) · Entonces las cuatro
  devuelven `true`
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C1 · veta el día previo y el día del evento»
- **C2** · Dado el mismo `eventos` y `horasPrevias = 24` · Cuando se llama `vetoMacro` con `'2024-03-18T20:00:00Z'`,
  `'2024-03-18T23:59:59Z'` y `'2024-03-21T00:00:00Z'`, y con `'2024-03-19T20:00:00Z'` pero `eventos = []` · Entonces las
  cuatro devuelven `false`
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C2 · fuera de la ventana no veta»
- **C3** · Dado `eventos = [{ fechaUtc: '2024-04-05', evento: 'nfp' }, { fechaUtc: '2024-04-10', evento: 'cpi' }]` y
  `horasPrevias = 24` · Cuando se llama `vetoMacro` con `'2024-04-04T20:00:00Z'`, `'2024-04-09T20:00:00Z'` y
  `'2024-04-07T20:00:00Z'` · Entonces devuelve `true`, `true` y `false`
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C3 · NFP y CPI vetan igual que FOMC»

*Viernes y 2 % (RN-12)*
- **C4** · Dado ningún estado previo · Cuando se llama `bloqueaViernes` con (`indice`, `'2024-03-08T21:00:00Z'`),
  (`oro`, `'2024-03-08T22:00:00Z'`), (`forex`, `'2024-03-08T22:00:00Z'`), (`cripto`, `'2024-03-08T21:00:00Z'`),
  (`plata`, `'2024-03-08T22:00:00Z'`), (`indice`, `'2024-03-07T21:00:00Z'`) e (`indice`, `'2024-03-11T20:00:00Z'`) ·
  Entonces devuelve `true`, `true`, `false`, `false`, `false`, `false` y `false`
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C4 · viernes solo en índices y oro»
- **C5** · Dado `[{ clase: 'indice', riesgoPct: 1 }, { clase: 'oro', riesgoPct: 0 }, { clase: 'cripto', riesgoPct: 1 },
  { clase: 'forex', riesgoPct: -0.3 }, { clase: 'plata', riesgoPct: 0.4 }]` · Cuando se llama `riesgoAbiertoCfd` ·
  Entonces devuelve 1,4 (la cripto no suma; BE aporta 0; el stop a favor no resta); y `esCfd` da `false` solo para
  `cripto` entre las cinco clases
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C5 · riesgo abierto en CFD»
- **C6** · Dado `riesgoMaxPct = 2` · Cuando se llama `cabeEnFinDeSemana` con (1; 0,9; `forex`), (1; 1; `indice`),
  (1,1; 0,95; `oro`) y (1,9; 1; `cripto`) · Entonces devuelve `true` (1,9), `true` (2,0), `false` (2,05) y `true`
  (cripto no es CFD)
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C6 · el 2 % al colocar la orden»

*En la simulación (RF-07 «Listo cuando»)*
- **C7** · Dado un instrumento de prueba de clase `indice`, `eventosMacro = [{ fechaUtc: '2024-03-20', evento: 'fomc' }]`,
  la señal de prueba al cierre de la vela del 2024-03-19 (`20:00Z`) y la vela de llenado el 2024-03-20 · Cuando el motor
  simula con `vetoMacro = true` · Entonces no se coloca orden y la señal queda rechazada con motivo `veto_macro`; con
  `vetoMacro = false` (o con `vetoMacro = true` y `eventosMacro = []`) la orden se llena el 2024-03-20 a 100
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C7 · la señal del día previo a FOMC no entra»
- **C8** · Dado la señal de prueba al cierre del viernes 2024-03-08 (`21:00Z`) y la vela de llenado el lunes 2024-03-11 ·
  Cuando el motor simula con el instrumento de prueba de clase `indice` (el caso ^SPX del «Listo cuando»), luego `oro` y
  luego `forex` · Entonces con `indice` y con `oro` no se coloca orden y queda rechazada con motivo `viernes`; con `forex`
  se llena el 2024-03-11 a 100
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C8 · la señal de un viernes en índice u oro no entra»
- **C9** · Dado la señal de prueba al cierre del jueves 2024-03-07 y la vela de llenado el viernes 2024-03-08 · Cuando el
  motor simula con clase `indice` y con clase `forex` · Entonces con `indice` la orden vence sin llenarse con motivo
  `viernes` y no hay operación; con `forex` se llena el 2024-03-08 a 100
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C9 · sin llenados el viernes en índices y oro»
- **C10** · Dado una posición abierta en el instrumento de prueba A (clase `indice`), llenada el jueves 2024-02-29, con
  riesgo actual 1 %; la señal de prueba en B (clase `forex`) al cierre del martes 2024-03-05; y la señal de prueba en C
  (clase `indice`) y en D (clase `cripto`) al cierre del miércoles 2024-03-06, con C antes que D por `id` · Cuando el
  motor simula del 2024-03-05 al 2024-03-07 con velas de llenado · Entonces B se coloca (CFD 1 % + 0,9 % = 1,9 %), C
  queda rechazada con motivo `fin_de_semana_riesgo` (1,9 % + 0,9 % = 2,8 % > 2 %; el límite de RN-04, 1,9 % + 1 % = 2,9 %
  ≤ 3 %, no la rechaza) y D se coloca; y si el stop de A está en BE (riesgo actual 0), B y C se colocan (0,9 % + 0,9 % =
  1,8 %)
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C10 · riesgo abierto en CFD hasta 2 %»
- **C11** · Dado los instrumentos de prueba A y C (clase `indice`), B (clase `forex`) y D (clase `cripto`), una vela de
  llenado por día hábil (lunes a viernes) del 2024-03-04 al 2024-03-11 en cada uno y la señal de prueba al cierre de cada
  vela del 2024-03-04 al 2024-03-08 en cada instrumento · Cuando el motor simula ese tramo · Entonces tras el cierre de
  cada vela, y en particular la del viernes 2024-03-08, `riesgoAbiertoCfd` de las posiciones abiertas y las órdenes
  colocadas es ≤ 2 %, y la simulación registró al menos un rechazo `fin_de_semana_riesgo` y al menos uno `viernes`
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C11 · el viernes al cierre nunca supera 2 %»
- **C12** · Dado los casos construidos de RF-05 (`packages/radar-core/fixtures/casos/e1.json`, `e2.json`, `e3.json`) y
  `casos.test.ts` pasando al motor `vetoMacro = true`, `eventosMacro = []`, `horasPreviasVeto` 24 y
  `riesgoMaxFinDeSemanaPct` 2 · Cuando se corre `pnpm --filter radar-core exec vitest run src/motor/casos.test.ts` ·
  Entonces termina con código 0 con los resultados esperados que escribió RF-05 (los frenos de RF-07 no cambian ningún
  caso: su C29 ya deja fuera los viernes en índice u oro)
  · **Verifica:** el comando, código 0 (es el test de RF-05 corrido con los frenos enganchados; no hay test nuevo)
- **C13** · Dado una carpeta temporal con `fomc.csv` (`date_utc,event,source_url` y las filas `2024-03-20,FOMC
  ejemplo,https://www.federalreserve.gov/ejemplo` y `2024-01-31,FOMC ejemplo,https://www.federalreserve.gov/ejemplo`),
  `cpi.csv` (una fila `2024-03-12`) y `nfp.csv` (una fila `2024-03-08`), con el mismo encabezado · Cuando se llama
  `cargarEventosMacro(dir, ['fomc', 'cpi', 'nfp'])` · Entonces devuelve exactamente `[{ fechaUtc: '2024-01-31', evento:
  'fomc' }, { fechaUtc: '2024-03-08', evento: 'nfp' }, { fechaUtc: '2024-03-12', evento: 'cpi' }, { fechaUtc:
  '2024-03-20', evento: 'fomc' }]`; y lanza un error cuyo mensaje contiene `nfp.csv` si `nfp.csv` falta, si solo tiene el
  encabezado, si su encabezado es `date,event,source_url` o si una fila trae `2024-3-8`
  · **Verifica:** `packages/backtest/src/eventos/cargar.test.ts` › «C13 · carga los eventos macro y falla nombrando el archivo»
- **C14** · Dado `params` con `veto_macro.horas_previas` 24, `veto_macro.eventos` [fomc, cpi, nfp] y
  `fin_de_semana.riesgo_max_pct` 2, y la carpeta de C13 · Cuando se llama `opcionesVetos(params, true, dir)` y
  `opcionesVetos(params, false, dirInexistente)` · Entonces la primera devuelve `vetoMacro` true, `horasPreviasVeto` 24,
  `riesgoMaxFinDeSemanaPct` 2 y los 4 eventos de C13; la segunda devuelve `vetoMacro` false, `eventosMacro` `[]`, 24 y 2,
  sin error aunque la carpeta no exista
  · **Verifica:** `packages/backtest/src/eventos/cargar.test.ts` › «C14 · opciones de los vetos desde params.yaml»
- **C15** · Dado `vetos.ts` construido · Cuando se corre
  `grep -nE "from ['\"](node|npm|jsr):|Date\.now|new Date\(\)|Math\.random|process\.env" packages/radar-core/src/motor/vetos.ts`
  y luego `pnpm deno:check` · Entonces el grep no imprime nada (código 1) y `pnpm deno:check` termina con código 0
  · **Verifica:** los dos comandos (RT-01 no se prueba con Vitest; no se pudieron correr al redactar porque
    `packages/radar-core/` aún no existe: lo crea RF-01 en el bloque 1)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. Funciones puras, un lector de archivos locales y tests con datos inventados en carpetas
  temporales; sin escrituras a la base (Supabase) ni al orquestador (n8n), sin red.
- **Riesgo de producto:** estos frenos deciden cuántas operaciones cuenta el backtest (RN-28 pide ≥ 300). Con S4, en
  diario no entran en índices y oro ni las señales del jueves (se llenarían el viernes) ni las del viernes; con S6, el
  riesgo abierto en CFD queda en ≤ 2 % toda la semana, no solo el viernes. Por eso P1 y P2 van primero en los pendientes
  del PR para que Sergio los confirme antes de la corrida (el merge firma el pre-registro).
- **Riesgo de coordinación:** RF-10 compone el motor «con RF-07» y fija `veto_macro` por corrida, pero su spec no nombra
  la carga de `events/*.csv`. Esta RF la deja lista (`opcionesVetos`); si la corrida de RF-10 no la llama, el bloque
  `veto` compararía «con veto» sin eventos (iguales resultados) y nadie lo notaría. P7 lo deja para INT-1. Y
  `casos.test.ts` (de RF-05) se toca solo para pasarle las opciones nuevas, que son obligatorias.
- **Nivel esperado:** **medio** para esta RF por `packages/radar-core/src/motor/**` (`riesgo.reglas_proyecto`, excepto
  tests); `packages/backtest/src/eventos/cargar.ts` es bajo (como RF-04 §6). La tanda completa sale **alta** por otros
  bloques (`packages/backtest/config/**`, `supabase/migrations/**`, `.github/**`, `package.json`). Subiría a alto si esta
  RF tocara `packages/backtest/config/**` (lo excluye §3 NO).
- **S1** · «El viernes» es el día de la semana de la fecha UTC del cierre de la vela (`tiempoCierreUtc`): las velas
  diarias cierran a 20:00–22:00 UTC (16:00–17:00 NY, RN-19 y RF-02 C8 g), así que coincide con el viernes de Nueva York.
  En 4h, una vela que cierra el viernes 00:00–04:00 UTC (jueves en la noche en NY) también cuenta como viernes: es la
  lectura que más frena. Fuente: RN-12, RN-19.
- **S2** · El veto macro aplica a todos los activos y a los eventos de la lista (RN-13 no los separa por activo); solo con
  `vetoMacro = true`. El viernes y el 2 % rigen siempre (RN-12 no es una variante). Fuente: RN-12, RN-13, RN-26.
- **S3** · Un evento ocupa su día UTC entero porque `events/*.csv` trae solo la fecha (RF-04): así se garantiza «sin
  entradas en las 24 h previas» sea cual sea la hora del anuncio. Efecto: también se veta la señal que cierra el mismo
  día del evento. Fuente: RN-13; `01-spec-RF-04.md` §3 SÍ. Ver P3.
- **S4** · «Sin entradas nuevas el viernes» (RN-12) se aplica al llenado (la vela del llenado no puede cerrar en
  viernes) y, por el «Listo cuando» de RF-07 («una señal viernes en ^SPX no entra»), también a la señal (la vela de
  señal no puede cerrar en viernes). Se cumplen las dos fuentes a la vez. Ver P1.
- **S5** · CFD = toda clase salvo `cripto`: los instrumentos de OANDA son CFD (Spec §7.3) y BTC y ETH son spot (RN-14,
  RT-11). Las clases por activo las fija `01-spec-RF-02.md` C8 (h). Fuente: RN-12 «en CFD».
- **S6** · El 2 % se comprueba al colocar cada orden en un CFD, con el riesgo abierto en CFD (posiciones y órdenes
  colocadas sin llenar, con su riesgo planificado, como `01-spec-RF-05.md` S10) más la nueva. Como el stop solo se mueve
  a favor (RN-23), ese riesgo no sube después, y el viernes al cierre queda ≤ 2 % sin mirar el futuro. Es la misma forma
  que RN-37 en el radar («validación antes de emitir»). Fuente: RN-12, RN-37. Ver P2.
- **S7** · La nueva entra al 2 % con su riesgo real, no con `max(1 %, real)`: RN-12 no habla de «+ 1 %» como RN-04.
  Fuente: RN-04 frente a RN-12.
- **S8** · Si en una misma señal aplica más de un motivo, se registra el primero de este orden: `viernes`, `veto_macro`,
  los de RF-05 en el orden de su S11, `fin_de_semana_riesgo`. Solo fija la etiqueta para que el test sea determinista; no
  cambia qué señal entra.
- **S9** · Un archivo de eventos pedido sin filas hace fallar la carga (no se corre «con veto» sin eventos): es lo
  conservador, porque un veto vacío daría el mismo resultado que «sin veto» y el bloque `veto` (RN-26) no mediría nada.
  RF-04 C20 ya hace fallar `velas` si un archivo queda solo con el encabezado. Fuente: RN-13, RN-26; `01-spec-RF-04.md` C20.

## 7. Preguntas abiertas
Todas con supuesto y sin bloquear (Respuesta del issue: «toma el supuesto más conservador… y déjalo en los pendientes
del PR»). Son para Sergio en la lista de pendientes del PR, salvo P7, que es de coordinación de la tanda.
- P1 · El viernes: RN-12 prohíbe entradas (llenados) el viernes en índices y oro; RF-07 pide que la señal del viernes no
  entre; RN-37 (radar, Tanda 2) dice que la señal del viernes «se coloca el domingo». Esta spec aplica RN-12 y RF-07 a la
  vez (S4), así que en diario no entran ni la señal del jueves ni la del viernes. ¿Es lo que quieres, y el radar de la
  Tanda 2 se ajusta a eso (Spec §1.5 regla 2)? · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-12, §3.3 RF-07,
  §5.7 RN-37
- P2 · El 2 % del fin de semana: ¿se cumple rechazando entradas que lo superen (esta spec, S6: en la práctica el riesgo
  en CFD queda ≤ 2 % toda la semana) o cerrando posiciones el viernes (la Spec no define esa salida)? · **Bloquea:** no ·
  **Se resuelve con:** Spec §5.1 RN-12, §5.7 RN-37
- P3 · Los eventos traen solo la fecha (RF-04): ¿se veta también la señal que cierra el mismo día del evento, después del
  anuncio? Esta spec dice que sí (S3); con la hora del anuncio en `events/*.csv` se podría afinar · **Bloquea:** no ·
  **Se resuelve con:** Spec §5.1 RN-13, §3.3 RF-04
- P4 · ¿La plata (XAGUSD, activo no visto) cuenta como «oro» para la regla del viernes? Esta spec la deja fuera (lectura
  literal de RN-12); DAX sí cuenta como índice · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-12, §6.2 `activos`
- P5 · Spec §7.5 lista `veto` como `exit_reason`, pero ninguna RN define una salida por veto en v1 (la reducción del 50 %
  de RN-12 es Fase 3). RF-07 no produce salidas `veto`; ¿se quita de §7.5 o queda reservada para la Fase 3? · **Bloquea:**
  no · **Se resuelve con:** Spec §7.5, §5.1 RN-12, RF-14
- P6 · Una orden que se llena con gap tiene un riesgo real mayor que el planificado; esta spec mide el 2 % con el riesgo
  al colocar y no anula el llenado (la orden ya está en el broker). ¿Basta? · **Bloquea:** no · **Se resuelve con:** Spec
  §5.1 RN-12, §5.6 RN-32
- P7 (para RF-10 e INT-1) · `01-spec-RF-10.md` §3 SÍ simula «con el motor (RF-05, RF-06, RF-07)» y lleva `veto_macro` por
  corrida, pero no dice que lea `events/*.csv`: ¿la corrida llama `opcionesVetos(params, veto_macro, 'events')` de esta RF
  y pasa sus cuatro opciones al motor? INT-1 puede probarlo con una corrida `veto` cuyo «con» y «sin» difieran ·
  **Bloquea:** no · **Se resuelve con:** Spec §3.3 RF-10, §5.4 RN-26; `01-spec-RF-10.md` §3 SÍ; `01-spec-INT-1.md`

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-07 tal como está en la Spec §3.3. El orden de los motivos (S8) y el fallo
  con un archivo de eventos vacío (S9) no están en la Spec y se fijan para que el motor sea determinista (RNF-02) y el
  bloque `veto` mida algo; no son reglas de trading nuevas.
