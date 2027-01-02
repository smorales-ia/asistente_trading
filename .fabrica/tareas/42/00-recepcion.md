# Recepción · tarea 42 · Sube a riesgo medio la fuente del workflow de la corrida y el plan de la matriz del backtest

- **Interfaz:** transversal (factory, brain, CI)
- **Tipo:** chore · **Scope:** radar (`commits.scope_por_defecto`)

## Requisitos
| ID o § | Fila del mapa (línea inicial · nº de líneas) | Nota (⚠ si el mapa la marca) |
|---|---|---|
| §16.1 (`factory.config.json` propuesto; `riesgo.reglas_proyecto`) | 1487 · 84 | Sin ID RF/RN: el pedido es una lección de la fábrica (bibliotecario), no un requisito de la Spec |
| §16.2 (skills de proyecto) | 1571 · 9 | Solo contexto; ninguna skill cambia |

El pedido pide añadir a `riesgo.reglas_proyecto` de `factory.config.json` dos reglas de nivel medio:
`packages/backtest/ci/**` (fuente de `backtest-corrida.yml`) y `packages/backtest/src/matriz/**` (plan de la matriz,
RN-25). Origen: lección `factory/riesgo-workflow-fuera-de-github` (tareas #7, #29 y #30), ver el cuerpo literal del issue.

**Hallazgo sobre la premisa (FA-48):** el cuerpo dice que esas dos reglas ya existen en `riesgo.reglas_proyecto`
y que se comprueban con `riesgo.mjs`. En `factory.config.json` (líneas 76–87) **no existen**: la lista tiene solo
`supabase/**`, `n8n/**`, `packages/backtest/config/**` (alto), `pine/**` y `packages/radar-core/**`, `supabase/functions/**`,
`n8n/workflows/pruebas/**` (medio). Tampoco lo nombra `scripts/fabrica/riesgo.mjs` (INDICE, fila backtest). Lo que el pedido
pide es **añadir** esas reglas, no comprobarlas.

## Archivos probables
| Ruta | Existe / a crear | Por qué |
|---|---|---|
| `factory.config.json` | existe (línea 76–87, `riesgo.reglas_proyecto`) | Añadir las dos entradas `"nivel": "medio"` para `packages/backtest/ci/**` y `packages/backtest/src/matriz/**` |
| `packages/backtest/ci/backtest-corrida.yml` | existe | Solo referencia: es la fuente que la regla cubriría; no se edita |
| `packages/backtest/src/matriz/plan.ts` | existe | Solo referencia: el plan que la regla cubriría; no se edita |
| `scripts/fabrica/riesgo.mjs` | existe | Solo lee `reglas_proyecto`; si la regla se suma, no cambia. No se toca |

## Riesgo previsible
**Alto.** `factory.config.json` es riesgo alto por contrato (referencia §Contrato de riesgo) y está en la tabla `FIJAS`
de `.claude/hooks/candado.mjs` (línea 114): solo lo cambia el responsable del proyecto con su OK (ADR-028). Ningún agente
puede escribirlo: **la tarea quedará BLOQUEADA en la etapa de construcción** salvo que `<responsable>` dé el OK o la tarea
se cierre como «no planeada» (así lo ofrece el propio cuerpo del issue). Aviso adelantado, no bloqueo de recepción.
Además, cambiar `reglas_proyecto` cambia el nivel de futuros PR de `packages/backtest/ci/**` y `matriz/**`
(sube a medio, no a alto: el juicio del revisor de riesgo también sube).

## Pedidos hermanos
Sin pedidos hermanos: el issue no deja nada a «otro pedido».

## Dudas
- La premisa del cuerpo (que las dos reglas ya existen) no coincide con `factory.config.json`. ¿Se quiere **añadir** las dos reglas (lo que el pedido deja entender) o la lección se cierra porque la regla ya está en otra rama? Lo resuelve `<responsable>` al dar el OK de `factory.config.json`.
- Los archivos de evidencia que cita el cuerpo (`.fabrica/tareas/7|29|30/aprendizajes/07-revisor-riesgo.json`) no se abrieron en esta recepción; no son requisito de la construcción.
- Ninguna decisión de producto: no hay RN, parámetro pre-registrado (`packages/backtest/config/**` no se toca) ni texto al usuario.
