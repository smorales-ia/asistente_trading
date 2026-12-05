-- 0004_backtests · criterios y corridas del backtest, clasificadas al insertar (RF-11 · RN-28 · RN-29 · Spec §6.2)
-- `criterios`: el contenido de criteria.yaml versionado, con un solo `vigente` (lo carga `pnpm backtest corrida firmar`
-- desde el workflow de la corrida, RF-18). `backtests`: una fila por corrida (la sube `pnpm backtest subir`, RF-12).
-- `clasificar_backtest()` (trigger `before insert`) fija `clasificacion`, `motivo` y `criterios_version` con la misma
-- regla que `clasificarBacktest()` de radar-core (RF-11), con el mismo texto de motivo: `<ruta>: valor <v>, umbral
-- <op> <u>`. Sin criterios vigentes el insert falla (P0001): nunca queda una corrida sin clasificar. No reclasifica al
-- actualizar (Spec §6.2: «al insertar»). Lectura bajo RLS para dueno y lector; escribe solo el service role.

create table public.criterios (
  version integer primary key,
  contenido jsonb not null,
  vigente boolean not null default false,
  creado_en timestamptz not null default now()
);

comment on table public.criterios is 'Criterios de aprobación pre-registrados (criteria.yaml · RN-25 · Spec §6.2), versionados.';
comment on column public.criterios.version is 'Sin valor por defecto: la versión la fija quien carga criteria.yaml (RF-18).';

-- Un solo criterio vigente: una segunda fila con vigente = true falla con 23505.
create unique index criterios_un_solo_vigente on public.criterios ((vigente)) where vigente;

create table public.backtests (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  estrategia_id text not null references public.estrategias (id),
  activo_id text references public.activos (id),
  timeframe text check (timeframe in ('1d', '4h')),
  periodo text not null check (periodo in ('diseno', 'gestion', 'veto', 'sesgo', 'robustez', 'no_visto', 'prueba', 'portafolio', 'guardian')),
  variante text,
  params_hash text not null check (params_hash ~ '^[0-9a-f]{64}$'),
  preregistro_id uuid references public.preregistros (id),
  fecha_inicio date,
  fecha_fin date,
  operaciones integer,
  saltadas_por_tamano integer,
  profit_factor numeric,
  retorno_neto_pct numeric,
  drawdown_max_pct numeric,
  acierto_pct numeric,
  ratio_promedio numeric,
  expectativa_r numeric,
  t_stat numeric,
  peor_anio_pct numeric,
  mayor_ganadora_pct numeric,
  racha_perdedora integer,
  costo_promedio_r numeric,
  dias_promedio numeric,
  mc_dd_p95 numeric,
  mc_pf_p5 numeric,
  clasificacion text check (clasificacion in ('aprobada', 'descartada')),
  motivo text[],
  criterios_version integer references public.criterios (version),
  csv_url text,
  curva_url text,
  metrics jsonb,
  creado_en timestamptz not null default now()
);

comment on table public.backtests is 'Una fila por corrida del backtest (RN-27 · Spec §6.2). La clasifica clasificar_backtest() al insertar (RF-11).';
comment on column public.backtests.activo_id is 'null en las corridas agrupadas (gestion, veto, portafolio; RF-10 S3).';
comment on column public.backtests.timeframe is 'null en las corridas agrupadas (RF-10 S3).';
comment on column public.backtests.motivo is 'Cada criterio que no se cumplió, con su valor y su umbral; vacío si la fila quedó aprobada.';

-- Idempotencia (RNF-03 · Spec §6.2): la misma corrida no entra dos veces; `null` cuenta como igual (corridas agrupadas).
create unique index backtests_corrida_unica on public.backtests
  (estrategia_id, activo_id, timeframe, periodo, variante, params_hash) nulls not distinct;

alter table public.criterios enable row level security;
alter table public.backtests enable row level security;

create policy criterios_leer on public.criterios
  for select to authenticated
  using (public.es_lector());

create policy backtests_leer on public.backtests
  for select to authenticated
  using (public.es_lector());

revoke all on table public.criterios from anon, authenticated;
revoke all on table public.backtests from anon, authenticated;
grant select on table public.criterios, public.backtests to authenticated;
grant all on table public.criterios, public.backtests to service_role;

