# Recepción · #30 · relanzar la corrida automática sin volver a firmar (SC-01 y SC-02)

**Interfaz:** IF-01 (Consola de Backtest) · **Tipo:** `feat` · **Scope:** `backtest`
**Commit de ejemplo:** `feat(backtest): permitir relanzar la corrida automática sin volver a firmar`

## Requisitos
- **RF-18** (Spec §3.3, def. línea 280; §3.4 en línea 282): corrida en GitHub Actions. Es el requisito que el pedido nombra.
- **RN-25** (Spec §5.3, def. línea 458): pre-registro, firma irreversible antes de la primera corrida. Lo que el pedido no debe romper: `prueba` protegido por `oos_corrido`.
- **RN-13** (Spec §5.1, def. línea 398; §5.7 línea 962): veto macro. Lo cita el procedimiento de `events/*.csv` (no cambia).
- **§7.1** (Spec línea 618, 16 líneas): datos de mercado gratuitos; respaldo a mano de `events/*.csv`.
- Fuente de la decisión: `docs/_planes/RESPUESTAS_TANDA1-20261128.md` §3, filas «RF-04 · P2» (línea 76) y «RF-10 · P12» (línea 146), y los SC-01 y SC-02 (líneas 203–205). Ya decidido; no es decisión de producto nueva.
- Sin ⚠ en el mapa para estos IDs.

## Archivos probables
| Ruta | Estado | Por qué |
|---|---|---|
| `packages/backtest/ci/backtest-corrida.yml` | existe | Es el único archivo que el pedido permite cambiar. Hoy tiene el job `automatica` (solo en `push` a dev, línea 45–47) y el job `manual` (`workflow_dispatch` con input `bloque`, líneas 22–34). Todos los pasos de corrida van con `if: steps.firma.outputs.ya_firmado == '0'`. |
| `packages/backtest/src/corrida/firmar.ts` | existe (solo leer) | Ya devuelve `ya_firmado=1` en una segunda firma. Revisar si hace falta cambiarlo: el pedido pide no cambiar la firma. |
| `packages/backtest/src/corrida/workflow.test.ts` | existe | Exige que la copia de `.github/workflows/` sea idéntica y que los pasos lleven el `if` de `ya_firmado`. El test de la nueva opción va aquí (co-ubicado). |
| `packages/backtest/events/*.csv` | existe (ruta probable) | Lo escribe `packages/backtest/src/eventos/eventos.ts` (cabecera: `events/<evento>.csv` dentro de la carpeta del paquete, según `cli.ts:24`). Ruta a confirmar en el constructor. |
| `.github/workflows/backtest-corrida.yml` | **no existe** | No se toca: la copia la hace a mano el PR #20 (límite del pedido). Confirmado con Glob, sin resultados. |
| `packages/backtest/config/**` | no se toca | Límite del pedido (pre-registro, riesgo alto). |

## Riesgo previsible
- Nivel **medio** (juicio): cambia el disparo y la secuencia de la firma del pre-registro (RN-25). No es alto: `packages/backtest/ci/**` no está en la lista de alto del contrato de riesgo, y `.github/**` no se escribe desde la factory.
- Ruta que ningún agente puede escribir: ninguna en la lista de este pedido. La copia de `.github/workflows/` queda fuera (la hace una persona con el PR #20); el constructor no debe tocarla.

## Dudas (no bloquean; el redactor las resuelve con criterio y lo anota)
1. **Nombre de la opción `automatica`.** Ya existe un job llamado `automatica` (línea 45), que hoy corre solo en `push`. El pedido pide una opción `automatica` por `workflow_dispatch`. Propuesta: que el job `automatica` corra también con `workflow_dispatch` (condición `if` ampliada), o un input nuevo en `workflow_dispatch` (por ejemplo `modo: [manual, automatica]`), cuidando que el job `manual` no se pise. Elegir la que deje el `if` más simple y lo anote.
2. **Relanzar sin firmar.** Hoy todos los pasos de la corrida están bajo `ya_firmado == '0'`: un relanzamiento con pre-registro ya firmado no corre nada. Hay que decidir cómo el relanzamiento llega a `corrida automatica` sin volver a firmar, y comprobar en el código de `corrida` que el bloque `prueba` se rechaza si `oos_corrido` ya es verdadero (RN-25, línea 458 del mapa).
3. **Criterio «Listo cuando».** El issue no trae una sección de criterio. El redactor lo deriva de SC-01 y SC-02 (`RESPUESTAS_TANDA1-20261128.md` líneas 203–205) y de RN-25.
4. **Test de copia idéntica.** `workflow.test.ts` compara con `.github/workflows/backtest-corrida.yml`, que aún no existe. El constructor debe ver si ese test queda en rojo o salta; no se arregla copiando el archivo a `.github/`.

## Pedidos hermanos
Ninguno. El pedido nombra solo SC-01 y SC-02. Los demás SC de `RESPUESTAS_TANDA1-20261128.md` (p. ej. SC-17) no entran en esta tarea.

## Adjuntos
No hay adjuntos (`<T>/adjuntos/` no existe).
