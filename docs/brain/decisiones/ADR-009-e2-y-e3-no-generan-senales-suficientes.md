# ADR-009 · E2 y E3 no están filtradas: no generan señales suficientes para ser comprobables

- **Estado:** propuesta — **esperando decisión de Sergio** (las reglas de entrada de una estrategia son producto,
  Spec §16.6)
- **Fecha:** 2026-12-23
- **Contexto:** el embudo por estrategia de la corrida `51227778841`, la primera que lo midió

## El hallazgo

Durante todo el 22-dic-2026 se buscó qué filtro mataba a E2 y E3. **No existe.** Medido por estrategia, resultó lo
contrario: **son las dos que mejor pasan el embudo.**

Las tres corren las mismas ocho combinaciones de activo y temporalidad, sobre el mismo período de diseño
(`params.yaml`: 2005-01-01 a 2018-12-31; Bitcoin 2017–2021). Bloque base:

| Estrategia | Señales | % del bloque | Operaciones | Tasa de paso |
|---|---|---|---|---|
| E1 | 8.554 | 95,1 % | 773 | **9,0 %** |
| E2 | 337 | 3,7 % | 93 | **27,6 %** |
| E3 | 102 | 1,1 % | 35 | **34,3 %** |

E1 dispara 8.554 veces y solo 773 llegan a operación: se le vencen las órdenes (30,9 %), choca consigo misma
porque ya tiene posición abierta en el activo (23,6 %) y cae en los días de dato macro (16,0 %). E2 y E3 no tienen
ese problema: pasan el 27,6 % y el 34,3 %.

**El problema es de origen: sus reglas de entrada piden una condición que el mercado casi nunca da.** E3 produce
menos de una señal al año por combinación; E2, unas tres; E1, unas setenta y seis.

## Por qué el umbral es inalcanzable con estas reglas

Con la tasa de paso que ya tienen, para 300 operaciones:

- **E2** necesitaría 1.087 señales. Tiene 337: **le falta 3,2 veces más.**
- **E3** necesitaría 875 señales. Tiene 102: **le falta 8,6 veces más.**

Y el techo es duro: **aunque se quitaran todos los filtros** —veto macro, viernes, tope de stop, topes de
portafolio— E2 llegaría a 337 operaciones y E3 a 102. E3 **no alcanza las 300 ni en el caso imposible**.

Así que `operaciones_min: 300` no es inalcanzable por los filtros (esa fue la hipótesis de
[ADR-008](ADR-008-la-revision-no-tiene-salida.md), y los datos la refutaron): lo es por las reglas de entrada.

## Qué decide Sergio

Una pregunta: **¿se abren las reglas de entrada de E2 y E3, o se cierran esas estrategias?**

- **Abrirlas** (lo recomendado): son las dos que mejor aprovechan lo que ven, y vale la pena darles de qué vivir.
  Qué condición relajar es decisión suya. **La condición se elige por su lógica, no probando cuál da mejores
  números**: eso último es ajuste a la muestra, que es justo lo que el pre-registro congelado existe para frenar.
- **Cerrarlas por no comprobables**: honesto y barato, pero deja la Tanda 1 sin ninguna estrategia que llevar al
  radar.
- **Bajar las 300 operaciones**: no recomendado. Es mover la vara después de ver que nadie la salta; con 93
  operaciones un profit factor bueno puede ser suerte, y el t-stat de E2 (1,29) ya dice que la muestra no distingue.

## Lo que este ADR no propone

- **No propone tocar ninguna regla de entrada.** Son producto.
- **No propone bajar `operaciones_min`.** Si una estrategia no llega al umbral, se cambia la estrategia, no el
  umbral.

Refs: RN-24 · RN-26 · RF-10 · [ADR-006](ADR-006-muestra-insuficiente-no-es-rechazo.md) · [ADR-008](ADR-008-la-revision-no-tiene-salida.md)
