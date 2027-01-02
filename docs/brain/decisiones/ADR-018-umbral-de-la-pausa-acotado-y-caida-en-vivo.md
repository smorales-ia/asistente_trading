# ADR-018 · El umbral de la pausa de RN-46 se acota al rango 3 %–8 % y la caída en vivo se mide como en el diseño

- **Estado:** aceptada — decisión de producto de Sergio del 29-dic-2026, antes de construir el bloque 4 de la Tanda 3,
  con la respuesta de tres revisiones independientes (coherencia de la Spec, estadística y datos) sobre RF-28
- **Contexto:** RN-46 · RF-28 · RN-02 · §5.7 · §4.6 bloque 5 · §4.7 · §16.4 (Spec v1.2.15; la letra entró en la v1.2.14) ·
  [ADR-017](ADR-017-respuestas-de-la-tanda-2-despues-de-partir.md) · llave de tanda `radar-tanda3-20261229`

## Contexto

RN-46 propone pausar una combinación por dos ramas: PF del mes < 1,0 con ≥ 8 operaciones, o caída acumulada desde el
máximo de capital de esa combinación por encima de 1,5 × la caída máxima de su corrida de diseño. Con las cuatro
respuestas de RF-28 ya fijadas en §4.6, las tres revisiones encontraron que la regla, tal como quedaba escrita, podía
**no proponer pausa nunca**:

- La rama del PF mensual es inalcanzable con este ritmo: 6,4 operaciones al año entre las tres combinaciones de E5, así
  que juntar 8 en un mes en una sola combinación tiene una probabilidad de 9 en 100 millones.
- Sin cota superior, un umbral por encima de ~8 % del capital llega después de que la escalera de RN-02 ya frenó la
  cuenta (6 % sin entradas, 10 % revisión): la pausa avisaría de algo que el sistema ya se detuvo solo.
- Sin cota inferior, un umbral por debajo de 3 % lo dispara el ruido de dos o tres pérdidas seguidas.
- La Spec tampoco decía **desde cuándo ni con qué función** se acumula la caída en vivo, ni qué informar cuando todavía
  no hay operaciones cerradas: el bloque 4 de la Tanda 3 no tenía con qué construirla sin inventar.

## Decisión

Este ADR **solo deja constancia**; la letra de la regla vive en la Spec §5.7 (RN-46) y el marco en §4.6.

1. **El umbral de la pausa se acota al rango 3 %–8 % del capital** (RN-46, v1.2.14). El «1,5 × la caída máxima de
   la corrida de diseño» sigue siendo el cálculo; el rango lo recorta por abajo y por arriba.
2. **Cómo se mide la caída en vivo:** con la misma función y el mismo capital base que la corrida de diseño, acumulada
   desde la primera operación cerrada de esa combinación en el radar, y **no se reinicia** con cada versión mensual de
   parámetros — solo cuando Sergio acepta una pausa y la combinación vuelve con otra regla.
3. **Estados en vez de una cifra falsa:** con 0 operaciones cerradas, `sin_datos`; con 1–4, `insuficiente`; nunca
   «0,0 %». En esos dos estados, y cuando falta la fila de diseño de referencia, no hay propuesta y el informe lo dice.
4. **Marco que el informe deja claro** (§4.6): en v1 la pausa es en los hechos solo una regla de caída, RN-46 es un
   **piso de seguridad y no un monitor**, una cifra mensual mala no es un veredicto, las dos cifras contrafactuales son
   cotas inferiores («al menos N») y las velas que traen señal quedan fuera de ese cálculo. La vara de diseño es la
   variante `sin_be` con veto macro, que no es necesariamente la gestión con la que la combinación opera en vivo.

## Lo que no se hace

- No se toca `packages/backtest/config/**`: no hay re-firma ni corrida por este cambio.
- No cambia la rama del PF (≥ 8 operaciones) ni el factor 1,5 ×, ni la propuesta deja de ser solo informativa: no frena
  a `detectar`; la aplica Sergio como versión nueva de parámetros.
- **Queda pendiente, decisión de producto:** si la vara se escala por `√(operaciones en vivo ÷ operaciones de diseño)`,
  con tope en el 1,5 × original y piso de 5 operaciones cerradas. Nadie la decide por Sergio.

## Consecuencias

- El bloque 4 de la Tanda 3 construye RF-28 con esta letra; el rango y los estados son criterios que sus tests prueban.
- Mientras el escalado por raíz siga pendiente, queda asumido por escrito que la regla es poco sensible los primeros
  años, que EUR/USD 1d difícilmente la alcance y que en BTC 4h la rama de la caída es inerte (1 operación en siete años).
- Con ~6,4 operaciones al año harían falta ≈ 51 operaciones (≈ 8 años) para detectar que la ventaja se dio vuelta: la
  pausa no reemplaza a la Puerta 2.
- Lección: una regla de corte se contrasta contra el ritmo real de operaciones **antes** de darla por escrita; si no
  puede dispararse nunca, no es una regla.
