-- pgTAP · 0021_radar_sistema (RF-35 · C1 a C5 · Spec §8.3 Sistema · §4.2 Flujos B y E · §6.3). Corre con
-- `pnpm supabase test db` contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al
-- final: los secretos de Vault (valores inventados) y las filas; pg_net envía los pedidos solo después del commit, así
-- que con el `rollback` final no sale ninguna llamada. Datos inventados, insertados como postgres; correos
-- @ejemplo.invalid. El activo `xauusd` es el de la semilla («Oro (XAU/USD)»).
begin;
select plan(42);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'dueno-sistema@ejemplo.invalid'),
  ('22222222-2222-2222-2222-222222222222', 'lector-sistema@ejemplo.invalid'),
  ('44444444-4444-4444-4444-444444444444', 'ajeno-sistema@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('11111111-1111-1111-1111-111111111111', 'dueno-sistema@ejemplo.invalid', 'dueno'),
  ('22222222-2222-2222-2222-222222222222', 'lector-sistema@ejemplo.invalid', 'lector');
insert into public.activos (id, nombre) values ('xauusd', 'Oro (XAU/USD)')
  on conflict (id) do update set nombre = excluded.nombre;
update public.activos
   set session_close_utc = '{"invierno": "22:00", "verano": "21:00"}', horario_mercado = null
 where id = 'xauusd';
delete from public.alertas_tv;
insert into public.alertas_tv (id, activo_id, alert_name, ultimo_latido, vence_el) values
  ('00000000-0000-4000-8000-000000002101', 'xauusd', 'e5_xauusd_1d', '2026-03-02 22:00:00+00', '2026-04-30');

-- Sesión del dueño (el rol se pone y se saca en cada criterio).
set local "request.jwt.claims" to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
set local "request.jwt.claim.sub" to '11111111-1111-1111-1111-111111111111';

-- ─────────────────────────────── C1 · funciones, seguridad y permisos ───────────────────────────────
select has_function('public', 'semaforo_alertas_tv', array['timestamp with time zone'],
                    'C1 · funciones, seguridad y permisos · existe semaforo_alertas_tv(timestamptz)');
select has_function('public', 'reintentar_notificacion', array['uuid'],
                    'C1 · funciones, seguridad y permisos · existe reintentar_notificacion(uuid)');
select ok(
  (select not p.prosecdef and p.provolatile = 's' and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.semaforo_alertas_tv(timestamptz)'::regprocedure),
  'C1 · funciones, seguridad y permisos · semaforo_alertas_tv es security invoker, stable y con search_path vacío'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.reintentar_notificacion(uuid)'::regprocedure),
  'C1 · funciones, seguridad y permisos · reintentar_notificacion es security definer con search_path vacío'
);
select ok(has_function_privilege('authenticated', 'public.semaforo_alertas_tv(timestamptz)', 'execute'),
          'C1 · funciones, seguridad y permisos · authenticated ejecuta semaforo_alertas_tv');
select ok(has_function_privilege('authenticated', 'public.reintentar_notificacion(uuid)', 'execute'),
          'C1 · funciones, seguridad y permisos · authenticated ejecuta reintentar_notificacion');
select ok(not has_function_privilege('anon', 'public.semaforo_alertas_tv(timestamptz)', 'execute'),
          'C1 · funciones, seguridad y permisos · anon no ejecuta semaforo_alertas_tv');
select ok(not has_function_privilege('anon', 'public.reintentar_notificacion(uuid)', 'execute'),
          'C1 · funciones, seguridad y permisos · anon no ejecuta reintentar_notificacion');

-- ─────────────────────────────── C2 · sin latido tras el cierre de sesión del activo ───────────────────────────────
-- (a) martes 03-03 tras el cierre (22:00 UTC en invierno de NY), latido del lunes.
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'sin_latido',
          'C2 · sin latido tras el cierre de sesión del activo · (a) martes tras el cierre con latido del lunes: sin_latido');
select ok(
  (select count(*) = 1 and bool_and(s.activo_nombre = 'Oro (XAU/USD)' and s.alert_name = 'e5_xauusd_1d'
                                     and s.vence_el = '2026-04-30'::date and s.activo_id = 'xauusd')
     from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s),
  'C2 · sin latido tras el cierre de sesión del activo · una fila con activo_nombre, alert_name y vence_el'
);
reset role;
-- (b) mismo instante, latido de hoy.
update public.alertas_tv set ultimo_latido = '2026-03-03 22:00:00+00' where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'sana',
          'C2 · sin latido tras el cierre de sesión del activo · (b) martes con el latido de hoy: sana');
reset role;
-- (c) martes antes del cierre, latido del lunes.
update public.alertas_tv set ultimo_latido = '2026-03-02 22:00:00+00' where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 21:00:00+00') s), 'sana',
          'C2 · sin latido tras el cierre de sesión del activo · (c) martes antes del cierre con latido del lunes: sana');
