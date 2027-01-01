-- pgTAP · 0012_radar_esquema (RF-20 · C1 a C15 · Spec §6.3 · §6.1 · RNF-04). Corre con `pnpm supabase test db` contra
-- la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al final. Datos inventados; los
-- usuarios con correos @ejemplo.invalid. Orden: catálogo (C1–C4, C7–C9, C14, C15), una fila por tabla y lectura bajo
-- RLS (C10), escrituras que fallan (C11, C12), UNIQUE (C6), inserts del service role (C13) y conjuntos cerrados (C5).
begin;
select plan(424);

-- ─────────────────────────────── C1 · tablas y columnas de §6.3 ───────────────────────────────
select has_table('public', t, 'C1 · tablas y columnas de §6.3 · existe ' || t)
  from unnest(array[
    'eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros', 'parametros_semana',
    'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts', 'notas_journal'
  ]) as t;

select has_column('public', t, c, 'C1 · tablas y columnas de §6.3 · ' || t || '.' || c)
  from (values
    ('eventos_webhook', 'id'), ('eventos_webhook', 'alert_name'), ('eventos_webhook', 'symbol'),
    ('eventos_webhook', 'bar_time'), ('eventos_webhook', 'payload'), ('eventos_webhook', 'ip_origen'),
    ('eventos_webhook', 'recibido_en'), ('eventos_webhook', 'procesado_en'),
    ('senales', 'id'), ('senales', 'evento_id'), ('senales', 'combinacion_id'), ('senales', 'activo_id'),
    ('senales', 'estrategia_id'), ('senales', 'lado'), ('senales', 'estado'), ('senales', 'entrada'),
    ('senales', 'stop'), ('senales', 'objetivo'), ('senales', 'pasos'), ('senales', 'riesgo_real_pct'),
    ('senales', 'margen_pct'), ('senales', 'input_snapshot'), ('senales', 'validaciones'),
    ('senales', 'motivo_rechazo'), ('senales', 'parametros_version'), ('senales', 'params_hash'),
    ('senales', 'vence_en'), ('senales', 'explicacion'), ('senales', 'prompt_id'), ('senales', 'llm_rechazado'),
    ('senales', 'creado_en'),
    ('posiciones', 'id'), ('posiciones', 'senal_id'), ('posiciones', 'activo_id'), ('posiciones', 'lado'),
    ('posiciones', 'estado'), ('posiciones', 'entrada_real'), ('posiciones', 'stop_inicial'),
    ('posiciones', 'stop_actual'), ('posiciones', 'objetivo'), ('posiciones', 'pasos'), ('posiciones', 'atr_entrada'),
    ('posiciones', 'sesgo_entrada'), ('posiciones', 'abierta_en'), ('posiciones', 'cerrada_en'),
    ('posiciones', 'precio_cierre'), ('posiciones', 'motivo_cierre'), ('posiciones', 'swap_usd'),
    ('posiciones', 'costo_total_usd'), ('posiciones', 'r_planificado'), ('posiciones', 'r_real'),
    ('posiciones', 'slippage_r'), ('posiciones', 'dias'), ('posiciones', 'resultado_usd'),
    ('posiciones', 'dolar_observado'), ('posiciones', 'resultado_clp'), ('posiciones', 'captura_url'),
    ('posiciones', 'desviacion'), ('posiciones', 'motivo_desviacion'),
    ('evaluaciones_guardian', 'posicion_id'), ('evaluaciones_guardian', 'dia'), ('evaluaciones_guardian', 'datos'),
    ('evaluaciones_guardian', 'regla'), ('evaluaciones_guardian', 'accion'), ('evaluaciones_guardian', 'creado_en'),
    ('parametros', 'version'), ('parametros', 'contenido'), ('parametros', 'motivo'), ('parametros', 'vigente'),
    ('parametros', 'creado_en'), ('parametros', 'creado_por'),
    ('parametros_semana', 'semana'), ('parametros_semana', 'escalon_riesgo_pct'), ('parametros_semana', 'drawdown_pct'),
    ('parametros_semana', 'sesgo'), ('parametros_semana', 'calculado_en'),
    ('eventos_macro', 'fecha_utc'), ('eventos_macro', 'pais'), ('eventos_macro', 'evento'),
    ('eventos_macro', 'impacto'), ('eventos_macro', 'fuente'), ('eventos_macro', 'cargado_el'),
    ('notificaciones', 'id'), ('notificaciones', 'tipo'), ('notificaciones', 'prioridad'), ('notificaciones', 'canal'),
    ('notificaciones', 'payload'), ('notificaciones', 'estado'), ('notificaciones', 'intentos'),
    ('notificaciones', 'proximo_intento'), ('notificaciones', 'enviada_en'), ('notificaciones', 'confirmada_en'),
    ('notificaciones', 'error'),
    ('jobs_runs', 'job'), ('jobs_runs', 'inicio'), ('jobs_runs', 'fin'), ('jobs_runs', 'estado'), ('jobs_runs', 'detalle'),
    ('alertas_tv', 'activo_id'), ('alertas_tv', 'alert_name'), ('alertas_tv', 'ultimo_latido'),
    ('alertas_tv', 'vence_el'), ('alertas_tv', 'estado'),
    ('prompts', 'id'), ('prompts', 'nombre'), ('prompts', 'version'), ('prompts', 'system'), ('prompts', 'schema_json'),
    ('prompts', 'modelo'), ('prompts', 'effort'), ('prompts', 'hash'), ('prompts', 'activo'),
    ('notas_journal', 'posicion_id'), ('notas_journal', 'senal_id'), ('notas_journal', 'texto'),
    ('notas_journal', 'creado_en')
  ) as v (t, c);

