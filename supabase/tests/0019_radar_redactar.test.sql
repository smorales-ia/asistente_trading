-- pgTAP · 0019_radar_redactar (RF-27 · C18 a C22 · Spec §4.2 Flujo B · §4.3 · §6.1 · §6.3 · §7.8). Corre con
-- `pnpm supabase test db` contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al
-- final: los secretos de Vault (valores inventados) y las filas. pg_net envía los pedidos solo después del commit, así que
-- con el `rollback` final no sale ninguna llamada real. Datos inventados, insertados como postgres; correos
-- @ejemplo.invalid. Las señales no llevan `eventos_webhook` ni `combinaciones` (columnas nulables): insertar un evento
-- dispararía `lanzar_detectar` (0015) y movería la cola de pg_net que miden C20 y C21.
-- Orden: catálogo (C18) → guardar_explicacion (C19) → Vault sin la clave (C21) → Vault completo (C21, C20) → prompt (C22).
begin;
select plan(41);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000001901', 'dueno-redactar@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000001901', 'dueno-redactar@ejemplo.invalid', 'dueno');
insert into public.activos (id, nombre) values ('xauusd', 'Oro') on conflict (id) do nothing;

-- Los números de la señal base (spec RF-27 §5).
insert into public.senales (id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo, pasos, riesgo_real_pct, margen_pct)
select v.id::uuid, 'xauusd', 'E5', 'largo', v.estado, 2002, 1972, 2062, 16, 0.96, 3.2032
  from (values
    ('00000000-0000-4000-8000-000000001911', 'nueva'),
    ('00000000-0000-4000-8000-000000001912', 'nueva'),
    ('00000000-0000-4000-8000-000000001913', 'rechazada'),
    ('00000000-0000-4000-8000-000000001914', 'nueva'),
    ('00000000-0000-4000-8000-000000001921', 'nueva'),
    ('00000000-0000-4000-8000-000000001922', 'nueva')
  ) as v (id, estado);

create temporary table base_cola on commit drop as select count(*)::int as n from net.http_request_queue;

-- ─────────────────────────────── C18 · funciones, permisos y trigger ───────────────────────────────
select has_function('public', 'guardar_explicacion', array['uuid', 'jsonb', 'uuid', 'boolean'],
                    'C18 · funciones, permisos y trigger · existe guardar_explicacion(uuid, jsonb, uuid, boolean)');
select has_function('public', 'lanzar_redactar', array[]::text[],
                    'C18 · funciones, permisos y trigger · existe lanzar_redactar()');
select is(
  (select format_type(p.prorettype, null) from pg_proc p
    where p.oid = 'public.guardar_explicacion(uuid, jsonb, uuid, boolean)'::regprocedure),
  'boolean',
  'C18 · funciones, permisos y trigger · guardar_explicacion devuelve boolean'
);
select is(
  (select format_type(p.prorettype, null) from pg_proc p where p.oid = 'public.lanzar_redactar()'::regprocedure),
  'trigger',
  'C18 · funciones, permisos y trigger · lanzar_redactar devuelve trigger'
);
select is(
  (select count(*)::int from pg_proc p
    where p.oid in ('public.guardar_explicacion(uuid, jsonb, uuid, boolean)'::regprocedure,
                    'public.lanzar_redactar()'::regprocedure)
      and p.prosecdef and p.proconfig @> array['search_path=""']),
  2,
  'C18 · funciones, permisos y trigger · las dos son security definer con search_path vacío'
);
select ok(not has_function_privilege('anon', 'public.guardar_explicacion(uuid, jsonb, uuid, boolean)', 'execute'),
          'C18 · funciones, permisos y trigger · anon no ejecuta guardar_explicacion');
select ok(not has_function_privilege('authenticated', 'public.guardar_explicacion(uuid, jsonb, uuid, boolean)', 'execute'),
          'C18 · funciones, permisos y trigger · authenticated no ejecuta guardar_explicacion');
select ok(has_function_privilege('service_role', 'public.guardar_explicacion(uuid, jsonb, uuid, boolean)', 'execute'),
          'C18 · funciones, permisos y trigger · service_role ejecuta guardar_explicacion');
select ok(not has_function_privilege('anon', 'public.lanzar_redactar()', 'execute'),
          'C18 · funciones, permisos y trigger · anon no ejecuta lanzar_redactar');
select ok(not has_function_privilege('authenticated', 'public.lanzar_redactar()', 'execute'),
          'C18 · funciones, permisos y trigger · authenticated no ejecuta lanzar_redactar');
