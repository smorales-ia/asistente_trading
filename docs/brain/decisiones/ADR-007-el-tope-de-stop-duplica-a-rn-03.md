# ADR-007 · El tope de stop descarta operaciones que RN-03 declara ejecutables

- **Estado:** propuesta — **esperando decisión de Sergio** (RN-07 es una regla de trading, Spec §16.6)
- **Fecha:** 2026-12-22
- **Contexto:** diagnóstico posterior a la corrida `50960988242`, al revisar por qué E2 y E3 no juntaron muestra

## El hallazgo

RN-07 cierra con «Tope 2,5 % del precio en índices y oro, 1,2 % en EUR/USD; si lo supera, no se opera», y lo
justifica con **«dentro de lo ejecutable»**. Esa justificación es el punto: la ejecutabilidad ya la verifica RN-03,
y con precisión.

RN-03 calcula `pasos = floor(riesgo ÷ (distancia × valor_por_paso))` y **salta la operación si el riesgo real queda
fuera de 0,7–1,1 %**. Un stop más lejos no agranda la pérdida: achica la posición. El riesgo en pesos lo fija el
tamaño, no el tope.

Corriendo `calcularTamano` con los datos reales de `instruments.yaml` sobre stops que superan el tope:

| Activo | Stop | Pasos (capital 25 k) | Riesgo real | RN-03 | RN-07 |
|---|---|---|---|---|---|
| S&P 500 | 3,17 % | 157 | **1,00 %** | ejecutable | descarta |
| Nasdaq 100 | 3,92 % | 31 | **0,97 %** | ejecutable | descarta |
| Oro | 2,90 % | 33 | **1,00 %** | ejecutable | descarta |
| EUR/USD | 1,49 % | 1.553.566 | **1,00 %** | ejecutable | descarta |

En los doce casos probados (tres niveles de capital por activo) el riesgo real cae entre 0,94 % y 1,00 %, o sea
exactamente el 1 % de RN-02, y RN-03 las declara ejecutables. **El tope las descarta igual.**

## El precedente ya está dentro del proyecto

Al fijar los instrumentos, el panel del 28-nov-2026 dejó `stop_tope_pct: null` en cripto spot con esta nota:

> «RN-07 no da tope a cripto spot: sin tope (**RN-03 ya acota el tamaño**)»

Es el mismo razonamiento de este ADR, aplicado a un activo y no a los demás. Hoy el sistema confía en RN-03 para
Bitcoin y le pone un tope fijo encima a los índices, sin que nada en la Spec explique la diferencia.

## Cuánto cuesta

Midiendo las señales de E1 y E2 con los topes reales (código de `radar-core` sin modificar, sobre series
calibradas por volatilidad):

| Activo | Tope | Señales que logran entrar |
|---|---|---|
| Nasdaq 100 | 2,5 % | **4 %** |
| S&P 500 | 2,5 % | 19 % |
| EUR/USD | 1,2 % | 24 % |
| Oro | 2,5 % | 42 % |
| Bitcoin | sin tope | 100 % |

El Nasdaq está prácticamente fuera del sistema. En total, el tope descarta cerca del 63 % de las señales de E1.

## Qué decide Sergio

Si el tope existe por una razón que RN-03 no cubre —riesgo de gap, por ejemplo— entonces está bien y lo que
corresponde es **escribir esa razón en RN-07**, porque hoy dice «ejecutable» y eso ya está resuelto en otro lado.
Si no la hay, corresponde confiarle el trabajo a RN-03, igual que en cripto.

Ninguna de las dos la toma un agente. Este ADR solo deja el hallazgo medido y reproducible.

## Lo que este ADR no propone

- **No propone bajar el multiplicador de ATR.** Elegir ese número comparando resultados sería optimizar sobre los
  mismos datos con los que después se juzga, y eso invalida el backtest completo.
- **No propone subir los topes.** Aflojar el límite de pérdida justo después de que nada aprobara es el movimiento
  que el pre-registro congelado existe para frenar.

## La corrida ahora lo mide sola (22-dic-2026)

Las señales que el tope descartaba desaparecían sin dejar rastro: `armarSenal` devolvía `null` y nadie las contaba.
Por eso ningún informe de la corrida `50960988242` dijo cuántas eran, y los porcentajes de la tabla de abajo
tuvieron que salir de series simuladas.

Desde el PR 105 cada corrida cuenta, por combinación activo-timeframe, cuántas señales dejó pasar el tope y cuántas
habría habido sin él, y lo escribe en el log del bloque. La estrategia sigue corriendo con el tope real y **lo que
se simula es exactamente lo de antes**: la segunda pasada solo cuenta. Con la próxima corrida, la tabla de abajo se
reemplaza por los números de los precios reales.

## Advertencia sobre estos números

Los porcentajes de señales salen de series de precios simuladas y calibradas por volatilidad: los precios reales
están en el bucket y una sesión de diagnóstico no llega ahí. Pueden moverse. **La tabla de ejecutabilidad, en
cambio, no depende de eso:** sale de correr `calcularTamano` con los valores de `instruments.yaml`, y se puede
reproducir. El hallazgo descansa en esa tabla, no en las simulaciones.

Refs: RN-02 · RN-03 · RN-07 · RN-12 · [ADR-006](ADR-006-muestra-insuficiente-no-es-rechazo.md)