-- ─────────────────────────────── C2 · claves primarias, uuid y version serial ───────────────────────────────
select has_pk('public', t, 'C2 · claves primarias, uuid y version serial · ' || t || ' tiene clave primaria')
  from unnest(array[
    'eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros', 'parametros_semana',
    'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts', 'notas_journal'
  ]) as t;
select col_type_is('public', t, 'id', 'uuid', 'C2 · claves primarias, uuid y version serial · ' || t || '.id es uuid')
  from unnest(array['eventos_webhook', 'senales', 'posiciones', 'notificaciones', 'prompts']) as t;
select col_has_default('public', t, 'id', 'C2 · claves primarias, uuid y version serial · ' || t || '.id con valor por defecto')
  from unnest(array['eventos_webhook', 'senales', 'posiciones', 'notificaciones', 'prompts']) as t;
select col_type_is('public', 'parametros', 'version', 'integer', 'C2 · claves primarias, uuid y version serial · parametros.version es integer');
select col_is_pk('public', 'parametros', 'version', 'C2 · claves primarias, uuid y version serial · parametros.version es la clave primaria');
select ok(
  (select column_default like 'nextval(%' from information_schema.columns
    where table_schema = 'public' and table_name = 'parametros' and column_name = 'version'),
  'C2 · claves primarias, uuid y version serial · parametros.version con nextval( por defecto'
);

-- ─────────────────────────────── C3 · tipos UTC, jsonb y boolean ───────────────────────────────
select col_type_is('public', t, c, ty, 'C3 · tipos UTC, jsonb y boolean · ' || t || '.' || c || ' es ' || ty)
  from (values
    ('eventos_webhook', 'bar_time', 'timestamp with time zone'),
    ('eventos_webhook', 'recibido_en', 'timestamp with time zone'),
    ('eventos_webhook', 'procesado_en', 'timestamp with time zone'),
    ('senales', 'vence_en', 'timestamp with time zone'),
    ('senales', 'creado_en', 'timestamp with time zone'),
    ('posiciones', 'abierta_en', 'timestamp with time zone'),
    ('posiciones', 'cerrada_en', 'timestamp with time zone'),
    ('evaluaciones_guardian', 'creado_en', 'timestamp with time zone'),
    ('parametros', 'creado_en', 'timestamp with time zone'),
    ('parametros_semana', 'calculado_en', 'timestamp with time zone'),
    ('eventos_macro', 'fecha_utc', 'timestamp with time zone'),
    ('alertas_tv', 'ultimo_latido', 'timestamp with time zone'),
    ('notificaciones', 'proximo_intento', 'timestamp with time zone'),
    ('notificaciones', 'enviada_en', 'timestamp with time zone'),
    ('notificaciones', 'confirmada_en', 'timestamp with time zone'),
    ('jobs_runs', 'inicio', 'timestamp with time zone'),
    ('jobs_runs', 'fin', 'timestamp with time zone'),
    ('notas_journal', 'creado_en', 'timestamp with time zone'),
    ('eventos_webhook', 'payload', 'jsonb'),
    ('senales', 'input_snapshot', 'jsonb'),
    ('senales', 'explicacion', 'jsonb'),
    ('posiciones', 'sesgo_entrada', 'jsonb'),
    ('evaluaciones_guardian', 'datos', 'jsonb'),
    ('parametros', 'contenido', 'jsonb'),
    ('parametros_semana', 'sesgo', 'jsonb'),
    ('notificaciones', 'payload', 'jsonb'),
    ('jobs_runs', 'detalle', 'jsonb'),
    ('prompts', 'schema_json', 'jsonb'),
    ('senales', 'validaciones', 'jsonb[]'),
    ('parametros', 'vigente', 'boolean'),
    ('senales', 'llm_rechazado', 'boolean'),
    ('posiciones', 'desviacion', 'boolean'),
    ('prompts', 'activo', 'boolean'),
    ('parametros_semana', 'semana', 'date')
  ) as v (t, c, ty);

