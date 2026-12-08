-- pgTAP · 0005_backtests_storage (RF-12 · C16 y C17 · Spec §6.2 · RNF-03 · RNF-04). Corre con `pnpm supabase test db`
-- contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al final.
begin;
select plan(13);

-- C16 · corrida agrupada con timeframe nulo y unicidad
select ok(
  not (select a.attnotnull from pg_attribute a
        where a.attrelid = 'public.backtests'::regclass and a.attname = 'timeframe'),
  'C16 · backtests.timeframe admite null (attnotnull = false)'
);
select ok(
  exists (
    select 1
      from pg_index i
     where i.indrelid = 'public.backtests'::regclass
       and i.indisunique
       and i.indnullsnotdistinct
       and (select array_agg(a.attname::text order by k.ord)
              from unnest(i.indkey::int2[]) with ordinality as k (attnum, ord)
              join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum)
           = array['estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante', 'params_hash']
  ),
  'C16 · índice único (estrategia_id, activo_id, timeframe, periodo, variante, params_hash) con indnullsnotdistinct'
);

insert into public.criterios (version, contenido, vigente) values (1, '{}'::jsonb, true);
insert into public.preregistros (id, canonical_hash, contenido_md)
values ('00000000-0000-4000-8000-0000000000c1', repeat('a', 64), 'prueba');
alter table public.backtests disable trigger user;

select lives_ok(
  $$insert into public.backtests (codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash,
      preregistro_id, clasificacion, motivo, criterios_version)
    values ('gestion-e1-agrupado-agrupado-be_1r', 'E1', null, null, 'gestion', 'be_1r', repeat('b', 64),
      '00000000-0000-4000-8000-0000000000c1', 'descartada', '{}', 1)$$,
  'C16 (a) · entra una corrida agrupada con activo_id y timeframe null'
);
select throws_ok(
  $$insert into public.backtests (codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash,
      preregistro_id, clasificacion, motivo, criterios_version)
    values ('gestion-e1-agrupado-agrupado-be_1r-otra', 'E1', null, null, 'gestion', 'be_1r', repeat('b', 64),
      '00000000-0000-4000-8000-0000000000c1', 'descartada', '{}', 1)$$,
  '23505', null,
  'C16 (b) · la misma corrida agrupada con otro codigo no se duplica'
);
select throws_ok(
  $$insert into public.backtests (codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash,
      preregistro_id, clasificacion, motivo, criterios_version)
    values ('diseno-e1-spx-1h-base', 'E1', 'spx', '1h', 'diseno', 'base', repeat('b', 64),
      '00000000-0000-4000-8000-0000000000c1', 'descartada', '{}', 1)$$,
  '23514', null,
  'C16 (c) · timeframe 1h no entra (check 1d/4h)'
);

alter table public.backtests enable trigger user;

-- C17 · bucket privado y lectura solo con sesión de lector
select ok(
  (select b.public = false from storage.buckets b where b.id = 'backtests'),
  'C17 · storage.buckets tiene backtests con public = false'
);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000d1', 'dueno-de-prueba@ejemplo.invalid'),
  ('00000000-0000-4000-8000-0000000000d2', 'sin-fila@ejemplo.invalid');
insert into public.usuarios (id, email, rol)
values ('00000000-0000-4000-8000-0000000000d1', 'dueno-de-prueba@ejemplo.invalid', 'dueno');
insert into storage.objects (bucket_id, name) values ('backtests', 'run-prueba-001/trades.csv');

set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-0000000000d1","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-0000000000d1';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'backtests'),
  1,
  'C17 · authenticated con fila en usuarios (dueno) ve el objeto'
);
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-0000000000d2","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-0000000000d2';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'backtests'),
  0,
  'C17 · authenticated sin fila en usuarios no ve nada'
);
reset role;

set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'backtests'),
  0,
  'C17 · anon no ve nada'
);
reset role;

select ok(
  exists (select 1 from pg_policies
           where schemaname = 'storage' and tablename = 'objects' and policyname = 'backtests_objetos_leer'
             and cmd = 'SELECT' and roles = array['authenticated']::name[] and qual like '%es_lector()%'),
  'C17 · backtests_objetos_leer: select para authenticated con es_lector()'
);
select is(
  (select count(*)::int from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
      and (coalesce(qual, '') like '%''backtests''%' or coalesce(with_check, '') like '%''backtests''%')),
  0,
  'C17 · ninguna política de escritura en storage.objects nombra el bucket backtests'
);

-- C18 · catálogo (los ids de la semilla están: la migración los deja aunque la semilla no corra)
select is(
  (select count(*)::int from public.estrategias where id in ('E1', 'E2', 'E3')),
  3,
  'C18 · las 3 estrategias existen'
);
select is(
  (select count(*)::int from public.activos
    where id in ('spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt', 'dax', 'usdjpy', 'ethusdt', 'xagusd')),
  9,
  'C18 · los 9 activos existen'
);

select * from finish();
rollback;
