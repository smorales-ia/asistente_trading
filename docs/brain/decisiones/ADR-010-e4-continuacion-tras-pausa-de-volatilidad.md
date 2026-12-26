# ADR-010 · E4 · Continuación tras pausa de volatilidad

- **Estado:** aceptada — decisión de producto de Sergio, 23-dic-2026
- **Contexto:** [ADR-009](ADR-009-e2-y-e3-no-generan-senales-suficientes.md) (E2 y E3 sin muestra comprobable) ·
  [ADR-008](ADR-008-la-revision-no-tiene-salida.md) (la revisión por drawdown) · Spec §1.4 · RN-42 (Spec v1.2.13)

## Contexto

Las tres estrategias de la Tanda 1 quedaron sin aprobar el diseño: E1 descartada por perdedora (profit factor 0,9048
sobre ~1.845 operaciones, que es muestra de sobra), E2 y E3 **no comprobables** por falta de operaciones (93 y 35
contra las 300 que pide `criteria.yaml`). Sergio preguntó qué viene si se cierran las tres, y eligió **una estrategia
nueva** antes que abrir las entradas de E2/E3 o cerrar la Tanda 1.

Hay que decir primero lo que la Spec ya decía: **§1.4 «Resultado base del backtest: 0 o 1 estrategias aprueban»**. El
cero estaba previsto por escrito antes de la primera línea de código, y el éxito a seis meses está definido «por
proceso, no por P&L». Cerrar las tres no contradice la Spec: la confirma.

## Lo que decidió el diseño

Tres hechos medidos, no intuiciones:

1. **E1 no falló por frecuencia.** Sus ~7 operaciones al año por activo son justo lo que la Spec esperaba de RN-20
   («5–10 al año en diario»). Falló porque pierde plata. El pullback contra la tendencia, con esos parámetros y estos
   activos, no tiene ventaja.
2. **E2 y E3 fallaron por multiplicar condiciones.** E2 pide cinco y **dos se pelean entre sí**: si la vela se expande
   ≥ 1,2 ATR al romper el máximo de 20 días, el cierre se aleja de la EMA20 justamente por eso, y el filtro de
   extensión (≤ 2 ATR) la quiere cerca. E3 pide seis condiciones raras que se multiplican entre sí.
3. **Corrección de un error propio.** En el informe del 23-dic se dijo que E2 y E3 «aprovechan mejor lo que ven» por
   su tasa de paso (27,6 % y 34,3 % contra 9,0 % de E1). Es casi todo **artefacto de operar poco**: E1 pierde el
   23,6 % de sus señales porque ya tenía posición abierta en ese activo, y en E2/E3 ese motivo ni figura entre los
   tres primeros. Eso solo explica unos 16 de los 18,6 puntos de diferencia. El diseño de E4 **no** se apoyó en esa
   supuesta ventaja, que no existe.

## Decisión

**E4 · Continuación tras pausa de volatilidad** (RN-42, Spec v1.2.13). Tendencia establecida (la misma de E1, que sí
genera señales) + una pausa de 3 a 6 velas con rango menor al ATR(14) + entrada al romper el extremo de la pausa.
Tres condiciones. Sin RSI, sin Bollinger, sin filtro de extensión, sin filtro de sesión.

**La hipótesis, escrita antes de la primera corrida:** en una tendencia ya establecida, varias velas de rango estrecho
son una pausa y no un cambio, así que la salida de esa pausa suele continuar la tendencia.

Los parámetros (3–6 velas, 1,0 ATR, 0,1 ATR de gatillo) se tomaron de los que ya usan E1 y E3, **no** de probar cuál
daba mejor resultado. **No se reajustan según lo que dé la corrida.** Esa es la diferencia entre una prueba y una
búsqueda: con un umbral de t-stat ≥ 2 (p ≈ 0,05), una de cada veinte estrategias sin valor real pasa por azar, así
que probar hasta que algo funcione produce un ganador falso con la misma cara que uno verdadero.

## Lo que se cayó al implementarla

La propuesta original tenía un cuarto argumento: que la pausa, siendo estrecha, deja un **stop corto**, y que un stop
corto da más tamaño con el mismo 1 % de riesgo (RN-03). **Ese argumento no se sostiene bajo RN-07**, que manda el stop
«más amplio» entre el extremo del tramo y 1,5 × ATR, para todas las estrategias. Como la pausa es estrecha por
definición, en la práctica manda siempre el ATR, y el stop de E4 no es más corto que el de las demás.

Se resolvió **cumpliendo RN-07** en vez de pedirle una excepción: una regla universal del stop no se cambia para que
encaje una estrategia nueva. E4 queda sin esa ventaja y la hipótesis principal se sostiene igual. El cuarto argumento
se retiró; está escrito acá para que no vuelva a aparecer como si siguiera en pie.

## Consecuencias

- `packages/radar-core/src/estrategias/e4.ts` + `e4.test.ts` (9 casos); `Estrategia` suma `'E4'`; `ESTRATEGIAS` del
  plan corre ahora cuatro estrategias por bloque, así que **cada bloque crece un tercio en tiempo**.
- `packages/backtest/config/params.yaml` suma el bloque `e4`. **Eso invalida el pre-registro firmado**
  (`prereg-2026-12-05`): la corrida necesita firmar uno nuevo antes del bloque base (RN-25).
- Cambiar `radar-core/src/**` **invalida las huellas y rehace los 8 bloques** (RO-01). La próxima corrida parte de cero.
- **El fuera de muestra (2019-2026) sigue intacto y sin correr.** RN-25 lo deja correr una sola vez y el código se
  niega a repetirlo (`oos_corrido`). Nada de E4 lo toca hasta que algo apruebe el diseño.
- Un hallazgo que E4 no resuelve y vale para cualquier estrategia futura: **en las tres, el filtro número uno es que la
  orden no se llena** (30,9 % en E1, 28,5 % en E2, 34,3 % en E3). RN-06 deja la orden stop viva una sola vela. Un
  tercio de las oportunidades identificadas no se ejecuta por el mecanismo de entrada, no por la lógica de la señal.
  No se tocó: cambiar RN-06 afecta a las cuatro estrategias y es decisión de producto.

## Alternativas descartadas

- **Abrir la entrada de E2 o E3:** más barato, pero la condición que se abra se elegiría mirando resultados, que es
  justo lo que invalida la prueba. Sigue disponible si E4 falla.
- **Una tanda de varias estrategias nuevas:** es la trampa estadística de arriba. Un intento, no veinte.
- **Pedirle una excepción a RN-07** para que E4 tuviera stop corto: ver «Lo que se cayó al implementarla».
