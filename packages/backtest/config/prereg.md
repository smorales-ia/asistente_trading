# Pre-registro del backtest · Tanda 1 (RN-25)

Este documento, junto con `params.yaml`, `criteria.yaml` e `instruments.yaml` de esta carpeta, queda congelado antes de
la primera corrida. El hash de abajo es el `canonicalHash` de los tres yaml (como objetos) y de este texto sin la línea
del hash; lo calcula y lo escribe `pnpm backtest prereg` (RF-02). Si cambia cualquier valor o cualquier palabra, cambia
el hash. La firma es el merge del PR de la Tanda 1 a `dev`: el workflow de la corrida llama `firmar_preregistro()` antes
de cualquier bloque (RF-18), y la firma no se repite.

canonical_hash: 826298af19d04effd5f7e8b99f0da7b4ee4c2af9ecccaa3350ad6b66e6d4430c

## Reglas

Las reglas exactas son las de la Spec §5 con los valores de `params.yaml`; aquí van en una línea cada una.

- **Capital (RN-01):** 5.000 USD; la corrida base se repite con 3.000 USD para ver qué deja de ser ejecutable.
- **Riesgo (RN-02):** 1 % por operación con escalera por drawdown (0–4 % → 1 %, 4–6 % → 0,75 %, 6–8 % → 0,5 % y sin
  entradas el resto del mes, ≥ 10 % → cero y revisión); 3 pérdidas seguidas → 0,5 % hasta 2 ganancias; 5 → una semana
  de pausa; semana a −3 % → sin entradas; máximo 2 entradas por día y 4 por semana.
- **Tamaño (RN-03):** `pasos = floor(riesgo ÷ (distancia × valor_por_paso))`; la operación se salta si el riesgo real
  queda fuera de 0,7–1,1 % o el margen supera el 25 % del capital libre.
- **Portafolio (RN-04):** máximo 3 posiciones y 1 por clúster en la misma dirección; `risk_on` = S&P, Nasdaq y BTC;
  `anti_usd` = EUR/USD largo, oro largo y largos risk-on; riesgo abierto + 1 % ≤ 3 %; riesgo neto en dirección USD ≤ 2 %;
  margen usado ≤ 30 %; nocional total ≤ 3×.
- **Timeframe (RN-05):** el diario es el principal; el 4h gana solo con las cuatro condiciones de RN-05.
- **Entrada, stop y objetivo (RN-06, RN-07, RN-08):** orden stop en el extremo del tramo ± 0,1 ATR; stop en el extremo
  del tramo o 1,5 × ATR(14), el más amplio, con tope de 2,5 % del precio en índices y oro y 1,2 % en EUR/USD; objetivo
  2R (E3: media de Bollinger, exigiendo ≥ 1,0R).
- **Salidas (RN-10, RN-11):** día 15 sin +1R → cerrar; día 25 → cerrar siempre; cierre diario contra la EMA50 → cerrar
  (E1 y E2).
- **Fin de semana (RN-12, RN-37):** sin llenados nuevos en índices, oro y plata el viernes: la señal del jueves no se
  coloca y la del viernes se coloca el domingo 20:00–21:00, con validez hasta el cierre del lunes; riesgo abierto en CFD
  cruzando el fin de semana ≤ 2 %.
- **Dirección (RN-14):** largos y cortos en índices, oro y EUR/USD; BTC solo largos (spot).
- **Costos y financiación (RN-15, RN-16):** el valor alto del rango de costos y las tasas de `instruments.yaml`.
- **Indicadores (RN-18):** semilla Pine (EMA y RMA sembradas con la SMA; desviación poblacional en Bollinger).
- **Estrategias (RN-20, RN-21, RN-22, RN-42, RN-43):** E1 pullback en tendencia, E2 ruptura con expansión de rango **sin
  filtro de extensión** (v1.2.4), E3 reversión en rango, E4 continuación tras pausa de volatilidad y **E5 nuevo máximo o
  mínimo de 52 semanas** (v1.2.5), con los parámetros base de `params.yaml`; nunca parámetros por activo (RN-23).
