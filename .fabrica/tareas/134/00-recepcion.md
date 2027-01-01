# Recepción · #134 · Fixtures de E5 en el repositorio (RF-14)

**Interfaz:** IF-01 Consola de Backtest (id `backtest` de `interfaces`).
**Tipo:** `feat`. **Scope:** `backtest`.

## Requisitos
| Requisito | Fila del mapa | Dónde |
|---|---|---|
| RF-14 · fixtures de equivalencia (`pnpm backtest fixtures`), 20 operaciones por estrategia aprobada, CSV en `packages/backtest/fixtures/` y espejo JSON en `packages/radar-core/fixtures/` | RF-14, línea 286 (§3.3), 1 línea | Spec §3.3 |
| Resultado de la Puerta 1: E5 con oro 1d, EUR/USD 1d y BTC 4h como combinaciones activas | §3.6, línea 318, 19 líneas | Spec §3.6 |
| Columnas CSV de indicadores y de operaciones, y espejo JSON | §7.5, línea 778, 10 líneas | Spec §7.5 |
| La nube de la fábrica no descarga datos de mercado | RT-12, línea 969 (§11) | Spec §11 |

Sin ⚠ en el mapa para estos IDs.

## Archivos probables
| Ruta | Estado | Por qué |
|---|---|---|
| `packages/backtest/src/equivalencia/fixtures.ts` | existe | implementa `ejecutarFixtures` (RF-14); escribe `fixtures/` y el espejo en radar-core |
| `packages/backtest/src/cli.ts` | existe | orden `fixtures` ya registrada |
| `packages/backtest/fixtures/` | a crear por la corrida, no a mano | CSV canónicos; hoy no existe |
| `packages/radar-core/fixtures/e5/` | a crear por la corrida, no a mano | espejo JSON; hoy no existe (sí hay `fixtures/casos`, `fixtures/indicadores`, `fixtures/clasificacion`) |
| `.github/workflows/backtest-corrida.yml` (o un workflow nuevo) | existe el de corrida | el pedido pide que Actions genere y abra el PR: un job nuevo o un cambio aquí toca `.github/**` |
| `packages/backtest/ci/backtest-corrida.yml` | existe | copia del workflow del producto que una persona lleva a `.github/` |

## Riesgo previsible
- **Alto.** El pedido exige que Actions corra `pnpm backtest fixtures` y abra un PR a `dev`. Eso requiere un
  workflow nuevo o cambiado en `.github/workflows/`, y `.github/**` es ruta que ningún agente puede escribir
  (referencia §Candado por agente; contrato de riesgo). La tarea quedará BLOQUEADA en la construcción por esa ruta
  salvo que se parta: (a) el workflow lo escribe `<responsable>`; o (b) el agente entrega solo el código y los tests.
- El nivel de la ruta de datos (`packages/backtest/fixtures/**`, `packages/radar-core/fixtures/**`) es bajo.
- No toca `packages/backtest/config/**` (pre-registro) ni `pine/`.

## Dudas
1. **Quién corre la generación.** RO-02 (`docs/brain/reglas/corrida.md`) y ADR-016 §Consecuencias dicen que la corrida la
   lanza Sergio en Actions y que `fixtures` necesita resultados y velas que solo existen en Actions o en el PC. El
   «Listo cuando» depende de esa corrida: la sesión de la nube no puede lanzarla ni bajar el artefacto. Hay que
   confirmar que Sergio la dispara después de mergear el workflow.
2. **EUR/USD.** La tabla de Spec §3.6 pone E5 · EUR/USD · 1d como combinación activa, pero la misma tabla dice que
   `eurusd.activo_v1 = false` hasta confirmar el tamaño en demo (D-02). El pedido pide fixtures para EUR/USD. Confirmar
   que sí se generan aunque el activo esté apagado en vivo (la orden filtra por combinaciones activas, no por
   `activo_v1`).
3. **BTC 4h.** Spec §3.6 deja BTC 4h condicionado a RT-11 y RN-05 (D-13). Mismo criterio: confirmar que entra.
4. **Alcance de la tarea.** El pedido mezcla dos cosas: el workflow de Actions (`.github/**`) y la generación de los
   archivos. Propuesta: partirla en dos tareas, o aceptar que el workflow lo mergea `<responsable>`.
5. «No vuelve a correr el bloque prueba»: se toma como restricción del pedido; no hay número de pedido hermano.

## Pedidos hermanos
Ninguno. El pedido no deja nada a «otro pedido».

## Adjuntos
No hay adjuntos en la tarea.
