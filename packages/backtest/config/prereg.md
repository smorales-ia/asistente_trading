# Pre-registro del backtest · Tanda 1 (RN-25)

Este documento, junto con `params.yaml`, `criteria.yaml` e `instruments.yaml` de esta carpeta, queda congelado antes de
la primera corrida. El hash de abajo es el `canonicalHash` de los tres yaml (como objetos) y de este texto sin la línea
del hash; lo calcula y lo escribe `pnpm backtest prereg` (RF-02). Si cambia cualquier valor o cualquier palabra, cambia
el hash. La firma es el merge del PR de la Tanda 1 a `dev`: el workflow de la corrida llama `firmar_preregistro()` antes
de cualquier bloque (RF-18), y la firma no se repite.

canonical_hash: ff28e291408668c74a7b3957fc9c47934ec3e4802ef2b17735b09f2e90d46687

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
- **Fin de semana (RN-12):** sin entradas nuevas en índices y oro el viernes; riesgo abierto en CFD cruzando el fin de
  semana ≤ 2 %.
- **Dirección (RN-14):** largos y cortos en índices, oro y EUR/USD; BTC solo largos (spot).
- **Costos y financiación (RN-15, RN-16):** el valor alto del rango de costos y las tasas de `instruments.yaml`.
- **Indicadores (RN-18):** semilla Pine (EMA y RMA sembradas con la SMA; desviación poblacional en Bollinger).
- **Estrategias (RN-20, RN-21, RN-22):** E1 pullback en tendencia, E2 ruptura con expansión de rango y E3 reversión en
  rango, con los parámetros base de `params.yaml`; nunca parámetros por activo (RN-23).
- **Períodos (RN-24):** diseño 2005-01-01 a 2018-12-31 (BTC 2017–2021); prueba 2019-01-01 a 2026-11-01, una sola
  corrida; no vistos: todo el histórico de DAX, USD/JPY, ETH/USDT y plata con los mismos parámetros.

## Variantes permitidas

Son los únicos grados de libertad, declarados de antemano. Se eligen en el diseño y quedan fijas.

- **Gestión (RN-09):** `sin_be`, `be_1r`, `be_1_5r`, `trailing_2atr_tras_1r`; se elige la mejor en el agregado
  in-sample por estrategia.
- **Veto macro (RN-13):** con y sin veto (24 h antes de FOMC, CPI y NFP); si empeora el PF, se quita.
- **Robustez (RN-28, RN-31):** 6 variantes ±20 % de los parámetros; pasa o no pasa, nunca se adopta una variante.

## Criterios

Los umbrales están en `criteria.yaml`: diseño agrupando los 5 activos (RN-28), robustez (RN-28, RN-31), no vistos
(RN-28), fuera de muestra una sola vez (RN-29), decisión final y Puerta 1 (RN-30) y elección de timeframe (RN-05).
Todos deben cumplirse; no hay compensación ni categoría intermedia. Un fuera de muestra negativo descarta sin
discusión (RN-25).

## Expectativa a 6 meses

Resultado base del backtest: 0 o 1 estrategias aprueban. Resultado esperado a 6 meses con capital real: −8 % a +5 %
con 30–60 operaciones, estadísticamente indistinguible de cero. El éxito a 6 meses se mide por proceso (adherencia,
coincidencia con el backtest, horas invertidas), no por resultado (Spec §1.4).

## Pendientes

Valores que la Spec no da (quedan en `null` en los yaml) o que son un supuesto. Si el PR se mergea así, quedan
firmados así: complétalos o confírmalos antes del merge.

**Supuestos (no son null):**
- `instruments.activos.usdjpy.permite_corto`: `true` (RN-14 no lo nombra; CFD como EUR/USD, igual que la semilla de la base).
- `instruments.activos.xagusd.permite_corto`: `true` (RN-14 no lo nombra; CFD como el oro, igual que la semilla).
- `instruments.activos.ethusdt.permite_corto`: `false` (RN-14 no lo nombra; spot como BTC, RT-11).
- `params.gestion.variantes`: se usa el nombre de RN-09 `trailing_2atr_tras_1r` (RF-06 lo abrevia `trailing_2atr`).

**Escalera (RN-02 no dice qué riesgo aplica con drawdown entre 8 % y 10 %):**
- `params.riesgo.escalera.3.riesgo_pct`

