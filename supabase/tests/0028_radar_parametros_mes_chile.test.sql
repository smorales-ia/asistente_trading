-- pgTAP · 0028_radar_parametros_mes_chile (tanda #152 · RF-36 · C1 a C5 · Spec §4.6 RF-36 P1, P2 y P6 · §6.3
-- `parametros` · §6.4). Corre con `pnpm supabase test db` contra la base local (migraciones + semilla), dentro de una
-- transacción que se deshace al final. Datos inventados, insertados como postgres; correos @ejemplo.invalid. Cada
-- criterio parte de `delete from public.parametros` (la 0023 deja una versión 1). INICIO_MES_CL = primer instante del
-- mes en curso en hora de Chile. La spec lo numeraba 0030 (su S1): el siguiente número libre al construir era 0028.
-- Lo escribe el constructor: el candado del probador no deja escribir `supabase/tests/*.test.sql`.
begin;
select plan(25);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000002801', 'dueno-mes-chile@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000002802', 'lector-mes-chile@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000002801', 'dueno-mes-chile@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-000000002802', 'lector-mes-chile@ejemplo.invalid', 'lector');

create function pg_temp.inicio_mes_cl() returns timestamptz language sql stable as $$
  select date_trunc('month', now() at time zone 'America/Santiago') at time zone 'America/Santiago'
$$;

-- Sesión del dueño (el rol se pone y se saca en cada criterio).
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002801","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002801';

-- ─────────────────────────────── C1 · RPC con mes de Chile, security definer y permisos ───────────────────────────────
select has_function('public', 'nueva_version_parametros', array['jsonb', 'text', 'boolean'],
                    'C1 · RPC con mes de Chile, security definer y permisos · existe nueva_version_parametros(jsonb, text, boolean)');
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.nueva_version_parametros(jsonb,text,boolean)'::regprocedure),
  'C1 · RPC con mes de Chile, security definer y permisos · security definer con search_path vacío'
);
select ok(has_function_privilege('authenticated', 'public.nueva_version_parametros(jsonb,text,boolean)', 'execute'),
          'C1 · RPC con mes de Chile, security definer y permisos · authenticated la ejecuta');
select ok(not has_function_privilege('anon', 'public.nueva_version_parametros(jsonb,text,boolean)', 'execute'),
          'C1 · RPC con mes de Chile, security definer y permisos · anon no la ejecuta');
select ok(not has_function_privilege('service_role', 'public.nueva_version_parametros(jsonb,text,boolean)', 'execute'),
          'C1 · RPC con mes de Chile, security definer y permisos · service_role no la ejecuta');
select ok(
  strpos(pg_get_functiondef('public.nueva_version_parametros(jsonb,text,boolean)'::regprocedure), 'America/Santiago') > 0,
  'C1 · RPC con mes de Chile, security definer y permisos · el cuerpo cuenta el mes en America/Santiago'
);
select ok(
  strpos(pg_get_functiondef('public.nueva_version_parametros(jsonb,text,boolean)'::regprocedure), '''UTC''') = 0,
  'C1 · RPC con mes de Chile, security definer y permisos · el cuerpo ya no nombra la zona UTC'
);

-- ─────────────────────────────── C2 · el mes anterior de Chile no cuenta ───────────────────────────────
-- A queda en el último segundo del mes anterior en hora de Chile, que en UTC ya es el mes en curso.
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por, creado_en)
  values ('{"riesgo": {"base_pct": 1}}', 'Versión de prueba', true, 'pgtap-a', pg_temp.inicio_mes_cl() - interval '1 second');
set local role authenticated;
select lives_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 0.75}}', 'Ajuste del informe mensual', false)$$,
                'C2 · el mes anterior de Chile no cuenta · el dueño publica');
