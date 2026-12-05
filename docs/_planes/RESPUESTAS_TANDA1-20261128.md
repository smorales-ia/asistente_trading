# Respuestas del panel a la Tanda 1 · 28-nov-2026

Plan con fecha, no especificación: lo normativo sigue en la Spec. Responde los valores `null` del pre-registro y las 95
preguntas abiertas del PR #9 (Tanda 1, issue #7). Lo hizo un panel de tres expertos (subagentes): trader de swing y
gestión de riesgo, especialista en CFD de OANDA y datos de mercado, y arquitecto del backtest en TypeScript. Se sintetizó
una respuesta por ítem, la más conservadora defendible: la que no cambia ninguna regla de trading (RN), no inventa una
regla nueva y no suaviza ningún freno.

Fuentes web leídas el 2026-11-28 (solo páginas públicas, sin cuenta demo): `oanda.com/bvi-en/cfds/financing-costs`,
`help.oanda.com/bvi/en/faqs/financing-costs.htm`, `oanda.com/uk-en/trading/financing-costs`,
`help.oanda.com/bvi/en/faqs/margin-rules-bvi.htm`, `oanda.com/uk-en/trading/spreads-margin`,
`help.oanda.com/bvi/en/faqs/minimum-trade-size.htm`, `help.oanda.com/au/en/faqs/minimum-trade-size.htm`,
`oanda.com/bvi-en/cfds/hours-of-operation`, `oanda.com/uk-en/trading/our-pricing`, `oanda.com/bvi-en/cfds/our-pricing`,
`markets.newyorkfed.org` (SOFR 3,95 % al 2026-11-25), `ecb.europa.eu` (€STR 2,445 % al 2026-11-26),
`api.binance.com/api/v3/exchangeInfo` (BTCUSDT y ETHUSDT) y `binance.com/en/fee/schedule`. OANDA no publica tasas de
financiación por instrumento ni su tabla de márgenes vigente fuera de la plataforma: esos valores son sustitutos
conservadores con su fórmula, como pide RN-17.

**Hash del pre-registro.** Se reprodujo el hash vigente (`ff28e291…6d46687`) con un script de Node sin dependencias
(parser YAML mínimo + JSON canónico + `node:crypto`), igual a `canonicalHash` de `radar-core`. Con los valores del panel
el hash nuevo es `b38febbdf307b9428392735b22c854e715a6c92e27c544761af14dfea2ceca20`. El criterio C11 de
`prereg.test.ts` lo vuelve a comprobar con el parser real en el gate del PR #9.

---

## 1. Valores del pre-registro

Todos quedan en `packages/backtest/config/` con el comentario `# propuesta panel 28-nov-2026 · <fuente>` y en la
sección «## Respuestas del panel (28-nov-2026)» de `prereg.md`. Tasas en % anual: positivo paga, negativo recibe.

