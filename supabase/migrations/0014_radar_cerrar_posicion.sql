-- 0014_radar_cerrar_posicion · cerrar una posición y el journal (RF-26 · RN-32 · Spec §4.2 Flujo C · §6.3 · §6.4 · §7.7)
-- `cerrar_posicion()`: el dueño registra el cierre que hizo en el broker y la base calcula, en la misma transacción, el
-- R real, el R planificado, el deslizamiento (`slippage_r`), el costo total, los días, el resultado en USD y en CLP.
-- Es la misma fórmula que `calcularCierre` de packages/radar-core/src/motor/cierre.ts (Spec §6.4: «en SQL plpgsql con
-- la misma fórmula; test de igualdad»): el fixture packages/radar-core/fixtures/cierre/casos.json ata las dos copias.
--   1R (USD)       = |entrada del plan − stop_inicial| × pasos × valor_por_paso
--   resultado_usd  = signo × (precio − entrada_real) × pasos × valor_por_paso − swap_usd   (swap > 0 = se pagó)
--   nivel          = stop_actual (stop, gap, be, trail) · objetivo (tp) · ninguno (t15, t25, ema50, manual)
--   r_planificado  = signo × (nivel o precio − entrada del plan) ÷ |entrada del plan − stop_inicial|
--   slippage_r     = signo × (nivel − precio) ÷ |entrada del plan − stop_inicial|, null sin nivel
--   costo_total    = (r_planificado − r_real) × 1R · dias = fecha UTC del cierre − fecha UTC de la apertura
--   resultado_clp  = resultado_usd × dolar_observado (D-06: se ingresa a mano; null sin dólar)
-- `journal`: una fila por señal (cualquier estado), con su posición si la tiene y sus notas; corre con los permisos de
-- quien la lee (`security_invoker`), así respeta la RLS de las tablas.

create or replace function public.cerrar_posicion(
  posicion_id uuid,
  precio numeric,
  motivo text,
  swap_usd numeric,
  captura_url text,
  dolar_observado numeric default null
)
returns public.posiciones
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pos public.posiciones;
  v_entrada numeric;
  v_valor numeric;
  v_sg numeric;
  v_distancia numeric;
  v_riesgo numeric;
  v_resultado numeric;
  v_r_real numeric;
  v_nivel numeric;
  v_r_plan numeric;
  v_slippage numeric;
  v_ahora timestamptz := now();
  v_fila public.posiciones;