-- ─────────────────────────────── C4 · creado_en con now() ───────────────────────────────
select col_default_is('public', t, 'creado_en', 'now()', 'C4 · creado_en con now() · ' || t)
  from unnest(array['senales', 'evaluaciones_guardian', 'parametros', 'notas_journal']) as t;

-- ─────────────────────────────── C7 · claves foráneas ───────────────────────────────
select fk_ok('public', 'senales', 'evento_id', 'public', 'eventos_webhook', 'id', 'C7 · claves foráneas · senales.evento_id → eventos_webhook(id)');
select fk_ok('public', 'senales', 'combinacion_id', 'public', 'combinaciones', 'id', 'C7 · claves foráneas · senales.combinacion_id → combinaciones(id)');
select fk_ok('public', 'senales', 'activo_id', 'public', 'activos', 'id', 'C7 · claves foráneas · senales.activo_id → activos(id)');
select fk_ok('public', 'senales', 'estrategia_id', 'public', 'estrategias', 'id', 'C7 · claves foráneas · senales.estrategia_id → estrategias(id)');
select fk_ok('public', 'senales', 'prompt_id', 'public', 'prompts', 'id', 'C7 · claves foráneas · senales.prompt_id → prompts(id)');
select fk_ok('public', 'posiciones', 'senal_id', 'public', 'senales', 'id', 'C7 · claves foráneas · posiciones.senal_id → senales(id)');
select fk_ok('public', 'posiciones', 'activo_id', 'public', 'activos', 'id', 'C7 · claves foráneas · posiciones.activo_id → activos(id)');
select fk_ok('public', 'evaluaciones_guardian', 'posicion_id', 'public', 'posiciones', 'id', 'C7 · claves foráneas · evaluaciones_guardian.posicion_id → posiciones(id)');
select fk_ok('public', 'alertas_tv', 'activo_id', 'public', 'activos', 'id', 'C7 · claves foráneas · alertas_tv.activo_id → activos(id)');
select fk_ok('public', 'notas_journal', 'posicion_id', 'public', 'posiciones', 'id', 'C7 · claves foráneas · notas_journal.posicion_id → posiciones(id)');
select fk_ok('public', 'notas_journal', 'senal_id', 'public', 'senales', 'id', 'C7 · claves foráneas · notas_journal.senal_id → senales(id)');

-- ─────────────────────────────── C8 · RLS y una política de lectura por tabla ───────────────────────────────
select ok(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = t),
  'C8 · RLS y una política de lectura por tabla · ' || t || ' con RLS activa'
) from unnest(array[
    'eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros', 'parametros_semana',
    'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts', 'notas_journal'
  ]) as t;
select policies_are('public', t, array[t || '_leer'], 'C8 · RLS y una política de lectura por tabla · ' || t || ' tiene solo ' || t || '_leer')
  from unnest(array[
    'eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros', 'parametros_semana',
    'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts', 'notas_journal'
  ]) as t;
select ok(
  exists (select 1 from pg_policies p
           where p.schemaname = 'public' and p.tablename = t and p.policyname = t || '_leer'
             and p.cmd = 'SELECT' and p.roles = array['authenticated']::name[] and p.qual like '%es_lector()%'),
  'C8 · RLS y una política de lectura por tabla · ' || t || '_leer: SELECT para authenticated con es_lector()'
) from unnest(array[
    'eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros', 'parametros_semana',
    'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts', 'notas_journal'
  ]) as t;
