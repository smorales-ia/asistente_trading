-- 0006_combinaciones · decisión por combinación y su historial (RF-16 · RN-28 a RN-30 · Spec §6.2 · §6.4)
-- `combinaciones`: una fila por estrategia + activo + timeframe con la decisión `activa` o `descartada` (nunca
-- «observación», RN-30). Es la única tabla que el radar consulta (Spec §6.2). Se escribe solo con la RPC
-- `decidir_combinacion()`, que llama `pnpm backtest decidir` con el service role desde la corrida de RF-18, y que exige
-- una corrida `prueba` del pre-registro vigente. `combinaciones_historial`: una fila por cada insert o update (trigger),
-- así decidir otra vez deja la decisión anterior (RNF-03). Lectura bajo RLS para dueno y lector; nadie escribe por
-- política. Convenciones (Spec §6): español, snake_case, UTC.

create table public.combinaciones (
  id uuid primary key default gen_random_uuid(),
  estrategia_id text not null references public.estrategias (id),
  activo_id text not null references public.activos (id),
  timeframe text not null check (timeframe in ('1d', '4h')),
  decision text not null check (decision in ('activa', 'descartada')),
  motivo text not null,
  params_hash text,
  params jsonb,
  variante_gestion text,
  veto_macro boolean,
  backtests_ids uuid[],
  decidido_en timestamptz not null default now(),
  decidido_por text not null,
  -- Una sola fila por combinación (RNF-03): decidir otra vez actualiza esta fila.
  constraint combinaciones_combinacion_unica unique (estrategia_id, activo_id, timeframe)
);

comment on table public.combinaciones is 'Decisión final por estrategia + activo + timeframe (RN-30 · Spec §6.2). Solo por decidir_combinacion(). La única tabla que el radar consulta.';
comment on column public.combinaciones.decision is 'activa o descartada; no existe observación (RN-30).';
comment on column public.combinaciones.backtests_ids is 'Las corridas de la combinación en el pre-registro vigente al decidir.';
comment on column public.combinaciones.decidido_por is 'Siempre «criterios pre-registrados» (RF-16).';

create table public.combinaciones_historial (
  historial_id uuid primary key default gen_random_uuid(),
  registrado_en timestamptz not null default now(),
  combinacion_id uuid not null references public.combinaciones (id),
  estrategia_id text not null,
  activo_id text not null,
  timeframe text not null,
  decision text not null,
  motivo text not null,
  params_hash text,
  params jsonb,
  variante_gestion text,
  veto_macro boolean,
  backtests_ids uuid[],
  decidido_en timestamptz not null,
  decidido_por text not null
);

comment on table public.combinaciones_historial is 'Una fila por cada insert o update de combinaciones (trigger · Spec §6.2).';

alter table public.combinaciones enable row level security;
alter table public.combinaciones_historial enable row level security;

create policy combinaciones_leer on public.combinaciones
  for select to authenticated
  using (public.es_lector());

create policy combinaciones_historial_leer on public.combinaciones_historial
  for select to authenticated
  using (public.es_lector());

-- Sin escritura directa para nadie: authenticated lee bajo RLS; service_role solo lee (RF-14 y RF-18 por REST) y
-- escribe únicamente a través de la RPC.
revoke all on table public.combinaciones, public.combinaciones_historial from anon, authenticated, service_role;
grant select on table public.combinaciones, public.combinaciones_historial to authenticated, service_role;

-- Historial por trigger: copia la fila tal como quedó.
create or replace function public.combinaciones_registrar_historial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.combinaciones_historial (
    combinacion_id, estrategia_id, activo_id, timeframe, decision, motivo, params_hash, params,
    variante_gestion, veto_macro, backtests_ids, decidido_en, decidido_por
  ) values (
    new.id, new.estrategia_id, new.activo_id, new.timeframe, new.decision, new.motivo, new.params_hash, new.params,
    new.variante_gestion, new.veto_macro, new.backtests_ids, new.decidido_en, new.decidido_por
  );
  return new;
end;
$$;

comment on function public.combinaciones_registrar_historial() is 'Deja en combinaciones_historial cada insert o update de combinaciones (RF-16).';

