-- 0009_estrategia_e5 · la quinta estrategia en el catálogo (RN-43 · Spec §5.2 · ADR-012)
-- E5 entra al código y a `ESTRATEGIAS` del plan en el mismo PR que esta migración, para no repetir lo de E4: la
-- corrida 51337127520 (23-dic-2026) simuló el bloque base completo y se detuvo al subir porque la fila no existía
-- («no existe la fila E4 en la base»). `subir` valida el catálogo contra `params.yaml` (§6.2).
-- `activa` queda en false como las otras cuatro: ninguna está aprobada (Puerta 1, RN-25).
-- `params_base` queda '{}' y lo llena `pnpm backtest subir` desde `params.yaml`, igual que las demás (0005, 0008).

insert into public.estrategias (id, nombre, descripcion, params_base, activa) values
  ('E5', 'Nuevo máximo o mínimo de 52 semanas', 'RN-43 · Spec §5.2. Agregada el 24-dic-2026 tras el descarte de las cuatro primeras en el diseño; hipótesis de anclaje al máximo anual (ADR-012).', '{}'::jsonb, false)
on conflict (id) do nothing;
