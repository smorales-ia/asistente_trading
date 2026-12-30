# Spec · bloque 4/7 · informe mensual y regla de pausa (tarea 152)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-28 · C1». -->

- **Bloque:** 4/7 · **RF:** RF-28 · **Base:** no

---

<!-- 01-spec-RF-28.md -->
# Spec · tarea 152 · RF-28 · Informe mensual, `metricas_mensuales` y regla de pausa RN-46

Estado: LISTA

- **Interfaz:** transversal (Supabase y n8n de IF-02, Flujo C mensual; sin pantalla) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 4/7 (informe mensual y regla de pausa)

## 1. Objetivo
RF-28 se construye completa (estaba bloqueada en la Tanda 2). Cada mes la base calcula, por combinación, las métricas del
radar en vivo y la propuesta de pausa de RN-46; `RD-informe` pide a Claude la narrativa, guarda el informe en el bucket
`informes` y lo encola por correo, también sin narrativa. Para Sergio: un informe honesto que nunca escribe en
`combinaciones` ni en `parametros` y cuya propuesta solo informa (Spec §1.5 reglas 9 y 10).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-28** (⚠ del mapa: fila de §4.3 y fila de la guía §4.7; no chocan, manda §4.6). Listo cuando: el
  informe no escribe en `combinaciones` ni `parametros` (sin permisos); con < 8 operaciones no propone pausa por PF; la
  caída la propone sin mínimo de operaciones.
- **Spec §5.7 RN-46** (v1.2.14): pausa por combinación si PF del mes < 1,0 con ≥ 8 operaciones, o caída > 1,5 × la caída
  máxima de su corrida de diseño, umbral acotado a 3 %–8 % del capital. Caída en vivo con la misma función y el mismo
  capital base que la corrida de diseño, acumulada desde la primera operación cerrada, sin reinicio por versión de
  parámetros. 0 cerradas = `sin_datos`, 1–4 = `insuficiente`, nunca «0,0 %»; en esos estados y sin fila de diseño no hay
  propuesta y el informe lo dice.
- **Spec §4.6 bloque 5** (manda): RF-28 P1 (caída sin mínimo; 8 solo para PF), P2 (vara = caída máxima de la corrida de
  diseño de esa combinación), P3 (por combinación, propuesta por fila), P4 (contrafactuales: 25 días; vela que toca stop y
  objetivo cuenta como stop; solo informan), «no estaba preguntado» (la propuesta solo informa; frenar `detectar` es otro
  pedido), 29-dic (rama PF inalcanzable con datos reales; umbral 3 %–8 %; vara `√` pendiente; «RN-46 es un piso de
  seguridad, no un monitor; una cifra mensual mala no es un veredicto»; vara de diseño = `sin_be` con veto), P4 al
  construir (cifras contrafactuales = cotas inferiores «al menos N», empates aparte, velas con señal fuera del cálculo).
- **Spec §4.6 otras RF que asignan a RF-28:** RF-31 P1 (bucket `informes` es de RF-28), RF-31 P6 (el informe sale igual
  con las métricas y la línea «Sin narrativa este mes.»), RF-37 P3 (el cron de RF-28 se llama `refrescar_metricas` y
  escribe `jobs_runs` con ese nombre). El coordinador confirma que las specs de RF-31 y RF-37 de #152 dejan a esta RF
  «Sin narrativa este mes.» y el cron `refrescar_metricas`.
- **Spec §4.7**: fila RF-28 («toda la RF: vista, propuesta por combinación, bucket `informes`, `RD-informe` y el informe
  sin narrativa si Claude falla»); migraciones 0001–0022 no se editan; ninguna regla de trading ni parámetro cambia.
- **Spec §6.3** (vista materializada `metricas_mensuales`, refresh el día 1; `no_llenada` fuera de las métricas) · **§6.4**
  (`refrescar_metricas()`, pg_cron `0 6 1 * *`) · **§9.2** (`RD-informe` `0 7 1 * *`) · **§7.8** (Sonnet vía Batch, sin
  `temperature`, `effort: "low"`, salida estructurada `json_schema` con `additionalProperties: false`, datos escapados) ·
  **§4.2 Flujo C** · **RN-40** · **RN-32** (día 25 calendario).
