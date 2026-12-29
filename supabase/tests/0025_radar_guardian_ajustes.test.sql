-- pgTAP · 0025_radar_guardian_ajustes (tanda #152 · RF-24 · C12 a C14 · Spec §4.6 RF-24 P3 y P4 · §6.3 · §6.4). Corre
-- con `pnpm supabase test db` contra la base local (migraciones + semilla), dentro de una transacción que se deshace al
-- final: pg_net envía los pedidos solo después del commit, así que no sale ninguna llamada real. Datos inventados,
-- insertados como postgres.
-- Lo escribe el constructor: el candado del probador no deja escribir `supabase/tests/*.test.sql`.
begin;
select plan(22);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
-- Sin la versión 1 que carga 0023: parámetros vigentes sin clústeres (limite_posiciones() los exige para abrir).
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por) values (
  '{"portafolio": {"clusters": {}, "anti_usd_largos": []}}', 'prueba', true, 'pgtap'
);
-- Columnas de RF-20 (0023): clase y unidad del costo; spread_costo es el costo por lado.
insert into public.activos (id, nombre, instrumento_vivo, clase, spread_costo, spread_costo_unidad, tasa_largo, tasa_corto, valor_por_paso)
  values ('xauusd', 'Oro (XAU/USD)', 'XAUUSD', 'oro', 0.3, 'usd', 3.65, 3.65, 1)
  on conflict (id) do update set instrumento_vivo = excluded.instrumento_vivo,
                                 clase = excluded.clase,
                                 spread_costo = excluded.spread_costo,
                                 spread_costo_unidad = excluded.spread_costo_unidad,
                                 tasa_largo = excluded.tasa_largo,
                                 tasa_corto = excluded.tasa_corto,
                                 valor_por_paso = excluded.valor_por_paso;
insert into public.combinaciones (id, estrategia_id, activo_id, timeframe, decision, motivo, variante_gestion, decidido_por)
  values ('00000000-0000-4000-8000-000000002501', 'E5', 'xauusd', '1d', 'activa', 'prueba', 'be_1r', 'criterios pre-registrados')
  on conflict (estrategia_id, activo_id, timeframe) do update set variante_gestion = excluded.variante_gestion;
insert into public.senales (id, combinacion_id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo, pasos)
  select '00000000-0000-4000-8000-000000002511', c.id, 'xauusd', 'E5', 'largo', 'ejecutada', 100, 95, 110, 2
    from public.combinaciones c where c.estrategia_id = 'E5' and c.activo_id = 'xauusd' and c.timeframe = '1d';
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos, abierta_en)
  values ('00000000-0000-4000-8000-000000002521', '00000000-0000-4000-8000-000000002511', 'xauusd', 'largo', 'abierta',
          100, 95, 95, 110, 2, '2026-03-02 23:10+00');

-- (a) con atr14 · (b) sin atr14.
insert into public.eventos_webhook (alert_name, symbol, bar_time, payload, recibido_en) values
  ('e5_xauusd_1d', 'XAUUSD', '2026-03-03 22:00:00+00', '{"c": 101, "hi": 104, "lo": 96, "ema50": 98, "atr14": 1.5}',
   '2026-03-03 22:00:05+00'),
  ('e5_xauusd_1d', 'XAUUSD', '2026-03-04 22:00:00+00', '{"c": 102, "hi": 105, "lo": 96, "ema50": 98}',
   '2026-03-04 22:00:05+00');

-- ─────────────────────────────── C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 ───────────────────────────────
create temporary table r12 on commit drop as select * from public.posiciones_guardian() where false;
grant select, insert on r12 to service_role;
set local role service_role;
insert into r12 select * from public.posiciones_guardian();
reset role;
delete from r12 where id <> '00000000-0000-4000-8000-000000002521';

