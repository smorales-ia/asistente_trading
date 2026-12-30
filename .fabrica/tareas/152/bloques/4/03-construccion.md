# Construcción · tarea 152 · bloque 4/7 (RF-28) · vuelta 3
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| `supabase/migrations/0027_radar_metricas_mensuales.sql` | M | Pendiente [rev-ux]. En el `system` del prompt `informe_mensual` (línea 375), «Reglas de las cifras: cita solo cifras que estén en el JSON, copiadas tal cual, con coma decimal. No calcules ni agregues otras cifras.» pasa a «Reglas de las cifras: cita solo cifras que estén en el JSON, con coma decimal: profit_factor y expectativa_r redondeadas a 2 decimales; acierto_pct, drawdown_max_pct, drawdown_diseno_pct y umbral_caida_pct a 1 decimal. No calcules ni agregues otras cifras.» El resto del texto queda igual (también «RN-46 es un piso de seguridad, no un monitor», C17). El `hash` de la línea 383 pasa de `1a38d9df…cbfd` a `14ebbf9ce088b590407decf22c74a7a975bf561c7940cdd07b3430a9d2238d42`. La migración no está en `origin/dev`, así que se puede editar. |

## Criterios → test que lo cubre
- C1, C3–C17 → pgTAP `supabase/tests/0027_radar_metricas_mensuales.test.sql`, sin cambios. C17 solo pide que `hash` cumpla `^[0-9a-f]{64}$` (línea 360), y el valor nuevo lo cumple. NO VERIFICABLE en la nube: lo mide el job `pgtap`.
- C2 → `packages/radar-core/src/estadistica/caida-fixture.test.ts`: verde.
- C14 (grep de la spec, con ruta `0027`) → imprime `0`.
- C16 → `node --test scripts/producto/healthchecks.check.mjs`: 4 pasan, 0 fallan.
- C18–C21 → `scripts/n8n/informe.test.mjs`: verde.
- C22–C23 → `scripts/n8n/plantillas.test.ts`: verde.
- C24 → `scripts/n8n/workflows.test.mjs`: verde (no se tocó ningún JSON de n8n).
- Corrida: `pnpm exec vitest run packages/radar-core/src/estadistica scripts/n8n` da 14 archivos y 67/67 pasan. `pnpm typecheck` sale 0.
- `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/152/01-spec.md` sale 0 («OK · 3 plantilla(s) sin borrados fuera de alcance»). Los avisos de `prd/RD-informe.json`, `prd/RD-notificar.json` y `prd/RD-watchdog.json` son los mismos de la vuelta 2: este bloque no los tocó.

## Pendientes del aprobador (vuelta 2 → 3)
- [rev-ux] `0027…sql:375` + hash de la `:383`: atendido como lo pide el aprobador. Verificaciones:
  - `grep -c 'redondeadas a 2 decimales' supabase/migrations/0027_radar_metricas_mensuales.sql` imprime `1`.
  - `grep -c 'copiadas tal cual' …0027…sql` imprime `0`.
  - `grep -c 'piso de seguridad, no un monitor' …0027…sql` imprime `1`.
  - Un script (`node --experimental-strip-types`) importa `canonicalHash` de `packages/radar-core/src/hash/canonical.ts` y calcula el hash sobre `{ nombre: 'informe_mensual', version: 1, system, schema_json, modelo: 'claude-sonnet-5-5', effort: 'low' }`. `system` es el texto entre `$sistema$` y `schema_json` es el JSON entre `$esquema$`, ya parseado. El script vive en el scratchpad, fuera del repo. Antes del cambio dio `1a38d9df…cbfd`, el mismo valor que tenía el archivo (con eso se confirma el método). Después del cambio da `14ebbf9c…8d42`, que es lo que hoy dice la línea 383 (IGUAL).

## Desvíos
- En la carpeta de la tarea hay archivos sin seguimiento que están bajo candado. No van en mi entrega y el director no los sube: `.fabrica/tareas/152/.gate-logs/{brain:check,build,deno:check,install,lint,portabilidad:check,spec:check,test,test:hooks,typecheck}.log`. Ya estaban al empezar esta vuelta (los dejó el gate de la vuelta 2, 01:13), y no los creé ni los toqué.

## Tests que creo mal
- Ninguno.

## Notas para el director (fuera de alcance, FA-128)
- Siguen las de las vueltas anteriores. Faltaría un vitest que ate el `hash` del prompt `informe_mensual` con su texto, para que un cambio al texto sin recalcular el hash no pase sin aviso. Hoy el pgTAP solo mira el formato, y el chequeo de esta vuelta fue a mano.
- `supabase/functions/detectar/deno.lock` sigue sin seguimiento en la rama. No es de este bloque y no lo toqué.
