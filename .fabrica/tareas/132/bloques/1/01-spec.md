# Spec · bloque 1/10 · esquema del radar, RLS, RPC, Realtime (tarea 132)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-20 · C1». -->

- **Bloque:** 1/10 · **RF:** RF-20, RF-25, RF-26 · **Base:** sí

---

<!-- 01-spec-RF-20.md -->
# Spec · tarea 132 · RF-20 · Esquema del radar (tablas, RLS, Realtime privado)

Estado: LISTA

- **Interfaz:** IF-02 (transversal: base de datos) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 1/10 (esquema del radar, RLS, RPC, Realtime; base)

## 1. Objetivo
Crear en Postgres las tablas del radar de la Spec §6.3, con RLS en todas, lectura solo para dueño y lector y
ninguna vía de escritura para `authenticated`, más Realtime privado en `senales` y `posiciones`. Es la base sobre
la que el resto de la tanda (RPC, Edge Functions, n8n y pantallas IF-02) escribe y lee; aquí no se decide nada.

## 2. Contexto (fuentes)
- RF-20 (Spec §4.3): tablas, RLS en todas, RPC `security definer`, Realtime privado; «Listo cuando» = pgTAP (ajeno no
  lee, dueño lee, nadie escribe salvo RPC o service role, `UPDATE` directo a `senales` desde `authenticated` falla).
- Spec §6 (convenciones: español, `snake_case`, UTC `timestamptz`, claves `uuid`, `creado_en` `now()`, RLS en todas).
- Spec §6.1 (`es_dueno()`, `es_lector()`, Realtime con política en `realtime.messages`) · RNF-04.
- Spec §6.3 (columnas y reglas de cada tabla del radar) · Spec §6.4 (las RPC que escriben estas tablas).
- Spec §4.5 y la tabla de bloques de la recepción de esta tanda (bloque 1 = RF-20, RF-25, RF-26; RF-36 entero en el bloque 8).
- Spec §1.5 regla 7 (toda señal queda en el journal) y regla 10 (la base es el cerebro).
- Skill `plataforma-datos` §Cómo se escribe (RLS, `search_path` fijo, nunca `UPDATE` directo a `senales`,
  `posiciones`, `parametros`, `prompts`; `parametros` y `prompts` solo-agregar; un pgTAP por tabla) y §Nunca en tests.
- Precedente en el código: `supabase/migrations/0001_base.sql` (`es_dueno()`/`es_lector()`, política `<tabla>_leer`),
  `supabase/migrations/0006_combinaciones.sql` (revoca escritura también al service role; la RPC dueña `postgres` escribe),
  `supabase/tests/0007_datos_mercado.test.sql` (sesión simulada con `request.jwt.claims`).
- `docs/brain/supabase.md` (pgTAP corre en el CI, job `pgtap` de `supabase-test.yml`; en la nube no hay Docker).
- ADR-004 (solo `dev` y prd). RN-43 tiene ⚠ en el mapa, pero no toca esta RF (la usan RF-28 y RF-36).
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- Una migración nueva con las 12 tablas de §6.3: `eventos_webhook`, `senales`, `posiciones`, `evaluaciones_guardian`,
  `parametros`, `parametros_semana`, `eventos_macro`, `notificaciones`, `jobs_runs`, `alertas_tv`, `prompts` y
  `notas_journal`, cada una con las columnas que §6.3 le lista (S1 para `notas_journal`).
- Claves, tipos y valores por defecto según §6 y §6.3: clave primaria en todas, `id uuid` con valor por defecto donde §6.3
  lista `id`, `parametros.version` entera con secuencia (`serial`), fechas en `timestamptz`, `jsonb` y `jsonb[]` donde §6.3
  lo dice, `creado_en` con `now()`.
- Los conjuntos cerrados de §6.3 (valores entre llaves) como `check`.
- Los `UNIQUE` de §6.3: `eventos_webhook (alert_name, symbol, bar_time)`, `senales.evento_id`, `eventos_macro (fecha_utc,
  evento)`, `evaluaciones_guardian (posicion_id, dia)`.
- Claves foráneas de las columnas que nombran otra tabla (S2).
- RLS activa en las 12; una sola política por tabla, `select` para `authenticated` con `es_lector()`; `anon` sin permisos;
  `authenticated` solo `SELECT`.
- Solo-agregar para `senales`, `posiciones`, `parametros` y `prompts`: ni `authenticated` ni `service_role` hacen `UPDATE`
  ni `DELETE` directo (los cambios de estado los harán las RPC `security definer` de otras RF, S3).
- `service_role` inserta en `eventos_webhook` y en `senales`, también una señal `rechazada` (lo usan `ingest` y `detectar`,
  RF-21 y RF-23; §6.3 «las rechazadas también se guardan»).
- Realtime: `senales` y `posiciones` en la publicación `supabase_realtime` y una política en `realtime.messages` que deja leer
  a `authenticated` con `es_lector()`.
- Toda función que cree esta migración (si crea alguna) es `security definer` con `set search_path = ''`.
- No se modifica ni borra ninguna migración existente.
- Su pgTAP co-ubicado en `supabase/tests/`.