select is(
  (select count(*)::int from pg_policies p
    where p.schemaname = 'public'
      and p.tablename in ('eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros',
                          'parametros_semana', 'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts',
                          'notas_journal')
      and p.cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')),
  0,
  'C8 · RLS y una política de lectura por tabla · ninguna política de INSERT, UPDATE ni DELETE en las 12'
);

-- ─────────────────────────────── C9 · permisos de anon y authenticated ───────────────────────────────
select table_privs_are('public', t, 'anon', array[]::text[], 'C9 · permisos de anon y authenticated · anon sin permisos en ' || t)
  from unnest(array[
    'eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros', 'parametros_semana',
    'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts', 'notas_journal'
  ]) as t;
select table_privs_are('public', t, 'authenticated', array['SELECT'], 'C9 · permisos de anon y authenticated · authenticated solo lee ' || t)
  from unnest(array[
    'eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros', 'parametros_semana',
    'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts', 'notas_journal'
  ]) as t;

-- ─────────────────────────────── C14 · Realtime en senales y posiciones ───────────────────────────────
select ok(
  exists (select 1 from pg_publication_tables pt
           where pt.pubname = 'supabase_realtime' and pt.schemaname = 'public' and pt.tablename = t),
  'C14 · Realtime en senales y posiciones · supabase_realtime publica public.' || t
) from unnest(array['senales', 'posiciones']) as t;

-- ─────────────────────────────── C15 · canal privado: política en realtime.messages ───────────────────────────────
select ok(
  exists (select 1 from pg_policies p
           where p.schemaname = 'realtime' and p.tablename = 'messages'
             and p.cmd = 'SELECT' and p.roles = array['authenticated']::name[] and p.qual like '%es_lector()%'),
  'C15 · canal privado: política en realtime.messages · SELECT para authenticated con es_lector()'
);

-- ─────────────────────────────── Datos de partida (como postgres): una fila por tabla ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000001201', 'dueno-radar@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000001202', 'lector-radar@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000001203', 'sin-fila-radar@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000001201', 'dueno-radar@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-000000001202', 'lector-radar@ejemplo.invalid', 'lector');
insert into public.activos (id, nombre) values ('prueba12', 'Activo de prueba 0012') on conflict (id) do nothing;

-- Sin la versión 1 que carga 0023 (tanda #152, RF-20): a lo sumo una vigente (parametros_una_vigente de 0022).
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por) values
  ('{"portafolio": {"clusters": {"risk_on": ["spx", "ndx", "btcusdt"]}, "anti_usd_largos": ["eurusd", "xauusd", "spx", "ndx", "btcusdt"]}}',
   'prueba', true, 'pgtap');
insert into public.parametros_semana (semana, escalon_riesgo_pct, drawdown_pct, sesgo)
  values ('2026-12-21', 1, 0, '{"usd_bias": "neutral"}');
insert into public.eventos_macro (fecha_utc, pais, evento, impacto, fuente)
  values ('2026-12-23T13:30:00Z', 'US', 'Evento de prueba', 'alto', 'pgtap');
insert into public.alertas_tv (activo_id, alert_name, ultimo_latido, vence_el, estado)
  values ('prueba12', 'alerta-prueba-12', now(), '2027-01-31', 'sana');
insert into public.eventos_webhook (id, alert_name, symbol, bar_time, payload, ip_origen)
  values ('00000000-0000-4000-8000-000000001211', 'alerta-prueba-12', 'PRUEBA12', '2026-12-23T21:00:00Z', '{}', '192.0.2.1');
insert into public.prompts (id, nombre, version, system, activo)
  values ('00000000-0000-4000-8000-000000001212', 'redactar', 1, 'Texto de prueba', true);
insert into public.senales (id, evento_id, activo_id, lado, estado, entrada, stop, objetivo, pasos, prompt_id, vence_en)
  values ('00000000-0000-4000-8000-000000001213', '00000000-0000-4000-8000-000000001211', 'prueba12', 'largo', 'nueva',
          100, 98, 104, 1, '00000000-0000-4000-8000-000000001212', now() + interval '1 day');
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos)
  values ('00000000-0000-4000-8000-000000001214', '00000000-0000-4000-8000-000000001213', 'prueba12', 'largo', 'abierta',
          100, 98, 98, 104, 1);
