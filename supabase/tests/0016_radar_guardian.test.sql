-- pgTAP · 0016_radar_guardian (RF-24 · C14 a C19 · Spec §4.2 Flujo D · §4.3 · §6.3 · §6.4). Corre con
-- `pnpm supabase test db` contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al
-- final: los secretos de Vault (valores inventados) y las filas. pg_net envía los pedidos solo después del commit, así que
-- con el `rollback` final no sale ninguna llamada real. Datos inventados, insertados como postgres.
-- Orden: catálogo y rechazos (C14) → velas desde el llenado (C17) → evaluación y aviso (C15, C16) → Vault sin la clave
-- (C19) → Vault completo (C18).
begin;
select plan(49);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
-- Parámetros vigentes sin clústeres: limite_posiciones() los exige para abrir una posición.
-- Sin la versión 1 que carga 0023 (tanda #152, RF-20): a lo sumo una vigente (parametros_una_vigente de 0022).
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por) values (
  '{"portafolio": {"clusters": {}, "anti_usd_largos": []}}', 'prueba', true, 'pgtap'
);
insert into public.activos (id, nombre, instrumento_vivo) values ('xauusd', 'Oro (XAU/USD)', 'XAUUSD')
  on conflict (id) do update set instrumento_vivo = excluded.instrumento_vivo;
insert into public.combinaciones (id, estrategia_id, activo_id, timeframe, decision, motivo, variante_gestion, decidido_por)
  values ('00000000-0000-4000-8000-000000001601', 'E5', 'xauusd', '1d', 'activa', 'prueba', 'be_1r', 'criterios pre-registrados')
  on conflict (estrategia_id, activo_id, timeframe) do update set variante_gestion = excluded.variante_gestion;
insert into public.senales (id, combinacion_id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo, pasos)
  select '00000000-0000-4000-8000-000000001611', c.id, 'xauusd', 'E5', 'largo', 'ejecutada', 100, 95, 110, 1
    from public.combinaciones c where c.estrategia_id = 'E5' and c.activo_id = 'xauusd' and c.timeframe = '1d';
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos, abierta_en)
  values
  ('00000000-0000-4000-8000-000000001621', '00000000-0000-4000-8000-000000001611', 'xauusd', 'largo', 'abierta',
   100, 95, 95, 110, 1, '2026-03-02 23:10+00'),
  ('00000000-0000-4000-8000-000000001622', '00000000-0000-4000-8000-000000001611', 'xauusd', 'largo', 'cerrada',
   100, 95, 95, 110, 1, '2026-03-02 23:10+00');

-- ─────────────────────────────── C14 · funciones, permisos y crons ───────────────────────────────
select has_function('public', 'posiciones_guardian', array[]::text[],
                    'C14 · funciones, permisos y crons · existe posiciones_guardian()');
select has_function('public', 'registrar_evaluacion_guardian', array['uuid', 'date', 'text', 'text', 'jsonb'],
                    'C14 · funciones, permisos y crons · existe registrar_evaluacion_guardian(uuid, date, text, text, jsonb)');
select has_function('public', 'lanzar_guardian', array['timestamp with time zone'],
                    'C14 · funciones, permisos y crons · existe lanzar_guardian(timestamptz)');
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.posiciones_guardian()'::regprocedure),
  'C14 · funciones, permisos y crons · posiciones_guardian security definer con search_path vacío'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.registrar_evaluacion_guardian(uuid,date,text,text,jsonb)'::regprocedure),
  'C14 · funciones, permisos y crons · registrar_evaluacion_guardian security definer con search_path vacío'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.lanzar_guardian(timestamptz)'::regprocedure),
  'C14 · funciones, permisos y crons · lanzar_guardian security definer con search_path vacío'
);
select ok(not has_function_privilege('anon', 'public.posiciones_guardian()', 'execute'),
          'C14 · funciones, permisos y crons · anon no ejecuta posiciones_guardian');
select ok(not has_function_privilege('authenticated', 'public.posiciones_guardian()', 'execute'),
          'C14 · funciones, permisos y crons · authenticated no ejecuta posiciones_guardian');
select ok(not has_function_privilege('anon', 'public.registrar_evaluacion_guardian(uuid,date,text,text,jsonb)', 'execute'),
          'C14 · funciones, permisos y crons · anon no ejecuta registrar_evaluacion_guardian');
select ok(not has_function_privilege('authenticated', 'public.registrar_evaluacion_guardian(uuid,date,text,text,jsonb)', 'execute'),
          'C14 · funciones, permisos y crons · authenticated no ejecuta registrar_evaluacion_guardian');
