-- pgTAP · 0007_datos_mercado (RF-18 · C27 · Spec §6.1 · §8.2 · RF-17 C10). Corre con `pnpm supabase test db` contra la
-- base local (migraciones + semilla). Todo dentro de una transacción que se deshace al final.
begin;
select plan(9);

-- C27 · bucket privado
select ok(
  (select b.public = false from storage.buckets b where b.id = 'datos-mercado'),
  'C27 · storage.buckets tiene datos-mercado con public = false'
);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'dueno-de-prueba@ejemplo.invalid'),
  ('00000000-0000-4000-8000-0000000000e2', 'sin-fila@ejemplo.invalid');
insert into public.usuarios (id, email, rol)
values ('00000000-0000-4000-8000-0000000000e1', 'dueno-de-prueba@ejemplo.invalid', 'dueno');
insert into storage.objects (bucket_id, name) values
  ('datos-mercado', 'data/manifest.json'),
  ('datos-mercado', 'data/raw/x.csv');

-- C27 · con sesión de lector (dueno) se lee el manifiesto y nunca los datos crudos
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-0000000000e1';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/manifest.json'),
  1,
  'C27 · authenticated con fila en usuarios (dueno) ve data/manifest.json'
);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/raw/x.csv'),
  0,
  'C27 · authenticated con fila en usuarios (dueno) no ve data/raw/x.csv'
);

-- C27 · sin fila en usuarios no ve nada
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-0000000000e2","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-0000000000e2';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/manifest.json'),
  0,
  'C27 · authenticated sin fila en usuarios no ve el manifiesto'
);
reset role;

-- C27 · anon no ve nada
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'datos-mercado' and name = 'data/manifest.json'),
  0,
  'C27 · anon no ve el manifiesto'
);
reset role;

-- C27 · políticas: exactamente una que nombra el bucket, de lectura, para authenticated con es_lector()
select is(
  (select count(*)::int from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (coalesce(qual, '') like '%''datos-mercado''%' or coalesce(with_check, '') like '%''datos-mercado''%')),
  1,
  'C27 · una sola política de storage.objects nombra el bucket datos-mercado'
);
select ok(
  exists (select 1 from pg_policies
           where schemaname = 'storage' and tablename = 'objects' and policyname = 'datos_mercado_manifiesto_leer'
             and cmd = 'SELECT' and roles = array['authenticated']::name[]
             and qual like '%es_lector()%' and qual like '%data/manifest.json%'),
  'C27 · datos_mercado_manifiesto_leer: select para authenticated, acotada al manifiesto y a es_lector()'
);
select is(
  (select count(*)::int from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
      and (coalesce(qual, '') like '%''datos-mercado''%' or coalesce(with_check, '') like '%''datos-mercado''%')),
  0,
  'C27 · ninguna política de escritura en storage.objects nombra el bucket datos-mercado'
);
select is(
  (select count(*)::int from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and 'anon' = any(roles)
      and (coalesce(qual, '') like '%''datos-mercado''%' or coalesce(with_check, '') like '%''datos-mercado''%')),
  0,
  'C27 · ninguna política para anon nombra el bucket datos-mercado'
);

select * from finish();
rollback;
