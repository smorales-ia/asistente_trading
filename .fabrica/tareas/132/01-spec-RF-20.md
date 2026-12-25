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