**Fecha y fuente de las tasas (RN-17), en los 9 activos:**
- `instruments.activos.spx.tasa_revisada_el`, `instruments.activos.spx.tasa_fuente`
- `instruments.activos.ndx.tasa_revisada_el`, `instruments.activos.ndx.tasa_fuente`
- `instruments.activos.xauusd.tasa_revisada_el`, `instruments.activos.xauusd.tasa_fuente`
- `instruments.activos.eurusd.tasa_revisada_el`, `instruments.activos.eurusd.tasa_fuente`
- `instruments.activos.btcusdt.tasa_revisada_el`, `instruments.activos.btcusdt.tasa_fuente`
- `instruments.activos.dax.tasa_revisada_el`, `instruments.activos.dax.tasa_fuente`
- `instruments.activos.usdjpy.tasa_revisada_el`, `instruments.activos.usdjpy.tasa_fuente`
- `instruments.activos.ethusdt.tasa_revisada_el`, `instruments.activos.ethusdt.tasa_fuente`
- `instruments.activos.xagusd.tasa_revisada_el`, `instruments.activos.xagusd.tasa_fuente`

**Valor por paso, nocional mínimo y margen del broker (RN-03), en los 9 activos:**
- `instruments.activos.spx.valor_por_paso`, `instruments.activos.spx.minimo_nocional`, `instruments.activos.spx.margen_pct`
- `instruments.activos.ndx.valor_por_paso`, `instruments.activos.ndx.minimo_nocional`, `instruments.activos.ndx.margen_pct`
- `instruments.activos.xauusd.valor_por_paso`, `instruments.activos.xauusd.minimo_nocional`, `instruments.activos.xauusd.margen_pct`
- `instruments.activos.eurusd.valor_por_paso`, `instruments.activos.eurusd.minimo_nocional`, `instruments.activos.eurusd.margen_pct`
- `instruments.activos.btcusdt.valor_por_paso`, `instruments.activos.btcusdt.minimo_nocional`, `instruments.activos.btcusdt.margen_pct`
- `instruments.activos.dax.valor_por_paso`, `instruments.activos.dax.minimo_nocional`, `instruments.activos.dax.margen_pct`
- `instruments.activos.usdjpy.valor_por_paso`, `instruments.activos.usdjpy.minimo_nocional`, `instruments.activos.usdjpy.margen_pct`
- `instruments.activos.ethusdt.valor_por_paso`, `instruments.activos.ethusdt.minimo_nocional`, `instruments.activos.ethusdt.margen_pct`
- `instruments.activos.xagusd.valor_por_paso`, `instruments.activos.xagusd.minimo_nocional`, `instruments.activos.xagusd.margen_pct`

**Oro:**
- `instruments.activos.xauusd.tasa_corto` (RN-16 solo da el largo)

**BTC (RN-03 y RN-07 no dan paso ni tope de stop; RN-19 no da el cierre de sesión de cripto):**
- `instruments.activos.btcusdt.paso`, `instruments.activos.btcusdt.stop_tope_pct`, `instruments.activos.btcusdt.session_close_utc`

**Activos no vistos (la Spec no da costos, tasas, paso ni tope de stop; tampoco el cierre de sesión de DAX y ETH):**
- `instruments.activos.dax.session_close_utc`, `instruments.activos.dax.costo_por_operacion`, `instruments.activos.dax.tasa_largo`, `instruments.activos.dax.tasa_corto`, `instruments.activos.dax.stop_tope_pct`, `instruments.activos.dax.paso`
- `instruments.activos.usdjpy.costo_por_operacion`, `instruments.activos.usdjpy.tasa_largo`, `instruments.activos.usdjpy.tasa_corto`, `instruments.activos.usdjpy.stop_tope_pct`, `instruments.activos.usdjpy.paso`
- `instruments.activos.ethusdt.session_close_utc`, `instruments.activos.ethusdt.costo_por_operacion`, `instruments.activos.ethusdt.tasa_largo`, `instruments.activos.ethusdt.tasa_corto`, `instruments.activos.ethusdt.stop_tope_pct`, `instruments.activos.ethusdt.paso`
- `instruments.activos.xagusd.costo_por_operacion`, `instruments.activos.xagusd.tasa_largo`, `instruments.activos.xagusd.tasa_corto`, `instruments.activos.xagusd.stop_tope_pct`, `instruments.activos.xagusd.paso`
