-- pgTAP · 0009_estrategia_e5 (RN-43 · Spec §5.2 · ADR-012). Corre con `pnpm supabase test db` contra la base local
-- (migraciones + semilla). Todo dentro de una transacción que se deshace al final.
begin;
select plan(4);

-- La fila existe: sin ella `subir` rechaza toda corrida que incluya E5 (§6.2).
select ok(
  (select count(*) = 1 from public.estrategias e where e.id = 'E5'),
  'E5 está en el catálogo de estrategias'
);

-- No aprobada: ninguna de las cinco lo está hasta la Puerta 1 (RN-25).
select ok(
  (select e.activa = false from public.estrategias e where e.id = 'E5'),
  'E5 queda inactiva, como las otras cuatro'
);

-- El catálogo tiene las cinco que corre `ESTRATEGIAS` del plan.
select ok(
  (select count(*) = 5 from public.estrategias e where e.id in ('E1', 'E2', 'E3', 'E4', 'E5')),
  'el catálogo trae E1, E2, E3, E4 y E5'
);

-- `params_base` lo llena `pnpm backtest subir` desde params.yaml, no la migración.
select ok(
  (select e.params_base = '{}'::jsonb from public.estrategias e where e.id = 'E5'),
  'E5 nace con params_base vacío, que llena `subir`'
);

select * from finish();
rollback;