begin
  if not public.es_dueno() then
    raise exception 'cerrar_posicion: solo el dueño cierra una posición' using errcode = '42501';
  end if;

  select p.* into v_pos from public.posiciones p where p.id = cerrar_posicion.posicion_id for update;
  if not found then
    raise exception 'cerrar_posicion: la posición no existe' using errcode = 'P0002';
  end if;
  if v_pos.estado not in ('abierta', 'breakeven', 'reducida') then
    raise exception 'cerrar_posicion: la posición ya está %', v_pos.estado using errcode = 'P0001';
  end if;

  -- Números finitos (RF-26 S7): 'NaN' e 'Infinity' son datos imposibles, igual que en calcularCierre (Number.isFinite).
  -- NaN se ordena sobre todo número, así que `<= 0` no lo frena; `< 'Infinity'` sí.
  if cerrar_posicion.precio is null
     or not (cerrar_posicion.precio > 0 and cerrar_posicion.precio < 'Infinity'::numeric) then
    raise exception 'cerrar_posicion: el precio debe ser mayor que 0' using errcode = '22023';
  end if;
  if cerrar_posicion.motivo is null
     or cerrar_posicion.motivo not in ('stop', 'tp', 'be', 'trail', 't15', 't25', 'ema50', 'gap', 'manual') then
    raise exception 'cerrar_posicion: motivo de cierre inválido' using errcode = '22023';
  end if;
  if cerrar_posicion.swap_usd is null then
    raise exception 'cerrar_posicion: falta el swap (0 si no hubo)' using errcode = '22023';
  end if;
  if not (cerrar_posicion.swap_usd > '-Infinity'::numeric and cerrar_posicion.swap_usd < 'Infinity'::numeric) then
    raise exception 'cerrar_posicion: el swap debe ser un número finito' using errcode = '22023';
  end if;
  if cerrar_posicion.dolar_observado is not null
     and not (cerrar_posicion.dolar_observado > 0 and cerrar_posicion.dolar_observado < 'Infinity'::numeric) then
    raise exception 'cerrar_posicion: el dólar observado debe ser mayor que 0' using errcode = '22023';
  end if;

  select s.entrada into v_entrada from public.senales s where s.id = v_pos.senal_id;
  select a.valor_por_paso into v_valor from public.activos a where a.id = v_pos.activo_id;
  if v_valor is null or v_valor <= 0 then
    raise exception 'cerrar_posicion: el activo no tiene valor_por_paso' using errcode = '22023';
  end if;
  if v_entrada is null or v_entrada <= 0 or v_pos.entrada_real <= 0 or v_pos.pasos <= 0 then
    raise exception 'cerrar_posicion: la posición no tiene entrada o pasos válidos' using errcode = '22023';
  end if;
  v_distancia := abs(v_entrada - v_pos.stop_inicial);
  if v_distancia = 0 then
    raise exception 'cerrar_posicion: el stop inicial es igual a la entrada del plan (1R = 0)' using errcode = '22023';
  end if;
  if v_ahora < v_pos.abierta_en then
    raise exception 'cerrar_posicion: la posición se abrió después de ahora' using errcode = '22023';
  end if;

  v_sg := case when v_pos.lado = 'largo' then 1 else -1 end;
  v_riesgo := v_distancia * v_pos.pasos * v_valor;
  v_resultado := v_sg * (cerrar_posicion.precio - v_pos.entrada_real) * v_pos.pasos * v_valor - cerrar_posicion.swap_usd;
  v_r_real := v_resultado / v_riesgo;
  v_nivel := case
    when cerrar_posicion.motivo in ('stop', 'gap', 'be', 'trail') then v_pos.stop_actual
    when cerrar_posicion.motivo = 'tp' then v_pos.objetivo
  end;
  if cerrar_posicion.motivo in ('stop', 'gap', 'be', 'trail', 'tp') and v_nivel is null then
    raise exception 'cerrar_posicion: la posición no tiene el nivel de la orden' using errcode = '22023';
  end if;
  v_r_plan := v_sg * (coalesce(v_nivel, cerrar_posicion.precio) - v_entrada) / v_distancia;
  v_slippage := case when v_nivel is null then null else v_sg * (v_nivel - cerrar_posicion.precio) / v_distancia end;

  update public.posiciones p
     set estado = 'cerrada',
         cerrada_en = v_ahora,
         precio_cierre = cerrar_posicion.precio,
         motivo_cierre = cerrar_posicion.motivo,
         swap_usd = cerrar_posicion.swap_usd,
         captura_url = cerrar_posicion.captura_url,
         dolar_observado = cerrar_posicion.dolar_observado,
         r_planificado = v_r_plan,
         r_real = v_r_real,
         slippage_r = v_slippage,
         costo_total_usd = (v_r_plan - v_r_real) * v_riesgo,
         dias = (v_ahora at time zone 'utc')::date - (v_pos.abierta_en at time zone 'utc')::date,
         resultado_usd = v_resultado,
         resultado_clp = case when cerrar_posicion.dolar_observado is null then null
                              else v_resultado * cerrar_posicion.dolar_observado end
   where p.id = v_pos.id
  returning p.* into v_fila;
  return v_fila;
end;
$$;

comment on function public.cerrar_posicion(uuid, numeric, text, numeric, text, numeric) is 'El dueño cierra una posición abierta, en breakeven o reducida; calcula R, slippage, costo, días y resultado con la fórmula de calcularCierre (Spec §6.4 · RF-26).';

revoke all on function public.cerrar_posicion(uuid, numeric, text, numeric, text, numeric) from public, anon, authenticated, service_role;
grant execute on function public.cerrar_posicion(uuid, numeric, text, numeric, text, numeric) to authenticated;

-- Journal (Spec §6.3 «Vistas» · §1.5 regla 7): toda señal, ejecutada, ignorada o rechazada, con su motivo.
create view public.journal
with (security_invoker = true)
as
select
  s.id as senal_id,
  s.creado_en as senal_creada_en,
  s.activo_id,
  s.estrategia_id,
  s.lado,
  s.estado,
  s.motivo_rechazo as motivo,
  s.entrada,
  s.stop,
  s.objetivo,
  p.id as posicion_id,
  p.entrada_real,
  p.abierta_en,
  p.cerrada_en,
  p.precio_cierre,
  p.motivo_cierre,
  p.swap_usd,
  p.costo_total_usd,
  p.r_planificado,
  p.r_real,
  p.slippage_r,
  p.dias,
  p.resultado_usd,
  p.dolar_observado,
  p.resultado_clp,
  p.captura_url,
  p.desviacion,
  p.motivo_desviacion,
  array(
    select n.texto
      from public.notas_journal n
     where n.senal_id = s.id or (p.id is not null and n.posicion_id = p.id)
     order by n.creado_en, n.id
  ) as notas
from public.senales s
left join lateral (
  select pp.*
    from public.posiciones pp
   where pp.senal_id = s.id
   order by pp.abierta_en, pp.id
   limit 1
) p on true;

comment on view public.journal is 'Señales ⋈ posiciones ⋈ notas: una fila por señal, en cualquier estado (Spec §6.3 · RF-26). security_invoker: respeta la RLS.';

revoke all on table public.journal from anon, authenticated, service_role;
grant select on table public.journal to authenticated, service_role;
