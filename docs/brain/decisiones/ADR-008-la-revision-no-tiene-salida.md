# ADR-008 · La revisión por drawdown de 10 % no tiene salida, y eso decide el backtest

- **Estado:** aceptada **solo en el backtest**, con el criterio que dio Sergio el 22-dic-2026 («bajo riesgo,
  máxima rentabilidad y probabilidad de éxito más alta»); **en vivo no cambia nada** y la revisión sigue siendo suya
- **Fecha:** 2026-12-22
- **Contexto:** el embudo de la corrida `51137065996`, primera que contó dónde mueren las señales

## El hallazgo

RN-02 cierra la escalera de riesgo con «≥ 10 % → cero y revisión». No dice cómo se sale de esa revisión. El motor
la interpretó así, escrito en el encabezado de `packages/radar-core/src/motor/escalera.ts`:

> S8 (DD 8–10 % como la banda 6–8 %; **≥ 10 % → 0 hasta el final**)

y en el cuerpo:

```ts
if (escalon === ESCALONES_PCT.length - 1) {
  // revisión: no se sube nunca dentro de la serie (S8)
}
```

**No se puede salir, y no por capricho: por construcción.** RN-02 define subir de escalón como «el DD vuelve al
umbral anterior **y hay ≥ 5 operaciones cerradas en el escalón**». El último escalón da `0` de riesgo
(`ESCALONES_PCT = [1, 0.75, 0.5, 0]`), así que no hay entradas, sin entradas no hay cierres, y las cinco
operaciones no llegan nunca. S8 documentó una consecuencia inevitable, no una elección.

## Cuánto pesa

Del embudo del bloque base (24 corridas, 8.993 señales, 649 operaciones):

| Dónde murió la señal | Señales | % |
|---|---|---|
| **La escalera estaba en revisión (RN-02)** | **1.921** | **21,4 %** |
| La orden venció sin tocar el nivel (RN-06) | 1.784 | 19,8 % |
| Dentro de 24 h de un evento macro (RN-13) | 1.572 | 17,5 % |
| Ya había posición abierta en ese activo | 1.295 | 14,4 % |
| Era corto y el activo no lo permite (RN-14) | 643 | 7,2 % |
| Era viernes (RN-12) | 622 | 6,9 % |
| Tamaño fuera de 0,7–1,1 % (RN-03) | 202 | 2,2 % |
| Margen sobre 25 % del capital libre (RN-03) | 133 | 1,5 % |
| Pausa por 5 pérdidas seguidas (RN-02) | 112 | 1,2 % |
| Sin entradas el resto del mes (RN-02) | 59 | 0,7 % |
| Nocional sobre 3× el capital (RN-04) | 1 | 0,0 % |
| **Llegaron a operación** | **649** | **7,2 %** |

Es el filtro más grande del sistema. En el bloque del veto, el que decide si una estrategia pasa el diseño, sube al
**29,8 %**.

## Por qué cambia lo que el backtest significa

El día que una corrida toca −10 % se apaga y no se vuelve a encender. Si eso ocurre en el año 2 de 14, los otros
doce no se miden: la estrategia sigue generando señales que nadie toma, y las métricas se calculan sobre un período
en que no pasó nada.

**El backtest no responde «¿esta estrategia funciona?». Responde «¿esta estrategia llega al final sin caer nunca
10 %?».** Con `operaciones_min: 300`, una estrategia que cae temprano no puede juntar muestra aunque después se
recuperara: queda NO COMPROBABLE por construcción, no por mérito ([ADR-006](ADR-006-muestra-insuficiente-no-es-rechazo.md)).

Eso explica las 93 operaciones de E2 y las 35 de E3 mejor que cualquier otra cosa medida hasta ahora.

## Qué decide Sergio

La pregunta es una: **¿qué asume el backtest sobre una revisión que, en vivo, resuelve él?**

- **Que nunca concluye** (hoy): el backtest mide estrategias que nunca caen 10 %. Es un criterio durísimo y no está
  escrito en ninguna parte como decisión suya.
- **Que concluye en seguir**: el freno deja de existir en el backtest. Afloja de verdad.
- **Que concluye con una condición escrita**: la única salida que mantiene el freno y no mata la simulación.

Lo recomendado es la tercera, reanudando en el escalón más conservador que RN-02 ya tiene (0,5 % de riesgo) y
midiendo el drawdown desde el capital del momento. No inventa ningún número nuevo y conserva el castigo.

