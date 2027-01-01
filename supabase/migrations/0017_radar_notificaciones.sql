-- 0017_radar_notificaciones · la cola de avisos llega sola a n8n (RF-29 · Spec §4.3 · §6.1 · §6.3 · §7.4 · §9.1 · §9.2)
-- Cada fila nueva `pendiente` de `notificaciones` encola por `pg_net` un POST firmado a n8n `RD-notificar`: cuerpo
-- `{"notificacion_id": …}` y cabecera `X-Radar-Signature` = HMAC-SHA256 del texto exacto del cuerpo, en hex minúsculas
-- (spec RF-29 S3). La URL y el secreto salen de Vault (`n8n_notificar_url`, `n8n_webhook_secret`, S2); esta migración no
-- trae ninguna URL, ref ni valor secreto. La base lleva la cuenta: cada aviso suma un intento (≤ 3) con espera creciente de
-- 1, 5 y 15 minutos (S4); el cron `reintentar_notificaciones` reavisa las vencidas y deja `fallida` la que n8n nunca
-- marcó. Una fila que queda `fallida` dispara un 🔴 Pushover emergency, salvo que sea ella misma un 🔴 (S5: sin bucle).
-- n8n solo transporta (Spec §1.5 regla 10, DE-04): lee la fila con `tomar_notificacion`, envía y devuelve el resultado
-- con `marcar_notificacion`; la base decide si queda `enviada`, `pendiente` o `fallida`. El callback de Pushover
-- (Edge Function `ingest-pushover`) confirma con `confirmar_notificacion` solo un emergency ya enviado.
-- pg_net manda el pedido después del commit y no espera la respuesta dentro de la transacción (RNF-05).

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ─────────────────────────────── avisar_n8n(uuid) ───────────────────────────────
create or replace function public.avisar_n8n(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_intentos integer;
  v_url text;
  v_secreto text;
  v_cuerpo text;
  v_request_id bigint;
begin
  -- El intento se cuenta aunque Vault esté incompleto: así el cron lo reintenta y, tras 3, la fila queda fallida (S4).
  update public.notificaciones n
     set intentos = n.intentos + 1,
         proximo_intento = now() + case n.intentos + 1
                                     when 1 then interval '1 minute'
                                     when 2 then interval '5 minutes'
                                     else interval '15 minutes'
                                   end
   where n.id = p_id
  returning n.intentos into v_intentos;
  if not found then
    return;
  end if;

  select ds.decrypted_secret into v_url
    from vault.decrypted_secrets ds where ds.name = 'n8n_notificar_url';
  select ds.decrypted_secret into v_secreto
    from vault.decrypted_secrets ds where ds.name = 'n8n_webhook_secret';

  if coalesce(v_url, '') = '' or coalesce(v_secreto, '') = '' then
    insert into public.jobs_runs (job, inicio, fin, estado, detalle)
      values ('avisar_notificacion', now(), now(), 'error',
              jsonb_build_object('notificacion_id', p_id, 'motivo', 'vault_incompleto'));
    return;
  end if;

  -- El texto firmado es el mismo que envía pg_net (`jsonb::text` del cuerpo, S3).
  v_cuerpo := jsonb_build_object('notificacion_id', p_id)::text;
  begin
    -- timeout_milliseconds: lo que pg_net espera la respuesta de n8n (la Spec no fija uno; 5 s, como 0015).
    v_request_id := net.http_post(
      url := v_url,
      body := v_cuerpo::jsonb,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'X-Radar-Signature', pg_catalog.encode(extensions.hmac(v_cuerpo, v_secreto, 'sha256'), 'hex')
      ),
      timeout_milliseconds := 5000
    );
  exception when others then
    -- Sin el texto del error: podría traer la URL o la firma (RNF-04).
    insert into public.jobs_runs (job, inicio, fin, estado, detalle)
      values ('avisar_notificacion', now(), now(), 'error',
              jsonb_build_object('notificacion_id', p_id, 'motivo', 'no_se_pudo_encolar'));
    return;
  end;

  -- Sin la firma ni la URL: `detalle` trae solo estas dos claves (spec RF-29 C2).
  insert into public.jobs_runs (job, inicio, fin, estado, detalle)
    values ('avisar_notificacion', now(), now(), 'ok',
            jsonb_build_object('notificacion_id', p_id, 'request_id', v_request_id));
end;
$$;

comment on function public.avisar_n8n(uuid) is
  'Suma un intento, fija proximo_intento (1, 5 o 15 min) y encola por pg_net el POST firmado a RD-notificar con la URL y el secreto de Vault (RF-29 · Spec §9.1).';

