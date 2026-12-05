-- pgTAP · 0006_combinaciones (RF-16 · C14 a C19 · Spec §6.2 · §6.4 · RN-30 · RNF-03 · RNF-04). Corre con
-- `pnpm supabase test db` contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace
-- al final. Las filas de `backtests` entran con el trigger de clasificación desactivado (como RF-12 C14): aquí solo
-- importa qué corridas existen, no cómo se clasifican.
begin;
select plan(69);

-- C14 · combinaciones: columnas, índice único, RLS y permisos
select has_table('public', 'combinaciones', 'C14 · existe la tabla combinaciones');
select col_type_is('public', 'combinaciones', 'id', 'uuid', 'C14 · id es uuid');
select col_has_default('public', 'combinaciones', 'id', 'C14 · id con valor por defecto');
select col_type_is('public', 'combinaciones', 'estrategia_id', 'text', 'C14 · estrategia_id es text');
select col_not_null('public', 'combinaciones', 'estrategia_id', 'C14 · estrategia_id no nulo');
select fk_ok('public', 'combinaciones', 'estrategia_id', 'public', 'estrategias', 'id', 'C14 · estrategia_id → estrategias(id)');
select col_type_is('public', 'combinaciones', 'activo_id', 'text', 'C14 · activo_id es text');
select col_not_null('public', 'combinaciones', 'activo_id', 'C14 · activo_id no nulo');
select fk_ok('public', 'combinaciones', 'activo_id', 'public', 'activos', 'id', 'C14 · activo_id → activos(id)');
select col_type_is('public', 'combinaciones', 'timeframe', 'text', 'C14 · timeframe es text');
select col_not_null('public', 'combinaciones', 'timeframe', 'C14 · timeframe no nulo');
select col_type_is('public', 'combinaciones', 'decision', 'text', 'C14 · decision es text');
select col_not_null('public', 'combinaciones', 'decision', 'C14 · decision no nulo');
select col_type_is('public', 'combinaciones', 'motivo', 'text', 'C14 · motivo es text');
select col_not_null('public', 'combinaciones', 'motivo', 'C14 · motivo no nulo');
select col_type_is('public', 'combinaciones', 'params_hash', 'text', 'C14 · params_hash es text');
select col_type_is('public', 'combinaciones', 'params', 'jsonb', 'C14 · params es jsonb');
select col_type_is('public', 'combinaciones', 'variante_gestion', 'text', 'C14 · variante_gestion es text');
select col_type_is('public', 'combinaciones', 'veto_macro', 'boolean', 'C14 · veto_macro es boolean');
select col_type_is('public', 'combinaciones', 'backtests_ids', 'uuid[]', 'C14 · backtests_ids es uuid[]');
select col_type_is('public', 'combinaciones', 'decidido_en', 'timestamp with time zone', 'C14 · decidido_en es timestamptz');
select col_not_null('public', 'combinaciones', 'decidido_en', 'C14 · decidido_en no nulo');
select col_type_is('public', 'combinaciones', 'decidido_por', 'text', 'C14 · decidido_por es text');
select col_not_null('public', 'combinaciones', 'decidido_por', 'C14 · decidido_por no nulo');
select ok(
  exists (
    select 1 from pg_index i
     where i.indrelid = 'public.combinaciones'::regclass and i.indisunique
       and (select array_agg(a.attname::text order by k.n)
              from unnest(i.indkey) with ordinality as k(attnum, n)
              join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum)
           = array['estrategia_id', 'activo_id', 'timeframe']
  ),
  'C14 · índice único sobre (estrategia_id, activo_id, timeframe)'
);

-- checks de timeframe y decision (como postgres, con una fila válida de partida)
select throws_ok(
  $$insert into public.combinaciones (estrategia_id, activo_id, timeframe, decision, motivo, decidido_por)
    values ('E1', 'spx', '2h', 'activa', 'x', 'y')$$,
  '23514', null, 'C14 · timeframe solo 1d o 4h'
);
select throws_ok(
  $$insert into public.combinaciones (estrategia_id, activo_id, timeframe, decision, motivo, decidido_por)
    values ('E1', 'spx', '1d', 'observación', 'x', 'y')$$,
  '23514', null, 'C14 · decision solo activa o descartada'
);

-- historial
select has_table('public', 'combinaciones_historial', 'C14 · existe la tabla combinaciones_historial');
select col_type_is('public', 'combinaciones_historial', 'historial_id', 'uuid', 'C14 · historial_id es uuid');
select col_type_is('public', 'combinaciones_historial', 'registrado_en', 'timestamp with time zone', 'C14 · registrado_en es timestamptz');
select col_default_is('public', 'combinaciones_historial', 'registrado_en', 'now()', 'C14 · registrado_en now() por defecto');
select col_type_is('public', 'combinaciones_historial', 'combinacion_id', 'uuid', 'C14 · combinacion_id es uuid');
select ok(
  (select count(*) = 12 from information_schema.columns
    where table_schema = 'public' and table_name = 'combinaciones_historial'
      and column_name in ('estrategia_id', 'activo_id', 'timeframe', 'decision', 'motivo', 'params_hash', 'params',
                          'variante_gestion', 'veto_macro', 'backtests_ids', 'decidido_en', 'decidido_por')),
  'C14 · el historial trae las mismas columnas de combinaciones'
);

