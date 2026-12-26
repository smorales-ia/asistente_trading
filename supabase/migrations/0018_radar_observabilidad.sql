-- 0018_radar_observabilidad · ping al testigo externo desde `jobs_runs` y `jobs_runs` del cron de vencimiento
-- (RF-37 · Spec §4.3 · §6.3 · §6.4 · RNF-06 · ADR-003).
-- `ping_healthchecks()`: trigger de `jobs_runs`. Cuando una fila llega a `ok` u `omitido`, encola por `pg_net` un GET a la
--   URL de ping del check de ese job, que vive en Vault como `healthchecks_<job>` (spec RF-37 S2). Con `error` no hace
--   ping: el servicio avisa por la falta en su ventana. Sin la clave en Vault no hace nada. Un fallo al leer Vault o al
--   encolar se traga: perder un ping lo nota el servicio; perder la fila de `jobs_runs` borraría la evidencia (S6).
--   Las URL de ping son secretas: esta migración no trae ninguna URL, ref ni valor secreto.
-- `cron_vencer_senales()`: deja `jobs_runs` (`vencer_senales`) al empezar y al terminar alrededor de `vencer_senales()`
--   (RF-25, sin cambiarla). Con error deja solo el SQLSTATE, sin el texto, y no propaga la excepción.
-- El cron `vencer_senales` se vuelve a programar con el mismo horario y el comando nuevo.

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ─────────────────────────────── ping_healthchecks() ───────────────────────────────
create or replace function public.ping_healthchecks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
begin
  if new.estado in ('ok', 'omitido') and (tg_op = 'INSERT' or old.estado is distinct from new.estado) then
    begin
      select ds.decrypted_secret into v_url
        from vault.decrypted_secrets ds where ds.name = 'healthchecks_' || new.job;
      if coalesce(v_url, '') <> '' then
        perform net.http_get(url := v_url, timeout_milliseconds := 5000);
      end if;
    exception when others then
      -- Nunca revierte la escritura de jobs_runs (S6).
      null;
    end;
  end if;
  return new;
end;
$$;

comment on function public.ping_healthchecks() is
  'Trigger de jobs_runs: al llegar a ok u omitido encola por pg_net el GET a la URL de ping de Vault healthchecks_<job>; sin clave o con error, nada (RF-37 · Spec §6.3).';

create trigger jobs_runs_ping_healthchecks
  after insert or update on public.jobs_runs
  for each row
  execute function public.ping_healthchecks();

-- ─────────────────────────────── cron_vencer_senales() ───────────────────────────────
create or replace function public.cron_vencer_senales()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_codigo text;
begin
  insert into public.jobs_runs (job, inicio)
    values ('vencer_senales', pg_catalog.clock_timestamp())
  returning id into v_id;
  begin
    perform public.vencer_senales();
    update public.jobs_runs j
       set fin = pg_catalog.clock_timestamp(), estado = 'ok', detalle = '{}'::jsonb
     where j.id = v_id;
  exception when others then
    -- Solo el código: el texto del error puede traer datos (RNF-06).
    get stacked diagnostics v_codigo = returned_sqlstate;
    update public.jobs_runs j
       set fin = pg_catalog.clock_timestamp(), estado = 'error', detalle = jsonb_build_object('sqlstate', v_codigo)
     where j.id = v_id;
  end;
end;
$$;

comment on function public.cron_vencer_senales() is
  'Corre vencer_senales() (RF-25) dejando jobs_runs al empezar y al terminar: ok, o error con solo el SQLSTATE; la corre pg_cron cada 15 minutos (RF-37 · Spec §6.4).';

revoke all on function public.ping_healthchecks() from public, anon, authenticated, service_role;
revoke all on function public.cron_vencer_senales() from public, anon, authenticated, service_role;

-- Mismo nombre y horario que 0013: pg_cron reemplaza el comando del job existente.
select cron.schedule('vencer_senales', '*/15 * * * *', $$select public.cron_vencer_senales()$$);