| Ruta | Valor | Por qué | Si está mal | Fuente |
|---|---|---|---|---|
| `params.riesgo.escalera.3.riesgo_pct` (DD 8–10 %) | 0,5 y sin entradas el resto del mes | RN-02 ancla el cero en «≥ 10 %»; el único peldaño bajo el 6 % es 0,5 %. Es lo que el motor ya hace (`escalera.ts`: bandas 4, 6 y 10) | Si Sergio quiere 0 desde 8 %, el backtest contó unas pocas entradas al 0,5 % que en vivo no haría | Spec RN-02 · pregunta 3 para Sergio |
| `params.robustez.variantes` (no existía; sin ella `robustez` no corre) | `stop.atr_mult` 1,2 y 1,8 · `stop.atr_periodo` 12 y 16 · `objetivo.r` 2,4 · `e3.sin_tendencia_atr` 1,2 | La lista es una sola para E1, E2 y E3 (`plan.ts`). Las cuatro primeras mueven a las tres estrategias en ambos sentidos; las dos últimas cubren lo que más pesa en E1/E2 (objetivo) y en E3 (régimen). Cada estrategia enfrenta cinco variantes reales. Se descartó `salidas.*` porque el motor lo tiene fijo en código (sería una variante que no cambia nada) y `entrada.offset_atr` porque ±0,02 ATR casi no mueve nada | Con variantes que no muerden, RN-31 aprueba accidentes de parámetros | RN-26, RN-28, RN-31 · criterio del panel |
| `tasa_revisada_el` (9 activos) | `"2026-11-28"` | Texto ISO: la columna `activos.tasa_revisada_el` es `date` y `subir.ts` la copia tal cual | — | RN-17 · migración `0002` |
| `tasa_fuente` (9 activos) | URL corta + tasa de referencia | spx/ndx: Spec RN-16 (SOFR vigente 3,95 %; la Spec usa 3,89 %, diferencia 0,06 pp, no se toca) · xauusd y xagusd: admin fee 1 % de OANDA · dax: €STR ± 2,5 % · usdjpy: swap ± 1 % · eurusd: Spec · cripto: spot sin financiación | — | RN-16, RN-17 · páginas de OANDA, NY Fed y BCE |
| `xauusd.tasa_corto` | 1,0 (paga) | El corto de oro recibiría ≈ SOFR − 1 %; lo conservador es no contar el abono y cobrar solo el admin fee | Si en demo el corto recibe ~3 %, los cortos de oro salen levemente pesimistas (≈ 0,1R) | OANDA UK financing · D-07 |
| `valor_por_paso` | spx, ndx 0,01 · xauusd 0,1 · eurusd 1000 · btcusdt 0,00001 · dax 0,011 · usdjpy 6,4 · ethusdt 0,0001 · xagusd 1 | USD de ganancia por 1,0 de precio y por paso. 1 unidad de índice = 1 USD/pt; oro 1 unidad = 1 oz; EUR/USD 0,01 lote = 1.000 EUR. DAX en EUR × 1,10; USD/JPY 1.000 JPY ÷ 156 | DAX y USD/JPY usan un tipo de cambio fijo: el riesgo real en USD se desvía hasta ±25 % (DAX) o 2× (yen en 2011) del 1 %, pero el PF en R no cambia. Para el radar hace falta el tipo de cambio del día (SC-22) | RN-03 · D-02 · OANDA (tamaños mínimos y ejemplos de margen) · Binance stepSize |
| `paso` de btcusdt, dax, usdjpy, ethusdt, xagusd | 0,00001 BTC · 0,01 EUR/pt · 0,01 lote · 0,0001 ETH · 1 oz | Mínimos publicados: Binance stepSize; DAX igual que los índices US; USD/JPY igual que EUR/USD (D-02); plata 1 oz en la plataforma de OANDA | Un paso más grueso que el real solo salta más operaciones | RN-03 · D-02 · OANDA · Binance |
| `minimo_nocional` | 0 en los 7 CFD · 5 en BTC y ETH | OANDA fija mínimos en unidades, no en nocional; Binance exige 5 USDT. Ningún código lo usa salvo el espejo a `activos` | Ninguno en el backtest | OANDA · Binance minNotional |
| `margen_pct` | índices y oro 5 · eurusd y usdjpy 3,33 · plata 10 · BTC y ETH 100 | Se usa el margen retail de OANDA (20:1, 30:1, 10:1), más exigente que el 0,5 % de la cuenta BVI: con RN-03 (≤ 25 % del capital libre) un margen alto solo puede quitar operaciones. Spot: se paga el nocional entero | Con el margen BVI real se saltarían aún menos operaciones. Ojo con BTC: al 100 % el nocional queda limitado a ~1.250 USD con 5.000; en diario casi siempre cabe (stop ~5 %), en 4h se saltarán varias | OANDA UK spreads-margin · RT-11 |
| `session_close_utc` | btcusdt y ethusdt `00:00 / 00:00` · dax `22:00 / 21:00` | Cripto: la vela diaria de Binance y TradingView cierra 00:00 UTC (las velas no cambian: se copian). DAX: 17:00 NY; toda la sesión del DE40 de OANDA (01:16–21:59 Frankfurt) cae dentro de ese día, como dice D-03. Con esto se arma `dax_4h.csv` | Cambiaría algunos cierres del DAX, que es no visto. Dukascopy tiene DAX 1h solo desde 2013-09-30 | RN-19 · D-03 · OANDA hours of operation |
| `costo_por_operacion` | dax 2,5 pt · usdjpy 0,016 en precio · ethusdt 0,15 % · xagusd 0,05 USD | Por lado (medio spread + slippage), con la misma holgura que RN-15 da al S&P y al oro (~2× el spread «desde»). El USD/JPY va en unidades de precio porque el motor convierte los pips con 0,0001, que es el pip del EUR/USD: escrito como «1,6 pips» quedaría 100 veces más barato | Si fueran bajos, el PF de un no visto sale algo optimista; los no vistos no deciden la Puerta 1 solos | RN-15 · OANDA our-pricing · `costos.ts` |
| `tasa_largo` / `tasa_corto` de no vistos | dax 4,95 / 0,1 · usdjpy −1,5 / 4,0 · ethusdt 0 / 0 · xagusd 6 / 1,0 | Fórmulas publicadas por OANDA: índices referencia ± 2,5 %; FX y metales swap ± admin fee 1 %. Redondeo hacia menos abono y más cargo | El diferencial USD–JPY de hoy no es el de 2009–2021: error ≤ 0,1R por operación con RN-10 | OANDA financing · €STR · SOFR · BoJ |
| `stop_tope_pct` | dax 2,5 · usdjpy 1,2 · xagusd 2,5 · btcusdt y ethusdt `null` = sin tope | RN-07 da el tope por clase: índice, metal y forex heredan el suyo. A cripto spot RN-07 no le da tope y RN-03 ya acota el tamaño; inventar uno sería un freno nuevo | La plata (ATR ~2–3 %) superará seguido el 2,5 %: aportará pocas operaciones, se informa y no se corrige | RN-07 · `comun.ts` |
| `permite_corto` usdjpy, xagusd, ethusdt | true, true, false (se confirman) | RN-14 da la dirección por clase; ETH es spot (RT-11) | El no visto mediría otra estrategia que la del radar | RN-14 · RT-11 |

**Tests que cambian en este PR** (son tests de valores, no de reglas): `config.test.ts` C5, C8, C9 y C10 pasan de exigir
`null` a exigir los valores del panel y la sección nueva; C9 acepta un `null` con la nota «sin tope». En `correr.test.ts`
C9 el caso «sin variantes» borra `robustez` porque `params.yaml` ya la trae. Los tests de la matriz que completan la
configuración con `??=` siguen igual: el riesgo, el costo y el nocional escalan con `valor_por_paso`.

---

## 2. Preguntas del PR #9

«Qué toca» usa cuatro valores: **solo config** · **nada** (el supuesto ya tomado es el correcto) · **código** (cambio
de código, seguimiento) · **Spec** (cambio de Spec, seguimiento). Los seguimientos (SC-xx código, SE-xx Spec) están en
la sección 3 con su texto; no se hacen en este PR.

### RF-01 a RF-04

