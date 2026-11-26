-- 0002_backtest · catálogos del backtest (Spec §6.2): `estrategias` y `activos`
-- `estrategias`: E1/E2/E3 con sus parámetros base; `activos`: espejo de `instruments.yaml` del backtest (lo sincroniza
-- `pnpm backtest subir` en la Tanda 1). Lectura bajo RLS para dueno y lector; escritura solo por service role (la CLI
-- del backtest y, más adelante, una RPC). Las demás tablas de §6.2 (preregistros, criterios, backtests, combinaciones)
-- llegan con el bloque 6 de la Tanda 1 (RF-12), cada una en su migración.

create table public.estrategias (
  id text primary key check (id ~ '^E[0-9]+$'),
  nombre text not null,
  descripcion text,
  params_base jsonb not null default '{}'::jsonb,
  activa boolean not null default false,
  creado_en timestamptz not null default now()
);

comment on table public.estrategias is 'Las estrategias del backtest (Spec §5.2 · §6.2). Semilla desde params.yaml.';
comment on column public.estrategias.activa is 'true solo cuando la estrategia aprobó fuera de muestra (RN-30); en la Fase 0 todas en false.';

create table public.activos (
  id text primary key check (id ~ '^[a-z0-9]+$'),
  nombre text not null,
  instrumento_vivo text,
  broker text,
  fuente_datos text,
  paso numeric,
  valor_por_paso numeric,
  minimo_nocional numeric,
  margen_pct numeric check (margen_pct is null or (margen_pct >= 0 and margen_pct <= 100)),
  permite_corto boolean not null default true,
  cluster text,
  session_close_utc jsonb,
  horario_mercado jsonb,
  tasa_largo numeric,
  tasa_corto numeric,
  tasa_revisada_el date,
  tasa_fuente text,
  spread_costo numeric check (spread_costo is null or spread_costo >= 0),
  no_visto boolean not null default false,
  creado_en timestamptz not null default now()
);

comment on table public.activos is 'Los 9 activos del backtest (Spec §6.2): 5 vistos y 4 no vistos. Espejo de instruments.yaml; lo sincroniza pnpm backtest subir.';
comment on column public.activos.no_visto is 'true para los 4 activos reservados a la prueba de no vistos (RN-24): dax, usdjpy, ethusdt, xagusd.';
comment on column public.activos.tasa_revisada_el is 'Fecha de la última revisión de tasas (RN-17: el primer sábado de cada mes).';

alter table public.estrategias enable row level security;
alter table public.activos enable row level security;

create policy estrategias_leer on public.estrategias
  for select to authenticated
  using (public.es_lector());

create policy activos_leer on public.activos
  for select to authenticated
  using (public.es_lector());

revoke all on table public.estrategias from anon, authenticated;
revoke all on table public.activos from anon, authenticated;
grant select on table public.estrategias, public.activos to authenticated;
grant all on table public.estrategias, public.activos to service_role;