select is(
  (select count(*)::int from information_schema.triggers t
    where t.event_object_schema = 'public' and t.event_object_table = 'notificaciones'
      and t.trigger_name = 'notificaciones_lanzar_redactar'
      and t.action_timing = 'AFTER' and t.event_manipulation = 'UPDATE' and t.action_orientation = 'ROW'
      and t.action_statement like 'EXECUTE FUNCTION %lanzar_redactar()'),
  1,
  'C18 · funciones, permisos y trigger · trigger AFTER UPDATE FOR EACH ROW que ejecuta lanzar_redactar'
);

set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001901","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001901';
select throws_ok(
  $$select public.guardar_explicacion('00000000-0000-4000-8000-000000001911',
      '{"linea_1":"a","linea_2":"b","linea_3":"c","linea_4":"d","linea_5":"e","incoherencias":[]}',
      '00000000-0000-4000-8000-000000000000', false)$$,
  '42501', null,
  'C18 · funciones, permisos y trigger · el dueño con su sesión no puede llamar a guardar_explicacion'
);
reset role;

-- ─────────────────────────────── C19 · guardar_explicacion solo toca la explicación, una vez ───────────────────────────────
create temporary table antes_c19 on commit drop as
  select jsonb_build_object('estado', s.estado, 'entrada', s.entrada, 'stop', s.stop, 'objetivo', s.objetivo,
                            'pasos', s.pasos, 'riesgo_real_pct', s.riesgo_real_pct, 'margen_pct', s.margen_pct) as numeros
    from public.senales s where s.id = '00000000-0000-4000-8000-000000001911';

set local role service_role;
select is(
  public.guardar_explicacion('00000000-0000-4000-8000-000000001911',
    '{"linea_1":"a","linea_2":"b","linea_3":"c","linea_4":"d","linea_5":"e","incoherencias":[]}',
    (select p.id from public.prompts p where p.nombre = 'explicacion' and p.version = 1), false),
  true,
  'C19 · guardar_explicacion solo toca la explicación, una vez · la primera llamada devuelve true'
);
reset role;

select is(
  (select jsonb_build_object('explicacion', s.explicacion, 'prompt_id', s.prompt_id, 'llm_rechazado', s.llm_rechazado)
     from public.senales s where s.id = '00000000-0000-4000-8000-000000001911'),
  jsonb_build_object(
    'explicacion', '{"linea_1":"a","linea_2":"b","linea_3":"c","linea_4":"d","linea_5":"e","incoherencias":[]}'::jsonb,
    'prompt_id', (select p.id from public.prompts p where p.nombre = 'explicacion' and p.version = 1),
    'llm_rechazado', false),
  'C19 · guardar_explicacion solo toca la explicación, una vez · la señal queda con esa explicación, ese prompt y llm_rechazado false'
);
select is(
  (select jsonb_build_object('estado', s.estado, 'entrada', s.entrada, 'stop', s.stop, 'objetivo', s.objetivo,
                             'pasos', s.pasos, 'riesgo_real_pct', s.riesgo_real_pct, 'margen_pct', s.margen_pct)
     from public.senales s where s.id = '00000000-0000-4000-8000-000000001911'),
  (select numeros from antes_c19),
  'C19 · guardar_explicacion solo toca la explicación, una vez · estado y números quedan iguales'
);

create temporary table despues_c19 on commit drop as
  select to_jsonb(s) as fila from public.senales s where s.id = '00000000-0000-4000-8000-000000001911';

set local role service_role;
select is(
  public.guardar_explicacion('00000000-0000-4000-8000-000000001911',
    '{"linea_1":"x","linea_2":"x","linea_3":"x","linea_4":"x","linea_5":"x","incoherencias":["x"]}',
    (select p.id from public.prompts p where p.nombre = 'explicacion' and p.version = 1), false),
  false,
  'C19 · guardar_explicacion solo toca la explicación, una vez · una segunda llamada devuelve false'
);
reset role;
select is(
  (select to_jsonb(s) from public.senales s where s.id = '00000000-0000-4000-8000-000000001911'),
  (select fila from despues_c19),
  'C19 · guardar_explicacion solo toca la explicación, una vez · tras la segunda llamada la fila no cambia'
);

