# Construcción · tarea 152 · bloque 4/7 (RF-28) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/migrations/0027_radar_metricas_mensuales.sql | A | `caida_maxima_pct` (copia de `drawdownMaxPct`), `metricas_desenlace` (contrafactual), vista materializada `metricas_mensuales_datos` (sin permisos) + vista `metricas_mensuales` (lee dueño, lector y service role), `refrescar_metricas()` con `jobs_runs` y cron `0 6 1 * *`, `revoke insert` en `parametros` a `service_role`, bucket `informes`, prompt `informe_mensual` v1. Número 0027 por S1 (la última era 0026). |
| supabase/tests/0027_radar_metricas_mensuales.test.sql | A | pgTAP de C1, C3–C17 (plan 111) |
| packages/radar-core/fixtures/caida/casos.json | A | 7 casos `{id, capital, resultados, esperado}`; los mismos repite el pgTAP de C1 |
| scripts/n8n/informe.mjs | M | `armarLote` con `output_config` (`effort: 'low'`, `json_schema`), `leerResultado` lee `narrativa` del JSON, `armarMarkdown` nuevo |
| n8n/workflows/pruebas/RD-informe.json | M | tramo `<rd-puro>` igual al módulo en los 4 nodos; «Leer métricas» con `mes=eq.{{ $json.mes }}-01`; «Leer instrucciones» pide `system,schema_json`; «Armar lote» exige `schema_json`; «Armar informe» usa `armarMarkdown` |
| n8n/workflows/prd/RD-informe.json | M | regenerado con `node scripts/n8n/derivar-prd.mjs` |
| scripts/n8n/plantillas.ts | M | solo `plantillaInforme` (y sus ayudantes): narrativa o «Sin narrativa este mes.», tres líneas por fila, marco honesto |
| n8n/workflows/pruebas/RD-notificar.json | M | tramo `<rd-plantillas>`: solo el trozo de `plantillaInforme` reemplazado por la transpilación nueva |
| n8n/workflows/prd/RD-notificar.json | M | regenerado con `derivar-prd.mjs` |

