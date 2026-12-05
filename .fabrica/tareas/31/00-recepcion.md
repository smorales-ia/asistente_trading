BLOQUEADO: decisión de producto — la regla del viernes (SC-15 y SC-16, decidida por Sergio el 5-dic-2026 como opción A) cambia RN-12 y el criterio de RF-07 de la Spec (§3.3 y §5.1: «sin entradas… el viernes en índices y oro», «una señal viernes en ^SPX no entra»), y la Spec no se ha bumpeado: ¿se integra primero la decisión en la Spec (sección, nueva versión, `pnpm spec:mapa`) y en `packages/backtest/config/prereg.md` (línea 30, RN-12, que el issue excluye como `config/**`), antes de construir?

# Recepción · tarea 31 · Viernes en índices, oro y plata: la señal del viernes se coloca para el lunes (SC-15 y SC-16)

- **Interfaz:** transversal (núcleo `packages/radar-core`, lo usan IF-01 e IF-02) · **Tipo:** feat · **Scope:** radar (skill `reglas-proyecto`: el núcleo lleva `radar`)

## Requisitos
| ID o § | Fila del mapa (línea inicial · nº de líneas) | Nota |
|---|---|---|
| RF-07 | 269 · 1 (§3.3) | Veto macro y fin de semana. Su criterio de aceptación («una señal viernes en ^SPX no entra») es lo que este pedido cambia |
| RN-12 | 397 · 1 (§5.1) | Fin de semana: sin entradas en índices y oro el viernes. Lo que cambia SC-15 y extiende SC-16 a plata |
| RN-37 | 529 · 1 (§5.7) | Fin de semana: «la señal del viernes se coloca el domingo 20:00–21:00», ya coherente con la opción A; «índices y oro no se abren el viernes» choca con colocar la señal del viernes |
| RN-04 | 389 · 1 (§5.1) | Citada por el issue (posiciones y clústeres; riesgo abierto de fin de semana ≤ 2 %) |

Fuente del pedido: `docs/_planes/RESPUESTAS_TANDA1-20261128.md` §3: fila «RF-07 · P1» (opción A, líneas 280-282), fila «RF-07 · P4» (plata, línea 110), SC-15 y SC-16 (líneas 226-228). Hoy, sin SC-15, la plan dice que el backtest corre con la opción B.

## Archivos probables
| Ruta | Existe / a crear | Por qué |
|---|---|---|
| `packages/radar-core/src/motor/vetos.ts` | existe | `bloqueaViernes(clase, tiempoCierreVelaUtc)` solo mira `indice` y `oro`; hay que agregar `plata` (SC-16) |
| `packages/radar-core/src/motor/simular.ts` | existe | líneas 241-242 (rechazo `viernes` sobre la vela de señal) y 283-284 (chequeo sobre la vela de llenado); el freno pasa a la vela de llenado y la señal del viernes se coloca para el lunes (SC-15) |
| `packages/radar-core/src/motor/tipos.ts` | existe | línea 93 (motivo `viernes`) y 133 (vela donde se decidió: la de la señal o la siguiente si la orden vence o cae en viernes) |
| `packages/radar-core/src/motor/vetos.test.ts` | existe | C4 «viernes solo en índices y oro»: cambia al incluir plata |
| `packages/radar-core/src/motor/vetos-simular.test.ts` | existe | C8 (señal de viernes no entra), C9 (sin llenados el viernes), C11 (2 % el viernes): cambian con la regla |
| `packages/radar-core/src/motor/casos.test.ts` | existe | líneas 67-72: afirma que ninguna señal ni llenado de índice u oro cae en viernes; con la regla nueva la señal del viernes sí puede caer, y su llenado no |
| `packages/radar-core/fixtures/casos/e1.json` | existe | fixtures congelados; revisar si algún caso espera el veto del viernes (no tocar sin decisión) |
| `packages/backtest/config/prereg.md` | existe | línea 30 describe RN-12 («sin entradas nuevas… el viernes»); el issue no permite tocar `config/**` y el texto pre-registrado debe coincidir con la regla |

## Riesgo previsible
Medio como mínimo: cambia una regla de trading (RN-12) y la lógica del motor que usa el backtest. Ninguna ruta de este pedido está en la lista alta del contrato de riesgo. Tocar `packages/backtest/config/**` (pre-registro) sería alto y **no** está en el alcance del issue; tocar `docs/_md/**` (Spec) también sería alto.

## Pedidos hermanos
| #N o «sin número» | qué se le deja | cita |
|---|---|---|
| sin número | SC-17 (hora del anuncio para el veto macro), SC-18 y los demás SC de la plan no entran en este issue | `RESPUESTAS_TANDA1-20261128.md` §3, líneas 229-230 |

Ninguno de esos deja a «otro pedido» algo que la Spec pida para esta pantalla. No hay alcance sin dueño.

## Dudas
- **Conflicto con la Spec (bloqueante):** RF-07 y RN-12 dicen lo contrario de la decisión. Un cambio de regla de trading va a la Spec con su sección y bump de versión (`CLAUDE.md` y `docs/CLAUDE.md`). Este issue no lo pide y la Spec manda. Sergio debe decidir si el bump entra antes de esta tarea.
- **Pre-registro:** `packages/backtest/config/prereg.md` línea 30 es el texto firmado de RN-12. El issue prohíbe tocar `config/**`, pero si el texto cambia, la firma (RF-02, hash) cambia. Que Sergio diga si el texto se actualiza en esta tarea o en otra.
- **Vela de llenado:** el issue dice que el freno mira la vela de llenado. Con la señal del viernes colocada para el lunes, el llenado cae el lunes. La señal del jueves no se coloca (opción A), así que no hay llenado viernes de jueves. Esto sale del texto del pedido.
- **Plata:** SC-16 agrega `plata` al freno (RF-07 · P4 de la plan). La Spec dice «índices y oro»: mismo conflicto que arriba.
- **Scope:** el issue no dice si el cambio es `radar` (núcleo) o `backtest` (IF-01; RF-07 está en §3). Se asume `radar` por `reglas-proyecto` (núcleo = `radar`).
- **Una RF:** el pedido toca RF-07 y sus RN (RN-12, RN-37), un solo cambio.