- **E4 (RN-42), agregada el 23-dic-2026 por decisión de Sergio:** este pre-registro se firma de nuevo porque E4 entra
  a `params.yaml`; el anterior (`prereg-2026-12-05`) queda cerrado con su resultado — ninguna de las tres primeras
  aprobó el diseño. La hipótesis de E4 queda escrita **antes** de su primera corrida: en una tendencia ya establecida,
  varias velas de rango estrecho son una pausa y no un cambio, así que la salida de esa pausa suele continuar la
  tendencia. Sus valores (pausa de 3 a 6 velas, rango < 1,0 ATR, gatillo 0,1 ATR) se tomaron de los que ya usan E1 y
  E3, **no** de probar cuál daba mejor resultado, y **no se reajustan según lo que dé la corrida**
  ([ADR-010](../../../docs/brain/decisiones/ADR-010-e4-continuacion-tras-pausa-de-volatilidad.md)).
- **E2 (RN-21): se retira el filtro de extensión, 23-dic-2026, decisión de Sergio.** Este pre-registro se firma de
  nuevo porque cambia `params.yaml` (salen `e2.ema_extension` y `e2.extension_atr`). **La razón queda escrita antes de
  la corrida y no se reajusta según su resultado.** El filtro medía la distancia del cierre a la EMA20, que es la media
  de las mismas 20 velas cuyo máximo se acaba de romper: por construcción, un cierre que supera ese máximo está muy por
  encima de su promedio, y la expansión lo aleja más. Con el umbral en 2 ATR rechazaba el 76,7 % de las velas que ya
  habían pasado tendencia, ruptura y expansión, y la mediana de esa distancia (2,60 ATR) quedaba por encima del propio
  umbral: rechazaba el caso típico de lo que E2 busca, no casos raros. **No se reemplazó por otro umbral**, porque
  elegirlo mirando cuántas señales produce es lo que prohíbe RN-31. La función anti-persecución queda en el mecanismo
  que ya existe: el stop de E2 se ancla al nivel roto, así que un cierre más alejado da un stop más amplio, que achica
  el tamaño (RN-03) y, si supera el tope del activo, descarta la operación (RN-07) — medido sobre los fixtures, ese tope
  descarta el 35,6 % de las rupturas, más de lo que el filtro retirado dejaba pasar (24,4 %). **Lo que esta corrida debe
  responder es si la ventaja de E2 sobrevive al abrir el filtro:** las 93 operaciones que daban expectativa positiva son
  las que el filtro dejaba pasar, y las nuevas son otra población, de la que no se sabe nada. Puede que no sobreviva.
- **E5 (RN-43): nuevo máximo o mínimo de 52 semanas, 24-dic-2026, decisión de Sergio.** Este pre-registro se firma
  de nuevo porque E5 entra a `params.yaml` (`e5.ventana_velas`: 252 en diario, 1.512 en 4h). El anterior queda cerrado
  con su resultado: la corrida 51474007236 dejó a las **cuatro** estrategias descartadas en el diseño, E2 incluida, con
  437 operaciones y +0,0915R, bajo los cuatro umbrales — la advertencia del punto anterior se cumplió y la expectativa
  cayó a la mitad al abrir el filtro. **La hipótesis de E5 queda escrita antes de su primera corrida:** el máximo del
  último año es un ancla para quienes participan del mercado; cuesta comprar cerca de él, la información buena se
  incorpora despacio y, roto el máximo, el precio tiende a continuar sin resistencia previa (George y Hwang, 2004,
  publicado **antes** del período de diseño). Una sola condición: sin EMA, sin expansión de rango, sin filtro de sesión.
  Lo que los datos del proyecto exigen y E5 respeta: las estrategias que disparan en la mitad de las velas (E1, E4)
  tienen ventaja bruta cero, así que E5 es por construcción mucho más selectiva. La ventana es de la literatura, **no**
  de probar cuál rinde, y **no se reajusta según lo que dé la corrida**. Riesgos declarados a priori: muestra escasa en
  diario (nuevos máximos anuales concentrados en 2013–2018) y cortos en índices con la deriva en contra; el objetivo 2R
  corta siempre, así que E5 debe ganar por acierto, no por dejar correr. E5 es el **segundo** intento nuevo tras E4:
  dos intentos sin ventaja aprobarían la Puerta 1 por azar un 29 % de las veces con 50 operaciones y un 2,3 % con 250.
  **Si E5 no aprueba el diseño, no hay un tercer intento** sin revisar antes los criterios y sin que Sergio decida el
  cierre que la Spec §1.4 ya preveía ([ADR-012](../../../docs/brain/decisiones/ADR-012-e5-nuevo-maximo-de-52-semanas.md)).
