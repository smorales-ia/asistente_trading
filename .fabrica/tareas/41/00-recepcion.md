# Recepción · tarea #41 · Sube a riesgo medio la tabla que decide de qué fuente salen las velas del backtest

**Interfaz:** transversal (factory: `factory.config.json` · el archivo del pedido es del producto, `packages/backtest`, IF-01 en lo técnico).
**Tipo y scope:** `chore(radar)` (scope por defecto de lo transversal, `commits.scope_por_defecto`; `tipos` incluye `chore`).

## Qué pide el issue
Añadir a `riesgo.reglas_proyecto` de `factory.config.json` una regla de nivel **medio** para `packages/backtest/src/velas/origen.ts`
(motivo: cambia de qué fuente salen las velas del backtest; `excepto_tests: true`). Es un aprendizaje del bibliotecario
(origen: `factory/riesgo-origen-de-datos-backtest`), sin requisitos de la Spec.

## Requisitos
- Sin RF/RN de la Spec. No hay requisito de producto: es un cambio de configuración de riesgo de la fábrica.
- Reglas del proyecto que aplican: `.claude/skills/reglas-proyecto` (scope y una sola tarea) · INDICE fila «Lo propio del proyecto dentro de la fábrica» (`factory.config.json` es riesgo alto y bajo candado) · INDICE fila «backtest» (`ORIGEN` de `origen.ts` decide de qué fuente sale cada serie).
- Regla de la fábrica: FA-03 (un cambio a una regla de la fábrica se propone y espera el OK del responsable).

## Archivos probables
| Ruta | Existe | Por qué |
|---|---|---|
| `factory.config.json` | sí | añadir la entrada a `riesgo.reglas_proyecto` |
| `packages/backtest/src/velas/origen.ts` | sí | archivo al que apunta la regla (no se edita; solo se clasifica) |

## Riesgo previsible
- `factory.config.json` es **riesgo alto** (`scripts/fabrica/riesgo.mjs`; `docs/brain/INDICE.md` lo marca alto y bajo candado).
- **Candado:** `factory.config.json` figura en la tabla `FIJAS` de `.claude/hooks/candado.mjs` («solo con el OK del responsable del proyecto»). El constructor no puede escribirlo: **la tarea quedará BLOQUEADA más adelante** y `<responsable>` debe dar el OK por escrito.
- Nivel esperado del PR: alto (por la configuración). El auto-merge no aplica.

## Pedidos hermanos
Ninguno. El issue nombra la referencia `factory/riesgo-workflow-fuera-de-github` (DF/pedido ya cerrado en el INDICE, fila «Un workflow del producto que aún vive fuera de `.github/`») como mismo patrón, pero es otro archivo y otro pedido: no tiene alcance dejado a otra tarea.

## Dudas
1. ¿`<responsable>` da el OK escrito para cambiar `factory.config.json` (FIJAS, riesgo alto)? Sin ese OK la construcción queda BLOQUEADA.
2. El issue pide el nivel para **un archivo**; el bibliotecario anota que `riesgo.mjs` aún no nombra los workflows de `packages/backtest/ci/*.yml`. Confirmar que solo se quiere `origen.ts` y no también esa lista (fuera de alcance de esta tarea).
3. La evidencia citada (`.fabrica/tareas/32/aprendizajes/07-revisor-riesgo.json`) no se verificó en esta recepción; se usa solo como contexto del pedido.