| Pregunta | Respuesta del panel | Por qué · si está mal | Fuente | Qué toca |
|---|---|---|---|---|
| RF-01 · P1 · quién baja las 300 velas reales de los fixtures | GitHub Actions, con un job nuevo; los fixtures llegan después por un PR de datos | RT-12 prohíbe bajar datos en la nube de la fábrica y en el PC no se instala nada. Los fixtures no están en `config/`: no tocan el hash. Si nadie lo hace, RF-01 queda con velas sintéticas hasta la Tanda 2 | RT-12 · DE-12 · auditoría de #7 | código (SC-06) |
| RF-01 · P2 · RSI con pérdida media 0 | El código da 100 (y 0 si la ganancia media es 0), como el `ta.rsi` nativo | El ejemplo del manual divide por cero, el indicador nativo muestra 100. RF-30 lo compara en la Tanda 2 | `indicadores.ts` · RN-18 | nada (opcional SC-31) |
| RF-02 · P1 · cómo completar un valor después de firmar | Todo lo que es un hecho se completa en este PR, antes del merge. Para después hace falta definir «versión nueva de pre-registro» | Hoy no hay mecanismo: `prereg`, `oos` y `firmar` rechazan un hash distinto. El riesgo es quedar trabado, no hacer trampa | RN-25 · RN-17 · §6.2 `preregistros` | Spec (SE-01) · código (SC-13) |
| RF-02 · P2 · nombre del trailing y desde cuándo | `trailing_2atr_tras_1r` y arranca solo tras tocar +1R; confirmado en `gestion.ts` | Solo el texto de RF-06 dice otro nombre | RN-09 | Spec (SE-02) |
| RF-02 · P3 · riesgo con DD 8–10 % | 0,5 % y sin entradas el resto del mes | Ver sección 1 | RN-02 | solo config · pregunta 3 |
| RF-02 · P4 · `permite_corto` de USD/JPY, plata y ETH | true, true, false | Ver sección 1 | RN-14 · RT-11 | nada |
| RF-02 · P5 · `session_close_utc` del DAX | `22:00 / 21:00` | Ver sección 1 | RN-19 · D-03 | solo config |
| RF-02 · P6 · `fuente_datos` duplicado con `fuentes.ts` | Basta con el C15 de INT-1, que ya lo prueba | Falta solo probar la tercera copia (`origen.ts`) | INT-1 C15 | nada (opcional SC-27) |
| RF-03 · P1 · quién deja `data/manifest.json` en git | La fuente de verdad es el bucket `datos-mercado`; la copia a git va por un PR de datos desde el artefacto | El workflow no puede empujar a `dev` | §2.5 · §7.1 | código (SC-07) · Spec (SE-03) |
| RF-03 · P2 · rango por defecto de descarga | Se mantiene (Yahoo 2005-01, Dukascopy 2003-01) | Dukascopy no tiene nada antes de 2003-05 ni DAX antes de 2013-09: esos meses vacíos deben ser aviso, no error. Las EMA200 recién calientan a fines de 2005 (menos operaciones, conservador) | §7.1 · RN-18 · RN-24 | nada (opcional SC-26) |
| RF-04 · P1 · FOMC de dos días | La fecha es la del comunicado (segundo día) | El riesgo es el anuncio; con el primer día el veto terminaría antes | RN-13 | nada |
| RF-04 · P2 · `events/*.csv` solo con encabezado | Los llena el scraper dentro de la corrida; si el BLS bloquea, la corrida se detiene en `datos` con el pre-registro ya firmado | Procedimiento: (1) antes del merge, que el workflow pueda relanzarse sin volver a firmar (SC-01) y suba los eventos como artefacto (SC-02); (2) si falla, completar a mano desde `bls.gov` y PR de datos (los eventos no están en el hash); (3) relanzar | §7.1 (respaldo a mano) · RN-13 | código (SC-01, SC-02) |
| RF-04 · P3 · velas 4h de ^GSPC y ^NDX | Solo diario para índices y su 4h «sin datos», mientras Sergio no elija otra cosa | Yahoo no da 4h. Dukascopy tiene los índices CFD en 1h solo desde 2011-09-18: compararía 7 años de 4h contra 14 de diario. Hoy falta `spx_4h.csv` y el bloque `base` entero falla | §7.1 · RN-05 · RN-26 · D-11 | código (SC-04) · Spec (SE-06) · pregunta 2 |
| RF-04 · P4 · empalme Bitstamp → Binance para BTC | Bitstamp BTCUSD hasta 2017-08-16 y Binance BTCUSDT desde 2017-08-17, sin ajustar precios; la costura queda en el manifiesto | Sin empalme, el diseño de BTC (2017–2021) pierde 7,5 meses y la EMA200 no calienta hasta 2018. En agosto de 2017 el USDT estaba cerca de la paridad (< 1 %) | RN-24 · §7.1 | código (SC-24) |
| RF-04 · P5 · cierre del DAX | `22:00 / 21:00` | Ver sección 1 | D-03 · RN-19 | solo config |

### RF-05 · Motor: llenados, costos, tamaño, escalera y portafolio

| Pregunta | Respuesta del panel | Por qué · si está mal | Fuente | Qué toca |
|---|---|---|---|---|
| RF-05 · P1 · riesgo con DD 8–10 % | 0,5 % (S8 es correcto) | Igual que RF-02 · P3 | RN-02 | solo config · pregunta 3 |
| RF-05 · P2 · rango 0,7–1,1 % con escalón bajo | Proporcional al escalón: 70 %–110 % del riesgo vigente (S6) | Fijo sobre el capital deja inoperable el 0,5 %: tras 3 pérdidas el sistema no vuelve a operar nunca. Dos reglas de la Spec no pueden anularse | RN-02 · RN-03 · RN-38 | nada · Spec (SE-08, aclaración) |
| RF-05 · P3 · E3 con día 15 y 25 | Sí, rigen las dos salidas y sale por la primera (S13) | RN-10 es regla común y RN-32 la aplica a toda posición; RN-22 solo excluye la EMA50 | RN-10 · RN-22 · RN-32 | nada |
| RF-05 · P4 · qué cuenta «en dirección USD» | Largos de EUR/USD, oro, S&P, Nasdaq y BTC = contra el dólar; sus cortos = a favor; los cortos de EUR/USD y oro sin clúster (S9, S11) | RN-04 pone los largos risk-on dentro de `anti_usd`. Inventar un clúster «pro dólar» sería regla nueva; el 2 % neto ya frena tres cortos juntos | RN-04 · RN-35 | nada |
| RF-05 · P5 · costo por lado o ida y vuelta | Por lado, en la entrada y en la salida (S4) | «Medio spread + slippage» por lado da el spread entero en la ida y vuelta. Si fuera ida y vuelta, el backtest cobra el doble: solo pesimista | RN-15 · RN-09 | nada |
| RF-05 · P6 · objetivo saltado por gap a favor | Sale al nivel del objetivo, no al open (S3) | No cobra el gap a favor: pesimista en las dos puntas (el stop con gap sí sale al open) | RN-06 · RN-32 · §5.8 | nada |
| RF-05 · P7 · quién escribe clase, clústeres y dirección USD por activo | Ya lo resuelve `armarInstrumento` desde `instruments.yaml` y `params.portafolio` | Confirmado en el código | RN-04 · `entrada.ts` | nada |
| RF-05 · P8 · `exit_reason` de las 15 velas de E3 | Se usa `t15v` y la Spec se alinea | El motor ya lo emite y nunca emite `veto` | §7.5 · RN-22 | Spec (SE-04) |
| RF-05 · P9 · plata con triple el miércoles | Sí (S19); es lo que hace OANDA con oro, plata y forex | Coincide con la página de financiación | RN-16 · OANDA financing | nada |
| RF-05 · P10 · posición abierta al fin del período | Se deja fuera de las métricas (no se inventa una salida), pero se cuenta y se informa | Afecta a lo sumo una operación por combinación; sin contarla nadie ve cuántas quedaron abiertas en la prueba | RN-10 · RN-24 · §5.8 | código (SC-11) |

