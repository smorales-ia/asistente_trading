# Recepción · #31 · Viernes en índices, oro y plata (SC-15 y SC-16)

- **Interfaz:** IF-01 Consola de Backtest (el motor `packages/radar-core` lo usa el backtest; la regla es de IF-01 por §3.3).
- **Tipo:** fix · **Scope:** backtest
- **Spec:** `docs/_md/Radar_Especificacion_Proyecto_v1_2_0.md`, versión 1.2.0 (ya trae la regla; no hace falta esperar a otro PR).

## Requisitos

| Requisito | Sección | Mapa (línea · nº de líneas) |
|---|---|---|
| RF-07 · veto macro y fin de semana: en índices, oro y plata ningún llenado el viernes; la señal del jueves no se coloca; la del viernes se coloca para el lunes | §3.3 | 270 (§3.3, §3.3 mide 26 líneas desde 257) |
| RN-12 · fin de semana: sin llenados viernes en índices, oro y plata; riesgo abierto CFD ≤ 2 % | §5.1 | 398 (§5.1, 24 líneas desde 383) |
| RN-37 · validación del fin de semana: la del viernes se coloca domingo 20:00–21:00 y vale hasta el cierre del lunes | §5.7 | 530 (§5.7, 15 líneas desde 523) |
| RN-04 · posiciones y clústeres (contexto del riesgo abierto, no cambia) | §5.1 | 390 |

Sin ⚠ en el mapa para estas filas. Las RN-12 y RN-37 aparecen también en §13 (filas 962 y 987 del mapa).
Los IDs que el pedido nombra («SC-15», «SC-16») son del plan de respuestas, no de la Spec: la Spec los expresa como RF-07 y RN-37.

## Archivos probables

| Ruta | Estado | Por qué |
|---|---|---|
| `packages/radar-core/src/motor/vetos.ts` | existe | `bloqueaViernes` (l. 22-25) solo mira `indice` y `oro`; hay que incluir `plata` (SC-16). Hoy recibe la fecha de cierre de una vela; la regla nueva mira la vela de llenado (SC-15). |
| `packages/radar-core/src/motor/simular.ts` | existe | l. 284 (en `decidir`) veta la **señal** del viernes: se quita ese veto (SC-15). l. 242 (en `llenar`) ya rechaza el llenado del viernes: se queda y pasa a ser el freno real. La orden de la señal del viernes debe poder esperar al lunes (vence el cierre del lunes). |
| `packages/radar-core/src/motor/tipos.ts` | existe | la clase `plata` ya está en `Clase`; solo se verifica. |
| `packages/radar-core/src/motor/vetos.test.ts` | existe | prueba de `bloqueaViernes` con `plata` y de la nueva regla. |
| `packages/radar-core/src/motor/simular.test.ts` · `vetos-simular.test.ts` | existen | caso: señal del jueves no se coloca; señal del viernes se llena el lunes y no el viernes; plata igual que oro. |
| `packages/backtest/config/prereg.md` | existe, **fuera de alcance** | el pedido dice que no se toca: la línea «Fin de semana (RN-12)» y su `canonical_hash` los cambia PR #38, hecho a mano con el OK de Sergio del 5-dic-2026. No se escribe aquí. |

## Riesgo previsible

- Ruta de producto (`packages/radar-core/**`), no está en la lista de riesgo alto de `.claude/` ni de la fábrica. Cambia resultados del backtest (motor de simulación), así que el juicio de riesgo puede subirlo a medio.
- No toca ninguna ruta del candado (`.claude/`, `.github/`, `*.check.mjs`, `FIJAS`) ni `packages/backtest/config/**`.
- Tras el cambio y antes del PR #38, el texto del pre-registro dirá una cosa y el código otra: hay que dejarlo escrito en el PR.

## Pedidos hermanos (DF-063)

| # o «sin número» | qué se le deja | cita |
|---|---|---|
| #38 | la línea «Fin de semana (RN-12)» de `packages/backtest/config/prereg.md` y su `canonical_hash` | issue #31, «Límites» |
| #20 | la firma del pre-registro («se firma al entrar el PR #20»): dato del issue, no un pedido de esta tarea | issue #31, «Para qué» |
| #34 | la Spec v1.2.0 ya en `dev` (integró las decisiones del 5-dic-2026) | issue #31, «Qué se necesita» |

Ninguno de ellos deja alcance de esta tarea sin dueño: la parte del pre-registro tiene número (#38) y su OK.

## Dudas

1. **«La señal del jueves no se coloca» sin cambiar la vela de llenado (RF-07, RN-37):** `decidir` decide la señal sin saber la vela de llenado. Cómo se traduce al código (p. ej. decidir la señal del jueves como no colocable porque su llenado caería en viernes) lo decide el redactor con la Spec; no es una decisión de producto, la Spec ya la fija.
2. **«Hasta el cierre del lunes» (RN-37):** la Spec no dice si es el cierre de la vela diaria o el de la sesión de NY. El redactor fija el criterio y, si aplica, anota la hora de Chile y UTC (RNF-07).
3. **Efecto sobre el pre-registro:** hasta que llegue #38, la regla del código y la línea de `prereg.md` difieren. No bloquea esta tarea; se avisa para que `<responsable>` lo tenga presente antes de la primera corrida.

No hay decisión de producto abierta: la regla ya está en la Spec v1.2.0 (RF-07, RN-12, RN-37) y el pedido no pide cambiarla.
