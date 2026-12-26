# ADR-016 · Después de la Puerta 1: Tanda 2 con E5 y tres mejoras con su regla escrita antes de correr

- **Estado:** aceptada — decisiones de producto de Sergio del 24-dic-2026: «Todas» (las cuatro palancas) y, después,
  «Sí» a la respuesta del equipo sobre las preguntas pendientes (D-12 a D-16 resueltos, RN-47)
- **Contexto:** [ADR-012](ADR-012-e5-nuevo-maximo-de-52-semanas.md) · [ADR-015](ADR-015-puerta-abierta-e2-comparada-con-e5.md)
  · corrida 51674129243 · issue 130 · RN-05 · RN-24 · RN-28 a RN-31 · RT-11 · §1.5 · §3.6 · §15 (Spec v1.2.12)

## Contexto

La Puerta 1 quedó en sí con E5 (fuera de muestra agrupado: 50 operaciones, PF 1,59, +0,263R, caída máxima 4,5 %). A la
pregunta «cómo encontrar una mejor estrategia que E5» el equipo respondió con cuatro palancas, y Sergio las aprobó
todas. Al convertirlas en tareas aparecieron tres choques con reglas ya firmadas que la respuesta original no había
contrastado. Este registro deja cada decisión con su regla **antes** de correr nada, y lo que no se puede decidir sin
Sergio, como pendiente con propuesta.

## Decisión

1. **Tanda 2 con E5: va.** La Spec nombra a E5 en el issue de la tanda (§16.4) y en el cierre contra la EMA50 (RN-11,
   RN-32, Flujo D), que RN-43 y el motor ya aplicaban. Las tres combinaciones `activa` se construyen; dos tienen un
   pendiente que las condiciona en vivo (§3.6): EUR/USD por D-02 y BTC 4h por D-13 (RT-11 y RN-05, que el backtest no
   midió). IF-02 la construye la fábrica directo (D-12, supuesto: v0 exige a Sergio frente a una pantalla).
2. **Costo real (D-14).** Es una medición en la cuenta demo de Sergio, la misma que ya pedían D-02, D-03 y D-07; no
   hay código que escribir. Regla previa: un costo menor **no** vuelve a correr ni a juzgar el pasado (RN-31). El
   «instrumento sin financiación» solo es real para el oro sin apalancamiento (ETF o contado): un futuro lleva la tasa
   dentro del precio y ahorra el recargo del bróker, no la financiación; BTC ya es spot. Exige otro bróker: dinero y
   alcance (§1.2), decisión de Sergio.
3. **Universo ampliado (D-15).** Los cuatro activos no vistos ya gastaron todo su histórico en el bloque `no_vistos`
   (RN-24): no existe una prueba pendiente que correr, y escoger los que mejor salieron sería ajustar después de mirar.
   Lo único honesto que queda es hacia adelante: papel, los cuatro o ninguno, solo en diario. **El tope de 3 posiciones
   y 1 por clúster no se toca**: es la regla 5 de §1.5, «que ninguna tarea cambia», y subirlo sube la pérdida
   simultánea máxima justo cuando la muestra es chica.
4. **E6 (D-16).** «Cambio de mes en índices» (compras de fin de mes de fondos y sueldos; Lakonishok y Smidt, 1988;
   McConnell y Xu, 2008, ambos publicados antes del período de prueba) no cabe en los criterios firmados con el
   universo actual: dos índices en el diseño contra los ≥ 3 activos con PF ≥ 1 de RN-28 y RN-30, y 94 meses fuera de
   muestra por índice contra un mínimo de 250. Propuesta para poder correrla sin bajar ningún umbral: tres índices más
   solo para E6 (Dow Jones, Russell 2000, FTSE 100), DAX como no visto y `prueba.operaciones_min` de E6 en 250. Lo que
   no arregla agregar índices: se mueven casi juntos, así que 470 operaciones posibles son, en información, poco más
   que 94 meses; y en vivo el clúster deja una sola posición, unas 12 operaciones al año. Sería el tercer intento
   nuevo tras E4 y E5 (ADR-012): con 250 operaciones el riesgo de aprobar por azar es de un dígito bajo; con 50, no.

## Lo que no se hace

- No se toca `packages/backtest/config/**`: no hay re-firma ni corrida por este cambio.
- No se afina E5 (ventana, stop, objetivo), no se bajan umbrales, no se rescata E1 a E4 por activo.
- No se elige entre los activos no vistos por su resultado, ni se sube el tope de posiciones.
- No se escribe la regla de E6 en la Spec ni en `radar-core` hasta que Sergio responda D-16.

## Consecuencias

- La Tanda 2 la dispara Sergio creando su issue (una sesión en la nube no puede crear issues); el texto está en §16.4.
- Los fixtures de E5 (RF-14) aún no están en el repo: `pnpm backtest fixtures` necesita los resultados y las velas, que
  solo existen en Actions o en el PC. Va como tarea propia; los bloques 2 y 6 de la tanda los necesitan.
- Sigue pendiente, de [ADR-015](ADR-015-puerta-abierta-e2-comparada-con-e5.md): marcar `oos_corrido` al correr el
  bloque `prueba`.
- Lección para el equipo: una recomendación se contrasta contra los criterios firmados y §1.5 **antes** de ofrecerla,
  no al ejecutarla.

## Resolución (24-dic-2026, Spec v1.2.12)

Sergio pidió al equipo la respuesta a las preguntas pendientes y la aprobó entera. Queda en la Spec §15, §3.6 y RN-47:

- **D-12:** IF-02 la construye la fábrica directo. **D-13:** BTC 4h, solo en papel hasta definir exchange y medir RN-05.
- **D-14:** el costo se mide en demo; no se abre otro bróker (el ahorro posible en el oro es de unos 0,2R al año).
- **D-15:** los cuatro activos no vistos, solo en papel y solo en diario, todos o ninguno, como tarea posterior a la
  detección de la Tanda 2; el tope de posiciones no cambia.
- **D-16: E6 no se corre ahora.** El equipo corrigió su propia propuesta del punto 4: sumar índices resolvía el choque
  con RN-28 y RN-30, pero no el problema de fondo. Entre 2019 y 2026 los índices subieron, y una estrategia que solo
  compra aprueba RN-29 con la subida del mercado, tenga o no ventaja. Por eso **RN-47**: todo intento posterior a E5
  exige ≥ 250 operaciones y, si solo compra en activos que suben, ganarle a entrar en fechas al azar; ninguno antes de
  la Puerta 2.
- E1 a E4 quedan cerradas; el PF por activo que manda es el de la combinación sola (BTC 1d sigue descartada); el fuera
  de muestra por activo informa y no juzga (EUR/USD 1d sigue activa, última en pasar a capital).
- Issues 49 y 43: RF-18, RF-03 y §7.1 recogen SC-01, SC-02 y SC-24, ya construidos. Queda por hacer en código que el
  modo `automatica` no exija elegir un bloque (issue 49).
