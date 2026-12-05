BLOQUEADO: parámetro pre-registrado — el pedido toca `packages/backtest/config/prereg.md` (línea «Fin de semana (RN-12)» y su `canonical_hash`, riesgo alto); la skill `reglas-proyecto` §Qué mira cada agente lo frena con causa. Hay OK escrito de Sergio en el issue (5-dic-2026) y la decisión de producto ya está tomada (pregunta 1 = A en `docs/_planes/RESPUESTAS_TANDA1-20261128.md`; RF-07 y RN-37 de la Spec v1.2.0). Falta que `<responsable>` confirme que ese OK basta para liberar el cambio de pre-registro: CLAUDE.md lo permite con tarea y OK de Sergio, la skill no tiene esa excepción y, según la regla de la fábrica, gana la skill.

# Recepción · tarea 31 (issue #31)

## Interfaz y tipo
- **Interfaz:** IF-01 Consola de Backtest (RF-07 está en la Spec §3.3).
- **Tipo:** `fix` (la regla del backtest pasa a ser la de la Spec; cambia resultados).
- **Scope:** `backtest` (`interfaces[].scope` de IF-01). El núcleo `packages/radar-core` es transversal; el commit lo toca igual, pero el scope sale de la interfaz.

## Requisitos
| Requisito | Dónde (Spec v1.2.0) | Mapa (línea · nº de líneas / §) |
|---|---|---|
| RF-07 · veto del viernes en índices, oro y plata; señal del jueves no se coloca; la del viernes se coloca para el lunes | §3.3 | `270 (§3.3)` |
| RF-02 · `canonical_hash` del pre-registro (`pnpm backtest prereg`) | §3.3 | `265 (§3.3)` |
| RN-12 · fin de semana: sin llenados viernes en índices, oro y plata | §5.1 | `398 (§5.1)` |
| RN-37 · validación del fin de semana: la del viernes vale hasta el cierre del lunes (domingo 20:00–21:00) | §5.7 | `530 (§5.7)` |

Sin ⚠ en estas filas del mapa. Clase `plata` ya existe en `Clase` (`tipos.ts:9`); lo que falta es que el freno la incluya (RF-07 · P4 de la tabla de decisiones de la Tanda 1, SC-16).

## Archivos probables
| Ruta | Estado | Por qué |
|---|---|---|
| `packages/radar-core/src/motor/vetos.ts` | existe | `bloqueaViernes` (l. 23-24) solo mira `indice` y `oro`; añadir `plata` (SC-16). Comentario de l. 22 también. |
| `packages/radar-core/src/motor/vetos.test.ts` | existe | l. 37 espera `plata` → `false` en viernes: pasa a `true`; l. 50-53 cubren `plata` en CFD. |
| `packages/radar-core/src/motor/simular.ts` | existe | l. 284 veta la **señal** del viernes (`decidir`): quitar ese veto (SC-15). l. 242 ya rechaza el **llenado** del viernes (`llenar`, vela de llenado): se queda. |
| `packages/radar-core/src/motor/simular.test.ts`, `casos.test.ts`, `fixtures/casos/e1.json`…`e3.json` | existen | casos con viernes: revisar y ajustar a «la del viernes se coloca y se llena el lunes». Fixtures congelados, sin red. |
| `packages/backtest/config/prereg.md` | existe | l. 30 «Fin de semana (RN-12)» se alinea con RN-12 (incluye plata); l. 9 `canonical_hash` se recalcula. Riesgo alto. |
| `packages/backtest/src/prereg.ts` y `prereg.test.ts` | existen | generan/verifican el hash (RF-02). Solo si hace falta cambiar el cálculo; el pedido no lo pide. |

No hay archivos nuevos. Ningún `*.check.mjs`, `.claude/**` ni `.github/**` entra en el alcance: no hay bloqueo de candado.

## Riesgo previsible
- **Alto:** `packages/backtest/config/**` (pre-registro, INDICE y skill `stack-app`). La tarea queda en revisión humana por esto.
- **Medio:** `packages/radar-core/src/motor/simular.ts` cambia una regla de la señal (sin contrato de riesgo propio, pero toca el motor que se opera; revisor-codigo atento a la vela de llenado).
- Ninguna ruta de la factory ni llave de tanda en el issue (cabecera sin «Llave de tanda»).

## Pedidos hermanos
Ninguno. El issue menciona «se firma al entrar el PR #20» (firma del pre-registro, dato del issue, no un pedido) y la Spec v1.2.0 ya trae RF-07/RN-37 (no hace falta el PR #34 para leerlas). No hay alcance dejado a otro pedido.

## Dudas (para el redactor, no bloquean la recepción salvo la de arriba)
1. **«La señal del jueves no se coloca» (RF-07, RN-37):** `decidir` (simular.ts) no conoce aún la vela de llenado; la orden del jueves se colocaría y el llenado del viernes se rechazaría en `llenar`. ¿Cómo se traduce «no se coloca» sin cambiar la vela de llenado? Lo decide la spec.
2. **Validez «hasta el cierre del lunes» (RN-37):** la Spec no dice si el cierre es el de la vela diaria o el de la sesión de NY. Lo fija la spec, con la hora de Chile y UTC que pide RNF-07 si aplica.
3. **Pregunta 1 de `RESPUESTAS_TANDA1-20261128.md`:** el issue dice «pregunta 1 = A» y el archivo lo deja en A si no hay respuesta (líneas 278-282). Es la misma decisión que el bloqueo de arriba: solo confirmar.

## Adjuntos
No hay `<T>/adjuntos/`. No aplica.