-- Un criterio: devuelve `p_motivos` igual si se cumple; si no, le agrega el motivo con el formato único de RF-11. Un
-- valor o un umbral que falta no cumple (S2). `p_umbral` es jsonb para leer el número tal cual viene de criteria.yaml;
-- lo que no es número cuenta como que falta, igual que en radar-core. Números con `trim_scale` (= `String(n)` de
-- TypeScript para ≤ 4 decimales y |v| < 1 000 000, S7).
create or replace function public.clasificar_backtest_criterio(
  p_motivos text[], p_ruta text, p_valor numeric, p_op text, p_umbral jsonb
)
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_umbral numeric;
  v_cumple boolean;
begin
  if jsonb_typeof(p_umbral) = 'number' then
    v_umbral := (p_umbral #>> '{}')::numeric;
  end if;
  if p_valor is null or v_umbral is null then
    v_cumple := false;
  elsif p_op = '>=' then
    v_cumple := p_valor >= v_umbral;
  elsif p_op = '<=' then
    v_cumple := p_valor <= v_umbral;
  elsif p_op = '>' then
    v_cumple := p_valor > v_umbral;
  else
    v_cumple := p_valor < v_umbral;
  end if;
  if v_cumple then
    return p_motivos;
  end if;
  return array_append(
    p_motivos,
    p_ruta || ': valor ' || coalesce(trim_scale(p_valor)::text, 'null')
      || ', umbral ' || p_op || ' ' || coalesce(trim_scale(v_umbral)::text, 'null')
  );
end;
$$;

comment on function public.clasificar_backtest_criterio(text[], text, numeric, text, jsonb) is 'Agrega el motivo de un criterio que no se cumple (RF-11). La usa clasificar_backtest().';

revoke all on function public.clasificar_backtest_criterio(text[], text, numeric, text, jsonb) from public, anon, authenticated;

-- Clasificación al insertar (RF-11). Cada fila se juzga con sus propias métricas y con el grupo de criterios de su
-- `periodo` (S1): diseno, gestion, veto, sesgo y portafolio con `diseno.*` (RN-28); robustez y no_visto con los suyos
-- (RN-28); prueba con RN-29; guardian (Fase 3) sin criterios queda descartada. El orden de los motivos es fijo (C3).
create or replace function public.clasificar_backtest()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
  v_c jsonb;
  v_m text[] := array[]::text[];
  v_dias_larga boolean;
  v_disenoR numeric;
  v_fraccion numeric;
  v_antes integer;
begin
  select c.version, c.contenido into v_version, v_c from public.criterios c where c.vigente;
  if not found then
    raise exception 'clasificar_backtest: no hay criterios vigentes' using errcode = 'P0001';
  end if;

  if new.periodo in ('diseno', 'gestion', 'veto', 'sesgo', 'portafolio') then
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.operaciones_min', new.operaciones, '>=', v_c #> '{diseno,operaciones_min}');
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.profit_factor_min', new.profit_factor, '>=', v_c #> '{diseno,profit_factor_min}');
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.t_stat_min', new.t_stat, '>=', v_c #> '{diseno,t_stat_min}');
    -- RN-28: ≥ 0,35R si la duración media supera 10 días; una duración (o un límite) que falta exige la larga (S3).
    v_dias_larga := new.dias_promedio is null
      or jsonb_typeof(v_c #> '{diseno,duracion_larga_dias}') is distinct from 'number'
      or new.dias_promedio > (v_c #>> '{diseno,duracion_larga_dias}')::numeric;
    if v_dias_larga then
      v_m := public.clasificar_backtest_criterio(v_m, 'diseno.expectativa_r_min_larga', new.expectativa_r, '>=', v_c #> '{diseno,expectativa_r_min_larga}');
    else
      v_m := public.clasificar_backtest_criterio(v_m, 'diseno.expectativa_r_min', new.expectativa_r, '>=', v_c #> '{diseno,expectativa_r_min}');
    end if;
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.mc_dd_p95_max_pct', new.mc_dd_p95, '<=', v_c #> '{diseno,mc_dd_p95_max_pct}');
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.mc_pf_p5_min', new.mc_pf_p5, '>=', v_c #> '{diseno,mc_pf_p5_min}');
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.peor_anio_min_pct', new.peor_anio_pct, '>=', v_c #> '{diseno,peor_anio_min_pct}');
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.mayor_ganadora_max_pct', new.mayor_ganadora_pct, '<=', v_c #> '{diseno,mayor_ganadora_max_pct}');
  elsif new.periodo = 'robustez' then
    v_m := public.clasificar_backtest_criterio(v_m, 'robustez.pf_mayor_que', new.profit_factor, '>', v_c #> '{robustez,pf_mayor_que}');
    v_m := public.clasificar_backtest_criterio(v_m, 'robustez.dd_menor_que_pct', new.drawdown_max_pct, '<', v_c #> '{robustez,dd_menor_que_pct}');
  elsif new.periodo = 'no_visto' then
    v_m := public.clasificar_backtest_criterio(v_m, 'no_vistos.pf_min', new.profit_factor, '>=', v_c #> '{no_vistos,pf_min}');
  elsif new.periodo = 'prueba' then
    v_m := public.clasificar_backtest_criterio(v_m, 'prueba.operaciones_min', new.operaciones, '>=', v_c #> '{prueba,operaciones_min}');
    v_m := public.clasificar_backtest_criterio(v_m, 'prueba.profit_factor_min', new.profit_factor, '>=', v_c #> '{prueba,profit_factor_min}');
    v_m := public.clasificar_backtest_criterio(v_m, 'prueba.dd_max_pct', new.drawdown_max_pct, '<=', v_c #> '{prueba,dd_max_pct}');
    -- RN-29: la expectativa da un solo motivo; la fracción del diseño solo se informa si llega al mínimo (C7).
    v_antes := cardinality(v_m);
    v_m := public.clasificar_backtest_criterio(v_m, 'prueba.expectativa_r_min', new.expectativa_r, '>=', v_c #> '{prueba,expectativa_r_min}');
    if cardinality(v_m) = v_antes then
      -- Expectativa de diseño (S6): el mayor `expectativa_r` de las corridas `diseno` ya guardadas del mismo grupo.
      select max(b.expectativa_r) into v_disenoR
        from public.backtests b
       where b.periodo = 'diseno'
         and b.estrategia_id = new.estrategia_id
         and b.activo_id is not distinct from new.activo_id
         and b.timeframe is not distinct from new.timeframe
         and b.preregistro_id is not distinct from new.preregistro_id;
      if jsonb_typeof(v_c #> '{prueba,expectativa_fraccion_diseno_min}') = 'number' then
        v_fraccion := (v_c #>> '{prueba,expectativa_fraccion_diseno_min}')::numeric;
      end if;
      v_m := public.clasificar_backtest_criterio(v_m, 'prueba.expectativa_fraccion_diseno_min', new.expectativa_r, '>=', to_jsonb(v_fraccion * v_disenoR));
    end if;
    -- RN-29: neto positivo. `false` no exige nada; un valor que falta no cumple (S2).
    if (v_c #> '{prueba,neto_positivo}') = 'true'::jsonb then
      v_m := public.clasificar_backtest_criterio(v_m, 'prueba.neto_positivo', new.retorno_neto_pct, '>', to_jsonb(0));
    elsif (v_c #> '{prueba,neto_positivo}') is distinct from 'false'::jsonb then
      v_m := public.clasificar_backtest_criterio(v_m, 'prueba.neto_positivo', new.retorno_neto_pct, '>', null::jsonb);
    end if;
  else
    v_m := array_append(v_m, 'periodo ' || new.periodo || ': sin criterios pre-registrados');
  end if;

  new.clasificacion := case when cardinality(v_m) = 0 then 'aprobada' else 'descartada' end;
  new.motivo := v_m;
  new.criterios_version := v_version;
  return new;
end;
$$;

comment on function public.clasificar_backtest() is 'Clasifica una corrida al insertarla en backtests con los criterios vigentes (RF-11 · RN-28 · RN-29).';

revoke all on function public.clasificar_backtest() from public, anon, authenticated;

create trigger backtests_clasificar
  before insert on public.backtests
  for each row execute function public.clasificar_backtest();
