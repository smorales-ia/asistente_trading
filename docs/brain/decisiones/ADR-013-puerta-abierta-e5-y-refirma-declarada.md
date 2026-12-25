# ADR-013 · Puerta abierta de E5 al fuera de muestra y re-firma declarada del pre-registro

- **Estado:** aceptada — decisión de producto de Sergio, 24-dic-2026 («Anda con E5 al fuera de muestra, con la regla escrita antes»)
- **Contexto:** [ADR-012](ADR-012-e5-nuevo-maximo-de-52-semanas.md) · corridas 51492563345 y 51500572155 · RN-25 · RN-29 ·
  RN-30 · RN-44 (Spec v1.2.12)

## Contexto

La corrida 51500572155 (24-dic-2026, 01:12 de Concepción) juzgó a E5 en el diseño con datos reales 2005–2018 y los cinco
activos agrupados: **descartada**, pero la más cercana que ha tenido el proyecto.

| Criterio RN-28 | E5 | Umbral | |
|---|---|---|---|
| Profit factor | 1,260 | ≥ 1,30 | no, falta 3 % |
| Expectativa neta por operación | +0,1755R | ≥ 0,20R | no, falta 14 % |
| PF en el P5 del Monte Carlo | 1,037 | ≥ 1,10 | no |
| Operaciones · t-stat · DD P95 · peor año | pasan | ≥ 300 · ≥ 2 · ≤ 25 % · ≥ −8 % | sí |

Es la única de las cinco cuya ventaja se distingue del azar (E2, la siguiente, quedó en PF 1,17 y +0,09R). Su ventaja
bruta, antes del costo de 0,05R, ronda 0,23R: real pero delgada. Con las cinco descartadas, el proyecto estaba en el
resultado base que la Spec §1.4 escribió desde el principio («0 o 1 estrategias aprueban»), y el ADR-012 había dejado
escrito que sin E5 aprobada no habría un tercer intento sin revisar antes los criterios.

Sergio preguntó si convenía probar E5 con los datos que nunca vio (2019–2026) y decidir después. La respuesta del equipo:
**depende del orden**. Mirar y después decidir convierte el fuera de muestra en parte del diseño y lo gasta sin valor.
Decidir primero, por escrito, y después mirar, es una prueba legítima.

Además, la corrida mostró un candado que nadie había tocado: **la firma del pre-registro era única e irreversible**
(0003, RN-25). El pre-registro firmado en la base seguía siendo el de la Tanda 1 (`c063dcc7…`), y el bloque prueba se
niega a correr si el hash de los archivos no es el firmado. Desde E4 en adelante, **ninguna estrategia nueva podía llegar
jamás al fuera de muestra**, aprobara o no el diseño. Un defecto del mecanismo, no de la regla.

## Decisión

1. **Puerta abierta pre-registrada (RN-44).** `criteria.yaml` declara en `excepciones.puerta_abierta` la estrategia que
   sigue a robustez, no vistos, portafolio y prueba aunque el diseño la haya descartado. Hoy: **E5, tal cual está**, sin
   cambiar un número. La puerta no aprueba el diseño ni cambia su clasificación (que queda a la vista en el log y en la
   base); la combinación es `activa` solo si pasa robustez (RN-31), no vistos y RN-29, y se opera donde PF ≥ 1,0 con la
   Puerta 1 de RN-30, como cualquier estrategia. El único juez del fuera de muestra es RN-29, con la expectativa del
   diseño de cada combinación tomada de su corrida `diseno` (así lo calcula la base desde 0004; la agrupada fue
   +0,1755R). **Si no pasa, E5 queda descartada, su fuera de muestra gastado, y no hay ajuste ni tercer intento** sin
   revisar antes los criterios.
