# Construcción · tarea 152 · bloque 2/7 «ingesta y detección» (RF-21, RF-23) · vuelta 3
Estado: LISTA

## Archivos (vuelta 3)
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/radar-core/src/radar/detectar.ts | M | regla 2 (viernes, RN-37 · RN-12): `bloqueaViernes` recibe ahora el cierre de la vela de llenado (`const llenado = e.timeframe === '4h' ? t + 4 h : vence`) y no `vence`, que en 4h es el fin de la ventana de Chile desde la vuelta 1. Es lo que hace `simular` (`motor/simular.ts:286-287`, vela `i + 1`): paridad con el backtest (Spec §1.5 regla 2 · RNF-01). El comentario dice que en 4h es `t` + 4 h y en 1d coincide con la vigencia. `venceEn` no cambia |

Lo de las vueltas 1 y 2 sigue igual (`detectar.ts`: vigencia 4h a las 21:40 de Chile · `procesar.ts`: latido, `clase` y
`stop_tope_pct` desde `activos`, filtro `no_llenada`); su detalle está en el historial (a7da980, f95b92b).

## Criterios → test que lo cubre
Corrida: `pnpm exec vitest run supabase/functions/detectar supabase/functions/_integracion packages/radar-core/src/radar/detectar.test.ts supabase/functions/ingest` → 5 archivos, **52 pasados, 0 fallidos**, código 0 (antes de esta vuelta: 1 rojo, «Tanda 3 · C14»).
- RF-21 · C1 → `supabase/functions/ingest/ingest.test.ts` › «RF-21 · C1 · contrato del aviso de §4.6 …» (verde).
- RF-21 · C2 a C4 → comandos de la spec; sin cambios en esta vuelta.
- RF-23 · C1, C2 → `packages/radar-core/src/radar/detectar.test.ts` › «Tanda 3 · C1 …», «Tanda 3 · C2 …» (verdes: la vigencia no cambió).
- RF-23 · C3 → sin reloj ni azar en `detectar.ts`: el cambio usa `t` del aviso, nada de `Date.now()`; `pnpm deno:check` código 0.
- RF-23 · C4 a C11 → `supabase/functions/detectar/procesar.test.ts` › «Tanda 3 · C4» … «Tanda 3 · C11» (verdes).
- RF-23 · C12 → `pnpm deno:check` código 0; vitest de `detectar` e `_integracion` en verde.
- C13 (aprobador, vuelta 2) → `procesar.test.ts` › «Tanda 3 · C13 …» (verde).
- C14 (aprobador, vuelta 3) → `detectar.test.ts` › «Tanda 3 · C14 · en 4h el viernes mira la vela siguiente, no la vigencia» (verde: aviso del viernes 16:00 UTC → `rechazada` / `viernes`; aviso del jueves 16:00 UTC → `nueva` / `ok`; `vence_en` igual en ambos).

Además: `pnpm typecheck` código 0; `pnpm exec vitest run packages/radar-core packages/backtest supabase/functions` → 96 archivos, 709 pasados, 1 omitido; `grep -n "bloqueaViernes(instrumento.clase, vence)" packages/radar-core/src/radar/detectar.ts` vacío (código 1); `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/152/01-spec.md` → «SIN PLANTILLAS», código 0.

## Pendientes del aprobador (vuelta 2 → 3)
- [probador-rojo] caso «Tanda 3 · C14»: lo escribió el probador-rojo (commit a73e101); no lo toqué. Nació rojo por `viernes` y ahora pasa.
- [rev-codigo] `detectar.ts:257`: aplicado tal cual (`llenado` aparte y `bloqueaViernes(instrumento.clase, llenado)`), comentario ajustado. `venceEn` sin cambios. 52 pasados, `deno:check` sin errores, el grep pedido sale vacío.

## Desvíos
- Ninguno.

## Notas para el PR (fuera del alcance, FA-128)
- En 4h, `t` + 4 h es la vela siguiente del calendario; el backtest usa la vela real `i + 1` del activo, que tras el
  corte diario o el fin de semana puede cerrar más tarde. Para la regla del viernes no cambia el resultado en los cortes
  de OANDA (la última vela del viernes da sábado en los dos; la última del jueves da viernes en los dos), pero si un
  activo 4h fuera de cripto llega con huecos de sesión distintos, convendría que el aviso traiga el cierre de la vela
  siguiente o leerlo del calendario de sesiones.
- Siguen las notas de la vuelta 2: RF-31 (bloque 3) debe copiar el filtro de `no_llenada`; orden de despliegue: la
  migración 0023 y `pnpm backtest subir` antes de `detectar`.
- `supabase/functions/detectar/deno.lock` sigue sin seguimiento (lo deja `deno check`); no va al commit.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