select ok(not has_function_privilege('anon', 'public.lanzar_guardian(timestamptz)', 'execute'),
          'C14 · funciones, permisos y crons · anon no ejecuta lanzar_guardian');
select ok(not has_function_privilege('authenticated', 'public.lanzar_guardian(timestamptz)', 'execute'),
          'C14 · funciones, permisos y crons · authenticated no ejecuta lanzar_guardian');
select ok(has_function_privilege('service_role', 'public.posiciones_guardian()', 'execute'),
          'C14 · funciones, permisos y crons · service_role ejecuta posiciones_guardian');
select ok(has_function_privilege('service_role', 'public.registrar_evaluacion_guardian(uuid,date,text,text,jsonb)', 'execute'),
          'C14 · funciones, permisos y crons · service_role ejecuta registrar_evaluacion_guardian');
select ok(
  exists (select 1 from cron.job j
           where j.jobname = 'lanzar_guardian_2110_utc' and j.schedule = '10 21 * * 1-5'
             and j.command = 'select public.lanzar_guardian()'),
  'C14 · funciones, permisos y crons · cron.job lanzar_guardian_2110_utc a las 21:10 UTC de lunes a viernes'
);
select ok(
  exists (select 1 from cron.job j
           where j.jobname = 'lanzar_guardian_2210_utc' and j.schedule = '10 22 * * 1-5'
             and j.command = 'select public.lanzar_guardian()'),
  'C14 · funciones, permisos y crons · cron.job lanzar_guardian_2210_utc a las 22:10 UTC de lunes a viernes'
);
set local role authenticated;
select throws_ok(
  $$select public.registrar_evaluacion_guardian('00000000-0000-4000-8000-000000001621', '2026-03-10', 't15', 'cerrar', '{}')$$,
  '42501', null,
  'C14 · funciones, permisos y crons · authenticated que llama a registrar_evaluacion_guardian recibe permiso denegado'
);
reset role;
set local role service_role;
select throws_ok(
  $$select public.registrar_evaluacion_guardian('00000000-0000-4000-8000-000000001622', '2026-03-10', 't15', 'cerrar', '{}')$$,
  'P0001', 'registrar_evaluacion_guardian: la posición no está abierta',
  'C14 · funciones, permisos y crons · una posición cerrada no se evalúa'
);
reset role;

-- ─────────────────────────────── C17 · posiciones abiertas con sus velas desde el llenado ───────────────────────────────
-- (a) antes del llenado · (b) y (c) la misma vela con dos alert_name: vale la primera recibida · (d) sin ema50 · (e) vale.
insert into public.eventos_webhook (alert_name, symbol, bar_time, payload, recibido_en) values
  ('e5_xauusd_1d', 'XAUUSD', '2026-03-02 21:00:00+00', '{"c": 99, "hi": 100, "lo": 98, "ema50": 97}', '2026-03-02 21:00:05+00'),
  ('e5_xauusd_1d', 'XAUUSD', '2026-03-03 21:00:00+00', '{"c": 101.5, "hi": 104, "lo": 96, "ema50": 98}', '2026-03-03 21:00:05+00'),
  ('otra_alerta', 'XAUUSD', '2026-03-03 21:00:00+00', '{"c": 120, "hi": 121, "lo": 119, "ema50": 98}', '2026-03-03 21:00:07+00'),
  ('e5_xauusd_1d', 'XAUUSD', '2026-03-04 21:00:00+00', '{"c": 101, "hi": 104, "lo": 96}', '2026-03-04 21:00:05+00'),
  ('e5_xauusd_1d', 'XAUUSD', '2026-03-05 21:00:00+00', '{"c": 102, "hi": 105, "lo": 97, "ema50": 98.5}', '2026-03-05 21:00:05+00');

create temporary table r17 on commit drop as select * from public.posiciones_guardian() where false;
grant select, insert on r17 to service_role;
set local role service_role;
insert into r17 select * from public.posiciones_guardian();
reset role;

select is((select count(*)::int from r17), 1,
          'C17 · posiciones abiertas con sus velas desde el llenado · devuelve solo la posición abierta');
select is(
  (select row(r.id, r.estrategia_id, r.variante_gestion, r.timeframe)::text from r17 r),
  row('00000000-0000-4000-8000-000000001621'::uuid, 'E5', 'be_1r', '1d')::text,
  'C17 · posiciones abiertas con sus velas desde el llenado · estrategia E5, variante be_1r y timeframe 1d de la combinación'
);
select is((select jsonb_array_length(r.velas) from r17 r), 2,
          'C17 · posiciones abiertas con sus velas desde el llenado · dos velas (sin la previa al llenado, sin duplicado ni la sin ema50)');
