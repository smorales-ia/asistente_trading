# Plan de Backtest — Radar de Oportunidades (v2, 13 nov 2026)

## Objetivo

El backtest es la puerta del proyecto: sin al menos una estrategia aprobada fuera de muestra en 3 de 5 activos, el radar no se construye. Entrega la lista de combinaciones activas, sus parámetros congelados y los fixtures que garantizan que lo que se opera es lo que se probó.

Al terminar debe existir:

- Un harness en Python (repositorio propio) que corre todas las combinaciones, variantes y pruebas con un comando, con costos de OANDA y financiación incluidos.
- Un informe por estrategia agrupando los 5 activos: operaciones, PF neto, t-stat, Monte Carlo (DD P95, PF P5), curva de portafolio, y el resultado en 4 activos no vistos.
- Una decisión escrita por combinación estrategia + activo + timeframe: activa o descartada. No existe la categoría "observación".
- Fixtures exportados (20 operaciones por estrategia con los valores intermedios) para verificar el Pine y radar-core.
- Un documento de pre-registro firmado con hash y fecha antes de tocar el período de prueba.

Resultado base esperado: 0 o 1 estrategias aprueban. Si es 0, el proyecto se cierra con un costo de un mes de TradingView y nada construido en vano.

## Alcance

Cinco activos más cuatro no vistos, tres estrategias, dos timeframes (diario como principal, 4h como comparación), datos gratuitos desde 2005, y los períodos de diseño y prueba separados y pre-registrados.

| Activo | Dato para el backtest | Instrumento en vivo | Fuente gratuita |
| --- | --- | --- | --- |
| S&P 500 | Índice cash (^GSPC) | CFD SPX500USD · OANDA | Stooq / Yahoo desde los 90 |
| Nasdaq 100 | Índice cash (^NDX) | CFD NAS100USD · OANDA | Stooq / Yahoo |
| Oro | XAUUSD spot | CFD XAUUSD · OANDA | Dukascopy desde 2003 |
| EUR/USD | EURUSD spot | CFD EURUSD · OANDA (condicional) | Dukascopy desde 2000 |
| Bitcoin | BTCUSDT spot, solo largos | Spot (v2) | Binance desde 2017, Bitstamp desde 2011 |
| No vistos | DAX, USD/JPY, ETH/USDT, plata | — | Dukascopy, Binance, Stooq |

Los índices cash cierran a las 16:00 NY y el CFD de OANDA a las 17:00 NY: el desfase se calibra en demo antes del paper, no en el backtest.

**Timeframes.** Diario es el principal (una ventana de ejecución al día, spread 2,4× menor en R, slippage cero con orden stop de entrada). El 4h se corre igual con datos de Dukascopy/Binance y gana solo si Score_4h ≥ 1,5 × Score_diario, con PF neto ≥ 1,3 usando entradas retrasadas a la siguiente ventana operable, DD P95 ≤ 25% y una rutina de ≤ 2 ventanas al día. Score = expectativa neta × operaciones/año × fracción ejecutable ÷ horas/año.

**Períodos.**

| Período | Fechas | Para qué | Regla |
| --- | --- | --- | --- |
| Diseño (in-sample) | 2005-01-01 a 2018-12-31 (BTC 2017–2021) | Correr, ajustar lo declarado, aprobar | Único lugar donde se tocan parámetros |
| Prueba (out-of-sample) | 2019-01-01 a 2026-11-01 | Confirmar sin cambiar nada | Se corre una sola vez; incluye 2020 y 2022 |
| No vistos | Todo el histórico disponible | Prueba real de la estrategia | Mismos parámetros; PF agrupado ≥ 1,1 |

**Pre-registro.** Antes de la primera corrida: commit con reglas exactas, parámetros base, variantes permitidas, criterios de aprobación y expectativa a 6 meses. Hash y fecha en la tabla `backtests`. El fuera de muestra no se mira hasta que el diseño está cerrado.

## Reglas comunes a las tres estrategias

