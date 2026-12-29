-- pgTAP · 0017_radar_notificaciones (RF-29 · C1 a C11 · Spec §4.3 · §6.1 · §6.3 · §7.4 · §9.1 · §9.2). Corre con
-- `pnpm supabase test db` contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al
-- final: los secretos de Vault (valores inventados) y las filas. pg_net envía los pedidos solo después del commit, así que
-- con el `rollback` final no sale ninguna llamada real. Datos inventados; los arreglos de partida, como postgres.
-- Orden: catálogo (C1) → Vault sin el secreto (C3) → Vault completo (C2) → datos de las plantillas (C4) → marcas y
-- reintentos (C5 a C9) → callback de Pushover (C10) → rechazos (C11).
begin;
select plan(74);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
-- Parámetros vigentes sin clústeres: limite_posiciones() los exige para abrir una posición.
-- Sin la versión 1 que carga 0023 (tanda #152, RF-20): a lo sumo una vigente (parametros_una_vigente de 0022).
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por) values (
  '{"portafolio": {"clusters": {}, "anti_usd_largos": []}}', 'prueba', true, 'pgtap'
);
insert into public.activos (id, nombre, paso) values ('xauusd', 'Oro (XAU/USD)', 0.1)
  on conflict (id) do update set nombre = excluded.nombre, paso = excluded.paso;
insert into public.activos (id, nombre) values ('ndx', 'Nasdaq 100')
  on conflict (id) do update set nombre = excluded.nombre;

create temporary table base_cola on commit drop as select count(*)::int as n from net.http_request_queue;

-- ─────────────────────────────── C1 · funciones, trigger, cron y permisos ───────────────────────────────
select has_function('public', 'avisar_n8n', array['uuid'], 'C1 · funciones, trigger, cron y permisos · existe avisar_n8n(uuid)');
select has_function('public', 'avisar_n8n_trigger', array[]::text[],
                    'C1 · funciones, trigger, cron y permisos · existe avisar_n8n_trigger()');
select has_function('public', 'tomar_notificacion', array['uuid'],
                    'C1 · funciones, trigger, cron y permisos · existe tomar_notificacion(uuid)');
select has_function('public', 'marcar_notificacion', array['uuid', 'text', 'text'],
                    'C1 · funciones, trigger, cron y permisos · existe marcar_notificacion(uuid, text, text)');
select has_function('public', 'reintentar_notificaciones', array[]::text[],
                    'C1 · funciones, trigger, cron y permisos · existe reintentar_notificaciones()');
select has_function('public', 'confirmar_notificacion', array['uuid', 'timestamp with time zone'],
                    'C1 · funciones, trigger, cron y permisos · existe confirmar_notificacion(uuid, timestamptz)');
select is(
  (select format_type(p.prorettype, null) from pg_proc p where p.oid = 'public.avisar_n8n_trigger()'::regprocedure),
  'trigger',
  'C1 · funciones, trigger, cron y permisos · avisar_n8n_trigger devuelve trigger'
);
select is(
  (select count(*)::int from pg_proc p
    where p.oid in ('public.avisar_n8n(uuid)'::regprocedure, 'public.avisar_n8n_trigger()'::regprocedure,
                    'public.tomar_notificacion(uuid)'::regprocedure,
                    'public.marcar_notificacion(uuid, text, text)'::regprocedure,
                    'public.reintentar_notificaciones()'::regprocedure,
                    'public.confirmar_notificacion(uuid, timestamptz)'::regprocedure)
      and p.prosecdef and p.proconfig @> array['search_path=""']),
  6,
  'C1 · funciones, trigger, cron y permisos · las seis son security definer con search_path vacío'
);
select is(
  (select count(*)::int from information_schema.triggers t
    where t.event_object_schema = 'public' and t.event_object_table = 'notificaciones'
      and t.trigger_name = 'notificaciones_avisar_n8n'
      and t.action_timing = 'AFTER' and t.event_manipulation = 'INSERT' and t.action_orientation = 'ROW'
      and t.action_statement like 'EXECUTE FUNCTION %avisar_n8n_trigger()'),
  1,
  'C1 · funciones, trigger, cron y permisos · trigger AFTER INSERT FOR EACH ROW que ejecuta avisar_n8n_trigger'
);
select ok(
  exists (select 1 from cron.job j
           where j.jobname = 'reintentar_notificaciones' and j.schedule = '* * * * *'
             and j.command = 'select public.reintentar_notificaciones()'),
  'C1 · funciones, trigger, cron y permisos · cron.job reintentar_notificaciones cada minuto'
);