- **Código medido (FA-48):** no existe `metricas_mensuales`, `refrescar_metricas`, el bucket `informes` ni el prompt
  `informe_mensual` (Grep en `supabase/`). Ya existen y se ajustan: `scripts/n8n/informe.mjs` (lote sin `output_config`,
  línea sin narrativa distinta), `n8n/workflows/pruebas/RD-informe.json` (filtra `mes=eq.AAAA-MM` contra una columna fecha;
  lee solo `system`), `scripts/n8n/plantillas.ts` `plantillaInforme` (sin métricas; texto «La narrativa de este mes no está
  disponible…»). `drawdownMaxPct(resultados, capitalInicial)` en `packages/radar-core/src/estadistica/montecarlo.ts:11`;
  la corrida de diseño usa `capital.base_usd` de `params.yaml` (`packages/backtest/src/matriz/corrida.ts:260`). La corrida
  de diseño por combinación es `periodo = 'diseno'`, `variante = 'base'` (`corrida.test.ts:56`), dentro de
  `combinaciones.backtests_ids` (`0006_combinaciones.sql:139`). `service_role` ya no tiene permisos en `combinaciones`
  (`0006…:65`) pero sí `insert` en `parametros` (`0012_radar_esquema.sql:244`). La pantalla `/radar/metricas` ya lee 11
  columnas (`apps/dashboard/lib/radar/metricas.ts:5-17`). El inventario de healthchecks ya espera el cron
  `refrescar_metricas` (`scripts/producto/healthchecks.check.mjs:65`). Precedente de copia SQL atada por fixture:
  `0014_radar_cerrar_posicion.sql:4-5` (Spec §6.4 «misma fórmula; test de igualdad»).
- **Specs hermanas:** `01-spec-RF-26.md` (#152) deja a esta RF «`no_llenada` fuera de `metricas_mensuales`» (está en el
  SÍ). `01-spec-RF-23.md` deja frenar señales con pausa a otro pedido (§4.6). Spec de la Tanda 2:
  `.fabrica/tareas/132/01-spec-RF-28.md` (bloqueada; sus definiciones de P4 son las que §4.6 aceptó).
- Pedido: sin adjuntos. Respuestas del issue: las de §4.6 y las del 29-dic-2026, aplicadas abajo.

## 3. Alcance
**SÍ**
- Función SQL `public.caida_maxima_pct(resultados numeric[], capital numeric)`, `immutable`, copia de `drawdownMaxPct` de
  radar-core, atada por un fixture común `packages/radar-core/fixtures/caida/casos.json` probado por vitest y por pgTAP.
