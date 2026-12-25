-- pgTAP · 0002_backtest (Spec §6.2). Corre con `pnpm supabase test db` contra la base local (migraciones + semilla).
begin;
select plan(10);

select has_table('public', 'estrategias', 'existe la tabla estrategias');
select has_table('public', 'activos', 'existe la tabla activos');
select ok((select relrowsecurity from pg_class where oid = 'public.estrategias'::regclass), 'RLS activa en estrategias');
select ok((select relrowsecurity from pg_class where oid = 'public.activos'::regclass), 'RLS activa en activos');
select policies_are('public', 'estrategias', array['estrategias_leer'], 'estrategias: solo lectura por política');
select policies_are('public', 'activos', array['activos_leer'], 'activos: solo lectura por política');
-- Cinco desde la 0009 (E5, RN-43; cuatro desde la 0008, E4): la semilla trae una fila por cada estrategia de `ESTRATEGIAS` del plan.
select is((select count(*)::int from public.estrategias), 5, 'semilla: E1, E2, E3, E4 y E5');
select is((select count(*)::int from public.activos), 9, 'semilla: 9 activos');
select is((select count(*)::int from public.activos where no_visto), 4, 'semilla: 4 activos no vistos');
select is((select bool_and(not activa) from public.estrategias), true, 'ninguna estrategia activa antes de la Puerta 1 (RN-30)');

select * from finish();
rollback;
