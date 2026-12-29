-- pgTAP · 0020_radar_riesgo_abierto (RF-33 · C1 a C6 · RN-04 · Spec §6.3 «Vistas» · §8.3 Posiciones). Corre con
-- `pnpm supabase test db` contra la base local (migraciones + semilla), dentro de una transacción que se deshace al
-- final. Datos inventados, insertados como postgres; correos @ejemplo.invalid. Tolerancia 1e-6.
-- Orden: catálogo (C1) → sin posiciones y sin parámetros vigentes (C5) → escenario P (C2, C4, C6) → corto con el stop
-- sobre la entrada (C3, cambia B al final).
begin;
select plan(42);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000002001', 'dueno-riesgo@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000002002', 'lector-riesgo@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000002003', 'sin-fila-riesgo@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000002001', 'dueno-riesgo@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-000000002002', 'lector-riesgo@ejemplo.invalid', 'lector');
-- Activos de prueba fuera de todo clúster.
insert into public.activos (id, nombre, valor_por_paso, margen_pct, instrumento_vivo) values
  ('pruebaa', 'Activo de prueba A', 0.1, 5, 'XAUUSD'),
  ('pruebab', 'Activo de prueba B', 1, 10, 'EURUSD'),
  ('pruebac', 'Activo de prueba C', 0.01, 5, 'BTCUSD')
on conflict (id) do update
  set nombre = excluded.nombre, valor_por_paso = excluded.valor_por_paso, margen_pct = excluded.margen_pct,
      instrumento_vivo = excluded.instrumento_vivo;
-- Parámetros vigentes: capital y límite de la spec, más clústeres vacíos (limite_posiciones() los exige al abrir).
-- Sin la versión 1 que carga 0023 (tanda #152, RF-20): a lo sumo una vigente (parametros_una_vigente de 0022).
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por) values (
  '{"capital": {"base_usd": 5000}, "portafolio": {"riesgo_abierto_max_pct": 3, "clusters": {}, "anti_usd_largos": []}}',
  'prueba riesgo abierto', true, 'pgtap'
);
insert into public.combinaciones (id, estrategia_id, activo_id, timeframe, decision, motivo, decidido_por) values
  ('00000000-0000-4000-8000-000000002011', 'E1', 'pruebaa', '1d', 'activa', 'prueba', 'criterios pre-registrados'),
  ('00000000-0000-4000-8000-000000002012', 'E1', 'pruebab', '1d', 'activa', 'prueba', 'criterios pre-registrados'),
  ('00000000-0000-4000-8000-000000002013', 'E1', 'pruebac', '4h', 'activa', 'prueba', 'criterios pre-registrados')
on conflict (estrategia_id, activo_id, timeframe) do nothing;

create function pg_temp.cerca(a numeric, b numeric) returns boolean language sql immutable as $$
  select (a is null and b is null) or (a is not null and b is not null and abs(a - b) <= 0.000001)
$$;

-- Sesión del dueño (el rol se pone y se saca en cada criterio).
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002001","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002001';

-- ─────────────────────────────── C1 · vistas con security_invoker, columnas y permisos ───────────────────────────────
select is((select c.relkind::text from pg_class c where c.oid = 'public.riesgo_abierto'::regclass), 'v',
          'C1 · vistas con security_invoker, columnas y permisos · riesgo_abierto es una vista');
select is((select c.relkind::text from pg_class c where c.oid = 'public.riesgo_abierto_total'::regclass), 'v',
          'C1 · vistas con security_invoker, columnas y permisos · riesgo_abierto_total es una vista');
select ok((select c.reloptions @> array['security_invoker=true'] from pg_class c where c.oid = 'public.riesgo_abierto'::regclass),
          'C1 · vistas con security_invoker, columnas y permisos · riesgo_abierto con security_invoker=true');
select ok((select c.reloptions @> array['security_invoker=true'] from pg_class c where c.oid = 'public.riesgo_abierto_total'::regclass),
          'C1 · vistas con security_invoker, columnas y permisos · riesgo_abierto_total con security_invoker=true');
select table_privs_are('public', 'riesgo_abierto', 'authenticated', array['SELECT'],
                       'C1 · vistas con security_invoker, columnas y permisos · authenticated solo lee riesgo_abierto');
select table_privs_are('public', 'riesgo_abierto_total', 'authenticated', array['SELECT'],
                       'C1 · vistas con security_invoker, columnas y permisos · authenticated solo lee riesgo_abierto_total');
select table_privs_are('public', 'riesgo_abierto', 'anon', array[]::text[],
                       'C1 · vistas con security_invoker, columnas y permisos · anon sin permisos en riesgo_abierto');
