# Construcción · tarea 132 · bloque 10/10 (INT-1) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/functions/detectar/procesar.ts | M | **S2:** la combinación sale del activo del aviso. Primero se busca el activo por `instrumento_vivo = sym`, después las combinaciones `activa` de ese activo. Con 0 se marca el evento y se omite con `combinacion_inactiva`, como RF-23 C17. Con más de 1 queda error `combinacion_ambigua`: no adivino cuál toma la alerta (P1 b). Con 1, de ella salen la estrategia, el timeframe y el `alert_name` del latido (`<estrategia>_<activo>_<tf>` en minúsculas). Ya no se lee `eventos_webhook.alert_name`, porque `ingest` guarda ahí `s`. **`atr14`:** además va en el primer nivel de `input_snapshot`, que es donde lo lee `decidir_senal` (0013, RF-25 S2). Antes `posiciones.atr_entrada` quedaba nulo en el flujo real. |
| scripts/producto/gate-paso.mjs | M | **C14:** `hayPruebasN8n()` mira solo el primer nivel de `scripts/n8n/`, buscando `*.test.ts` o `*.test.mjs`. Si hay, el paso `test` suma `['pnpm','exec','vitest','run','--dir','scripts/n8n']` después de los dos comandos de RF-21 C16. |
| supabase/tests/integracion_radar.test.sql | A | pgTAP de C9, C10 y C11, con 64 aserciones dentro de `begin … rollback`. Lo escribo yo porque el candado del probador no deja escribir `.sql` (02-pruebas §Para el constructor 4). |

Sin tocar: `supabase/functions/redactar/index.ts`. Ya lleva `conObservabilidad` e `iniciarSentry('redactar')`, así que C16 se cumple sin cambiarlo. S1 (`t` en milisegundos) ya estaba hecho en `horaIso`.

## Criterios → test que lo cubre
- C1 → `supabase/functions/_integracion/flujo-senal.test.ts` › «C1 · el aviso del Pine llega a senales». En verde con `pnpm exec vitest run --dir supabase/functions` (58/58).
- C2 → idem › «C2 · tv-sim y su duplicado dejan una fila» (en verde; ya lo estaba).
- C3 → idem › «C3 · ninguna deja el latido que lee Sistema» (en verde).
- C4 → idem › «C4 · la señal de detectar arma el 🟢 de §8.3» (en verde).
- C5 → idem › «C5 · el 🟠 del guardián arma el texto de §8.3» (en verde; ya lo estaba).
- C10, contrato de `atr14` → idem › «C10 · detectar deja atr14 donde lo lee decidir_senal» (en verde).
- `supabase/functions/detectar/procesar.test.ts` (RF-23) sigue pasando sin cambios.
- C6, C8, C12, C13 → `apps/dashboard/app/radar/integracion.test.tsx`: 4/4, ya en verde por los bloques 1 a 9.
- C7: `pnpm --filter dashboard build` sale con código 0. Nombra `/radar`, `/radar/posiciones`, `/radar/journal`, `/radar/journal/contador.csv`, `/radar/metricas`, `/radar/sistema` y `/radar/parametros`, más `/backtest…`, `/entrar` y `/auth/confirmar`. El `grep -c … horaDeNuevaYork` da `1`.
- C8, parte del `grep` por rol: no imprime nada (código 1).
- C9, C10, C11 → `supabase/tests/integracion_radar.test.sql`:
  - en la nube queda **NO VERIFICABLE** con `pnpm supabase test db` (sin Docker); lo mide el job `pgtap` del PR;
  - humo propio fuera del repo: Postgres 16 desechable con pgTAP 1.3.2 y pg_cron reales, pg_net simulado (solo encola), lo mínimo de Supabase (roles, `auth`, `storage`, `realtime`, Vault sin cifrado) y las 22 migraciones más `seed.sql` sin cambios;
  - `pg_prove integracion_radar.test.sql` → **64/64 PASS**.
- C14 → `scripts/producto/gate-paso-n8n.check.mjs` › «C14 · el paso test suma scripts/n8n» → 1/1. `gate-paso.check.mjs` (RF-21) sigue en 2/2.
- C15:
  - `node scripts/producto/supabase-validar.mjs` → 0 («22 migración(es) bien formadas…»);
  - `ls supabase/migrations | cut -c1-4 | sort | uniq -d` → vacío;
  - `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'` → vacío.
