-- pgTAP · 0026_radar_notificaciones_ajustes (tanda #152 · RF-29 · C1 a C5 · Spec §4.6 RF-29 P3, INT-1 P4 · §6.3). Corre
-- con `pnpm supabase test db` contra la base local (migraciones + semilla), dentro de una transacción que se deshace al
-- final: pg_net envía los pedidos solo después del commit, así que no sale ninguna llamada real (RT-08). Sin secretos en
-- Vault: el trigger de 0017 deja el aviso en jobs_runs como error y la fila sigue pendiente. Datos inventados, insertados
-- como postgres.
-- Lo escribe el constructor: el candado del probador no deja escribir `supabase/tests/*.test.sql`.
begin;
select plan(25);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into public.activos (id, nombre, paso, paso_unidad) values ('xauusd', 'Oro (XAU/USD)', 0.1, 'oz')
  on conflict (id) do update set nombre = excluded.nombre, paso = excluded.paso, paso_unidad = excluded.paso_unidad;
insert into public.activos (id, nombre, paso_unidad) values ('ndx', 'Nasdaq 100', null)
  on conflict (id) do update set nombre = excluded.nombre, paso_unidad = excluded.paso_unidad;

-- Señales: …2501 (C1), …2502 (C2), …2503 a …2507 en otros estados (C3), …2508 y …2509 (C4).
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, riesgo_real_pct, vence_en, validaciones)
  values
  ('00000000-0000-4000-8000-000000002501', 'xauusd', 'largo', 'nueva', 4088.5, 4021, 4223.5, 6, 0.95,
   now() + interval '1 day', array_fill('{"regla": "RN-34", "resultado": "ok"}'::jsonb, array[8])),
  ('00000000-0000-4000-8000-000000002502', 'xauusd', 'largo', 'nueva', 4088.5, 4021, 4223.5, 6, 0.95,
   now() + interval '1 day', null),
  ('00000000-0000-4000-8000-000000002503', 'xauusd', 'largo', 'ejecutada', 4088.5, 4021, 4223.5, 6, 0.95, null, null),
  ('00000000-0000-4000-8000-000000002504', 'xauusd', 'largo', 'ignorada', 4088.5, 4021, 4223.5, 6, 0.95, null, null),
  ('00000000-0000-4000-8000-000000002505', 'xauusd', 'largo', 'rechazada', 4088.5, 4021, 4223.5, 6, 0.95, null, null),
  ('00000000-0000-4000-8000-000000002506', 'xauusd', 'largo', 'vencida', 4088.5, 4021, 4223.5, 6, 0.95, null, null),
  ('00000000-0000-4000-8000-000000002507', 'xauusd', 'largo', 'cancelada', 4088.5, 4021, 4223.5, 6, 0.95, null, null),
  ('00000000-0000-4000-8000-000000002508', 'xauusd', 'largo', 'nueva', 4088.5, 4021, 4223.5, 6, 0.95,
   now() + interval '1 day', null),
  ('00000000-0000-4000-8000-000000002509', 'ndx', 'largo', 'nueva', 21000, 20800, 21400, 1, 0.9,
   now() + interval '1 day', null);