Todas comparten dinero, costos y salidas. Cuando dos backtests difieren, difieren por la lógica de entrada.

| Regla | Valor | Por qué |
| --- | --- | --- |
| Capital simulado | 5.000 USD | El capital cómodo decidido; con 3.000 se repite la corrida para ver qué deja de ser ejecutable |
| Riesgo por operación | 1% del capital, con escalera por drawdown (4–6% → 0,75%; 6–8% → 0,5% y sin entradas el resto del mes; ≥ 10% → cero) | Es la regla que se operará |
| Tamaño | pasos = floor(riesgo ÷ (distancia × valor por paso)) con los pasos reales de OANDA (índices 0,01 USD/pt, oro 0,1 oz, EUR/USD 1 unidad o 0,01 lote según se confirme); la operación se salta si el riesgo real queda fuera de 0,7–1,1% | Lo no ejecutable no se cuenta como operado |
| Posiciones | Máximo 3, 1 por clúster (risk-on: S&P, Nasdaq, BTC; anti-USD: EUR/USD largo, oro largo, largos risk-on); riesgo abierto con stop actual ≤ 3% | Curva de portafolio, no 15 curvas sueltas |
| Entrada | Buy-stop en máximo del tramo + 0,1 ATR, válida hasta el próximo cierre; llenado al nivel, o al open si hay gap | Igual que la orden bracket en vivo |
| Stop inicial | Mínimo del tramo o 1,5 × ATR(14), el más amplio; tope 2,5% índices y oro, 1,2% EUR/USD; si lo supera, no se opera | Fuera del ruido, dentro de lo ejecutable |
| Objetivo | 2R (E3: media de Bollinger, exigiendo ≥ 1,0R) | Comparable entre estrategias |
| Gestión | Variable declarada: {sin BE, BE a 1R, BE a 1,5R, trailing 2 ATR tras 1R}; se elige la mejor en el agregado in-sample y queda fija; BE = entrada + costos ida y vuelta + swap acumulado | Único grado de libertad, declarado de antemano |
| Salidas por tiempo | Día 15 calendario sin tocar +1R → cerrar; día 25 → cerrar siempre | Acota la financiación a ≤ 0,20R por operación |
| Salida de tendencia | Cierre diario contra EMA50 → cerrar (E1 y E2; no en E3) | Regla dura del guardián v1 |
| Fin de semana | Sin entradas nuevas en índices y oro el viernes; riesgo abierto en CFD cruzando fin de semana ≤ 2% | Presupuesto de gap |
| Veto macro | Sin entradas en las 24h previas a FOMC, CPI, NFP (fechas históricas como lista) | Se prueba con y sin veto; si empeora, se quita |
| Dirección | Largos y cortos en índices, oro y EUR/USD; BTC solo largos | BTC spot no permite cortos |
| Costos por operación | Medio spread + slippage por instrumento: S&P 0,5–1 pt, Nasdaq 1,5–3 pt, oro 0,3–0,5 USD, EUR/USD 1,0–1,4 pips, BTC 0,1% + 0,05% | Valores de OANDA; se afinan con la demo |
| Financiación | Nocional × tasa / 365 × días calendario, triple el viernes en índices y el miércoles en oro y forex; índices largo 6,39% (SOFR 3,89% + 2,5%), corto −1,39% (recibe); oro largo 6% hasta confirmar; EUR/USD largo 2,9%, corto −0,9%; BTC 0 | El costo dominante del swing en CFD |

Comisiones y financiación son deliberadamente pesimistas: una estrategia que sobrevive con costos altos sobrevive en real.

## Las 3 estrategias

E1 es la candidata principal; E2 y E3 se corren porque en Python cuesta lo mismo, pero solo se construye para la que apruebe.

**E1 · Pullback en tendencia** (seguir la fuerza)

