# Plan de tanda · Tanda 3 del Radar: ajustes tras las respuestas de la fase specs (IF-02), con llave

- **Fecha:** 29-dic-2026 · **Para:** Sergio y la fábrica · **Estado:** preparado en una sesión del PC a pedido de
  Sergio («Prepáralo», 29-dic-2026). **Lo aprueba su merge:** mientras este PR no entre a `dev` no hay llave y la
  fábrica no toma la tanda.
- **Llave:** `.fabrica/llave.json`, id `radar-tanda3-20261229`. Permisos:
  - `arranque-sin-etiqueta`: el issue lo crea `fabrica-issues.yml` y parte solo;
  - `sin-pausa-specs`: no se detiene después de las specs si ninguna queda BLOQUEADA —esta tanda ya trae sus
    respuestas en la Spec §4.6, así que no debería quedar ninguna;
  - `pr-listo`: el PR se abre al final, ya listo.
- **Lo que la llave no abre:** las rutas de la fábrica (`rutas-fabrica`, `pruebas-fabrica`) ni el auto-merge
  (`auto-merge-si-verde`), igual que en la Tanda 1. **El merge de la tanda es de Sergio.**
- **Vence:** 29-ene-2027. Es la única tanda de la llave: su PR la borra (skill `fabrica` §Con llave, «Última tanda»).
- **Norma:** la Spec, §4.6 (las respuestas) y §4.7 (alcance, reglas y bloques de esta tanda). Este documento solo trae
  el texto del issue y las respuestas por adelantado; si algo choca, manda la Spec.

## Alcance (el normativo está en la Spec §4.7)

- **RF-28 completa**: vista `metricas_mensuales`, propuesta de pausa por combinación (RN-46), bucket `informes`,
  `RD-informe` y el informe sin narrativa si Claude falla.
- **De las demás RF, solo la diferencia** entre el código que ya está en `dev` y lo que dicen §4.6 y las secciones
  corregidas en la v1.2.12. Lo que ya cumple no se toca ni se reescribe, y sus pruebas siguen pasando.
- **Fuera:** RF-22, RF-25, RF-35, RF-38 y RF-39. Si al escribir una spec aparece una diferencia con §4.6 en una de
  ellas, se anota en los pendientes del PR y no se construye.

## Requisitos de la tanda (índice; el texto normativo está en la Spec §4.3 y la guía de cambios en §4.7)

| ID | Qué revisar contra §4.6 | Bloque (Spec §4.7) |
|---|---|---|
| **RF-20** | `check` de `notas_journal`; `clase`, `stop_tope_pct`, `paso_unidad` y la unidad del costo en `activos`; `instrumento_vivo` y `broker`; versión 1 de `parametros` por migración; `emergencia` | 1 · esquema y RPC |
| **RF-26** | `mover_stop()` solo a favor con marca de desviación; motivo de cierre `no_llenada`; sexto dato de `cerrar_posicion`; signo del swap | 1 · esquema y RPC |
| **RF-21** | contrato del aviso (`t` en milisegundos UTC, `sym` sin prefijo); latido con todo aviso | 2 · ingesta y detección |
| **RF-23** | el nombre de la alerta no viaja y lo arma `detectar`; vigencia de la señal de BTC 4h; la rechazada no avisa; veto macro de RN-34 | 2 · ingesta y detección |
| **RF-24** | precio exacto de BE y financiación estimada guardada; aviso según la variante de gestión aprobada; EMA50 en BTC 4h | 3 · guardián y avisos |
| **RF-29** | paso a `notificada` dentro de `marcar_notificacion`; textos de RF-29 P1; financiación «estimada» en el 🟠; unidad del paso en el 🟢 | 3 · guardián y avisos |
| **RF-31** | horario del watchdog (§9.2) y un problema una sola vez al día | 3 · guardián y avisos |
| **RF-37** | pruebas de `scripts/n8n` en el gate; gracias de healthchecks de RF-37 P5; cron `refrescar_metricas` | 3 · guardián y avisos |
| **RF-28** | toda la RF: vista `metricas_mensuales`, propuesta de pausa por combinación (RN-46), bucket `informes`, `RD-informe`, informe sin narrativa si Claude falla | 4 · informe y pausa |
| **RF-30** | paridad en dos partes: indicadores a 1e-6 sobre las velas de TradingView, y señal contra los fixtures | 5 · Pine y paridad |
| **RF-27** | incoherencias del redactor en ámbar bajo la explicación | 6 · redactor y pantallas |
| **RF-32** | gráfico según `activos.broker`; un solo formato de precios | 6 · redactor y pantallas |
| **RF-33** | botón «Mover stop»; «Cerré» con «No se llenó»; textos de RF-33 P4; financiación estimada | 6 · redactor y pantallas |
| **RF-34** | una fila por combinación y mes con su propuesta de pausa; columnas del CSV | 6 · redactor y pantallas |
| **RF-36** | «el mismo mes» en hora de Chile; versión de emergencia con su motivo; textos de RF-36 P3; motivo obligatorio | 6 · redactor y pantallas |
| **INT-1** | repite la punta a punta de la Tanda 2 con los ajustes dentro y arregla los choques de INT-1 P6 que sigan vivos | 7 · integración |