insert into public.evaluaciones_guardian (posicion_id, dia, datos, regla, accion)
  values ('00000000-0000-4000-8000-000000001214', '2026-12-24', '{}', 'ninguna', 'mantener');
insert into public.notificaciones (tipo, canal, payload) values ('senal', 'email', '{}');
insert into public.jobs_runs (job, estado, detalle) values ('prueba', 'ok', '{}');
insert into public.notas_journal (senal_id, texto) values ('00000000-0000-4000-8000-000000001213', 'Nota de prueba');

-- ─────────────────────────────── C10 · el ajeno no lee nada, dueño y lector leen ───────────────────────────────
-- En jobs_runs no cuentan las filas que dejan los triggers de 0015 (lanzar_detectar) y 0017 (avisar_notificacion).
-- En prompts cuenta solo la fila del test: 0019 (redactar) siembra el prompt `explicacion` v1.
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001201';
select is(n, 1, 'C10 · el ajeno no lee nada, dueño y lector leen · el dueño ve 1 fila en ' || t)
  from (values
    ('eventos_webhook', (select count(*)::int from public.eventos_webhook)),
    ('senales', (select count(*)::int from public.senales)),
    ('posiciones', (select count(*)::int from public.posiciones)),
    ('evaluaciones_guardian', (select count(*)::int from public.evaluaciones_guardian)),
    ('parametros', (select count(*)::int from public.parametros)),
    ('parametros_semana', (select count(*)::int from public.parametros_semana)),
    ('eventos_macro', (select count(*)::int from public.eventos_macro)),
    ('notificaciones', (select count(*)::int from public.notificaciones)),
    ('jobs_runs', (select count(*)::int from public.jobs_runs where job not in ('lanzar_detectar', 'avisar_notificacion'))),
    ('alertas_tv', (select count(*)::int from public.alertas_tv)),
    ('prompts', (select count(*)::int from public.prompts where id = '00000000-0000-4000-8000-000000001212')),
    ('notas_journal', (select count(*)::int from public.notas_journal))
  ) as v (t, n);

set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001202","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001202';
select is(n, 1, 'C10 · el ajeno no lee nada, dueño y lector leen · el lector ve 1 fila en ' || t)
  from (values
    ('eventos_webhook', (select count(*)::int from public.eventos_webhook)),
    ('senales', (select count(*)::int from public.senales)),
    ('posiciones', (select count(*)::int from public.posiciones)),
    ('evaluaciones_guardian', (select count(*)::int from public.evaluaciones_guardian)),
    ('parametros', (select count(*)::int from public.parametros)),
    ('parametros_semana', (select count(*)::int from public.parametros_semana)),
    ('eventos_macro', (select count(*)::int from public.eventos_macro)),
    ('notificaciones', (select count(*)::int from public.notificaciones)),
    ('jobs_runs', (select count(*)::int from public.jobs_runs where job not in ('lanzar_detectar', 'avisar_notificacion'))),
    ('alertas_tv', (select count(*)::int from public.alertas_tv)),
    ('prompts', (select count(*)::int from public.prompts where id = '00000000-0000-4000-8000-000000001212')),
    ('notas_journal', (select count(*)::int from public.notas_journal))
  ) as v (t, n);

set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001203","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001203';
select is(n, 0, 'C10 · el ajeno no lee nada, dueño y lector leen · el usuario sin fila ve 0 en ' || t)
  from (values
    ('eventos_webhook', (select count(*)::int from public.eventos_webhook)),
    ('senales', (select count(*)::int from public.senales)),
    ('posiciones', (select count(*)::int from public.posiciones)),
    ('evaluaciones_guardian', (select count(*)::int from public.evaluaciones_guardian)),
    ('parametros', (select count(*)::int from public.parametros)),
    ('parametros_semana', (select count(*)::int from public.parametros_semana)),
    ('eventos_macro', (select count(*)::int from public.eventos_macro)),
    ('notificaciones', (select count(*)::int from public.notificaciones)),
    ('jobs_runs', (select count(*)::int from public.jobs_runs)),
    ('alertas_tv', (select count(*)::int from public.alertas_tv)),
    ('prompts', (select count(*)::int from public.prompts)),
    ('notas_journal', (select count(*)::int from public.notas_journal))
  ) as v (t, n);