select ok((select relrowsecurity from pg_class where oid = 'public.combinaciones'::regclass), 'C14 · RLS activa en combinaciones');
select ok((select relrowsecurity from pg_class where oid = 'public.combinaciones_historial'::regclass), 'C14 · RLS activa en combinaciones_historial');
select policies_are('public', 'combinaciones', array['combinaciones_leer'], 'C14 · combinaciones: solo la política de lectura');
select policies_are('public', 'combinaciones_historial', array['combinaciones_historial_leer'], 'C14 · historial: solo la política de lectura');
select ok(
  (select cmd = 'SELECT' and roles = array['authenticated']::name[] and qual like '%es_lector()%'
     from pg_policies where schemaname = 'public' and tablename = 'combinaciones' and policyname = 'combinaciones_leer'),
  'C14 · combinaciones_leer: select para authenticated con es_lector()'
);
select ok(
  (select cmd = 'SELECT' and roles = array['authenticated']::name[] and qual like '%es_lector()%'
     from pg_policies where schemaname = 'public' and tablename = 'combinaciones_historial' and policyname = 'combinaciones_historial_leer'),
  'C14 · combinaciones_historial_leer: select para authenticated con es_lector()'
);
select table_privs_are('public', 'combinaciones', 'anon', array[]::text[], 'C14 · anon sin permisos en combinaciones');
select table_privs_are('public', 'combinaciones', 'authenticated', array['SELECT'], 'C14 · authenticated solo lee combinaciones');
select table_privs_are('public', 'combinaciones_historial', 'anon', array[]::text[], 'C14 · anon sin permisos en el historial');
select table_privs_are('public', 'combinaciones_historial', 'authenticated', array['SELECT'], 'C14 · authenticated solo lee el historial');
select ok(has_table_privilege('service_role', 'public.combinaciones', 'select'), 'C14 · service_role lee combinaciones (RF-14, RF-18)');

-- C15 · RPC security definer solo para service_role
select has_function('public', 'decidir_combinacion', array['text', 'text', 'text', 'text', 'text'], 'C15 · existe decidir_combinacion(text, text, text, text, text)');
select is_definer('public', 'decidir_combinacion', array['text', 'text', 'text', 'text', 'text'], 'C15 · decidir_combinacion es security definer');
select ok(
  (select 'search_path=""' = any (proconfig) from pg_proc where oid = 'public.decidir_combinacion(text, text, text, text, text)'::regprocedure),
  'C15 · decidir_combinacion con search_path vacío'
);
select ok(has_function_privilege('service_role', 'public.decidir_combinacion(text, text, text, text, text)', 'execute'), 'C15 · service_role ejecuta la RPC');
select ok(not has_function_privilege('authenticated', 'public.decidir_combinacion(text, text, text, text, text)', 'execute'), 'C15 · authenticated no ejecuta la RPC');
select ok(not has_function_privilege('anon', 'public.decidir_combinacion(text, text, text, text, text)', 'execute'), 'C15 · anon no ejecuta la RPC');

-- Datos: un pre-registro vigente y otro no vigente; corridas sin clasificar (trigger desactivado en la transacción).
alter table public.backtests disable trigger user;
update public.preregistros set vigente = false where vigente;
insert into public.preregistros (id, canonical_hash, contenido_md, vigente) values
  ('00000000-0000-4000-8000-0000000006a1', repeat('a', 64), 'vigente', true),
  ('00000000-0000-4000-8000-0000000006a2', repeat('b', 64), 'anterior', false);
insert into public.backtests (id, codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash, preregistro_id, metrics) values
  ('00000000-0000-4000-8000-0000000006b1', 'c16-diseno-e1-spx-1d', 'E1', 'spx', '1d', 'diseno', 'base', repeat('a', 64), '00000000-0000-4000-8000-0000000006a1', '{}'),
  ('00000000-0000-4000-8000-0000000006b9', 'c16-prueba-anterior-e1-spx-1d', 'E1', 'spx', '1d', 'prueba', 'be_1r', repeat('b', 64), '00000000-0000-4000-8000-0000000006a2', '{}');

-- C16 · sin corrida prueba en el pre-registro vigente rechaza
set local role service_role;
select throws_ok(
  $$select public.decidir_combinacion('E1', 'spx', '1d', 'activa', 'x')$$,
  'P0001', 'La combinación no tiene fuera de muestra registrado',
  'C16 · sin corrida prueba registrada rechaza (la prueba de otro pre-registro no cuenta)'
);
reset role;
select is((select count(*)::int from public.combinaciones), 0, 'C16 · combinaciones sigue sin filas');
select is((select count(*)::int from public.combinaciones_historial), 0, 'C16 · el historial sigue sin filas');