2. **Re-firma declarada del pre-registro (RN-25 v1.2.6).** `criteria.yaml` declara en `excepciones.refirma` el hash
   firmado que se reemplaza y el motivo. Al llegar el merge a `dev`, `pnpm backtest corrida firmar` ve el vigente firmado,
   comprueba que su hash es exactamente el declarado y que los archivos ya tienen otro, y llama la RPC
   `refirmar_preregistro()` (migración 0010): la fila nueva nace firmada por quien mergeó, vigente, con `reemplaza_a` y
   `motivo_refirma`; la anterior queda en la tabla, no vigente; si los criterios cambiaron, se registra la versión
   siguiente. Deja `ya_firmado=0`, así la corrida completa vuelve a correr sola, una vez. **Nunca** si el fuera de
   muestra ya corrió con el vigente (`oos_corrido`), y un segundo merge no la repite: la declaración ya no calza.

## Por qué así y no de otra forma

- **La regla antes que el dato.** Con las ~150 operaciones que E5 juntaría en siete años, dos intentos nuevos sin
  ventaja real pasarían RN-29 por azar un 5,6 % de las veces (simulación de ADR-012, estructura real de RN-29/RN-30).
  Es un riesgo aceptable **si la regla está escrita antes**; si se mira primero, el número deja de existir.
- **Declarada en el pre-registro, no en el código.** La puerta y la re-firma viven en `criteria.yaml`, que forma parte del
  hash firmado: no se pueden agregar ni quitar sin una firma nueva, y la firma nueva exige nombrar la anterior. El
  código solo las lee (`excepciones.ts`), en los tres lugares que decidían sin ellas: `vivasTrasDiseno` (qué sigue
  tras el diseño), `decidirCombinaciones` (R3, el diseño agrupado) y `firmar`.
- **Una puerta, no una lista.** `puerta_abierta.estrategia` es un solo valor. Abrirle la puerta a varias a la vez es
  volver a la lotería de intentos que el ADR-012 cuantificó. *(Superado el 24-dic-2026 por decisión de Sergio: RN-44
  pasa a una lista declarada con el costo escrito, [ADR-015](ADR-015-puerta-abierta-e2-comparada-con-e5.md).)*
- **La re-firma conserva la historia.** El pre-registro original no se borra ni se edita; la fila nueva lo apunta. Y
  no hay re-firma posible después de gastar un fuera de muestra: eso cerraría la puerta a un segundo fuera de muestra
  «por la ventana».

## Lo que se cayó

- Probar E5 en 2019–2026 «para ver cómo va» y decidir después: gasta la única prueba honesta que queda.
- Ajustar la ventana o el objetivo de E5 para ganar el 3 %: RN-31 lo prohíbe, y sería ajuste a la muestra.
- Bajar los umbrales del diseño para que E5 apruebe: un criterio cambiado después de ver el resultado no es un criterio.
- Firmar a mano en el panel de Supabase: las escrituras van por migración y RPC, nunca por el panel (CLAUDE.md).

## Consecuencias

- La próxima corrida parte de cero (la huella del código y del pre-registro cambian, RO-01): datos, 8 bloques, y por
  primera vez robustez, no vistos, portafolio y prueba con una estrategia viva. Si E5 pasa RN-29 en ≥ 3 activos, se abre
  el issue «Puerta 1» con `activa` y empieza la Tanda 2; si no, el informe lo dice y se evalúa el cierre.
- La robustez de E5 corre con las seis variantes declaradas (`stop.atr_mult`, `stop.atr_periodo`, `objetivo.r`,
  `e3.sin_tendencia_atr`): cinco la afectan y una (la de E3) le es indiferente. Se anota; no se cambia la lista, porque
  está firmada.
- `preregistroVigente` devuelve ahora también `canonical_hash` y `oos_corrido`; `aplicar.ts` y el dashboard no cambian.
- La migración 0010 y la re-firma llegan en el mismo merge: `supabase-deploy.yml` y `backtest-corrida.yml` corren en
  paralelo, así que `firmar` espera a que exista la columna `reemplaza_a` (hasta 10 min, como `esperarEsquema`) antes
  de llamar la RPC.
- Decisiones que siguen abiertas y que este cambio no toma: cerrar E1, E3 y E4 por mérito propio; subir
  `prueba.operaciones_min` de 50 a 250; medir el costo real del bróker (0,05R hoy es un supuesto, y es la distancia
  exacta entre E5 y el umbral).
