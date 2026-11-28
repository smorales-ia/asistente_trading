-- pgTAP · integracion_backtest (INT-1 · C5 y C7 · Spec §3.4 fila 9 · §6.1 · §6.2 · §6.4 · RN-30 · RNF-04). Corre con
-- `pnpm supabase test db` contra la base local (todas las migraciones + semilla). Todo dentro de una transacción que se
-- deshace al final. Dos recorridos con las migraciones juntas: C5 (permisos: dueno y lector leen lo mismo, nadie más lee
-- y ninguno escribe) y C7 (estados: pre-registro firmado -> corridas clasificadas -> combinación decidida, con historial).
-- Entre uno y otro se vacían las tablas del backtest como `postgres` (la transacción se deshace igual).
-- BORRADOR del probador-rojo: el candado no le deja escribir `supabase/tests/*.test.sql`; este archivo se copia tal cual
-- a `supabase/tests/integracion_backtest.test.sql` (ver 02-pruebas.md). Sin Docker en la nube no se pudo correr.
begin;
select plan(26);

-- ── C5 · datos ──────────────────────────────────────────────────────────────────────────────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000f1', 'dueno-de-prueba@ejemplo.invalid'),
  ('00000000-0000-4000-8000-0000000000f2', 'lector-de-prueba@ejemplo.invalid'),
  ('00000000-0000-4000-8000-0000000000f3', 'sin-fila@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-0000000000f1', 'dueno-de-prueba@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-0000000000f2', 'lector-de-prueba@ejemplo.invalid', 'lector');

insert into public.criterios (version, contenido, vigente) values (1, '{"diseno":{"operaciones_min":300,"activos_pf_1_min":3,"profit_factor_min":1.3,"t_stat_min":2,"expectativa_r_min":0.2,"expectativa_r_min_larga":0.35,"duracion_larga_dias":10,"mc_dd_p95_max_pct":25,"mc_pf_p5_min":1.1,"peor_anio_min_pct":-8,"mayor_ganadora_max_pct":25},"robustez":{"variantes":6,"pf_mayor_que":1.15,"dd_menor_que_pct":20,"pf_desplome":1},"no_vistos":{"pf_min":1.1},"prueba":{"operaciones_min":50,"profit_factor_min":1.2,"dd_max_pct":18,"expectativa_r_min":0.15,"expectativa_fraccion_diseno_min":0.5,"neto_positivo":true},"decision":{"activo_pf_min":1,"puerta1_activos_min":3,"estados":["activa","descartada"]},"timeframe":{"principal":"1d","score_4h_factor_min":1.5,"pf_min":1.3,"mc_dd_p95_max_pct":25,"ventanas_dia_max":2}}'::jsonb, true);
insert into public.preregistros (id, canonical_hash, contenido_md, vigente, firmado_en, firmado_por, tag_git, oos_corrido)
values ('00000000-0000-4000-8000-0000000007a1', repeat('a', 64), 'pre-registro de prueba', true, now(), 'usuario-de-prueba', 'prereg-2026-11-27', true);
insert into public.backtests (id, codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash, preregistro_id, metrics) values
  ('00000000-0000-4000-8000-0000000007b1', 'int1-prueba-e1-spx-1d', 'E1', 'spx', '1d', 'prueba', 'be_1r', repeat('c', 64),
   '00000000-0000-4000-8000-0000000007a1', '{"variante_gestion": "be_1r", "veto_macro": true}');

set local role service_role;
select lives_ok(
  $$select public.decidir_combinacion('E1', 'spx', '1d', 'activa', 'motivo de prueba')$$,
  'C5 · datos: el service role decide E1 spx 1d'
);
reset role;

insert into storage.objects (bucket_id, name) values
  ('backtests', 'int1-prueba-e1-spx-1d/trades.csv'),
  ('datos-mercado', 'data/manifest.json'),
  ('datos-mercado', 'data/raw/x.csv');

