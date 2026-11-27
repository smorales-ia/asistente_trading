# Construcción · tarea 7 · bloque 3/9 (RF-05, RF-06, RF-07) · vuelta 2
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| (ninguno de código) | — | Los dos pendientes de código de la vuelta 1 eran defectos de test y los corrigió el probador-rojo en el commit b83725e (`simular.test.ts`, `escalera.test.ts`, en el candado). Con esos arreglos el código de la vuelta 1 (commit b4da679) deja todo en verde: no hacía falta cambiar nada más. La tabla de archivos del bloque sigue siendo la de la vuelta 1 (motor/*.ts, fixtures/casos/e1–e3.json, mod.ts, eventos/cargar.ts) |
| .fabrica/tareas/7/03-construccion.md | M | Este informe |

## Criterios → test que lo cubre
Comando: `pnpm exec vitest run packages/radar-core/src/motor packages/backtest/src/eventos/cargar.test.ts` → **13 archivos, 66 tests, 66 pasados, 0 fallidos**.
- RF-05 · C1–C7 → fills.test.ts (verde)
- RF-05 · C8 → costos.test.ts (verde)
- RF-05 · C9–C11 → financiacion.test.ts (verde)
- RF-05 · C12–C14 → tamano.test.ts y los casos C13/C14 de simular.test.ts (verde)
- RF-05 · C15–C18 → escalera.test.ts (verde; C15 ya no choca con la regla semanal de C18)
- RF-05 · C19–C23 → portafolio.test.ts y C23 de simular.test.ts (verde)
- RF-05 · C24–C28 → simular.test.ts (verde; 0 apariciones de «reading 'direccion'» en la salida)
- RF-05 · C29–C30 → casos.test.ts (verde)
- RF-05 · C31, RF-06 · C20, RF-07 · C15 → el grep de pureza (`Date.now`, `Math.random`, `process.env`, `new Date()`, imports `node:`/`npm:`/`jsr:`) sobre `packages/radar-core/src/motor` sin tests no imprime nada (código 1) y `pnpm deno:check` pasa
- RF-06 · C1–C15 → gestion.test.ts (verde); C16–C19 → gestion-simular.test.ts (verde)
- RF-07 · C1–C6 → vetos.test.ts (verde); C7–C11 → vetos-simular.test.ts (verde)
- RF-07 · C12 → `pnpm --filter radar-core exec vitest run src/motor/casos.test.ts` sale 0
- RF-07 · C13–C14 → cargar.test.ts (verde)
- Además: `pnpm typecheck` verde (radar-core y backtest) · `pnpm exec vitest run packages/radar-core packages/backtest` → 35 archivos, 147/147 · `base-vigente.mjs revisar --spec <T>/01-spec.md` sale 0 (sin plantillas) · `alcance.mjs verificar 7`: CE1, CE2 y CE3 CUMPLE, carril sin-ui

## Pendientes del aprobador (vuelta 2 o 3)
- **[probador-rojo] simular.test.ts:17, `beforeEach` sin llaves** → lo corrigió el probador-rojo (b83725e). Verificado: `pnpm exec vitest run packages/radar-core/src/motor/simular.test.ts` en verde y sin «reading 'direccion'» en la salida.
- **[probador-rojo] escalera.test.ts:19, `conCapital` en la misma semana** → lo corrigió el probador-rojo (b83725e, cierre el viernes 2025-03-07). Verificado: escalera.test.ts con C15–C18 en verde, sin tocar el código de `escalera.ts`.
- **[gate] repetir el gate completo y correr la revisión (seguridad y código)** → no es del constructor: lo hacen el probador-gate y los revisores en las etapas 4 y 5. Lo que me toca ya está en verde (suite del bloque, typecheck, deno:check).

## Desvíos
- Ninguno nuevo en esta vuelta. Los de la vuelta 1 siguen vigentes y van a los pendientes del PR (están en el commit b4da679 y en la captura `aprendizajes/03-constructor-bloque3-vuelta1.json`): conflicto RF-05 C25 frente a RF-06 C17 resuelto a favor de C17; gestión calculada una vez al llenarse; motivo nuevo `posicion_abierta`; orden de los frenos al colocar; topes de entradas contados con los llenados ya ocurridos (S14 literal, para que lo decida Sergio); supuestos de la escalera que RN-02 no dice; financiación de la cripto cada día calendario; límites de RN-02, RN-03 y RN-04 fijos en el motor (nota para RF-10 / INT-1: leerlos de `params.yaml` o probar que coinciden); costo cuadrático de `velas.slice(0, i + 1)` (nota para RF-10).

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
