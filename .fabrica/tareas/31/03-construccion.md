# Construcción · tarea 31 · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/radar-core/src/motor/vetos.ts | M | `bloqueaViernes` devuelve `true` también para `plata` (misma firma, «viernes» = día UTC del cierre de la vela, S1). Comentario de cabecera y de la función: «sin llenados el viernes en índices, oro y plata» (RN-12). |
| packages/radar-core/src/motor/simular.ts | M | En `decidir`, el freno del viernes ya no mira la vela de la señal sino la vela de llenado (`a.velas[i + 1]`, solo su fecha); si no hay vela siguiente, no aplica. Rechaza con `viernes` y `tiempoCierreUtc` = cierre de la vela de señal, sin colocar la orden. Se mantiene en el primer lugar del orden de motivos (RF-07 S8). El freno de `llenar` queda como resguardo (S5) con su comentario actualizado. |

No se tocó `tipos.ts`, `mod.ts`, `casos.test.ts`, `fixtures/`, `packages/backtest/**` ni los tests del candado.

## Criterios → test que lo cubre
- C1 → packages/radar-core/src/motor/vetos.test.ts › «C1 · viernes en índices, oro y plata» (verde)
- C2 → packages/radar-core/src/motor/vetos-simular.test.ts › «C2 · la señal del viernes se llena el lunes» (verde)
- C3 → packages/radar-core/src/motor/vetos-simular.test.ts › «C3 · la orden del viernes vence al cierre del lunes» (verde)
- C4 → packages/radar-core/src/motor/vetos-simular.test.ts › «C4 · la señal del jueves no se coloca» (verde)
- C5 → packages/radar-core/src/motor/vetos-simular.test.ts › «C5 · el freno mira la vela de llenado» (verde)
- C6 → packages/radar-core/src/motor/vetos-simular.test.ts › «C6 · la orden del viernes cuenta en el 2 % del fin de semana» (verde)
- C7 → `pnpm --filter radar-core test`: 25 archivos, 135 tests en verde (incluye `casos.test.ts`, `simular.test.ts`, `gestion-simular.test.ts`, `portafolio.test.ts` y C7, C9, C10, C11 de RF-07); `git diff origin/dev...HEAD --stat -- packages/radar-core/src/motor/casos.test.ts packages/radar-core/fixtures ':(exclude).fabrica'` no imprime nada.
- C8 → el grep de la spec sobre `vetos.ts` y `simular.ts` sale con código 1 (sin salida); `pnpm deno:check` código 0.

Verificación local: `pnpm exec vitest run packages/radar-core/src/motor/vetos.test.ts packages/radar-core/src/motor/vetos-simular.test.ts` → 2 archivos, 15 tests en verde · `pnpm typecheck` → código 0 (tras `pnpm install --frozen-lockfile`: faltaban los `node_modules` de `apps/dashboard`) · `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/31/01-spec.md` → 0 («SIN PLANTILLAS»).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- Ninguno.

## Notas fuera de alcance (FA-128)
- `packages/backtest/config/prereg.md` (línea «Fin de semana (RN-12)») sigue diciendo «sin entradas nuevas en índices y oro el viernes» hasta que entre el PR #38: va a «Pendientes» del PR, como dice la spec §6.
- Preguntas abiertas P1 (validez en 4h) y P2 (feriados) de la spec siguen abiertas; el código implementa la lectura de la spec (validez de una vela, freno por la fecha de la vela `i + 1`).

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