insert into public.notificaciones (id, tipo, canal, estado, payload) values
  ('00000000-0000-4000-8000-000000002511', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000002501"}'),
  ('00000000-0000-4000-8000-000000002512', 'senal', 'pushover', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000002501"}'),
  ('00000000-0000-4000-8000-000000002513', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000002502"}'),
  ('00000000-0000-4000-8000-000000002514', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000002503"}'),
  ('00000000-0000-4000-8000-000000002515', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000002504"}'),
  ('00000000-0000-4000-8000-000000002516', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000002505"}'),
  ('00000000-0000-4000-8000-000000002517', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000002506"}'),
  ('00000000-0000-4000-8000-000000002518', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000002507"}'),
  ('00000000-0000-4000-8000-000000002519', 'cerrar', 'email', 'pendiente', '{}'),
  ('00000000-0000-4000-8000-000000002520', 'senal', 'email', 'pendiente', '{"senal_id": "no-es-uuid"}'),
  ('00000000-0000-4000-8000-000000002521', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000002508"}'),
  ('00000000-0000-4000-8000-000000002522', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000002509"}');

-- Lo que devuelve cada marca, para mirarlo después como postgres.
create temporary table marcas (paso text, devuelto text) on commit drop;
grant select, insert on marcas to service_role;

-- Foto de la señal …2501 antes de C1 (sin el estado).
create temporary table antes_c1 on commit drop as
  select s.entrada, s.stop, s.objetivo, s.pasos, s.vence_en, s.explicacion, s.prompt_id
    from public.senales s where s.id = '00000000-0000-4000-8000-000000002501';

-- ─────────────────────────────── C1 · el primer aviso enviado pasa la señal a notificada ───────────────────────────────
set local role service_role;
insert into marcas values ('c1_1', public.marcar_notificacion('00000000-0000-4000-8000-000000002511', 'enviada', null));
reset role;
select is((select devuelto from marcas where paso = 'c1_1'), 'enviada',
          'C1 · el primer aviso enviado pasa la señal a notificada · la primera marca devuelve enviada');
select is((select estado from public.notificaciones where id = '00000000-0000-4000-8000-000000002511'), 'enviada',
          'C1 · el primer aviso enviado pasa la señal a notificada · el email queda enviado');
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000002501'), 'notificada',
          'C1 · el primer aviso enviado pasa la señal a notificada · la señal queda notificada');
select is(
  (select row(s.entrada, s.stop, s.objetivo, s.pasos, s.vence_en, s.explicacion, s.prompt_id)::text
     from public.senales s where s.id = '00000000-0000-4000-8000-000000002501'),
  (select row(a.entrada, a.stop, a.objetivo, a.pasos, a.vence_en, a.explicacion, a.prompt_id)::text from antes_c1 a),
  'C1 · el primer aviso enviado pasa la señal a notificada · entrada, stop, objetivo, pasos, vence_en, explicacion y prompt_id sin cambio'
);

set local role service_role;
insert into marcas values ('c1_2', public.marcar_notificacion('00000000-0000-4000-8000-000000002512', 'enviada', null));
reset role;
select is((select devuelto from marcas where paso = 'c1_2'), 'enviada',
          'C1 · el primer aviso enviado pasa la señal a notificada · la segunda marca devuelve enviada');
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000002501'), 'notificada',
          'C1 · el primer aviso enviado pasa la señal a notificada · con el segundo aviso la señal sigue notificada');

create temporary table antes_c1_3 on commit drop as
  select (select to_jsonb(n) from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000002511') as noti,
         (select to_jsonb(s) from public.senales s where s.id = '00000000-0000-4000-8000-000000002501') as senal;
set local role service_role;
insert into marcas values ('c1_3', public.marcar_notificacion('00000000-0000-4000-8000-000000002511', 'enviada', null));
reset role;
select is((select devuelto from marcas where paso = 'c1_3'), 'enviada',
          'C1 · el primer aviso enviado pasa la señal a notificada · la marca repetida devuelve enviada');
select ok(
  (select (select to_jsonb(n) from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000002511') = a.noti
      and (select to_jsonb(s) from public.senales s where s.id = '00000000-0000-4000-8000-000000002501') = a.senal
     from antes_c1_3 a),
  'C1 · el primer aviso enviado pasa la señal a notificada · la marca repetida no cambia nada'
);

-- ─────────────────────────────── C2 · un aviso fallido no notifica la señal ───────────────────────────────
update public.notificaciones set intentos = 1 where id = '00000000-0000-4000-8000-000000002513';
set local role service_role;
insert into marcas values ('c2_1', public.marcar_notificacion('00000000-0000-4000-8000-000000002513', 'fallida', 'resend 500'));
reset role;
select is((select devuelto from marcas where paso = 'c2_1'), 'pendiente',
          'C2 · un aviso fallido no notifica la señal · con intentos = 1 la marca devuelve pendiente');
select is((select estado from public.notificaciones where id = '00000000-0000-4000-8000-000000002513'), 'pendiente',
          'C2 · un aviso fallido no notifica la señal · la notificación sigue pendiente');
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000002502'), 'nueva',
          'C2 · un aviso fallido no notifica la señal · la señal sigue nueva tras el primer fallo');

update public.notificaciones set intentos = 3 where id = '00000000-0000-4000-8000-000000002513';
set local role service_role;
insert into marcas values ('c2_2', public.marcar_notificacion('00000000-0000-4000-8000-000000002513', 'fallida', 'resend 500'));
reset role;
select is((select devuelto from marcas where paso = 'c2_2'), 'fallida',
          'C2 · un aviso fallido no notifica la señal · con intentos = 3 la marca devuelve fallida');
select is((select estado from public.notificaciones where id = '00000000-0000-4000-8000-000000002513'), 'fallida',
          'C2 · un aviso fallido no notifica la señal · la notificación queda fallida');
select is(
  (select count(*)::int from public.notificaciones n
    where n.tipo = 'sistema' and n.prioridad = 'emergency'
      and n.payload ->> 'motivo' = 'notificacion_fallida'
      and n.payload ->> 'notificacion_id' = '00000000-0000-4000-8000-000000002513'),
  1,
  'C2 · un aviso fallido no notifica la señal · nace su 🔴'
);
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000002502'), 'nueva',
          'C2 · un aviso fallido no notifica la señal · la señal sigue nueva tras quedar fallida');

-- ─────────────────────────────── C3 · solo nueva pasa a notificada ───────────────────────────────
set local role service_role;
insert into marcas
  select 'c3', public.marcar_notificacion(x.id, 'enviada', null)
    from unnest(array[
      '00000000-0000-4000-8000-000000002514', '00000000-0000-4000-8000-000000002515', '00000000-0000-4000-8000-000000002516',
      '00000000-0000-4000-8000-000000002517', '00000000-0000-4000-8000-000000002518', '00000000-0000-4000-8000-000000002519',
      '00000000-0000-4000-8000-000000002520']::uuid[]) as x (id);
reset role;
select is((select array_agg(devuelto) from marcas where paso = 'c3'),
          array['enviada', 'enviada', 'enviada', 'enviada', 'enviada', 'enviada', 'enviada'],
          'C3 · solo nueva pasa a notificada · las siete marcas devuelven enviada sin lanzar');
select is(
  (select count(*)::int from public.notificaciones n
    where n.estado = 'enviada'
      and n.id in ('00000000-0000-4000-8000-000000002514', '00000000-0000-4000-8000-000000002515',
                   '00000000-0000-4000-8000-000000002516', '00000000-0000-4000-8000-000000002517',
                   '00000000-0000-4000-8000-000000002518', '00000000-0000-4000-8000-000000002519',
                   '00000000-0000-4000-8000-000000002520')),
  7,
  'C3 · solo nueva pasa a notificada · las siete notificaciones quedan enviadas'
);
select is(
  (select array_agg(s.estado order by s.id) from public.senales s
    where s.id in ('00000000-0000-4000-8000-000000002503', '00000000-0000-4000-8000-000000002504',
                   '00000000-0000-4000-8000-000000002505', '00000000-0000-4000-8000-000000002506',
                   '00000000-0000-4000-8000-000000002507')),
  array['ejecutada', 'ignorada', 'rechazada', 'vencida', 'cancelada'],
  'C3 · solo nueva pasa a notificada · las cinco señales en otro estado no cambian'
);

-- ─────────────────────────────── C4 · tomar_notificacion trae la unidad del paso ───────────────────────────────
create temporary table r4 (id uuid, t jsonb) on commit drop;
insert into r4 (id) values ('00000000-0000-4000-8000-000000002521'), ('00000000-0000-4000-8000-000000002522');
grant select, update on r4 to service_role;
set local role service_role;
update r4 set t = public.tomar_notificacion(id);
reset role;
select is((select r.t -> 'datos' -> 'activo' from r4 r where r.id = '00000000-0000-4000-8000-000000002521'),
          '{"nombre": "Oro (XAU/USD)", "paso": 0.1, "unidad": "oz"}'::jsonb,
          'C4 · tomar_notificacion trae la unidad del paso · xauusd con nombre, paso y unidad oz');
select ok(
  (select (r.t -> 'datos' -> 'activo') ? 'unidad' and r.t -> 'datos' -> 'activo' -> 'unidad' = 'null'::jsonb
     from r4 r where r.id = '00000000-0000-4000-8000-000000002522'),
  'C4 · tomar_notificacion trae la unidad del paso · ndx sin paso_unidad trae unidad null'
);
select is(
  (select array_agg(c.k order by c.k) from r4 r, jsonb_object_keys(r.t) as c (k)
    where r.id = '00000000-0000-4000-8000-000000002521'),
  array['canal', 'datos', 'id', 'intentos', 'payload', 'prioridad', 'tipo'],
  'C4 · tomar_notificacion trae la unidad del paso · las claves de primer nivel no cambian'
);

-- ─────────────────────────────── C5 · seguridad y permisos sin cambio ───────────────────────────────
select is(
  (select count(*)::int from pg_proc p
    where p.oid in ('public.marcar_notificacion(uuid, text, text)'::regprocedure, 'public.tomar_notificacion(uuid)'::regprocedure)
      and p.prosecdef and p.proconfig @> array['search_path=""']),
  2,
  'C5 · seguridad y permisos sin cambio · las dos son security definer con search_path vacío'
);
select ok(
  not has_function_privilege('anon', 'public.marcar_notificacion(uuid, text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.marcar_notificacion(uuid, text, text)', 'execute')
  and not has_function_privilege('anon', 'public.tomar_notificacion(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.tomar_notificacion(uuid)', 'execute'),
  'C5 · seguridad y permisos sin cambio · anon y authenticated no ejecutan ninguna de las dos'
);
select ok(
  has_function_privilege('service_role', 'public.marcar_notificacion(uuid, text, text)', 'execute')
  and has_function_privilege('service_role', 'public.tomar_notificacion(uuid)', 'execute'),
  'C5 · seguridad y permisos sin cambio · service_role ejecuta las dos'
);
set local role authenticated;
select throws_ok(
  $$select public.marcar_notificacion('00000000-0000-4000-8000-000000002521', 'enviada', null)$$,
  '42501', null,
  'C5 · seguridad y permisos sin cambio · authenticated que llama a marcar_notificacion recibe permiso denegado'
);
reset role;

select * from finish();
rollback;