revoke all on function public.combinaciones_registrar_historial() from public, anon, authenticated;

create trigger combinaciones_historial
  after insert or update on public.combinaciones
  for each row execute function public.combinaciones_registrar_historial();

-- Decisión por combinación (Spec §6.4 · RF-16). Los parámetros llevan los nombres de §6.4, que es como los llama
-- PostgREST; dentro se califican con el nombre de la función para no chocar con las columnas. Exige una corrida
-- `prueba` de la combinación en el pre-registro vigente (P0001 con el mensaje de la Spec); `decision` solo `activa` o
-- `descartada` y `motivo` obligatorio (22023). Copia `params_hash`, `variante_gestion` y `veto_macro` de la corrida
-- `prueba` más reciente, `params` de `estrategias.params_base` y en `backtests_ids` todas las corridas de la
-- combinación en ese pre-registro. Solo service_role.
create or replace function public.decidir_combinacion(estrategia text, activo text, timeframe text, decision text, motivo text)
returns public.combinaciones
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_prereg uuid;
  v_prueba public.backtests;
  v_ids uuid[];
  v_params jsonb;
  v_veto boolean;
  v_fila public.combinaciones;
begin
  if decidir_combinacion.decision is null or decidir_combinacion.decision not in ('activa', 'descartada') then
    raise exception 'decidir_combinacion: la decisión solo puede ser activa o descartada' using errcode = '22023';
  end if;
  if decidir_combinacion.motivo is null or btrim(decidir_combinacion.motivo) = '' then
    raise exception 'decidir_combinacion: falta el motivo' using errcode = '22023';
  end if;

  select p.id into v_prereg from public.preregistros p where p.vigente;

  select b.* into v_prueba
    from public.backtests b
   where v_prereg is not null
     and b.preregistro_id = v_prereg
     and b.periodo = 'prueba'
     and b.estrategia_id = decidir_combinacion.estrategia
     and b.activo_id = decidir_combinacion.activo
     and b.timeframe = decidir_combinacion.timeframe
   order by b.creado_en desc, b.id
   limit 1;
  if not found then
    raise exception 'La combinación no tiene fuera de muestra registrado' using errcode = 'P0001';
  end if;

  select array_agg(b.id order by b.codigo) into v_ids
    from public.backtests b
   where b.preregistro_id = v_prereg
     and b.estrategia_id = decidir_combinacion.estrategia
     and b.activo_id = decidir_combinacion.activo
     and b.timeframe = decidir_combinacion.timeframe;

  select e.params_base into v_params from public.estrategias e where e.id = decidir_combinacion.estrategia;

  if jsonb_typeof(v_prueba.metrics -> 'veto_macro') = 'boolean' then
    v_veto := (v_prueba.metrics -> 'veto_macro')::boolean;
  end if;

  insert into public.combinaciones as c (
    estrategia_id, activo_id, timeframe, decision, motivo, params_hash, params, variante_gestion, veto_macro,
    backtests_ids, decidido_en, decidido_por
  ) values (
    decidir_combinacion.estrategia, decidir_combinacion.activo, decidir_combinacion.timeframe,
    decidir_combinacion.decision, decidir_combinacion.motivo, v_prueba.params_hash, v_params,
    v_prueba.metrics ->> 'variante_gestion', v_veto, v_ids, now(), 'criterios pre-registrados'
  )
  on conflict on constraint combinaciones_combinacion_unica do update
     set decision = excluded.decision,
         motivo = excluded.motivo,
         params_hash = excluded.params_hash,
         params = excluded.params,
         variante_gestion = excluded.variante_gestion,
         veto_macro = excluded.veto_macro,
         backtests_ids = excluded.backtests_ids,
         decidido_en = excluded.decidido_en,
         decidido_por = excluded.decidido_por
  returning c.* into v_fila;
  return v_fila;
end;
$$;

comment on function public.decidir_combinacion(text, text, text, text, text) is 'Registra la decisión de una combinación con fuera de muestra (Spec §6.4 · RF-16). Solo service_role.';

revoke all on function public.decidir_combinacion(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.decidir_combinacion(text, text, text, text, text) to service_role;
