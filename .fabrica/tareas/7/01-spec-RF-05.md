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
  **RN-04** posiciones y clústeres · **RN-06** entrada · **RN-10** salidas por tiempo · **RN-14** dirección · **RN-15**
  costos · **RN-16** financiación. Spec §5.2 **RN-22** (salida por tiempo de E3: 15 velas) y **RN-08** (objetivo).
  Spec §5.6 **RN-32** (stop con gap: R real). Spec §5.8 (mirar el futuro, costos, financiación, tamaño, portafolio).
- Spec §10 **RNF-02** (determinismo, sin `Date.now()`) · Spec §11 **RT-01** (`radar-core` sin `node:*`/`npm:*`/`jsr:*`,
  imports relativos con `.ts`, `deno check` sobre `src/mod.ts`) · Spec §2.3 **DE-02** y **DE-12** (TypeScript; tests con
  fixtures, sin red) · ADR-002.
- Respuestas del issue, «Motor (RF-05, RF-09)»: casos construidos con resultado conocido, escritos a mano en el fixture;
  nadie revisa gráficos. Y «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que no
  cambia ninguna regla de trading) y déjalo en los pendientes del PR».
- `factory.config.json` → `riesgo.reglas_proyecto`: `packages/radar-core/src/motor/**` es **medio** (excepto tests).
- Mapa de la Spec: RF-05 sin ⚠. Skills de proyecto: `stack-app` §Paquetes (radar-core puro, tests co-ubicados),
  `reglas-proyecto` §Decisiones (§1.5). Fuente del requisito en esta tanda con llave: la Spec (el plan
  `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` dice «Norma: la Spec … si algo choca, manda la Spec»).

## 3. Alcance
**SÍ**
- `fills.ts` (RN-06): orden stop válida solo durante la vela siguiente a la de señal; llenado al nivel, o al open si el
  open ya pasó el nivel; sin toque, la orden vence sin operación. Recorrido intravela declarado O→H→L→C: cada orden
  (entrada, stop, objetivo) se ejecuta en el primer tramo que cruza su nivel; si el open ya lo pasó, al open.
- Salida por stop con gap al open y R real (RN-32); salida por objetivo (precio fijo de la señal, RN-08).
- Salidas por tiempo que exigen los casos de RF-05: RN-10 (día 15 calendario sin haber tocado +1R → cierre de esa vela;
  día 25 → cierre siempre) y, en E3, 15 velas sin objetivo → cierre (RN-22).
- `costos.ts` (RN-15): medio spread + slippage por instrumento (valor alto del rango, dato del instrumento), en
  puntos o en % del nocional, cobrado en la entrada y en la salida.
- `financiacion.ts` (RN-16): nocional × tasa / 365 × días, con día triple el viernes en índices y el miércoles en oro y
  forex; tasa negativa = abono; tasa 0 = sin cargo.
- `tamano.ts` (RN-03): `pasos = floor(riesgo ÷ (distancia × valor_por_paso))`; operación saltada si el riesgo real queda
  fuera del rango ejecutable o si el margen supera 25 % del capital libre; queda contada como saltada con motivo.
- `escalera.ts` (RN-02): escalón por drawdown, subida de escalón, rachas de pérdidas, semana a −3 % y topes de 2
  entradas por día y 4 por semana.
- `portafolio.ts` (RN-04, RN-14): máximo 3 posiciones; 1 por clúster en la misma dirección (clústeres de RN-04); riesgo
  abierto + nueva ≤ 3 %; riesgo neto en dirección USD ≤ 2 %; margen usado ≤ 30 % y nocional total ≤ 3× el capital;
  corto en un activo sin `permite_corto` no se opera; calendario único de los activos ordenado por hora UTC.
- R neto por operación = resultado en USD neto de costos y financiación ÷ 1R en USD.
- Casos construidos en `packages/radar-core/fixtures/casos/` (≥ 5 por estrategia, con los 5 tipos que pide RF-05) y su
  test; test de propiedad «sin mirar el futuro».
- Exportar el motor desde `packages/radar-core/src/mod.ts`.