### RF-06 y RF-07 · Gestión y vetos

| Pregunta | Respuesta del panel | Por qué · si está mal | Fuente | Qué toca |
|---|---|---|---|---|
| RF-06 · P1 · nombre de la variante | `trailing_2atr_tras_1r` (S1) | Igual que RF-02 · P2 | RN-09 | Spec (SE-02) |
| RF-06 · P2 · trailing desde el cierre o desde el máximo | Desde el cierre diario: `cierre − 2·ATR` | RN-32 corre las reglas al cierre; desde el máximo es la versión más afinada y la Spec no la nombra | RN-09 · RN-32 | nada |
| RF-06 · P3 · en 4h, gestión en cada vela o al cierre diario | Solo al cierre diario (S3); stop y objetivo siguen en el broker | RN-11 y RN-32 dicen «cierre diario»; RN-05 exige ≤ 2 ventanas al día | RN-05 · RN-11 · RN-32 | nada |
| RF-06 · P4 · BE fijo o sigue el swap | Fijo al activarse (S6) | Moverlo a diario por centavos es carga y fuente de errores (RN-41); la diferencia es de centésimas de R | RN-09 · RN-41 | nada |
| RF-06 · P5 · día 15 o 25 en fin de semana | Se cierra en la primera vela con ≥ 15 (≥ 25) días (S4) | Lectura literal; adelantar al viernes sería regla nueva. Cuesta una o dos noches de swap | RN-10 | nada |
| RF-06 · P6 · nombres de `exit_reason` | El motor ya traduce a los de §7.5 (`tp`, `t15`, `t25`) y agrega `t15v` | Confirmado en `simular.ts` | §7.5 | Spec (SE-04) |
| RF-06 · P7 · quién pasa `ema50` y `atr14` | `seriesGestion` las calcula en diario y las alinea en 4h | Confirmado en el código | RN-11 | nada |
| RF-07 · P1 · el viernes en índices y oro | Lectura recomendada: sin **llenados** el viernes; la señal del jueves no se coloca y la del viernes se coloca para el lunes (RN-37: domingo 20:00–21:00). Hoy el código veta también la señal del viernes | RN-12 habla de entradas y RN-37 dice que la señal del viernes «se coloca el domingo». Con la regla actual el radar operaría cada lunes señales que el backtest nunca midió, y E1 pierde dos de cinco días de señal en índices y oro | RN-06 · RN-12 · RN-37 · §1.5 regla 2 | código (SC-15) · Spec (SE-09) · pregunta 1 |
| RF-07 · P2 · el 2 % del fin de semana | Se cumple rechazando entradas, nunca cerrando el viernes (S6) | Cerrar el viernes sería una salida que ninguna RN define | RN-04 · RN-12 · RN-23 · RN-37 | nada (opcional SE-10) |
| RF-07 · P3 · vetar la señal del mismo día del evento | Por ahora sí (día UTC entero); hay que estrecharlo con la hora del anuncio | Sin hora es la única forma de garantizar 24 h previas, pero un veto más ancho que la regla hace ver al veto peor de lo que es y RN-13 podría quitarlo por una razón artificial | RN-13 · RN-26 | código (SC-17) |
| RF-07 · P4 · la plata cuenta como oro el viernes | Sí; hoy el código la deja fuera | El gap de fin de semana es igual en plata y oro, y la fábrica ya la trata como oro en el costo; dejarla fuera solo del freno no es conservador | RN-12 · RN-16 | código (SC-16) |
| RF-07 · P5 · `veto` como `exit_reason` | Queda reservado para la Fase 3; en v1 nada lo produce | La reducción del 50 % de RN-12 y G5/G6 son Fase 3 | §7.5 · RN-33 | Spec (SE-04) |
| RF-07 · P6 · llenado con gap y el 2 % | Basta: se mide al colocar y un llenado con gap no se anula | Nadie deshace un llenado; el riesgo real queda en la posición para los frenos siguientes | RN-12 · RN-32 | nada |
| RF-07 · P7 · la corrida carga `events/` | Sí: llama `opcionesVetos` y la corrida «sin veto» carga los mismos eventos | Confirmado en `corrida.ts` | RN-26 | nada |

### RF-08 y RF-09 · Estadística y estrategias