select table_privs_are('public', 'riesgo_abierto_total', 'anon', array[]::text[],
                       'C1 · vistas con security_invoker, columnas y permisos · anon sin permisos en riesgo_abierto_total');
select columns_are('public', 'riesgo_abierto', array[
  'posicion_id', 'activo_id', 'activo_nombre', 'instrumento_vivo', 'timeframe', 'lado', 'estado', 'entrada_real',
  'stop_actual', 'objetivo', 'pasos', 'abierta_en', 'dias', 'riesgo_usd', 'riesgo_pct', 'nocional_usd', 'margen_usd',
  'ultima_regla', 'ultima_accion', 'ultimo_dia', 'r_flotante'
], 'C1 · vistas con security_invoker, columnas y permisos · columnas de riesgo_abierto');
select columns_are('public', 'riesgo_abierto_total', array[
  'posiciones_abiertas', 'riesgo_abierto_usd', 'capital_usd', 'riesgo_abierto_pct', 'limite_pct', 'nocional_usd',
  'apalancamiento_x', 'margen_usado_usd', 'margen_libre_usd', 'margen_libre_pct'
], 'C1 · vistas con security_invoker, columnas y permisos · columnas de riesgo_abierto_total');

-- ─────────────────────────────── C5 · sin posiciones y sin parámetros vigentes ───────────────────────────────
-- Ninguna posición no cerrada (la semilla no trae posiciones; por si acaso, se cuentan).
select is((select count(*)::int from public.posiciones where estado <> 'cerrada'), 0,
          'C5 · sin posiciones y sin parámetros vigentes · la base parte sin posiciones abiertas');
set local role authenticated;
select is((select count(*)::int from public.riesgo_abierto_total), 1,
          'C5 · sin posiciones y sin parámetros vigentes · sin posiciones hay exactamente 1 fila');
select ok(
  (select t.posiciones_abiertas = 0 and pg_temp.cerca(t.riesgo_abierto_usd, 0) and pg_temp.cerca(t.riesgo_abierto_pct, 0)
          and pg_temp.cerca(t.apalancamiento_x, 0) and pg_temp.cerca(t.capital_usd, 5000)
          and pg_temp.cerca(t.margen_libre_pct, 100)
     from public.riesgo_abierto_total t),
  'C5 · sin posiciones y sin parámetros vigentes · 0 posiciones, riesgo 0, apalancamiento 0, capital 5000 y margen libre 100 %'
);
reset role;
update public.parametros set vigente = false where vigente;
set local role authenticated;
select ok(
  (select t.capital_usd is null and t.riesgo_abierto_pct is null and t.limite_pct is null and t.apalancamiento_x is null
          and t.margen_libre_usd is null and t.margen_libre_pct is null and t.posiciones_abiertas = 0
     from public.riesgo_abierto_total t),
  'C5 · sin posiciones y sin parámetros vigentes · sin vigente: capital, porcentajes, límite, apalancamiento y margen libre en null'
);
reset role;
update public.parametros set vigente = true where motivo = 'prueba riesgo abierto';

-- ─────────────────────────────── Escenario P ───────────────────────────────
insert into public.senales (id, combinacion_id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo, pasos) values
  ('00000000-0000-4000-8000-000000002021', '00000000-0000-4000-8000-000000002011', 'pruebaa', 'E1', 'largo', 'ejecutada', 2000, 1970, 2060, 10),
  ('00000000-0000-4000-8000-000000002022', '00000000-0000-4000-8000-000000002011', 'pruebaa', 'E1', 'largo', 'ejecutada', 2000, 1970, 2060, 10),
  ('00000000-0000-4000-8000-000000002023', '00000000-0000-4000-8000-000000002012', 'pruebab', 'E1', 'corto', 'ejecutada', 100, 104, 80, 5),
  ('00000000-0000-4000-8000-000000002024', '00000000-0000-4000-8000-000000002013', 'pruebac', 'E1', 'largo', 'ejecutada', 5000, 4950, 5300, 100);
-- D (cerrada, resultado 1000) va primero: el capital queda en 6000.
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos,
                               abierta_en, cerrada_en, resultado_usd) values
  ('00000000-0000-4000-8000-0000000020d0', '00000000-0000-4000-8000-000000002021', 'pruebaa', 'largo', 'cerrada', 2000, 1970, 1970,
   2060, 10, now() - interval '30 days', now() - interval '25 days', 1000);
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos, abierta_en) values
  ('00000000-0000-4000-8000-0000000020a0', '00000000-0000-4000-8000-000000002022', 'pruebaa', 'largo', 'abierta', 2000, 1970, 1970,
   2060, 10, now() - interval '15 days');
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos, abierta_en) values
  ('00000000-0000-4000-8000-0000000020b0', '00000000-0000-4000-8000-000000002023', 'pruebab', 'corto', 'breakeven', 100, 104, 100,
   80, 5, now() - interval '3 days');
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos, abierta_en) values
  ('00000000-0000-4000-8000-0000000020c0', '00000000-0000-4000-8000-000000002024', 'pruebac', 'largo', 'reducida', 5000, 4950, 5050,
   5300, 100, now() - interval '20 days');
