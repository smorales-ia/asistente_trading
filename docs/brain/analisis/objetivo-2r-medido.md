# El objetivo 2R, medido: el mecanismo existe, pero 2R no quedó demostrado como el valor equivocado

> **Análisis, no decisión.** No cambia ninguna regla ni ningún parámetro. Escrito el 23-dic-2026, después de
> [el costo por operación](costo-por-operacion-en-r.md), cuya cifra central corrige.

## El experimento

Para aislar **la forma del trade de la señal**: entrada neutra (solo la condición de tendencia que comparten E1, E2 y
E4: cierre contra la EMA200), stop idéntico (1,5 ATR, RN-07), y lo único que varía es el objetivo. Salida por stop, por
objetivo o por RN-10 (día 15 sin tocar +1R, día 25 siempre). 370 operaciones por objetivo, sobre los 5 fixtures, desde
la vela 200. El costo se calcula por operación con el `stop_pct` **medido**, no supuesto.

| Objetivo | Acierto | Días que dura | Salen por tiempo | Costo | Expectativa neta |
|---|---|---|---|---|---|
| 1,0R | 43,5 % | 5,6 | 3,8 % | 0,0443R | −0,1812R |
| 1,5R | 37,0 % | 7,1 | 3,8 % | 0,0501R | −0,1437R |
| **2,0R** (el de hoy) | **30,8 %** | **8,4** | **5,9 %** | **0,0546R** | **−0,1698R** |
| 2,5R | 28,1 % | 9,6 | 9,7 % | 0,0578R | −0,1750R |
| 3,0R | 27,3 % | 10,1 | 11,9 % | 0,0597R | −0,1362R |

**El mecanismo se confirma, limpio y monótono:** pasar de 1R a 2R alarga la operación un 50 % (5,6 → 8,4 días) y
encarece el costo un 23 % (0,0443 → 0,0546R), y duplica el porcentaje que sale por tiempo, la peor forma de salir.

## Lo que la medición NO respalda

**No hay evidencia de que 2R sea el valor equivocado.** En expectativa neta, 1,5R (−0,1437R) y 3,0R (−0,1362R) salen
algo mejor que 2,0R (−0,1698R), pero con 370 operaciones **esas diferencias están dentro del ruido**. La hipótesis de
partida —que el objetivo estaba mal calibrado— no se sostiene con estos datos. Que el mecanismo exista no prueba que
2R sea el punto malo de la curva.

## El hallazgo de fondo

**Ningún objetivo da expectativa neta positiva con entrada neutra.** La geometría del trade no regala nada: no existe
una combinación de stop y objetivo que produzca ganancia por su cuenta, y cualquier ventaja tiene que salir íntegra de
acertar cuándo entrar.

Eso reordena la prioridad del análisis anterior, que señalaba los días en posición como «la palanca más grande». El
mecanismo es real, pero mover el objetivo ahorraría del orden de 0,01R, cuando lo que falta son décimas. **No es un
atajo.**

## La corrección del costo

El análisis anterior dio **0,1401R** de costo promedio suponiendo el stop en 1,5 % del precio. Medido sobre los
fixtures, el stop de 1,5 ATR resulta más ancho:

| Activo | ATR medio | Stop 1,5 ATR |
|---|---|---|
| S&P 500 | 1,43 % | 2,14 % del precio |
| Nasdaq 100 | 1,93 % | 2,90 % |
| Oro | 1,30 % | 1,95 % |
| EUR/USD | 0,74 % | 1,11 % |
| Bitcoin | 4,41 % | 6,61 % |

Un stop más ancho implica una posición más chica para el mismo riesgo, y por lo tanto menos financiación. Con el stop
medido, el costo baja a **~0,05R**, y las ventajas brutas estimadas cambian:

| | Con costo 0,1401R (antes) | Con costo ~0,05R (medido) |
|---|---|---|
| E1 | +0,0902R | **+0,0001R** |
| E4 | +0,0677R | **−0,0224R** |
| E2 | +0,3250R | **+0,2349R** |
| E3 | −0,1577R | **−0,2478R** |

**La afirmación «E1 y E4 tienen ventaja bruta positiva» no se sostiene como tal.** El rango honesto, según la
volatilidad real del período (que no se puede leer desde una sesión de la nube): E1 entre **0 y +0,09R**, E4 entre
**−0,02 y +0,07R**. Lo que no cambia con el costo es el orden: **E2 es la mejor con diferencia y E3 es la única sin
nada que rescatar.**

## Método: qué se verificó y qué limita

- **Verificado:** si la regla de desempate dentro de una vela (stop u objetivo cuando ambos se tocan) afecta el
  resultado. **No puede afectarlo:** ninguna vela de los fixtures alcanza las 3 ATR de rango que harían falta para
  tocar stop y objetivo el mismo día (máximo observado 2,32 ATR, en 500 velas). Las dos convenciones dan idéntico.
- **Limitación de fondo:** las series son sintéticas. La expectativa bruta sale negativa incluso con entrada neutra, lo
  que sugiere que estas series castigan este tipo de entrada. Por eso **los niveles absolutos no son confiables; las
  comparaciones entre objetivos sí**, porque todas corren sobre los mismos datos.
- **370 operaciones por objetivo** alcanzan para una tendencia monótona como la de los días, no para separar dos
  valores parecidos.

## Relacionadas

- [El costo por operación en R](costo-por-operacion-en-r.md) · cuyo costo central corrige este documento
