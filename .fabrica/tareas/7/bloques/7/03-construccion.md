# Construcción · tarea 7 · bloque 7/9 (RF-15, RF-16, RF-17) · vuelta 2
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| apps/dashboard/lib/backtest/combinaciones.ts | M | pendiente [rev-codigo]: se borró `TIMEFRAMES_MATRIZ` y el recorrido de `armarVista()` usa `TIMEFRAMES` importado de `./corridas` (mismo orden `1d`, `4h` de RF-16 · C20). `corridas.ts` no importa nada, así que no hay import circular |

Lo demás del bloque queda como lo dejó la vuelta 1 (commit `74f77d5`; su tabla de archivos está en la historia de este informe).

## Criterios → test que lo cubre
Verde en local, desde la raíz: `pnpm exec vitest run apps/dashboard packages/backtest/src/decision` → **20 archivos, 70 tests, todos verdes**. `pnpm typecheck` 0 (dashboard, radar-core y backtest). `pnpm lint` 0.

El mapa Cn → test es el de la vuelta 1, sin cambios:
- **RF-15:** C1 → `app/backtest/page.test.tsx` y `app/backtest/corridas/[codigo]/page.test.tsx` · C2, C12, C13 → `app/backtest/summary.csv/route.test.ts` · C3 → `lib/supabase/servidor.test.ts` · C4–C11, C26 → `app/backtest/page.test.tsx` · C14–C18 → `app/backtest/corridas/[codigo]/page.test.tsx` · C19, C20 → `lib/backtest/corridas.test.ts` · C21, C22 → `app/entrar/acciones.test.ts` · C23, C25 → `app/entrar/formulario-entrar.test.tsx` · C24 → `app/auth/confirmar/route.test.ts` · C28 → `proxy.test.ts` · C27, C29, C30, C31 → los comandos de la spec.
- **RF-15 · C27 (a)**, ahora cumplido: `grep -rnE --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.fabrica "@radix-ui|asChild" apps/dashboard` → sin salida (código 1).
- **RF-16:** C1–C8 → `packages/backtest/src/decision/decidir.test.ts` · C9–C13 → `aplicar.test.ts` · C14–C19 → `supabase/tests/0006_combinaciones.test.sql` (NO VERIFICABLE aquí, ver Desvíos) · C20–C24, C27 → `app/backtest/combinaciones/page.test.tsx` · C25, C26 → `lib/backtest/combinaciones.test.ts` · C28 → gate.
- **RF-17:** C1–C3 → `lib/backtest/preregistro.test.ts` · C4–C9 → `components/backtest/preregistro-vista.test.tsx` · C10–C12 → `lib/backtest/manifiesto.test.ts` · C13, C14, C9 → `components/backtest/datos-vista.test.tsx` · C15 → `lib/formato.test.ts` · C16–C18 → `app/backtest/preregistro/page.test.tsx` · C19 → `app/backtest/datos/page.test.tsx`.

**Estándar:** `node scripts/fabrica/alcance.mjs verificar 7` → «Criterios estándar: CUMPLE» (CE1, CE2, CE3; carril completo). `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/7/01-spec.md` → «SIN PLANTILLAS» (código 0).

## Pendientes del aprobador (vuelta 2)
- **[probador-rojo] RF-15 · C27 (a)** (`combinaciones/page.test.tsx:151-152` y `preregistro/page.test.tsx:67`) → lo atendió el probador-rojo en el commit `18bd22f` (son tests del Candado, no los toco). Lo comprobé: el grep de C27 (a) sale sin salida (código 1) y `pnpm exec vitest run apps/dashboard/app/backtest/combinaciones apps/dashboard/app/backtest/preregistro` queda en verde dentro de la corrida completa del bloque.
- **[rev-codigo] `TIMEFRAMES_MATRIZ` repite `TIMEFRAMES`** → borrada la constante; `armarVista()` recorre `TIMEFRAMES` de `./corridas`. Verificado: `grep -rn "TIMEFRAMES_MATRIZ" apps/dashboard` sin salida (código 1); `grep -rn "'1d', '4h'" apps/dashboard/lib` solo en `lib/backtest/corridas.ts:7`; `lib/backtest/combinaciones.test.ts` y `app/backtest/combinaciones` en verde.

## Desvíos
- Siguen los de la vuelta 1, que el aprobador ya vio: el pgTAP de `0006_combinaciones` no se pudo correr (sin Docker ni pgTAP; C14–C19 NO VERIFICABLE aquí); los fixtures de RF-16 van en línea en el test; sin `@base-ui/react` (ningún componente lo importa, S10); tipos de fila escritos a mano (descartado por el aprobador como deuda del PR).
- En esta vuelta, ninguno.

## Notas para el PR (FA-128; fuera del alcance, no se aplicaron)
- Las de la vuelta 1 siguen en pie: preguntas abiertas de RF-15 P1–P5, RF-16 P1–P4 y RF-17 P3; RF-15 S11 (Vercel y URL de redirección de Auth, lo hace Sergio); las páginas de combinaciones, pre-registro y datos exigen sesión recién con el layout de INT-1; `summary.csv` no neutraliza celdas que empiezan con `=`, `+`, `-` o `@`.
- Descartado por el aprobador y para INT-1 o una tarea aparte: un `app/not-found.tsx` en español («No encontramos la corrida», con enlace «Volver a Corridas»); generar los tipos de la base con `pnpm supabase gen types` cuando haya base local o en el CI.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno. El que señalé en la vuelta 1 (C27 a) ya lo corrigió el probador-rojo.
