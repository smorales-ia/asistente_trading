# Construcción · tarea 152 · bloque 4/7 (RF-28) · vuelta 2
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| (ninguno de código) | — | El único pendiente del aprobador es un test del candado (`caida-fixture.test.ts`), que ya corrigió el probador-rojo en d29e4a4 (`esperado: 5.769` → `5.882`). El aprobador dice «el constructor no toca código en esta vuelta». Los archivos de la vuelta 1 (migración 0027, pgTAP, `casos.json`, `informe.mjs`, `plantillas.ts`, `RD-informe.json` y `RD-notificar.json` de pruebas y prd) siguen igual. |

## Criterios → test que lo cubre
- C1 → pgTAP «C1 · caida_maxima_pct igual a radar-core» (sin cambios; ya traía 5.882352941176471).
- C2 → `packages/radar-core/src/estadistica/caida-fixture.test.ts` › «RF-28 · C2 · el fixture es drawdownMaxPct»: **verde** ahora.
- C3–C17 → pgTAP `supabase/tests/0027_radar_metricas_mensuales.test.sql` (sin cambios; NO VERIFICABLE en la nube, lo mide el job `pgtap`).
- C14 (grep), C16 (script) → igual que la vuelta 1.
- C18–C21 → `scripts/n8n/informe.test.mjs`: verde.
- C22–C23 → `scripts/n8n/plantillas.test.ts`: verde.
- C24 → `node scripts/n8n/derivar-prd.mjs --check`: «OK · 5 workflows iguales»; `scripts/n8n/workflows.test.mjs` verde.
- Corrida: `pnpm exec vitest run packages/radar-core/src/estadistica scripts/n8n` → 14 archivos, 67/67 pasan. `pnpm typecheck` sale 0.
- `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/152/01-spec.md` → sale 0 («OK · 3 plantilla(s) sin borrados fuera de alcance»; avisos de líneas cambiadas en `prd/RD-informe.json`, `prd/RD-notificar.json` y `prd/RD-watchdog.json`: son las que piden este bloque y los anteriores, y el aviso de copia de producción va a «Pendientes» del PR).

## Pendientes del aprobador (vuelta 1 → 2)
- [probador-rojo] `caida-fixture.test.ts:12`, 5.769 → 5.882: atendido por el probador-rojo (d29e4a4); verificado en verde con la corrida de arriba. El paso `test` del gate lo vuelve a medir la etapa 4.

## Desvíos
- Ninguno nuevo. Los de la vuelta 1 siguen (S1 número 0027, datos de C11/C12, vista `security_barrier`, etc.).
- El texto «≈ 5,769» de C2 en `01-spec.md` sigue con el número viejo; manda la parte normativa (diferencia < 1e-9 con `drawdownMaxPct`). No lo toco (la spec es del redactor).

## Tests que creo mal
- Ninguno.

## Notas para el director (fuera de alcance, FA-128)
- Las de la vuelta 1 siguen: un vitest que ate los `id` de `fixtures/caida/casos.json` con el pgTAP de 0027 y otro que ate el `hash` del prompt `informe_mensual`.
- `supabase/functions/detectar/deno.lock` sigue sin seguimiento en la rama; no es de este bloque y no lo toqué.