create temporary table funciones_c1 on commit drop as
  select f::regprocedure as f, s as servicio from (values
    ('public.avisar_n8n(uuid)', false),
    ('public.avisar_n8n_trigger()', false),
    ('public.tomar_notificacion(uuid)', true),
    ('public.marcar_notificacion(uuid, text, text)', true),
    ('public.reintentar_notificaciones()', false),
    ('public.confirmar_notificacion(uuid, timestamptz)', true)
  ) as v (f, s);
select is(
  (select count(*)::int from funciones_c1 where has_function_privilege('anon', f, 'execute')),
  0,
  'C1 · funciones, trigger, cron y permisos · anon no ejecuta ninguna de las seis'
);
select is(
  (select count(*)::int from funciones_c1 where has_function_privilege('authenticated', f, 'execute')),
  0,
  'C1 · funciones, trigger, cron y permisos · authenticated no ejecuta ninguna de las seis'
);
select ok(
  (select bool_and(has_function_privilege('service_role', f, 'execute')) from funciones_c1 where servicio),
  'C1 · funciones, trigger, cron y permisos · service_role ejecuta tomar, marcar y confirmar'
);
select ok(
  (select not bool_or(has_function_privilege('service_role', f, 'execute')) from funciones_c1 where not servicio),
  'C1 · funciones, trigger, cron y permisos · service_role no ejecuta avisar_n8n, su trigger ni reintentar'
);

-- ─────────────────────────────── C3 · sin el secreto en Vault guarda la fila y deja error ───────────────────────────────
do $$ begin perform vault.create_secret('http://host.docker.internal:5678/webhook/pruebas/notificar', 'n8n_notificar_url'); end $$;

set local role service_role;
select lives_ok(
  $$insert into public.notificaciones (id, tipo, prioridad, canal, estado, intentos)
    values ('00000000-0000-4000-8000-000000000301', 'senal', 'normal', 'email', 'pendiente', 0)$$,
  'C3 · sin el secreto en Vault guarda la fila y deja error · el insert no falla'
);
reset role;
select is(
  (select n.intentos from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000000301'),
  1,
  'C3 · sin el secreto en Vault guarda la fila y deja error · la fila quedó guardada con intentos = 1'
);
select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  0,
  'C3 · sin el secreto en Vault guarda la fila y deja error · no se encoló ningún pedido'
);
select is(
  (select jsonb_agg(j.detalle) from public.jobs_runs j where j.job = 'avisar_notificacion' and j.estado = 'error'),
  '[{"notificacion_id": "00000000-0000-4000-8000-000000000301", "motivo": "vault_incompleto"}]'::jsonb,
  'C3 · sin el secreto en Vault guarda la fila y deja error · jobs_runs error con notificacion_id y vault_incompleto'
);
set local role service_role;
insert into public.notificaciones (id, tipo, prioridad, canal, estado, intentos)
  values ('00000000-0000-4000-8000-000000000302', 'senal', 'normal', 'email', 'enviada', 0);
reset role;
select is(
  (select n.intentos from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000000302'),
  0,
  'C3 · sin el secreto en Vault guarda la fila y deja error · una fila enviada no cambia sus intentos'
);
select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  0,
  'C3 · sin el secreto en Vault guarda la fila y deja error · una fila enviada no encola nada'
);

-- ─────────────────────────────── C2 · el insert avisa a n8n con el cuerpo firmado ───────────────────────────────
do $$ begin perform vault.create_secret('secreto-hmac-de-prueba', 'n8n_webhook_secret'); end $$;
delete from base_cola;
insert into base_cola select count(*)::int from net.http_request_queue;

set local role service_role;
insert into public.notificaciones (id, tipo, prioridad, canal, estado, intentos)
  values ('33333333-3333-3333-3333-333333333333', 'senal', 'normal', 'email', 'pendiente', 0);