-- C17 · registra la decisión con sus corridas
insert into public.backtests (id, codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash, preregistro_id, metrics) values
  ('00000000-0000-4000-8000-0000000006b2', 'c17-robustez-e1-spx-1d', 'E1', 'spx', '1d', 'robustez', 'r1', repeat('a', 64), '00000000-0000-4000-8000-0000000006a1', '{}'),
  ('00000000-0000-4000-8000-0000000006b3', 'c17-prueba-e1-spx-1d', 'E1', 'spx', '1d', 'prueba', 'be_1r', repeat('c', 64), '00000000-0000-4000-8000-0000000006a1', '{"variante_gestion": "be_1r", "veto_macro": true}'),
  ('00000000-0000-4000-8000-0000000006b4', 'c17-prueba-e1-ndx-1d', 'E1', 'ndx', '1d', 'prueba', 'be_1r', repeat('c', 64), '00000000-0000-4000-8000-0000000006a1', '{}');

-- C19 (a) · nunca observación y motivo obligatorio: con la combinación ya decidible, nada se escribe
set local role service_role;
select throws_ok($$select public.decidir_combinacion('E1', 'spx', '1d', 'observación', 'x')$$, '22023', null, 'C19 · decision observación falla con 22023');
select throws_ok($$select public.decidir_combinacion('E1', 'spx', '1d', 'activa', '')$$, '22023', null, 'C19 · motivo vacío falla con 22023');
select throws_ok($$select public.decidir_combinacion('E1', 'spx', '1d', 'activa', null)$$, '22023', null, 'C19 · motivo nulo falla con 22023');
reset role;
select is((select count(*)::int from public.combinaciones), 0, 'C19 · los rechazos no dejan filas en combinaciones');
select is((select count(*)::int from public.combinaciones_historial), 0, 'C19 · los rechazos no dejan filas en el historial');

set local role authenticated;
select throws_ok(
  $$insert into public.combinaciones (estrategia_id, activo_id, timeframe, decision, motivo, decidido_por)
    values ('E1', 'spx', '1d', 'activa', 'x', 'y')$$,
  '42501', null, 'C19 · authenticated no inserta directo en combinaciones'
);
reset role;

set local role service_role;
select lives_ok($$select public.decidir_combinacion('E1', 'spx', '1d', 'activa', 'motivo de prueba')$$, 'C17 · el service role decide E1 spx 1d');
reset role;

select is((select count(*)::int from public.combinaciones), 1, 'C17 · una fila en combinaciones');
select ok(
  (select decision = 'activa' and motivo = 'motivo de prueba' and params_hash = repeat('c', 64)
          and variante_gestion = 'be_1r' and veto_macro = true
          and decidido_por = 'criterios pre-registrados' and decidido_en is not null
     from public.combinaciones where estrategia_id = 'E1' and activo_id = 'spx' and timeframe = '1d'),
  'C17 · decision, motivo, params_hash, variante_gestion, veto_macro, decidido_por y decidido_en'
);
select is(
  (select params from public.combinaciones where estrategia_id = 'E1' and activo_id = 'spx' and timeframe = '1d'),
  (select params_base from public.estrategias where id = 'E1'),
  'C17 · params = estrategias.params_base de E1'
);
select is(
  (select array(select unnest(backtests_ids) order by 1) from public.combinaciones where estrategia_id = 'E1' and activo_id = 'spx'),
  array['00000000-0000-4000-8000-0000000006b1', '00000000-0000-4000-8000-0000000006b2', '00000000-0000-4000-8000-0000000006b3']::uuid[],
  'C17 · backtests_ids con los 3 id de spx-1d del pre-registro vigente (sin ndx ni el anterior)'
);
select ok(
  (select count(*) = 1 and bool_and(h.decision = 'activa' and h.motivo = 'motivo de prueba' and h.params_hash = repeat('c', 64)
          and h.variante_gestion = 'be_1r' and h.veto_macro = true and h.decidido_por = 'criterios pre-registrados'
          and h.combinacion_id = c.id)
     from public.combinaciones_historial h join public.combinaciones c on c.id = h.combinacion_id),
  'C17 · el historial tiene 1 fila con esos mismos valores'
);

-- C18 · decidir otra vez actualiza y deja historial
set local role service_role;
select lives_ok($$select public.decidir_combinacion('E1', 'spx', '1d', 'descartada', 'otro motivo')$$, 'C18 · decidir otra vez no falla');
reset role;
select is(
  (select count(*)::int from public.combinaciones where estrategia_id = 'E1' and activo_id = 'spx' and timeframe = '1d'),
  1, 'C18 · sigue una sola fila para la combinación'
);
select ok(
  (select decision = 'descartada' and motivo = 'otro motivo' from public.combinaciones where estrategia_id = 'E1' and activo_id = 'spx'),
  'C18 · la fila quedó descartada con el motivo nuevo'
);
select is(
  -- en una sola transacción now() no cambia: el orden de inserción lo da ctid (tabla nueva, sin borrados)
  (select array_agg(decision order by ctid) from public.combinaciones_historial),
  array['activa', 'descartada'],
  'C18 · el historial tiene 2 filas: activa y luego descartada'
);

select * from finish();
rollback;