reset role;
-- (d) domingo, latido del viernes.
update public.alertas_tv set ultimo_latido = '2026-03-06 22:00:00+00' where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-08 15:00:00+00') s), 'sana',
          'C2 · sin latido tras el cierre de sesión del activo · (d) domingo con latido del viernes: sana');
-- (e) lunes 03-09 con horario de verano de NY (cierre 21:00 UTC), latido del viernes.
select is((select s.estado from public.semaforo_alertas_tv('2026-03-09 21:30:00+00') s), 'sin_latido',
          'C2 · sin latido tras el cierre de sesión del activo · (e) lunes con horario de verano y latido del viernes: sin_latido');
reset role;
-- (f) ídem, latido del lunes a las 21:00 UTC.
update public.alertas_tv set ultimo_latido = '2026-03-09 21:00:00+00' where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-09 21:30:00+00') s), 'sana',
          'C2 · sin latido tras el cierre de sesión del activo · (f) lunes con horario de verano y latido del lunes: sana');
reset role;
-- (g) sin latido nunca.
update public.alertas_tv set ultimo_latido = null where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'sin_latido',
          'C2 · sin latido tras el cierre de sesión del activo · (g) sin latido nunca: sin_latido');
reset role;

-- ─────────────────────────────── C3 · por expirar, expirada, feriado y cierre de respaldo ───────────────────────────────
update public.alertas_tv set ultimo_latido = '2026-03-03 22:00:00+00', vence_el = '2026-03-09' where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'por_expirar',
          'C3 · por expirar, expirada, feriado y cierre de respaldo · vence en 6 días: por_expirar');
reset role;
update public.alertas_tv set vence_el = '2026-03-10' where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'sana',
          'C3 · por expirar, expirada, feriado y cierre de respaldo · vence en 7 días: sana');
reset role;
update public.alertas_tv set vence_el = '2026-03-03' where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'por_expirar',
          'C3 · por expirar, expirada, feriado y cierre de respaldo · vence hoy: por_expirar');
reset role;
update public.alertas_tv set vence_el = '2026-03-02' where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'expirada',
          'C3 · por expirar, expirada, feriado y cierre de respaldo · venció ayer: expirada');
reset role;
update public.alertas_tv set vence_el = null where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'sana',
          'C3 · por expirar, expirada, feriado y cierre de respaldo · sin vence_el: sana');
reset role;
update public.alertas_tv set vence_el = '2026-03-02', ultimo_latido = '2026-03-02 22:00:00+00' where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'expirada',
          'C3 · por expirar, expirada, feriado y cierre de respaldo · expirada gana a sin latido');
reset role;
update public.alertas_tv set vence_el = '2026-03-05' where alert_name = 'e5_xauusd_1d';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'sin_latido',
          'C3 · por expirar, expirada, feriado y cierre de respaldo · sin latido gana a por expirar');
reset role;
update public.alertas_tv set vence_el = '2026-04-30' where alert_name = 'e5_xauusd_1d';
update public.activos set horario_mercado = '{"dias": [1, 2, 3, 4, 5], "feriados": ["2026-03-03"]}' where id = 'xauusd';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 23:00:00+00') s), 'sana',
          'C3 · por expirar, expirada, feriado y cierre de respaldo · martes feriado: rige el cierre del lunes, sana');
reset role;
update public.activos set horario_mercado = null, session_close_utc = null where id = 'xauusd';
set local role authenticated;
select is((select s.estado from public.semaforo_alertas_tv('2026-03-03 22:30:00+00') s), 'sin_latido',
          'C3 · por expirar, expirada, feriado y cierre de respaldo · sin session_close_utc rige 17:00 NY (22:00 UTC): sin_latido');
reset role;
update public.activos set session_close_utc = '{"invierno": "22:00", "verano": "21:00"}' where id = 'xauusd';

-- ─────────────────────────────── C4 · el ajeno no ve alertas ───────────────────────────────
set local role authenticated;
select is((select count(*)::int from public.semaforo_alertas_tv()), 1, 'C4 · el ajeno no ve alertas · el dueño ve 1');
set local "request.jwt.claims" to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
set local "request.jwt.claim.sub" to '22222222-2222-2222-2222-222222222222';
select is((select count(*)::int from public.semaforo_alertas_tv()), 1, 'C4 · el ajeno no ve alertas · el lector ve 1');
set local "request.jwt.claims" to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
set local "request.jwt.claim.sub" to '44444444-4444-4444-4444-444444444444';
select is((select count(*)::int from public.semaforo_alertas_tv()), 0, 'C4 · el ajeno no ve alertas · el ajeno ve 0');
reset role;
set local "request.jwt.claims" to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
set local "request.jwt.claim.sub" to '11111111-1111-1111-1111-111111111111';

