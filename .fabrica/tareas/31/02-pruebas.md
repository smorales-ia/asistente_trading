# Pruebas · tarea 31

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1 | packages/radar-core/src/motor/vetos.test.ts | C1 · viernes en índices, oro y plata | `plata 2024-03-08T22:00:00Z`: esperado true, recibido false |
| C2 | packages/radar-core/src/motor/vetos-simular.test.ts | C2 · la señal del viernes se llena el lunes | `indice: expected +0 to be 1` (la señal del viernes se veta) |
| C3 | packages/radar-core/src/motor/vetos-simular.test.ts | C3 · la orden del viernes vence al cierre del lunes | recibe `motivo: viernes` en vez de `orden_vencida` (cierre del lunes) |
| C4 | packages/radar-core/src/motor/vetos-simular.test.ts | C4 · la señal del jueves no se coloca | recibe `tiempoCierreUtc` 2024-03-08 y `fin_de_semana_riesgo` de B (la orden se colocó) |
| C5 | packages/radar-core/src/motor/vetos-simular.test.ts | C5 · el freno mira la vela de llenado | pasa hoy (a, b, c coinciden con el comportamiento previo; sirve de regresión) |
| C6 | packages/radar-core/src/motor/vetos-simular.test.ts | C6 · la orden del viernes cuenta en el 2 % del fin de semana | `a.llenado` undefined (A vetada por viernes) |

Nota: C5 pasa en rojo porque sus tres escenarios no distinguen el código viejo del nuevo; los casos que sí lo distinguen son C2, C3, C4 y C6.

## Comando
`pnpm exec vitest run packages/radar-core/src/motor/vetos.test.ts packages/radar-core/src/motor/vetos-simular.test.ts`
Resultado: 5 fallidos (C1, C2, C3, C4, C6), el resto pasa (C5 y los casos RF-07 restantes). Todos fallan por la aserción del comportamiento.
Se retiraron los casos reemplazados por la spec: «C4 · viernes solo en índices y oro» (vetos.test.ts) y «C8 · la señal de un viernes en índice u oro no entra» (vetos-simular.test.ts).
`cd packages/radar-core && pnpm exec tsc --noEmit -p .` termina con código 0 (el typecheck del dashboard no corre: falta `next` en node_modules, ajeno a mis archivos).

## Cn sin test de Vitest
- C7: regresión, son los comandos `pnpm --filter radar-core test` y `git diff origin/dev...HEAD --stat -- packages/radar-core/src/motor/casos.test.ts packages/radar-core/fixtures ':(exclude).fabrica'` (no hay test nuevo).
- C8: comandos de grep (RT-01 y RNF-02) y `pnpm deno:check`; no se prueban con Vitest.

## Candado
- packages/radar-core/src/motor/vetos.test.ts
- packages/radar-core/src/motor/vetos-simular.test.ts
