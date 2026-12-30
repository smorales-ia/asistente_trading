-- pgTAP · 0022_radar_parametros (RF-36 · C1 a C9 · Spec §6.3 `parametros` · §6.4 · §1.5 regla 9). Corre con
-- `pnpm supabase test db` contra la base local (migraciones + semilla), dentro de una transacción que se deshace al
-- final. Datos inventados, insertados como postgres; correos @ejemplo.invalid. Cada criterio parte con `parametros`
-- vacía salvo lo que nombra su «Dado». INICIO_MES = primer instante del mes calendario en curso en hora de Chile
-- (America/Santiago): desde 0028_radar_parametros_mes_chile la RPC cuenta el mes así (Spec §4.6 RF-36 P1).
begin;
select plan(34);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000002201', 'dueno-parametros@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000002202', 'lector-parametros@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000002203', 'sin-fila-parametros@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000002201', 'dueno-parametros@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-000000002202', 'lector-parametros@ejemplo.invalid', 'lector');

create function pg_temp.inicio_mes() returns timestamptz language sql stable as $$
  select date_trunc('month', now() at time zone 'America/Santiago') at time zone 'America/Santiago'
$$;

-- Sesión del dueño (el rol se pone y se saca en cada criterio).
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002201';

-- ─────────────────────────────── C1 · RPC security definer, permisos y columna emergencia ───────────────────────────────
select has_function('public', 'nueva_version_parametros', array['jsonb', 'text', 'boolean'],
                    'C1 · RPC security definer, permisos y columna emergencia · existe nueva_version_parametros(jsonb, text, boolean)');
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.nueva_version_parametros(jsonb,text,boolean)'::regprocedure),
  'C1 · RPC security definer, permisos y columna emergencia · security definer con search_path vacío'
);
select ok(has_function_privilege('authenticated', 'public.nueva_version_parametros(jsonb,text,boolean)', 'execute'),
          'C1 · RPC security definer, permisos y columna emergencia · authenticated la ejecuta');
select ok(not has_function_privilege('anon', 'public.nueva_version_parametros(jsonb,text,boolean)', 'execute'),
          'C1 · RPC security definer, permisos y columna emergencia · anon no la ejecuta');
select col_type_is('public', 'parametros', 'emergencia', 'boolean',
                   'C1 · RPC security definer, permisos y columna emergencia · parametros.emergencia es boolean');
select col_not_null('public', 'parametros', 'emergencia',
                    'C1 · RPC security definer, permisos y columna emergencia · parametros.emergencia es not null');
select col_default_is('public', 'parametros', 'emergencia', 'false',
                      'C1 · RPC security definer, permisos y columna emergencia · parametros.emergencia por defecto false');

-- ─────────────────────────────── C2 · a lo sumo una versión vigente ───────────────────────────────
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por) values ('{"a": 1}', 'Versión de prueba', true, 'pgtap');
select throws_ok($$insert into public.parametros (contenido, motivo, vigente, creado_por) values ('{"a": 2}', 'Otra vigente', true, 'pgtap')$$,
                 '23505', null, 'C2 · a lo sumo una versión vigente · una segunda fila vigente falla con 23505');
select is((select count(*)::int from public.parametros), 1, 'C2 · a lo sumo una versión vigente · la tabla sigue con 1 fila');
select lives_ok($$insert into public.parametros (contenido, motivo, vigente, creado_por) values ('{"a": 3}', 'No vigente', false, 'pgtap')$$,
                'C2 · a lo sumo una versión vigente · una fila no vigente sí entra');

-- ─────────────────────────────── C3 · primera versión ───────────────────────────────
delete from public.parametros;
set local role authenticated;
select ok(
  (select r.vigente and r.motivo = 'Primera versión' and r.version is not null
     from public.nueva_version_parametros('{"riesgo": {"base_pct": 1}}', 'Primera versión', false) r),
  'C3 · primera versión · el dueño publica y recibe la fila vigente'
);
reset role;
select is((select count(*)::int from public.parametros), 1, 'C3 · primera versión · parametros tiene exactamente 1 fila');
select ok(
  (select p.vigente and p.contenido = '{"riesgo": {"base_pct": 1}}'::jsonb and p.motivo = 'Primera versión'
          and not p.emergencia and p.creado_por = '00000000-0000-4000-8000-000000002201' and p.creado_en is not null
     from public.parametros p),
  'C3 · primera versión · vigente, contenido, motivo, sin emergencia, creado_por = el dueño y creado_en'
);

-- ─────────────────────────────── C4 · nuevo mes de Chile: versión nueva y la anterior deja de ser vigente ───────────────────────────────
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por, creado_en)
  values ('{"riesgo": {"base_pct": 1}}', 'Versión de prueba', true, 'pgtap-a', pg_temp.inicio_mes() - interval '1 second');
create temporary table a_c4 on commit drop as
  select p.version, p.contenido, p.motivo, p.creado_en, p.creado_por from public.parametros p;
set local role authenticated;
select lives_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 0.75}}', 'Ajuste del informe mensual', false)$$,
                'C4 · nuevo mes de Chile: versión nueva y la anterior deja de ser vigente · el dueño publica');
