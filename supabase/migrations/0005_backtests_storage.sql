-- 0005_backtests_storage · registro de corridas en Supabase (RF-12 · Spec §6.2 · §3.3 · RNF-03 · RNF-04)
-- (a) `backtests.timeframe` admite null: la corrida agrupada (gestion, veto, portafolio) no es de un timeframe
--     (RF-10 S3); el check `1d`/`4h` sigue igual. La unicidad de 0004 ya trata null como igual (nulls not distinct),
--     así que re-subir una corrida agrupada no la duplica.
-- (b) Bucket privado `backtests` de Storage para el CSV de operaciones, la curva (lo sube `pnpm backtest subir`) y los
--     informes (RF-13). Privado aunque ya existiera público. Lectura solo para authenticated con es_lector(); sin
--     políticas de escritura: escribe solo el service role (la CLI desde Actions, RF-18).
-- (c) Filas de catálogo que piden las claves foráneas de `backtests`: la semilla no se aplica en iapro-dev ni en
--     iapro-qa (supabase-deploy.yml no usa --include-seed). Los mismos id, nombre, permite_corto y no_visto de
--     supabase/seed.sql; `do nothing` para no pisar lo que ya exista (el resto de columnas lo sincroniza `subir`).

-- (a)
alter table public.backtests alter column timeframe drop not null;

-- (b)
insert into storage.buckets (id, name, public)
values ('backtests', 'backtests', false)
on conflict (id) do update set public = false;

drop policy if exists backtests_objetos_leer on storage.objects;

create policy backtests_objetos_leer on storage.objects
  for select to authenticated
  using (bucket_id = 'backtests' and public.es_lector());

-- (c)
insert into public.estrategias (id, nombre, descripcion, params_base, activa) values
  ('E1', 'Pullback en tendencia', 'RN-20 · Spec §5.2. Candidata principal.', '{}'::jsonb, false),
  ('E2', 'Ruptura con expansión de rango', 'RN-21 · Spec §5.2.', '{}'::jsonb, false),
  ('E3', 'Reversión en rango', 'RN-22 · Spec §5.2.', '{}'::jsonb, false)
on conflict (id) do nothing;

insert into public.activos (id, nombre, permite_corto, no_visto) values
  ('spx',     'S&P 500',     true,  false),
  ('ndx',     'Nasdaq 100',  true,  false),
  ('xauusd',  'Oro (XAU/USD)', true, false),
  ('eurusd',  'EUR/USD',     true,  false),
  ('btcusdt', 'Bitcoin (spot, solo largos)', false, false),
  ('dax',     'DAX',         true,  true),
  ('usdjpy',  'USD/JPY',     true,  true),
  ('ethusdt', 'Ether (spot, solo largos)', false, true),
  ('xagusd',  'Plata (XAG/USD)', true, true)
on conflict (id) do nothing;
