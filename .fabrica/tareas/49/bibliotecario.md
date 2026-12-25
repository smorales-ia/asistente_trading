# Bibliotecario · tarea #49 (borrador para el barrido; no decide nada)

Rutas de captura relativas a `.fabrica/tareas/49/aprendizajes/`.

| Ítem | Firma | ¿Existe? (o alias de) | Destino propuesto | Evidencia |
|---|---|---|---|---|
| probador-rojo-01 | `factory/copia-workflow-producto` | Alias de `factory/candado-github-fuente-en-paquete` (vista en #30, hoy en captura) | Sumar ocurrencia; ver nota 1 | `02-probador-rojo.json:18-30` |
| constructor-02 | `factory/copia-workflow-producto` | El mismo alias (una sola ocurrencia por #49) | Igual que arriba | `03-constructor-vuelta1.json:36-49` |
| constructor-01 (regla aplicada) | `factory/huella-codigo-corrida` | Alias de `corrida/ro-01`; ya lo dice `docs/brain/reglas/corrida.md:120` | Cita de RO-01, sin texto nuevo | `03-constructor-vuelta1.json:21-34` |

**Nota 1 (copia del workflow).** Segunda tarea con el mismo tema (#30 y #49), y esta quedó bloqueada: cumple la
condición para subir de escalón. `docs/brain/INDICE.md:32` ya dice que una persona copia `packages/backtest/ci/*.yml`,
pero no que `workflow.test.ts` › C26 queda rojo hasta esa copia. Propuesta: esa frase en
`docs/brain/reglas/corrida.md`, por el carril reglas. La firma existente es `factory` y el caso C26 es del producto:
el barrido resuelve el alcance. Con las capturas válidas no hay síntoma, causa y prevención: no va al buzón todavía.

## Capturas inválidas (según `.fabrica/aprendizajes.schema.json`; saltadas)
- `00-recepcion.json`: faltan `issue`, `modelo`, `fecha`, `paso` e `items`; `lecturas` es una lista y sobran
  `alcance` y `no_encontrado`.
- `01-redactor-spec.json`: el `resumen` de `items[1]` pasa de 200 caracteres. Trae `spec/rf18-relanzar-automatica`
  (ya existe, con issue pedido), `spec/workflow-copia-github` (tema de la nota 1) y `metodo/premisa-medida`
  (alias de `fabrica/ro-48`, FA-48).
- `09-director.json`: el `resumen` de `items[0]` pasa de 200 caracteres y `DF-027` no calza con el patrón de
  `reglas_relacionadas`. Trae `candado/workflow-copia-github` (tema de la nota 1).
- Si el director corrige `01` y `09` antes del barrido, sus ítems cuentan; el de `01` aporta síntoma, causa y
  prevención para la nota 1.

## `lecturas.no_encontrado`
Vacío en las capturas `01`, `02`, `03` y `09`. La lista de `00` también está vacía, fuera del formato.

## Para el barrido
`spec/rf18-relanzar-automatica` es la pregunta del propio #49: la Spec v1.2.11 ya trae SC-01
(`docs/_md/Radar_Especificacion_Proyecto_v1_2_11.md:292`). Cerrarla cuando la tarea llegue a `dev`, no antes: sigue
bloqueada por la copia a `.github/workflows/`.