## Criterios → test que lo cubre
- C1 → pgTAP «C1 · caida_maxima_pct igual a radar-core» (7 casos del fixture + immutable).
- C2 → `packages/radar-core/src/estadistica/caida-fixture.test.ts` › «RF-28 · C2 · el fixture es drawdownMaxPct»: **rojo**, ver «Tests que creo mal».
- C3–C17 → pgTAP `supabase/tests/0027_radar_metricas_mensuales.test.sql` › «C3 · …» a «C17 · …». NO VERIFICABLE en la nube (sin Docker); lo mide el job `pgtap`. Humo en Postgres 16 del sistema con stubs de Supabase (auth, storage, cron, net, vault, roles con los permisos por defecto de Supabase) y de pgTAP: **111/111**, con las cifras de cada fila revisadas a mano.
- C14 (grep) → `grep -ciE "(insert into|update|delete from) +public\.(combinaciones|parametros)" supabase/migrations/0027_radar_metricas_mensuales.sql` imprime `0`.
- C16 (script) → `node --test scripts/producto/healthchecks.check.mjs`: 4/4.
- C18–C21 → `scripts/n8n/informe.test.mjs`: verde (incluye los dos casos que corren el `jsCode` de «Armar lote» y «Armar informe»).
- C22–C23 → `scripts/n8n/plantillas.test.ts`: verde (también «RF-29 · C16» ajustado).
- C24 → `node scripts/n8n/derivar-prd.mjs --check` (OK, 5 iguales) y `pnpm exec vitest run scripts/n8n/workflows.test.mjs` (verde: `<rd-puro>` y `<rd-plantillas>` idénticos).
- Corrida: `pnpm exec vitest run scripts/n8n packages/radar-core/src/estadistica` → 66 pasan, 1 falla (C2). `pnpm typecheck` verde. `pnpm brain:check` 0 errores. `supabase-validar.mjs` OK (27 migraciones). Los vitest que leen migraciones (`parametros-v1`, `estrategias`, `subir`, `redactar`) siguen verdes.
- `base-vigente.mjs revisar --spec`: sale 0, pero mira solo lo commiteado (`<base>...HEAD`); hay que repetirlo después del commit del director. El único cambio de `prd/RD-notificar.json` es la línea del `jsCode` (el tramo de `plantillaInforme`).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- **S1:** migración y pgTAP con número 0027 (no 0029); el grep de C14 usa esa ruta.
- **Datos de C11 y C12 en el pgTAP:** las tres ignoradas de A tienen su evento el 10-05, el 10-12 y el 10-15 (no las tres el 10-05): las tres comparten las velas de PRUEBAM y, con el mismo día, la vela que gana la (1) también decidiría la (2). C12 usa la combinación K sobre `pruebak` (PRUEBAK), porque C5 pide B sin cerradas y la vela de C12 en PRUEBAM tocaría el objetivo de la (3) de C11. Lo que miden los criterios no cambia.
- **Lectura por roles (S7):** la materializada no tiene permisos para nadie; `metricas_mensuales` es una vista `security_barrier` con los permisos de su dueño, filtrada por `current_user = 'service_role' or public.es_lector()`. El linter de Supabase la marcará como «security definer view»: es a propósito (una materializada no admite RLS) y el filtro está en la vista.
- **Propuesta sin capital:** además de lo que dice el SÍ, la propuesta exige `drawdown_max_pct` no nulo (S3: sin capital de la versión 1 no hay cifra ni propuesta).
- **Lote sin `schema_json`:** «Armar lote» no llama a Claude si el prompt no trae `schema_json` (Spec §7.8 pide salida estructurada); el informe sale igual, sin narrativa. `armarLote` sin `schema` deja solo `output_config.effort`.
- **Singular en el informe:** «1 operación» y «(1 operación cerrada)» en vez de «1 operaciones»; con cualquier otro número, el texto literal de C22/C23.
- **Markdown de Storage:** las métricas van como JSON dentro de un bloque ```` ```json ````.
- **Prompt `informe_mensual`:** `hash` = `canonicalHash` de sus seis campos, como `explicacion` (0019); ningún test lo ata todavía (ver Notas).
- **pgTAP:** desactiva `backtests_clasificar` solo mientras inserta las corridas de diseño (no importa su clasificación y el trigger exige criterios vigentes); queda dentro de la transacción que se deshace.

## Tests que creo mal (no los toqué: decide el aprobador)
- `packages/radar-core/src/estadistica/caida-fixture.test.ts` › «RF-28 · C2 · el fixture es drawdownMaxPct»: pide que el caso `[100,-300,500,-200]` con 5000 valga ≈ 5,769 (a 3 decimales) **y** que sea igual a `drawdownMaxPct` (< 1e-9). Las dos cosas no pueden ser verdad a la vez: `drawdownMaxPct` da **5,88235…** (pico 5100 tras +100, cae a 4800: 300 ÷ 5100 × 100). 5,769 sería 300 ÷ 5200: el número de la spec (C2) está mal calculado. El fixture trae el valor correcto (5.882352941176471), que también usa el pgTAP de C1. Propongo cambiar `esperado: 5.769` por `5.882` en `MINIMOS` (y en el texto de C2 de la spec).

## Notas para el director (fuera de alcance, FA-128)
- Un vitest que compruebe que el pgTAP de 0027 trae cada `id` de `fixtures/caida/casos.json` (como `packages/backtest/src/cierre-fixture.test.ts` hace con 0014) y otro que ate el `hash` del prompt `informe_mensual` cerrarían el lazo; la §4 no los incluye.
- `supabase/functions/detectar/deno.lock` aparece sin seguimiento en la rama; no es de este bloque y no lo toqué.