-- ─────────────────────────────── C5 · reintentar solo una fallida y solo el dueño ───────────────────────────────
do $$ begin perform vault.create_secret('http://host.docker.internal:5678/webhook/pruebas/notificar', 'n8n_notificar_url'); end $$;
do $$ begin perform vault.create_secret('secreto-de-prueba-0021', 'n8n_webhook_secret'); end $$;
insert into public.notificaciones (id, tipo, prioridad, canal, estado, intentos, error) values
  ('33333333-3333-3333-3333-333333333333', 'senal', 'normal', 'email', 'fallida', 3, 'resend 500');
create temporary table base_c5 on commit drop as
  select (select count(*)::int from net.http_request_queue) as cola,
         (select count(*)::int from public.jobs_runs where job = 'avisar_notificacion' and estado = 'ok') as jobs;

set local role authenticated;
select is(public.reintentar_notificacion('33333333-3333-3333-3333-333333333333'), 'pendiente',
          'C5 · reintentar solo una fallida y solo el dueño · el dueño reintenta y recibe pendiente');
reset role;
select ok(
  (select n.estado = 'pendiente' and n.intentos = 1 and n.error is null from public.notificaciones n
    where n.id = '33333333-3333-3333-3333-333333333333'),
  'C5 · reintentar solo una fallida y solo el dueño · la fila queda pendiente, con 1 intento y sin error'
);
select is((select n.proximo_intento from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
          now() + interval '1 minute',
          'C5 · reintentar solo una fallida y solo el dueño · proximo_intento = now() + 1 minuto');
select is((select count(*)::int from net.http_request_queue) - (select cola from base_c5), 1,
          'C5 · reintentar solo una fallida y solo el dueño · se encoló 1 pedido a n8n');
select is((select count(*)::int from public.jobs_runs where job = 'avisar_notificacion' and estado = 'ok') - (select jobs from base_c5), 1,
          'C5 · reintentar solo una fallida y solo el dueño · jobs_runs gana 1 fila avisar_notificacion ok');

-- El lector y el ajeno no reintentan.
update public.notificaciones set estado = 'fallida', intentos = 3, error = 'resend 500', proximo_intento = null
 where id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
set local "request.jwt.claim.sub" to '22222222-2222-2222-2222-222222222222';
select throws_ok($$select public.reintentar_notificacion('33333333-3333-3333-3333-333333333333')$$, '42501', 'no_autorizado',
                 'C5 · reintentar solo una fallida y solo el dueño · el lector recibe no_autorizado');
set local "request.jwt.claims" to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
set local "request.jwt.claim.sub" to '44444444-4444-4444-4444-444444444444';
select throws_ok($$select public.reintentar_notificacion('33333333-3333-3333-3333-333333333333')$$, '42501', 'no_autorizado',
                 'C5 · reintentar solo una fallida y solo el dueño · el ajeno recibe no_autorizado');
reset role;
select is((select n.estado || '/' || n.intentos || '/' || coalesce(n.error, '') from public.notificaciones n
            where n.id = '33333333-3333-3333-3333-333333333333'),
          'fallida/3/resend 500',
          'C5 · reintentar solo una fallida y solo el dueño · tras el lector y el ajeno la fila no cambia');
set local "request.jwt.claims" to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
set local "request.jwt.claim.sub" to '11111111-1111-1111-1111-111111111111';

-- Solo una fallida: pendiente, enviada o inexistente se rechazan.
update public.notificaciones set estado = 'pendiente' where id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
select throws_ok($$select public.reintentar_notificacion('33333333-3333-3333-3333-333333333333')$$, 'P0001', 'notificacion_no_fallida',
                 'C5 · reintentar solo una fallida y solo el dueño · una pendiente da notificacion_no_fallida');
reset role;
select is((select n.estado || '/' || n.intentos from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
          'pendiente/3', 'C5 · reintentar solo una fallida y solo el dueño · la pendiente no cambia');
update public.notificaciones set estado = 'enviada' where id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
select throws_ok($$select public.reintentar_notificacion('33333333-3333-3333-3333-333333333333')$$, 'P0001', 'notificacion_no_fallida',
                 'C5 · reintentar solo una fallida y solo el dueño · una enviada da notificacion_no_fallida');
reset role;
select is((select n.estado || '/' || n.intentos from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
          'enviada/3', 'C5 · reintentar solo una fallida y solo el dueño · la enviada no cambia');
set local role authenticated;
select throws_ok($$select public.reintentar_notificacion('33333333-3333-3333-3333-333333333399')$$, 'P0001', 'notificacion_no_fallida',
                 'C5 · reintentar solo una fallida y solo el dueño · un uuid que no existe da notificacion_no_fallida');
-- Sin UPDATE directo desde authenticated.
select throws_ok($$update public.notificaciones set estado = 'pendiente' where id = '33333333-3333-3333-3333-333333333333'$$,
                 '42501', null, 'C5 · reintentar solo una fallida y solo el dueño · el UPDATE directo del dueño falla con 42501');
reset role;

select * from finish();
rollback;
