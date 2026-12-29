-- 0025_radar_guardian_ajustes · el guardián tras las respuestas de la Tanda 2 (tanda #152 · RF-24 · Spec §4.6 RF-24 P3,
-- P4 y P6 · §6.3 `evaluaciones_guardian` · §6.4). Solo la diferencia con 0016, que no se edita (§4.7):
--   1. `posiciones_guardian()` suma lo que necesita el BE exacto y la financiación estimada de radar-core: `clase`, el costo
--      por lado (`spread_costo` y `spread_costo_unidad` de 0023, como `costo_valor` y `costo_unidad`), `tasa_largo`,
--      `tasa_corto`, `valor_por_paso` y los `pasos` de la posición. Cada vela suma `cierre` (= `bar_time`, el cierre de la
--      vela; en 4h cuenta la de las 00:00 UTC) y `atr14` (número o null: lo usa el trailing). Conserva `ts` = `recibido_en`,
--      los mismos filtros, la misma seguridad y los mismos permisos. Cambia el tipo de retorno, así que se borra y se
--      recrea: es solo lectura y no pierde datos.
--   2. `registrar_evaluacion_guardian()` acepta además la acción `mover_stop_trail` (la propuesta del trailing, con
--      `regla = 'be'`, spec RF-24 S3) y encola el mismo aviso 🟠. Misma firma, seguridad y permisos.
-- La regla la decide radar-core en la Edge Function `guardian`; aquí solo se lee y se escribe. Nunca mueve el stop ni
-- cierra (Spec §1.5 regla 4). Sin URL, ref ni valor secreto.

-- ─────────────────────────────── 1. posiciones_guardian() ───────────────────────────────
drop function if exists public.posiciones_guardian();

create function public.posiciones_guardian()
returns table (
  id uuid,
  activo_id text,
  lado text,
  estrategia_id text,
  variante_gestion text,
  timeframe text,
  entrada_real numeric,
  stop_inicial numeric,
  stop_actual numeric,
  abierta_en timestamptz,
  horario_mercado jsonb,
  velas jsonb,
  pasos numeric,
  clase text,
  costo_valor numeric,
  costo_unidad text,
  tasa_largo numeric,
  tasa_corto numeric,
  valor_por_paso numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id,
         p.activo_id,
         p.lado,
         coalesce(c.estrategia_id, s.estrategia_id),
         c.variante_gestion,
         c.timeframe,
         p.entrada_real,
         p.stop_inicial,
         p.stop_actual,
         p.abierta_en,
         a.horario_mercado,
         coalesce((
           select jsonb_agg(
                    jsonb_build_object('ts', v.recibido_en, 'cierre', v.bar_time, 'high', v.hi, 'low', v.lo, 'close', v.c,
                                       'ema50', v.ema50, 'atr14', v.atr14)
                    order by v.recibido_en, v.bar_time)
             from (
               select distinct on (e.bar_time)
                      e.bar_time,
                      e.recibido_en,
                      (e.payload ->> 'hi')::numeric as hi,
                      (e.payload ->> 'lo')::numeric as lo,
                      (e.payload ->> 'c')::numeric as c,
                      (e.payload ->> 'ema50')::numeric as ema50,
                      case when jsonb_typeof(e.payload -> 'atr14') = 'number' then (e.payload ->> 'atr14')::numeric end as atr14
                 from public.eventos_webhook e
                where e.symbol = a.instrumento_vivo
                  and e.recibido_en >= p.abierta_en
                  and jsonb_typeof(e.payload -> 'c') = 'number'
                  and jsonb_typeof(e.payload -> 'hi') = 'number'
                  and jsonb_typeof(e.payload -> 'lo') = 'number'
                  and jsonb_typeof(e.payload -> 'ema50') = 'number'
                order by e.bar_time, e.recibido_en, e.id
             ) v
         ), '[]'::jsonb),
         p.pasos,
         a.clase,
         a.spread_costo,
         a.spread_costo_unidad,
         a.tasa_largo,
         a.tasa_corto,
         a.valor_por_paso
    from public.posiciones p
    join public.activos a on a.id = p.activo_id
    join public.senales s on s.id = p.senal_id
    left join public.combinaciones c on c.id = s.combinacion_id
   where p.estado in ('abierta', 'breakeven', 'reducida')
   order by p.abierta_en, p.id;
$$;

comment on function public.posiciones_guardian() is
  'Posiciones abiertas con estrategia, variante, timeframe, horario_mercado, pasos, costos y tasas del activo, y velas de eventos_webhook desde el llenado (con cierre y atr14); la lee la Edge Function guardian (RF-24 · Spec §4.2 Flujo D · §4.6 RF-24 P3).';

revoke all on function public.posiciones_guardian() from public, anon, authenticated;
grant execute on function public.posiciones_guardian() to service_role;

-- ─────────────────────────────── 2. registrar_evaluacion_guardian() ───────────────────────────────
create or replace function public.registrar_evaluacion_guardian(
  p_posicion_id uuid,
  p_dia date,
  p_regla text,
  p_accion text,
  p_datos jsonb
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_estado text;
  v_id uuid;
begin
  if p_regla is null or p_regla not in ('t25', 't15', 'ema50', 'be', 'ninguna') then
    raise exception 'registrar_evaluacion_guardian: regla inválida' using errcode = 'P0001';
  end if;
  if p_accion is null or p_accion not in ('cerrar', 'mover_stop_be', 'mover_stop_trail', 'ninguna') then
    raise exception 'registrar_evaluacion_guardian: acción inválida' using errcode = 'P0001';
  end if;
  if p_dia is null then
    raise exception 'registrar_evaluacion_guardian: falta el día' using errcode = 'P0001';
  end if;

  select p.estado into v_estado from public.posiciones p where p.id = p_posicion_id;
  if v_estado is null or v_estado = 'cerrada' then
    raise exception 'registrar_evaluacion_guardian: la posición no está abierta' using errcode = 'P0001';
  end if;

  insert into public.evaluaciones_guardian (posicion_id, dia, regla, accion, datos)
    values (p_posicion_id, p_dia, p_regla, p_accion, p_datos)
    on conflict (posicion_id, dia) do nothing
    returning id into v_id;

  if v_id is null then
    return false;
  end if;

  if p_regla <> 'ninguna' then
    insert into public.notificaciones (tipo, prioridad, canal, estado, payload)
      select 'cerrar', 'alta', ca.canal, 'pendiente',
             jsonb_build_object(
               'posicion_id', p_posicion_id,
               'evaluacion_id', v_id,
               'regla', p_regla,
               'accion', p_accion,
               'dia', p_dia,
               'dias', p_datos -> 'dias'
             )
        from (values ('email'), ('pushover')) as ca (canal);
  end if;
  return true;
end;
$$;

comment on function public.registrar_evaluacion_guardian(uuid, date, text, text, jsonb) is
  'Guarda la evaluación del guardián una vez por posición y día y, si es nueva y con regla, encola el aviso 🟠 por email y Pushover; acepta mover_stop_trail (RF-24 · Spec §6.3 · §4.6 RF-24 P4).';

revoke all on function public.registrar_evaluacion_guardian(uuid, date, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.registrar_evaluacion_guardian(uuid, date, text, text, jsonb) to service_role;