| Regla | Largos | Cortos |
| --- | --- | --- |
| Tendencia (mismo timeframe) | Cierre > EMA50 > EMA200 | Cierre < EMA50 < EMA200 |
| Tramo de retroceso | 1 a 5 velas consecutivas con mínimo ≤ EMA20 y cierre ≥ EMA50 | Máximo ≥ EMA20 y cierre ≤ EMA50 |
| RSI(14) en la última vela del tramo | 40 a 55 | 45 a 60 |
| Filtro de extensión | Cierre a no más de 1 ATR de la EMA20 | Igual |
| Entrada | Buy-stop en máximo del tramo + 0,1 ATR | Sell-stop en mínimo del tramo − 0,1 ATR |
| Stop | Mínimo del tramo o 1,5 ATR | Máximo del tramo o 1,5 ATR |

Parámetros base: EMA 20 / 50 / 200, RSI 14, ATR 14 × 1,5, tramo máximo 5 velas. Esperable 5–10 operaciones al año por activo en diario, 15–30 en 4h.

**E2 · Ruptura con expansión de rango** (momentum)

| Regla | Largos | Cortos |
| --- | --- | --- |
| Tendencia | Cierre > EMA200 | Cierre < EMA200 |
| Ruptura | Cierre > máximo de las últimas 20 velas diarias (120 en 4h) | Cierre < mínimo de las últimas 20 |
| Expansión | Rango de la vela (máximo − mínimo) ≥ 1,2 × ATR(14) | Igual |
| Filtro de extensión | Cierre a no más de 2 ATR de la EMA20 | Igual |
| Sesión (solo 4h) | Vela de señal cierra entre 07:00 y 21:00 UTC; BTC sin filtro | Igual |
| Stop | Bajo el nivel roto o 1,5 ATR, el más amplio | Sobre el nivel roto o 1,5 ATR |

El volumen se eliminó como condición: en CFD y forex es volumen de ticks de un solo broker y a veces `na` (la condición daba falso en silencio).

**E3 · Reversión en rango** (vuelta al promedio)

| Regla | Largos | Cortos |
| --- | --- | --- |
| Sin tendencia (normalizado por volatilidad) | |EMA50 − EMA200| < 1,0 × ATR(14) diario y |EMA50 − EMA50 hace 10 velas| < 0,5 × ATR | Igual |
| Extremo | RSI(14) < 30 y cierre bajo la banda inferior de Bollinger (20, 2) | RSI > 70 y cierre sobre la banda superior |
| Confirmación | Vela siguiente cierra dentro de la banda | Igual |
| Objetivo | Media de Bollinger (SMA20), solo si la distancia es ≥ 1,0R | Igual |
| Stop | 1,5 ATR bajo el mínimo del extremo | 1,5 ATR sobre el máximo |
| Salida por tiempo | 15 velas sin objetivo → cerrar (sin salida por EMA50) | Igual |

Parámetros base: Bollinger 20 / 2, RSI 14, ATR 14 × 1,5.

**Lo que ninguna estrategia hace:** entrar sin el cierre de la vela; abrir una segunda posición en el mismo clúster; mover el stop en contra; cambiar de parámetros según el activo.

## Matriz de corridas y métricas

Todo corre en el harness de Python con un comando. Cada corrida queda en la tabla `backtests` de Supabase con su hash de parámetros.

| Bloque | Corridas | Descripción |
| --- | --- | --- |
| Base | 3 estrategias × 5 activos × 2 timeframes = 30 | Parámetros base, diseño 2005–2018 |
| Gestión | 4 variantes × 3 estrategias (agrupado) = 12 | Elegir la variante de BE/trailing por estrategia |
| Veto macro | con / sin × 3 = 6 | Decide si el veto queda |
| Sesgo macro | con / sin × 3 = 6 | usd_bias, rates_bias, risk_bias como filtro; queda solo si mejora PF |
| Robustez | 6 variantes ±20% × combinaciones vivas | Pasa / no pasa, nunca se adopta una variante |
| No vistos | 4 activos × estrategias vivas | Prueba real, todo el histórico |
| Fuera de muestra | 1 por combinación viva | Una sola vez, 2019–2026 |
| Portafolio | 1 por estrategia viva | Curva combinada con 3 posiciones y 1 por clúster; Monte Carlo 1.000 remuestreos |
| Guardián (Fase 3) | 5 reglas × combinaciones activas | Ver Fase 3 |