reset role;

create temporary table pedido_c2 on commit drop as
  select q.* from net.http_request_queue q order by q.id desc limit 1;

select is(
  (select count(*)::int from net.http_request_queue) - (select n from base_cola),
  1,
  'C2 · el insert avisa a n8n con el cuerpo firmado · la cola de pg_net gana exactamente 1 pedido'
);
select is((select method from pedido_c2), 'POST', 'C2 · el insert avisa a n8n con el cuerpo firmado · método POST');
select is((select url from pedido_c2), 'http://host.docker.internal:5678/webhook/pruebas/notificar',
          'C2 · el insert avisa a n8n con el cuerpo firmado · URL de Vault');
select is((select headers ->> 'Content-Type' from pedido_c2), 'application/json',
          'C2 · el insert avisa a n8n con el cuerpo firmado · Content-Type application/json');
select is(
  (select convert_from(body, 'utf8')::jsonb from pedido_c2),
  '{"notificacion_id": "33333333-3333-3333-3333-333333333333"}'::jsonb,
  'C2 · el insert avisa a n8n con el cuerpo firmado · cuerpo con solo notificacion_id'
);
select is(
  (select headers ->> 'X-Radar-Signature' from pedido_c2),
  (select encode(extensions.hmac(convert_from(body, 'utf8'), 'secreto-hmac-de-prueba', 'sha256'), 'hex') from pedido_c2),
  'C2 · el insert avisa a n8n con el cuerpo firmado · X-Radar-Signature es el HMAC-SHA256 hex del cuerpo'
);
select ok(
  (select n.estado = 'pendiente' and n.intentos = 1 and n.proximo_intento = now() + interval '1 minute'
     from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
  'C2 · el insert avisa a n8n con el cuerpo firmado · pendiente, intentos = 1 y proximo_intento a 1 minuto'
);
select is(
  (select array_agg(c.k order by c.k) from jsonb_object_keys(
     (select j.detalle from public.jobs_runs j
       where j.job = 'avisar_notificacion' and j.estado = 'ok'
         and j.detalle ->> 'notificacion_id' = '33333333-3333-3333-3333-333333333333')
   ) as c (k)),
  array['notificacion_id', 'request_id'],
  'C2 · el insert avisa a n8n con el cuerpo firmado · jobs_runs ok con las claves notificacion_id y request_id'
);

-- ─────────────────────────────── C4 · tomar_notificacion devuelve la fila y sus datos ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, riesgo_real_pct, vence_en, validaciones)
  values ('00000000-0000-4000-8000-000000000401', 'xauusd', 'largo', 'nueva', 4088.5, 4021, 4223.5, 6, 0.95,
          '2026-03-18 21:00+00', array_fill('{"regla": "RN-34", "resultado": "ok"}'::jsonb, array[8]));
update public.notificaciones set payload = '{"senal_id": "00000000-0000-4000-8000-000000000401"}'
 where id = '33333333-3333-3333-3333-333333333333';
create temporary table antes_c4 on commit drop as
  select to_jsonb(n) as fila from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333';

