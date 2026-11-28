-- 0007_datos_mercado · bucket privado de los datos descargados (RF-18 · Spec §7.1 · §6.1 · §8.2 · RNF-04)
-- Los datos que baja la corrida en Actions viven en `datos-mercado` con el mismo manifiesto (`data/manifest.json`); los
-- sube y los baja `pnpm backtest corrida` con el service role. La pantalla Datos de IF-01 (RF-17) lee solo el
-- manifiesto con la sesión de un lector: una sola política `select` para authenticated, acotada a ese objeto y a
-- es_lector(). Sin políticas de escritura ni para anon: escribe solo el service role.
-- `do nothing` porque el bucket pudo crearse desde el panel (docs/brain/supabase.md); igual queda privado.

insert into storage.buckets (id, name, public)
values ('datos-mercado', 'datos-mercado', false)
on conflict (id) do nothing;

update storage.buckets set public = false where id = 'datos-mercado' and public;

drop policy if exists datos_mercado_manifiesto_leer on storage.objects;

create policy datos_mercado_manifiesto_leer on storage.objects
  for select to authenticated
  using (bucket_id = 'datos-mercado' and name = 'data/manifest.json' and public.es_lector());