- `metricas_mensuales` (datos materializados, una fila por combinación y mes UTC) con las 11 columnas que ya lee la
  pantalla más: `estrategia_id`, `activo_id`, `timeframe`, `operaciones_cerradas_total`, `estado_caida`
  (`sin_datos`|`insuficiente`|`medida`), `drawdown_diseno_pct`, `umbral_caida_pct`, `empates_sin_resolver`.
  - Filas: cada combinación `activa` o con alguna posición cerrada, cada mes desde el mes UTC de su `decidido_en` (o de su
    primera posición, el anterior de los dos) hasta el mes anterior al del refresco. `mes` es `date` (día 1).
  - Del mes (posiciones `cerrada` con `cerrada_en` en el mes, por `senales.combinacion_id`, sin `no_llenada`):
    `operaciones`; `profit_factor` = Σ `resultado_usd` > 0 ÷ |Σ `resultado_usd` < 0| (null sin perdedoras);
    `expectativa_r` = promedio de `r_real`; `acierto_pct` = ganadoras ÷ operaciones × 100 (null con 0).
  - Caída (RN-46): `drawdown_max_pct` = `caida_maxima_pct` de los `resultado_usd` de todas las cerradas de la combinación
    hasta el fin del mes (orden `cerrada_en`, `id`), con capital = `parametros` versión 1 `contenido.capital.base_usd`;
    null si `estado_caida` no es `medida`. `operaciones_cerradas_total` = esas cerradas.
  - Vara: `drawdown_diseno_pct` = `drawdown_max_pct` de la única fila de `backtests` con id en `backtests_ids`,
    `periodo = 'diseno'`, `variante = 'base'` (null con 0 o más de una); `umbral_caida_pct` = mín(8, máx(3, 1,5 ×
    `drawdown_diseno_pct`)).
  - `propuesta_pausa` = `estado_caida = 'medida'` y vara no nula y (PF < 1,0 con `operaciones` ≥ 8, o `drawdown_max_pct` >
    `umbral_caida_pct`). `motivo_pausa` (solo con propuesta, si no null): «PF del mes <pf> con <n> operaciones» y/o
    «Caída <c> % sobre el umbral de <u> %», unidas por « · »; `pf` con 2 decimales, % con 1, coma decimal.
  - Contrafactuales (cotas inferiores; velas = `eventos_webhook` con `symbol = activos.instrumento_vivo`, una por
    `bar_time`, sin las de `payload->>'s'` en `largo`/`corto`):
    - `ignoradas_ganadoras` (mes de `senales.creado_en`): señal `ignorada` cuya entrada se toca (largo `hi ≥ entrada`,
      corto `lo ≤ entrada`) en una vela con `bar_time` posterior al de su evento y ≤ ese + 25 días; desde la vela del
      llenado, la primera vela que toca objetivo o stop decide; objetivo = cuenta.
    - `salidas_regla_dura_al_objetivo` (mes de `cerrada_en`): cerrada por `t15`, `t25` o `ema50`; velas con `bar_time` >
      `cerrada_en` y ≤ `abierta_en` + 25 días; con `stop_actual` y `objetivo`, la primera que toca decide.
    - Una vela que toca stop y objetivo cuenta como stop y suma 1 a `empates_sin_resolver`.
  - Lectura: dueño, lector y `service_role` leen; otro `authenticated` obtiene 0 filas; `anon`, nada. Nadie escribe.
- `public.refrescar_metricas()` `security definer`, `set search_path = ''`: `jobs_runs` (`refrescar_metricas`) al empezar,
  refresca y cierra `ok`; con error, `error` con solo el SQLSTATE, sin propagar. pg_cron `refrescar_metricas`,
  `0 6 1 * *`. Sin `execute` para `anon`, `authenticated` ni `service_role`.
- `revoke insert on public.parametros from service_role` (RF-28 «sin permisos»; nada lo usa: escribe
  `nueva_version_parametros`, `security definer`).
- Bucket `informes` privado, lectura para `authenticated` con `es_lector()`, sin políticas de escritura.
- Prompt `informe_mensual` versión 1 en `prompts` (modelo `claude-sonnet-5-5`, `effort` `low`, `activo`, `schema_json`
  `{narrativa: string}` con `additionalProperties: false`).
- `RD-informe`: filtra `mes=eq.<AAAA-MM>-01`; lee `system` y `schema_json`; el lote lleva `output_config` (`effort: 'low'`,
  `json_schema`); la narrativa es el campo `narrativa` del JSON; el markdown de Storage trae la narrativa o «Sin narrativa
  este mes.», la línea de marco honesto y las métricas.
- `plantillaInforme`: título, narrativa o «Sin narrativa este mes.», tres líneas por fila y la línea de marco honesto.
  Copia transpilada en `RD-notificar.json` y `prd/` regenerado.

