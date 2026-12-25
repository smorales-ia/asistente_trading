# ADR-014 · El fuera de muestra se juzga agrupado por estrategia, y re-juicio único de E5

- **Estado:** aceptada — decisión de producto de Sergio, 24-dic-2026 («Corregir el juicio»)
- **Contexto:** [ADR-013](ADR-013-puerta-abierta-e5-y-refirma-declarada.md) · corrida 51614496930 · issue 122 · RN-29 ·
  RN-25 · RN-30 (Spec v1.2.10)

## Contexto

La corrida 51614496930 (24-dic-2026, 12:26 a 13:17 de Concepción) fue la primera en llegar al bloque prueba. E5 entró
por la puerta abierta de RN-44 con cuatro combinaciones vivas tras robustez (BTC 1d y 4h, EUR/USD 1d, oro 1d) y el
resultado fue «Puerta 1: no», con las cuatro combinaciones `descartada` por «fuera de muestra: descartada».

Al leer el log apareció la causa: el bloque prueba corría **una corrida por combinación** y la base juzgaba cada fila con
los criterios de RN-29, incluido `operaciones_min: 50`. Las cuatro corridas sumaron **50 operaciones en total** (272
señales, siete años): ninguna podía llegar a 50 sola, ganara o perdiera. El fuera de muestra no midió rentabilidad; midió
que una combinación sola, con 1 posición por clúster y 3 en total, no junta 50 operaciones. Eso ya se sabía del diseño
(262 operaciones en 14 años entre diez combinaciones).

La Spec decía otra cosa desde la v1.0: RN-29 exige «≥ 50 operaciones **agrupadas por estrategia**», y el diseño se juzga
precisamente sobre la corrida agrupada (`veto`). El informe por estrategia (`informe/criterios.ts`) ya calculaba «prueba
agrupado» sumando las corridas. El bloque prueba y `decidir` eran los únicos que no seguían la regla escrita: un defecto
de implementación, no una regla de trading.

## Decisión

1. **El bloque prueba corre, por estrategia, una corrida agrupada** con todas sus combinaciones vivas juntas (como
   `veto` y `portafolio`), además de las corridas por combinación. La fila `prueba` agrupada (`activo_id` null) es la
   única que RN-29 juzga; su expectativa del diseño es la de la corrida `veto` agrupada de la estrategia (migración 0011,
   `clasificar_backtest()`). Las filas por combinación se guardan e informan el PF por activo (RN-30), y siguen diciendo
   qué combinaciones se deciden, pero no se juzgan solas. `decidir` R6 pasa a leer la agrupada
   («fuera de muestra agrupado: descartada / sin corrida»).
2. **Re-juicio único de E5 sobre las mismas operaciones.** Mismos parámetros, mismos datos, mismo período 2019-01-01 a
   2026-11-01. Para poder correrlo, la re-firma declarada (ADR-013) admite reemplazar un pre-registro con el fuera de
   muestra ya corrido **solo** si los criterios firmados declaran `excepciones.refirma.rejuzga_fuera_de_muestra: true`;
   la RPC lo exige en el JSON firmado, no solo en el argumento, y lo anota en `preregistros.rejuzga_oos`. Es la única vez
   que se admite y queda escrita en `prereg.md`.

## Por qué así y no de otra forma

- **Es corregir el código para que haga lo que dice la regla, no cambiar la regla.** RN-29 no cambia de número ni de
  forma; la Spec solo precisa cómo se aplica. Lo que la base y `decidir` hacían contradecía el texto firmado.
- **Nadie vio los números antes de decidir.** El artefacto con las métricas por combinación no se pudo leer desde la
  nube (proxy), los informes están en Storage autenticado y la decisión de Sergio se tomó con el log, que solo trae el
  conteo de operaciones. El re-juicio no se eligió mirando si E5 ganaba.
- **Mismas operaciones, no una segunda muestra.** Con el hash de código nuevo la corrida rehace todo (RO-01), pero el
  motor es determinista y los datos están congelados al 2026-11-01: las operaciones por combinación son las mismas; la
  agrupada las simula juntas con el tope de 3 posiciones, igual que el diseño. Si una fuente revisara un dato histórico,
  el informe lo mostraría en los conteos.
- **La excepción queda estrecha.** `rejuzga_fuera_de_muestra` es un booleano en el pre-registro firmado, visible en la
  fila nueva (`rejuzga_oos`) y en la vieja (`oos_corrido = true`, no vigente). No es una llave para repetir fueras de
  muestra: cada uso exige una re-firma declarada con su motivo.
- **Las filas por combinación no se reclasifican con otra regla.** Siguen llevando la clasificación RN-29 informativa,
  igual que las filas `diseno` por combinación llevan la de RN-28 aunque `decidir` solo mire su PF. Cambiar eso tocaba el
  clasificador en TS y SQL, las 30 filas del fixture y el pgTAP de RF-11 sin beneficio.

## Lo que se cayó

- Dejar el veredicto como salió: respondía una pregunta que nadie hizo («¿tiene 50 operaciones cada combinación?»).
- Bajar `operaciones_min` a lo que una combinación sola pueda juntar: es ajustar el umbral al resultado (RN-31).
- Juzgar la suma de las corridas por combinación en vez de simular la agrupada: no respeta el tope de 3 posiciones ni la
  misma forma del diseño.

## Consecuencias

- El merge re-firma el pre-registro por tercera vez (hash `55f63939…`) y la corrida completa vuelve a correr sola.
  Esta vez el bloque prueba corre 5 corridas de E5: 4 por combinación y 1 agrupada. Si la agrupada aprueba RN-29, las
  combinaciones con diseño PF ≥ 1,0 quedan `activa` y se abre el issue «Puerta 1»; si no, E5 queda descartada y se evalúa
  el cierre (Spec §1.4).
- `decidir.test` C7 (fixture de 30 filas) pasa a «fuera de muestra agrupado: sin corrida», porque el fixture no trae fila
  agrupada de prueba.
- La re-firma quedó hecha el 24-dic-2026 a las 15:35 de Concepción (corrida 51644955897, hash `55f63939…`,
  `rejuzga_oos = true`), pero su fila guarda `tag_git = prereg-2026-12-24`, que en git apunta al merge del PR 121
  (la firma anterior, del mismo día): el push del tag chocó con el existente y la corrida completa no arrancó. Desde
  entonces una re-firma lleva el hash corto en el tag (`prereg-<fecha>-<hash8>`); el tag de esta re-firma se lee desde
  la columna `canonical_hash`, no desde `tag_git`. La corrida completa se relanzó con `workflow_dispatch` modo
  `automatica`, que no vuelve a firmar.
- Fricción para la fábrica: el artefacto `results` de Actions no se puede leer desde la nube; el issue «Puerta 1» debería
  traer las métricas de RN-29 de la agrupada, no solo la decisión. Queda anotado, no se hace en este cambio.
