-- pgTAP · 0003_preregistros (RF-02 · C18 a C21 · Spec §6.2 · §6.4 · RNF-04). Corre con `pnpm supabase test db`
-- contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al final.
begin;
select plan(36);

-- C18 · tabla, RLS y permisos
select has_table('public', 'preregistros', 'C18 · existe la tabla preregistros');
select col_type_is('public', 'preregistros', 'id', 'uuid', 'C18 · id es uuid');
select col_type_is('public', 'preregistros', 'canonical_hash', 'text', 'C18 · canonical_hash es text');
select col_type_is('public', 'preregistros', 'tag_git', 'text', 'C18 · tag_git es text');
select col_type_is('public', 'preregistros', 'contenido_md', 'text', 'C18 · contenido_md es text');
select col_type_is('public', 'preregistros', 'firmado_en', 'timestamp with time zone', 'C18 · firmado_en es timestamptz');
select col_type_is('public', 'preregistros', 'firmado_por', 'text', 'C18 · firmado_por es text');
select col_type_is('public', 'preregistros', 'oos_corrido', 'boolean', 'C18 · oos_corrido es boolean');
select col_type_is('public', 'preregistros', 'vigente', 'boolean', 'C18 · vigente es boolean');
select col_type_is('public', 'preregistros', 'creado_en', 'timestamp with time zone', 'C18 · creado_en es timestamptz');
select col_not_null('public', 'preregistros', 'canonical_hash', 'C18 · canonical_hash no nulo');
select col_not_null('public', 'preregistros', 'contenido_md', 'C18 · contenido_md no nulo');
select col_default_is('public', 'preregistros', 'id', 'gen_random_uuid()', 'C18 · id aleatorio por defecto');
select col_default_is('public', 'preregistros', 'oos_corrido', 'false', 'C18 · oos_corrido false por defecto');
select col_default_is('public', 'preregistros', 'creado_en', 'now()', 'C18 · creado_en now() por defecto');
select throws_ok(
  $$insert into public.preregistros (canonical_hash, contenido_md) values ('NO-ES-UN-HASH', 'x')$$,
  '23514', null,
  'C18 · canonical_hash solo acepta 64 caracteres [0-9a-f]'
);
select ok((select relrowsecurity from pg_class where oid = 'public.preregistros'::regclass), 'C18 · RLS activa en preregistros');
select policies_are('public', 'preregistros', array['preregistros_leer'], 'C18 · preregistros: solo la política de lectura');
select policy_cmd_is('public', 'preregistros', 'preregistros_leer', 'select', 'C18 · preregistros_leer es select');
select policy_roles_are('public', 'preregistros', 'preregistros_leer', array['authenticated'], 'C18 · preregistros_leer es para authenticated');
select table_privs_are('public', 'preregistros', 'anon', array[]::text[], 'C18 · anon sin permisos en preregistros');
select table_privs_are('public', 'preregistros', 'authenticated', array['SELECT'], 'C18 · authenticated solo lee preregistros');

-- C19 · firma una vez
insert into public.preregistros (id, canonical_hash, contenido_md, vigente)
values ('00000000-0000-4000-8000-000000000001', repeat('a', 64), '# pre-registro de prueba', true);

set local role service_role;
select lives_ok(
  $$select public.firmar_preregistro('00000000-0000-4000-8000-000000000001', 'usuario-de-prueba', 'prereg-2026-11-27')$$,
  'C19 · el service role firma el pre-registro'
);
reset role;

select ok(
  (select firmado_en is not null from public.preregistros where id = '00000000-0000-4000-8000-000000000001'),
  'C19 · firmado_en quedó con valor'
);
select is(
  (select firmado_por from public.preregistros where id = '00000000-0000-4000-8000-000000000001'),
  'usuario-de-prueba',
  'C19 · firmado_por = usuario-de-prueba'
);
select is(
  (select tag_git from public.preregistros where id = '00000000-0000-4000-8000-000000000001'),
  'prereg-2026-11-27',
  'C19 · tag_git = prereg-2026-11-27'
);
select is_definer('public', 'firmar_preregistro', array['uuid', 'text', 'text'], 'C19 · firmar_preregistro es security definer');
select ok(
  (select 'search_path=""' = any (proconfig) from pg_proc where oid = 'public.firmar_preregistro(uuid, text, text)'::regprocedure),
  'C19 · firmar_preregistro con search_path vacío'
);

-- C20 · rechaza la segunda firma
create temp table firma_original on commit drop as
  select firmado_en, firmado_por from public.preregistros where id = '00000000-0000-4000-8000-000000000001';

set local role service_role;
select throws_ok(
  $$select public.firmar_preregistro('00000000-0000-4000-8000-000000000001', 'otro-usuario', 'prereg-2026-11-28')$$,
  'P0001', null,
  'C20 · una segunda firma falla'
);
select throws_ok(
  $$select public.firmar_preregistro('00000000-0000-4000-8000-0000000000ff', 'usuario-de-prueba', 'prereg-2026-11-27')$$,
  'P0001', null,
  'C20 · firmar una id que no existe falla'
);
reset role;

select is(
  (select firmado_por from public.preregistros where id = '00000000-0000-4000-8000-000000000001'),
  (select firmado_por from firma_original),
  'C20 · la fila firmada conserva firmado_por'
);
select is(
  (select firmado_en from public.preregistros where id = '00000000-0000-4000-8000-000000000001'),
  (select firmado_en from firma_original),
  'C20 · la fila firmada conserva firmado_en'
);

set local role authenticated;
select throws_ok(
  $$select public.firmar_preregistro('00000000-0000-4000-8000-000000000001', 'usuario-de-prueba', 'prereg-2026-11-27')$$,
  '42501', null,
  'C20 · authenticated no puede firmar'
);
reset role;
set local role anon;
select throws_ok(
  $$select public.firmar_preregistro('00000000-0000-4000-8000-000000000001', 'usuario-de-prueba', 'prereg-2026-11-27')$$,
  '42501', null,
  'C20 · anon no puede firmar'
);
reset role;

-- C21 · un solo vigente
select throws_ok(
  $$insert into public.preregistros (canonical_hash, contenido_md, vigente) values (repeat('b', 64), '# otro', true)$$,
  '23505', null,
  'C21 · una segunda fila vigente falla'
);
select is((select count(*)::int from public.preregistros where vigente), 1, 'C21 · sigue habiendo un solo vigente');

select * from finish();
rollback;