reset role;

set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select throws_ok(format('select count(*) from public.%I', t), '42501', null,
                 'C10 · el ajeno no lee nada, dueño y lector leen · anon no lee ' || t)
  from unnest(array[
    'eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros', 'parametros_semana',
    'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts', 'notas_journal'
  ]) as t;
reset role;

-- ─────────────────────────────── C11 · authenticated no escribe directo ───────────────────────────────
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001201';
select throws_ok(
  $$update public.senales set estado = 'ejecutada' where id = '00000000-0000-4000-8000-000000001213'$$,
  '42501', null, 'C11 · authenticated no escribe directo · el dueño no hace UPDATE directo a senales'
);
select throws_ok(format('insert into public.%I default values', t), '42501', null,
                 'C11 · authenticated no escribe directo · el dueño no inserta en ' || t)
  from unnest(array[
    'eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros', 'parametros_semana',
    'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts', 'notas_journal'
  ]) as t;
select throws_ok(format('delete from public.%I', t), '42501', null,
                 'C11 · authenticated no escribe directo · el dueño no borra en ' || t)
  from unnest(array[
    'eventos_webhook', 'senales', 'posiciones', 'evaluaciones_guardian', 'parametros', 'parametros_semana',
    'eventos_macro', 'notificaciones', 'jobs_runs', 'alertas_tv', 'prompts', 'notas_journal'
  ]) as t;
reset role;
select is(
  (select estado from public.senales where id = '00000000-0000-4000-8000-000000001213'),
  'nueva',
  'C11 · authenticated no escribe directo · la señal sigue nueva'
);

-- ─────────────────────────────── C12 · solo-agregar también para el service role ───────────────────────────────
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
select throws_ok(q, '42501', null, 'C12 · solo-agregar también para el service role · ' || d)
  from (values
    ($$update public.senales set estado = 'cancelada'$$, 'sin UPDATE en senales'),
    ($$delete from public.senales$$, 'sin DELETE en senales'),
    ($$update public.posiciones set estado = 'cerrada'$$, 'sin UPDATE en posiciones'),
    ($$delete from public.posiciones$$, 'sin DELETE en posiciones'),
    ($$update public.parametros set vigente = false$$, 'sin UPDATE en parametros'),
    ($$delete from public.parametros$$, 'sin DELETE en parametros'),
    ($$update public.prompts set activo = false$$, 'sin UPDATE en prompts'),
    ($$delete from public.prompts$$, 'sin DELETE en prompts')
  ) as v (q, d);
reset role;
select ok(
  (select count(*) = 1 and bool_and(estado = 'nueva') from public.senales)
  and (select count(*) = 1 and bool_and(estado = 'abierta') from public.posiciones)
  and (select count(*) = 1 and bool_and(vigente) from public.parametros)
  and (select count(*) = 1 and bool_and(activo) from public.prompts where id = '00000000-0000-4000-8000-000000001212'),
  'C12 · solo-agregar también para el service role · senales, posiciones, parametros y prompts siguen igual'
);

-- ─────────────────────────────── C6 · UNIQUE de idempotencia ───────────────────────────────
select throws_ok(
  $$insert into public.eventos_webhook (alert_name, symbol, bar_time, payload)
    values ('alerta-prueba-12', 'PRUEBA12', '2026-12-23T21:00:00Z', '{}')$$,
  '23505', null, 'C6 · UNIQUE de idempotencia · eventos_webhook (alert_name, symbol, bar_time)'
);
select throws_ok(
  $$insert into public.senales (evento_id, activo_id, lado)
    values ('00000000-0000-4000-8000-000000001211', 'prueba12', 'largo')$$,
  '23505', null, 'C6 · UNIQUE de idempotencia · senales.evento_id'
);
select throws_ok(
  $$insert into public.eventos_macro (fecha_utc, evento) values ('2026-12-23T13:30:00Z', 'Evento de prueba')$$,
  '23505', null, 'C6 · UNIQUE de idempotencia · eventos_macro (fecha_utc, evento)'
);
select throws_ok(
  $$insert into public.evaluaciones_guardian (posicion_id, dia, regla)
    values ('00000000-0000-4000-8000-000000001214', '2026-12-24', 'be')$$,
  '23505', null, 'C6 · UNIQUE de idempotencia · evaluaciones_guardian (posicion_id, dia)'
);
select is((select count(*)::int from public.eventos_webhook), 1, 'C6 · UNIQUE de idempotencia · eventos_webhook sigue con 1 fila');
select is((select count(*)::int from public.senales), 1, 'C6 · UNIQUE de idempotencia · senales sigue con 1 fila');
select is((select count(*)::int from public.eventos_macro), 1, 'C6 · UNIQUE de idempotencia · eventos_macro sigue con 1 fila');
select is((select count(*)::int from public.evaluaciones_guardian), 1, 'C6 · UNIQUE de idempotencia · evaluaciones_guardian sigue con 1 fila');

