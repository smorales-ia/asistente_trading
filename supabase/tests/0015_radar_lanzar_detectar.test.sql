-- pgTAP · 0015_radar_lanzar_detectar (RF-22 · C1 a C7 · Spec §4.2 Flujo B · §4.3 · §6.1). Corre con
-- `pnpm supabase test db` contra la base local. Todo dentro de una transacción que se deshace al final: los secretos de
-- Vault (valores inventados) y las filas. pg_net envía los pedidos solo después del commit, así que con el `rollback`
-- final no sale ninguna llamada real. Orden: catálogo (C1, C6) → Vault sin la clave (C5) → Vault completo (C2, C3,
-- C7, C4).
begin;
select plan(25);

-- Líneas base, como postgres (dueño de la tabla de pg_net).
create temporary table base_cola on commit drop as select count(*)::int as n from net.http_request_queue;

-- ─────────────────────────────── C1 · función security definer y trigger after insert por fila ───────────────────────────────
select has_extension('pg_net', 'C1 · función security definer y trigger after insert por fila · existe la extensión pg_net');
select has_function('public', 'lanzar_detectar', array[]::text[],
                    'C1 · función security definer y trigger after insert por fila · existe lanzar_detectar()');
select is(
  (select format_type(p.prorettype, null) from pg_proc p where p.oid = 'public.lanzar_detectar()'::regprocedure),
  'trigger',
  'C1 · función security definer y trigger after insert por fila · lanzar_detectar devuelve trigger'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.lanzar_detectar()'::regprocedure),
  'C1 · función security definer y trigger after insert por fila · security definer con search_path vacío'
);
select is(
  (select count(*)::int from information_schema.triggers t
    where t.event_object_schema = 'public' and t.event_object_table = 'eventos_webhook'
      and t.trigger_name = 'eventos_webhook_lanzar_detectar'
      and t.action_timing = 'AFTER' and t.event_manipulation = 'INSERT' and t.action_orientation = 'ROW'
      and t.action_statement like 'EXECUTE FUNCTION %lanzar_detectar()'),
  1,
  'C1 · función security definer y trigger after insert por fila · trigger AFTER INSERT FOR EACH ROW que ejecuta lanzar_detectar'
);

-- ─────────────────────────────── C6 · anon y authenticated no ejecutan lanzar_detectar ───────────────────────────────
select ok(not has_function_privilege('anon', 'public.lanzar_detectar()', 'execute'),
          'C6 · anon y authenticated no ejecutan lanzar_detectar · anon no ejecuta');
select ok(not has_function_privilege('authenticated', 'public.lanzar_detectar()', 'execute'),
          'C6 · anon y authenticated no ejecutan lanzar_detectar · authenticated no ejecuta');

-- ─────────────────────────────── C5 · sin la clave en Vault guarda el evento y deja error en jobs_runs ───────────────────────────────
do $$ begin perform vault.create_secret('http://host.docker.internal:54321', 'supabase_url'); end $$;

set local role service_role;
select lives_ok(
  $$insert into public.eventos_webhook (alert_name, symbol, bar_time, payload)
    values ('E5-xauusd-1d', 'XAUUSD', '2026-12-22 22:00:00+00', '{"v":1,"s":"ninguna"}')$$,
  'C5 · sin la clave en Vault guarda el evento y deja error en jobs_runs · la inserción no falla'
);
reset role;

select is(
  (select count(*)::int from public.eventos_webhook
    where alert_name = 'E5-xauusd-1d' and symbol = 'XAUUSD' and bar_time = '2026-12-22 22:00:00+00'),
  1,
  'C5 · sin la clave en Vault guarda el evento y deja error en jobs_runs · el evento quedó guardado'
);
select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  0,
  'C5 · sin la clave en Vault guarda el evento y deja error en jobs_runs · no se encoló ningún pedido'
);
select is(
  (select jsonb_agg(j.detalle) from public.jobs_runs j where j.job = 'lanzar_detectar' and j.estado = 'error'),
  (select jsonb_build_array(jsonb_build_object('evento_id', e.id, 'motivo', 'vault_incompleto'))
     from public.eventos_webhook e
    where e.alert_name = 'E5-xauusd-1d' and e.symbol = 'XAUUSD' and e.bar_time = '2026-12-22 22:00:00+00'),
  'C5 · sin la clave en Vault guarda el evento y deja error en jobs_runs · una fila error con evento_id y vault_incompleto'
);

-- ─────────────────────────────── C2 · en local llama a host.docker.internal con la clave de Vault ───────────────────────────────
do $$ begin perform vault.create_secret('clave-de-prueba-no-real', 'service_role_key'); end $$;
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;

set local role service_role;
insert into public.eventos_webhook (alert_name, symbol, bar_time, payload)
  values ('E5-xauusd-1d', 'XAUUSD', '2026-12-23 22:00:00+00', '{"v":1,"s":"ninguna"}');
reset role;

