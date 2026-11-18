-- pgTAP · 0001_base (Spec §6.1 · RNF-04). Corre con `pnpm supabase test db` contra la base local.
begin;
select plan(9);

select has_table('public', 'usuarios', 'existe la tabla usuarios');
select has_column('public', 'usuarios', 'rol', 'usuarios tiene rol');
select col_has_check('public', 'usuarios', 'rol', 'rol tiene check (dueno | lector)');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.usuarios'::regclass),
  'RLS activa en usuarios'
);
select has_function('public', 'es_dueno', 'existe es_dueno()');
select has_function('public', 'es_lector', 'existe es_lector()');
select policies_are('public', 'usuarios', array['usuarios_leer'], 'usuarios tiene solo la política de lectura');
select is(
  (select count(*)::int from pg_policies where schemaname = 'public' and tablename = 'usuarios' and cmd <> 'SELECT'),
  0,
  'nadie escribe usuarios por política: solo el service role'
);
select has_index('public', 'usuarios', 'usuarios_un_solo_dueno', 'índice único: un solo dueno');

select * from finish();
rollback;