-- ─────────────────────────────── C13 · el service role inserta eventos y señales, también rechazadas ───────────────────────────────
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
select lives_ok(
  $$insert into public.eventos_webhook (id, alert_name, symbol, bar_time, payload, ip_origen)
    values ('00000000-0000-4000-8000-000000001221', 'alerta-prueba-12', 'PRUEBA12', '2026-12-24T21:00:00Z', '{}', '192.0.2.1')$$,
  'C13 · el service role inserta eventos y señales, también rechazadas · inserta en eventos_webhook'
);
select lives_ok(
  $$insert into public.senales (id, evento_id, activo_id, lado, estado, motivo_rechazo)
    values ('00000000-0000-4000-8000-000000001222', '00000000-0000-4000-8000-000000001221', 'prueba12', 'largo',
            'rechazada', 'cluster_lleno')$$,
  'C13 · el service role inserta eventos y señales, también rechazadas · inserta una señal rechazada'
);
reset role;
select ok(
  exists (select 1 from public.senales
           where id = '00000000-0000-4000-8000-000000001222' and estado = 'rechazada' and motivo_rechazo = 'cluster_lleno'),
  'C13 · el service role inserta eventos y señales, también rechazadas · la rechazada queda con su estado y su motivo'
);

-- ─────────────────────────────── C5 · conjuntos cerrados de §6.3 ───────────────────────────────
-- Valor fuera del conjunto → 23514, en cada columna.
select throws_ok(q, '23514', null, 'C5 · conjuntos cerrados de §6.3 · ' || d || ' rechaza observacion')
  from (values
    ($$insert into public.alertas_tv (activo_id, alert_name, estado) values ('prueba12', 'x', 'observacion')$$, 'alertas_tv.estado'),
    ($$insert into public.senales (activo_id, lado) values ('prueba12', 'observacion')$$, 'senales.lado'),
    ($$insert into public.senales (activo_id, lado, estado) values ('prueba12', 'largo', 'observacion')$$, 'senales.estado'),
    ($$insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, pasos)
       values ('00000000-0000-4000-8000-000000001213', 'prueba12', 'observacion', 'cerrada', 100, 98, 98, 1)$$, 'posiciones.lado'),
    ($$insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, pasos)
       values ('00000000-0000-4000-8000-000000001213', 'prueba12', 'largo', 'observacion', 100, 98, 98, 1)$$, 'posiciones.estado'),
    ($$insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, pasos, motivo_cierre)
       values ('00000000-0000-4000-8000-000000001213', 'prueba12', 'largo', 'cerrada', 100, 98, 98, 1, 'observacion')$$, 'posiciones.motivo_cierre'),
    ($$insert into public.evaluaciones_guardian (posicion_id, dia, regla)
       values ('00000000-0000-4000-8000-000000001214', '2026-11-01', 'observacion')$$, 'evaluaciones_guardian.regla'),
    ($$insert into public.notificaciones (tipo, canal) values ('observacion', 'email')$$, 'notificaciones.tipo'),
    ($$insert into public.notificaciones (tipo, canal, prioridad) values ('senal', 'email', 'observacion')$$, 'notificaciones.prioridad'),
    ($$insert into public.notificaciones (tipo, canal) values ('senal', 'observacion')$$, 'notificaciones.canal'),
    ($$insert into public.notificaciones (tipo, canal, estado) values ('senal', 'email', 'observacion')$$, 'notificaciones.estado'),
    ($$insert into public.jobs_runs (job, estado) values ('x', 'observacion')$$, 'jobs_runs.estado')
  ) as v (q, d);

