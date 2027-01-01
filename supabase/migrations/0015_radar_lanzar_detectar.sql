-- 0015_radar_lanzar_detectar · el aviso guardado lanza `detectar` (RF-22 · Spec §4.2 Flujo B · §4.3 · §6.1 · DE-05)
-- Cuando `ingest` (RF-21) inserta una fila en `eventos_webhook`, un trigger `after insert` encola por `pg_net` un POST a
-- la Edge Function `detectar` con solo `{"evento_id": …}` (spec RF-22 S3: el payload no se copia a ninguna parte).
-- La URL del proyecto y la clave salen de Vault (`supabase_url`, `service_role_key`, Spec §6.1); esta migración no trae
-- ninguna URL, ref ni valor secreto. Cada lanzamiento deja una fila en `jobs_runs` (job `lanzar_detectar`, S4).
-- Un fallo al encolar no revierte la inserción del evento: queda `jobs_runs` en `error` y el evento guardado con
-- `procesado_en` nulo, para que `ingest` responda 200 y el watchdog avise (S5). Un duplicado que no inserta fila
-- (`on conflict do nothing`) no dispara el trigger, así que no lanza un segundo pedido (RNF-03).
-- pg_net manda el pedido después del commit y no espera la respuesta dentro de la transacción (RNF-05).

create extension if not exists pg_net;

create or replace function public.lanzar_detectar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_clave text;
  v_request_id bigint;
begin
  select ds.decrypted_secret into v_url
    from vault.decrypted_secrets ds where ds.name = 'supabase_url';
  select ds.decrypted_secret into v_clave
    from vault.decrypted_secrets ds where ds.name = 'service_role_key';

  if coalesce(v_url, '') = '' or coalesce(v_clave, '') = '' then
    insert into public.jobs_runs (job, inicio, fin, estado, detalle)
      values ('lanzar_detectar', now(), now(), 'error',
              jsonb_build_object('evento_id', new.id, 'motivo', 'vault_incompleto'));
    return new;
  end if;

  begin
    -- timeout_milliseconds: lo que pg_net espera la respuesta de `detectar` (la Spec no fija uno; 5 s).
    v_request_id := net.http_post(
      url := pg_catalog.rtrim(v_url, '/') || '/functions/v1/detectar',
      body := jsonb_build_object('evento_id', new.id),
      headers := jsonb_build_object('Authorization', 'Bearer ' || v_clave, 'Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    -- Sin el texto del error: podría traer la URL o la cabecera (RNF-04).
    insert into public.jobs_runs (job, inicio, fin, estado, detalle)
      values ('lanzar_detectar', now(), now(), 'error',
              jsonb_build_object('evento_id', new.id, 'motivo', 'no_se_pudo_encolar'));
    return new;
  end;

  insert into public.jobs_runs (job, inicio, fin, estado, detalle)
    values ('lanzar_detectar', now(), now(), 'ok',
            jsonb_build_object('evento_id', new.id, 'request_id', v_request_id));
  return new;
end;
$$;

comment on function public.lanzar_detectar() is
  'Trigger de eventos_webhook: encola por pg_net el POST a detectar con la URL y la clave de Vault y deja la invocación en jobs_runs (RF-22 · Spec §4.3).';

revoke all on function public.lanzar_detectar() from public, anon, authenticated;

create trigger eventos_webhook_lanzar_detectar
  after insert on public.eventos_webhook
  for each row
  execute function public.lanzar_detectar();