reset role;
select is((select count(*)::int from public.parametros), 2, 'C2 · el mes anterior de Chile no cuenta · parametros tiene 2 filas');
select ok(
  (select count(*) = 1 and bool_and(p.vigente and not p.emergencia and p.motivo = 'Ajuste del informe mensual')
     from public.parametros p where p.creado_por <> 'pgtap-a'),
  'C2 · el mes anterior de Chile no cuenta · la nueva queda vigente y sin emergencia'
);
select ok((select not p.vigente from public.parametros p where p.creado_por = 'pgtap-a'),
          'C2 · el mes anterior de Chile no cuenta · A deja de ser vigente');

-- ─────────────────────────────── C3 · dos cambios en el mismo mes de Chile → una_vez_al_mes ───────────────────────────────
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por, creado_en)
  values ('{"riesgo": {"base_pct": 1}}', 'Versión de prueba', true, 'pgtap-a', pg_temp.inicio_mes_cl());
set local role authenticated;
select throws_like($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 0.75}}', 'Segundo cambio', false)$$,
                   'una_vez_al_mes%', 'C3 · dos cambios en el mismo mes de Chile → una_vez_al_mes · el segundo cambio se rechaza');
reset role;
select is((select count(*)::int from public.parametros), 1,
          'C3 · dos cambios en el mismo mes de Chile → una_vez_al_mes · sigue 1 fila');
select ok((select bool_and(vigente) from public.parametros),
          'C3 · dos cambios en el mismo mes de Chile → una_vez_al_mes · A sigue vigente');

-- ─────────────────────────────── C4 · la emergencia se guarda con su motivo ───────────────────────────────
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por, creado_en)
  values ('{"riesgo": {"base_pct": 1}}', 'Versión de prueba', true, 'pgtap-a', pg_temp.inicio_mes_cl());
set local role authenticated;
select lives_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 0.5}}', 'Cambio de horario del broker', true)$$,
                'C4 · la emergencia se guarda con su motivo · el dueño publica con emergencia');
reset role;
select ok(
  (select count(*) = 1 and bool_and(p.vigente and p.emergencia and p.motivo = 'Cambio de horario del broker')
     from public.parametros p where p.creado_por <> 'pgtap-a'),
  'C4 · la emergencia se guarda con su motivo · B con emergencia, motivo y vigente'
);
select ok((select not p.vigente from public.parametros p where p.creado_por = 'pgtap-a'),
          'C4 · la emergencia se guarda con su motivo · A deja de ser vigente');
set local role authenticated;
select throws_like($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 0.6}}', 'Tercer cambio', false)$$,
                   'una_vez_al_mes%', 'C4 · la emergencia se guarda con su motivo · un cambio normal después se rechaza');
reset role;
select is((select count(*)::int from public.parametros), 2, 'C4 · la emergencia se guarda con su motivo · quedan 2 filas');

-- ─────────────────────────────── C5 · el motivo es obligatorio siempre ───────────────────────────────
delete from public.parametros;
set local role authenticated;
select throws_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 1}}', null, false)$$, '22023', null,
                 'C5 · el motivo es obligatorio siempre · motivo null sin emergencia');
select throws_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 1}}', '', false)$$, '22023', null,
                 'C5 · el motivo es obligatorio siempre · motivo vacío sin emergencia');
select throws_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 1}}', '   ', false)$$, '22023', null,
                 'C5 · el motivo es obligatorio siempre · motivo de solo espacios sin emergencia');
select throws_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 1}}', null, true)$$, '22023', null,
                 'C5 · el motivo es obligatorio siempre · motivo null con emergencia');
reset role;
select is((select count(*)::int from public.parametros), 0, 'C5 · el motivo es obligatorio siempre · parametros sigue vacía');
set local role authenticated;
select lives_ok($$select public.nueva_version_parametros('{"riesgo": {"base_pct": 1}}', 'Primera versión', false)$$,
                'C5 · el motivo es obligatorio siempre · con motivo entra');
reset role;

select * from finish();
rollback;