set local role service_role;
select is(
  (select array_agg(c.k order by c.k) from jsonb_object_keys(
     public.tomar_notificacion('33333333-3333-3333-3333-333333333333')) as c (k)),
  array['canal', 'datos', 'id', 'intentos', 'payload', 'prioridad', 'tipo'],
  'C4 · tomar_notificacion devuelve la fila y sus datos · exactamente id, tipo, prioridad, canal, intentos, payload y datos'
);
select is(
  (public.tomar_notificacion('33333333-3333-3333-3333-333333333333') -> 'datos' -> 'senal') - 'validaciones' - 'vence_en',
  '{"lado": "largo", "entrada": 4088.5, "stop": 4021, "objetivo": 4223.5, "pasos": 6, "riesgo_real_pct": 0.95}'::jsonb,
  'C4 · tomar_notificacion devuelve la fila y sus datos · datos.senal con lado, entrada, stop, objetivo, pasos y riesgo'
);
select ok(
  (select jsonb_array_length(r -> 'validaciones') = 8 and (r ->> 'vence_en')::timestamptz = '2026-03-18 21:00+00'
     from (select public.tomar_notificacion('33333333-3333-3333-3333-333333333333') -> 'datos' -> 'senal' as r) x),
  'C4 · tomar_notificacion devuelve la fila y sus datos · datos.senal con las 8 validaciones y vence_en'
);
select is(
  public.tomar_notificacion('33333333-3333-3333-3333-333333333333') -> 'datos' -> 'activo',
  '{"nombre": "Oro (XAU/USD)", "paso": 0.1, "unidad": null}'::jsonb,
  'C4 · tomar_notificacion devuelve la fila y sus datos · datos.activo con nombre, paso y unidad (tanda #152 · RF-29, 0026)'
);
reset role;
select is(
  (select to_jsonb(n) from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
  (select fila from antes_c4),
  'C4 · tomar_notificacion devuelve la fila y sus datos · la fila no cambió'
);

insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos)
  values ('00000000-0000-4000-8000-000000000410', 'ndx', 'largo', 'ejecutada', 100, 95, 110, 1);
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos, abierta_en)
  values
  ('00000000-0000-4000-8000-000000000411', '00000000-0000-4000-8000-000000000410', 'ndx', 'largo', 'abierta',
   100, 95, 95, 110, 1, '2026-03-02 23:10+00'),
  ('00000000-0000-4000-8000-000000000412', '00000000-0000-4000-8000-000000000410', 'ndx', 'largo', 'abierta',
   100, 95, 95, 110, 1, '2026-03-03 23:10+00'),
  ('00000000-0000-4000-8000-000000000413', '00000000-0000-4000-8000-000000000410', 'ndx', 'largo', 'cerrada',
   100, 95, 95, 110, 1, '2026-03-01 23:10+00');
insert into public.evaluaciones_guardian (posicion_id, dia, datos, regla, accion)
  values ('00000000-0000-4000-8000-000000000411', '2026-03-17', '{"dias": 15, "r_flotante": 0.4}', 't15', 'cerrar');
insert into public.notificaciones (id, tipo, prioridad, canal, estado, payload) values
  ('00000000-0000-4000-8000-000000000402', 'cerrar', 'alta', 'email', 'pendiente',
   '{"posicion_id": "00000000-0000-4000-8000-000000000411", "dia": "2026-03-17", "regla": "t15", "accion": "cerrar", "dias": 15}'),
  ('00000000-0000-4000-8000-000000000403', 'sistema', 'emergency', 'pushover', 'pendiente', '{"motivo": "sin_latido"}');

set local role service_role;
select is(
  public.tomar_notificacion('00000000-0000-4000-8000-000000000402') -> 'datos' -> 'evaluacion',
  '{"dias": 15, "r_flotante": 0.4}'::jsonb,
  'C4 · tomar_notificacion devuelve la fila y sus datos · cerrar trae la evaluación del guardián de ese día'
);
select ok(
  (select d -> 'posicion' ->> 'lado' = 'largo'
          and (d -> 'posicion' ->> 'abierta_en')::timestamptz = '2026-03-02 23:10+00'
          and d -> 'activo' = '{"nombre": "Nasdaq 100"}'::jsonb
     from (select public.tomar_notificacion('00000000-0000-4000-8000-000000000402') -> 'datos' as d) x),
  'C4 · tomar_notificacion devuelve la fila y sus datos · cerrar trae la posición (lado, abierta_en) y el activo'
);
select is(
  public.tomar_notificacion('00000000-0000-4000-8000-000000000403') -> 'datos',
  '{"posiciones_abiertas": 2}'::jsonb,
  'C4 · tomar_notificacion devuelve la fila y sus datos · sistema cuenta las posiciones abiertas'
);
select is(
  public.tomar_notificacion('00000000-0000-4000-8000-000000000302'),
  null::jsonb,
  'C4 · tomar_notificacion devuelve la fila y sus datos · con la fila enviada devuelve null'
);
reset role;

-- ─────────────────────────────── C5 · enviada; una marca repetida no cambia nada ───────────────────────────────
set local role service_role;
select is(public.marcar_notificacion('33333333-3333-3333-3333-333333333333', 'enviada', null), 'enviada',
          'C5 · enviada; una marca repetida no cambia nada · la primera marca devuelve enviada');
