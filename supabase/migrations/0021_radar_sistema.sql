-- 0021_radar_sistema · semáforo de alertas de TradingView y reintento manual de una notificación (RF-35 · Spec §8.3 Sistema
-- · §4.2 Flujos B y E · §6.3 `alertas_tv`, `notificaciones` · §7.2 · RN-19)
-- `semaforo_alertas_tv(p_ahora)`: una fila por alerta con el estado que decide la base, en este orden (S2):
--   1. `expirada`    si `vence_el` es anterior a la fecha de hoy en America/Santiago;
--   2. `sin_latido`  si no hay latido o es anterior al cierre de referencia: el último cierre de sesión del activo que ya
--                    pasó. El cierre de una fecha d (calendario de NY) es d + la hora de `session_close_utc` («verano» si
--                    rige el horario de verano de NY esa tarde, si no «invierno»), como cierreSesionUtc de
--                    packages/backtest/src/velas/horario.ts; sin `session_close_utc`, 17:00 America/New_York (Flujo B).
--                    Solo cuentan los días de mercado de `horario_mercado` (null = lunes a viernes), hasta 10 días atrás;
--   3. `por_expirar` si a `vence_el` le quedan menos de 7 días (incluye hoy);
--   4. `sana`        en otro caso (también sin `vence_el`).
-- Es `security invoker`: corre con la RLS de quien la llama (un ajeno no ve filas). No lee `alertas_tv.estado`: hoy solo
-- `detectar` la escribe, siempre con `sana` (RF-23 C16).
-- `reintentar_notificacion(p_notificacion_id)`: solo el dueño; vuelve una notificación `fallida` a `pendiente` con
-- `intentos = 0` y sin error, y la avisa a n8n con `avisar_n8n` (RF-29), que le cuenta el primer intento (S3). Las demás
-- tablas siguen sin UPDATE directo desde `authenticated`.

create or replace function public.semaforo_alertas_tv(p_ahora timestamptz default now())
returns table (
  activo_id text,
  activo_nombre text,
  alert_name text,
  ultimo_latido timestamptz,
  vence_el date,
  estado text
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_fila record;
  v_hoy date := (p_ahora at time zone 'America/Santiago')::date;
  v_ny date := (p_ahora at time zone 'America/New_York')::date;
  v_dias jsonb;
  v_feriados jsonb;
  v_d date;
  v_verano boolean;
  v_hora text;
  v_cierre timestamptz;
  v_ref timestamptz;
begin
  for v_fila in
    select t.activo_id as activo, a.nombre, t.alert_name as alerta, t.ultimo_latido as latido, t.vence_el as vence,
           a.session_close_utc as sesion, a.horario_mercado as horario
      from public.alertas_tv t
      join public.activos a on a.id = t.activo_id
     order by t.activo_id, t.alert_name
  loop
    v_dias := case when jsonb_typeof(v_fila.horario -> 'dias') = 'array' then v_fila.horario -> 'dias'
                   else '[1, 2, 3, 4, 5]'::jsonb end;
    v_feriados := case when jsonb_typeof(v_fila.horario -> 'feriados') = 'array' then v_fila.horario -> 'feriados'
                       else '[]'::jsonb end;
    -- Cierre de referencia: de la fecha de NY de mañana hacia atrás, el primer cierre de un día de mercado que ya pasó.
    v_ref := null;
    for i in -1..10 loop
      v_d := v_ny - i;
      continue when not (v_dias @> to_jsonb(extract(isodow from v_d)::integer))
                or v_feriados ? to_char(v_d, 'YYYY-MM-DD');
      -- Horario de verano de NY la tarde de d (20:00 UTC, después del cambio de las 2:00), como veranoNuevaYork().
      v_verano := (((v_d + time '20:00') at time zone 'UTC') at time zone 'America/New_York') - (v_d + time '20:00')
                  = interval '-4 hours';
      v_hora := case when v_verano then v_fila.sesion ->> 'verano' else v_fila.sesion ->> 'invierno' end;
      if v_hora is not null and v_hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
        v_cierre := (v_d + v_hora::time) at time zone 'UTC';
      else
        v_cierre := (v_d + time '17:00') at time zone 'America/New_York';
      end if;
      if v_cierre <= p_ahora then
        v_ref := v_cierre;
        exit;
      end if;
    end loop;

    activo_id := v_fila.activo;
    activo_nombre := v_fila.nombre;
    alert_name := v_fila.alerta;
    ultimo_latido := v_fila.latido;
    vence_el := v_fila.vence;
    estado := case
      when v_fila.vence is not null and v_fila.vence < v_hoy then 'expirada'
      when v_fila.latido is null or (v_ref is not null and v_fila.latido < v_ref) then 'sin_latido'
      when v_fila.vence is not null and v_fila.vence - v_hoy < 7 then 'por_expirar'
      else 'sana'
    end;
    return next;
  end loop;
end;
$$;

comment on function public.semaforo_alertas_tv(timestamptz) is
  'Semáforo de cada alerta de TradingView (sana, sin_latido, por_expirar, expirada) según el último cierre de sesión del activo y vence_el (RF-35 S2 · Spec §4.2 Flujo E). security invoker: respeta la RLS.';

create or replace function public.reintentar_notificacion(p_notificacion_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_estado text;
begin
  if not public.es_dueno() then
    raise exception 'no_autorizado' using errcode = '42501';
  end if;

  select n.estado into v_estado from public.notificaciones n where n.id = p_notificacion_id for update;
  if not found or v_estado is distinct from 'fallida' then
    raise exception 'notificacion_no_fallida' using errcode = 'P0001';
  end if;

  update public.notificaciones n
     set estado = 'pendiente',
         intentos = 0,
         error = null
   where n.id = p_notificacion_id;

  -- El trigger de RF-29 es `after insert`: aquí se avisa directo (suma el primer intento y encola el POST firmado).
  perform public.avisar_n8n(p_notificacion_id);
  return 'pendiente';
end;
$$;

comment on function public.reintentar_notificacion(uuid) is
  'El dueño vuelve una notificación fallida a la cola (pendiente, 0 intentos, sin error) y la avisa a n8n con avisar_n8n (RF-35 S3 · Spec §8.3 «Reintentar notificación»).';

-- ── Permisos: solo authenticated ejecuta (la RLS y es_dueno() deciden el resto); ni anon ni public ──
revoke all on function public.semaforo_alertas_tv(timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.reintentar_notificacion(uuid) from public, anon, authenticated, service_role;
grant execute on function public.semaforo_alertas_tv(timestamptz) to authenticated;
grant execute on function public.reintentar_notificacion(uuid) to authenticated;
