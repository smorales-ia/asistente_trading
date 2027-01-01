-- pgTAP · 0018_radar_observabilidad (RF-37 · C11 a C17 · Spec §4.3 · §6.3 · §6.4 · RNF-06). Corre con
-- `pnpm supabase test db` contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al
-- final: los secretos de Vault (valores inventados) y las filas. pg_net envía los pedidos solo después del commit, así que
-- con el `rollback` final no sale ningún ping real. Orden: catálogo (C11) → ping por estado final (C12 a C15) → cron de
-- vencimiento (C16, C17).
begin;
select plan(26);

create temporary table base_cola on commit drop as select count(*)::int as n from net.http_request_queue;

-- ─────────────────────────────── C11 · funciones, trigger, permisos y cron ───────────────────────────────
select has_function('public', 'ping_healthchecks', array[]::text[],
                    'C11 · funciones, trigger, permisos y cron · existe ping_healthchecks()');
select has_function('public', 'cron_vencer_senales', array[]::text[],
                    'C11 · funciones, trigger, permisos y cron · existe cron_vencer_senales()');
select is(
  (select format_type(p.prorettype, null) from pg_proc p where p.oid = 'public.ping_healthchecks()'::regprocedure),
  'trigger',
  'C11 · funciones, trigger, permisos y cron · ping_healthchecks devuelve trigger'
);
select is(
  (select count(*)::int from pg_proc p
    where p.oid in ('public.ping_healthchecks()'::regprocedure, 'public.cron_vencer_senales()'::regprocedure)
      and p.prosecdef and p.proconfig @> array['search_path=""']),
  2,
  'C11 · funciones, trigger, permisos y cron · las dos son security definer con search_path vacío'
);
select is(
  (select array_agg(t.event_manipulation::text order by t.event_manipulation) from information_schema.triggers t
    where t.event_object_schema = 'public' and t.event_object_table = 'jobs_runs'
      and t.trigger_name = 'jobs_runs_ping_healthchecks'
      and t.action_timing = 'AFTER' and t.action_orientation = 'ROW'
      and t.action_statement like 'EXECUTE FUNCTION %ping_healthchecks()'),
  array['INSERT', 'UPDATE'],
  'C11 · funciones, trigger, permisos y cron · trigger AFTER INSERT OR UPDATE FOR EACH ROW que ejecuta ping_healthchecks'
);
select ok(
  not has_function_privilege('anon', 'public.ping_healthchecks()', 'execute')
  and not has_function_privilege('anon', 'public.cron_vencer_senales()', 'execute'),
  'C11 · funciones, trigger, permisos y cron · anon no ejecuta ninguna'
);
select ok(
  not has_function_privilege('authenticated', 'public.ping_healthchecks()', 'execute')
  and not has_function_privilege('authenticated', 'public.cron_vencer_senales()', 'execute'),
  'C11 · funciones, trigger, permisos y cron · authenticated no ejecuta ninguna'
);
select ok(
  not has_function_privilege('service_role', 'public.ping_healthchecks()', 'execute')
  and not has_function_privilege('service_role', 'public.cron_vencer_senales()', 'execute'),
  'C11 · funciones, trigger, permisos y cron · service_role no ejecuta ninguna'
);
select ok(
  exists (select 1 from cron.job j
           where j.jobname = 'vencer_senales' and j.schedule = '*/15 * * * *'
             and j.command = 'select public.cron_vencer_senales()'
             and j.command like '%vencer_senales()%'),
  'C11 · funciones, trigger, permisos y cron · cron.job vencer_senales cada 15 minutos con el comando nuevo'
);

-- ─────────────────────────────── C12 · ok u omitido hacen ping ───────────────────────────────
do $$ begin perform vault.create_secret('http://host.docker.internal:8000/ping/prueba-1', 'healthchecks_vencer_senales'); end $$;

set local role service_role;
insert into public.jobs_runs (job, inicio, fin, estado) values ('vencer_senales', now(), now(), 'ok');
reset role;
select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 1,
          'C12 · ok u omitido hacen ping · una fila ok encola exactamente 1 pedido');
select ok(
  (select q.method = 'GET' and q.url = 'http://host.docker.internal:8000/ping/prueba-1'
     from net.http_request_queue q order by q.id desc limit 1),
  'C12 · ok u omitido hacen ping · GET a la URL de Vault'
);
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;
set local role service_role;
insert into public.jobs_runs (job, inicio, fin, estado) values ('vencer_senales', now(), now(), 'omitido');
reset role;
select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 1,
          'C12 · ok u omitido hacen ping · una fila omitido encola exactamente 1 pedido');
select ok(
  (select q.method = 'GET' and q.url = 'http://host.docker.internal:8000/ping/prueba-1'
     from net.http_request_queue q order by q.id desc limit 1),
  'C12 · ok u omitido hacen ping · también GET a la URL de Vault'
);