| Pregunta | Respuesta del panel | Por qué · si está mal | Fuente | Qué toca |
|---|---|---|---|---|
| RF-08 · P1 · generador del Monte Carlo | mulberry32 con semilla 20261113 | Determinista en Node y Deno; la paridad en Deno pasó | RNF-02 · RF-08 | nada (Spec SE-05) |
| RF-08 · P2 · PF y ratio en USD o en R | En USD de la cuenta; expectativa y t-stat en R (S3) | En USD el PF incluye el efecto de la escalera, que es lo que se operará; sale menor que en R tras un drawdown, conservador | RN-27 · RN-28 · RN-02 | nada (opcional SC-12) |
| RF-08 · P3 · desvío del t-stat | Muestral (n − 1) (S4) | Da un t menor: no facilita pasar t ≥ 2 | RN-28 | nada (Spec SE-05) |
| RF-08 · P4 · cifra sin definición | Cuenta como criterio no cumplido (S8) | PF «infinito» con pocas operaciones aprobaría por suerte justo lo que RN-28 quiere descartar | RN-28 | Spec (SE-05) |
| RF-08 · P5 · «hoja de cálculo congelada» | Basta el `hoja.json` del generador independiente | Es una referencia fuera de `radar-core` con fórmulas de hoja de cálculo; un `.xlsx` sería solo comodidad | RF-08 | nada |
| RF-09 · P1 · entrada de E2 y E3 | Extremo de la vela de ruptura (E2) o de las velas de extremo y confirmación (E3) ± 0,1 ATR (S1) | RN-06 es regla común; es la entrada más exigente y la orden bracket real | RN-06 · RN-21 · RN-22 | nada |
| RF-09 · P2 · E3 en 4h | Filtro de régimen con ATR diario de la última vela diaria cerrada; EMA del 4h (S7) | RN-22 dice «ATR(14) diario»; la vela cerrada evita mirar el futuro | RN-22 · §5.8 | nada |
| RF-09 · P3 · ETH sin filtro de sesión | Con filtro: RN-21 exime solo a BTC (S10) | Lo lógico sería «cripto sin filtro», pero eso cambia el texto de una RN; aplicarlo solo quita operaciones a un no visto | RN-21 | nada |
| RF-09 · P4 · tope de stop de BTC y no vistos | dax 2,5 · usdjpy 1,2 · xagusd 2,5 · cripto sin tope | Ver sección 1 | RN-07 | solo config |
| RF-09 · P5 · objetivo de E3 fijo o móvil | Fijo en la media de la vela de señal (S8) | Vive en el broker como bracket; uno móvil se vuelve más fácil de tocar | RN-08 · RN-22 · RN-32 | nada |
| RF-09 · P6 · claves agregadas a `params.yaml` | Correctas (`e2.ema_extension`, `e3.ema`, `e3.rsi_periodo`), con su cita | Son valores de la Spec, no inventados | RN-21 · RN-22 | nada |

### RF-10 · Matriz de corridas

| Pregunta | Respuesta del panel | Por qué · si está mal | Fuente | Qué toca |
|---|---|---|---|---|
| RF-10 · P1 · la prueba falla después de marcar `oos_corrido` | Marcar antes de simular es lo correcto; falta un rescate auditable para un fallo técnico sin ningún resultado visible | Hoy un fallo a mitad deja parte del fuera de muestra en el artefacto, y no hay forma de demostrar que nadie lo vio | RN-25 · §5.8 | código (SC-10) · Spec (SE-01) |
| RF-10 · P2 · las 6 variantes de robustez | Las de la sección 1 | Sin ellas `robustez` no corre | RN-26 · RN-28 · RN-31 | solo config |
| RF-10 · P3 · gestión y veto de `base`; «la mejor» variante | `base` con `sin_be` y veto activo; la mejor = mayor PF neto agrupado, empate a la menos intervenida (S2, S4) | RN-13 formula el veto como regla que «se quita»; la elegida igual debe pasar los 11 criterios de RN-28 | RN-09 · RN-13 · RN-26 | nada |
| RF-10 · P4 · fuera de muestra de BTC | Desde 2022-01-01 (S5) | Empezar en 2019 repetiría tres años ya vistos: «fuera de muestra no ciego» | RN-24 · §5.8 | nada (opcional SE-11) |
| RF-10 · P5 · 4h de índices y `null` | Los `null` ya están completos; el 4h de índices depende de la pregunta 2 | Hoy, sin `spx_4h.csv`, falla todo el bloque `base`, no solo esas combinaciones | RN-26 · `correr.ts` | código (SC-04) · pregunta 2 |
| RF-10 · P6 · corrida con 3.000 USD | Bloque informativo aparte (`base_3000`) que no decide nada | RN-01 la pide y es el dato con que Sergio decide D-08 en el mes 4 | RN-01 · D-08 | código (SC-18) |
| RF-10 · P7 · corridas agrupadas sin activo ni timeframe | Correcto y coherente en esquema, subida y lectores | Falta escribirlo en la Spec | §6.2 | Spec (SE-03) |
| RF-10 · P8 · `sesgo` no corre | Correcto: sin regla de filtro, no correr = no adoptarlo | Inventar el filtro sería una regla de trading nueva | RN-26 · RN-42 · D-01 | nada |
| RF-10 · P9 · qué es `params_hash` | El hash de `params.yaml`, uno por versión; la variante va en su columna (S12) | Coincide con «`params_hash` vigente» de §3.2 | §3.2 · §6.2 | nada (Spec SE-03) |
| RF-10 · P10 · `tramo_len/high/low` vacíos | Aceptable en la Tanda 1 | Recalcular el tramo duplicaría la regla de E1; lo necesitará la paridad con Pine | §7.5 · RF-30 | código (SC-28, Tanda 2) |
| RF-10 · P11 · clúster y dirección USD de los no vistos | Ninguno (S16) | Corren de a un activo y nunca en `portafolio`; asignarlos sería escribir reglas para activos que v1 no opera | RN-04 · RN-26 | nada |
| RF-10 · P12 · `events/*.csv` vacíos | Igual que RF-04 · P2: no se corre sin veto | Correr sin veto cambiaría RN-13 | RN-13 · §7.1 | código (SC-01, SC-02) |