-- Cada valor de la lista de §6.3 entra.
select lives_ok(format($$insert into public.alertas_tv (activo_id, alert_name, estado) values ('prueba12', %L, %L)$$, 'a-' || x, x),
                'C5 · conjuntos cerrados de §6.3 · alertas_tv.estado acepta ' || x)
  from unnest(array['sana', 'sin_latido', 'por_expirar', 'expirada']) as x;
select lives_ok(format($$insert into public.senales (activo_id, lado) values ('prueba12', %L)$$, x),
                'C5 · conjuntos cerrados de §6.3 · senales.lado acepta ' || x)
  from unnest(array['largo', 'corto']) as x;
select lives_ok(format($$insert into public.senales (activo_id, lado, estado) values ('prueba12', 'largo', %L)$$, x),
                'C5 · conjuntos cerrados de §6.3 · senales.estado acepta ' || x)
  from unnest(array['nueva', 'notificada', 'ejecutada', 'ignorada', 'rechazada', 'vencida', 'cancelada']) as x;
select lives_ok(format($$insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, pasos)
                         values ('00000000-0000-4000-8000-000000001213', 'prueba12', %L, 'cerrada', 100, 98, 98, 1)$$, x),
                'C5 · conjuntos cerrados de §6.3 · posiciones.lado acepta ' || x)
  from unnest(array['largo', 'corto']) as x;
-- Los estados no cerrados entran de a uno (cada uno se cierra después, para no tocar el límite de 3 de RF-25).
select lives_ok(format($$insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, pasos, motivo_desviacion)
                         values ('00000000-0000-4000-8000-000000001213', 'prueba12', 'largo', %L, 100, 98, 98, 1, 'c5');
                         update public.posiciones set estado = 'cerrada' where motivo_desviacion = 'c5'$$, x),
                'C5 · conjuntos cerrados de §6.3 · posiciones.estado acepta ' || x)
  from unnest(array['abierta', 'breakeven', 'reducida', 'cerrada']) as x;
select lives_ok(format($$insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, pasos, motivo_cierre)
                         values ('00000000-0000-4000-8000-000000001213', 'prueba12', 'largo', 'cerrada', 100, 98, 98, 1, %L)$$, x),
                'C5 · conjuntos cerrados de §6.3 · posiciones.motivo_cierre acepta ' || x)
  from unnest(array['stop', 'tp', 'be', 'trail', 't15', 't25', 'ema50', 'gap', 'manual']) as x;
select lives_ok(format($$insert into public.evaluaciones_guardian (posicion_id, dia, regla)
                         values ('00000000-0000-4000-8000-000000001214', %L, %L)$$, d, x),
                'C5 · conjuntos cerrados de §6.3 · evaluaciones_guardian.regla acepta ' || x)
  from (values ('ema50', '2026-12-01'), ('t15', '2026-12-02'), ('t25', '2026-12-03'), ('gap', '2026-12-04'),
               ('be', '2026-12-07'), ('ninguna', '2026-12-08')) as v (x, d);
select lives_ok(format($$insert into public.notificaciones (tipo, canal) values (%L, 'email')$$, x),
                'C5 · conjuntos cerrados de §6.3 · notificaciones.tipo acepta ' || x)
  from unnest(array['senal', 'cerrar', 'sistema', 'semana', 'informe']) as x;
select lives_ok(format($$insert into public.notificaciones (tipo, canal, prioridad) values ('senal', 'email', %L)$$, x),
                'C5 · conjuntos cerrados de §6.3 · notificaciones.prioridad acepta ' || x)
  from unnest(array['normal', 'alta', 'emergency']) as x;
select lives_ok(format($$insert into public.notificaciones (tipo, canal) values ('senal', %L)$$, x),
                'C5 · conjuntos cerrados de §6.3 · notificaciones.canal acepta ' || x)
  from unnest(array['email', 'pushover', 'telegram']) as x;
select lives_ok(format($$insert into public.notificaciones (tipo, canal, estado) values ('senal', 'email', %L)$$, x),
                'C5 · conjuntos cerrados de §6.3 · notificaciones.estado acepta ' || x)
  from unnest(array['pendiente', 'enviada', 'fallida', 'confirmada']) as x;
select lives_ok(format($$insert into public.jobs_runs (job, estado) values ('x', %L)$$, x),
                'C5 · conjuntos cerrados de §6.3 · jobs_runs.estado acepta ' || x)
  from unnest(array['ok', 'error', 'omitido']) as x;

select * from finish();
rollback;
