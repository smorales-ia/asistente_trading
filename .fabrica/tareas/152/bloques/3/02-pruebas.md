# Pruebas · tarea 152 · bloque 3/7 «guardián, notificaciones y n8n» (RF-24, RF-29, RF-31, RF-37)

Estado: ROJO confirmado. Los fallos son por el comportamiento o el archivo que la spec pide y todavía no existe.

## Cn → test

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| RF-24 · C1 | `packages/radar-core/src/motor/guardian-ajustes.test.ts` | «C1 · el BE es el precio exacto…» | `expected undefined to be close to 100.62` |
| RF-24 · C2 | ídem | «C2 · avisa BE mientras el stop no llegue…» | `['ninguna','ninguna','ninguna']` en vez de `['be','ninguna','ninguna']` |
| RF-24 · C3 | ídem | «C3 · sin costos no hay BE…» | `expected [Function] to throw an error` |
| RF-24 · C4 | ídem | «C4 · con trailing propone el stop nuevo…» | hoy trailing sale `ninguna` |
| RF-24 · C5 | ídem | «C5 · igual que gestionarPosicion…» | hoy no hay BE exacto ni trailing en vivo |
| RF-24 · C6 | ídem | «C6 · sin series diarias…» | hoy `sinSeriesDiarias` se ignora |
| RF-24 · C7 | `supabase/functions/guardian/guardian-ajustes.test.ts` | «C7 · la evaluación guarda el BE exacto…» | `datos.stop_propuesto` es `undefined` |
| RF-24 · C8 | ídem | «C8 · con trailing registra el stop propuesto» | no registra `be` / `mover_stop_trail` |
| RF-24 · C9 | ídem | «C9 · sin costos no avisa un BE sin precio» | `registrarEvaluacion` se llama 1 vez |
| RF-24 · C10 | ídem | «C10 · en 4h cuenta la vela de las 00:00 UTC…» | evalúa la vela de las 20:00 UTC |
| RF-24 · C17 | `packages/radar-core/src/motor/guardian.test.ts` | «C5 · BE solo según la variante…» (ajustado) | verde en vitest; rojo en `typecheck` hasta que exista `costos` |
| RF-29 · C7 | `scripts/n8n/plantillas.test.ts` | «C7 · 🟢 con el activo corto…» | `ORO (XAU/USD)` en vez de `ORO` |
| RF-29 · C8 | ídem | «C8 · 🟠 … financiación estimada» | nombre largo |
| RF-29 · C9 | ídem | «C9 · el aviso de BE se titula MOVER STOP» | `🟠 CERRAR` en vez de `🟠 MOVER STOP` |
| RF-29 · C10 | ídem | «C10 · el 🔴 nombra el aviso…» | `El aviso senal` |
| RF-29 · C11 | ídem | «C11 · la semana dice caída» | `drawdown` |
| RF-29 · C7–C11 (literales de la Tanda 2) | ídem | «RF-29 · C14», «C15», «C16» | literal nuevo (`estimada`, `de cierre`, `caída`) |
| RF-29 · C13 | `supabase/functions/_integracion/flujo-senal.test.ts` | «C4 · … el 🟢», «C5 · el 🟠…» | `ORO (XAU/USD)` |
| RF-29 · C13 | `apps/dashboard/components/radar/tarjeta-senal.test.tsx` | «RF-32 · C5», «C9» | `ORO (XAU/USD)` |
| RF-31 · C1 | `scripts/n8n/workflows.test.mjs` | «RF-31 · C21 · disparos…» | crones `*/15 19-21` y `45 19` |
| RF-31 · C2, C3 | `packages/radar-core/src/radar/semana.test.ts` | «RF-31 · C2», «RF-31 · C3» | `estadoSemana` no existe en `mod.ts` |
| RF-31 · C4–C6 | `supabase/functions/semana/semana.test.ts` | «RF-31 · C4», «C5», «C6» | `Cannot find module './semana.ts'` (archivo que la spec crea) |
| RF-31 · C8 | `scripts/n8n/semana.test.mjs` | «RF-31 · C8 · el ejemplo del formato…» | `falta n8n/datos/README.md` |
| RF-31 · C9 | `scripts/n8n/workflows.test.mjs` | «RF-31 · C9 · infra/n8n/README.md…» | `falta infra/n8n/README.md` |
| RF-37 · C1 | `scripts/producto/healthchecks.check.mjs` | «RF-37 · C1 · 30 min de gracia…» y «C19» | `deepStrictEqual` / claves sin `aviso` |
| RF-37 · C2 | ídem | «RF-37 · C2 · el cron refrescar_metricas…» | verde de entrada: el check ya existe (premisa medida en la spec) |

## Corrida

```
pnpm exec vitest run packages/radar-core/src/motor/guardian packages/radar-core/src/radar/semana.test.ts \
  supabase/functions/guardian supabase/functions/semana scripts/n8n/plantillas.test.ts \
  scripts/n8n/workflows.test.mjs scripts/n8n/semana.test.mjs supabase/functions/_integracion
```
25 fallidos, 36 pasados (61). Además `supabase/functions/semana/semana.test.ts` no carga (sus 3 casos no corren).

```
pnpm --filter dashboard exec vitest run components/radar/tarjeta-senal.test.tsx
```
2 fallidos, 5 pasados (7).

```
node --test scripts/producto/healthchecks.check.mjs
```
2 fallidos (C19, RF-37 C1), 2 pasados (C20, RF-37 C2).

`pnpm typecheck`: falla solo en `radar-core`, solo en `guardian-ajustes.test.ts`, `guardian.test.ts` (C5) y
`radar/semana.test.ts`, todo por la API que falta (`costos`, `sinSeriesDiarias`, `stopPropuesto`, `financiacionUsd`,
`financiacionR`, `estadoSemana`, `reconstruirEscalera`). `dashboard` y `backtest` pasan ese paso o no llegan a correr
después del fallo. `supabase/functions` y `scripts/` no los revisa `typecheck`.