### RF-11 a RF-14 · Clasificación, Supabase, informe y fixtures

| Pregunta | Respuesta del panel | Por qué · si está mal | Fuente | Qué toca |
|---|---|---|---|---|
| RF-11 · P1 · corrida de un activo con mínimos del agregado | Se mantiene: casi todo `base` saldrá rojo por las 300 operaciones, pero la decisión real sale de `combinaciones` | Es más estricto, nunca más laxo; conviene rotularlo «referencial» en la pantalla | RN-28 · §6.2 | Spec (SE-03) · código (SC-29) |
| RF-11 · P2 · 0,35R si la duración media supera 10 días | La regla es sobre los CFD largos; mientras no se mida esa cifra, se aplica a todas (lo más duro) | Aplicarla a todo puede descartar una estrategia que RN-28 aprobaría: hay que medirlo bien antes de la prueba | RN-28 · RN-16 | código (SC-19) |
| RF-11 · P3 · «la mitad de la expectativa del diseño» | La del diseño agrupado de la estrategia en su configuración elegida, contra la prueba agrupada | RN-29 se enuncia entero «agrupado por estrategia»; exigirlo por combinación (incluidas 50 operaciones) mataría la Puerta 1 | RN-29 · RN-30 | código (SC-08) · Spec (SE-07) |
| RF-12 · P1 · `timeframe` admite nulo | Resuelto en la construcción | `0004` lo crea nulo con check `1d/4h` | §6.2 | nada (Spec SE-03) |
| RF-12 · P2 · `activos.spread_costo` | No sincronizarlo todavía; agregar la unidad (`costo_unidad`) y espejar valor + unidad | Un número sin unidad (1 pt, 0,5 USD, 1,4 pips, 0,15 %) no sirve al radar | RN-15 · §6.2 | Spec (SE-12) · código (SC-25) |
| RF-12 · P3 · `activos.fuente_datos` | Pasar la columna a `jsonb` y espejar la lista | Es el patrón de la tabla (`session_close_utc` ya es `jsonb`) | §6.2 | Spec (SE-12) · código (SC-25) |
| RF-12 · P4 · `codigo` único y versiones | En la Tanda 1 no afecta; con una versión nueva chocaría | `codigo` no lleva la versión | §6.2 | código (SC-14) |
| RF-13 · P1 · informe y `combinaciones` con dos evaluaciones | Riesgo real de contradecirse en el fuera de muestra: una sola evaluación debe alimentar a los dos | Una estrategia con 80 operaciones repartidas en 3 combinaciones sale `activa` en el informe y `descartada` en `combinaciones` | RN-29 · RN-30 | código (SC-08) |
| RF-13 · P2 · PF ≥ 1,0 por activo | Cuenta el PF de la combinación del timeframe que se operaría (diario, salvo que el 4h gane por RN-05) | «Basta una» deja contar un 4h que nunca se operará | RN-05 · RN-28 · RN-30 | código (SC-20) |
| RF-13 · P3 · expectativa de qué diseño | Igual que RF-11 · P3 | — | RN-29 | código (SC-08) |
| RF-13 · P4 · dónde vive el informe | `backtests/informes/` es correcto | Bucket privado ya existente con su política | RF-13 | nada (Spec SE-03) |
| RF-14 · P1 · quién corre `pnpm backtest fixtures` | Actions, en el mismo job nuevo de RF-01, después de `decidir` y antes de la Tanda 2 | Necesita datos y secretos que solo tiene el runner | RF-14 · RF-18 · §3.5 | código (SC-06) |
| RF-14 · P2 · qué 20 operaciones | Las 20 más recientes de la configuración elegida | Son las que alcanza el gráfico para la paridad; los casos raros ya los cubre RF-05 | RF-14 · RF-30 | nada |
| RF-14 · P3 · `warmup` 2.000 velas | Correcto: importa en la paridad con Pine, es inocuo en RF-14 | — | RF-14 · RF-30 | nada |
| RF-14 · P4 · series solo de las activas | Correcto | Nadie compara las descartadas | RF-14 · §3.5 | nada (Spec SE-03) |

### RF-15 a RF-18 e INT-1 · Consola y corrida

