# ADR-006 · Una muestra insuficiente no es un rechazo

- **Estado:** aceptada
- **Fecha:** 2026-12-22
- **Contexto:** corrida `50960988242` (22-dic-2026), la primera que atravesó la matriz completa con datos reales

## El problema

La corrida dejó a las tres estrategias en `descartada`. Revisando los números resultó que ese rótulo solo era
correcto en una de ellas:

| Estrategia | Operaciones | Mínimo del diseño | Qué significa el rechazo |
|---|---|---|---|
| E1 | más de 300 | 300 | **Rechazo real.** PF 0,93 con muestra suficiente: pierde plata. |
| E2 | 93 | 300 | No hay con qué juzgarla. |
| E3 | 35 | 300 | No hay con qué juzgarla. |

Con 35 operaciones en dieciséis años, afirmar que una estrategia no funciona es como afirmar que una moneda está
cargada después de tirarla tres veces. El dato no alcanza para sostener ninguna de las dos conclusiones.

El sistema, sin embargo, no tenía cómo decirlo: RN-30 define dos estados (`activa`, `descartada`) y el informe
elegía el segundo para todo lo que no aprobaba. Un pre-registro honesto puede terminar en «ninguna aprueba»; lo que
no puede es confundir «la probé y falló» con «no llegué a probarla».

## Decisión

El diagnóstico del diseño distingue los dos casos en el log de la corrida. Cuando una estrategia no aprueba y
además quedó bajo `diseno.operaciones_min`, la línea dice **NO COMPROBABLE**, con cuántas operaciones hizo y
cuántas se pedían, en vez de repetir el motivo como si fuera un veredicto.

**Esto no crea un estado nuevo.** RN-30 sigue con sus dos estados y `criteria.yaml` no se toca: el cambio es cómo se
lee el rechazo, no cómo se clasifica. Un estado formal en la base sería una decisión de producto aparte, y hoy no
hace falta para evitar el error.

## Por qué así y no de otra manera

- **No se tocó el pre-registro.** Cambiar `criteria.yaml` invalida su `canonical_hash` y obliga a rehacer la
  corrida; distinguir un rechazo de una falta de muestra no justifica ese costo.
- **No se bajó `operaciones_min`.** Ese umbral existe para que un resultado signifique algo. Bajarlo para que E2 y
  E3 «aprueben» sería exactamente lo que el pre-registro congelado impide.
- **Va en el log, no solo en el informe.** El informe vive en el almacén, al que una sesión de diagnóstico no llega;
  el log sí se lee. Es la misma razón del diagnóstico del diseño (PR 102).

## Consecuencia

E1 queda descartada en firme: fue probada con muestra suficiente y el veredicto se sostiene. E2 y E3 no quedan
descartadas ni aprobadas: quedan **sin probar**, y lo que corresponde es revisar sus reglas, no su resultado.

Las correcciones de esas reglas son decisiones de producto de Sergio (Spec §16.6) y no entran en este ADR.

## Lo que este ADR deja anotado y no resuelve

Midiendo los embudos de entrada aparecieron dos cosas que exceden a E2 y E3, y que necesitan decisión:

1. **El tope de stop de RN-07 choca con el stop de 1,5 ATR en los activos más volátiles.** No es un problema de una
   estrategia: afecta a las tres por igual. Midiendo el código real sobre series calibradas por volatilidad, en
   Nasdaq pasa alrededor del 4 % de las señales y en Bitcoin cerca del 9 %. Puede ser el tope haciendo su trabajo
   —descartar operaciones cuyo riesgo no cabe— o un par de reglas mal calibradas entre sí que está vaciando el
   sistema sin que nadie lo notara. Cuál de las dos es, lo decide Sergio.
2. **El filtro «sin pendiente» de E3** (`pendiente_ema50_atr: 0.5` sobre 10 velas) deja pasar alrededor del 4 % de
   las señales que llegan a él, y es el filtro más restrictivo de todo el sistema.

Los dos quedan como preguntas abiertas en el informe de la corrida, sin tocar ningún parámetro.

Refs: RF-10 · RF-11 · RN-07 · RN-28 · RN-30 · [ADR-005](ADR-005-corrida-reanudable.md)