select is((select (r.velas -> 0 ->> 'ts')::timestamptz from r17 r), '2026-03-03 21:00:05+00'::timestamptz,
          'C17 · posiciones abiertas con sus velas desde el llenado · la primera es la del 2026-03-03');
select is((select (r.velas -> 1 ->> 'ts')::timestamptz from r17 r), '2026-03-05 21:00:05+00'::timestamptz,
          'C17 · posiciones abiertas con sus velas desde el llenado · la segunda es la del 2026-03-05');
select is((select (r.velas -> 0 ->> 'close')::numeric from r17 r), 101.5::numeric,
          'C17 · posiciones abiertas con sus velas desde el llenado · de la vela repetida vale la primera recibida');
select ok(
  (select bool_and(x ?& array['ts', 'high', 'low', 'close', 'ema50']) from r17 r, jsonb_array_elements(r.velas) x),
  'C17 · posiciones abiertas con sus velas desde el llenado · cada vela trae ts, high, low, close y ema50'
);

-- ─────────────────────────────── C15 · t15 genera 🟠 una sola vez por día ───────────────────────────────
create temporary table base_avisos on commit drop as select count(*)::int as n from public.notificaciones;

set local role service_role;
select is(
  public.registrar_evaluacion_guardian('00000000-0000-4000-8000-000000001621', '2026-03-17', 't15', 'cerrar', '{"dias":15}'),
  true,
  'C15 · t15 genera 🟠 una sola vez por día · la primera llamada devuelve true'
);
select is(
  public.registrar_evaluacion_guardian('00000000-0000-4000-8000-000000001621', '2026-03-17', 't15', 'cerrar', '{"dias":15}'),
  false,
  'C15 · t15 genera 🟠 una sola vez por día · la segunda llamada devuelve false'
);
reset role;

select is(
  (select count(*)::int from public.evaluaciones_guardian e
    where e.posicion_id = '00000000-0000-4000-8000-000000001621' and e.dia = '2026-03-17'),
  1,
  'C15 · t15 genera 🟠 una sola vez por día · una evaluación de esa posición y ese día'
);
select is(
  (select e.regla from public.evaluaciones_guardian e
    where e.posicion_id = '00000000-0000-4000-8000-000000001621' and e.dia = '2026-03-17'),
  't15',
  'C15 · t15 genera 🟠 una sola vez por día · con regla t15'
);
select is((select count(*)::int from public.notificaciones) - (select n from base_avisos), 2,
          'C15 · t15 genera 🟠 una sola vez por día · notificaciones gana exactamente 2 filas');
select is(
  (select array_agg(n.canal order by n.canal) from public.notificaciones n
    where n.payload ->> 'posicion_id' = '00000000-0000-4000-8000-000000001621'
      and n.tipo = 'cerrar' and n.prioridad = 'alta' and n.estado = 'pendiente'),
  array['email', 'pushover'],
  'C15 · t15 genera 🟠 una sola vez por día · tipo cerrar, prioridad alta, pendiente, por email y por pushover'
);
select is(
  (select count(*)::int from public.notificaciones n
    where n.payload ->> 'posicion_id' = '00000000-0000-4000-8000-000000001621'
      and n.payload ->> 'regla' = 't15' and n.payload ->> 'accion' = 'cerrar'
      and n.payload ->> 'dia' = '2026-03-17' and n.payload ->> 'dias' = '15'),
  2,
  'C15 · t15 genera 🟠 una sola vez por día · payload con posicion_id, regla, accion, dia y dias'
);

-- ─────────────────────────────── C16 · ninguna se registra sin aviso ───────────────────────────────
set local role service_role;
select is(
  public.registrar_evaluacion_guardian('00000000-0000-4000-8000-000000001621', '2026-03-18', 'ninguna', 'ninguna', '{"dias":16}'),
  true,
  'C16 · ninguna se registra sin aviso · la evaluación se guarda'
);
reset role;
select is(
  (select e.regla from public.evaluaciones_guardian e
    where e.posicion_id = '00000000-0000-4000-8000-000000001621' and e.dia = '2026-03-18'),
  'ninguna',
  'C16 · ninguna se registra sin aviso · una evaluación con regla ninguna'
);
select is((select count(*)::int from public.notificaciones) - (select n from base_avisos), 2,
          'C16 · ninguna se registra sin aviso · notificaciones no crece');

-- ─────────────────────────────── C19 · sin la clave en Vault no lanza y deja error ───────────────────────────────
do $$ begin perform vault.create_secret('http://host.docker.internal:54321', 'supabase_url'); end $$;
create temporary table base_cola on commit drop as select count(*)::int as n from net.http_request_queue;

