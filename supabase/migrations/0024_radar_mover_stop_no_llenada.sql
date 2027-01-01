-- 0024_radar_mover_stop_no_llenada · stop solo a favor y orden que no se llenó (RF-26 · Tanda 3 · Spec §4.6 Bloque 1
-- «no estaba preguntado» y Bloque 8 RF-33 · P1 · §6.3 `posiciones` · §6.4 · §1.5 reglas 8 y 10). Solo la diferencia
-- con 0014, que no se edita:
--   1. `posiciones.motivo_cierre` acepta `no_llenada`: la orden colocada nunca se activó.
--   2. `mover_stop(posicion_id, nuevo_stop)`: el dueño mueve el stop de una posición abierta, en breakeven o reducida.
--      A favor (largo: sube; corto: baja) guarda el stop nuevo. En contra no lo mueve, termina sin error y deja la marca
--      `desviacion = true` con `motivo_desviacion = 'stop_en_contra'` (un error desharía la marca en la misma
--      transacción; quien llama ve el rechazo porque `stop_actual` vuelve distinto de `nuevo_stop`). Igual al actual,
--      nulo, ≤ 0, NaN o infinito: error 22023 sin marca. No hay tabla nueva (Spec §4.6 RF-33 · P1).
--   3. `cerrar_posicion()` se redefine con la misma firma de seis datos. Con `no_llenada` cierra la posición sin
--      resultado (precio, swap, dólar, R, deslizamiento, costo, días y resultados en null; guarda la captura) y pasa su
--      señal a `cancelada`, en la misma transacción. Con los otros nueve motivos es exactamente la de 0014: la misma
--      fórmula de `calcularCierre` (packages/radar-core/src/motor/cierre.ts), atada por el fixture de cierre y su pgTAP.

-- ── 1. motivo de cierre no_llenada ──
alter table public.posiciones drop constraint posiciones_motivo_cierre_check;
alter table public.posiciones add constraint posiciones_motivo_cierre_check
  check (motivo_cierre in ('stop', 'tp', 'be', 'trail', 't15', 't25', 'ema50', 'gap', 'manual', 'no_llenada'));

-- ── 2. mover_stop(): solo a favor; en contra, la marca de desviación ──
create or replace function public.mover_stop(posicion_id uuid, nuevo_stop numeric)
returns public.posiciones
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pos public.posiciones;
  v_a_favor boolean;
  v_fila public.posiciones;
begin
  if not public.es_dueno() then
    raise exception 'mover_stop: solo el dueño mueve el stop' using errcode = '42501';
  end if;

  select p.* into v_pos from public.posiciones p where p.id = mover_stop.posicion_id for update;
  if not found then
    raise exception 'mover_stop: la posición no existe' using errcode = 'P0002';
  end if;
  if v_pos.estado not in ('abierta', 'breakeven', 'reducida') then
    raise exception 'mover_stop: la posición ya está %', v_pos.estado using errcode = 'P0001';
  end if;

  -- Números finitos, como en cerrar_posicion: NaN se ordena sobre todo número, así que `<= 0` no lo frena; `< 'Infinity'` sí.
  if mover_stop.nuevo_stop is null
     or not (mover_stop.nuevo_stop > 0 and mover_stop.nuevo_stop < 'Infinity'::numeric) then
    raise exception 'mover_stop: el stop nuevo debe ser un número mayor que 0' using errcode = '22023';
  end if;
  if mover_stop.nuevo_stop = v_pos.stop_actual then
    raise exception 'mover_stop: el stop nuevo es igual al actual' using errcode = '22023';
  end if;

  v_a_favor := case when v_pos.lado = 'largo' then mover_stop.nuevo_stop > v_pos.stop_actual
                    else mover_stop.nuevo_stop < v_pos.stop_actual end;

  if v_a_favor then
    update public.posiciones p
       set stop_actual = mover_stop.nuevo_stop
     where p.id = v_pos.id
    returning p.* into v_fila;
  else
    -- Spec §1.5 regla 8: el stop solo se mueve a favor. En contra queda la marca, no el movimiento.
    update public.posiciones p
       set desviacion = true,
           motivo_desviacion = 'stop_en_contra'
     where p.id = v_pos.id
    returning p.* into v_fila;
  end if;
  return v_fila;
end;
$$;

comment on function public.mover_stop(uuid, numeric) is 'El dueño mueve el stop solo a favor (largo: sube; corto: baja); en contra no lo mueve y marca desviacion con motivo stop_en_contra (Spec §6.4 · RF-26).';

revoke all on function public.mover_stop(uuid, numeric) from public, anon, authenticated, service_role;
grant execute on function public.mover_stop(uuid, numeric) to authenticated;

-- ── 3. cerrar_posicion(): la de 0014 más la rama no_llenada ──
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

  -- La orden colocada nunca se activó (Spec §6.3): la posición queda sin resultado y fuera de las métricas, y la señal
  -- pasa a `cancelada`. No exige ni guarda precio, swap ni dólar; sí la captura (dato del dueño, no un resultado).
  if cerrar_posicion.motivo = 'no_llenada' then
    update public.posiciones p
       set estado = 'cerrada',
           cerrada_en = v_ahora,
           motivo_cierre = 'no_llenada',
           captura_url = cerrar_posicion.captura_url,
           precio_cierre = null,
           swap_usd = null,
           dolar_observado = null,
           r_planificado = null,
           r_real = null,
           slippage_r = null,
           costo_total_usd = null,
           dias = null,
           resultado_usd = null,
           resultado_clp = null
     where p.id = v_pos.id
    returning p.* into v_fila;
    update public.senales s set estado = 'cancelada' where s.id = v_pos.senal_id;
    return v_fila;
  end if;

  -- Desde aquí, igual que 0014.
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

comment on function public.cerrar_posicion(uuid, numeric, text, numeric, text, numeric) is 'El dueño cierra una posición abierta, en breakeven o reducida; calcula R, slippage, costo, días y resultado con la fórmula de calcularCierre. Con no_llenada la deja sin resultado y cancela su señal (Spec §6.3 · §6.4 · RF-26).';

revoke all on function public.cerrar_posicion(uuid, numeric, text, numeric, text, numeric) from public, anon, authenticated, service_role;
grant execute on function public.cerrar_posicion(uuid, numeric, text, numeric, text, numeric) to authenticated;