select is((select r.clase from r12 r), 'oro',
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · clase oro');
select is((select r.costo_valor from r12 r), 0.3::numeric,
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · costo_valor 0.3');
select is((select r.costo_unidad from r12 r), 'usd',
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · costo_unidad usd');
select is((select r.tasa_largo from r12 r), 3.65::numeric,
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · tasa_largo 3.65');
select is((select r.tasa_corto from r12 r), 3.65::numeric,
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · tasa_corto 3.65');
select is((select r.valor_por_paso from r12 r), 1::numeric,
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · valor_por_paso 1');
select is((select r.pasos from r12 r), 2::numeric,
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · pasos 2 de la posición');
select is((select (r.velas -> 0 ->> 'cierre')::timestamptz from r12 r), '2026-03-03 22:00:00+00'::timestamptz,
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · cierre de la primera vela = bar_time');
select is((select (r.velas -> 0 ->> 'atr14')::numeric from r12 r), 1.5::numeric,
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · atr14 de la primera vela');
select is((select r.velas -> 1 -> 'atr14' from r12 r), 'null'::jsonb,
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · atr14 JSON null sin el dato');
select is((select (r.velas -> 0 ->> 'ts')::timestamptz from r12 r), '2026-03-03 22:00:05+00'::timestamptz,
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · ts sigue siendo recibido_en');
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.posiciones_guardian()'::regprocedure),
  'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · security definer con search_path vacío'
);
select ok(not has_function_privilege('anon', 'public.posiciones_guardian()', 'execute'),
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · anon no la ejecuta');
select ok(not has_function_privilege('authenticated', 'public.posiciones_guardian()', 'execute'),
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · authenticated no la ejecuta');
select ok(has_function_privilege('service_role', 'public.posiciones_guardian()', 'execute'),
          'C12 · posiciones_guardian trae costos, tasas, pasos, cierre y atr14 · service_role la ejecuta');

-- ─────────────────────────────── C13 · acepta mover_stop_trail y encola el 🟠 ───────────────────────────────
create temporary table base_avisos on commit drop as select count(*)::int as n from public.notificaciones;

set local role service_role;
select is(
  public.registrar_evaluacion_guardian('00000000-0000-4000-8000-000000002521', '2026-03-05', 'be', 'mover_stop_trail',
                                       '{"dias":3,"stop_propuesto":101,"financiacion_r":0.01}'),
  true,
  'C13 · acepta mover_stop_trail y encola el 🟠 · devuelve true'
);
select throws_ok(
  $$select public.registrar_evaluacion_guardian('00000000-0000-4000-8000-000000002521', '2026-03-06', 'be', 'mover_stop_x', '{"dias":4}')$$,
  'P0001', 'registrar_evaluacion_guardian: acción inválida',
  'C13 · acepta mover_stop_trail y encola el 🟠 · mover_stop_x falla con P0001'
);
reset role;

select is((select count(*)::int from public.notificaciones) - (select n from base_avisos), 2,
          'C13 · acepta mover_stop_trail y encola el 🟠 · notificaciones gana exactamente 2 filas');
select is(
  (select array_agg(n.canal order by n.canal) from public.notificaciones n
    where n.payload ->> 'posicion_id' = '00000000-0000-4000-8000-000000002521'
      and n.tipo = 'cerrar' and n.prioridad = 'alta' and n.estado = 'pendiente'
      and n.payload ->> 'accion' = 'mover_stop_trail'),
  array['email', 'pushover'],
  'C13 · acepta mover_stop_trail y encola el 🟠 · tipo cerrar, prioridad alta, pendiente, por email y por pushover'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.registrar_evaluacion_guardian(uuid, date, text, text, jsonb)'::regprocedure)
  and not has_function_privilege('authenticated', 'public.registrar_evaluacion_guardian(uuid, date, text, text, jsonb)', 'execute')
  and has_function_privilege('service_role', 'public.registrar_evaluacion_guardian(uuid, date, text, text, jsonb)', 'execute'),
  'C13 · acepta mover_stop_trail y encola el 🟠 · misma seguridad y permisos'
);

-- ─────────────────────────────── C14 · el aviso trae el stop propuesto y la financiación ───────────────────────────────
create temporary table r14 (id uuid, t jsonb) on commit drop;
insert into r14 (id)
  select n.id from public.notificaciones n
   where n.payload ->> 'posicion_id' = '00000000-0000-4000-8000-000000002521'
     and n.payload ->> 'accion' = 'mover_stop_trail' and n.canal = 'email';
grant select, update on r14 to service_role;
set local role service_role;
update r14 set t = public.tomar_notificacion(id);
reset role;

select is((select r.t -> 'datos' -> 'evaluacion' ->> 'stop_propuesto' from r14 r), '101',
          'C14 · el aviso trae el stop propuesto y la financiación · stop_propuesto 101');
select is((select r.t -> 'datos' -> 'evaluacion' ->> 'financiacion_r' from r14 r), '0.01',
          'C14 · el aviso trae el stop propuesto y la financiación · financiacion_r 0.01');

select * from finish();
rollback;