do $$ begin perform public.lanzar_guardian('2026-06-16 21:10:00+00'); end $$;

select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 0,
          'C19 · sin la clave en Vault no lanza y deja error · la cola de pg_net no crece');
select is(
  (select jsonb_agg(j.detalle) from public.jobs_runs j where j.job = 'lanzar_guardian' and j.estado = 'error'),
  '[{"motivo": "vault_incompleto"}]'::jsonb,
  'C19 · sin la clave en Vault no lanza y deja error · una fila error con vault_incompleto'
);

-- ─────────────────────────────── C18 · lanza a las 17:10 de Nueva York en verano e invierno ───────────────────────────────
do $$ begin perform vault.create_secret('clave-de-prueba-no-real', 'service_role_key'); end $$;

-- Verano (EDT): 21:10 UTC = 17:10 en Nueva York.
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;
do $$ begin perform public.lanzar_guardian('2026-06-16 21:10:00+00'); end $$;
create temporary table pedido_verano on commit drop as select q.* from net.http_request_queue q order by q.id desc limit 1;

select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 1,
          'C18 · lanza a las 17:10 de Nueva York en verano e invierno · en verano la cola gana 1 pedido');
select is((select method from pedido_verano), 'POST',
          'C18 · lanza a las 17:10 de Nueva York en verano e invierno · en verano método POST');
select is((select url from pedido_verano), 'http://host.docker.internal:54321/functions/v1/guardian',
          'C18 · lanza a las 17:10 de Nueva York en verano e invierno · en verano URL de guardian armada con Vault');
select is((select headers ->> 'Authorization' from pedido_verano), 'Bearer clave-de-prueba-no-real',
          'C18 · lanza a las 17:10 de Nueva York en verano e invierno · en verano Authorization con la clave de Vault');
select is(
  (select count(*)::int from public.jobs_runs j, pedido_verano p
    where j.job = 'lanzar_guardian' and j.estado = 'ok' and (j.detalle ->> 'request_id')::bigint = p.id),
  1,
  'C18 · lanza a las 17:10 de Nueva York en verano e invierno · en verano jobs_runs ok con el request_id del pedido'
);

-- Invierno (EST): 22:10 UTC = 17:10 en Nueva York.
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;
do $$ begin perform public.lanzar_guardian('2026-01-13 22:10:00+00'); end $$;
create temporary table pedido_invierno on commit drop as select q.* from net.http_request_queue q order by q.id desc limit 1;

select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 1,
          'C18 · lanza a las 17:10 de Nueva York en verano e invierno · en invierno la cola gana 1 pedido');
select is((select method from pedido_invierno), 'POST',
          'C18 · lanza a las 17:10 de Nueva York en verano e invierno · en invierno método POST');
select is((select url from pedido_invierno), 'http://host.docker.internal:54321/functions/v1/guardian',
          'C18 · lanza a las 17:10 de Nueva York en verano e invierno · en invierno URL de guardian armada con Vault');
select is((select headers ->> 'Authorization' from pedido_invierno), 'Bearer clave-de-prueba-no-real',
          'C18 · lanza a las 17:10 de Nueva York en verano e invierno · en invierno Authorization con la clave de Vault');
select is(
  (select count(*)::int from public.jobs_runs j, pedido_invierno p
    where j.job = 'lanzar_guardian' and j.estado = 'ok' and (j.detalle ->> 'request_id')::bigint = p.id),
  1,
  'C18 · lanza a las 17:10 de Nueva York en verano e invierno · en invierno jobs_runs ok con el request_id del pedido'
);

-- Fuera de hora: 22:10 UTC en verano = 18:10 EDT; 21:10 UTC en invierno = 16:10 EST.
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;
do $$ begin
  perform public.lanzar_guardian('2026-06-16 22:10:00+00');
  perform public.lanzar_guardian('2026-01-13 21:10:00+00');
end $$;

select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 0,
          'C18 · lanza a las 17:10 de Nueva York en verano e invierno · fuera de hora la cola no crece');
select is(
  (select jsonb_agg(j.detalle) from public.jobs_runs j where j.job = 'lanzar_guardian' and j.estado = 'omitido'),
  '[{"motivo": "fuera_de_hora_ny"}, {"motivo": "fuera_de_hora_ny"}]'::jsonb,
  'C18 · lanza a las 17:10 de Nueva York en verano e invierno · fuera de hora dos filas omitido con fuera_de_hora_ny'
);

select * from finish();
rollback;
