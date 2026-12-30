# Pruebas · tarea 152 · bloque 4/7 «informe mensual y regla de pausa» (RF-28)

Estado: ROJO confirmado. Los fallos son por el comportamiento o el archivo que la spec pide y todavía no existe.

## Vuelta 2 · pendiente del aprobador

Solo C2. En `caida-fixture.test.ts`, el mínimo `[100,-300,500,-200]` con 5000 pasa de `esperado: 5.769` a `5.882`:
la caída es 300 ÷ 5100 (pico tras el +100) = 5,88235…; 5,769 era 300 ÷ 5200. El «≈ 5,769» de la spec (C2) es ese
mismo error de cuenta; manda la parte normativa de C2 (`drawdownMaxPct` da `esperado`, diferencia < 1e-9).
No hay rojo nuevo: el código ya está construido y la corrida queda en verde.

```
pnpm exec vitest run packages/radar-core/src/estadistica/caida-fixture.test.ts scripts/n8n/informe.test.mjs scripts/n8n/plantillas.test.ts
```
3 archivos, 27 pasados, 0 fallidos. `pnpm typecheck`: sin errores.

Lo que sigue (tabla y corrida) es el rojo de la vuelta 1.

## Cn → test

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C2 | `packages/radar-core/src/estadistica/caida-fixture.test.ts` | «RF-28 · C2 · el fixture es drawdownMaxPct» | `Cannot find module '../../fixtures/caida/casos.json'` (archivo que la spec crea) |
| C18 | `scripts/n8n/informe.test.mjs` | «RF-28 · C18 · RD-informe lee el mes…» | la URL trae `mes=eq.{{ $json.mes }}` sin `-01` |
| C19 | ídem | «RF-28 · C19 · lote con salida estructurada» | `output_config` es `undefined` |
| C19 | ídem | «RF-28 · C19 · el nodo «Armar lote» pasa el schema_json…» | `output_config` es `undefined` |
| C20 | ídem | «RF-28 · C20 · narrativa del JSON o null» | devuelve el JSON crudo `{"narrativa":…}` |
| C20 | ídem | «RF-31 · C14 · narrativa del resultado o null» (ajustado) | devuelve el JSON crudo |
| C21 | ídem | «RF-28 · C21 · informe en Storage sin y con narrativa» | `falta armarMarkdown en informe.mjs` |
| C21 | ídem | «RF-28 · C21 · el nodo «Armar informe»…» | el markdown no trae «Sin narrativa este mes.» |
| C22 | `scripts/n8n/plantillas.test.ts` | «RF-28 · C22 · informe con métricas y sin narrativa» | texto con «La narrativa de este mes no está disponible…» |
| C23 | ídem | «RF-28 · C23 · estados de la caída en el informe» | 2 líneas en vez de 15 |
| C22 | ídem | «RF-29 · C16 · semana e informe» (aserción ajustada, spec §4) | falta la línea de marco honesto |

## Corrida

```
pnpm exec vitest run scripts/n8n/informe.test.mjs scripts/n8n/plantillas.test.ts \
  packages/radar-core/src/estadistica/caida-fixture.test.ts
```
10 fallidos, 16 pasados (26). Además `caida-fixture.test.ts` no carga (su caso no corre).

`pnpm typecheck`: falla en `radar-core` con un solo error, `TS2307` en `caida-fixture.test.ts` porque falta `casos.json`.
`pnpm -r` corta ahí; no toqué tests de `dashboard` ni de `backtest`.

## Sin test de vitest

| Cn | Motivo | Verificación |
|---|---|---|
| C1, C3–C13, C15, C17 | SQL; el candado del probador no deja escribir `.sql` | pgTAP `supabase/tests/00NN_radar_metricas_mensuales.test.sql` (`pnpm supabase test db`; sin Docker: NO VERIFICABLE, job `pgtap`) |
| C14 | SQL y grep | ese pgTAP y el `grep -ciE …` de la spec (debe imprimir `0`) |
| C16 | SQL y script | ese pgTAP y `node --test scripts/producto/healthchecks.check.mjs` |
| C24 | comandos | `node scripts/n8n/derivar-prd.mjs --check` y `pnpm vitest run scripts/n8n/workflows.test.mjs` (casos «RF-31 · C18», ya existen) |

## Lo que el constructor necesita saber

1. **Número de migración:** la spec supone `0029`, pero la última en la rama es `0026`. Por S1 toca `0027` (migración,
   pgTAP y la ruta del grep de C14).
2. **pgTAP** (C1, C3–C17) lo escribe el constructor, con los datos inventados de la spec §5.
3. **`casos.json`:** lista `{id, capital, resultados[], esperado}`. Debe traer la lista vacía, un caso de solo ganancias,
   `[-100,-100,-50,-50,-50]` con 5000 y `[100,-300,500,-200]` con 5000. `esperado` se compara a 1e-9: va con todos sus
   decimales, no `5.769`.
4. **Firmas:** `armarLote(filas, { system, schema, mes })` y `armarMarkdown({ mes, filas, narrativa })` (devuelve texto;
   se exporta desde `informe.mjs`).
5. **Nodos «Armar lote» y «Armar informe»:** el test ejecuta su `jsCode` pasando solo `$` (`first()` y `all()`), como
   hoy. No usar `$input`, `$json` ni `$env` en esos dos nodos.
6. `estrategia_id` ya viene como `E5`; `activo_id` y `timeframe` se muestran tal cual.

## Candado

El constructor no puede editar:
- `packages/radar-core/src/estadistica/caida-fixture.test.ts`
- `scripts/n8n/informe.test.mjs`
- `scripts/n8n/plantillas.test.ts`
