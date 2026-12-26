# El costo por operación en R: entre 0,05R y 0,14R, y cuatro quintos son financiación

> **Análisis, no decisión.** No cambia ninguna regla ni ningún parámetro. Escrito el 23-dic-2026, tras la corrida
> 51437344483, para responder si los costos explican que E1 y E4 pierdan con expectativas de apenas −0,05R y −0,07R.

## Por qué se midió

Tres estrategias con lógicas distintas terminaron con profit factor parecido (E1 0,9048, E4 0,9240) y expectativas
levemente negativas. Ese perfil —profit factor apenas bajo 1, pérdida pequeña por operación— es el de una ventaja
cercana a cero que los costos terminan de consumir. La hipótesis era verificable sin correr nada: **los costos son
parámetros del motor**, así que el costo en R se deriva con aritmética.

## La derivación

Con riesgo fijo (RN-01, 1 % del capital) y stop a una distancia dada:

```
1R (riesgo en $)    = unidades × precio × stop_pct/100
spread ida y vuelta = 2 × costo_lado_en_precio × unidades
  → en R            = 200 × costo_lado_precio / (precio × stop_pct)

financiación        = unidades × precio × tasa/100 × dias/365
  → en R            = tasa × dias / (365 × stop_pct)
```

**La financiación en R no depende del tamaño de la posición**: el tamaño se cancela. Depende solo de la tasa, los días
en posición y el stop como porcentaje del precio. Y como el riesgo es fijo, un stop más ajustado obliga a una posición
más grande, que paga más financiación: **mientras más fino el stop, más caro cada día que pasa.**

Verificado en el código: `packages/radar-core/src/motor/financiacion.ts` implementa `nocional × tasa / 365 × días` y
además cuenta el «día triple» del mercado, así que **el costo real es algo mayor que el calculado aquí**.

## El resultado · stop al 1,5 % del precio, 10 días en posición

| Activo | Spread ida y vuelta | Financiación | Total |
|---|---|---|---|
| S&P 500 | 0,0282R | 0,1167R | **0,1450R** |
| Nasdaq 100 | 0,0217R | 0,1167R | **0,1384R** |
| Oro | 0,0345R | 0,1096R | **0,1441R** |
| EUR/USD | 0,0199R | 0,0530R | **0,0728R** |
| Bitcoin | **0,2000R** | 0,0000R | **0,2000R** |
| | | **promedio** | **0,1401R** |

Ese promedio **supone el stop en 1,5 % del precio**. Con el stop medido sobre los fixtures (más ancho) el costo baja a
~0,05R: ver la corrección más abajo.

En índices y oro la financiación es el **81 %** del costo. El spread es casi irrelevante: atacarlo no serviría de nada.

**Bitcoin es el caso aparte:** no paga financiación (contado, no apalancado), pero su spread de 0,15 % por lado sobre
un stop de 1,5 % da **0,20R**, diez veces el de un índice. Es el activo más caro de operar de los cinco.

## Contra lo observado en la corrida

| | Expectativa neta (medida) | Ventaja bruta estimada | |
|---|---|---|---|
| E1 | −0,0499R | **+0,0902R** | 773 ops |
| E4 | −0,0724R | **+0,0677R** | 1.086 ops |
| E2 | +0,1849R | **+0,3250R** | 93 ops |
| E3 | −0,2978R | **−0,1577R** | 35 ops |

> **Corregido el 23-dic-2026, más tarde el mismo día.** La columna de ventaja bruta de arriba usa un costo de 0,1401R,
> que depende de suponer el stop en 1,5 % del precio. Al medir el stop de verdad sobre los fixtures (1,5 ATR = 2,1 % en
> el S&P, 2,9 % en el Nasdaq, 6,6 % en Bitcoin), el costo baja a **~0,05R** y las ventajas brutas quedan así: E1
> **+0,0001R**, E4 **−0,0224R**, E2 **+0,2349R**, E3 **−0,2478R**. Ver
> [el objetivo 2R, medido](objetivo-2r-medido.md), sección «La corrección del costo».

**La afirmación «E1 y E4 tienen ventaja bruta positiva» no se sostiene como tal.** Depende del costo que se use, y el
costo depende de la volatilidad real del período, que no se puede leer desde una sesión de la nube. El rango honesto es:
E1 entre **0 y +0,09R**, E4 entre **−0,02 y +0,07R**. Lo que no cambia con el costo es el orden: E2 es la mejor con
diferencia y E3 es la única sin nada.

**E3 pierde incluso sin cobrarle nada.** Es la única de las cuatro sin nada que rescatar, y esa distinción no se podía
ver antes de medir el costo.

## Hallazgo extra: RN-10 no cumple su propio tope en todos los casos

RN-10 cierra la posición al día 15 o 25, y su justificación escrita en la Spec es «Acota la financiación a ≤ 0,20R».
Para el S&P:

| Escenario | Financiación | |
|---|---|---|
| stop 2,5 % · 15 días | 0,105R | cumple |
| stop 1,5 % · 15 días | 0,175R | cumple |
| stop 1,0 % · 15 días | **0,263R** | **se pasa** |
| stop 1,5 % · 25 días | **0,292R** | **se pasa** |
| stop 1,0 % · 25 días | **0,438R** | **se pasa, más del doble** |

No es un error de código: la regla cierra a los 15 o 25 días como dice. Pero el tope de 0,20R solo se sostiene con
stops anchos; con stops ajustados o con el cierre del día 25 se supera, hasta más del doble.

## Limitaciones

- **Medido:** los costos por activo, las tasas y los topes de stop salen de `packages/backtest/config/instruments.yaml`.
  La fórmula de financiación está verificada contra el código.
- **Supuesto:** el stop al 1,5 % del precio y los 10 días en posición. La duración real promedio está en los datos de la
  corrida, que no se pueden leer desde una sesión de la nube (el almacenamiento de artefactos de Actions no está en la
  red permitida, y el hook del repositorio niega pedir el permiso).
- Por eso **las ventajas brutas son estimaciones**. Con 5 días de duración media el costo baja a ~0,09R y E4 queda en
  cero; con 15 días sube a ~0,19R y las dos quedan claramente positivas en bruto.
- Los precios de referencia salen de los fixtures, que son series sintéticas. Afectan solo al spread (la parte chica),
  porque la financiación en R no depende del precio.

## Lo que esto implica

1. **Reducir los días en posición es la palanca más grande.** No es una corazonada: es la variable que multiplica el
   costo. Apunta al objetivo de 2R (RN-08), que obliga a esperar más. El propio `params.yaml` ya lo anotaba en un
   comentario de su variante de robustez: «objetivo más lejos, más salidas por tiempo y más financiación».
2. **E3 puede cerrarse por mérito propio**, no por falta de muestra.
3. **Los cortos tienen ventaja de costo estructural**: en índices reciben 1,39 % anual en vez de pagar 6,39 %, y en
   EUR/USD reciben 0,9 %. El embudo mostró 1.325 señales (7,1 %) descartadas por no permitirse cortos en ese activo.

Qué hacer con esto es decisión de Sergio: tocar RN-08 o RN-10 es cambiar una regla de trading.

## Reproducir el cálculo

Los insumos son `instruments.yaml` (`costo_por_operacion`, `tasa_largo`, `tasa_corto`, `stop_tope_pct`) y las
expectativas del log de la corrida 51437344483, con las dos fórmulas de la sección «La derivación».