-- C5 (a) · dueno y lector leen lo mismo: 1 fila en cada tabla, 1 objeto del bucket backtests, el manifiesto y no los datos crudos
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-0000000000f1","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-0000000000f1';
select is(
  array[
    (select count(*)::int from public.preregistros),
    (select count(*)::int from public.criterios),
    (select count(*)::int from public.backtests),
    (select count(*)::int from public.combinaciones),
    (select count(*)::int from public.combinaciones_historial),
    (select count(*)::int from storage.objects where bucket_id = 'backtests'),
    (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/manifest.json'),
    (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/raw/x.csv')
  ],
  array[1, 1, 1, 1, 1, 1, 1, 0],
  'C5 (a) · dueno lee 1 en cada tabla, 1 en backtests, 1 en el manifiesto y 0 en los datos crudos'
);

-- C5 (d) · el dueno tampoco escribe ni ejecuta las RPC
select throws_ok(
  $$select public.decidir_combinacion('E1', 'spx', '1d', 'activa', 'x')$$,
  '42501', null, 'C5 (d) · dueno no ejecuta decidir_combinacion'
);
select throws_ok(
  $$select public.firmar_preregistro('00000000-0000-4000-8000-0000000007a1'::uuid, 'x', 'prereg-2026-11-27')$$,
  '42501', null, 'C5 (d) · dueno no ejecuta firmar_preregistro'
);
select throws_ok(
  $$insert into public.backtests (codigo, estrategia_id, periodo, params_hash)
    values ('int1-dueno', 'E1', 'diseno', repeat('a', 64))$$,
  '42501', null, 'C5 (d) · dueno no inserta en backtests'
);
reset role;

set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-0000000000f2","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-0000000000f2';
select is(
  array[
    (select count(*)::int from public.preregistros),
    (select count(*)::int from public.criterios),
    (select count(*)::int from public.backtests),
    (select count(*)::int from public.combinaciones),
    (select count(*)::int from public.combinaciones_historial),
    (select count(*)::int from storage.objects where bucket_id = 'backtests'),
    (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/manifest.json'),
    (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/raw/x.csv')
  ],
  array[1, 1, 1, 1, 1, 1, 1, 0],
  'C5 (a) · lector lee lo mismo que el dueno'
);
select throws_ok(
  $$select public.decidir_combinacion('E1', 'spx', '1d', 'activa', 'x')$$,
  '42501', null, 'C5 (d) · lector no ejecuta decidir_combinacion'
);
select throws_ok(
  $$select public.firmar_preregistro('00000000-0000-4000-8000-0000000007a1'::uuid, 'x', 'prereg-2026-11-27')$$,
  '42501', null, 'C5 (d) · lector no ejecuta firmar_preregistro'
);
select throws_ok(
  $$insert into public.backtests (codigo, estrategia_id, periodo, params_hash)
    values ('int1-lector', 'E1', 'diseno', repeat('a', 64))$$,
  '42501', null, 'C5 (d) · lector no inserta en backtests'
);
reset role;

-- C5 (b) · un usuario autenticado sin fila en `usuarios` no ve nada
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-0000000000f3","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-0000000000f3';
select is(
  array[
    (select count(*)::int from public.preregistros),
    (select count(*)::int from public.criterios),
    (select count(*)::int from public.backtests),
    (select count(*)::int from public.combinaciones),
    (select count(*)::int from public.combinaciones_historial),
    (select count(*)::int from storage.objects where bucket_id = 'backtests'),
    (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/manifest.json'),
    (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/raw/x.csv')
  ],
  array[0, 0, 0, 0, 0, 0, 0, 0],
  'C5 (b) · sin fila en usuarios todas las cuentas dan 0'
);
reset role;

-- C5 (c) · anon: las cinco tablas fallan con 42501 y Storage no devuelve nada
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select throws_ok($$select count(*) from public.preregistros$$, '42501', null, 'C5 (c) · anon no lee preregistros');
select throws_ok($$select count(*) from public.criterios$$, '42501', null, 'C5 (c) · anon no lee criterios');
select throws_ok($$select count(*) from public.backtests$$, '42501', null, 'C5 (c) · anon no lee backtests');
select throws_ok($$select count(*) from public.combinaciones$$, '42501', null, 'C5 (c) · anon no lee combinaciones');
select throws_ok($$select count(*) from public.combinaciones_historial$$, '42501', null, 'C5 (c) · anon no lee combinaciones_historial');
select is(
  array[
    (select count(*)::int from storage.objects where bucket_id = 'backtests'),
    (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/manifest.json')
  ],
  array[0, 0],
  'C5 (c) · anon ve 0 objetos en storage.objects'
);
reset role;

-- ── C7 · recorrido de estados ───────────────────────────────────────────────────────────────────────────────────────
-- Se vacían las tablas del backtest (como postgres) para partir del primer estado; los usuarios y los objetos quedan.
delete from public.combinaciones_historial;
delete from public.combinaciones;
delete from public.backtests;
delete from public.preregistros;
delete from public.criterios;

set local role service_role;
-- (1) criterios versión 1 vigente = criteria.yaml en JSON
insert into public.criterios (version, contenido, vigente) values (1, '{"diseno":{"operaciones_min":300,"activos_pf_1_min":3,"profit_factor_min":1.3,"t_stat_min":2,"expectativa_r_min":0.2,"expectativa_r_min_larga":0.35,"duracion_larga_dias":10,"mc_dd_p95_max_pct":25,"mc_pf_p5_min":1.1,"peor_anio_min_pct":-8,"mayor_ganadora_max_pct":25},"robustez":{"variantes":6,"pf_mayor_que":1.15,"dd_menor_que_pct":20,"pf_desplome":1},"no_vistos":{"pf_min":1.1},"prueba":{"operaciones_min":50,"profit_factor_min":1.2,"dd_max_pct":18,"expectativa_r_min":0.15,"expectativa_fraccion_diseno_min":0.5,"neto_positivo":true},"decision":{"activo_pf_min":1,"puerta1_activos_min":3,"estados":["activa","descartada"]},"timeframe":{"principal":"1d","score_4h_factor_min":1.5,"pf_min":1.3,"mc_dd_p95_max_pct":25,"ventanas_dia_max":2}}'::jsonb, true);
-- (2) pre-registro vigente sin firmar
insert into public.preregistros (id, canonical_hash, contenido_md, vigente)
values ('00000000-0000-4000-8000-0000000007a2', repeat('b', 64), 'pre-registro del recorrido', true);

-- (3) firmar
select lives_ok(
  $$select public.firmar_preregistro('00000000-0000-4000-8000-0000000007a2'::uuid, 'usuario-de-prueba', 'prereg-2026-11-27')$$,
  'C7 (3) · firmar_preregistro firma el pre-registro'
);
select ok(
  (select firmado_en is not null and firmado_por = 'usuario-de-prueba' and tag_git = 'prereg-2026-11-27'
     from public.preregistros where id = '00000000-0000-4000-8000-0000000007a2'),
  'C7 (3) · firmado_en no nulo, firmado_por y tag_git puestos'
);
select set_config('int1.firmado_en', (select firmado_en::text from public.preregistros where id = '00000000-0000-4000-8000-0000000007a2'), true);

-- (4) firmar otra vez falla y no cambia nada
select throws_ok(
  $$select public.firmar_preregistro('00000000-0000-4000-8000-0000000007a2'::uuid, 'usuario-de-prueba', 'prereg-2026-11-27')$$,
  'P0001', null, 'C7 (4) · la segunda firma falla con P0001'
);
select ok(
  (select firmado_en::text = current_setting('int1.firmado_en') and firmado_por = 'usuario-de-prueba'
     from public.preregistros where id = '00000000-0000-4000-8000-0000000007a2'),
  'C7 (4) · firmado_en y firmado_por no cambiaron'
);

-- (5) tres corridas de E1-spx-1d con ese pre-registro y sin clasificacion: las clasifica el trigger
insert into public.backtests (id, codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash, preregistro_id, operaciones, profit_factor, expectativa_r, metrics) values
  ('00000000-0000-4000-8000-0000000007c1', 'int1-diseno-e1-spx-1d', 'E1', 'spx', '1d', 'diseno', 'base', repeat('a', 64),
   '00000000-0000-4000-8000-0000000007a2', 320, 1.4, 0.3, '{}'),
  ('00000000-0000-4000-8000-0000000007c2', 'int1-robustez-e1-spx-1d', 'E1', 'spx', '1d', 'robustez', 'r1', repeat('a', 64),
   '00000000-0000-4000-8000-0000000007a2', 310, 1.3, 0.25, '{}'),
  ('00000000-0000-4000-8000-0000000007c3', 'int1-prueba-e1-spx-1d-b', 'E1', 'spx', '1d', 'prueba', 'be_1r', repeat('c', 64),
   '00000000-0000-4000-8000-0000000007a2', 60, 1.3, 0.25, '{"variante_gestion": "be_1r", "veto_macro": true}');
select is(
  (select count(*)::int from public.backtests
    where preregistro_id = '00000000-0000-4000-8000-0000000007a2'
      and clasificacion in ('aprobada', 'descartada') and motivo is not null and criterios_version = 1),
  3,
  'C7 (5) · las 3 corridas quedan con clasificacion, motivo y criterios_version = 1'
);

-- (6) oos_corrido
update public.preregistros set oos_corrido = true where id = '00000000-0000-4000-8000-0000000007a2';

-- (7) decidir: activa
select lives_ok(
  $$select public.decidir_combinacion('E1', 'spx', '1d', 'activa', 'motivo de prueba')$$,
  'C7 (7) · decidir_combinacion activa'
);
select ok(
  (select count(*) = 1 and bool_and(decision = 'activa' and decidido_por = 'criterios pre-registrados'
          and (select array(select unnest(backtests_ids) order by 1)) = array[
            '00000000-0000-4000-8000-0000000007c1', '00000000-0000-4000-8000-0000000007c2', '00000000-0000-4000-8000-0000000007c3']::uuid[])
     from public.combinaciones where estrategia_id = 'E1' and activo_id = 'spx' and timeframe = '1d'),
  'C7 (7) · 1 fila activa, decidido_por criterios pre-registrados y backtests_ids con los 3 id'
);

-- (8) decidir otra vez: descartada
select lives_ok(
  $$select public.decidir_combinacion('E1', 'spx', '1d', 'descartada', 'otro motivo')$$,
  'C7 (8) · decidir_combinacion descartada'
);
select ok(
  (select count(*) = 1 and bool_and(decision = 'descartada' and motivo = 'otro motivo')
     from public.combinaciones where estrategia_id = 'E1' and activo_id = 'spx' and timeframe = '1d'),
  'C7 (8) · la fila queda descartada con el motivo nuevo'
);
reset role;
select is(
  -- en una sola transacción now() no cambia: el orden de inserción lo da ctid (las filas del historial se vaciaron arriba)
  (select array_agg(decision order by ctid) from public.combinaciones_historial),
  array['activa', 'descartada'],
  'C7 (8) · el historial tiene 2 filas: activa y luego descartada'
);

select * from finish();
rollback;