- C16:
  - `vitest --dir supabase/functions` → 58/58;
  - `vitest --dir scripts/n8n` → 39/39;
  - `pnpm deno:check` → 0, y nombra los cinco `index.ts`, también `redactar`.
- `pnpm typecheck` → 0. `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/132/01-spec.md` → 0, solo con avisos de plantillas nuevas de `n8n/workflows/prd/`.

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- **Tercer cambio en `procesar.ts` (`atr14` arriba en `input_snapshot`).** La spec nombra dos cambios (S1 y S2). Este lo pide el caso «C10 · detectar deja atr14…» de 02-pruebas, y sin él C10 (6) no cumple `atr_entrada = 20` en el flujo real. Queda dentro del archivo de §4.
- **`combinacion_ambigua`:** es un motivo nuevo en `jobs_runs`, con estado `error`, para cuando un activo tiene dos combinaciones activas. Lo agregué para no tomar una al azar. Qué hacer en ese caso es P1 (b), y la decide Sergio.
- **C10 (1):** los parámetros llevan además `"clusters":{}` y `"anti_usd_largos":[]`. Sin ellos, `limite_posiciones()` rechaza la apertura del paso (6) (02-pruebas §4).
- **C10 (3):** `input_snapshot` tiene la forma real que deja `detectar` (`aviso` anidado sin `k`, `atr14` arriba, `alert_name`, `timeframe`), no el aviso plano que dice la spec (02-pruebas §4).
- **C10 (7):** las dos velas, la del aviso P y la posterior, tienen el mismo `recibido_en`, porque es la misma transacción. Por eso `velas` trae dos elementos, y el pgTAP comprueba que *contiene* la vela 2010 / 2020 / 2005 / 1980, como pide la spec («un elemento con…»).
- **C9 (d):** al lector y al usuario sin fila se les exige el código `42501`, que es lo que lanzan las cuatro RPC. La spec solo pide «error».
- **C9 va al final del archivo.** C10 (1) necesita ser la primera versión de parámetros del mes y C10 (6) cuenta una sola posición abierta. C9 usa lo que dejaron C10 y C11, más una fila en cada tabla que faltaba.

## Tests que creo mal (no los toqué: decide el aprobador)
- **`supabase/tests/0012_radar_esquema.test.sql` (bloque 1) falla 3 de 424 en la carpeta completa, y ya fallaba antes de este bloque.** Son los casos 277 y 289 («el dueño/lector ve 1 fila en prompts»: `have 2`) y el 349 («C12 · … prompts siguen igual»). La causa es que `0019_radar_redactar.sql` (bloque 7) siembra la fila del prompt `explicacion` v1, y el test cuenta todas las filas de `prompts`.
  - Mi humo con las 22 migraciones y los 24 archivos da `Files=24, Tests=1241`: solo fallan esos 3. `integracion_radar` sale 64/64.
  - El job `pgtap` del PR lo va a marcar rojo.
  - Propuesta: que esos tres casos cuenten solo la fila que inserta el propio test (por su `id`) o resten la semilla de 0019. Es un test de otro bloque y INT-1 §3 NO me impide tocarlo.

## Notas para el director (FA-128)
- `supabase/functions/detectar/deno.lock` aparece sin seguimiento: lo genera `deno check` y ya estaba antes de empezar. No es de §4 y no lo agrego.
- `alcance.mjs verificar 132` → CE2, CE3 y CE4 OK. CE1 FALLA solo por archivos de bloques anteriores que ninguna §4 nombra: `apps/dashboard/app/backtest/integracion.test.tsx`, `supabase/functions/guardian/deno.json`, `supabase/migrations/0019_radar_redactar.sql`, `0020_radar_riesgo_abierto.sql` y sus dos pgTAP. Ninguno es de este bloque.
- Siguen abiertas para Sergio las preguntas P1 a P7 de la spec. La que más pesa es P1 (a): sin `activos.instrumento_vivo` cargado, `detectar` responde `activo_desconocido` en vivo.