- **Puerta abierta de E5 al fuera de muestra (RN-44), 24-dic-2026, decisión de Sergio, escrita antes de abrir 2019–2026.**
  La corrida 51500572155 descartó a E5 en el diseño por tres criterios de rentabilidad (PF 1,260 contra 1,30; expectativa
  +0,1755R contra 0,20R; PF P5 del Monte Carlo 1,037 contra 1,10) y la aprobó en los otros cuatro (más de 300
  operaciones, t-stat ≥ 2, DD P95 ≤ 25 %, peor año ≥ −8 %): la única de las cinco con ventaja distinguible del azar.
  **La regla, firmada antes de mirar un solo dato de 2019–2026:** (1) E5 entra a robustez, no vistos, portafolio y prueba
  **tal cual está**, sin cambiar un número (`excepciones.puerta_abierta` en `criteria.yaml`); (2) el único juez es
  RN-29, con la expectativa del diseño de cada combinación tomada de su propia corrida `diseno`, como para cualquier
  estrategia (la agrupada fue +0,1755R: su mitad queda bajo el mínimo de 0,15R, que manda);
  (3) si pasa, se opera donde tuvo PF ≥ 1,0 y la Puerta 1 exige 3 de 5 activos (RN-30), como para cualquier estrategia;
  (4) si no pasa, **E5 queda descartada, su fuera de muestra gastado, y no hay ajuste ni tercer intento**: se evalúa el
  cierre que la Spec §1.4 preveía. Por qué se acepta: dos intentos nuevos sin ventaja real pasarían RN-29 por azar un
  5,6 % de las veces con las ~150 operaciones que E5 juntaría en siete años; mirar primero y decidir después haría ese
  número incalculable. **Re-firma declarada (RN-25 v1.2.6):** este pre-registro reemplaza al firmado en la Tanda 1
  (`c063dcc7…`) por `excepciones.refirma`; la firma la hace el workflow al entrar el merge a `dev`, una sola vez, y el
  anterior queda en la tabla, no vigente ([ADR-013](../../../docs/brain/decisiones/ADR-013-puerta-abierta-e5-y-refirma-declarada.md)).