| Pregunta | Respuesta del panel | Por qué · si está mal | Fuente | Qué toca |
|---|---|---|---|---|
| RF-15 · P1 · ✓/✗ de todos los criterios | Aceptable en la Tanda 1; a futuro el trigger guarda la evaluación completa | La pantalla no debe recalcular (cero lógica de negocio en la UI) | §8.1 · §8.2 | código (SC-29) |
| RF-15 · P2 · `summary.csv` | Se genera desde `backtests` con los filtros de la pantalla | Siempre calza con la tabla; nadie sube el de la matriz | §2.5 · §3.2 | Spec (SE-03) |
| RF-15 · P3 · «`params_hash` vigente» | El de la última corrida del pre-registro vigente | El `canonical_hash` ya se ve en la pantalla Pre-registro | §3.2 · §6.2 | nada |
| RF-15 · P4 · pantalla Entrar en la Tanda 1 | Correcto: sin ella no se abre la consola | — | §3.1 · §8.3 | Spec (SE-03) |
| RF-15 · P5 · `descartada` en rojo | Correcto, siempre con texto e icono | Estado final negativo | §8.1 | nada |
| RF-16 · P1 · reglas R1 a R6 | R1, R3 y R4 bien; R2 con el timeframe operable; R5 debe exigir la fila agrupada de no vistos aprobada; R6 la prueba agrupada aprobada (RN-29) y la combinación con PF ≥ 1,0 (RN-30) | Hoy R6 aplica RN-29 por combinación: falsos negativos masivos | RN-28 a RN-31 | código (SC-08, SC-20) |
| RF-16 · P2 · «tamaño ejecutable» | Ejecutable si en su prueba hay más operadas que saltadas por tamaño | RN-30 es un sí/no y RN-27 ya mide las saltadas; «mayoría» no inventa un porcentaje | RN-27 · RN-30 | código (SC-21) |
| RF-16 · P3 · quién pone `estrategias.activa` | Hoy nadie; debe ponerlo `decidir_combinacion()` | No afecta a la Tanda 2 (el radar lee `combinaciones`), pero la columna queda muerta | §6.2 | código (SC-09) |
| RF-16 · P4 · combinación activa solo con estrategia activa | Sí, y desde la misma evaluación | RN-30 lo dice al pie de la letra | RN-30 | código (SC-08) |
| RF-17 · P1 · base del dashboard en RF-15 | Resuelto el 27-nov-2026 | — | `01-spec-RF-15.md` | nada |
| RF-17 · P2 · bucket `datos-mercado` en RF-18 | Resuelto el 27-nov-2026 | — | `01-spec-RF-18.md` | nada |
| RF-17 · P3 · raíz del manifiesto | Es un arreglo, como espera RF-17 | Confirmado en `manifiesto.ts` | RF-03 | nada |
| RF-18 · P1 · corridas manuales de bloques tardíos | Hoy solo sirven `base`, `gestion` y `sesgo`; los demás necesitan `results/` | `subir` no sube `metrics.json` ni `operaciones.json` | RF-10 · RF-18 | código (SC-05) |
| RF-18 · P2 · `data/manifest.json` en git | Igual que RF-03 · P1 | — | §2.5 · §7.1 | código (SC-07) |
| RF-18 · P3 · Puerta 1 sin veredicto | Correcto: el issue da la cifra y el umbral; confirmar es de Sergio | `decision.json` ya trae el cálculo | §1.3 · RF-16 | nada |
| INT-1 · P1 · reescribir specs de RF-17 y RF-18 | Resuelto el 27-nov-2026 | — | INT-1 | nada |
| INT-1 · P2 · una sola evaluación | Igual que RF-13 · P1 | — | RN-30 | código (SC-08) |
| INT-1 · P3 · quién corre `fixtures` | Igual que RF-14 · P1 | — | §3.5 | código (SC-06) |

---

## 3. Seguimientos (no se hacen en este PR)

**Antes de apretar merge en el PR #9.** El merge firma el pre-registro y lanza la corrida automática. Con el código de
hoy esa primera corrida no llega a la Puerta 1: falla en `base` por falta de velas 4h de índices (SC-04) y, si el BLS
bloquea el scraper, antes, en `datos`; y no se puede relanzar sin volver a firmar (SC-01). Ninguno de los dos toca el
hash, así que pueden entrar después de este PR, pero conviene que estén en la rama de la tanda antes del merge. El
empalme de BTC (SC-24) y el viernes (SC-15) cambian resultados: también conviene tenerlos antes de la primera corrida.

### Código

- **SC-01 (urgente)** · `backtest-corrida.yml`: opción `automatica` por `workflow_dispatch` que relanza la secuencia sin
  volver a firmar; `prueba` sigue protegida por `oos_corrido`.
- **SC-02** · La corrida sube `events/*.csv` como artefacto para commitearlos como respaldo a mano (§7.1).
- **SC-03** · El motor lee de `params.yaml` escalera, racha, topes, límites de portafolio, rango ejecutable, margen,
  días 15/25 y los 2 ATR del trailing (hoy son constantes en `radar-core`), o un test compara esas constantes con el
  yaml. Así el hash del pre-registro cubre lo que de verdad corre.
- **SC-04 (urgente)** · Según la pregunta 2: A) `plan.ts` arma solo las combinaciones con datos (índices solo 1d; base =
  26 corridas); B) agregar Dukascopy `USA500IDXUSD` y `USATECHIDXUSD` 1h a `fuentes.ts`, `origen.ts` y `fuente_datos`.
- **SC-05** · `subir` sube también `metrics.json` y `operaciones.json`; la corrida manual los baja antes de un bloque tardío.
- **SC-06** · Job `fixtures` por `workflow_dispatch`: corre `pnpm backtest fixtures` y el generador de RF-01 con las
  últimas 300 velas reales; una sesión abre el PR de datos.
- **SC-07** · `data/manifest.json` en el artefacto de la corrida (y copia a git por PR de datos).
- **SC-08** · Una sola evaluación: la matriz escribe corridas agrupadas por estrategia de `prueba` y `no_vistos`; el
  trigger las juzga con RN-29 y con el PF de no vistos; `decidir` usa esas filas (R5, R6) y por combinación exige
  PF ≥ 1,0 en su prueba; el informe lee las mismas filas.
- **SC-09** · `decidir_combinacion()` actualiza `estrategias.activa` (migración nueva).
- **SC-10** · Fuera de muestra: escribir en una carpeta temporal y mover al terminar; RPC `reabrir_oos` solo con
  evidencia de que no hubo ningún resultado visible, una vez, con registro.
- **SC-11** · `abiertas` en `metrics.json` y `operaciones.json`.
- **SC-12** · `profit_factor_r` informativo en `metrics`.
- **SC-13** · `prereg --nueva-version`: fila nueva vigente, la anterior se conserva; `prueba` no se repite para
  combinaciones ya probadas.
- **SC-14** · `codigo` de corrida con sufijo de versión de parámetros.
- **SC-15** · Viernes (si queda la opción A de la pregunta 1): el freno mira la vela de llenado; la señal del viernes
  en índices y oro se coloca con validez hasta el cierre del lunes.