**Métricas por corrida:** operaciones; profit factor neto; retorno neto; drawdown máximo; acierto; ratio ganancia/pérdida; expectativa en R (neta de financiación); t-stat de la expectativa; retorno por año y peor año; mayor operación ganadora como % del neto; racha perdedora máxima; costo promedio por operación en R (spread, financiación); días promedio en mercado; operaciones saltadas por tamaño no ejecutable; Monte Carlo: DD P95 y PF P5.

## Criterios de aprobación

Se aprueba la estrategia agrupando los 5 activos con los mismos parámetros, no la combinación afortunada. Todos los criterios deben cumplirse; no hay compensación ni categoría intermedia.

| Criterio | Mínimo (agrupado, in-sample) | Qué descarta |
| --- | --- | --- |
| Operaciones agrupadas | ≥ 300 | Muestras donde la suerte pesa más que la regla |
| Activos con PF ≥ 1,0 | ≥ 3 de 5 | Estrategias que viven de un solo activo |
| Profit factor neto | ≥ 1,3 | Lo que apenas paga costos |
| t-stat de la expectativa | ≥ 2 | Ventajas no distinguibles de cero |
| Expectativa neta | ≥ 0,2R (≥ 0,35R si la duración media supera 10 días en CFD largos) | Lo que la financiación se come |
| Monte Carlo DD P95 | ≤ 25% | Sistemas que no se pueden seguir |
| Monte Carlo PF P5 | ≥ 1,1 | Resultados que dependen del orden de las operaciones |
| Peor año | ≥ −8% | Años que harían abandonar |
| Mayor ganadora | ≤ 25% del neto | Resultados explicados por un evento |
| Robustez ±20% | PF > 1,15 y DD < 20% en las 6 variantes | Ventajas que son un accidente de parámetros |
| No vistos | PF agrupado ≥ 1,1 | Sobreajuste a los activos elegidos |

Fuera de muestra (una sola vez): ≥ 50 operaciones agrupadas por estrategia, PF neto ≥ 1,2, DD ≤ 18%, expectativa ≥ 0,15R y no menor a la mitad de la del diseño, neto positivo. Un fuera de muestra negativo descarta sin discusión.

Ajustar parámetros hasta que una combinación apruebe es la forma más directa de sobreajustar. Si E2 pierde con los parámetros base, la conclusión es que E2 no sirve, no que faltaba probar otro lookback.

## Protocolo en Python

Un repositorio `radar-backtest` con datos, harness y resultados versionados. Herramienta: vectorbt o backtesting.py; la elección se fija en la semana 1 y no cambia.

1. Descargar datos diarios y de 4h de los 9 activos (Stooq, Dukascopy, Binance) a `data/` con un script reproducible; guardar hash de cada archivo.
2. Implementar las tres estrategias como funciones puras sobre un DataFrame; tests unitarios con 5 operaciones por estrategia verificadas a mano en el gráfico (una con gap, una con stop y objetivo en la misma vela).
3. Implementar costos por instrumento, financiación por día calendario, tamaño en pasos con 5.000 USD, escalera por drawdown, límite por clúster y veto macro (lista de fechas FOMC, CPI, NFP desde 2005).
4. Congelar `params.yaml` y `criteria.yaml`; commit con fecha; registrar el hash en `backtests`.
5. Correr el bloque base y el de gestión; elegir la variante de gestión por estrategia en el agregado; fijarla.
6. Correr veto y sesgo macro; quedarse con la configuración que mejora PF sin subir DD; fijarla.
7. Correr robustez y no vistos sobre las estrategias vivas. Descartar lo que no pase.
8. Una sola vez: fuera de muestra sobre las estrategias vivas. Registrar.
9. Correr la curva de portafolio y el Monte Carlo por estrategia aprobada.
10. Exportar fixtures: 20 operaciones por estrategia aprobada con EMA, RSI, ATR, máximos y mínimos del tramo, fecha y señal. Son la prueba de equivalencia con Pine y radar-core.
11. Subir cada corrida a `backtests` (CSV de operaciones y curva en Storage); Claude Code genera el informe por estrategia.