- **Re-juicio agrupado del fuera de muestra de E5 (RN-29), 24-dic-2026, decisión de Sergio.** La corrida 51614496930
  llevó a E5 al fuera de muestra con cuatro combinaciones vivas (BTC 1d y 4h, EUR/USD 1d, oro 1d) y las juzgó **una por
  una** con el mínimo de 50 operaciones de RN-29; entre las cuatro sumaron 50, así que ninguna podía pasar por muestra,
  ganara o perdiera. RN-29 dice «≥ 50 operaciones **agrupadas por estrategia**», igual que el diseño se juzga sobre la
  corrida agrupada: era un defecto de implementación (el bloque prueba no tenía corrida agrupada), no una regla. Se
  corrige el bloque (una corrida agrupada por estrategia, la única que RN-29 juzga; las corridas por combinación informan
  el PF por activo, RN-30) y se **re-juzgan las mismas operaciones**: mismos parámetros, mismos datos, mismo período
  2019-01-01 a 2026-11-01, sin tocar un número. Nadie vio las métricas de esas operaciones antes de escribir esto. Esta
  re-firma declara `rejuzga_fuera_de_muestra: true` porque el pre-registro que reemplaza (`7ddccdc8…`) ya tiene su
  fuera de muestra corrido; es la **única** vez que se admite, y queda escrita aquí
  ([ADR-014](../../../docs/brain/decisiones/ADR-014-fuera-de-muestra-agrupado-y-rejuicio-de-e5.md)).
- **Períodos (RN-24):** diseño 2005-01-01 a 2018-12-31 (BTC 2017–2021); prueba 2019-01-01 a 2026-11-01, una sola
  corrida; no vistos: todo el histórico de DAX, USD/JPY, ETH/USDT y plata con los mismos parámetros.
- **Puerta abierta de E2 al fuera de muestra (RN-44), 24-dic-2026, decisión de Sergio, escrita antes de mirar un dato
  de 2019–2026.** Con el fuera de muestra de E5 ya juzgado (corrida 51647590625: agrupado 50 operaciones, PF 1,59,
  +0,263R, Puerta 1: sí), Sergio pidió probar E2 en los mismos datos y comparar. E2 cerró el diseño `descartada`
  (437 operaciones, +0,0915R, bajo los cuatro umbrales de rentabilidad: 46 % del mínimo de expectativa, contra el 88 % de
  E5). **La regla, firmada antes de abrir 2019–2026 para E2:** (1) E2 entra **tal cual está** (parámetros base de la
  v1.2.4, sin filtro de extensión), con **todas** sus combinaciones de PF ≥ 1,0 en el diseño agrupado, nunca una
  selección a mano; si tiene menos de 3 activos con PF ≥ 1,0, no entra (RN-28), y ese resultado se acepta; (2) el único
  juez es RN-29 agrupado, con la expectativa de su diseño agrupado (+0,0915R) como referencia; (3) si pasa, se opera
  donde PF ≥ 1,0 (RN-30); (4) si no pasa, E2 queda descartada y su fuera de muestra gastado, sin ajuste. **Riesgo
  aceptado por escrito:** el sistema pasa a **dos** estrategias juzgadas fuera de muestra; dos intentos sin ventaja real
  pasarían RN-29 por azar cerca del 6 % de las veces, y el veredicto de E5 pierde algo de fuerza por pertenecer a una
  familia de dos. E5 **no se re-juzga**: su corrida agrupada es determinista sobre los mismos datos y dará las mismas
  operaciones; la comparación E2 contra E5 se lee del issue «Puerta 1» (métricas RN-29 por estrategia). **Re-firma
  declarada (RN-25):** reemplaza al `55f63939…` (re-juicio de E5); `rejuzga_fuera_de_muestra: true` solo porque el
  vigente ya corrió su fuera de muestra, no porque E5 se re-juzgue
  ([ADR-015](../../../docs/brain/decisiones/ADR-015-puerta-abierta-e2-comparada-con-e5.md)).

## Variantes permitidas

Son los únicos grados de libertad, declarados de antemano. Se eligen en el diseño y quedan fijas.

- **Gestión (RN-09):** `sin_be`, `be_1r`, `be_1_5r`, `trailing_2atr_tras_1r`; se elige la mejor en el agregado
  in-sample por estrategia.
- **Veto macro (RN-13):** con y sin veto (24 h antes de FOMC, CPI y NFP); si empeora el PF, se quita.
- **Robustez (RN-28, RN-31):** las 6 variantes ±20 % de `params.robustez.variantes` (stop a 1,2 y 1,8 ATR; ATR de 12 y
  16 velas; objetivo a 2,4R; filtro «sin tendencia» de E3 a 1,2 ATR), iguales para las cuatro estrategias; pasa o no pasa,
  nunca se adopta una variante.