**NO**
- Las RPC `decidir_senal()`, `vencer_senales()` y el trigger `limite_posiciones()` (→ RF-25, bloque 1 de esta tanda · Spec §4.3, §6.4).
- La RPC `cerrar_posicion()`, el cálculo de R en radar-core y la vista `journal` (→ RF-26, bloque 1 · Spec §4.3, §6.4).
- La RPC `nueva_version_parametros()` y la regla «una por mes» (→ RF-36, bloque 8 · Spec §4.3, §6.4).
- La RPC `mover_stop()` y la tabla `violaciones` (Spec §6.4; sin RF ni tabla en §6.3: ver §8).
- El trigger de `eventos_webhook` que llama a `detectar` por `pg_net` y los secretos en Vault (→ RF-22, bloque 2 · Spec §4.3, §6.1).
- El trigger de `notificaciones` hacia n8n y la lógica de reintentos (→ RF-29, bloque 4 · Spec §4.3).
- `lanzar_guardian()` y su pg_cron (→ RF-24, bloque 3 · Spec §6.4); `metricas_mensuales` y `refrescar_metricas()` (→ RF-28, bloque 5 · Spec §6.3, §6.4).
- La vista `riesgo_abierto` (→ RF-33, bloque 8 · Spec §6.3, §8.3).
- Semilla de `parametros` o `prompts` en `supabase/seed.sql`, y filas de prueba fuera del pgTAP.
- Tocar migraciones ya existentes (`0001` a `0011`) o la tabla `combinaciones`.
- Tipos TypeScript generados, cliente de Supabase en la app o canal Realtime del lado del cliente (`private: true` lo pone RF-32).
- Actualizar `docs/brain/supabase.md` o cualquier archivo de `docs/`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0012_radar_esquema.sql` | crear | las 12 tablas, `check`, `UNIQUE`, claves foráneas, RLS, políticas, permisos, publicación Realtime y política en `realtime.messages` |
| `supabase/tests/0012_radar_esquema.test.sql` | crear | pgTAP de C1..C15 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Los pgTAP corren con `pnpm supabase test db` contra la base local (migraciones + semilla), dentro de
`begin … rollback`; en la nube de la fábrica no hay Docker y quedan NO VERIFICABLE en la sesión: los mide el job `pgtap` de
`.github/workflows/supabase-test.yml` en el PR. Sin pantalla ni mutación desde la UI: no aplica Regla D ni el mensaje
canónico; el camino de error es el rechazo de Postgres (C10, C11, C12).
- **C1** · Dado la base local con `0012_radar_esquema.sql` aplicada · Cuando se inspecciona el esquema `public` · Entonces
  existen las 12 tablas `eventos_webhook`, `senales`, `posiciones`, `evaluaciones_guardian`, `parametros`, `parametros_semana`,
  `eventos_macro`, `notificaciones`, `jobs_runs`, `alertas_tv`, `prompts`, `notas_journal` (`has_table`) y cada una tiene
  todas las columnas que la Spec §6.3 le lista con ese mismo nombre (`has_column`; en `notas_journal`, `posicion_id` y `senal_id`)
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C1 · tablas y columnas de §6.3»
- **C2** · Dado la misma base · Cuando se inspeccionan las claves · Entonces las 12 tablas tienen clave primaria (`has_pk`);
  `id` es `uuid` con valor por defecto en `eventos_webhook`, `senales`, `posiciones`, `notificaciones` y `prompts`; y
  `parametros.version` es `integer`, es su clave primaria y su valor por defecto empieza con `nextval(`
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C2 · claves primarias, uuid y version serial»
- **C3** · Dado la misma base · Cuando se leen los tipos (`col_type_is`) · Entonces son `timestamp with time zone`:
  `eventos_webhook.bar_time`, `.recibido_en`, `.procesado_en`; `senales.vence_en`, `.creado_en`; `posiciones.abierta_en`,
  `.cerrada_en`; `evaluaciones_guardian.creado_en`; `parametros.creado_en`; `parametros_semana.calculado_en`;
  `eventos_macro.fecha_utc`; `alertas_tv.ultimo_latido`; `notificaciones.proximo_intento`, `.enviada_en`, `.confirmada_en`;
  `jobs_runs.inicio`, `.fin`; `notas_journal.creado_en` · son `jsonb`: `eventos_webhook.payload`, `senales.input_snapshot`,
  `senales.explicacion`, `posiciones.sesgo_entrada`, `evaluaciones_guardian.datos`, `parametros.contenido`,
  `parametros_semana.sesgo`, `notificaciones.payload`, `jobs_runs.detalle`, `prompts.schema_json` · es `jsonb[]`:
  `senales.validaciones` · son `boolean`: `parametros.vigente`, `senales.llm_rechazado`, `posiciones.desviacion`,
  `prompts.activo` · es `date`: `parametros_semana.semana`
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C3 · tipos UTC, jsonb y boolean»
- **C4** · Dado la misma base · Cuando se leen los valores por defecto · Entonces `creado_en` tiene `now()` por defecto
  (`col_default_is`) en `senales`, `evaluaciones_guardian`, `parametros` y `notas_journal`
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C4 · creado_en con now()»
- **C5** · Dado filas de partida válidas (insertadas como `postgres`) · Cuando se inserta el valor `'observacion'` en cada una
  de estas columnas: `alertas_tv.estado`, `senales.lado`, `senales.estado`, `posiciones.lado`, `posiciones.estado`,
  `posiciones.motivo_cierre`, `evaluaciones_guardian.regla`, `notificaciones.tipo`, `notificaciones.prioridad`,
  `notificaciones.canal`, `notificaciones.estado` y `jobs_runs.estado` · Entonces cada insert falla con `23514`; y cada valor
  de la lista que §6.3 da para esa columna entra (`lives_ok`); `posiciones.lado` acepta solo `largo` y `corto`, igual que
  `senales.lado` · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C5 · conjuntos cerrados de §6.3»
- **C6** · Dado una fila ya insertada en `eventos_webhook`, `senales`, `eventos_macro` y `evaluaciones_guardian` · Cuando se
  inserta otra con el mismo `(alert_name, symbol, bar_time)`, el mismo `evento_id`, el mismo `(fecha_utc, evento)` y el mismo
  `(posicion_id, dia)`, respectivamente · Entonces cada insert falla con `23505` y la tabla sigue con 1 fila
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C6 · UNIQUE de idempotencia»
- **C7** · Dado la misma base · Cuando se inspeccionan las claves foráneas (`fk_ok`) · Entonces `senales.evento_id` →
  `eventos_webhook(id)`, `senales.combinacion_id` → `combinaciones(id)`, `senales.activo_id` → `activos(id)`,
  `senales.estrategia_id` → `estrategias(id)`, `senales.prompt_id` → `prompts(id)`, `posiciones.senal_id` → `senales(id)`,
  `posiciones.activo_id` → `activos(id)`, `evaluaciones_guardian.posicion_id` → `posiciones(id)`, `alertas_tv.activo_id` →
  `activos(id)`, `notas_journal.posicion_id` → `posiciones(id)` y `notas_journal.senal_id` → `senales(id)`
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C7 · claves foráneas»
- **C8** · Dado la misma base · Cuando se leen `pg_class` y `pg_policies` · Entonces las 12 tablas tienen `relrowsecurity =
  true` y cada una tiene exactamente una política (`policies_are`), llamada `<tabla>_leer`, con `cmd = 'SELECT'`, `roles =
  {authenticated}` y `qual` que contiene `es_lector()`; ninguna de las 12 tiene políticas de `INSERT`, `UPDATE` ni `DELETE`
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C8 · RLS y una política de lectura por tabla»
- **C9** · Dado la misma base · Cuando se leen los permisos de tabla (`table_privs_are`) · Entonces `anon` no tiene ninguno y
  `authenticated` tiene solo `SELECT` en las 12 tablas
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C9 · permisos de anon y authenticated»
- **C10** · Dado una fila en cada una de las 12 tablas, un usuario de `auth.users` con fila `dueno` en `usuarios`, otro con
  fila `lector` y un tercero sin fila en `usuarios` (correos inventados `@ejemplo.invalid`) · Cuando cada uno, con `role
  authenticated` y su `request.jwt.claims`, cuenta las filas de cada tabla · Entonces el dueño ve 1, el lector ve 1 y el
  usuario sin fila ve 0 en cada una de las 12; y con `role anon` el `select` de cada tabla falla con `42501`
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C10 · el ajeno no lee nada, dueño y lector leen»
- **C11** · Dado la fila de `senales` de C10 con `estado = 'nueva'` y la sesión del dueño (`role authenticated`) · Cuando
  ejecuta `update public.senales set estado = 'ejecutada'` · Entonces falla con `42501` y, de vuelta como `postgres`, la fila
  sigue con `estado = 'nueva'`; con la misma sesión, un `insert` y un `delete` en cada una de las 12 tablas también fallan con
  `42501` · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C11 · authenticated no escribe directo»
- **C12** · Dado las filas de C10 y `role service_role` · Cuando ejecuta `update` y `delete` directos sobre `senales`,
  `posiciones`, `parametros` y `prompts` · Entonces los ocho fallan con `42501` y las cuatro tablas siguen con sus filas sin
  cambios · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C12 · solo-agregar también para el service role»
- **C13** · Dado `role service_role` · Cuando inserta una fila nueva en `eventos_webhook` y otra en `senales` con ese
  `evento_id`, `estado = 'rechazada'` y `motivo_rechazo = 'cluster_lleno'` · Entonces ambos inserts pasan (`lives_ok`) y, como
  `postgres`, la señal rechazada se lee con ese estado y ese motivo
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C13 · el service role inserta eventos y señales, también rechazadas»
- **C14** · Dado la misma base · Cuando se consulta `pg_publication_tables` · Entonces la publicación `supabase_realtime`
  contiene `public.senales` y `public.posiciones`
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C14 · Realtime en senales y posiciones»
- **C15** · Dado la misma base · Cuando se consulta `pg_policies` con `schemaname = 'realtime'` y `tablename = 'messages'` ·
  Entonces existe una política con `cmd = 'SELECT'`, `roles = {authenticated}` y `qual` que contiene `es_lector()`
  · **Verifica:** `supabase/tests/0012_radar_esquema.test.sql` › «C15 · canal privado: política en realtime.messages»
- **C16** · Dado la migración nueva · Cuando se cuentan sus funciones · Entonces los tres comandos dan el mismo número:
  `grep -ciE "create (or replace )?function" supabase/migrations/0012_radar_esquema.sql`,
  `grep -ci "security definer" supabase/migrations/0012_radar_esquema.sql` y
  `grep -c "set search_path = ''" supabase/migrations/0012_radar_esquema.sql` (si no crea funciones, los tres dan `0`)
  · **Verifica:** esos tres comandos (no es vitest: es texto SQL; el archivo aún no existe, se corren tras construir).
- **C17** · Dado la rama de la tanda · Cuando se corre
  `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'` · Entonces la
  salida es vacía (ninguna migración `0001`…`0011` se modifica ni se borra; skill `plataforma-datos`)
  · **Verifica:** ese comando, tras construir.

## 6. Riesgos y supuestos
- **Riesgo de datos:** `supabase/migrations/**` se aplica en `iapro-dev` cuando el PR llega a `dev` (job `desplegar` de
  `supabase-deploy.yml`) y en prd al llegar a `main` (prd no existe aún, ADR-004). Una vez en `dev` la migración no se edita:
  un error se corrige con otra migración. Ningún test toca un proyecto remoto (RT-08): pgTAP solo en la base local o en el CI.
- **Riesgo de seguridad:** una tabla sin RLS, una política de escritura o un `grant` de `insert/update/delete` a
  `authenticated` abre el journal; C8, C9, C11 y C12 lo cierran.
- **Nivel esperado: alto** — `supabase/migrations/**` (contrato de riesgo vía `riesgo.reglas_proyecto` y skill
  `plataforma-datos` §revisor-riesgo). Nada de este bloque lo baja; lo mergea Sergio.
- **S1** · `notas_journal` entra aunque la fila de RF-20 en §4.3 no la nombra: RF-20 remite a «§6.3» y §6.3 la lista entre
  las tablas del radar; la vista `journal` de RF-26 la une (§6.3, fila «Vistas»).
- **S2** · Las claves foráneas de C7 salen de los nombres de columna de §6.3 (`<tabla>_id`) y de que `combinaciones` es «la
  única tabla que el radar consulta» (§6.2). `parametros_version` y `params_hash` de `senales` quedan sin clave foránea.
- **S3** · El service role tampoco hace `UPDATE`/`DELETE` directo en `senales`, `posiciones`, `parametros` y `prompts`: §6.3
  («Nunca `UPDATE`», «`UPDATE` directo prohibido»), §1.5 regla 7 y skill `plataforma-datos` (que gana sobre una lectura más
  laxa de «salvo por RPC o service role» en el «Listo cuando» de RF-20). Las RPC `security definer` (dueño `postgres`) sí
  pueden, como en `0006_combinaciones.sql`. Consecuencia para otras specs de la tanda: `redactar` (RF-27) y el paso a
  `notificada` escriben `senales` por una RPC, no por `UPDATE`.
- **S4** · La numeración `0012` la toma RF-20 por ser la base del bloque 1; RF-25, RF-26 y las demás migraciones de la tanda
  van de `0013` en adelante.
- **S5** · `realtime.messages` existe en la base local que levanta `pnpm supabase start` (`[realtime] enabled = true` en
  `supabase/config.toml`), así que C15 se mide en el job `pgtap`.
- **S6** · Los tipos que la Spec no fija (numéricos de precio y R, `evaluaciones_guardian.dia`, `alertas_tv.vence_el`,
  `eventos_macro.cargado_el`, textos) los elige el constructor; los criterios no los fijan.

## 7. Preguntas abiertas
- P1 · ¿`redactar` (RF-27) y el paso a `notificada` actualizan `senales` por una RPC `security definer`? · **Bloquea:** no ·
  **Se resuelve con:** skill `plataforma-datos` («Nunca `UPDATE` directo a `senales`… estados por RPC») · Spec §6.3 (S3).
- P2 · ¿`notas_journal` exige exactamente uno de `posicion_id` o `senal_id`? · **Bloquea:** no · **Se resuelve con:** Spec
  §6.3 dice «`posicion_id` o `senal_id`» sin regla; esta spec no agrega `check`.

## 8. Fuera de la Spec
- La tabla `violaciones` que nombra `mover_stop()` (Spec §6.4, y §6.3 en `posiciones`: «en contra registra violación») no
  tiene definición en §6.3 ni RF que la cree. No entra aquí; queda como hueco para Sergio.
- `parametros` «una por mes salvo `emergencia` con motivo» (§6.3) pide distinguir una fila de emergencia, pero §6.3 no lista
  esa columna: lo resuelve RF-36 con su RPC; esta spec no agrega columnas que §6.3 no nombra.

---

<!-- 01-spec-RF-25.md -->
# Spec · tarea 132 · RF-25 · RPC `decidir_senal` y vencimiento de señales

Estado: LISTA

- **Interfaz:** IF-02 (capa de datos, sin pantalla) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 1 de la tanda (esquema del radar, RLS, RPC, Realtime)

## 1. Objetivo
El dueño registra en la base lo que hizo con una señal: «ejecutada» (con su precio real) abre la posición en la misma
transacción, respetando el máximo de 3 posiciones y 1 por clúster en la misma dirección; «ignorada» guarda el motivo.
Un cron cada 15 minutos vence las señales que nadie decidió a tiempo. Todo lo decide Postgres; la pantalla (RF-32) solo
llama a la RPC.

## 2. Contexto (fuentes)
- RF-25 (Spec §4.3): firma `decidir_senal(senal_id, decision, precio_real, motivo)`; valida estado `nueva`/`notificada` y
  vencimiento; `ejecutada` crea `posiciones` (entrada real, stop inicial y actual, objetivo, pasos, ATR de entrada, sesgo
  en entrada) en la misma transacción y aplica 3 posiciones y 1 por clúster; `ignorada` exige motivo. Listo cuando:
  `vencida` → error `senal_vencida`; cuarta posición → error `limite_posiciones`; `pg_cron` cada 15 min pasa a `vencida`
  las señales con `vence_en` cumplido.
- Spec §4.2 Flujo C (Sergio marca «Ejecuté» con precio real o «Ignoré» con motivo → `decidir_senal()` crea `posiciones`).
- Spec §6.3: `senales` (estados `nueva, notificada, ejecutada, ignorada, rechazada, vencida, cancelada`; `UPDATE` directo
  prohibido; estados por RPC y por el cron `vencer_senales()`), `posiciones` (estados `abierta, breakeven, reducida,
  cerrada`; trigger `limite_posiciones()` «3 y 1 por clúster»), `parametros` (`vigente`), `parametros_semana` (`semana`,
  `sesgo jsonb`).
- Spec §6.4: `decidir_senal` → `senales`, `posiciones`, «Estado y vencimiento; transacción única»; `vencer_senales()`
  pg_cron `*/15 * * * *`, «Solo en velas de mercado abierto por activo».
- Spec §6 y §6.1 (RNF-04): RLS, `es_dueno()`, RPC `security definer`, `search_path` fijo, UTC.
- RN-04 (Spec §5.1): máximo 3 posiciones; 1 por clúster **en la misma dirección**; `risk_on = {S&P, Nasdaq, BTC}` (ambas
  direcciones), `anti_usd = {EUR/USD largo, oro largo, largos risk-on}`. RN-35 y RN-36 (Spec §5.7) lo repiten para el
  radar. Spec §1.5 regla 5 (3 posiciones, 1 por clúster) y regla 2 (lo que se opera es lo que se backtesteó).
- Código medido (FA-48): la regla de clúster del backtest está en `packages/radar-core/src/motor/portafolio.ts`
  (`evaluarPortafolio`, misma dirección) y la pertenencia sale de `packages/backtest/config/params.yaml`
  (`portafolio.clusters.risk_on`, `portafolio.anti_usd_largos`) vía `packages/backtest/src/matriz/entrada.ts`. La
  columna `activos.cluster` (`0002_backtest.sql`) guarda un solo nombre y no puede expresar `anti_usd`. Hoy no existe
  ninguna migración del radar (la última es `0011_prueba_agrupada_y_rejuicio.sql`).
- Skills `plataforma-datos` (RPC `security definer` con `es_dueno()`, nunca `UPDATE` directo a `senales`/`posiciones`,
  pgTAP por RPC con el caso que rechaza) y `reglas-proyecto` (§1.5, cero lógica de negocio en la UI).
- `docs/brain/supabase.md`: en la nube de la fábrica no hay Docker; el pgTAP lo mide `.github/workflows/supabase-test.yml`.
- Mapa: RF-25 sin ⚠. Fuente de la tanda: `00-recepcion.md` (bloque 1 = RF-20, RF-25, RF-26).

## 3. Alcance
**SÍ**
- Función `public.decidir_senal(senal_id uuid, decision text, precio_real numeric, motivo text)`, `security definer`,
  `set search_path = ''`, ejecutable solo por `authenticated`; rechaza a quien no sea `es_dueno()`.
- Valida la decisión: solo `ejecutada` o `ignorada`.
- Valida estado y vencimiento: señal en `vencida`, o en `nueva`/`notificada` con `vence_en <= now()` → error cuyo mensaje
  contiene `senal_vencida`; cualquier otro estado (`ejecutada`, `ignorada`, `rechazada`, `cancelada`) o señal inexistente
  → error, sin cambios.
- `ejecutada`: exige `precio_real > 0`; en una sola transacción pasa la señal a `ejecutada` e inserta una fila en
  `posiciones` con `senal_id`, `activo_id` y `lado` de la señal, `estado = 'abierta'`, `entrada_real = precio_real`,
  `stop_inicial = stop_actual = senales.stop`, `objetivo`, `pasos`, `atr_entrada` y `sesgo_entrada` (§6 S2 y S3),
  `abierta_en = now()`.
- `ignorada`: exige motivo no vacío; pasa la señal a `ignorada` y guarda el motivo (§6 S4); no crea posición.
- Trigger `limite_posiciones()` `before insert` en `posiciones`: con 3 posiciones no cerradas (`estado <> 'cerrada'`)
  rechaza la cuarta con un error cuyo mensaje contiene `limite_posiciones`; rechaza también una posición que comparte
  clúster y dirección con una no cerrada (RN-04, §6 S5). Si el trigger rechaza, la señal queda en su estado anterior.
- Función `public.vencer_senales()` (`security definer`, `search_path` fijo, sin permiso para `anon` ni `authenticated`)
  que pasa a `vencida` las señales `nueva`/`notificada` con `vence_en <= now()`, y su job de `pg_cron`
  `vencer_senales` con horario `*/15 * * * *` (con `create extension if not exists pg_cron` si hace falta).
- pgTAP de todo lo anterior en `supabase/tests/0013_radar_decidir_senal.test.sql`.

**NO**
- Crear las tablas `senales`, `posiciones`, `parametros`, `parametros_semana`, sus RLS y Realtime (→ RF-20 de esta misma
  tanda, bloque 1 · Spec §6.3); esta migración va después de la de RF-20 y no la edita.
- `cerrar_posicion`, R real, slippage y la vista `journal` (→ RF-26 de esta tanda, bloque 1 · Spec §6.4).
- `mover_stop()` y `violaciones` (Spec §6.4; no los pide RF-25).
- Las validaciones RN-34..RN-39 al emitir la señal y el cálculo de `vence_en` (→ RF-23 de esta tanda, bloque 2).
- Recalcular en la RPC el riesgo abierto, el riesgo neto USD, el margen o el nocional de RN-04/RN-36: RF-25 pide solo
  «3 posiciones y 1 por clúster» (ver §8).
- La anti-persecución de RN-41 (`perdida_por_reapertura`) y la checklist de 5 puntos (Spec §5.7; ver §8).
- Botones «Ejecuté» / «Ignoré», Regla D y mensaje canónico en pantalla (→ RF-32 de esta tanda, bloque 8).
- Notificaciones o Realtime nuevos; `nueva_version_parametros()` (→ RF-36, bloque 8).
- Tocar migraciones existentes (`0001…0011` y la de RF-20) o código de `packages/`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0013_radar_decidir_senal.sql` | crear | `decidir_senal()`, trigger `limite_posiciones()`, `vencer_senales()` y su job de pg_cron |
| `supabase/tests/0013_radar_decidir_senal.test.sql` | crear | pgTAP de C1..C14 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas).

**Del cambio** (todos se corren con `pnpm supabase test db` contra la base local con migraciones y semilla; en la nube
de la fábrica no hay Docker y los mide el job `pgtap` de `supabase-test.yml` en el PR · `docs/brain/supabase.md`).
Datos de prueba inventados, insertados como `postgres` dentro de la transacción del test (que se deshace al final): un
usuario `dueno` y uno `lector` en `usuarios`; una fila vigente en `parametros` con
`contenido.portafolio.clusters = {"risk_on": ["spx","ndx","btcusdt"]}` y
`contenido.portafolio.anti_usd_largos = ["eurusd","xauusd","spx","ndx","btcusdt"]`; señales con
`vence_en = now() + interval '1 day'` salvo donde se diga. Cada criterio parte sin posiciones salvo las que nombra su «Dado».

- **C1** · Dado el catálogo de la base · Cuando se consulta · Entonces existen `public.decidir_senal(uuid, text, numeric, text)`
  y `public.vencer_senales()`, ambas con `prosecdef = true` y `proconfig` que contiene `search_path=""`;
  `has_function_privilege('authenticated', 'public.decidir_senal(uuid,text,numeric,text)', 'execute')` es `true` y para
  `anon` es `false`; `has_function_privilege` de `public.vencer_senales()` con `execute` es `false` para `authenticated`
  y para `anon`.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C1 · funciones security definer y permisos»
- **C2** · Dado una señal `nueva` de `xauusd` `largo` con `entrada = 2000`, `stop = 1970`, `objetivo = 2060`, `pasos = 10`,
  `input_snapshot = {"atr14": 20}` y una fila en `parametros_semana` con `semana` = el lunes de la semana en curso y
  `sesgo = {"usd_bias": "neutral"}` · Cuando el dueño (rol `authenticated`, `sub` = su id) llama
  `decidir_senal(<id>, 'ejecutada', 2001.5, null)` · Entonces la señal queda `ejecutada` y existe una sola fila en
  `posiciones` con `senal_id = <id>`, `activo_id = 'xauusd'`, `lado = 'largo'`, `estado = 'abierta'`, `entrada_real = 2001.5`,
  `stop_inicial = 1970`, `stop_actual = 1970`, `objetivo = 2060`, `pasos = 10`, `atr_entrada = 20`,
  `sesgo_entrada = {"usd_bias": "neutral"}` y `abierta_en` no nulo.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C2 · ejecutada crea la posición»
- **C3** · Dado una señal `notificada` (no vencida) · Cuando el dueño llama `decidir_senal(<id>, 'ejecutada', 2001.5, null)`
  · Entonces la señal queda `ejecutada` y existe una fila en `posiciones` con ese `senal_id` y `entrada_real = 2001.5`.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C3 · notificada también se decide»
- **C4** · Dado una señal `nueva` · Cuando el dueño llama `decidir_senal(<id>, 'ignorada', null, 'Llegué tarde a la ventana')`
  · Entonces la señal queda `ignorada`, `senales.motivo_rechazo = 'Llegué tarde a la ventana'` y no hay fila en
  `posiciones` con ese `senal_id`.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C4 · ignorada guarda el motivo»
- **C5** · Dado una señal `nueva` · Cuando el dueño llama `decidir_senal(<id>, 'ignorada', null, null)` y luego con motivo `'   '`
  · Entonces ambas llamadas lanzan error (`throws_ok`), la señal sigue `nueva` y `posiciones` no cambia.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C5 · ignorada sin motivo se rechaza»
- **C6** · Dado una señal `nueva` · Cuando el dueño llama `decidir_senal(<id>, 'ejecutada', null, null)`, luego con
  `precio_real = 0`, y luego `decidir_senal(<id>, 'cerrada', 2001.5, null)` · Entonces las tres lanzan error, la señal sigue
  `nueva` y no se crea posición.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C6 · decisión o precio inválidos se rechazan»
- **C7** · Dado una señal en estado `vencida` · Cuando el dueño llama `decidir_senal(<id>, 'ejecutada', 2001.5, null)`
  · Entonces lanza un error cuyo mensaje contiene `senal_vencida` (`throws_like … '%senal_vencida%'`) y no se crea posición.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C7 · señal vencida → senal_vencida»
- **C8** · Dado una señal `nueva` con `vence_en = now() - interval '1 minute'` (el cron aún no corrió) · Cuando el dueño llama
  `decidir_senal(<id>, 'ejecutada', 2001.5, null)` · Entonces lanza un error cuyo mensaje contiene `senal_vencida` y no se
  crea posición.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C8 · vence_en cumplido → senal_vencida»
- **C9** · Dado cuatro señales, una en cada estado `ejecutada`, `ignorada`, `rechazada` y `cancelada`, y un `uuid` que no
  existe en `senales` · Cuando el dueño llama `decidir_senal(<id>, 'ejecutada', 2001.5, null)` con cada una · Entonces las
  cinco lanzan error, ningún estado cambia y `posiciones` no cambia (una segunda decisión sobre la misma señal nunca abre
  una segunda posición).
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C9 · solo nueva o notificada se deciden»
- **C10** · Dado una señal `nueva` · Cuando la llama un usuario `lector` (rol `authenticated`, `sub` = su id) y otro
  `authenticated` sin fila en `usuarios` · Entonces ambas lanzan error y la señal sigue `nueva`; y como `anon` la llamada
  lanza `42501` (sin permiso).
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C10 · solo el dueño decide»
- **C11** · Dado 3 posiciones no cerradas (`spx` `largo` `abierta`, `xauusd` `corto` `breakeven`, `usdjpy` `largo` `reducida`)
  y una señal `nueva` de `eurusd` `corto` · Cuando el dueño la ejecuta · Entonces lanza un error cuyo mensaje contiene
  `limite_posiciones`, la señal sigue `nueva` y siguen existiendo 3 posiciones no cerradas. Con una de las tres pasada a
  `cerrada`, la misma llamada sí crea la posición.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C11 · cuarta posición → limite_posiciones»
- **C12** · Dado una sola posición `spx` `largo` `abierta` · Cuando el dueño ejecuta una señal `ndx` `largo` (mismo clúster
  `risk_on`, misma dirección) y, por separado, una `xauusd` `largo` (clúster `anti_usd` de los largos) · Entonces ambas
  lanzan error, ninguna crea posición y las dos señales siguen `nueva`.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C12 · un clúster por dirección se rechaza»
- **C13** · Escenario A: dado una sola posición `spx` `largo` `abierta` · Cuando el dueño ejecuta una señal `ndx` `corto`
  (mismo clúster `risk_on`, dirección contraria) · Entonces se crea la posición y la señal queda `ejecutada`. Escenario B
  (aparte, sin las posiciones de A): dado una sola posición `xauusd` `corto` `abierta` · Cuando el dueño ejecuta una señal
  `eurusd` `corto` · Entonces se crea la posición (`anti_usd` cuenta solo largos).
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C13 · clúster en dirección contraria se acepta»
- **C14** · Dado cuatro señales: `nueva` con `vence_en` pasado, `notificada` con `vence_en` pasado, `nueva` con `vence_en`
  futuro y `ejecutada` con `vence_en` pasado · Cuando `postgres` ejecuta `select public.vencer_senales()` · Entonces las dos
  primeras quedan `vencida` y las otras dos no cambian; y en `cron.job` existe una fila con `jobname = 'vencer_senales'`,
  `schedule = '*/15 * * * *'` y `command` que contiene `vencer_senales()`.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C14 · vencer_senales y su cron cada 15 min»

## 6. Riesgos y supuestos
- **Riesgo · datos:** la migración, al llegar a `dev`, se aplica en `iapro-dev` (`supabase-deploy.yml`) y deja un job de
  `pg_cron` que cada 15 minutos cambia `senales.estado` a `vencida`: es una escritura periódica e irreversible (no hay RPC
  que devuelva una señal a `nueva`). Hoy `iapro-dev` no tiene señales reales; prd no existe (ADR-004). Ningún test toca un
  proyecto remoto (RT-08): pgTAP solo en la base local o en el runner del CI.
- **Riesgo · seguridad:** una RPC `security definer` sin `search_path = ''` o sin `es_dueno()` permitiría a un lector abrir
  posiciones (C1, C10). `vencer_senales()` no debe quedar ejecutable por `authenticated` ni por `public` (C1).
- **Nivel esperado: alto** — `supabase/migrations/**` es alto (contrato de riesgo, `riesgo.reglas_proyecto` y skill
  `plataforma-datos`); además cambia transiciones de `senales` y `posiciones` (al menos medio por sí solo). Nada lo sube
  más; lo mergea Sergio.
- **S1 · dependencia de RF-20:** las tablas `senales`, `posiciones`, `parametros`, `parametros_semana` con las columnas de
  Spec §6.3 llegan en la migración de RF-20 numerada `0012` (la siguiente a `0011_prueba_agrupada_y_rejuicio.sql`); RF-25
  toma `0013` y RF-26 la siguiente. Fuente: orden del bloque 1 en `00-recepcion.md` y numeración correlativa de
  `docs/brain/supabase.md` §Cómo llega una migración. Si la spec de RF-20 usa otra numeración, ver P1.
- **S2 · ATR de entrada:** `atr_entrada = (senales.input_snapshot ->> 'atr14')::numeric`. Fuente: RF-23 guarda
  `input_snapshot` y RF-30 fija el campo `atr14` del JSON que llega de TradingView (Spec §4.3).
- **S3 · sesgo en entrada:** `sesgo_entrada` = `parametros_semana.sesgo` de la fila con la `semana` más reciente que no
  sea posterior a la fecha UTC de la decisión; `null` si no hay fila. Fuente: Spec §4.2 Flujo A (sesgo de la semana en
  `parametros_semana`) y RN-42 (el sesgo es solo una etiqueta; D-01 pendiente).
- **S4 · dónde va el motivo de `ignorada`:** en `senales.motivo_rechazo`, el único campo de motivo de `senales` en Spec
  §6.3; la vista `journal` de RF-26 lo muestra junto al de las rechazadas («con motivo», Spec §1.5 regla 7). Ver P2.
- **S5 · pertenencia a clúster:** el trigger toma los clústeres de la fila `vigente` de `parametros`, con las mismas claves
  de `params.yaml` (`contenido.portafolio.clusters`: nombre → activos, ambas direcciones; `contenido.portafolio.anti_usd_largos`:
  activos que en largo caen en `anti_usd`), igual que `packages/backtest/src/matriz/entrada.ts` arma los clústeres para
  `radar-core` (Spec §1.5 regla 2). Los límites 3 y 1 son fijos (Spec §1.5 regla 5). `activos.cluster` no basta: no guarda
  `anti_usd`. Sin fila vigente en `parametros`, `ejecutada` lanza error y no abre posición (nunca opera sin parámetros). Ver P3.
- **S6 · «en velas de mercado abierto»:** `vence_en` ya viene calculado por `detectar` como el próximo cierre del activo
  contando solo velas de mercado abierto (RF-23 «`vence_en` (próximo cierre)»; RN-37: la del viernes vale hasta el cierre
  del lunes), así que `vencer_senales()` compara `vence_en <= now()` sin leer `activos.horario_mercado` (hoy sin formato
  fijado en la Spec ni en la semilla). Ver P4.
- **S7 · posiciones que cuentan:** para el límite cuentan las de `estado` `abierta`, `breakeven` y `reducida` (todo lo que
  no es `cerrada`, Spec §6.3).

## 7. Preguntas abiertas
- P1 · ¿La spec de RF-20 deja su migración en `0012` (una sola) para que RF-25 tome `0013`? · **Bloquea:** no ·
  **Se resuelve con:** `01-spec-RF-20.md` §4 de esta tanda; si difiere, se renumera esta §4 antes de construir el bloque 1.
- P2 · ¿El motivo de «Ignoré» va en `senales.motivo_rechazo` o en una columna propia que RF-20 agregue? · **Bloquea:** no ·
  **Se resuelve con:** `01-spec-RF-20.md` (esquema de `senales`); mientras, S4.
- P3 · ¿La fila vigente de `parametros` trae `portafolio.clusters` y `portafolio.anti_usd_largos` como `params.yaml`? ·
  **Bloquea:** no · **Se resuelve con:** `01-spec-RF-20.md` (semilla de `parametros`) y Spec §1.5 regla 9; mientras, S5.
- P4 · ¿«Solo en velas de mercado abierto por activo» (Spec §6.4) pide algo más que `vence_en` calculado por `detectar`? ·
  **Bloquea:** no · **Se resuelve con:** `01-spec-RF-23.md` (cálculo de `vence_en`); mientras, S6.

## 8. Fuera de la Spec
- RF-25 no fija el nombre del error para un estado no decidible, una decisión inválida, un precio faltante, un llamador
  que no es dueño ni el rechazo por clúster: los criterios solo exigen que fallen sin cambios. El texto que ve Sergio es
  siempre el canónico de la pantalla (RF-32).
- RN-04 y RN-36 también limitan riesgo abierto (+1 % ≤ 3 %), riesgo neto USD (≤ 2 %), margen y nocional; RF-25 solo pide
  «3 posiciones y 1 por clúster» al ejecutar y esas validaciones las hace `detectar` al emitir (RF-23). Si Sergio quiere
  repetirlas al ejecutar, es una decisión suya para la Spec.
- RN-41 (anti-persecución: precio real > 0,3 ATR sobre la entrada → `perdida_por_reapertura`) no está en RF-25 ni en §6.4
  para `decidir_senal`; queda fuera.

---

<!-- 01-spec-RF-26.md -->
# Spec · tarea 132 · RF-26 · RPC `cerrar_posicion`, cálculo del cierre en radar-core y vista `journal`

Estado: LISTA

- **Interfaz:** IF-02 (capa de datos y núcleo, sin pantalla) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 1/10 de la tanda (esquema del radar, RLS, RPC, Realtime; base)

## 1. Objetivo
Cuando el dueño cierra una posición en el broker, la base la registra en una sola llamada y calcula ahí mismo el R real,
el R planificado, el deslizamiento (`slippage_r`), el costo total, los días, el resultado en USD y en CLP. La fórmula
vive en `radar-core` y se repite igual en plpgsql, con un test que prueba que las dos dan lo mismo. La vista `journal`
junta cada señal con su posición y sus notas, para que la vean el dueño y el lector (RF-34 la mostrará).

## 2. Contexto (fuentes)
- RF-26 (Spec §4.3): `cerrar_posicion(posicion_id, precio, motivo, swap_usd, captura_url)` y cálculo en radar-core de
  R real, R planificado vs real, costo total, días en mercado, resultado USD y dólar observado del día (§7.7). Listo
  cuando: un stop con gap registra `slippage_r`; la vista `journal` (señales ⋈ posiciones) muestra ejecutadas,
  ignoradas y rechazadas con motivo.
- Spec §6.4, fila `cerrar_posicion`: «→ `posiciones` · Calcula R con radar-core (en la Edge Function `cerrar`) o en SQL
  plpgsql con la misma fórmula; test de igualdad». Esta spec toma la segunda vía (plpgsql) y el test de igualdad es un
  fixture común a vitest y pgTAP (S1).
- Spec §6.3: `posiciones` (estados `abierta, breakeven, reducida, cerrada`; `motivo_cierre {stop, tp, be, trail, t15,
  t25, ema50, gap, manual}`; columnas `precio_cierre`, `swap_usd`, `costo_total_usd`, `r_planificado`, `r_real`,
  `slippage_r`, `dias`, `resultado_usd`, `dolar_observado`, `resultado_clp`, `captura_url`, `cerrada_en`) y la fila
  «Vistas»: `journal` (señales ⋈ posiciones ⋈ notas).
- Spec §4.2 Flujo C (al cerrar, RPC `cerrar_posicion()` → radar-core calcula R real, costos, días, USD y dólar observado
  → vista `journal`).
- Spec §7.7 y RT-10: `cerrar_posicion()` guarda `dolar_observado` del día y `resultado_clp`; el journal da fecha,
  resultado USD, dólar observado y swap por operación. **D-06** (Spec §15): mientras no se decida la fuente,
  «`dolar_observado` se ingresa a mano al cerrar» (S6).
- RN-32 (Spec §5.6): «stop ejecutado con gap → recalcular R real y registrar slippage». Spec §1.3 Puerta 3 mide
  «slippage ≤ 0,1R» (S4).
- Spec §1.5 regla 2 (lo que se opera es lo que se backtesteó), regla 7 (toda señal queda en el journal con motivo) y
  regla 10 (la base decide). RNF-02 (determinista).
- Código medido (FA-48): el R neto del backtest está en `packages/radar-core/src/motor/simular.ts` (`cerrar`, líneas
  131-169): `resultado = bruto − costos − financiación` y `r_neto = resultado ÷ riesgo_usd`, con 1R =
  `pasos × |nivel − stop| × valorPorPaso` (`tipos.ts:112`) y financiación positiva = se pagó (`tipos.ts:110`). Los días UTC
  salen de `diaUtc` (`tipos.ts:179`). Precedente de una regla en dos copias (TS y plpgsql) atadas por un fixture:
  `packages/radar-core/fixtures/clasificacion/filas.json`, `supabase/tests/0004_backtests.test.sql` y
  `packages/backtest/src/clasificacion-fixture.test.ts`. `activos.valor_por_paso` existe (`0002_backtest.sql:26`); la
  semilla de `activos` no lo llena (`supabase/seed.sql:12`). No existe ninguna vista en `supabase/migrations/`.
- Specs hermanas del bloque 1: `01-spec-RF-20.md` (tablas en `0012`; `authenticated` y `service_role` sin `UPDATE`
  directo en `posiciones`; Realtime en `posiciones`), `01-spec-RF-25.md` (`0013`; `decidir_senal` crea la posición y
  guarda el motivo de «ignorada» en `senales.motivo_rechazo`, su S4). `01-spec-RF-24.md` deja a esta spec el R real y el
  `slippage_r` del stop con gap (su §3 NO, «→ #132 · RF-26») y su S1 fija la numeración `0014` para RF-26.
  `01-spec-RF-23.md` S4 lee `r_real` y `resultado_usd` de las posiciones cerradas para la escalera.
- Skills `plataforma-datos` (RPC `security definer`, `search_path` fijo, `es_dueno()`, nunca `UPDATE` directo, pgTAP por
  RPC con el caso que rechaza) y `stack-app` (radar-core TS puro, sin `node:*`, sin `Date.now()`; `pnpm deno:check` si
  se toca radar-core; tests co-ubicados).
- `docs/brain/supabase.md`: en la nube de la fábrica no hay Docker; el pgTAP lo mide el job `pgtap` de
  `.github/workflows/supabase-test.yml` en el PR.
- Mapa: RF-26 sin ⚠. Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- Función pura `calcularCierre` en `packages/radar-core/src/motor/cierre.ts`, exportada desde `mod.ts`, que recibe los
  datos de la posición y del cierre (S2) y devuelve `riesgoUsd`, `rPlanificado`, `rReal`, `slippageR` (o `null`),
  `costoTotalUsd`, `dias`, `resultadoUsd` y `resultadoClp` (o `null`), con las fórmulas de S3 a S6 y S10. Sin
  `Date.now()`, sin azar, sin imports `node:`, `npm:` ni `jsr:`. Lanza error con datos imposibles (S7).
- Fixture `packages/radar-core/fixtures/cierre/casos.json` con al menos 7 casos escritos a mano (entrada y resultado
  esperado), que cubren: largo con stop con gap, largo con stop exacto, corto con stop con gap, corto con objetivo y
  swap negativo (abono), largo con `be`, largo con salida a mercado (`t25`), y uno con `dolar_observado` y otro sin él.
- RPC `public.cerrar_posicion(posicion_id uuid, precio numeric, motivo text, swap_usd numeric, captura_url text,
  dolar_observado numeric default null)`, `security definer`, `set search_path = ''`, ejecutable solo por `authenticated`
  y que rechaza a quien no sea `es_dueno()`. En una sola transacción pasa la posición a `cerrada` y guarda
  `cerrada_en = now()`, `precio_cierre`, `motivo_cierre`, `swap_usd`, `captura_url`, `dolar_observado` y los campos
  calculados con la misma fórmula de `calcularCierre` (S1, S6).
- Validaciones de la RPC: solo cierra posiciones `abierta`, `breakeven` o `reducida`; `precio > 0`; `motivo` dentro de
  `motivo_cierre` de §6.3; `swap_usd` no nulo; `dolar_observado` nulo o `> 0`; activo con `valor_por_paso > 0`. Si algo
  falla: error y la posición sin cambios.
- Vista `public.journal`, `security_invoker = true`, una fila por cada fila de `senales` (S8), unida a su posición (si
  tiene) y a sus notas de `notas_journal` (las de la señal y las de su posición), con las columnas de C14. Solo `SELECT`
  para `authenticated`; nada para `anon`.
- Test de igualdad (S1): vitest de `calcularCierre` contra el fixture; pgTAP de la RPC contra los mismos casos; y un
  vitest que comprueba que el pgTAP trae el `id` de cada caso del fixture.

**NO**
- Crear `posiciones`, `senales`, `notas_journal`, sus RLS o Realtime (→ RF-20 de esta tanda, bloque 1 · Spec §6.3); esta
  migración va después de `0012` y `0013` y no las edita.
- `decidir_senal`, `limite_posiciones()` y `vencer_senales()` (→ RF-25 de esta tanda, bloque 1 · Spec §6.4).
- La Edge Function `cerrar` (Spec §6.4 da la vía plpgsql como alternativa; S1).
- `mover_stop()`, la tabla `violaciones`, «Mantengo» con motivo y el registro de `desviacion` (Spec §6.4 y §4.2 Flujo D;
  no los pide RF-26). La vista solo muestra `desviacion` y `motivo_desviacion` tal como estén.
- Detectar el gap desde el guardián (→ RF-24 de esta tanda, bloque 3 · su S6: el guardián no evalúa `gap`).
- Bajar el dólar observado del Banco Central o del SII (D-06 pendiente, Spec §15).
- Botón «Cerré», formulario, Regla D y mensaje canónico (→ RF-33 de esta tanda, bloque 8 · Spec §4.3); la página del
  journal, sus filtros y el CSV (→ RF-34, bloque 8); `metricas_mensuales` (→ RF-28, bloque 5).
- Recalcular los costos del modelo de RN-15 en el cierre real: `activos` no guarda el costo por instrumento
  (`spread_costo` no lo sube `subir.ts`) y el precio real ya trae el spread (S5).
- Cambiar `simular.ts`, `costos.ts`, `financiacion.ts` u otro archivo de `packages/radar-core/src/motor/` que no sea
  `cierre.ts`; tocar migraciones existentes; cambiar `supabase/seed.sql`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/cierre.ts` | crear | `calcularCierre` y sus tipos (S2 a S7, S10) |
| `packages/radar-core/src/motor/cierre.test.ts` | crear | vitest de C1 a C5 |
| `packages/radar-core/fixtures/cierre/casos.json` | crear | casos del test de igualdad (C3, C8) |
| `packages/radar-core/src/mod.ts` | modificar | exportar `calcularCierre` y sus tipos |
| `packages/backtest/src/cierre-fixture.test.ts` | crear | vitest de C6 (ata el fixture al pgTAP) |
| `supabase/migrations/0014_radar_cerrar_posicion.sql` | crear | `cerrar_posicion()` y vista `journal` |
| `supabase/tests/0014_radar_cerrar_posicion.test.sql` | crear | pgTAP de C7 a C16 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Sin pantalla ni mutación desde la UI: no aplican Regla D ni el mensaje canónico; el camino de error es el
rechazo de Postgres (C11, C12) y el error de `calcularCierre` (C4). Los pgTAP (C7 a C16) corren con
`pnpm supabase test db` contra la base local (migraciones y semilla), dentro de `begin … rollback`; en la nube de la
fábrica no hay Docker y quedan NO VERIFICABLE en la sesión: los mide el job `pgtap` de `supabase-test.yml` en el PR. Datos
de prueba inventados e insertados como `postgres` en la transacción del test: un usuario `dueno`, uno `lector` y uno sin
fila en `usuarios` (correos `@ejemplo.invalid`); una fila vigente en `parametros` como la de `01-spec-RF-25.md` §5 (para
el trigger `limite_posiciones()`); activos de prueba `pruebaa`, `pruebab` y `pruebac` con el `valor_por_paso` del caso y
fuera de todo clúster; cada posición se inserta con su señal `ejecutada` (`senales.entrada` = entrada del plan) y se
cierra antes de insertar la siguiente, para no tocar el límite de 3. Los números se comparan con tolerancia `1e-6`.

- **C1** · Dado una posición `largo` con entrada del plan `2000`, `entrada_real = 2001`, `stop_inicial = 1970`,
  `stop_actual = 1970`, `objetivo = 2060`, `pasos = 10`, `valor_por_paso = 0.1`, `abierta_en = 2026-03-02T21:30:00Z`
  · Cuando se llama `calcularCierre` con `precio = 1960`, `motivo = 'gap'`, `swap_usd = 2.5`,
  `cerrada_en = 2026-03-09T02:00:00Z` y `dolar_observado = 950` · Entonces devuelve `riesgoUsd = 30`,
  `resultadoUsd = -43.5`, `rReal = -1.45`, `rPlanificado = -1`, `slippageR = 0.333333…` (1/3), `costoTotalUsd = 13.5`,
  `dias = 7` y `resultadoClp = -41325`
  · **Verifica:** `packages/radar-core/src/motor/cierre.test.ts` › «C1 · stop con gap registra slippage_r»
- **C2** · Dado una posición `corto` con entrada del plan `100`, `entrada_real = 100`, `stop_inicial = 110`,
  `stop_actual = 110`, `objetivo = 80`, `pasos = 5`, `valor_por_paso = 1`, `abierta_en = 2026-04-01T21:00:00Z` · Cuando
  se llama `calcularCierre` con `precio = 80`, `motivo = 'tp'`, `swap_usd = -1.2`, `cerrada_en = 2026-04-01T23:00:00Z` y
  `dolar_observado = null` · Entonces devuelve `riesgoUsd = 50`, `resultadoUsd = 101.2`, `rReal = 2.024`,
  `rPlanificado = 2`, `slippageR = 0`, `costoTotalUsd = -1.2`, `dias = 0` y `resultadoClp = null`; y con la posición
  `largo` de C1 pero `entrada_real = 2000`, `precio = 2015`, `motivo = 't25'`, `swap_usd = 4` y
  `cerrada_en = 2026-03-27T21:30:00Z` devuelve `resultadoUsd = 11`, `rReal = 0.366667` (11/30), `rPlanificado = 0.5`,
  `slippageR = null`, `costoTotalUsd = 4` y `dias = 25`
  · **Verifica:** `packages/radar-core/src/motor/cierre.test.ts` › «C2 · objetivo en corto con abono y salida a mercado»
- **C3** · Dado el fixture `packages/radar-core/fixtures/cierre/casos.json` · Cuando se corre `calcularCierre` con la
  entrada de cada caso · Entonces el fixture tiene ≥ 7 casos con `id` distinto, cubre los escenarios de §3 SÍ (al menos
  un caso con cada `motivo` `gap`, `stop`, `tp`, `be` y `t25`, al menos un `corto` y un `largo`, uno con
  `dolar_observado` y uno sin él), y cada campo de salida coincide con el esperado escrito a mano (tolerancia `1e-6`;
  `null` donde el caso dice `null`)
  · **Verifica:** `packages/radar-core/src/motor/cierre.test.ts` › «C3 · casos del fixture»
- **C4** · Dado la posición de C1 · Cuando se llama `calcularCierre` con `precio = 0`; con `pasos = 0`; con
  `valor_por_paso = 0`; con `stop_inicial` igual a la entrada del plan; con `cerrada_en` anterior a `abierta_en`; y con
  `dolar_observado = 0` · Entonces cada llamada lanza un error (`toThrow`)
  · **Verifica:** `packages/radar-core/src/motor/cierre.test.ts` › «C4 · datos imposibles lanzan error»
- **C5** · Dado cada caso del fixture · Cuando se calcula · Entonces se cumple
  `rReal = rPlanificado − costoTotalUsd ÷ riesgoUsd` y `rReal = resultadoUsd ÷ riesgoUsd` (tolerancia `1e-9`); en los
  casos con `entrada_real` = entrada del plan, precio = nivel de la orden (o salida a mercado) y `swap_usd ≥ 0`,
  `costoTotalUsd ≥ 0`; y llamar dos veces con la misma entrada da el mismo resultado (`toEqual`)
  · **Verifica:** `packages/radar-core/src/motor/cierre.test.ts` › «C5 · propiedades: identidad de R y determinismo»
- **C6** · Dado el fixture y `supabase/tests/0014_radar_cerrar_posicion.test.sql` · Cuando corre el test · Entonces los
  dos archivos existen y el texto del pgTAP contiene el `id` literal de cada caso del fixture; y
  `packages/radar-core/src/motor/cierre.ts` no contiene `from 'node:`, `from 'npm:`, `from 'jsr:` ni `Date.now(`
  · **Verifica:** `packages/backtest/src/cierre-fixture.test.ts` › «C6 · fixture, pgTAP y radar-core puro»
- **C7** · Dado el catálogo de la base con `0014_radar_cerrar_posicion.sql` aplicada · Cuando se consulta · Entonces
  existe `public.cerrar_posicion(uuid, numeric, text, numeric, text, numeric)` con `prosecdef = true` y `proconfig` que
  contiene `search_path=""`; `has_function_privilege` con `execute` es `true` para `authenticated` y `false` para `anon`
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C7 · cerrar_posicion security definer y permisos»
- **C8** · Dado, por cada caso del fixture, una posición con sus datos de entrada y `abierta_en = now() − interval '<dias
  del caso> days'` · Cuando el dueño (`role authenticated`, `sub` = su id) llama `cerrar_posicion(<id>, <precio>,
  <motivo>, <swap_usd>, 'https://ejemplo.invalid/captura.png', <dolar_observado>)` · Entonces la fila queda
  `estado = 'cerrada'`, `cerrada_en` no nulo, `precio_cierre`, `motivo_cierre`, `swap_usd`, `captura_url` y
  `dolar_observado` iguales a lo enviado, y `r_planificado`, `r_real`, `slippage_r`, `costo_total_usd`, `dias`,
  `resultado_usd` y `resultado_clp` iguales a los esperados del caso (tolerancia `1e-6`; `null` donde el caso dice `null`)
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C8 · igualdad con radar-core caso por caso»
- **C9** · Dado una posición `largo` del activo `pruebaa` con entrada del plan `2000`, `stop_inicial = 1970` y
  `stop_actual = 1970` · Cuando el dueño la cierra con `motivo = 'stop'` y `precio = 1962` (el broker la llenó bajo el
  stop) · Entonces `slippage_r` es mayor que `0` e igual a `8 ÷ 30` (`(1970 − 1962) ÷ |2000 − 1970|`); y con
  `precio = 1970` en otra posición igual, `slippage_r = 0`
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C9 · un stop con gap registra slippage_r»
- **C10** · Dado posiciones en `breakeven` y en `reducida` · Cuando el dueño llama `cerrar_posicion` con datos válidos ·
  Entonces ambas quedan `cerrada` con `r_real` no nulo
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C10 · breakeven y reducida también se cierran»
- **C11** · Dado una posición `abierta` · Cuando el dueño llama `cerrar_posicion` con `precio = 0`, con `precio = null`,
  con `motivo = 'perdida'`, con `swap_usd = null`, con `dolar_observado = 0`, y aparte con un `uuid` que no está en
  `posiciones`, con una posición ya `cerrada` y con una posición cuyo activo tiene `valor_por_paso = null` · Entonces cada
  llamada lanza error (`throws_ok`) y, de vuelta como `postgres`, cada posición sigue con su `estado`, `precio_cierre`,
  `r_real` y `cerrada_en` de antes
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C11 · datos inválidos o posición cerrada se rechazan»
- **C12** · Dado una posición `abierta` · Cuando la intenta cerrar un usuario `lector` (`role authenticated`, `sub` = su
  id) y otro `authenticated` sin fila en `usuarios` · Entonces ambas llamadas lanzan error y la posición sigue `abierta`; y
  como `anon` la llamada lanza `42501`
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C12 · solo el dueño cierra»
- **C13** · Dado la misma base · Cuando se lee `pg_class` de `public.journal` y sus permisos · Entonces es una vista
  (`relkind = 'v'`) cuyo `reloptions` contiene `security_invoker=true`; `authenticated` tiene solo `SELECT` y `anon` no
  tiene ninguno (`table_privs_are`)
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C13 · journal con security_invoker y solo lectura»
- **C14** · Dado la misma base · Cuando se inspecciona `public.journal` (`has_column`) · Entonces tiene las columnas
  `senal_id`, `senal_creada_en`, `activo_id`, `estrategia_id`, `lado`, `estado`, `motivo`, `entrada`, `stop`, `objetivo`,
  `posicion_id`, `entrada_real`, `abierta_en`, `cerrada_en`, `precio_cierre`, `motivo_cierre`, `swap_usd`,
  `costo_total_usd`, `r_planificado`, `r_real`, `slippage_r`, `dias`, `resultado_usd`, `dolar_observado`,
  `resultado_clp`, `captura_url`, `desviacion`, `motivo_desviacion` y `notas` (de tipo `text[]`)
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C14 · columnas del journal»
- **C15** · Dado tres señales nuevas en el test: una `ejecutada` con su posición cerrada por `cerrar_posicion`, una
  `ignorada` con `motivo_rechazo = 'Llegué tarde a la ventana'` y una `rechazada` con `motivo_rechazo = 'cluster_lleno'`;
  y dos filas en `notas_journal`, una con el `senal_id` de la ejecutada (`'Nota de la señal'`) y otra con el
  `posicion_id` de su posición (`'Nota de la posición'`) · Cuando el dueño hace
  `select * from public.journal where senal_id in (<las tres>)` · Entonces hay exactamente 3 filas, una por señal; la
  ejecutada trae su `posicion_id`, `r_real`, `slippage_r`, `resultado_usd`, `dolar_observado`, `swap_usd` y `cerrada_en`
  iguales a los de `posiciones`, y `notas` contiene las dos notas; la ignorada trae `estado = 'ignorada'`,
  `motivo = 'Llegué tarde a la ventana'` y `posicion_id` nulo; la rechazada trae `estado = 'rechazada'`,
  `motivo = 'cluster_lleno'` y `posicion_id` nulo
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C15 · journal con ejecutadas, ignoradas y rechazadas con motivo»
- **C16** · Dado las tres señales de C15 · Cuando cuentan las filas de `public.journal` con esos `senal_id` el `lector` y
  el usuario sin fila en `usuarios` (los dos con `role authenticated`), y cuando `anon` hace `select` de la vista ·
  Entonces el lector ve 3, el usuario sin fila ve 0 y `anon` recibe `42501`
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C16 · el journal respeta RLS»
- **C17** · Dado la rama con el cambio construido · Cuando se corre `pnpm deno:check` · Entonces sale con código `0`
  (radar-core sigue compilando en Deno con `cierre.ts` exportado desde `mod.ts`)
  · **Verifica:** ese comando (no es vitest: es el chequeo de Deno que pide la skill `stack-app` al tocar radar-core)

## 6. Riesgos y supuestos
- **Riesgo · datos:** la migración, al llegar a `dev`, se aplica en `iapro-dev` por `supabase-deploy.yml` y, al llegar a
  `main`, en prd (aún no existe, ADR-004). `cerrar_posicion` es la única vía para pasar una posición a `cerrada` y no hay
  RPC que la reabra: un cierre con un precio mal tipeado queda así (irreversible desde la app). Hoy `iapro-dev` no tiene
  posiciones reales. Ningún test toca un proyecto remoto (RT-08): pgTAP solo en la base local o en el runner del CI.
- **Riesgo · seguridad:** una vista sin `security_invoker` corre con los permisos de su dueño y salta la RLS de
  `senales` y `posiciones` (C13, C16); una RPC sin `search_path = ''` o sin `es_dueno()` dejaría cerrar a un lector
  (C7, C12).
- **Nivel esperado: alto** — `supabase/migrations/**` es alto (`riesgo.reglas_proyecto` y skill `plataforma-datos`); además
  cambia una transición de `posiciones` (al menos medio). `packages/radar-core/src/motor/cierre.ts` suma medio
  (`riesgo.reglas_proyecto`, motor compartido con el radar). Nada lo baja; lo mergea Sergio.
- **S1 · vía y test de igualdad:** Spec §6.4 permite radar-core en una Edge Function `cerrar` o plpgsql «con la misma
  fórmula; test de igualdad». Se elige plpgsql (una llamada, una transacción, sin función nueva que desplegar) y
  `calcularCierre` en radar-core con el mismo cálculo. La igualdad se prueba como en la clasificación de la Tanda 1: un
  fixture común con el resultado escrito a mano, vitest (C3), pgTAP (C8) y un vitest que ata los dos archivos (C6).
- **S2 · entrada de `calcularCierre`:** `lado`, entrada del plan (`senales.entrada`), `entrada_real`, `stop_inicial`,
  `stop_actual`, `objetivo`, `pasos` (de `posiciones`), `valor_por_paso` (de `activos`), `abierta_en`, y del cierre
  `precio`, `motivo`, `swap_usd`, `cerrada_en` y `dolar_observado` (o `null`). Fechas ISO en UTC, como el resto del motor.
  Los nombres de los campos en TS los elige el constructor; los criterios usan los de la base.
- **S3 · R real y resultado:** con `sg = +1` en largo y `−1` en corto, 1R en USD es
  `riesgo_usd = |entrada del plan − stop_inicial| × pasos × valor_por_paso` y
  `resultado_usd = sg × (precio − entrada_real) × pasos × valor_por_paso − swap_usd`; `r_real = resultado_usd ÷ riesgo_usd`.
  Es la fórmula del backtest (`simular.ts` `cerrar`: 1R con el nivel de la orden y el stop; R neto = resultado ÷ 1R), con el
  costo del modelo reemplazado por lo real: el precio real ya trae el spread y el swap real reemplaza a la financiación
  simulada (S5). Así `r_real` es comparable con el `r_neto` del backtest y es lo que lee la escalera de RF-23 (su S4).
- **S4 · R planificado y slippage:** el nivel de la orden en el broker es `stop_actual` para `stop`, `gap`, `be` y `trail`,
  y `objetivo` para `tp`; `t15`, `t25`, `ema50` y `manual` cierran a mercado y no tienen nivel.
  `r_planificado = sg × (nivel − entrada del plan) ÷ |entrada del plan − stop_inicial|` (con `nivel = precio` en las salidas
  a mercado): el R que habría dado el plan sin costos. `slippage_r = sg × (nivel − precio) ÷ |entrada del plan −
  stop_inicial|` solo cuando hay nivel (positivo = peor que la orden, así se lee «slippage ≤ 0,1R» de la Puerta 3), y
  `null` en las salidas a mercado. Ver P1.
- **S5 · costo total:** `costo_total_usd = (r_planificado − r_real) × riesgo_usd` = deslizamiento de entrada + deslizamiento
  de salida + swap. Puede ser negativo si el broker llenó mejor que la orden o el swap fue abono; la propiedad «costos nunca
  negativos» del motor sigue valiendo para `costoOperacionUsd`, que esta RF no usa. Ver P2.
- **S6 · dólar observado:** D-06 dice que, mientras no se decida la fuente, se ingresa a mano al cerrar; la firma de
  §4.3 y §6.4 no trae ese dato. Se agrega como sexto parámetro opcional `dolar_observado numeric default null`: la llamada
  con los cinco de la Spec sigue valiendo. `resultado_clp = resultado_usd × dolar_observado`; sin dólar, los dos quedan
  `null`. Ver P3.
- **S7 · datos imposibles:** `precio ≤ 0`, `pasos ≤ 0`, `valor_por_paso ≤ 0` o nulo, entrada del plan igual a
  `stop_inicial` (1R = 0), `cerrada_en` antes de `abierta_en` y `dolar_observado ≤ 0` son error, nunca un número.
- **S8 · filas del journal:** una por señal, en cualquier estado (también `nueva`, `vencida` o `cancelada`); RF-34 filtra.
  §1.5 regla 7 pide que toda señal quede en el journal y RF-26 nombra ejecutadas, ignoradas y rechazadas sin excluir las
  otras. `motivo` = `senales.motivo_rechazo` (donde RF-25 guarda también el de «ignorada», su S4). `notas` = los `texto` de
  `notas_journal` de la señal y de su posición, en orden de `creado_en`.
- **S9 · signo del swap:** `swap_usd` positivo = se pagó, negativo = abono, igual que `financiacion_usd` del backtest
  (`tipos.ts:110`). La pantalla «Cerré» (RF-33) tiene que pedirlo así. Ver P4.
- **S10 · días:** `dias` = fecha UTC de `cerrada_en` menos fecha UTC de `abierta_en` (días calendario, como `diaUtc` del
  motor y el «día 15 calendario desde el llenado» de RN-10).
- **S11 · numeración:** `0014`, después de `0012` (RF-20) y `0013` (RF-25); la misma que da `01-spec-RF-24.md` S1.

## 7. Preguntas abiertas
- P1 · ¿El `slippage_r` mide solo la salida contra el nivel de la orden (stop u objetivo), positivo cuando es peor, y es
  nulo en las salidas a mercado (S4)? Es la cifra que mide la Puerta 3 («slippage ≤ 0,1R») · **Bloquea:** no ·
  **Se resuelve con:** Spec §1.3 Puerta 3, RN-32 y RF-26; mientras, S4.
- P2 · ¿«Costo total» es todo lo que el cierre real perdió frente al plan (deslizamientos y swap, S5), o solo el swap? ·
  **Bloquea:** no · **Se resuelve con:** Spec §6.3 (`costo_total_usd` sin fórmula) y RF-26; mientras, S5.
- P3 · ¿El dólar observado entra como sexto parámetro opcional de `cerrar_posicion` (S6), o la firma de §6.4 se queda con
  cinco y el dólar se carga después por otra vía? · **Bloquea:** no · **Se resuelve con:** Spec §15 D-06 y §7.7; mientras, S6.
- P4 · ¿El swap que ingresa Sergio va con signo positivo cuando lo pagó (como el backtest), aunque el estado de cuenta de
  OANDA lo muestre negativo? · **Bloquea:** no · **Se resuelve con:** Spec §7.3 y RF-33; mientras, S9.

## 8. Fuera de la Spec
- La Spec no da la fórmula de `r_planificado`, `slippage_r` ni `costo_total_usd`: esta spec las fija en S4 y S5 con el
  código del backtest como referencia, y quedan para que Sergio las confirme (P1, P2).
- La firma de `cerrar_posicion` en §4.3 y §6.4 no trae el dólar observado que D-06 manda ingresar a mano al cerrar (S6, P3).
- No hay forma de corregir un cierre mal ingresado (no existe una RPC de corrección en §6.4). Si Sergio la quiere, es una
  RF nueva para la Spec.