**NO**
- Variantes de gestión `sin_be`, `be_1r`, `be_1_5r`, `trailing_2atr` y la salida por cierre contra la EMA50; el test
  propio de RF-06 «el día 15 cuenta días calendario» (→ RF-06, mismo bloque 3 de #7 · Spec §3.3 RF-06). Los casos de
  RF-05 corren con gestión `sin_be` y sin salida EMA50.
- Veto macro (24 h antes de FOMC, CPI, NFP), viernes sin entradas en índices y oro, y riesgo ≤ 2 % cruzando fin de
  semana (→ RF-07, mismo bloque 3 de #7 · Spec §3.3 RF-07 · RN-12 · RN-13).
- Las reglas que deciden la señal de E1, E2, E3 (tendencia, tramo, RSI, Bollinger, stop por tramo o ATR, tope de stop
  RN-07) y la comprobación de que las velas de cada caso disparan la señal de su estrategia (→ RF-09, bloque 4 de #7 ·
  Spec §3.3 RF-09 «Los casos construidos de RF-05 de cada estrategia»).
- Indicadores (→ RF-01) · lectura de `params.yaml` o `instruments.yaml` y `canonicalHash` (→ RF-02) · métricas,
  Monte Carlo y estadística (→ RF-08) · matriz de corridas y CLI `pnpm backtest correr` (→ RF-10): todos de #7, Spec §3.3.
- Reducción del 50 % el viernes por evento lunes o martes (RN-12, Fase 3) y reglas del guardián Fase 3 (RN-33).
- Leer archivos, red, `process.env` o la hora del sistema desde `src/motor/` (RT-01, RNF-02). Ninguna dependencia nueva.
- Tocar `packages/backtest/config/**`, `supabase/**`, `apps/**` o `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/tipos.ts` | crear | tipos de vela, señal, instrumento, orden, operación y motivo de salto o rechazo |
| `packages/radar-core/src/motor/fills.ts` | crear | llenado de la orden stop y recorrido O→H→L→C (RN-06, RN-32) |
| `packages/radar-core/src/motor/fills.test.ts` | crear | C1–C6 |
| `packages/radar-core/src/motor/costos.ts` | crear | costo por lado en puntos o en % (RN-15) |
| `packages/radar-core/src/motor/costos.test.ts` | crear | C7 |
| `packages/radar-core/src/motor/financiacion.ts` | crear | cargo diario con día triple (RN-16) |
| `packages/radar-core/src/motor/financiacion.test.ts` | crear | C8–C10 |
| `packages/radar-core/src/motor/tamano.ts` | crear | pasos, salto por riesgo y por margen (RN-03) |
| `packages/radar-core/src/motor/tamano.test.ts` | crear | C11–C13 |
| `packages/radar-core/src/motor/escalera.ts` | crear | escalón por drawdown, rachas, semana, topes (RN-02) |
| `packages/radar-core/src/motor/escalera.test.ts` | crear | C14–C17 |
| `packages/radar-core/src/motor/portafolio.ts` | crear | límites de RN-04, RN-14 y calendario único |
| `packages/radar-core/src/motor/portafolio.test.ts` | crear | C18–C22 |
| `packages/radar-core/src/motor/simular.ts` | crear | bucle señal → orden → llenado → salida, salidas por tiempo, R neto |
| `packages/radar-core/src/motor/simular.test.ts` | crear | C23–C25 |
| `packages/radar-core/src/motor/casos.test.ts` | crear | C26–C27 (corre los fixtures) |
| `packages/radar-core/fixtures/casos/e1.json` | crear | ≥ 5 casos E1 con resultado esperado escrito a mano |
| `packages/radar-core/fixtures/casos/e2.json` | crear | ≥ 5 casos E2 con resultado esperado escrito a mano |
| `packages/radar-core/fixtures/casos/e3.json` | crear | ≥ 5 casos E3 con resultado esperado escrito a mano |
| `packages/radar-core/src/mod.ts` | modificar | exportar el motor (el archivo lo crea RF-01, bloque 1) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

Convenciones de los ejemplos: velas diarias con `ts` = cierre de sesión en UTC; «vela i» = la de la señal; precios,
fechas y capital inventados; tolerancia 1e-6 en toda cifra.

**Del cambio**

*Llenados (RN-06, RN-32, RF-05 `fills.ts`)*
- **C1** · Dado una señal larga al cierre de la vela i con nivel de entrada 100,0 y la vela i+1 con O 99,5 · H 101,0 ·
  L 99,0 · C 100,5 · Cuando el motor procesa la vela i+1 · Entonces la operación se llena con fecha de la vela i+1 y
  precio 100,0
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
  H 104,5 · L 97,5 · C 99,0 · Cuando el motor procesa esa vela · Entonces la salida es por objetivo a 104,0 (el tramo
  O→H cruza el objetivo antes que el tramo H→L cruce el stop)
  · **Verifica:** `packages/radar-core/src/motor/fills.test.ts` › «C4 · misma vela larga: O→H→L→C da objetivo»
- **C5** · Dado una posición corta llenada a 100,0 con stop 102,0 y objetivo 96,0, y una vela posterior con O 99,0 ·
  H 102,5 · L 95,5 · C 97,0 · Cuando el motor procesa esa vela · Entonces la salida es por stop a 102,0
  · **Verifica:** `packages/radar-core/src/motor/fills.test.ts` › «C5 · misma vela corta: O→H→L→C da stop»
- **C6** · Dado una posición larga llenada a 100,0 con stop 98,0 y objetivo 104,0 · Cuando la vela siguiente abre a
  96,5 (y en otro caso, abre a 105,0) · Entonces sale por stop a 96,5 con motivo `stop` y R calculado con 96,5 (RN-32);
  en el otro caso sale por objetivo a 104,0 (supuesto S3)
  · **Verifica:** `packages/radar-core/src/motor/fills.test.ts` › «C6 · gap en la salida»

*Costos (RN-15, RF-05 `costos.ts`)*
- **C7** · Dado un instrumento con costo por lado de 1,0 punto y valor_por_paso 0,01 USD por punto, y una operación de
  250 pasos; y otro instrumento con costo por lado de 0,15 % (0,1 % + 0,05 %), 0,01 BTC, entrada 50.000 y salida 52.000
  · Cuando se calcula el costo de cada operación · Entonces el primero cuesta 5,0 USD (2 lados × 1,0 × 250 × 0,01) y el
  segundo 1,53 USD (0,0015 × 500 + 0,0015 × 520) (supuesto S4)
  · **Verifica:** `packages/radar-core/src/motor/costos.test.ts` › «C7 · costo ida y vuelta en puntos y en %»

*Financiación (RN-16, RF-05 `financiacion.ts`)*
- **C8** · Dado un índice largo con nocional 10.000 USD y tasa 6,39 %, llenado el lunes 2025-03-03 y salida el lunes
  2025-03-10 · Cuando se calcula la financiación · Entonces es 12,254795 USD (cierres lun–jue × 1 y viernes × 3 = 7 días)
  · **Verifica:** `packages/radar-core/src/motor/financiacion.test.ts` › «C8 · triple viernes en índices»
- **C9** · Dado llenado el martes 2025-03-04 y salida el jueves 2025-03-06, nocional 10.000 USD · Cuando se calcula
  para oro largo con tasa 6 % y para un índice largo con tasa 6,39 % · Entonces oro = 6,575342 USD (martes × 1 +
  miércoles × 3 = 4 días) e índice = 3,501370 USD (2 días)
  · **Verifica:** `packages/radar-core/src/motor/financiacion.test.ts` › «C9 · triple miércoles en oro y forex»
- **C10** · Dado un índice corto con tasa −1,39 % y nocional 10.000 USD llenado el martes 2025-03-04 y cerrado el
  miércoles 2025-03-05; un instrumento con tasa 0; y una operación llenada y cerrada el mismo día · Cuando se calcula la
  financiación · Entonces la primera es −0,380822 USD (abono), la segunda 0 y la tercera 0 (supuesto S5)
  · **Verifica:** `packages/radar-core/src/motor/financiacion.test.ts` › «C10 · tasa negativa, cero y mismo día»

*Tamaño (RN-03, RF-05 `tamano.ts`)*
- **C11** · Dado capital 5.000 USD, escalón 1 % (50 USD) y valor_por_paso 0,01 USD por punto · Cuando la distancia
  entrada–stop es 20 puntos y, en otro caso, 30 puntos · Entonces resultan 250 pasos (riesgo 50 USD = 1,0 %) y 166
  pasos (riesgo 49,8 USD = 0,996 %), ambos ejecutables; y con escalón 0,5 % (25 USD) y 20 puntos resultan 125 pasos
  (0,5 %), ejecutable (supuesto S6)
  · **Verifica:** `packages/radar-core/src/motor/tamano.test.ts` › «C11 · pasos con floor»
- **C12** · Dado capital 5.000 USD y valor_por_paso 0,1 USD por USD de precio · Cuando, con escalón 1 %, la distancia es
  300 (1 paso, riesgo 0,6 %) o 600 (0 pasos), y, con escalón 0,5 %, la distancia es 150 (1 paso, riesgo 0,3 %, bajo el
  0,35 % = 70 % de 0,5 %) · Entonces las tres quedan saltadas con motivo `riesgo_fuera_de_rango`, no generan operación y
  suman 3 a las saltadas por tamaño (supuesto S6)
  · **Verifica:** `packages/radar-core/src/motor/tamano.test.ts` › «C12 · salto por riesgo fuera de rango»
- **C13** · Dado capital 5.000 USD sin posiciones abiertas y una operación de nocional 12.500 USD · Cuando el
  `margen_pct` del instrumento es 5 % (margen 625 = 12,5 %) y, en otro caso, 20 % (margen 2.500 = 50 %) · Entonces la
  primera es ejecutable y la segunda queda saltada con motivo `margen`
  · **Verifica:** `packages/radar-core/src/motor/tamano.test.ts` › «C13 · salto por margen sobre 25 % del capital libre»

*Escalera (RN-02, RF-05 `escalera.ts`)*
- **C14** · Dado un pico de capital cerrado de 5.000 USD · Cuando el capital cerrado es 4.850 (DD 3 %), 4.800 (4 %),
  4.750 (5 %), 4.650 (7 %), 4.550 (9 %) y 4.500 (10 %) · Entonces el riesgo por operación es 1 %, 0,75 %, 0,75 %,
  0,5 %, 0,5 % y 0 %; con DD 7 % y 9 % toda entrada del mismo mes calendario UTC queda rechazada con motivo
  `escalera_sin_entradas_mes`; con DD 10 % toda entrada posterior queda rechazada con motivo `escalera_revision`
  (supuestos S7 y S8)
  · **Verifica:** `packages/radar-core/src/motor/escalera.test.ts` › «C14 · escalón por drawdown»
- **C15** · Dado el escalón 0,75 % alcanzado con DD 5 % · Cuando el DD vuelve a 3,9 % con 5 operaciones cerradas desde
  que se entró al escalón (y, en otro caso, con 4) · Entonces el riesgo vuelve a 1 % (con 4, sigue en 0,75 %)
  · **Verifica:** `packages/radar-core/src/motor/escalera.test.ts` › «C15 · subir escalón con ≥ 5 cerradas»
- **C16** · Dado DD 0 % · Cuando se cierran 3 pérdidas seguidas (R neto < 0) · Entonces el riesgo es 0,5 % hasta que
  se cierren 2 ganancias seguidas (R neto > 0); y Cuando se cierran 5 pérdidas seguidas, la 5.ª el 2025-03-05, Entonces
  toda entrada con llenado antes del 2025-03-12 queda rechazada con motivo `pausa_semana` (supuesto S7)
  · **Verifica:** `packages/radar-core/src/motor/escalera.test.ts` › «C16 · rachas de pérdidas»
- **C17** · Dado capital 5.000 USD al lunes 2025-03-03 y operaciones cerradas esa semana por −160 USD (−3,2 %) · Cuando
  llega una señal el jueves 2025-03-06 · Entonces queda rechazada con motivo `semana_menos_3`; y Dado 2 entradas
  llenadas el mismo día UTC (o 4 en la misma semana lunes–domingo UTC), Cuando llega la siguiente señal ese día (o esa
  semana), Entonces queda rechazada con motivo `tope_diario` (o `tope_semanal`) (supuesto S14)
  · **Verifica:** `packages/radar-core/src/motor/escalera.test.ts` › «C17 · semana a −3 % y topes»

*Portafolio (RN-04, RN-14, RF-05 `portafolio.ts`)*
- **C18** · Dado 3 posiciones abiertas en BE (riesgo 0) en instrumentos de prueba sin clúster ni dirección USD · Cuando
  llega una 4.ª señal en otro instrumento de prueba · Entonces queda rechazada con motivo `max_posiciones`
  · **Verifica:** `packages/radar-core/src/motor/portafolio.test.ts` › «C18 · máximo 3 posiciones»
- **C19** · Dado una posición larga abierta en S&P con riesgo 1 % · Cuando llegan, por separado, señales Nasdaq largo,
  EUR/USD largo, Nasdaq corto y EUR/USD corto · Entonces Nasdaq largo queda rechazado (`cluster_risk_on`), EUR/USD largo
  rechazado (`cluster_anti_usd`), y Nasdaq corto y EUR/USD corto aceptados; y Dado EUR/USD largo abierto, oro largo
  queda rechazado (`cluster_anti_usd`) (supuesto S9)
  · **Verifica:** `packages/radar-core/src/motor/portafolio.test.ts` › «C19 · un clúster por dirección»
- **C20** · Dado capital 5.000 USD e instrumentos de prueba sin clúster ni dirección USD, con riesgo abierto 2,1 % con el
  stop actual · Cuando llega una señal con riesgo real 0,9 % · Entonces queda rechazada con motivo `riesgo_abierto`
  (2,1 % + 1 % > 3 %); y Dado una posición en BE y otra con riesgo 1 %, la misma señal queda aceptada (supuesto S10)
  · **Verifica:** `packages/radar-core/src/motor/portafolio.test.ts` › «C20 · riesgo abierto + nueva ≤ 3 %»
- **C21** · Dado capital 5.000 USD, EUR/USD corto (riesgo 1 %) y oro corto (riesgo 1 %) abiertos · Cuando llega una
  señal Nasdaq corto con riesgo real 0,9 % · Entonces queda rechazada con motivo `riesgo_usd` (riesgo neto a favor del
  USD 1 % + 1 % + max(1 %, 0,9 %) = 3 % > 2 %); y Dado instrumentos de prueba sin clúster ni dirección USD y una
  posición abierta de nocional 12.500 USD con `margen_pct` 10 % (margen 1.250), una señal de nocional 5.000 USD queda
  rechazada con motivo `nocional` (17.500 > 15.000 = 3 × 5.000) y una de nocional 2.000 USD con `margen_pct` 20 %
  (margen 400; usado 1.650 > 1.500 = 30 %) queda rechazada con motivo `margen_portafolio` (supuesto S11)
  · **Verifica:** `packages/radar-core/src/motor/portafolio.test.ts` › «C21 · USD neto, nocional y margen»
- **C22** · Dado una señal corta en un instrumento con `permite_corto = false` · Cuando el motor la procesa · Entonces
  no se coloca orden y queda rechazada con motivo `sin_corto` (RN-14)
  · **Verifica:** `packages/radar-core/src/motor/portafolio.test.ts` › «C22 · BTC solo largos»

*Simulación y calendario (RF-05 `simular.ts` y `portafolio.ts`)*
- **C23** · Dado capital 5.000 USD, escalón 1 %, un índice con valor_por_paso 0,01, `margen_pct` 5 %, costo por lado
  1,0 punto y tasa larga 6,39 %, y una señal larga con nivel 5.000, stop 4.980 y objetivo 5.040, llenada el martes
  2025-03-04 a 5.000 y que toca el objetivo el miércoles 2025-03-05 · Cuando el motor simula · Entonces la operación
  tiene 250 pasos, salida 5.040 por objetivo, costos 5,0 USD, financiación 2,188356 USD (nocional 12.500 × 6,39 % / 365
  × 1) y R neto 1,856233 ((100 − 5 − 2,188356) ÷ 50)
  · **Verifica:** `packages/radar-core/src/motor/simular.test.ts` › «C23 · R neto con costos y financiación»
- **C24** · Dado una posición larga diaria de E1 llenada el lunes 2025-03-03 que no toca +1R · Cuando el motor procesa
  las velas hasta el 2025-03-18 · Entonces sale al cierre de la vela del 2025-03-18 (día 15) con motivo `tiempo_dia_15`;
  si tocó +1R antes, sigue abierta y sale al cierre de la primera vela con fecha ≥ 2025-03-28 (día 25) con motivo
  `tiempo_dia_25`; y una posición de E3 en 4h sin objetivo sale al cierre de su vela 15 (la de llenado es la 1) con
  motivo `tiempo_15_velas` (supuestos S12 y S13)
  · **Verifica:** `packages/radar-core/src/motor/simular.test.ts` › «C24 · salidas por tiempo»
- **C25** · Dado señales largas en S&P (su vela cierra 21:00 UTC) y en oro (su vela cierra 22:00 UTC) el 2025-01-15,
  ambas del clúster `anti_usd` · Cuando el portafolio procesa ese día · Entonces la orden de S&P se coloca y la de oro
  queda rechazada (`cluster_anti_usd`); con las horas invertidas, al revés; y a la misma hora UTC, primero las salidas y
  luego las entradas en orden ascendente del `id` del activo (supuestos S10 y S15)
  · **Verifica:** `packages/radar-core/src/motor/simular.test.ts` › «C25 · calendario único ordenado por hora UTC»

*Casos construidos y propiedades (RF-05 «Listo cuando»)*
- **C26** · Dado `packages/radar-core/fixtures/casos/e1.json`, `e2.json` y `e3.json`, cada uno con ≥ 5 casos que
  cubren los tipos `gap`, `misma_vela`, `financiacion_triple`, `saltado_por_tamano` y `salida_por_tiempo`, con velas
  sintéticas, la señal (fecha de la vela de señal, dirección, nivel, stop, objetivo), el instrumento y el resultado
  esperado escrito a mano (`saltada`, o fecha y precio de llenado, fecha, precio y motivo de salida, y R neto) · Cuando
  `casos.test.ts` corre cada caso por el motor · Entonces fecha, precio, motivo y R neto coinciden con lo esperado con
  tolerancia 1e-6, y el test falla si un archivo trae < 5 casos o le falta uno de los 5 tipos
  · **Respuesta:** issue §Respuestas «Motor (RF-05, RF-09)»
  · **Verifica:** `packages/radar-core/src/motor/casos.test.ts` › «C26 · casos construidos con resultado conocido»
- **C27** · Dado cada caso no saltado de los tres fixtures y una función de señal espía · Cuando se reemplazan todas
  las velas posteriores a la vela de llenado por velas con O, H, L y C iguales al doble del cierre de la vela de
  llenado y se simula otra vez · Entonces la señal y la fecha y el precio de llenado no cambian; y en todas las llamadas
  la función espía nunca recibió una vela con `ts` mayor que el de la vela que se está decidiendo (supuesto S1)
  · **Verifica:** `packages/radar-core/src/motor/casos.test.ts` › «C27 · sin mirar el futuro»
- **C28** · Dado el motor construido · Cuando, desde la raíz del repo, se corre
  `grep -rnE "Date\.now|Math\.random|new Date\(\)|process\.env|from ['\"](node|npm|jsr):" packages/radar-core/src/motor --include=*.ts --exclude=*.test.ts --exclude-dir=.fabrica`
  y luego `pnpm deno:check` · Entonces el grep no imprime ninguna línea y `pnpm deno:check` termina con código 0 (RT-01,
  RNF-02)
  · **Verifica:** los dos comandos (no son vitest: miden importaciones y el chequeo de Deno sobre `src/mod.ts`); el grep
  se limita a `packages/radar-core/src/motor` y excluye `.fabrica` con `--exclude-dir=.fabrica`

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. RF-05 no escribe en Supabase ni en n8n; es código puro y fixtures en el repo.
- **Riesgo de seguridad:** ninguno propio (sin red, sin secretos, sin `process.env`: C28).
- **Nivel esperado:** **medio** por `packages/radar-core/src/motor/**` (`riesgo.reglas_proyecto`, excepto tests). La
  tanda completa queda **alta** por otros bloques (`packages/backtest/config/**`, `package.json`, `supabase/migrations/**`,
  `.github/**`). Subiría a alto en este bloque solo si el constructor tocara `packages/backtest/config/**` (prohibido en §3).
- **Comandos de C28:** no se pudieron correr al escribir la spec (`packages/radar-core/` aún no existe: lo crea RF-01 en
  el bloque 1); el auditor los corre sobre la rama.
- **Supuestos** (todos van a los pendientes del PR, según la Respuesta «Si algo de la Spec no alcanza…»):
  - S1 · La señal la entrega una función que recibe solo las velas cerradas hasta la vela i; en los casos de RF-05 esa
    función devuelve la señal escrita en el fixture. Que las velas disparen esa misma señal con E1/E2/E3 lo prueba RF-09
    (puede completar velas previas de calentamiento sin cambiar el resultado esperado). Fuente: Spec §3.3 RF-09 «Los
    casos construidos de RF-05 de cada estrategia» · Spec §5.8 «Mirar el futuro».
  - S2 · O→H→L→C es un recorrido fijo para toda vela (no se elige por vela). Fuente: Spec §3.3 RF-05 «según O→H→L→C declarado».
  - S3 · Objetivo con gap a favor se llena al nivel del objetivo, no al open (conservador: no suma la ganancia del gap).
    El stop con gap sí sale al open (RN-32). La Spec no dice cómo sale el objetivo con gap. Ver P6.
  - S4 · El costo de RN-15 es por lado y se cobra en la entrada y en la salida (conservador). Fuente: RN-09 habla de
    «costos ida y vuelta»; RN-15 dice «por operación» sin decir si es un lado o los dos. Ver P5.
  - S5 · Nocional = pasos × valor_por_paso × precio de llenado (activos cotizados en USD); 1R = pasos × |nivel − stop| ×
    valor_por_paso; distancia de +1R = |nivel − stop| desde el precio de llenado. Los días de financiación son los cierres
    de sesión que la posición cruza abierta entre la fecha de llenado y la de salida (sin contar la de salida), con el
    día triple: así una semana completa suma 7 días calendario (RN-16).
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
  - S9 · Clústeres literales de RN-04: `risk_on` = S&P, Nasdaq y BTC, uno por dirección; `anti_usd` = EUR/USD largo, oro
    largo y los largos de `risk_on`. Los cortos de EUR/USD y oro no están en ningún clúster. Cómo se escriben en el dato
    del instrumento lo fija RF-02 (`instruments.yaml`, columna `cluster` de `activos`, Spec §6.2): el motor lo lee del
    instrumento y no lo fija por `id`. Ver P4 y P7.
  - S10 · La comprobación de riesgo abierto usa max(1 %, riesgo real de la nueva), que cumple a la vez «+ 1 %» (RN-04) y
    «riesgo abierto ≤ 3 %» (RF-05). Las órdenes colocadas y aún no llenadas cuentan como posiciones, con su riesgo
    planificado, hasta que se llenan o vencen; todas las comprobaciones se hacen al colocar la orden.
  - S11 · Dirección USD: EUR/USD largo, oro largo y largos de S&P, Nasdaq y BTC = contra el USD; sus cortos = a favor.
    Riesgo neto USD = |Σ riesgo contra − Σ riesgo a favor|, incluida la nueva con max(1 %, real). Margen usado = Σ
    nocional × `margen_pct`; capital libre = capital − margen usado. Inferido de RN-04 (`anti_usd` incluye los largos
    risk-on); ver P4.
  - S12 · Día 15 y día 25 = fecha de llenado + 15 o + 25 días calendario; si ese día no hay vela (fin de semana o
    feriado), sale al cierre de la primera vela con fecha posterior. «Tocar +1R» = alguna vela desde la de llenado (incluida)
    con H ≥ llenado + distancia R (largo) o L ≤ llenado − distancia R (corto).
  - S13 · En E3 rigen a la vez RN-10 (regla común, §5.1) y las 15 velas de RN-22; sale por la que ocurra primero.
    Ver P3.
  - S14 · Entradas de un día = llenados con la misma fecha UTC; semana = lunes a domingo UTC; los topes se miran al
    colocar la orden, con los llenados ya ocurridos.
  - S15 · Desempate a la misma hora UTC: salidas antes que entradas; entradas por `id` de activo ascendente. La Spec no
    fija un orden; se elige uno determinista (RNF-02).
  - S16 · La salida por tiempo de RN-10 entra aquí porque RF-05 exige un caso «con salida por tiempo» por estrategia; RF-06
    también nombra RN-10: en el bloque 3 se implementa una sola vez (en `simular.ts`) y RF-06 la reutiliza.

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
- P7 (para RF-02 e INT-1) · `activos.cluster` es una sola columna (Spec §6.2) y RN-04 pone los largos risk-on en dos
  clústeres: la representación en `instruments.yaml` tiene que permitirlo · **Bloquea:** no (S9) · **Se resuelve con:**
  Spec §6.2 · RN-04 · spec de RF-02

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-05 tal como está en la Spec §3.3. El orden de desempate a la misma hora
  (S15) no está en la Spec y se fija solo para que el motor sea determinista (RNF-02); no es una regla de trading nueva.
