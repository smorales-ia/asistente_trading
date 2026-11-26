-- Semilla (Spec §6.2 · §5.2 · §1.2): la corre `supabase db reset` en la base local y la misma CLI en dev y qa.
-- Solo lo que la Spec fija hoy: los ids y nombres. Pasos, tasas, márgenes, horarios y clústeres salen de
-- `instruments.yaml` y `params.yaml` del backtest (Tanda 1, RF-01/RF-02) y los sincroniza `pnpm backtest subir`:
-- inventarlos aquí sería decidir producto (Spec §16.6). Idempotente: se puede correr varias veces.

insert into public.estrategias (id, nombre, descripcion, params_base, activa) values
  ('E1', 'Pullback en tendencia', 'RN-20 · Spec §5.2. Candidata principal.', '{}'::jsonb, false),
  ('E2', 'Ruptura con expansión de rango', 'RN-21 · Spec §5.2.', '{}'::jsonb, false),
  ('E3', 'Reversión en rango', 'RN-22 · Spec §5.2.', '{}'::jsonb, false)
on conflict (id) do update set nombre = excluded.nombre, descripcion = excluded.descripcion;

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
on conflict (id) do update set nombre = excluded.nombre, permite_corto = excluded.permite_corto, no_visto = excluded.no_visto;
