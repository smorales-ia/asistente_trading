# Pruebas · tarea 152 · bloque 2/7 «ingesta y detección» (RF-21, RF-23)

Estado: ROJO confirmado (vuelta 3: falla 1 caso, «Tanda 3 · C14», por la aserción del comportamiento que falta).

## Vuelta 3 · pendiente del aprobador

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C14 (del aprobador, no de la spec · Spec §1.5 regla 2 · RNF-01) | `packages/radar-core/src/radar/detectar.test.ts` | «Tanda 3 · C14 · en 4h el viernes mira la vela siguiente, no la vigencia» | `avisoViernes` sale `nueva` / `viernes: ok` en vez de `rechazada` / `viernes`; `avisoJueves` sale `rechazada` / `viernes` en vez de `nueva` / `ok` |

Los dos avisos van en una sola aserción, así la falla muestra ambos. `vence_en` ya coincide en los dos
(`2026-03-07T00:40Z` y `2026-03-06T00:40Z`): la vigencia no cambia. No se tocó ningún otro caso.

```
pnpm exec vitest run supabase/functions/detectar supabase/functions/_integracion \
  packages/radar-core/src/radar/detectar.test.ts supabase/functions/ingest
```

Resultado: 1 fallido, 51 pasados (52). `pnpm typecheck`: código 0 (antes hubo que correr
`pnpm install --frozen-lockfile`: faltaba `@sentry/nextjs` en `node_modules`).

## Vuelta 2 · pendiente del aprobador

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C13 (del aprobador, no de la spec · Spec §6.3 `posiciones`) | `supabase/functions/detectar/procesar.test.ts` | «Tanda 3 · C13 · una orden no_llenada no cuenta como llenado» | `estado` `rechazada` / `motivo_rechazo` `tope_diario` en vez de `nueva` / `null` |

El gemelo de presencia (las mismas dos posiciones con `motivo_cierre` `manual` y `resultado_usd` 0 → `rechazada` /
`tope_diario`) va primero en el caso y pasa. No se tocó ningún otro caso; solo se sumó la migración 0024 al
comentario de cabecera.

```
pnpm exec vitest run supabase/functions/detectar supabase/functions/_integracion \
  packages/radar-core/src/radar/detectar.test.ts supabase/functions/ingest
```

Resultado: 1 fallido, 50 pasados (51). `pnpm typecheck`: código 0.

## Cn → test (vuelta 1)

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| RF-21 · C1 | `supabase/functions/ingest/ingest.test.ts` | «RF-21 · C1 · contrato del aviso de §4.6 (sym sin prefijo, alert_name = s)» | verde de entrada: premisa medida en spec §2 |
| RF-23 · C1 | `packages/radar-core/src/radar/detectar.test.ts` | «Tanda 3 · C1 · 4h vence a las 21:40 de Chile de la próxima ventana» | `"2026-01-15T00:00:00Z": "…T04:00:00.000Z"` en vez de `…T00:40:00.000Z` (los 5 `t` dan `t` + 4 h) |
| RF-23 · C2 | `detectar.test.ts` (el C7 de la tarea 132, renombrado) | «Tanda 3 · C2 · BTC corto → sin_corto; 4h vence a las 21:40 de Chile» | `expected '2026-03-04T00:00:00.000Z' to be '2026-03-04T00:40:00.000Z'` |
| RF-23 · C4 | `supabase/functions/detectar/procesar.test.ts` | «Tanda 3 · C4 · señal nueva → también deja latido» | `expected [] to have a length of 1` (sin upsert en `alertas_tv`) |
| RF-23 · C5 | `procesar.test.ts` | «Tanda 3 · C5 · señal rechazada → latido y sin aviso» | `expected [] to have a length of 1` |
| RF-23 · C6 | `procesar.test.ts` | «Tanda 3 · C6 · sin señal de radar-core → latido» | `expected [] to have a length of 1` |
| RF-23 · C7 | `procesar.test.ts` | «Tanda 3 · C7 · aviso no procesado → sin latido» | verde de entrada: premisa medida en spec §2 |
| RF-23 · C8 | `procesar.test.ts` | «Tanda 3 · C8 · el tope de stop sale de activos.stop_tope_pct» | con tope 1 igual inserta la señal (`length of +0 but got 1`) |
| RF-23 · C9 | `procesar.test.ts` | «Tanda 3 · C9 · la clase sale de activos.clase» | con `clase: 'forex'` sigue `rechazada` / `viernes` en vez de `nueva` |
| RF-23 · C10 | `procesar.test.ts` | «Tanda 3 · C10 · clase o tope ausentes → falla en cerrado» | `clase null: expected { status: 200 } to deeply equal { status: 500 }` |
| RF-23 · C11 | `procesar.test.ts` | «Tanda 3 · C11 · BTC 4h: señal en papel, vence a las 21:40 de Chile» | `vence_en` `2026-01-15T04:00:00.000Z` en vez de `…T00:40:00.000Z` |

Ampliaciones sobre la spec (salen de su §3; el constructor debe cumplirlas):
- C7 suma el caso «ya procesado» (sin latido) y un gemelo de presencia (`ninguna` sí deja latido).
- C10 suma `clase` desconocida (`'bono'` → `activo_sin_clase`), `stop_tope_pct` no numérico (`'mucho'` →
  `activo_incompleto`) y una posición de otro activo (`eurusd`) sin `clase` → `activo_sin_clase`.

Datos de prueba ajustados (sin cambiar expectativas): `procesar.test.ts` suma `clase` y `stop_tope_pct` a las filas
de `activos` (y la opción `activos` al mock); `flujo-senal.test.ts` los suma solo a la fila `XAUUSD`.

## Corrida (vuelta 1)

```
pnpm exec vitest run supabase/functions/ingest/ingest.test.ts packages/radar-core/src/radar/detectar.test.ts \
  supabase/functions/detectar/procesar.test.ts supabase/functions/_integracion/flujo-senal.test.ts
```

Resultado: 9 fallidos, 37 pasados (46). Con `supabase/functions/ingest` completo: 9 fallidos, 41 pasados (50).
Los casos de las tareas 132 (C1–C21 y los de `flujo-senal`) siguen en verde.

`pnpm typecheck`: sale limpio. No revisa los tests de `supabase/functions` (solo `packages/*` y `apps/dashboard`).

## Cn sin test (comandos de verificación)

| Cn | Motivo | Comando | Hoy |
|---|---|---|---|
| RF-21 · C2 | grep sobre el código | los cuatro de la spec | cumple: `4`, `1`, los tres `Deno.env.get`, grep de `e5_` vacío |
| RF-21 · C3 | cobertura del gate | `node --test scripts/producto/gate-paso.check.mjs` y `decidir('deno:check' / 'test')` | cumple: 2 pass; salen `ingest` y `vitest run --dir supabase/functions` |
| RF-21 · C4 | diff y corrida | `git diff --name-only origin/dev...HEAD …` y vitest de `ingest` e `_integracion` | lo mide el auditor |
| RF-23 · C3 | grep y `deno check` | los dos de la spec | cumple: grep vacío y `pnpm deno:check` sin errores |
| RF-23 · C12 | grep, vitest y `deno check` | los cuatro de la spec | **rojo**: el grep imprime las líneas 58, 62, 69, 114 y 285 de `procesar.ts` |

## Candado

El constructor no puede editar:
- `supabase/functions/ingest/ingest.test.ts`
- `packages/radar-core/src/radar/detectar.test.ts`
- `supabase/functions/detectar/procesar.test.ts`
- `supabase/functions/_integracion/flujo-senal.test.ts`