reset role;
select ok(
  (select count(*) = 1 and bool_and(p.vigente and p.contenido = '{"riesgo": {"base_pct": 0.75}}'::jsonb
                                      and p.motivo = 'Ajuste del informe mensual')
     from public.parametros p where p.version > (select version from a_c4)),
  'C4 · nuevo mes de Chile: versión nueva y la anterior deja de ser vigente · B con version mayor, vigente y ese contenido y motivo'
);
select ok(
  (select not p.vigente and p.contenido = a.contenido and p.motivo = a.motivo and p.creado_en = a.creado_en
          and p.creado_por = a.creado_por
     from public.parametros p join a_c4 a on a.version = p.version),
  'C4 · nuevo mes de Chile: versión nueva y la anterior deja de ser vigente · A deja de ser vigente y lo demás queda igual'
);
select is((select count(*)::int from public.parametros where vigente), 1,
          'C4 · nuevo mes de Chile: versión nueva y la anterior deja de ser vigente · exactamente 1 fila vigente');

-- ─────────────────────────────── C5 · dos cambios en el mismo mes → una_vez_al_mes ───────────────────────────────
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por, creado_en)
  values ('{"riesgo": {"base_pct": 1}}', 'Versión de prueba', true, 'pgtap-a', pg_temp.inicio_mes());
set local role authenticated;
select throws_like($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 0.75}}', 'Segundo cambio', false)$$,
                   '%una_vez_al_mes%', 'C5 · dos cambios en el mismo mes → una_vez_al_mes · el segundo cambio del mes se rechaza');
reset role;
select is((select count(*)::int from public.parametros), 1, 'C5 · dos cambios en el mismo mes → una_vez_al_mes · sigue 1 fila');
select ok((select bool_and(vigente) from public.parametros), 'C5 · dos cambios en el mismo mes → una_vez_al_mes · A sigue vigente');

-- ─────────────────────────────── C6 · emergencia con motivo permite el segundo cambio ───────────────────────────────
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por, creado_en)
  values ('{"riesgo": {"base_pct": 1}}', 'Versión de prueba', true, 'pgtap-a', pg_temp.inicio_mes());
set local role authenticated;
select lives_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 0.5}}', 'Cambio de horario del broker', true)$$,
                'C6 · emergencia con motivo permite el segundo cambio · el dueño publica con emergencia');
reset role;
select ok(
  (select count(*) = 1 and bool_and(p.vigente and p.emergencia and p.motivo = 'Cambio de horario del broker')
     from public.parametros p where p.creado_por <> 'pgtap-a'),
  'C6 · emergencia con motivo permite el segundo cambio · B con emergencia, motivo y vigente'
);
select ok((select not p.vigente from public.parametros p where p.creado_por = 'pgtap-a'),
          'C6 · emergencia con motivo permite el segundo cambio · A deja de ser vigente');

-- ─────────────────────────────── C7 · emergencia sin motivo se rechaza ───────────────────────────────
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por, creado_en)
  values ('{"riesgo": {"base_pct": 1}}', 'Versión de prueba', true, 'pgtap-a', pg_temp.inicio_mes());
set local role authenticated;
select throws_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 0.5}}', null, true)$$, '22023', null,
                 'C7 · emergencia sin motivo se rechaza · motivo null');
select throws_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 0.5}}', '   ', true)$$, '22023', null,
                 'C7 · emergencia sin motivo se rechaza · motivo de solo espacios');
reset role;
select ok((select count(*) = 1 and bool_and(vigente) from public.parametros),
          'C7 · emergencia sin motivo se rechaza · sigue 1 fila y A sigue vigente');

-- ─────────────────────────────── C8 · solo el dueño publica ───────────────────────────────
delete from public.parametros;
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002202","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002202';
select throws_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 1}}', 'Prueba', false)$$, '42501', null,
                 'C8 · solo el dueño publica · el lector no publica');
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002203","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002203';
select throws_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 1}}', 'Prueba', false)$$, '42501', null,
                 'C8 · solo el dueño publica · un usuario sin fila no publica');
reset role;
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select throws_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 1}}', 'Prueba', false)$$, '42501', null,
                 'C8 · solo el dueño publica · anon no tiene permiso');
reset role;
select is((select count(*)::int from public.parametros), 0, 'C8 · solo el dueño publica · parametros sigue vacía');
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002201';

-- ─────────────────────────────── C9 · contenido que no es objeto se rechaza ───────────────────────────────
delete from public.parametros;
set local role authenticated;
select throws_ok($$select public.nueva_version_parametros(null, 'Prueba', false)$$, '22023', null,
                 'C9 · contenido que no es objeto se rechaza · contenido null');
select throws_ok($$select public.nueva_version_parametros('[]'::jsonb, 'Prueba', false)$$, '22023', null,
                 'C9 · contenido que no es objeto se rechaza · un arreglo');
select throws_ok($$select public.nueva_version_parametros('"texto"'::jsonb, 'Prueba', false)$$, '22023', null,
                 'C9 · contenido que no es objeto se rechaza · un texto');
reset role;
select is((select count(*)::int from public.parametros), 0, 'C9 · contenido que no es objeto se rechaza · parametros sigue vacía');

select * from finish();
rollback;