- **SC-16** · El freno del viernes incluye la clase `plata`.
- **SC-17** · `events/*.csv` con hora del anuncio (FOMC 14:00 ET; CPI y NFP 08:30 ET) y veto estricto en las 24 h previas.
- **SC-18** · Bloque informativo `base_3000` con `capital.minimo_usd` (RN-01), que no decide nada.
- **SC-19** · Métrica `dias_promedio_cfd_largos` para elegir entre 0,2R y 0,35R (RN-28).
- **SC-20** · Un activo cuenta para «≥ 3 de 5» por su combinación en el timeframe operable.
- **SC-21** · Ejecutable = saltadas por tamaño < operaciones en la prueba de la combinación.
- **SC-22** · Radar: `valorPorPaso` con el tipo de cambio del día para activos cotizados en EUR o JPY.
- **SC-23** · `costos.ts`: tamaño de pip por instrumento (0,01 en pares con yen) o `pip_size` en el yaml.
- **SC-24** · Empalme de BTC: Bitstamp BTCUSD hasta 2017-08-16 y Binance desde 2017-08-17, sin ajuste de precio,
  con la costura en el manifiesto.
- **SC-25** · `subir` espeja `costo_unidad` y `fuente_datos` (según SE-12).
- **SC-26** (opcional) · Yahoo desde 2004-01 solo para calentar indicadores; meses vacíos de Dukascopy = aviso.
- **SC-27** (opcional) · Test de que `origen.ts` coincide con `fuente_datos`.
- **SC-28** (Tanda 2) · E1 devuelve su tramo en la señal para `tramo_len/high/low`.
- **SC-29** · El trigger guarda la evaluación completa de criterios; rótulo «referencial» en filas por activo de `diseno`.
- **SC-30** · `canonicalJson` rechaza objetos que no son planos (un `Date` hoy se serializa como `{}`).
- **SC-31** (opcional) · RSI con ganancia y pérdida media 0 → sin valor.
- **SC-32** (opcional) · Variantes de robustez por estrategia.

### Spec (cada una con su bump de versión y `pnpm spec:mapa`; las de producto las aprueba Sergio)

- **SE-01** · §5.3 RN-25 y §6.2 `preregistros`: «Versión nueva de pre-registro = fila nueva vigente con hash y tag
  nuevos; la anterior se conserva con `vigente = false`; `prueba` no se repite para una combinación ya probada. Un
  fallo técnico sin ningún resultado visible no cuenta como corrida; la reapertura queda registrada».
- **SE-02** · §3.3 RF-06: `trailing_2atr` → `trailing_2atr_tras_1r`.
- **SE-03** · Notas de alineación: §6.2 `backtests` (activo y timeframe nulos = corrida agrupada; `params_hash` = hash
  de `params.yaml`; clasificación de filas por activo es referencial) · §2.5 (`data/manifest.json` vive en el bucket;
  `summary.csv` lo genera la consola) · RF-13 (informe en `backtests/informes/`) · RF-14 (series solo de activas) ·
  RF-15 (incluye `/entrar` y `/auth/confirmar`).
- **SE-04** · §7.5: `exit_reason {stop, tp, be, trail, t15, t25, t15v, ema50}`; `veto` reservado para la Fase 3.
- **SE-05** · §3.3 RF-08 y §5.5: «Monte Carlo con mulberry32 y semilla 20261113; t-stat con desvío muestral (n − 1);
  una métrica sin definición cuenta como criterio no cumplido».
- **SE-06** · Según la pregunta 2: A) §5.4 RN-26 «base = combinaciones con datos: índices solo en diario (26)»; B) §7.1
  agrega Dukascopy `USA500IDXUSD` y `USATECHIDXUSD` 1h (desde 2011-09) para el 4h de índices.
- **SE-07** · §5.4 RN-26: `prueba` y `no_vistos` dejan además una corrida agrupada por estrategia.
- **SE-08** · RN-03 y RN-38 (aclaración): «el rango 0,7–1,1 % se lee como 70 %–110 % del riesgo del escalón vigente».
- **SE-09** · Según la pregunta 1: A) RN-12 «sin llenados el viernes; la señal del viernes se coloca para el lunes
  (RN-37)» y RF-07 «una señal del jueves en ^SPX no se coloca; la del viernes se llena el lunes»; B) RN-37 «la señal del
  viernes no se opera».
- **SE-10** (opcional) · RN-12: «el 2 % se cumple rechazando la entrada, nunca cerrando el viernes».
- **SE-11** (opcional) · RN-24: «prueba de BTC 2022-01-01 a 2026-11-01».
- **SE-12** · §6.2 `activos`: `spread_costo` con `costo_unidad`, y `fuente_datos` como `jsonb`.

---

## Lo estrictamente necesario para Sergio

Tres preguntas. Todo lo demás lo decidió el panel con la Spec y fuentes públicas. Si no respondes, queda la
recomendada.

1. **El viernes en índices y oro.** ¿Cómo quieres operar la señal que sale el viernes?
   - **A (recomendada):** la colocas tú el domingo en la noche (20:00–21:00) y se llena el lunes; la del jueves no se
     coloca, porque viviría el viernes. Es lo que ya dice la Spec para el radar.
   - **B:** no se operan ni la del jueves ni la del viernes. Es más restrictivo y te deja menos operaciones.
   - Si no respondes: queda A. Hasta que se ajuste el código (SC-15), el backtest corre con B, que es lo de hoy.

2. **Índices en 4 horas.** La fuente gratuita del S&P y el Nasdaq (Yahoo) solo trae velas diarias.
   - **A (recomendada):** S&P y Nasdaq solo en diario. El diario es el principal y no se inventan datos.
   - **B:** sumar velas de 4 horas de Dukascopy, que son de CFD y empiezan en septiembre de 2011.
   - Si no respondes: queda A. Con B hay que cambiar la configuración antes del merge, porque cambia el pre-registro.

3. **Riesgo cuando la caída de la cuenta está entre 8 % y 10 %.** La Spec no lo dice.
   - **A (recomendada):** 0,5 % por operación y sin entradas el resto del mes, igual que entre 6 % y 8 %. Es lo que ya
     hace el motor.
   - **B:** cero desde el 8 %. Es más duro y exige cambiar el código y el pre-registro antes del merge.
   - Si no respondes: queda A.