## Criterios

Los umbrales están en `criteria.yaml`: diseño agrupando los 5 activos (RN-28), robustez (RN-28, RN-31), no vistos
(RN-28), fuera de muestra una sola vez (RN-29), decisión final y Puerta 1 (RN-30) y elección de timeframe (RN-05).
Todos deben cumplirse; no hay compensación ni categoría intermedia. Un fuera de muestra negativo descarta sin
discusión (RN-25).

## Expectativa a 6 meses

Resultado base del backtest: 0 o 1 estrategias aprueban. Resultado esperado a 6 meses con capital real: −8 % a +5 %
con 30–60 operaciones, estadísticamente indistinguible de cero. El éxito a 6 meses se mide por proceso (adherencia,
coincidencia con el backtest, horas invertidas), no por resultado (Spec §1.4).

## Respuestas del panel (28-nov-2026)

Lo que la Spec no daba (antes `null`) o era un supuesto lo respondió un panel de expertos: trader de swing y riesgo,
especialista en CFD de OANDA y datos de mercado, y arquitecto del backtest. Usaron la Spec y páginas públicas de OANDA,
del NY Fed, del BCE y de Binance, leídas el 28-nov-2026. Ninguna regla de trading (RN) cambia. El porqué de cada valor y
qué pasa si está mal están en `docs/_planes/RESPUESTAS_TANDA1-20261128.md`.

**Supuestos confirmados (no eran null):**
- `instruments.activos.usdjpy.permite_corto`: `true` (forex CFD como EUR/USD; RN-14).
- `instruments.activos.xagusd.permite_corto`: `true` (metal CFD como el oro; RN-14).
- `instruments.activos.ethusdt.permite_corto`: `false` (spot como BTC; RN-14, RT-11).
- `params.gestion.variantes`: el nombre de RN-09, `trailing_2atr_tras_1r` (RF-06 lo abrevia `trailing_2atr`).

**Escalera (RN-02):** `params.riesgo.escalera.3.riesgo_pct` = `0.5`, con `sin_entradas_resto_mes: true`. El tramo
6–8 % rige hasta el umbral de revisión del 10 %; es lo que ya hace el motor. Fuente: Spec RN-02.

**Robustez (RN-26, RN-28, RN-31):** `params.robustez.variantes` = `stop.atr_mult` 1,2 y 1,8; `stop.atr_periodo` 12 y
16; `objetivo.r` 2,4; `e3.sin_tendencia_atr` 1,2. La lista es una sola para las tres estrategias, así que se eligieron
parámetros que el motor sí lee y que mueven a las tres (cuatro variantes) o a la que más se juega en ellos (las dos
últimas): cada estrategia enfrenta cinco variantes reales. Fuente: criterio del panel sobre RN-31 y `matriz/plan.ts`.

**Tasas (RN-16, RN-17):** `tasa_revisada_el` = `"2026-11-28"` en los 9 activos; `tasa_fuente` en cada activo.

| Activo | Largo | Corto | Fuente |
|---|---|---|---|
| spx, ndx | 6,39 | −1,39 | Spec RN-16 (sin cambio; SOFR vigente 3,95 %, NY Fed 2026-11-25) |
| xauusd | 6 | 1,0 (paga) | largo Spec RN-16; corto: admin fee 1 % de OANDA, sin contar abono |
| eurusd | 2,9 | −0,9 | Spec RN-16 |
| btcusdt, ethusdt | 0 | 0 | Spec RN-16: spot sin financiación |
| dax | 4,95 | 0,1 (paga) | OANDA índices: €STR ± 2,5 %; €STR 2,445 % (BCE, 2026-11-26) |
| usdjpy | −1,5 (recibe) | 4,0 (paga) | OANDA forex: swap ± 1 %; SOFR 3,95 % − BoJ 1,25 % |
| xagusd | 6 | 1,0 (paga) | como el oro: OANDA trata igual oro y plata (admin fee 1 %) |