**Pine queda solo para la alerta:** la estrategia aprobada se traduce a Pine v6 con `alert()` y se verifica contra los fixtures en Bar Replay (coincidencia ≥ 90%). Trampas a evitar: `request.security` sin `[1]` y `lookahead_on` cuando se usa un timeframe superior; `calc_on_every_tick` debe ser false; no usar `percent_of_equity`.

## Fase 2: fuera de muestra y robustez

Ya integrada en el protocolo (pasos 7 y 8). Lo que importa aquí es el orden: robustez y no vistos antes del fuera de muestra, para que el fuera de muestra sea realmente la última mirada. Las variantes de robustez nunca se adoptan; si una variante cercana se desploma (PF < 1,0), la ventaja base era un accidente y la combinación se descarta aunque la base haya aprobado.

Decisión final por estrategia: activa (aprobó diseño, robustez, no vistos y fuera de muestra) o descartada. Por activo dentro de una estrategia activa: se opera en los activos con PF ≥ 1,0 y tamaño ejecutable; los demás se excluyen.

## Fase 3: reglas del guardián

Las reglas duras (EMA50, día 15, día 25) ya están en las reglas comunes y se prueban con la estrategia. Las reglas de score se prueban por separado sobre las combinaciones activas, una a la vez, y se encienden solo si mejoran el resultado.

| Regla | Cómo se simula | Enciende si |
| --- | --- | --- |
| G2 · ATR actual > 2 × ATR de entrada → reducir 50% | ATR guardado al entrar | PF sube y DD no sube, con ≥ 15 salidas |
| G5 · Evento de alto impacto en 12h → reducir 50% si no está en breakeven | Lista de fechas | Igual |
| G6 · Giro del sesgo macro → breakeven | Sesgo guardado al entrar | Igual |
| G7 · Posición correlacionada en contra → cerrar la de menor avance | Estado de las otras posiciones | Igual |
| G3 · 30 velas sin avance → cerrar | Contador desde la entrada | Igual (la versión de 10 velas se descarta de antemano) |

Resultado: la lista de reglas encendidas con su acción, cargada en `parametros` para el Flujo D. Se hace en los meses 4–6, no antes.

## Registro en Supabase

Tabla `backtests` en Postgres, una fila por corrida, con unicidad por estrategia, activo, timeframe, período y variante, y el hash de parámetros. Columnas: codigo, estrategia_id, activo_id, timeframe, periodo (diseno / robustez / no_visto / prueba / portafolio / guardian), variante, params_hash, fecha_inicio, fecha_fin, operaciones, saltadas_por_tamano, profit_factor, retorno_neto_pct, drawdown_max_pct, acierto_pct, ratio_promedio, expectativa_r, t_stat, peor_anio_pct, mayor_ganadora_pct, racha_perdedora, costo_promedio_r, dias_promedio, mc_dd_p95, mc_pf_p5, clasificacion (aprobada / descartada), motivo, csv_url, curva_url, creado_en.

La clasificación la calcula una función SQL `clasificar_backtest()` disparada al insertar, con los criterios versionados. Tabla `combinaciones` con la decisión final por estrategia + activo + timeframe, parámetros fijados y enlaces a sus corridas: es la única tabla que el radar consulta.

## Cronograma con puertas

Tres semanas de backtest a tiempo parcial (2 h/día), después papel. TradingView se compra entre el 23 y el 30 de noviembre solo si ya hay una estrategia con PF ≥ 1,2 en diseño.