reset role;
select ok(
  (select n.estado = 'enviada' and n.enviada_en = now()
     from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
  'C5 · enviada; una marca repetida no cambia nada · estado enviada con enviada_en = now()'
);
set local role service_role;
select is(public.marcar_notificacion('33333333-3333-3333-3333-333333333333', 'fallida', 'tarde'), 'enviada',
          'C5 · enviada; una marca repetida no cambia nada · la segunda marca devuelve enviada');
reset role;
select ok(
  (select n.estado = 'enviada' and n.error is null
     from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
  'C5 · enviada; una marca repetida no cambia nada · la fila quedó igual, sin error'
);

-- ─────────────────────────────── C6 · reintentos con espera creciente de 1, 5 y 15 minutos ───────────────────────────────
delete from public.notificaciones where id = '33333333-3333-3333-3333-333333333333';
set local role service_role;
insert into public.notificaciones (id, tipo, prioridad, canal, estado)
  values ('33333333-3333-3333-3333-333333333333', 'senal', 'normal', 'email', 'pendiente');
reset role;
create temporary table base_c6 on commit drop as
  select (select count(*)::int from public.notificaciones) as filas,
         (select count(*)::int from net.http_request_queue) as cola,
         (select count(*)::int from public.jobs_runs where job = 'reintentar_notificaciones' and estado = 'ok') as jobs;

set local role service_role;
select is(public.marcar_notificacion('33333333-3333-3333-3333-333333333333', 'fallida', 'resend 500'), 'pendiente',
          'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · la marca fallida devuelve pendiente');
reset role;
select ok(
  (select n.estado = 'pendiente' and n.error = 'resend 500'
     from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
  'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · sigue pendiente con el error'
);
select is((select count(*)::int from public.notificaciones), (select filas from base_c6),
          'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · notificaciones no gana filas');

update public.notificaciones set proximo_intento = now() - interval '1 minute'
 where id = '33333333-3333-3333-3333-333333333333';
select is(public.reintentar_notificaciones(), 1,
          'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · el primer reintento toca 1 fila');
select ok(
  (select n.intentos = 2 and n.proximo_intento = now() + interval '5 minutes'
     from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
  'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · intentos = 2 y proximo_intento a 5 minutos'
);
select is((select count(*)::int from net.http_request_queue) - (select cola from base_c6), 1,
          'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · el primer reintento encola 1 pedido');
select is(
  (select count(*)::int from public.jobs_runs where job = 'reintentar_notificaciones' and estado = 'ok') - (select jobs from base_c6),
  1,
  'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · el primer reintento deja 1 fila ok en jobs_runs'
);

update public.notificaciones set proximo_intento = now() - interval '1 minute'
 where id = '33333333-3333-3333-3333-333333333333';
select is(public.reintentar_notificaciones(), 1,
          'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · el segundo reintento toca 1 fila');
select ok(
  (select n.intentos = 3 and n.proximo_intento = now() + interval '15 minutes'
     from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
  'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · intentos = 3 y proximo_intento a 15 minutos'
);
select is((select count(*)::int from net.http_request_queue) - (select cola from base_c6), 2,
          'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · el segundo reintento encola otro pedido');
select is(
  (select count(*)::int from public.jobs_runs where job = 'reintentar_notificaciones' and estado = 'ok') - (select jobs from base_c6),
  2,
  'C6 · reintentos con espera creciente de 1, 5 y 15 minutos · el segundo reintento deja otra fila ok en jobs_runs'
);

-- ─────────────────────────────── C7 · fallida 3 veces pasa a fallida y dispara 🔴 ───────────────────────────────
set local role service_role;
select is(public.marcar_notificacion('33333333-3333-3333-3333-333333333333', 'fallida', 'resend 500'), 'fallida',
          'C7 · fallida 3 veces pasa a fallida y dispara 🔴 · la marca devuelve fallida');
reset role;
select ok(
  (select n.estado = 'fallida' and n.error = 'resend 500'
     from public.notificaciones n where n.id = '33333333-3333-3333-3333-333333333333'),
  'C7 · fallida 3 veces pasa a fallida y dispara 🔴 · la fila queda fallida con el error'
);
select is(
  (select jsonb_agg(jsonb_build_object('tipo', n.tipo, 'prioridad', n.prioridad, 'canal', n.canal, 'estado', n.estado,
                                       'payload', n.payload))
     from public.notificaciones n where n.payload ->> 'notificacion_id' = '33333333-3333-3333-3333-333333333333'),
  '[{"tipo": "sistema", "prioridad": "emergency", "canal": "pushover", "estado": "pendiente",
     "payload": {"motivo": "notificacion_fallida", "notificacion_id": "33333333-3333-3333-3333-333333333333",
                 "tipo_original": "senal"}}]'::jsonb,
  'C7 · fallida 3 veces pasa a fallida y dispara 🔴 · nace exactamente un 🔴 emergency por Pushover'
);
select is(
  (select n.intentos from public.notificaciones n where n.payload ->> 'notificacion_id' = '33333333-3333-3333-3333-333333333333'),
  1,
  'C7 · fallida 3 veces pasa a fallida y dispara 🔴 · el 🔴 encola su propio aviso (intentos = 1)'
);

-- ─────────────────────────────── C8 · un 🔴 fallido no se repite en bucle ───────────────────────────────
insert into public.notificaciones (id, tipo, prioridad, canal, estado, payload)
  values ('00000000-0000-4000-8000-000000000801', 'sistema', 'emergency', 'pushover', 'pendiente', '{"motivo": "otro"}');
update public.notificaciones set intentos = 3 where id = '00000000-0000-4000-8000-000000000801';
create temporary table base_c8 on commit drop as select count(*)::int as filas from public.notificaciones;
set local role service_role;
select is(public.marcar_notificacion('00000000-0000-4000-8000-000000000801', 'fallida', 'pushover 500'), 'fallida',
          'C8 · un 🔴 fallido no se repite en bucle · el 🔴 queda fallida');
reset role;
select is((select count(*)::int from public.notificaciones), (select filas from base_c8),
          'C8 · un 🔴 fallido no se repite en bucle · notificaciones no gana ninguna fila');

-- ─────────────────────────────── C9 · sin respuesta de n8n tras 3 intentos → fallida ───────────────────────────────
insert into public.notificaciones (id, tipo, prioridad, canal, estado) values
  ('00000000-0000-4000-8000-000000000901', 'senal', 'normal', 'email', 'pendiente'),
  ('00000000-0000-4000-8000-000000000902', 'senal', 'normal', 'email', 'pendiente');
insert into public.notificaciones (id, tipo, prioridad, canal, estado, proximo_intento)
  values ('00000000-0000-4000-8000-000000000903', 'senal', 'normal', 'email', 'enviada', now() - interval '1 hour');
update public.notificaciones set intentos = 3, proximo_intento = now() - interval '1 minute'
 where id = '00000000-0000-4000-8000-000000000901';
create temporary table base_c9 on commit drop as
  select (select count(*)::int from net.http_request_queue
           where convert_from(body, 'utf8')::jsonb ->> 'notificacion_id' = '00000000-0000-4000-8000-000000000901') as cola_a,
         (select to_jsonb(n) from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000000902') as b,
         (select to_jsonb(n) from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000000903') as c;

select is(public.reintentar_notificaciones(), 1,
          'C9 · sin respuesta de n8n tras 3 intentos → fallida · la función devuelve 1');
select ok(
  (select n.estado = 'fallida' and n.error = 'sin_respuesta'
     from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000000901'),
  'C9 · sin respuesta de n8n tras 3 intentos → fallida · A queda fallida con sin_respuesta'
);
select ok(
  (select to_jsonb(n) from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000000902') = (select b from base_c9)
  and (select to_jsonb(n) from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000000903') = (select c from base_c9),
  'C9 · sin respuesta de n8n tras 3 intentos → fallida · B y C quedan sin cambios'
);
select is(
  (select count(*)::int from net.http_request_queue
    where convert_from(body, 'utf8')::jsonb ->> 'notificacion_id' = '00000000-0000-4000-8000-000000000901'),
  (select cola_a from base_c9),
  'C9 · sin respuesta de n8n tras 3 intentos → fallida · A no gana otro pedido en la cola'
);
select is(
  (select count(*)::int from public.notificaciones n
    where n.tipo = 'sistema' and n.prioridad = 'emergency' and n.canal = 'pushover'
      and n.payload = '{"motivo": "notificacion_fallida", "notificacion_id": "00000000-0000-4000-8000-000000000901", "tipo_original": "senal"}'::jsonb),
  1,
  'C9 · sin respuesta de n8n tras 3 intentos → fallida · nace el 🔴 de A'
);
create temporary table base_c9b on commit drop as
  select count(*)::int as jobs from public.jobs_runs where job = 'reintentar_notificaciones';
select is(public.reintentar_notificaciones(), 0,
          'C9 · sin respuesta de n8n tras 3 intentos → fallida · sin filas vencidas devuelve 0');
select is((select count(*)::int from public.jobs_runs where job = 'reintentar_notificaciones'), (select jobs from base_c9b),
          'C9 · sin respuesta de n8n tras 3 intentos → fallida · sin filas vencidas no escribe jobs_runs');

-- ─────────────────────────────── C10 · el callback confirma solo un emergency enviado ───────────────────────────────
insert into public.notificaciones (id, tipo, prioridad, canal, estado) values
  ('00000000-0000-4000-8000-000000001001', 'sistema', 'emergency', 'pushover', 'enviada'),
  ('00000000-0000-4000-8000-000000001002', 'senal', 'normal', 'pushover', 'enviada');
set local role service_role;
select is(public.confirmar_notificacion('00000000-0000-4000-8000-000000001001', '2026-03-17 23:15:00+00'), true,
          'C10 · el callback confirma solo un emergency enviado · el emergency enviado devuelve true');
reset role;
select ok(
  (select n.estado = 'confirmada' and n.confirmada_en = '2026-03-17 23:15:00+00'
     from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000001001'),
  'C10 · el callback confirma solo un emergency enviado · queda confirmada con confirmada_en'
);
set local role service_role;
select is(public.confirmar_notificacion('00000000-0000-4000-8000-000000001002', '2026-03-17 23:15:00+00'), false,
          'C10 · el callback confirma solo un emergency enviado · un pushover normal devuelve false');
reset role;
select ok(
  (select n.estado = 'enviada' and n.confirmada_en is null
     from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000001002'),
  'C10 · el callback confirma solo un emergency enviado · el pushover normal no cambia'
);
set local role service_role;
select is(public.confirmar_notificacion('00000000-0000-4000-8000-000000001001', '2026-03-18 01:00:00+00'), false,
          'C10 · el callback confirma solo un emergency enviado · confirmar otra vez devuelve false');
reset role;
select is(
  (select n.confirmada_en from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000001001'),
  '2026-03-17 23:15:00+00'::timestamptz,
  'C10 · el callback confirma solo un emergency enviado · confirmada_en no cambia'
);

-- ─────────────────────────────── C11 · resultado inválido y authenticated sin permiso ───────────────────────────────
insert into public.notificaciones (id, tipo, prioridad, canal, estado)
  values ('00000000-0000-4000-8000-000000001101', 'senal', 'normal', 'email', 'pendiente');
set local role service_role;
select throws_ok(
  $$select public.marcar_notificacion('00000000-0000-4000-8000-000000001101', 'confirmada', null)$$,
  'P0001', 'resultado_invalido',
  'C11 · resultado inválido y authenticated sin permiso · un resultado fuera de enviada/fallida lanza resultado_invalido'
);
reset role;
select ok(
  (select n.estado = 'pendiente' and n.intentos = 1 and n.error is null
     from public.notificaciones n where n.id = '00000000-0000-4000-8000-000000001101'),
  'C11 · resultado inválido y authenticated sin permiso · la fila no cambia'
);
set local role authenticated;
select throws_ok(
  $$select public.tomar_notificacion('00000000-0000-4000-8000-000000001101')$$,
  '42501', null,
  'C11 · resultado inválido y authenticated sin permiso · authenticated que llama a tomar_notificacion recibe permiso denegado'
);
reset role;

select * from finish();
rollback;