## Reglas de esta tanda

- Las migraciones 0001 a 0022 están aplicadas en `iapro-dev` y **no se editan**: todo cambio de esquema va en una
  migración nueva, desde la **0023**, con su pgTAP.
- No cambia ninguna regla de trading, parámetro pre-registrado ni criterio de aprobación. `pine/e5_radar.pine` solo se
  toca si una respuesta de §4.6 lo pide para esa RF.
- Las preguntas ya están respondidas en §4.6. Una spec solo abre una pregunta nueva si §4.6 no la cubre.

## El issue (lo crea Actions solo; aquí está el texto exacto)

```
Tanda: C · Ajustes del Radar tras las respuestas de la fase specs (IF-02)

Requisitos: RF-20, RF-21, RF-23, RF-24, RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-36, RF-37
Orden sugerido: la tabla de bloques de la Spec §4.7.
Notas: la Tanda 2 ya está en dev. RF-28 se construye completa (RN-46 y Spec §4.6, bloque 5). De las demás RF se construye solo la
diferencia entre el código de dev y lo que dicen la Spec §4.6 y las secciones corregidas en la v1.2.12: la spec de cada RF compara
primero el código con esas respuestas y lo que ya cumple no se toca. Las preguntas ya están respondidas en §4.6. Las migraciones
0001 a 0022 no se editan: los cambios de esquema van desde la 0023. No cambia reglas de trading, parámetros ni criterios.

## Respuestas
Las de la Spec §4.6, una por una: no las vuelvas a preguntar. Para el bloque 4 (RF-28) valen además las decisiones del
29-dic-2026 que ya están en RN-46 y en §4.6: umbral de la pausa acotado al rango 3 %–8 % del capital; la caída en vivo
se mide con la misma función y el mismo capital base que la corrida de diseño, acumulada desde la primera operación
cerrada de la combinación, y no se reinicia con cada versión mensual de parámetros; con 0 operaciones cerradas el
estado es sin_datos y con 1-4, insuficiente (nunca «0,0 %»), y en esos estados no hay propuesta; la rama del PF
mensual es inalcanzable con el ritmo de E5, así que el bloque no puede darla por probada con datos reales; las dos
cifras contrafactuales son cotas inferiores y las velas con señal quedan fuera de su cálculo, porque el Pine manda en
ellas el nivel roto y no el máximo y el mínimo de la vela.
Queda pendiente, y no se construye: escalar la vara por la raíz de las operaciones. Si una spec lo necesita, se anota
como pendiente del PR.
```

## Qué pasa después del merge (sin Sergio)

1. `fabrica-issues.yml` ve la llave vigente en `dev`, crea el issue de la tanda C con la huella de la llave y —única
   excepción— con la etiqueta de disparo. Como lo crea el token del workflow, no dispara la rutina.
2. El Reanudador lo toma en su próxima vuelta y la fábrica construye los 7 bloques, sin pausa después de las specs.
3. El PR de la tanda se abre al final, ya listo, y **borra la llave** (es la única tanda).
4. El merge de ese PR es de Sergio.
