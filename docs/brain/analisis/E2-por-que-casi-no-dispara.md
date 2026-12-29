# E2 · por qué casi no dispara: el filtro de extensión mide contra la referencia equivocada

> **Análisis, no decisión.** No cambia ninguna regla ni ningún parámetro. RN-21 es una regla de trading: solo Sergio
> la cambia (CLAUDE.md §Cosas que Claude Code NO debe hacer). Escrito el 23-dic-2026, tras la corrida 51437344483.

## Por qué se revisó

En la corrida completa del 23-dic-2026 ninguna de las cuatro estrategias aprobó el diseño. E1, E3 y E4 tienen
expectativa **negativa**: pierden. E2 tiene expectativa **positiva** (0,185R contra un umbral de 0,20R) y fue
rechazada por **falta de muestra**: 93 operaciones de las 300 que pide el criterio. De 18.661 señales del bloque,
E2 generó 337, el **1,8 %**.

El encargo fue revisar sus reglas de entrada. **El método importa**: cada condición se juzga por su propia lógica
interna, sin mirar si el cambio haría aprobar a E2. Ajustar hasta que algo apruebe está prohibido (RN-31), y con
razón: un resultado obtenido así no vale nada.

## Las cuatro condiciones de E2 (RN-21)

| # | Condición | Qué exige (largos) |
|---|---|---|
| 1 | Tendencia | `cierre > EMA200` |
| 2 | Ruptura | `cierre > máximo de las 20 velas previas` |
| 3 | Expansión | `rango de la vela ≥ 1,2 × ATR(14)` |
| 4 | **Extensión** | `\|cierre − EMA20\| ≤ 2 × ATR(14)` |

## El hallazgo

**Las condiciones 2 y 3 empujan el precio lejos de la EMA20; la condición 4 exige que esté cerca.** No es una
cuestión de calibración fina: es geométrico. Si el cierre supera el máximo de las 20 velas previas, está por encima
de **todas** ellas, y por lo tanto muy por encima de su promedio. La condición 3 lo empuja todavía más, porque
exige que esa vela sea ancha.

La EMA20 es la media de la misma ventana de 20 velas cuyo máximo se acaba de romper. **El filtro mide la extensión
contra un promedio que la propia ruptura dejó atrás.**

## La medición

Sobre las 1.500 velas de los cinco fixtures de `radar-core`, usando las mismas funciones del código (`ema`, `atr`,
`maximoPrevio`), contando solo desde la vela 200 para que la EMA200 tenga historia:

**43 velas pasaron tendencia + ruptura + expansión.** De esas:

| Referencia del filtro, con el **mismo** umbral de 2,00 ATR | Sobreviven | Distancia medida |
|---|---|---|
| **EMA20** — como está hoy | **10 de 43 · 23,3 %** | mediana **2,60** · p75 3,24 · mínimo 1,24 |
| **Nivel roto** — la referencia coherente con una ruptura | 43 de 43 · 100 % | mediana 0,59 · p75 0,78 · máximo 1,81 |

El dato que cierra el argumento: **la mediana de la distancia a la EMA20 es 2,60, por encima del umbral de 2,00**.
El filtro está puesto de modo que rechaza más de la mitad de lo que la propia estrategia produce, y el mínimo
observado (1,24) muestra que ni siquiera la vela menos extendida tiene holgura.

Medidas contra el nivel roto, en cambio, esas mismas 43 velas cierran a 0,59 ATR en la mediana: **ninguna está
"persiguiendo"** en el sentido que un filtro anti-persecución querría evitar.

### Limitaciones, dichas de frente

- Los fixtures son **series sintéticas** (`"origen": "sintetica"`), no mercado real. Los porcentajes exactos van a
  diferir con datos reales. Lo que no depende de la muestra es la relación geométrica: el máximo de 20 velas está
  lejos del promedio de esas 20 velas por construcción, en cualquier serie.
- La muestra tras los tres primeros filtros es de **43 velas**. Es suficiente para ver el orden de magnitud, no para
  fijar un umbral.
- El embudo de la corrida **no desglosa por condición**, así que la atribución de arriba se midió aparte en vez de
  leerse del log. Ver «Lo que falta instrumentar».

## Lo que NO se sostuvo

La primera hipótesis fue que el filtro venía copiado de E1, que también mira la EMA20. **Los datos lo desmienten:**
E1 usa `extension_atr: 1` y su condición es `v.low <= ema20 && v.close >= ema50` —exige *tocar* la EMA20, porque un
pullback por definición vuelve a la media—, mientras E2 usa `extension_atr: 2` y mide distancia absoluta. Son
condiciones y valores distintos, no una copia. La hipótesis se retira.

## Qué se desprende, y qué no

**Se desprende** que el filtro de la condición 4 rechaza señales por una razón que no es la que el filtro pretende
controlar: no mide si la entrada persigue al precio, mide qué tan lejos quedó el precio de un promedio que la
ruptura ya superó.

**No se desprende** que baste cambiar la referencia al nivel roto manteniendo 2 ATR: con esa referencia, el 100 % de
las velas pasa, o sea que el filtro dejaría de filtrar. Un filtro que no rechaza nada no sirve de nada.

Un filtro anti-persecución coherente para una ruptura necesitaría **las dos cosas**: la referencia al nivel roto y
un umbral acorde a la escala de esa referencia (donde la distancia típica es 0,59 ATR, no 2,60).

**Y acá está la trampa que hay que nombrar:** elegir ese umbral mirando cuántas señales produce es exactamente lo
que RN-31 prohíbe. Tendría que salir de un criterio con origen propio. El proyecto ya tiene uno: **RN-41 fija el
anti-persecución humano en 0,3 ATR sobre la entrada** («precio > 0,3 ATR sobre la entrada → `perdida_por_reapertura`»).
Ese número no se eligió para que E2 apruebe —es anterior y de otro dominio—, así que podría servir de base no
circular. Eso es una línea a explorar, no una recomendación: decidirlo es de Sergio.

## Lo que falta instrumentar

El embudo por estrategia dice cuántas señales se pierden **después** de generarse (orden vencida, posición abierta,
veto macro), pero no cuántas **nunca nacen** ni por cuál de las cuatro condiciones. Por eso este análisis tuvo que
medirse por fuera, sobre fixtures sintéticos, en vez de leerse de la corrida.

Un desglose de las condiciones de entrada por estrategia, contado durante la corrida sobre los datos reales,
convertiría este análisis en un dato de primera mano y serviría igual para E3, que tiene el mismo problema de
nacimiento (102 señales, el 0,5 %). Es construible sin tocar ninguna regla.

## Decisiones que son de Sergio

1. **Si se toca RN-21 o no.** Es una regla de trading.
2. **Si se toca, cómo.** La referencia del filtro (nivel roto en vez de EMA20) y su umbral, con un origen que no sea
   «el que hace aprobar a E2».
3. **Si antes se instrumenta el desglose de entradas**, para decidir sobre datos reales y no sobre fixtures
   sintéticos. No cambia reglas y sirve también para E3.

## Relacionadas

- [ADR-009](../decisiones/ADR-009-e2-y-e3-no-generan-senales-suficientes.md) · el diagnóstico previo de por qué E2 y E3 casi no nacen
- [ADR-010](../decisiones/ADR-010-e4-continuacion-tras-pausa-de-volatilidad.md) · E4, que atacó el mismo problema por otro lado y falló en la ventaja