insert into public.evaluaciones_guardian (posicion_id, dia, datos, regla, accion) values
  ('00000000-0000-4000-8000-0000000020a0', '2026-03-16', '{"r_flotante": 0.1, "dias": 14}', 'ninguna', 'ninguna'),
  ('00000000-0000-4000-8000-0000000020a0', '2026-03-17', '{"r_flotante": 0.2, "dias": 15}', 't15', 'cerrar');

-- ─────────────────────────────── C2 · riesgo con el stop actual, BE aporta 0 ───────────────────────────────
set local role authenticated;
select is((select count(*)::int from public.riesgo_abierto), 3,
          'C2 · riesgo con el stop actual, BE aporta 0 · 3 filas (la cerrada no sale)');
select is((select count(*)::int from public.riesgo_abierto where posicion_id = '00000000-0000-4000-8000-0000000020d0'), 0,
          'C2 · riesgo con el stop actual, BE aporta 0 · D (cerrada) no aparece');
select ok((select pg_temp.cerca(r.riesgo_usd, 30) and pg_temp.cerca(r.riesgo_pct, 0.5) from public.riesgo_abierto r
            where r.posicion_id = '00000000-0000-4000-8000-0000000020a0'),
          'C2 · riesgo con el stop actual, BE aporta 0 · A: riesgo 30 USD = 0,5 %');
select ok((select pg_temp.cerca(r.nocional_usd, 2000) and pg_temp.cerca(r.margen_usd, 100) and r.dias = 15
             from public.riesgo_abierto r where r.posicion_id = '00000000-0000-4000-8000-0000000020a0'),
          'C2 · riesgo con el stop actual, BE aporta 0 · A: nocional 2000, margen 100 y 15 días');
select ok((select r.instrumento_vivo = 'XAUUSD' and r.timeframe = '1d' from public.riesgo_abierto r
            where r.posicion_id = '00000000-0000-4000-8000-0000000020a0'),
          'C2 · riesgo con el stop actual, BE aporta 0 · A: instrumento XAUUSD y timeframe 1d');
select ok((select r.ultima_regla = 't15' and r.ultima_accion = 'cerrar' and r.ultimo_dia = '2026-03-17'::date
                  and pg_temp.cerca(r.r_flotante, 0.2)
             from public.riesgo_abierto r where r.posicion_id = '00000000-0000-4000-8000-0000000020a0'),
          'C2 · riesgo con el stop actual, BE aporta 0 · A: la última evaluación es t15 · cerrar del 17-03 con R flotante 0,2');
select ok((select pg_temp.cerca(r.riesgo_usd, 0) from public.riesgo_abierto r where r.posicion_id = '00000000-0000-4000-8000-0000000020b0'),
          'C2 · riesgo con el stop actual, BE aporta 0 · B: stop en BE aporta 0');
select ok((select pg_temp.cerca(r.nocional_usd, 500) and pg_temp.cerca(r.margen_usd, 50) and r.dias = 3
             from public.riesgo_abierto r where r.posicion_id = '00000000-0000-4000-8000-0000000020b0'),
          'C2 · riesgo con el stop actual, BE aporta 0 · B: nocional 500, margen 50 y 3 días');
select ok((select r.ultima_regla is null and r.ultima_accion is null and r.ultimo_dia is null and r.r_flotante is null
             from public.riesgo_abierto r where r.posicion_id = '00000000-0000-4000-8000-0000000020b0'),
          'C2 · riesgo con el stop actual, BE aporta 0 · B: sin evaluación, las cuatro columnas del guardián en null');
select ok((select pg_temp.cerca(r.riesgo_usd, 0) from public.riesgo_abierto r where r.posicion_id = '00000000-0000-4000-8000-0000000020c0'),
          'C2 · riesgo con el stop actual, BE aporta 0 · C: stop sobre la entrada de un largo aporta 0');
select ok((select pg_temp.cerca(r.nocional_usd, 5000) and pg_temp.cerca(r.margen_usd, 250) and r.dias = 20 and r.timeframe = '4h'
             from public.riesgo_abierto r where r.posicion_id = '00000000-0000-4000-8000-0000000020c0'),
          'C2 · riesgo con el stop actual, BE aporta 0 · C: nocional 5000, margen 250, 20 días y timeframe 4h');
reset role;

