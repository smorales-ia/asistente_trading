-- 0016_radar_guardian · el guardián de reglas duras (RF-24 · RN-32 · Spec §4.2 Flujo D · §4.3 · §6.3 · §6.4)
-- `posiciones_guardian()`: cada posición abierta (abierta, breakeven o reducida) con su estrategia, variante y timeframe
--   (senales → combinaciones, la única tabla que el radar consulta), su `horario_mercado` y sus velas desde el llenado,
--   sacadas de `eventos_webhook` (spec RF-24 S2): las filas del `instrumento_vivo` del activo recibidas en o después de
--   `abierta_en`, una por `bar_time` (la primera recibida) y solo si el payload trae `c`, `hi`, `lo` y `ema50` numéricos.
-- `registrar_evaluacion_guardian()`: guarda la evaluación del día una sola vez (UNIQUE posición + día, RNF-03) y, si es
--   nueva y trae regla, encola en la misma transacción el aviso 🟠 por email y por Pushover (spec S8). La regla la
--   decide radar-core en la Edge Function `guardian`; aquí solo se escribe. Nunca mueve el stop ni cierra (§1.5 regla 4).
-- `lanzar_guardian()`: la corren dos jobs de pg_cron (21:10 y 22:10 UTC, de lunes a viernes, spec S5); solo el que cae a
--   las 17 h de Nueva York encola por `pg_net` el POST a `guardian`, con la URL y la clave de Vault (`supabase_url`,
--   `service_role_key`, Spec §6.1). Esta migración no trae ninguna URL, ref ni valor secreto. Cada lanzamiento deja una
--   fila en `jobs_runs` (job `lanzar_guardian`; la corrida misma es `guardian`).

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ─────────────────────────────── posiciones_guardian() ───────────────────────────────
create or replace function public.posiciones_guardian()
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
  velas jsonb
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
                    jsonb_build_object('ts', v.recibido_en, 'high', v.hi, 'low', v.lo, 'close', v.c, 'ema50', v.ema50)
                    order by v.recibido_en, v.bar_time)
             from (
               select distinct on (e.bar_time)
                      e.bar_time,
                      e.recibido_en,
                      (e.payload ->> 'hi')::numeric as hi,
                      (e.payload ->> 'lo')::numeric as lo,
                      (e.payload ->> 'c')::numeric as c,
                      (e.payload ->> 'ema50')::numeric as ema50
                 from public.eventos_webhook e
                where e.symbol = a.instrumento_vivo
                  and e.recibido_en >= p.abierta_en
                  and jsonb_typeof(e.payload -> 'c') = 'number'
                  and jsonb_typeof(e.payload -> 'hi') = 'number'
                  and jsonb_typeof(e.payload -> 'lo') = 'number'
                  and jsonb_typeof(e.payload -> 'ema50') = 'number'
                order by e.bar_time, e.recibido_en, e.id
             ) v
         ), '[]'::jsonb)
    from public.posiciones p
    join public.activos a on a.id = p.activo_id
    join public.senales s on s.id = p.senal_id
    left join public.combinaciones c on c.id = s.combinacion_id
   where p.estado in ('abierta', 'breakeven', 'reducida')
   order by p.abierta_en, p.id;
$$;

comment on function public.posiciones_guardian() is
  'Posiciones abiertas con estrategia, variante, timeframe, horario_mercado y velas de eventos_webhook desde el llenado; la lee la Edge Function guardian (RF-24 · Spec §4.2 Flujo D).';

revoke all on function public.posiciones_guardian() from public, anon, authenticated;
grant execute on function public.posiciones_guardian() to service_role;

-- ─────────────────────────────── registrar_evaluacion_guardian() ───────────────────────────────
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
  if p_accion is null or p_accion not in ('cerrar', 'mover_stop_be', 'ninguna') then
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
  'Guarda la evaluación del guardián una vez por posición y día y, si es nueva y con regla, encola el aviso 🟠 por email y Pushover (RF-24 · Spec §6.3).';

revoke all on function public.registrar_evaluacion_guardian(uuid, date, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.registrar_evaluacion_guardian(uuid, date, text, text, jsonb) to service_role;

-- ─────────────────────────────── lanzar_guardian() ───────────────────────────────
create or replace function public.lanzar_guardian(p_ahora timestamptz default now())
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_clave text;
  v_request_id bigint;
begin
  -- 10 17 * * 1-5 America/New_York (Spec §6.4) con dos jobs en UTC: pasa solo el que cae a las 17 h de Nueva York.
  if extract(hour from (p_ahora at time zone 'America/New_York')) <> 17 then
    insert into public.jobs_runs (job, inicio, fin, estado, detalle)
      values ('lanzar_guardian', now(), now(), 'omitido', jsonb_build_object('motivo', 'fuera_de_hora_ny'));
    return;
  end if;

  select ds.decrypted_secret into v_url
    from vault.decrypted_secrets ds where ds.name = 'supabase_url';
  select ds.decrypted_secret into v_clave
    from vault.decrypted_secrets ds where ds.name = 'service_role_key';

  if coalesce(v_url, '') = '' or coalesce(v_clave, '') = '' then
    insert into public.jobs_runs (job, inicio, fin, estado, detalle)
      values ('lanzar_guardian', now(), now(), 'error', jsonb_build_object('motivo', 'vault_incompleto'));
    return;
  end if;

  begin
    -- timeout_milliseconds: lo que pg_net espera la respuesta de `guardian` (la Spec no fija uno; 30 s, porque recorre
    -- todas las posiciones abiertas antes de responder).
    v_request_id := net.http_post(
      url := pg_catalog.rtrim(v_url, '/') || '/functions/v1/guardian',
      body := '{}'::jsonb,
      headers := jsonb_build_object('Authorization', 'Bearer ' || v_clave, 'Content-Type', 'application/json'),
      timeout_milliseconds := 30000
    );
  exception when others then
    -- Sin el texto del error: podría traer la URL o la cabecera (RNF-04).
    insert into public.jobs_runs (job, inicio, fin, estado, detalle)
      values ('lanzar_guardian', now(), now(), 'error', jsonb_build_object('motivo', 'no_se_pudo_encolar'));
    return;
  end;

  insert into public.jobs_runs (job, inicio, fin, estado, detalle)
    values ('lanzar_guardian', now(), now(), 'ok', jsonb_build_object('request_id', v_request_id));
end;
$$;

comment on function public.lanzar_guardian(timestamptz) is
  'Lanza la Edge Function guardian por pg_net a las 17 h de Nueva York con la URL y la clave de Vault y deja el lanzamiento en jobs_runs (RF-24 · Spec §6.4).';

revoke all on function public.lanzar_guardian(timestamptz) from public, anon, authenticated, service_role;

-- pg_cron corre en UTC: 21:10 UTC = 17:10 EDT (horario de verano) y 22:10 UTC = 17:10 EST (spec RF-24 S5).
select cron.schedule('lanzar_guardian_2110_utc', '10 21 * * 1-5', $$select public.lanzar_guardian()$$);
select cron.schedule('lanzar_guardian_2210_utc', '10 22 * * 1-5', $$select public.lanzar_guardian()$$);