## Lo que el constructor necesita saber

1. **Clave del stop propuesto: `stop_propuesto`.** Las specs chocan: RF-24 guarda `datos.stop_propuesto` y RF-29 C9
   dice `stop_nuevo`. Los tests siguen a RF-24 (es lo que escribe la base; RF-29 S3 permite ajustar la plantilla).
2. **`atr14`, `costos` y `sinSeriesDiarias` van opcionales** en los tipos de radar-core: C17 solo deja tocar el caso
   «C5», y las velas de los demás casos de la Tanda 2 no traen `atr14`.
3. **Migraciones: dos specs piden `0025`.** Usar `0025_radar_guardian_ajustes` y
   `0026_radar_notificaciones_ajustes` (cada una con su pgTAP, mismo número); `supabase-validar.mjs` exige correlativo.
4. **RF-31 C8:** `parsearEventosMacro` solo toma 8 días desde `ahora`. Las fechas del ejemplo de `n8n/datos/README.md`
   van entre `2099-01-01` y `2099-01-08`.
5. **pgTAP** (el candado del probador no lo deja escribir `.sql`): los dos nuevos, y las dos aserciones viejas de RF-29
   (C4 de `0017_radar_notificaciones.test.sql`: `datos.activo` con `"unidad": null`; paso (5) de C10 de
   `integracion_radar.test.sql`: la señal queda `notificada`; su línea dice hoy `s.estado = 'nueva'`).

## Sin test de vitest

| Cn | Motivo | Verificación |
|---|---|---|
| RF-24 · C11 | corrida completa | `pnpm test` y `pnpm deno:check` |
| RF-24 · C12–C14 | SQL | `pnpm supabase test db` (pgTAP de la migración del guardián). Sin Docker: NO VERIFICABLE, job `pgtap` |
| RF-24 · C15, C16 | diff, grep y script | los comandos de la spec |
| RF-29 · C1–C5 | SQL | `pnpm supabase test db`; job `pgtap` |
| RF-29 · C6 | grep y diff | comandos de la spec, con el número `0026`. Su `git diff --name-only` de migraciones imprime también las de los bloques 1 y 2 (y la del guardián): en la tanda no da «una sola línea» |
| RF-29 · C12 | comandos | `pnpm exec vitest run scripts/n8n` · `derivar-prd.mjs --check` · `deno check` · greps |
| RF-31 · C7, C10 | grep y comandos | los de la spec |
| RF-37 · C3, C4 | comandos | los de la spec |

## Hueco entre specs (sin test; para el aprobador o INT-1)

RF-24 crea la acción `mover_stop_trail` y ninguna spec le da texto (RF-29 la deja en su NO, escrita antes de que la
acción existiera). Con la plantilla actual el aviso sale «🟠 CERRAR … Acción: mover_stop_trail en tu ventana»: dice
cerrar cuando hay que mover el stop y muestra una palabra interna (contra §4.6 RF-29 P1 y `reglas-proyecto`). El texto es
de producto; no lo fijé en un test.

**Vuelta 2:** el aprobador lo dejó como pendiente con el texto fijado (`06-aprobacion.json`); ahora tiene test (abajo).
El texto del aviso de trailing queda para que Sergio lo confirme (va en las notas del PR).

## Vuelta 2 · pendientes [probador-rojo] de `06-aprobacion.json`

| Cn | Archivo de test | Caso | Falla con (código de `8185f7d`) |
|---|---|---|---|
| RF-24 · BE | `packages/radar-core/src/motor/guardian-ajustes.test.ts` | «RF-24 · BE con el swap hasta el toque: al día siguiente con el stop ya en el BE devuelve ninguna» | `be_1r`: `regla 'be'`, `stopPropuesto 100.65` en vez de `'ninguna'` |
| RF-24 · P4 | `scripts/n8n/plantillas.test.ts` | «RF-24 · P4 · el aviso de trailing se titula MOVER STOP y trae el stop» | `🟠 CERRAR … Acción: mover_stop_trail en tu ventana` |
| RF-29 · C9 | ídem | «C9 · el aviso de BE se titula MOVER STOP» (una aserción más) | `(100,62000)` en vez de `(100,62)` |

- El caso del guardián barre `be_1r` (toque 105) y `be_1_5r` (toque 107,5), comprueba que volver a tocar al día siguiente
  no cambia el BE y lo compara con `stops[2]` de `gestionarPosicion`.
- La financiación que se devuelve el 2026-03-05 es 0,10 USD (0,01R): de lunes a jueves, con el triple del miércoles del oro.
  El BE fijado en el toque sigue siendo 100,62.

```
pnpm exec vitest run packages/radar-core/src/motor/guardian scripts/n8n/plantillas.test.ts
```
3 fallidos, 25 pasados (28). `pnpm typecheck`: en verde.

## Candado

El constructor no puede editar:
- `packages/radar-core/src/motor/guardian-ajustes.test.ts`
- `packages/radar-core/src/motor/guardian.test.ts`
- `packages/radar-core/src/radar/semana.test.ts`
- `supabase/functions/guardian/guardian-ajustes.test.ts`
- `supabase/functions/semana/semana.test.ts`
- `supabase/functions/_integracion/flujo-senal.test.ts`
- `apps/dashboard/components/radar/tarjeta-senal.test.tsx`
- `scripts/n8n/plantillas.test.ts`
- `scripts/n8n/workflows.test.mjs`
- `scripts/n8n/semana.test.mjs`
- `scripts/producto/healthchecks.check.mjs`