-- ─────────────────────────────── C4 · totales: riesgo abierto, apalancamiento y margen libre ───────────────────────────────
set local role authenticated;
select is((select count(*)::int from public.riesgo_abierto_total), 1,
          'C4 · totales: riesgo abierto, apalancamiento y margen libre · exactamente 1 fila');
select ok((select t.posiciones_abiertas = 3 and pg_temp.cerca(t.riesgo_abierto_usd, 30) and pg_temp.cerca(t.capital_usd, 6000)
             from public.riesgo_abierto_total t),
          'C4 · totales: riesgo abierto, apalancamiento y margen libre · 3 posiciones, riesgo 30 USD y capital 6000');
select ok((select pg_temp.cerca(t.riesgo_abierto_pct, 0.5) and pg_temp.cerca(t.limite_pct, 3) from public.riesgo_abierto_total t),
          'C4 · totales: riesgo abierto, apalancamiento y margen libre · riesgo abierto 0,5 % de un límite de 3 %');
select ok((select pg_temp.cerca(t.nocional_usd, 7500) and pg_temp.cerca(t.apalancamiento_x, 1.25) from public.riesgo_abierto_total t),
          'C4 · totales: riesgo abierto, apalancamiento y margen libre · nocional 7500 y apalancamiento 1,25×');
select ok((select pg_temp.cerca(t.margen_usado_usd, 400) and pg_temp.cerca(t.margen_libre_usd, 5600)
                  and pg_temp.cerca(t.margen_libre_pct, 93.333333)
             from public.riesgo_abierto_total t),
          'C4 · totales: riesgo abierto, apalancamiento y margen libre · margen usado 400 y libre 5600 (93,33 %)');
reset role;

-- ─────────────────────────────── C6 · las vistas respetan RLS ───────────────────────────────
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002002","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002002';
select is((select count(*)::int from public.riesgo_abierto), 3, 'C6 · las vistas respetan RLS · el lector ve 3 filas');
select is((select t.posiciones_abiertas from public.riesgo_abierto_total t), 3,
          'C6 · las vistas respetan RLS · el lector ve posiciones_abiertas = 3');
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002003","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002003';
select is((select count(*)::int from public.riesgo_abierto), 0, 'C6 · las vistas respetan RLS · el usuario sin fila ve 0 filas');
select is((select t.posiciones_abiertas from public.riesgo_abierto_total t), 0,
          'C6 · las vistas respetan RLS · el usuario sin fila ve posiciones_abiertas = 0');
select is((select count(*)::int from public.riesgo_abierto_total), 1,
          'C6 · las vistas respetan RLS · el usuario sin fila igual recibe 1 fila de totales');
reset role;
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select throws_ok($$select * from public.riesgo_abierto$$, '42501', null, 'C6 · las vistas respetan RLS · anon no lee riesgo_abierto');
select throws_ok($$select * from public.riesgo_abierto_total$$, '42501', null,
                 'C6 · las vistas respetan RLS · anon no lee riesgo_abierto_total');
reset role;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002001","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002001';

-- ─────────────────────────────── C3 · un corto suma su riesgo con el stop actual ───────────────────────────────
update public.posiciones set stop_actual = 104, estado = 'abierta' where id = '00000000-0000-4000-8000-0000000020b0';
set local role authenticated;
select ok((select pg_temp.cerca(r.riesgo_usd, 20) from public.riesgo_abierto r where r.posicion_id = '00000000-0000-4000-8000-0000000020b0'),
          'C3 · un corto suma su riesgo con el stop actual · B: riesgo 20 USD');
select ok((select pg_temp.cerca(r.riesgo_pct, 0.333333) from public.riesgo_abierto r
            where r.posicion_id = '00000000-0000-4000-8000-0000000020b0'),
          'C3 · un corto suma su riesgo con el stop actual · B: riesgo 0,333333 %');
select ok((select pg_temp.cerca(t.riesgo_abierto_usd, 50) from public.riesgo_abierto_total t),
          'C3 · un corto suma su riesgo con el stop actual · el total suma 50 USD');
select ok((select pg_temp.cerca(t.riesgo_abierto_pct, 0.833333) from public.riesgo_abierto_total t),
          'C3 · un corto suma su riesgo con el stop actual · el total es 0,833333 %');
reset role;

-- ─────────────────────────────── C1 (cont.) · la migración no crea funciones ───────────────────────────────
select is(
  (select count(*)::int from pg_depend d join pg_rewrite rw on rw.oid = d.objid
    where rw.ev_class in ('public.riesgo_abierto'::regclass, 'public.riesgo_abierto_total'::regclass)
      and d.refclassid = 'pg_proc'::regclass
      and d.refobjid in (select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public')),
  0,
  'C1 · vistas con security_invoker, columnas y permisos · las vistas no dependen de funciones propias del esquema'
);

select * from finish();
rollback;