1. **Semana 0 · Decisiones y pre-registro.** Demo en OANDA vinculada a TradingView (unidades vs lotes, financiación, spreads, bracket). Especificaciones en `activos`. Commit de reglas, parámetros y criterios con hash. Expectativa a 6 meses por escrito.
2. **Semana 1 · Datos y harness.** Descarga reproducible, estrategias como funciones, tests con 5 operaciones a mano por estrategia, costos y financiación, tamaño en pasos. Esquema de `backtests` en Supabase y esqueleto de radar-core con las mismas funciones.
3. **Semana 2 · Diseño.** Bloques base, gestión, veto y sesgo macro. Robustez y no vistos sobre lo vivo.
4. **Semana 3 · Prueba.** Fuera de muestra una sola vez; portafolio y Monte Carlo; fixtures; decisión por estrategia y activo en `combinaciones`; informe.
    - **Puerta 1:** ≥ 1 estrategia aprobada fuera de muestra en ≥ 3 de 5 activos. Si no, el proyecto se cierra; costo ≈ un mes de TradingView.
5. **Semanas 4–7 · Papel manual.** Estrategia aprobada en Pine con `alert()`, verificada contra los fixtures; operar en demo a mano en la ventana de las 21:05; journal en Supabase. Mientras, el radar mínimo (ver blueprint).
    - **Puerta 2 (semana 8):** ≥ 15 señales en papel o 4 meses, lo primero; ≥ 80% atendidas en ventana; coincidencia Pine vs Python ≥ 90%; ≤ 2,5 h/día.
6. **Meses 4–6 · Capital pequeño y Fase 3.** 3.000–5.000 USD con escalera; reglas del guardián en backtest.
    - **Puerta 3 (mes 5):** ≥ 30 operaciones reales, DD < 10%, ignoradas < 20%, slippage ≤ 0,1R, adherencia ≥ 90%.

Entregables: repositorio `radar-backtest` con datos, harness y resultados; tabla `backtests` completa; tabla `combinaciones` con la decisión; fixtures; informe por estrategia; documento de pre-registro.

## Errores que invalidan un backtest

| Error | Cómo se ve | Cómo se evita |
| --- | --- | --- |
| Mirar el futuro | Resultados demasiado buenos, acierto sobre 70% | Señal con la vela cerrada; entrada en la vela siguiente; timeframe superior desplazado una vela |
| Costos irreales | PF alto con muchas operaciones pequeñas | Costos por instrumento y financiación por día; nunca un 0,05% genérico (en EUR/USD son 5 pips) |
| Financiación ausente | Estrategia aprobada que pierde en real | Nocional × tasa × días en cada operación; límite 0,20R |
| Tamaño no ejecutable | El 1% teórico es 0,5% o 2% con los pasos reales | Simular pasos de OANDA; saltar lo que queda fuera de 0,7–1,1% |
| Elegir el mejor de muchos | 30 corridas, se toma la de mejor número | Aprobar por estrategia agrupando activos; Monte Carlo; no vistos; robustez pasa/no pasa |
| Fuera de muestra no ciego | Se diseñan estrategias sabiendo que oro y BTC subieron en 2024–25 | Pre-registro con hash; no vistos; una sola corrida de prueba |
| Ajustar hasta que funcione | Parámetros raros que ganan y los vecinos pierden | Parámetros base redondos; robustez detecta |
| Sin curva de portafolio | 15 curvas sueltas; el DD combinado activa la pausa | Simulación con 3 posiciones y 1 por clúster |
| Pocas operaciones | Menos de 300 agrupadas | No se concluye nada |
| Cambiar el símbolo | Backtest en cash, radar en CFD, sin calibrar | Desfase medido en demo antes del paper |
| Contar la mejor operación como normal | Una operación explica el 40% del neto | Criterio ≤ 25% |
| Gestión sin probar | Breakeven a 1R que convierte ganadoras en 0R | Variante de gestión elegida en el agregado y fijada |

La prueba definitiva es el journal real: si tras el papel y los primeros meses los números se parecen al fuera de muestra, el backtest era honesto. Si no, uno de estos errores pasó desapercibido y se vuelve a esta tabla.