-- ─────────────────────────────── C13 · un error no hace ping ───────────────────────────────
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;
set local role service_role;
insert into public.jobs_runs (id, job, inicio, fin, estado)
  values ('00000000-0000-4000-8000-000000001301', 'vencer_senales', now(), now(), 'error');
reset role;
select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 0,
          'C13 · un error no hace ping · la cola no crece');
select ok(exists (select 1 from public.jobs_runs j where j.id = '00000000-0000-4000-8000-000000001301'),
          'C13 · un error no hace ping · la fila queda en jobs_runs');

-- ─────────────────────────────── C14 · un ping por llegada a un estado final ───────────────────────────────
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;
set local role service_role;
insert into public.jobs_runs (id, job, inicio) values ('00000000-0000-4000-8000-000000001401', 'vencer_senales', now());
reset role;
select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 0,
          'C14 · un ping por llegada a un estado final · la inserción sin estado no hace ping');
set local role service_role;
update public.jobs_runs set estado = 'ok', fin = now() where id = '00000000-0000-4000-8000-000000001401';
reset role;
select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 1,
          'C14 · un ping por llegada a un estado final · llegar a ok hace 1 ping');
set local role service_role;
update public.jobs_runs set detalle = '{"x": 1}' where id = '00000000-0000-4000-8000-000000001401';
reset role;
select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 1,
          'C14 · un ping por llegada a un estado final · cambiar solo el detalle no hace otro ping');

-- ─────────────────────────────── C15 · sin clave en Vault no hay ping ni error ───────────────────────────────
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;
set local role service_role;
insert into public.jobs_runs (id, job, inicio, fin, estado) values
  ('00000000-0000-4000-8000-000000001501', 'detectar', now(), now(), 'ok'),
  ('00000000-0000-4000-8000-000000001502', 'RD-watchdog', now(), now(), 'ok');
reset role;
select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 0,
          'C15 · sin clave en Vault no hay ping ni error · la cola no crece');
select is(
  (select count(*)::int from public.jobs_runs j
    where j.id in ('00000000-0000-4000-8000-000000001501', '00000000-0000-4000-8000-000000001502')),
  2,
  'C15 · sin clave en Vault no hay ping ni error · las dos filas quedan en jobs_runs'
);

-- ─────────────────────────────── C16 · el cron de vencer_senales deja jobs_runs y ping ───────────────────────────────
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;
create temporary table antes_c16 on commit drop as select j.id from public.jobs_runs j where j.job = 'vencer_senales';
do $$ begin execute (select j.command from cron.job j where j.jobname = 'vencer_senales'); end $$;
select is(
  (select count(*)::int from public.jobs_runs j where j.job = 'vencer_senales' and j.id not in (select id from antes_c16)),
  1,
  'C16 · el cron de vencer_senales deja jobs_runs y ping · jobs_runs gana exactamente 1 fila'
);
select ok(
  (select j.estado = 'ok' and j.detalle = '{}'::jsonb and j.inicio is not null and j.fin is not null and j.fin >= j.inicio
     from public.jobs_runs j where j.job = 'vencer_senales' and j.id not in (select id from antes_c16)),
  'C16 · el cron de vencer_senales deja jobs_runs y ping · ok, detalle vacío, con inicio y fin'
);
select ok(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola) = 1
  and (select q.method = 'GET' and q.url = 'http://host.docker.internal:8000/ping/prueba-1'
         from net.http_request_queue q order by q.id desc limit 1),
  'C16 · el cron de vencer_senales deja jobs_runs y ping · la cola gana 1 GET a la URL de Vault'
);

-- ─────────────────────────────── C17 · un fallo del cron queda en error sin ping ───────────────────────────────
create or replace function public.vencer_senales()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'forzado 2650.5';
end;
$$;
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;
delete from antes_c16;
insert into antes_c16 select j.id from public.jobs_runs j where j.job = 'vencer_senales';
select lives_ok($$select public.cron_vencer_senales()$$,
                'C17 · un fallo del cron queda en error sin ping · la llamada no lanza error');
select is(
  (select jsonb_agg(jsonb_build_object('estado', j.estado, 'detalle', j.detalle))
     from public.jobs_runs j where j.job = 'vencer_senales' and j.id not in (select id from antes_c16)),
  '[{"estado": "error", "detalle": {"sqlstate": "P0001"}}]'::jsonb,
  'C17 · un fallo del cron queda en error sin ping · 1 fila error con solo el SQLSTATE'
);
select is((select count(*)::int from net.http_request_queue) - (select n from base_cola), 0,
          'C17 · un fallo del cron queda en error sin ping · la cola no crece');

select * from finish();
rollback;
