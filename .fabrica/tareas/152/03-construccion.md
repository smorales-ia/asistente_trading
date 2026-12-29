# Construcción · tarea 152 · bloque 2/7 «ingesta y detección» (RF-21, RF-23) · vuelta 2
Estado: LISTA

## Archivos (vuelta 2)
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/functions/detectar/procesar.ts | M | líneas 253–254: una posición con `motivo_cierre` = `no_llenada` ya no entra a `llenados` (la orden nunca se activó, Spec §6.3 `posiciones`; los topes de entradas por día y semana cuentan llenados ocurridos, `radar-core/src/motor/escalera.ts`). Un comentario de una línea con la causa. `cierres` y `abiertas` no cambian: ya la saltaban por `resultado_usd` nulo y por `estado` `cerrada` |

Lo de la vuelta 1 sigue igual (`packages/radar-core/src/radar/detectar.ts` M · `procesar.ts` M: latido, `clase` y
`stop_tope_pct` desde `activos`); su detalle está en el historial de commits (a7da980).

## Criterios → test que lo cubre
Corrida: `pnpm exec vitest run supabase/functions/detectar supabase/functions/_integracion packages/radar-core/src/radar/detectar.test.ts supabase/functions/ingest` → 5 archivos, **51 pasados, 0 fallidos**, código 0 (antes de esta vuelta: 1 rojo, «Tanda 3 · C13»).
- RF-21 · C1 → `supabase/functions/ingest/ingest.test.ts` › «RF-21 · C1 · contrato del aviso de §4.6 …» (verde).
- RF-21 · C2 a C4 → comandos de la spec; sin cambios en esta vuelta (la rama no toca `ingest` salvo `ingest.test.ts`).
- RF-23 · C1, C2 → `packages/radar-core/src/radar/detectar.test.ts` › «Tanda 3 · C1 …», «Tanda 3 · C2 …» (verdes).
- RF-23 · C3 → grep de reloj/azar/imports en `detectar.ts` vacío (no se tocó en esta vuelta).
- RF-23 · C4 a C11 → `supabase/functions/detectar/procesar.test.ts` › «Tanda 3 · C4» … «Tanda 3 · C11» (verdes).
- RF-23 · C12 → `pnpm exec deno check --config supabase/functions/detectar/deno.json supabase/functions/detectar/index.ts` código 0; vitest de `detectar` e `_integracion` en verde.
- C13 (del aprobador) → `procesar.test.ts` › «Tanda 3 · C13 · una orden no_llenada no cuenta como llenado» (verde, con su gemelo `manual` → `tope_diario`).

Además: `pnpm typecheck` código 0; `pnpm exec vitest run packages/backtest supabase/functions` → 65 archivos, 515 pasados, 1 omitido; `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/152/01-spec.md` → «SIN PLANTILLAS», código 0.

## Pendientes del aprobador (vuelta 1 → 2)
- [probador-rojo] caso «Tanda 3 · C13»: lo escribió el probador-rojo (commit 40b4bad); no lo toqué. Nació rojo por `tope_diario` y ahora pasa.
- [rev-codigo] `procesar.ts:253`: aplicado tal cual lo pide (`if (abiertaEn !== null && p['motivo_cierre'] !== 'no_llenada') llenados.push(abiertaEn)`). `grep -n "no_llenada" supabase/functions/detectar/procesar.ts` imprime las líneas 253 (comentario) y 254 (filtro). Nada más cambió.

## Desvíos
- Ninguno. La baja opcional de `CLASES` (validar con `Object.hasOwn(UNIDAD_COSTO, clase)`) no la apliqué: no es condición del bloque y el pedido era tocar solo la línea 253.

## Notas para el PR (fuera del alcance, FA-128)
- RF-31 (bloque 3) arma los llenados «igual que detectar»: debe copiar el mismo filtro de `no_llenada`. El único otro `llenados.push` del repo es `radar-core/src/motor/escalera.ts:111`, que recibe llenados ya filtrados.
- Sigue el orden de despliegue de la vuelta 1: la migración 0023 y `pnpm backtest subir` antes de `detectar`.
- `supabase/functions/detectar/deno.lock` sigue sin seguimiento (lo deja `deno check`); no va al commit.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