**NO**
- Escalar la vara por `√(operaciones en vivo ÷ de diseño)`: pendiente de Sergio (§4.6 29-dic); va a pendientes del PR.
- Que `detectar` frene las señales de una combinación con propuesta (§4.6 RF-28 «no estaba preguntado»: pedido aparte).
- Reiniciar la curva cuando Sergio acepta una pausa: la Spec no dice cómo se registra (ver P2 y §8).
- Mostrar en `/radar/metricas` las columnas nuevas o los estados (→ #152 · RF-34 · Spec §4.7 fila RF-34).
- Validar las cifras de la narrativa como RF-27: la Spec no lo pide para el informe (§8).
- Tocar `packages/radar-core/src/**` salvo el test nuevo, `apps/dashboard/**`, `.github/**`, `package.json`,
  `infra/healthchecks/checks.json` (ya trae el check) o editar las migraciones 0001–0022.
- Cambiar otros textos de `plantillas.ts` (son de RF-29) ni los demás `RD-*.json`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0029_radar_metricas_mensuales.sql` | crear | `caida_maxima_pct`, `metricas_mensuales`, `refrescar_metricas` y cron, revoke en `parametros`, bucket, prompt (número: S1) |
| `supabase/tests/0029_radar_metricas_mensuales.test.sql` | crear | pgTAP de C1, C3–C17 |
| `packages/radar-core/fixtures/caida/casos.json` | crear | casos `{id, capital, resultados[], esperado}` |
| `packages/radar-core/src/estadistica/caida-fixture.test.ts` | crear | C2 |
| `scripts/n8n/informe.mjs` | modificar | `armarLote` con `output_config`, `leerResultado` JSON, `armarMarkdown` |
| `scripts/n8n/informe.test.mjs` | modificar | C18–C21 |
| `n8n/workflows/pruebas/RD-informe.json` | modificar | tramo `<rd-puro>`, URL de métricas, lectura del prompt, nodo «Armar informe» |
| `n8n/workflows/prd/RD-informe.json` | modificar | regenerado con `node scripts/n8n/derivar-prd.mjs` |
| `scripts/n8n/plantillas.ts` | modificar | solo `plantillaInforme` |
| `scripts/n8n/plantillas.test.ts` | modificar | C22–C23; actualiza la aserción de la línea 134 |
| `n8n/workflows/pruebas/RD-notificar.json` | modificar | tramo `<rd-plantillas>` = transpilación nueva |
| `n8n/workflows/prd/RD-notificar.json` | modificar | regenerado con `derivar-prd.mjs`; parte de la vigente en `origin/dev` |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/152/` · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 `n8n/workflows/prd/RD-informe.json` y `RD-notificar.json` parten de la vigente en `dev`.

**Del cambio.** Datos inventados. En el pgTAP: activo `pruebam` con `instrumento_vivo = 'PRUEBAM'`; `parametros` versión 1
con `{"capital":{"base_usd":5000}}` y versión 2 vigente con `base_usd` 10000; combinaciones `activa` con `decidido_en =
2026-09-01` y su fila de diseño (`diseno`/`base`) en `backtests_ids` con la caída indicada. Todo `refrescar_metricas()`
corre como `postgres`.

- **C1** · Dado `packages/radar-core/fixtures/caida/casos.json` · Cuando el pgTAP evalúa `public.caida_maxima_pct` con el
  `capital` y los `resultados` de cada caso · Entonces cada resultado difiere de `esperado` en menos de 1e-9
  · **Verifica:** `supabase/tests/0029_radar_metricas_mensuales.test.sql` › «C1 · caida_maxima_pct igual a radar-core»
- **C2** · Dado el mismo fixture, con al menos estos casos: lista vacía (0), solo ganancias (0), `[-100,-100,-50,-50,-50]`
  con 5000 (7), `[100,-300,500,-200]` con 5000 (≈ 5,769) · Cuando corre vitest · Entonces `drawdownMaxPct` da `esperado`
  (diferencia < 1e-9) en cada caso · **Verifica:** `packages/radar-core/src/estadistica/caida-fixture.test.ts` › «C2 · el fixture es drawdownMaxPct»
- **C3** · Dado la base local con la migración · Cuando se leen las columnas de `public.metricas_mensuales` · Entonces trae
  las 11 de `COLUMNAS_METRICAS` (`metricas.ts:5-17`) y las 8 nuevas del SÍ, y `mes` es `date`
  · **Verifica:** pgTAP › «C3 · columnas de metricas_mensuales»
- **C4** · Dado la combinación A con cerradas en octubre 2026 (`resultado_usd`/`r_real`): 100/1,0 · −50/−0,5 · 50/0,5, una
  `no_llenada` en octubre y una cerrada en noviembre · Cuando corre `refrescar_metricas()` · Entonces la fila (A,
  2026-10-01) trae `operaciones` 3, `profit_factor` 3, `expectativa_r` ≈ 0,3333, `acierto_pct` ≈ 66,67 y la `no_llenada`
  no cuenta · **Verifica:** pgTAP › «C4 · métricas del mes sin no_llenada»
- **C5** · Dado la combinación B sin cerradas y la C con 4 cerradas en octubre de −200 cada una · Cuando se refresca ·
  Entonces (B, 2026-10-01) trae `operaciones` 0, `estado_caida = 'sin_datos'`, `drawdown_max_pct` null y `propuesta_pausa`
  false; (C, 2026-10-01) trae `'insuficiente'`, `drawdown_max_pct` null y `propuesta_pausa` false
  · **Verifica:** pgTAP › «C5 · sin_datos e insuficiente, nunca 0,0»
- **C6** · Dado la combinación D con diseño 4,5 y cerradas en octubre −100, −100, −50, −50, −50 · Cuando se refresca ·
  Entonces la fila trae `estado_caida = 'medida'`, `drawdown_max_pct` 7, `umbral_caida_pct` 6,75, `propuesta_pausa` true
  y `motivo_pausa = 'Caída 7,0 % sobre el umbral de 6,8 %'` (5 operaciones: sin mínimo, RN-46)
  · **Verifica:** pgTAP › «C6 · la caída propone sin mínimo de operaciones»
- **C7** · Dado combinaciones con diseño 1,0, 4,0 y 6,0 · Cuando se refresca · Entonces `umbral_caida_pct` es 3, 6 y 8
  · **Verifica:** pgTAP › «C7 · umbral acotado a 3 %–8 %»
- **C8** · Dado la combinación E con diseño 6,0 y en octubre +50 ×3 y luego −40 ×5 (8 operaciones), y la F con diseño 6,0 y
  +50 ×3 y −40 ×4 (7) · Cuando se refresca · Entonces E trae `profit_factor` 0,75, `propuesta_pausa` true y
  `motivo_pausa = 'PF del mes 0,75 con 8 operaciones'`; F trae `propuesta_pausa` false y `motivo_pausa` null
  · **Verifica:** pgTAP › «C8 · la rama PF exige 8 operaciones»
- **C9** · Dado la combinación G sin fila de diseño en `backtests_ids` y 5 cerradas de −200 en octubre · Cuando se refresca
  · Entonces `drawdown_max_pct` 20, `drawdown_diseno_pct` y `umbral_caida_pct` null y `propuesta_pausa` false
  · **Verifica:** pgTAP › «C9 · sin fila de diseño no hay propuesta»
- **C10** · Dado la combinación H con cerradas −150, −150 en septiembre y −50 ×3 en octubre, y `parametros` versión 2
  vigente con capital 10000 · Cuando se refresca · Entonces (H, 2026-09-01) es `insuficiente` y (H, 2026-10-01) trae
  `operaciones_cerradas_total` 5 y `drawdown_max_pct` 9 (capital de la versión 1, sin reinicio)
  · **Verifica:** pgTAP › «C10 · caída acumulada, capital de diseño, sin reinicio»
- **C11** · Dado tres señales `ignorada` largo de la combinación A (entrada 100, stop 90, objetivo 120) con eventos del
  2026-10-05 y velas de `PRUEBAM`: (1) 10-06 `ninguna` hi 101 lo 95, 10-07 `largo` hi 130 lo 80, 10-08 `ninguna` hi 121 lo
  96; (2) llenado y luego una vela hi 125 lo 85; (3) llenado y objetivo recién el día 26 · Cuando se refresca · Entonces
  (A, 2026-10-01) trae `ignoradas_ganadoras` 1 y `empates_sin_resolver` ≥ 1 por la (2)
  · **Verifica:** pgTAP › «C11 · ignoradas que ganaron, cota inferior»
- **C12** · Dado dos posiciones largo de la combinación B abiertas el 2026-10-01 (stop_actual 90, objetivo 120), una cerrada
  `t15` y otra `stop` el 2026-10-16, y una vela `ninguna` del 2026-10-20 con hi 121 lo 95 · Cuando se refresca · Entonces
  (B, 2026-10-01) trae `salidas_regla_dura_al_objetivo` 1 · **Verifica:** pgTAP › «C12 · salidas por regla dura»
- **C13** · Dado filas en la vista · Cuando leen el dueño, el lector, un `authenticated` sin fila en `usuarios` y
  `service_role` · Entonces el dueño, el lector y `service_role` cuentan > 0 filas, el ajeno 0, y
  `has_table_privilege('anon', 'public.metricas_mensuales', 'select')` es false
  · **Verifica:** pgTAP › «C13 · solo dueño, lector y service_role leen»
- **C14** · Dado la migración aplicada · Cuando se consultan privilegios · Entonces `has_table_privilege` da false para
  `insert`, `update` y `delete` de `anon`, `authenticated` y `service_role` en `metricas_mensuales`, y de `service_role` en
  `combinaciones` y `parametros`; y
  `grep -ciE "(insert into|update|delete from) +public\.(combinaciones|parametros)" supabase/migrations/0029_radar_metricas_mensuales.sql`
  imprime `0` · **Verifica:** pgTAP › «C14 · el informe no escribe en combinaciones ni parametros» y ese comando
- **C15** · Dado (A, 2026-10-01) con `operaciones` 3 · Cuando se inserta otra cerrada de A en octubre, se lee, y luego
  corre `select public.refrescar_metricas()` · Entonces antes del refresco sigue 3 y después 4, y `jobs_runs` tiene una fila
  `job = 'refrescar_metricas'`, `estado = 'ok'`, `fin` no nulo · **Verifica:** pgTAP › «C15 · refresco materializado con jobs_runs»
- **C16** · Dado la migración · Cuando se inspecciona `refrescar_metricas` · Entonces es `security definer` con
  `search_path=""`, `anon`, `authenticated` y `service_role` no la ejecutan, y `cron.job` trae `jobname =
  'refrescar_metricas'` con `schedule = '0 6 1 * *'`; y `node --test scripts/producto/healthchecks.check.mjs` termina con 0
  · **Verifica:** pgTAP › «C16 · seguridad y cron de refrescar_metricas» y ese comando
- **C17** · Dado la migración · Cuando se consulta `storage.buckets`, sus políticas y `prompts` · Entonces `informes` existe
  con `public = false`, hay política `select` para `authenticated` con `es_lector()` y ninguna de escritura; y hay una
  fila `prompts` `nombre = 'informe_mensual'`, `version = 1`, `modelo = 'claude-sonnet-5-5'`, `effort = 'low'`, `activo`,
  `schema_json -> 'additionalProperties' = 'false'` y `system` con «piso de seguridad, no un monitor»
  · **Verifica:** pgTAP › «C17 · bucket informes y prompt del informe»
- **C18** · Dado `n8n/workflows/pruebas/RD-informe.json` · Cuando se lee · Entonces el nodo «Leer métricas» usa
  `mes=eq.{{ $json.mes }}-01`, «Leer instrucciones» pide `system` y `schema_json`, y ninguna URL nombra
  `/rest/v1/combinaciones` ni `/rest/v1/parametros` · **Verifica:** `scripts/n8n/informe.test.mjs` › «RF-28 · C18 · RD-informe lee el mes y no toca combinaciones ni parametros»
- **C19** · Dado filas y `{ system, schema, mes: '2026-10' }` · Cuando `armarLote` · Entonces `params` trae `model:
  'claude-sonnet-5-5'`, `output_config: { effort: 'low', format: { type: 'json_schema', schema } }`, mensaje
  `JSON.stringify(filas)` y no trae `temperature` · **Verifica:** `scripts/n8n/informe.test.mjs` › «RF-28 · C19 · lote con salida estructurada»
- **C20** · Dado un JSONL `succeeded` cuyo texto es `{"narrativa":"Texto de prueba"}`, otro con texto no JSON y otro
  `errored` · Cuando `leerResultado` · Entonces da «Texto de prueba», `null` y `null`
  · **Verifica:** `scripts/n8n/informe.test.mjs` › «RF-28 · C20 · narrativa del JSON o null»
- **C21** · Dado `armarMarkdown({ mes: '2026-10', filas, narrativa: null })` y con `narrativa: 'Texto de prueba'` ·
  Entonces el primero contiene la línea «Sin narrativa este mes.», los dos contienen «RN-46 es un piso de seguridad, no un
  monitor; una cifra mensual mala no es un veredicto.» y `## Métricas` con las filas; y el tramo `<rd-puro>` del JSON es
  idéntico al módulo (`scripts/n8n/workflows.test.mjs` › «RF-31 · C18 · el bloque rd-puro…» pasa)
  · **Verifica:** `scripts/n8n/informe.test.mjs` › «RF-28 · C21 · informe en Storage sin y con narrativa»
- **C22** · Dado `plantillaInforme({ mes: '2026-10', narrativa: null, metricas: [fila] })` con `fila` = E5 · pruebam · 1d,
  `operaciones` 5, `profit_factor` null, `drawdown_max_pct` 7, `estado_caida` `medida`, `expectativa_r` −0,7,
  `acierto_pct` 0, `ignoradas_ganadoras` 1, `salidas_regla_dura_al_objetivo` 0, `empates_sin_resolver` 2,
  `propuesta_pausa` true, `motivo_pausa` 'Caída 7,0 % sobre el umbral de 6,8 %' · Entonces `texto` es exactamente:
  ```
  RADAR · Informe mensual · octubre 2026
  Sin narrativa este mes.
  E5 · pruebam · 1d · 5 operaciones · PF — · caída 7,0 % · expectativa -0,70R · acierto 0,0 %
  Ignoradas que ganaron: al menos 1 · Salidas por regla dura que habrían llegado al objetivo: al menos 0 · Empates sin resolver: 2
  Pausa propuesta: Caída 7,0 % sobre el umbral de 6,8 %
  RN-46 es un piso de seguridad, no un monitor; una cifra mensual mala no es un veredicto.
  ```
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «RF-28 · C22 · informe con métricas y sin narrativa»
- **C23** · Dado filas con `estado_caida` `sin_datos`, `insuficiente` (`operaciones_cerradas_total` 3), `medida` sin
  propuesta y `medida` con `drawdown_diseno_pct` null · Cuando `plantillaInforme` · Entonces sus líneas de caída y pausa
  dicen «caída sin datos» / «Sin propuesta de pausa: caída sin datos», «caída insuficiente» / «Sin propuesta de pausa: caída
  insuficiente (3 operaciones cerradas)», «Sin propuesta de pausa» y «Sin propuesta de pausa: falta la corrida de diseño de
  referencia»; ningún texto contiene «0,0 %» en la caída de los dos primeros, ni `undefined`, `null` o `NaN`
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «RF-28 · C23 · estados de la caída en el informe»
- **C24** · Dado la rama · Cuando corren `node scripts/n8n/derivar-prd.mjs --check` y
  `pnpm vitest run scripts/n8n/workflows.test.mjs` · Entonces los dos terminan con 0 (prd al día y el tramo
  `<rd-plantillas>` de `RD-notificar.json` igual a la transpilación de `plantillas.ts`)
  · **Verifica:** esos comandos, con esa salida.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo suben `supabase/migrations/0029_radar_metricas_mensuales.sql`
  (`riesgo.reglas_proyecto`, skill `plataforma-datos`) y `n8n/workflows/prd/RD-informe.json` / `RD-notificar.json`
  (`n8n/workflows/prd/**`). `packages/radar-core/**` (solo un test y un fixture) y `scripts/n8n/**` son bajos o medios.
- **Escritura irreversible:** al llegar a `dev`, `supabase-deploy.yml` aplica la migración en `iapro-dev`: crea la vista,
  el bucket, el prompt, el cron mensual y quita `insert` en `parametros` a `service_role`. No borra datos. El JSON de
  `prd/` llega a n8n-prd solo por Actions al llegar a `main` y con `N8N_PRD_APLICAR_HABILITADO=true`; la copia del repo
  puede estar atrasada respecto de producción (aviso CE4, a «Pendientes» del PR). Ningún test llama a Claude, n8n,
  Resend ni a un proyecto remoto (RT-08).
- **S1** · Número `0029`, suponiendo que los bloques 1–3 usan 0023–0028. El constructor usa el siguiente libre
  (`supabase-validar.mjs:42`), renombra migración y pgTAP con el sufijo `_radar_metricas_mensuales`, corrige C14 y lo anota.
- **S2** · «La misma función» de RN-46 en una vista SQL = copia `caida_maxima_pct` atada a `drawdownMaxPct` por el
  fixture (C1, C2), como Spec §6.4 permite para `cerrar_posicion`. Fuente: §6.3 (vista materializada), §6.4.
- **S3** · Capital base = `parametros` versión 1 (copia exacta de `params.yaml`, §6.3; RF-20 de #152), que es el
  `capital.base_usd` de la corrida de diseño (`corrida.ts:260`). Sin ese dato, `drawdown_max_pct` null y sin propuesta.
- **S4** · Ventanas contrafactuales: la de la ignorada cuenta 25 días calendario desde la vela de la señal; la de la
  regla dura, desde `abierta_en` (spec 132 P4 aceptada en §4.6 RF-28 P4; RN-32). El stop de la regla dura es `stop_actual`.
- **S5** · Meses en UTC (Spec §6 convenciones); `mes` = día 1, como lo lee la pantalla (`metricas.ts:56-61`).
- **S6** · Textos del informe que §8.3 no trae literales (C6, C8, C22, C23) siguen las palabras de RN-46 y §4.6 («caída»,
  «sin datos», «insuficiente», «al menos N», «empates»); la línea de marco honesto es literal de §4.6. Ver P1.
- **S7** · Lectura por roles: la vista materializada no admite RLS; el constructor la filtra (p. ej. datos en una
  relación sin `grant` y `metricas_mensuales` con `es_lector()` o `service_role`). C13 fija el resultado, no el cómo.

## 7. Preguntas abiertas
- P1 · ¿Confirmas los textos del informe y de `motivo_pausa` de C6, C8, C22 y C23? · **Bloquea:** no · **Se resuelve
  con:** respuesta de Sergio (precedente: §4.6 RF-29 P1 aceptó los textos propuestos).
- P2 · RN-46 dice que la curva se reinicia «cuando Sergio acepta una pausa y la combinación vuelve con otra regla», pero
  la Spec no dice dónde queda esa aceptación: aquí la curva va por `combinacion_id` y no se reinicia · **Bloquea:** no ·
  **Se resuelve con:** Spec §5.7 RN-46 y el pedido aparte de §4.6 RF-28 («que detectar las frene sola»).
- P3 · «En esos dos estados y cuando falta la fila de diseño no hay propuesta» se aplica también a la rama PF (C9). Es
  inalcanzable en la práctica (§4.6 29-dic) · **Bloquea:** no · **Se resuelve con:** Spec §5.7 RN-46.
- P4 · Sacar las velas con señal puede hacer que una cifra contrafactual cuente un objetivo tras un stop no visto: la
  «cota inferior» no es estricta en ese caso · **Bloquea:** no · **Se resuelve con:** Spec §4.6 RF-28 P4 al construir.

## 8. Fuera de la Spec
- Escalar la vara por la raíz de las operaciones (pendiente del PR, según el issue).
- Registrar la aceptación de una pausa y frenar `detectar` (pedido aparte, §4.6).
- Validar las cifras de la narrativa del informe contra la vista (RN-40 lo pide solo para `redactar`).