**Tamaño (RN-03):** `valor_por_paso` en USD por 1,0 de precio por paso; `margen_pct` es el margen retail de OANDA, el
más exigente publicado (el de la cuenta BVI es menor); `minimo_nocional` = 0 en OANDA, que fija mínimos en unidades.

| Activo | Paso | Valor por paso | Mínimo nocional | Margen % | Fuente |
|---|---|---|---|---|---|
| spx, ndx | 0,01 USD/pt | 0,01 | 0 | 5 | OANDA: 1 unidad = 1 USD/pt; retail 20:1 |
| xauusd | 0,1 oz | 0,1 | 0 | 5 | OANDA: 1 unidad = 1 oz; retail 20:1 |
| eurusd | 0,01 lote | 1000 | 0 | 3,33 | D-02: 0,01 lote = 1.000 EUR; retail 30:1 |
| btcusdt | 0,00001 BTC | 0,00001 | 5 | 100 | Binance stepSize y minNotional; spot sin apalancamiento |
| dax | 0,01 EUR/pt | 0,011 | 0 | 5 | 0,01 EUR × 1,10 USD/EUR; retail 20:1 |
| usdjpy | 0,01 lote | 6,4 | 0 | 3,33 | 1.000 JPY ÷ 156 JPY/USD; retail 30:1 |
| ethusdt | 0,0001 ETH | 0,0001 | 5 | 100 | Binance stepSize y minNotional; spot sin apalancamiento |
| xagusd | 1 oz | 1 | 0 | 10 | OANDA: mínimo 1 oz en plata; retail 10:1 |

**Costos, topes de stop y cierre de sesión (RN-07, RN-15, RN-19):**

| Activo | Costo por lado | Tope de stop | Cierre diario UTC (invierno / verano) |
|---|---|---|---|
| dax | 2,5 pt (spread OANDA desde 1,2 pt, ×2 como el S&P) | 2,5 % (índice) | 22:00 / 21:00 (17:00 NY, D-03) |
| usdjpy | 0,016 en precio = 1,6 pips JPY | 1,2 % (forex) | sin cambio |
| ethusdt | 0,15 % (como BTC) | sin tope | 00:00 / 00:00 (vela de Binance) |
| xagusd | 0,05 USD (2 × spread típico) | 2,5 % (metal, como el oro) | sin cambio |
| btcusdt | sin cambio | sin tope | 00:00 / 00:00 (vela de Binance) |

`instruments.activos.btcusdt.stop_tope_pct` y `instruments.activos.ethusdt.stop_tope_pct` quedan en `null` a propósito:
`null` = sin tope. RN-07 no da tope a cripto spot y el tamaño ya lo acota RN-03. El costo del USD/JPY va en unidades de
precio porque el motor convierte los pips con 0,0001, que es el pip del EUR/USD y no el de los pares con yen.

**Fuentes leídas el 2026-11-28:** oanda.com/bvi-en/cfds/financing-costs · help.oanda.com/bvi/en/faqs/financing-costs.htm
· oanda.com/uk-en/trading/financing-costs · help.oanda.com/bvi/en/faqs/margin-rules-bvi.htm ·
oanda.com/uk-en/trading/spreads-margin · help.oanda.com/bvi/en/faqs/minimum-trade-size.htm ·
help.oanda.com/au/en/faqs/minimum-trade-size.htm · oanda.com/bvi-en/cfds/hours-of-operation ·
oanda.com/uk-en/trading/our-pricing · markets.newyorkfed.org (SOFR) · ecb.europa.eu (€STR) · api.binance.com
(exchangeInfo BTCUSDT y ETHUSDT).