**Sergio contestó con el criterio, no con la opción: «bajo riesgo, máxima rentabilidad y probabilidad de éxito más
alta».** Con ese criterio la primera queda fuera —no da bajo riesgo, da desconocimiento: esconde lo que habría
pasado después del −10 %— y la segunda también, porque borra el freno. Se implementó la tercera.

## Cómo quedó implementado

`crearEscalera(capital, alRevisar)` con dos políticas:

- **`detener`** (por defecto, y lo que usa el radar en vivo): igual que siempre. El sistema se queda en revisión
  hasta que Sergio decida. **En vivo no cambia nada**, y hay un test que lo fija.
- **`reanudar`** (solo el backtest, por `ConfigSimulacion.alRevisar`): pasa el resto del mes calendario sin
  entradas —el mismo «resto del mes» que RN-02 ya aplica al escalón de 0,5 % (S7)— y vuelve al escalón de 0,5 %
  midiendo el drawdown desde el capital de ese momento.

Qué **no** afloja, cada punto con su test:

- El riesgo vuelve al mínimo de la escalera, no al 1 %: para recuperar el 1 % hacen falta las cinco operaciones
  cerradas por escalón que RN-02 exige, de a un escalón.
- El freno se puede volver a disparar: otro 10 % desde el capital de la reanudación frena de nuevo.
- No hay número nuevo: el 0,5 %, el «resto del mes» y las cinco cerradas ya estaban en RN-02.

**Esto cambiará los resultados del backtest y no se sabe hacia dónde.** Puede empeorarlos: una estrategia con
profit factor bajo que ahora opera más años probablemente termine peor. No está hecho para que alguien apruebe,
sino para que la medición responda la pregunta correcta. El pre-registro y sus umbrales no se tocaron.

## Lo que este ADR advierte sobre cómo implementarlo

**El cambio no puede ir en `escalera.ts` sin más.** Es el mismo código que operará en vivo (Spec §1.5: un solo
código para backtest y radar), y en vivo la revisión debe seguir deteniendo el sistema hasta que Sergio decida.
Reanudar solo le quitaría ese control sobre su propio dinero.

Tiene que entrar como una política que el backtest configura y el radar no: el motor recibe qué hacer al llegar a
revisión, el backtest le pasa «reanudar como se decida» y el radar en vivo mantiene «detenerse y avisar».

## Lo que este ADR no propone

- **No propone quitar el freno.** El riesgo cero con drawdown de 10 % es la regla y se mantiene.
- **No propone bajar `operaciones_min`.** Ajustar un umbral de aprobación después de ver que nadie lo alcanza es lo
  que el pre-registro congelado existe para frenar.

## Qué midió la corrida del arreglo (23-dic-2026)

La corrida `51176885406`, la primera con la política `reanudar`, confirmó el arreglo y **refutó lo que este ADR
suponía sobre E2 y E3**:

- La escalera en revisión **desapareció del embudo** (era el 29,8 % del bloque del veto) y las operaciones del
  bloque pasaron de 1.374 a **2.101 (+53 %)**.
- **E2 y E3 quedaron idénticas: 93 y 35 operaciones.** Ni una de diferencia. Nunca llegaban al −10 %: operan tan
  poco que no acumulan las pérdidas que gatillan la revisión. Su falta de muestra **no era por esto**.
- Las 727 operaciones nuevas fueron casi todas a E1, y **E1 empeoró**: profit factor de 0,93 a 0,90, t-stat de
  −0,65 a −1,17, drawdown p95 de 31,1 % a 41,8 %. Pierde más mientras más opera.

Para lo que sí sirvió: **cerrar E1 sin ambigüedad**. Ya no cabe la duda de si el freno la había cortado antes de
tiempo. No le faltaban datos; es consistentemente perdedora.

Lo que queda abierto, y que el embudo agregado no puede responder: **por qué E2 y E3 casi no generan señales.**
E1 produce unas veinte veces más. Para eso se agregó el embudo por estrategia (`diagnosticoPorEstrategia`), que
dice cuántas señales nace cada una antes de cualquier filtro: así se distingue una estrategia a la que le filtran
las señales de una que casi no las tiene.

Refs: RN-02 · RF-05 · S8 · [ADR-006](ADR-006-muestra-insuficiente-no-es-rechazo.md) · [ADR-007](ADR-007-el-tope-de-stop-duplica-a-rn-03.md)