set local role service_role;
select is(
  public.guardar_explicacion('00000000-0000-4000-8000-000000001912', null,
    (select p.id from public.prompts p where p.nombre = 'explicacion' and p.version = 1), true),
  true,
  'C19 · guardar_explicacion solo toca la explicación, una vez · rechazada por radar-core devuelve true'
);
reset role;
select is(
  (select jsonb_build_object('explicacion', s.explicacion, 'prompt_id', s.prompt_id, 'llm_rechazado', s.llm_rechazado)
     from public.senales s where s.id = '00000000-0000-4000-8000-000000001912'),
  jsonb_build_object('explicacion', null,
                     'prompt_id', (select p.id from public.prompts p where p.nombre = 'explicacion' and p.version = 1),
                     'llm_rechazado', true),
  'C19 · guardar_explicacion solo toca la explicación, una vez · queda explicacion nula y llm_rechazado true'
);

set local role service_role;
select throws_ok(
  $$select public.guardar_explicacion('00000000-0000-4000-8000-000000001913',
      '{"linea_1":"a","linea_2":"b","linea_3":"c","linea_4":"d","linea_5":"e","incoherencias":[]}',
      (select p.id from public.prompts p where p.nombre = 'explicacion' and p.version = 1), false)$$,
  'P0001', 'senal_no_notificada',
  'C19 · guardar_explicacion solo toca la explicación, una vez · una señal rechazada falla con senal_no_notificada'
);
select throws_ok(
  $$select public.guardar_explicacion('00000000-0000-4000-8000-000000001914', null,
      (select p.id from public.prompts p where p.nombre = 'explicacion' and p.version = 1), false)$$,
  'P0001', 'explicacion_invalida',
  'C19 · guardar_explicacion solo toca la explicación, una vez · sin explicación y sin rechazo falla con explicacion_invalida'
);
select throws_ok(
  $$select public.guardar_explicacion('00000000-0000-4000-8000-000000001999',
      '{"linea_1":"a","linea_2":"b","linea_3":"c","linea_4":"d","linea_5":"e","incoherencias":[]}',
      (select p.id from public.prompts p where p.nombre = 'explicacion' and p.version = 1), false)$$,
  'P0002', 'senal_no_existe',
  'C19 · guardar_explicacion solo toca la explicación, una vez · una señal que no existe falla con senal_no_existe'
);
reset role;

-- ─────────────────────────────── C21 · sin la clave en Vault deja error ───────────────────────────────
do $$ begin perform vault.create_secret('http://host.docker.internal:54321', 'supabase_url'); end $$;

insert into public.notificaciones (id, tipo, canal, estado, payload) values
  ('00000000-0000-4000-8000-000000001931', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000001922"}'),
  ('00000000-0000-4000-8000-000000001932', 'senal', 'email', 'pendiente', '{}');
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;

set local role service_role;
select lives_ok(
  $$update public.notificaciones set estado = 'enviada', enviada_en = now()
     where id = '00000000-0000-4000-8000-000000001931'$$,
  'C21 · solo una señal notificada lanza; sin Vault deja error · sin service_role_key pasar a enviada no falla'
);
update public.notificaciones set estado = 'enviada', enviada_en = now() where id = '00000000-0000-4000-8000-000000001932';
reset role;

select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  0,
  'C21 · solo una señal notificada lanza; sin Vault deja error · sin service_role_key la cola no crece'
);
select is(
  (select jsonb_agg(j.detalle) from public.jobs_runs j
    where j.job = 'lanzar_redactar' and j.estado = 'error' and j.detalle ? 'senal_id'),
  jsonb_build_array(jsonb_build_object('senal_id', '00000000-0000-4000-8000-000000001922', 'motivo', 'vault_incompleto')),
  'C21 · solo una señal notificada lanza; sin Vault deja error · jobs_runs error con senal_id y vault_incompleto'
);
select is(
  (select jsonb_agg(j.detalle) from public.jobs_runs j
    where j.job = 'lanzar_redactar' and j.estado = 'error' and not (j.detalle ? 'senal_id')),
  '[{"motivo": "sin_senal_id"}]'::jsonb,
  'C21 · solo una señal notificada lanza; sin Vault deja error · un payload sin senal_id deja {"motivo": "sin_senal_id"}'
);

-- ─────────────────────────────── C21 · con Vault completo, solo una señal enviada lanza ───────────────────────────────
do $$ begin perform vault.create_secret('clave-de-prueba-no-real', 'service_role_key'); end $$;
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;

