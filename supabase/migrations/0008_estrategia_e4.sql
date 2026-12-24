-- 0008_estrategia_e4 · la cuarta estrategia en el catálogo (RN-42 · Spec §5.2 · ADR-010)
-- E4 entró al código en el PR 112 y `ESTRATEGIAS` del plan ya la corre, pero la fila no existía en la base: la
-- corrida 51337127520 (23-dic-2026) simuló el bloque base completo —9.668 señales de E4— y se detuvo al subir, con
-- «no existe la fila E4 en la base; no se subió la corrida». `subir` valida el catálogo contra `params.yaml` (§6.2),
-- así que sin esta fila ninguna corrida con E4 puede guardar sus resultados.
-- `activa` queda en false como las otras tres: ninguna está aprobada todavía (Puerta 1, RN-25).
-- `params_base` queda '{}' y lo llena `pnpm backtest subir` desde `params.yaml`, igual que E1, E2 y E3 (0005).

insert into public.estrategias (id, nombre, descripcion, params_base, activa) values
  ('E4', 'Continuación tras pausa de volatilidad', 'RN-42 · Spec §5.2. Agregada el 23-dic-2026 tras el descarte de E1 y la falta de muestra de E2 y E3.', '{}'::jsonb, false)
on conflict (id) do nothing;