-- ─────────────────────────────── trigger after insert ───────────────────────────────
create or replace function public.avisar_n8n_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.estado = 'pendiente' then
    begin
      perform public.avisar_n8n(new.id);
    exception when others then
      -- Un fallo al avisar nunca revierte la inserción (la notificación queda en la cola, RF-29 §3).
      insert into public.jobs_runs (job, inicio, fin, estado, detalle)
        values ('avisar_notificacion', now(), now(), 'error',
                jsonb_build_object('notificacion_id', new.id, 'motivo', 'no_se_pudo_avisar'));
    end;
  end if;
  return new;
end;
$$;

comment on function public.avisar_n8n_trigger() is
  'Trigger de notificaciones: cada fila nueva pendiente avisa a n8n con avisar_n8n (RF-29 · Spec §6.3).';

create trigger notificaciones_avisar_n8n
  after insert on public.notificaciones
  for each row
  execute function public.avisar_n8n_trigger();

-- ─────────────────────────────── tomar_notificacion(uuid) ───────────────────────────────
-- La fila pendiente con los datos que piden las plantillas (spec RF-29 S8); `null` si ya no está pendiente (RNF-03).
-- No cambia la fila: el intento lo cuenta avisar_n8n.
create or replace function public.tomar_notificacion(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_n public.notificaciones%rowtype;
  v_datos jsonb;
  v_uuid constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
  select * into v_n from public.notificaciones n where n.id = p_id;
  if not found or v_n.estado <> 'pendiente' then
    return null;
  end if;

  if v_n.tipo = 'senal' and coalesce(v_n.payload ->> 'senal_id', '') ~ v_uuid then
    select jsonb_build_object(
             'senal', jsonb_build_object(
               'lado', s.lado,
               'entrada', s.entrada,
               'stop', s.stop,
               'objetivo', s.objetivo,
               'pasos', s.pasos,
               'riesgo_real_pct', s.riesgo_real_pct,
               'vence_en', s.vence_en,
               'validaciones', coalesce(to_jsonb(s.validaciones), '[]'::jsonb)
             ),
             'activo', jsonb_build_object('nombre', a.nombre, 'paso', a.paso)
           )
      into v_datos
      from public.senales s
      left join public.activos a on a.id = s.activo_id
     where s.id = (v_n.payload ->> 'senal_id')::uuid;
  elsif v_n.tipo = 'cerrar' and coalesce(v_n.payload ->> 'posicion_id', '') ~ v_uuid then
    select jsonb_build_object(
             'posicion', jsonb_build_object('lado', p.lado, 'abierta_en', p.abierta_en),
             'activo', jsonb_build_object('nombre', a.nombre),
             'evaluacion', (
               select eg.datos from public.evaluaciones_guardian eg
                where eg.posicion_id = p.id
                  and eg.dia = case when coalesce(v_n.payload ->> 'dia', '') ~ '^\d{4}-\d{2}-\d{2}$'
                                    then (v_n.payload ->> 'dia')::date end
             )
           )
      into v_datos
      from public.posiciones p
      left join public.activos a on a.id = p.activo_id
     where p.id = (v_n.payload ->> 'posicion_id')::uuid;
  elsif v_n.tipo = 'sistema' then
    select jsonb_build_object('posiciones_abiertas', count(*))
      into v_datos
      from public.posiciones p
     where p.estado in ('abierta', 'breakeven', 'reducida');
  end if;

  return jsonb_build_object(
    'id', v_n.id,
    'tipo', v_n.tipo,
    'prioridad', v_n.prioridad,
    'canal', v_n.canal,
    'intentos', v_n.intentos,
    'payload', coalesce(v_n.payload, '{}'::jsonb),
    'datos', coalesce(v_datos, '{}'::jsonb)
  );
end;
$$;

comment on function public.tomar_notificacion(uuid) is
  'La notificación pendiente con los datos de su plantilla (señal, posición y evaluación, o posiciones abiertas); null si ya no está pendiente. No cambia la fila (RF-29 · Spec §9.2).';

-- ─────────────────────────────── marcar_notificacion(uuid, text, text) ───────────────────────────────
-- El resultado del envío que devuelve n8n. La base decide el estado: `enviada`; o, si falló, sigue `pendiente` hasta el
-- intento 3 y después `fallida` con su 🔴. Una marca sobre una fila que ya no está pendiente no cambia nada (RNF-03).
create or replace function public.marcar_notificacion(p_id uuid, p_resultado text, p_error text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_n public.notificaciones%rowtype;
begin
  if p_resultado is null or p_resultado not in ('enviada', 'fallida') then
    raise exception 'resultado_invalido';
  end if;

  select * into v_n from public.notificaciones n where n.id = p_id for update;
  if not found then
    return null;
  end if;
  if v_n.estado <> 'pendiente' then
    return v_n.estado;
  end if;

  if p_resultado = 'enviada' then
    update public.notificaciones n set estado = 'enviada', enviada_en = now() where n.id = p_id;
    return 'enviada';
  end if;

  if v_n.intentos < 3 then
    update public.notificaciones n set error = pg_catalog.left(p_error, 500) where n.id = p_id;
    return 'pendiente';
  end if;

  update public.notificaciones n
     set estado = 'fallida', error = pg_catalog.left(p_error, 500)
   where n.id = p_id;
  -- 🔴 por Pushover emergency (Flujo E); un 🔴 que falla no dispara otro (S5).
  if v_n.tipo <> 'sistema' then
    insert into public.notificaciones (tipo, prioridad, canal, estado, payload)
      values ('sistema', 'emergency', 'pushover', 'pendiente',
              jsonb_build_object('motivo', 'notificacion_fallida', 'notificacion_id', v_n.id, 'tipo_original', v_n.tipo));
  end if;
  return 'fallida';
end;
$$;

comment on function public.marcar_notificacion(uuid, text, text) is
  'Resultado del envío de RD-notificar (enviada o fallida): la base deja enviada, pendiente (< 3 intentos) o fallida con su 🔴 (RF-29 · Spec §9.2).';

-- ─────────────────────────────── reintentar_notificaciones() ───────────────────────────────
-- La corre pg_cron cada minuto (S6). Reavisa las pendientes vencidas con menos de 3 intentos; las que ya tuvieron 3
-- y n8n nunca marcó quedan `fallida` con `sin_respuesta` y su 🔴. Escribe `jobs_runs` solo si tocó alguna fila.
create or replace function public.reintentar_notificaciones()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_n record;
  v_tocadas integer := 0;
begin
  for v_n in
    select n.id, n.tipo, n.intentos
      from public.notificaciones n
     where n.estado = 'pendiente'
       and (n.proximo_intento is null or n.proximo_intento <= now())
     order by n.proximo_intento nulls first
     for update skip locked
  loop
    v_tocadas := v_tocadas + 1;
    if v_n.intentos >= 3 then
      update public.notificaciones n set estado = 'fallida', error = 'sin_respuesta' where n.id = v_n.id;
      if v_n.tipo <> 'sistema' then
        insert into public.notificaciones (tipo, prioridad, canal, estado, payload)
          values ('sistema', 'emergency', 'pushover', 'pendiente',
                  jsonb_build_object('motivo', 'notificacion_fallida', 'notificacion_id', v_n.id, 'tipo_original', v_n.tipo));
      end if;
    else
      perform public.avisar_n8n(v_n.id);
    end if;
  end loop;

  if v_tocadas > 0 then
    insert into public.jobs_runs (job, inicio, fin, estado, detalle)
      values ('reintentar_notificaciones', now(), now(), 'ok', jsonb_build_object('tocadas', v_tocadas));
  end if;
  return v_tocadas;
end;
$$;

comment on function public.reintentar_notificaciones() is
  'Reavisa las notificaciones pendientes vencidas (< 3 intentos) y deja fallida, con su 🔴, la que n8n nunca marcó; la corre pg_cron cada minuto (RF-29).';

-- ─────────────────────────────── confirmar_notificacion(uuid, timestamptz) ───────────────────────────────
-- El callback de Pushover (`ingest-pushover`): solo un emergency por Pushover ya enviado pasa a `confirmada` (Spec §7.4).
create or replace function public.confirmar_notificacion(p_id uuid, p_confirmada_en timestamptz)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_confirmada_en is null then
    return false;
  end if;
  update public.notificaciones n
     set estado = 'confirmada', confirmada_en = p_confirmada_en
   where n.id = p_id
     and n.canal = 'pushover'
     and n.prioridad = 'emergency'
     and n.estado = 'enviada';
  return found;
end;
$$;

comment on function public.confirmar_notificacion(uuid, timestamptz) is
  'Marca confirmada_en de un aviso emergency por Pushover ya enviado (callback de Pushover, RF-29 · Spec §7.4); false en cualquier otro caso.';

-- ─────────────────────────────── permisos ───────────────────────────────
revoke all on function public.avisar_n8n(uuid) from public, anon, authenticated, service_role;
revoke all on function public.avisar_n8n_trigger() from public, anon, authenticated, service_role;
revoke all on function public.tomar_notificacion(uuid) from public, anon, authenticated, service_role;
revoke all on function public.marcar_notificacion(uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function public.reintentar_notificaciones() from public, anon, authenticated, service_role;
revoke all on function public.confirmar_notificacion(uuid, timestamptz) from public, anon, authenticated, service_role;
-- n8n (RD-notificar) y la Edge Function `ingest-pushover` usan el service role.
grant execute on function public.tomar_notificacion(uuid) to service_role;
grant execute on function public.marcar_notificacion(uuid, text, text) to service_role;
grant execute on function public.confirmar_notificacion(uuid, timestamptz) to service_role;

-- ─────────────────────────────── cron ───────────────────────────────
select cron.schedule('reintentar_notificaciones', '* * * * *', $$select public.reintentar_notificaciones()$$);
