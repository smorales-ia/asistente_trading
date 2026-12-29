-- pgTAP · 0008_estrategia_e4 (RN-42 · Spec §5.2 · ADR-010). Corre con `pnpm supabase test db` contra la base local
-- (migraciones + semilla). Todo dentro de una transacción que se deshace al final.
begin;
select plan(4);

-- La fila existe: sin ella `subir` rechaza toda corrida que incluya E4 (§6.2).
select ok(
  (select count(*) = 1 from public.estrategias e where e.id = 'E4'),
  'E4 está en el catálogo de estrategias'
);

-- No aprobada: ninguna de las cuatro lo está hasta la Puerta 1 (RN-25).
select ok(
  (select e.activa = false from public.estrategias e where e.id = 'E4'),
  'E4 queda inactiva, como las otras tres'
);

-- El catálogo tiene las cuatro que corre `ESTRATEGIAS` del plan.
select ok(
  (select count(*) = 4 from public.estrategias e where e.id in ('E1', 'E2', 'E3', 'E4')),
  'el catálogo trae E1, E2, E3 y E4'
);

-- `params_base` lo llena `pnpm backtest subir` desde params.yaml, no la migración.
select ok(
  (select e.params_base = '{}'::jsonb from public.estrategias e where e.id = 'E4'),
  'E4 nace con params_base vacío, que llena `subir`'
);

select * from finish();
rollback;