create temporary table evento_c2 on commit drop as
  select e.id from public.eventos_webhook e
   where e.alert_name = 'E5-xauusd-1d' and e.symbol = 'XAUUSD' and e.bar_time = '2026-12-23 22:00:00+00';
create temporary table pedido_c2 on commit drop as
  select q.* from net.http_request_queue q order by q.id desc limit 1;

select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  1,
  'C2 · en local llama a host.docker.internal con la clave de Vault · la cola de pg_net gana exactamente 1 pedido'
);
select is((select method from pedido_c2), 'POST',
          'C2 · en local llama a host.docker.internal con la clave de Vault · método POST');
select is((select url from pedido_c2), 'http://host.docker.internal:54321/functions/v1/detectar',
          'C2 · en local llama a host.docker.internal con la clave de Vault · URL de detectar armada con Vault');
select is((select headers ->> 'Authorization' from pedido_c2), 'Bearer clave-de-prueba-no-real',
          'C2 · en local llama a host.docker.internal con la clave de Vault · Authorization con la clave de Vault');
select is((select headers ->> 'Content-Type' from pedido_c2), 'application/json',
          'C2 · en local llama a host.docker.internal con la clave de Vault · Content-Type application/json');
select is(
  (select convert_from(body, 'utf8')::jsonb from pedido_c2),
  (select jsonb_build_object('evento_id', id) from evento_c2),
  'C2 · en local llama a host.docker.internal con la clave de Vault · cuerpo con solo evento_id'
);

-- ─────────────────────────────── C3 · jobs_runs registra la invocación ───────────────────────────────
select is(
  (select count(*)::int from public.jobs_runs j
    where j.job = 'lanzar_detectar' and j.estado = 'ok' and j.inicio is not null and j.fin is not null),
  1,
  'C3 · jobs_runs registra la invocación · una fila ok con inicio y fin'
);
select is(
  (select array_agg(c.k order by c.n) from jsonb_object_keys(
     (select j.detalle from public.jobs_runs j where j.job = 'lanzar_detectar' and j.estado = 'ok')
   ) with ordinality as c(k, n)),
  array['evento_id', 'request_id'],
  'C3 · jobs_runs registra la invocación · detalle con las claves evento_id y request_id'
);
select is(
  (select j.detalle from public.jobs_runs j where j.job = 'lanzar_detectar' and j.estado = 'ok'),
  (select jsonb_build_object('evento_id', e.id, 'request_id', p.id) from evento_c2 e, pedido_c2 p),
  'C3 · jobs_runs registra la invocación · evento_id de la fila y request_id del pedido encolado'
);

-- ─────────────────────────────── C7 · el trigger no toca la fila del evento ───────────────────────────────
select is(
  (select e.procesado_en is null and e.payload = '{"v":1,"s":"ninguna"}'::jsonb
     from public.eventos_webhook e join evento_c2 using (id)),
  true,
  'C7 · el trigger no toca la fila del evento · procesado_en sigue nulo y payload igual'
);

-- ─────────────────────────────── C4 · un duplicado no lanza un segundo detectar ───────────────────────────────
create temporary table antes_c4 on commit drop as
  select (select count(*)::int from net.http_request_queue) as cola,
         (select count(*)::int from public.jobs_runs where job = 'lanzar_detectar') as jobs;

set local role service_role;
insert into public.eventos_webhook (alert_name, symbol, bar_time, payload)
  values ('E5-xauusd-1d', 'XAUUSD', '2026-12-23 22:00:00+00', '{"v":1,"s":"ninguna"}')
  on conflict (alert_name, symbol, bar_time) do nothing;
reset role;

select is(
  (select count(*)::int from public.eventos_webhook
    where alert_name = 'E5-xauusd-1d' and symbol = 'XAUUSD' and bar_time = '2026-12-23 22:00:00+00'),
  1,
  'C4 · un duplicado no lanza un segundo detectar · sigue 1 fila de esa terna'
);
select is(
  (select count(*)::int from net.http_request_queue) - (select cola from antes_c4)
    + (select count(*)::int from public.jobs_runs where job = 'lanzar_detectar') - (select jobs from antes_c4),
  0,
  'C4 · un duplicado no lanza un segundo detectar · la cola de pg_net y jobs_runs no crecen'
);

set local role service_role;
insert into public.eventos_webhook (alert_name, symbol, bar_time, payload)
  values ('E5-xauusd-1d', 'XAUUSD', '2026-12-24 22:00:00+00', '{"v":1,"s":"ninguna"}')
  on conflict (alert_name, symbol, bar_time) do nothing;
reset role;

select is(
  (select count(*)::int from net.http_request_queue) - (select cola from antes_c4),
  1,
  'C4 · un duplicado no lanza un segundo detectar · con otra vela la cola de pg_net crece en 1'
);
select is(
  (select count(*)::int from public.jobs_runs where job = 'lanzar_detectar') - (select jobs from antes_c4),
  1,
  'C4 · un duplicado no lanza un segundo detectar · con otra vela jobs_runs crece en 1'
);

select * from finish();
rollback;