insert into public.notificaciones (id, tipo, canal, estado, payload) values
  ('00000000-0000-4000-8000-000000001941', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000001921"}'),
  ('00000000-0000-4000-8000-000000001942', 'senal', 'pushover', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000001921"}');
select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  0,
  'C21 · solo una señal notificada lanza; sin Vault deja error · insertar una notificación pendiente de señal no lanza'
);

insert into public.notificaciones (id, tipo, prioridad, canal, estado, payload) values
  ('00000000-0000-4000-8000-000000001943', 'cerrar', 'alta', 'email', 'pendiente',
   '{"posicion_id": "00000000-0000-4000-8000-000000001999"}'),
  ('00000000-0000-4000-8000-000000001944', 'senal', 'normal', 'email', 'pendiente',
   '{"senal_id": "00000000-0000-4000-8000-000000001912"}');
set local role service_role;
update public.notificaciones set estado = 'enviada', enviada_en = now() where id = '00000000-0000-4000-8000-000000001943';
reset role;
select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  0,
  'C21 · solo una señal notificada lanza; sin Vault deja error · una notificación cerrar que pasa a enviada no lanza'
);
set local role service_role;
update public.notificaciones set estado = 'fallida' where id = '00000000-0000-4000-8000-000000001944';
reset role;
select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  0,
  'C21 · solo una señal notificada lanza; sin Vault deja error · una notificación de señal que pasa a fallida no lanza'
);

-- ─────────────────────────────── C20 · la primera notificación enviada lanza redactar ───────────────────────────────
set local role service_role;
update public.notificaciones set estado = 'enviada', enviada_en = now() where id = '00000000-0000-4000-8000-000000001941';
reset role;

create temporary table pedido_c20 on commit drop as
  select q.* from net.http_request_queue q order by q.id desc limit 1;

select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  1,
  'C20 · la primera notificación enviada lanza redactar · la cola de pg_net gana exactamente 1 pedido'
);
select is((select method from pedido_c20), 'POST',
          'C20 · la primera notificación enviada lanza redactar · método POST');
select is((select url from pedido_c20), 'http://host.docker.internal:54321/functions/v1/redactar',
          'C20 · la primera notificación enviada lanza redactar · URL de redactar armada con Vault');
select is((select headers ->> 'Authorization' from pedido_c20), 'Bearer clave-de-prueba-no-real',
          'C20 · la primera notificación enviada lanza redactar · Authorization con la clave de Vault');
select is(
  (select convert_from(body, 'utf8')::jsonb from pedido_c20),
  '{"senal_id": "00000000-0000-4000-8000-000000001921"}'::jsonb,
  'C20 · la primera notificación enviada lanza redactar · cuerpo con solo senal_id'
);
select is(
  (select count(*)::int from public.jobs_runs j where j.job = 'lanzar_redactar' and j.estado = 'ok'),
  1,
  'C20 · la primera notificación enviada lanza redactar · jobs_runs gana 1 fila lanzar_redactar ok'
);
select is(
  (select array_agg(c.k order by c.k) from jsonb_object_keys(
     (select j.detalle from public.jobs_runs j where j.job = 'lanzar_redactar' and j.estado = 'ok')
   ) as c (k)),
  array['request_id', 'senal_id'],
  'C20 · la primera notificación enviada lanza redactar · detalle con exactamente senal_id y request_id'
);
select is(
  (select j.detalle from public.jobs_runs j where j.job = 'lanzar_redactar' and j.estado = 'ok'),
  (select jsonb_build_object('senal_id', '00000000-0000-4000-8000-000000001921', 'request_id', p.id) from pedido_c20 p),
  'C20 · la primera notificación enviada lanza redactar · senal_id de la señal y request_id del pedido encolado'
);

set local role service_role;
update public.notificaciones set estado = 'enviada', enviada_en = now() where id = '00000000-0000-4000-8000-000000001942';
reset role;
select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  1,
  'C20 · la primera notificación enviada lanza redactar · al pasar el pushover a enviada la cola no crece'
);

-- ─────────────────────────────── C22 · prompt v1 sembrado ───────────────────────────────
select is(
  (select count(*)::int from public.prompts p
    where p.nombre = 'explicacion' and p.version = 1 and p.activo
      and p.modelo = 'claude-haiku-5-5' and p.effort = 'low'),
  1,
  'C22 · prompt v1 sembrado · una fila explicacion v1 activa con claude-haiku-5-5 y effort low'
);
select is(
  (select p.schema_json ->> 'additionalProperties' from public.prompts p where p.nombre = 'explicacion' and p.version = 1),
  'false',
  'C22 · prompt v1 sembrado · schema_json con additionalProperties false'
);
select ok(
  (select p.hash ~ '^[0-9a-f]{64}$' from public.prompts p where p.nombre = 'explicacion' and p.version = 1),
  'C22 · prompt v1 sembrado · hash de 64 caracteres hexadecimales'
);

select * from finish();
rollback;
