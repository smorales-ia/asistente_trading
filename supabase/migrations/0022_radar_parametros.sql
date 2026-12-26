-- 0022_radar_parametros · versión nueva de los parámetros del radar (RF-36 · Spec §6.3 `parametros` · §6.4 · §1.5 regla 9)
-- `parametros` es solo-agregar: cada versión es una fila nueva y nunca se cambia su contenido. La RPC
-- `nueva_version_parametros(contenido, motivo, emergencia)` la escribe solo para el dueño, exige un objeto JSON, rechaza
-- un segundo cambio en el mismo mes calendario UTC (`una_vez_al_mes`, S4) salvo emergencia con motivo, y en la misma
-- transacción deja la vigente anterior en `vigente = false` (sin tocar otra columna, como refirmar_preregistro de 0011)
-- e inserta la nueva como vigente. La columna `emergencia` guarda qué versión fue de emergencia (S2) y el índice único
-- parcial admite a lo sumo una fila vigente. La pantalla (/radar/parametros) solo llama a la RPC (Spec §1.5 regla 10).

alter table public.parametros add column emergencia boolean not null default false;

comment on column public.parametros.emergencia is 'true si la versión se publicó como emergencia, con motivo, fuera de la regla de una por mes (RF-36 S2).';

create unique index parametros_una_vigente on public.parametros (vigente) where vigente;

create or replace function public.nueva_version_parametros(contenido jsonb, motivo text, emergencia boolean)
returns public.parametros
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inicio_mes timestamptz := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';
  v_emergencia boolean := coalesce(nueva_version_parametros.emergencia, false);
  v_fila public.parametros;
begin
  if not public.es_dueno() then
    raise exception 'nueva_version_parametros: solo el dueño publica parámetros' using errcode = '42501';
  end if;
  if nueva_version_parametros.contenido is null or jsonb_typeof(nueva_version_parametros.contenido) <> 'object' then
    raise exception 'nueva_version_parametros: el contenido debe ser un objeto JSON' using errcode = '22023';
  end if;
  if v_emergencia and (nueva_version_parametros.motivo is null or btrim(nueva_version_parametros.motivo) = '') then
    raise exception 'nueva_version_parametros: una emergencia exige motivo' using errcode = '22023';
  end if;

  -- Dos publicaciones a la vez no se saltan la regla del mes: se atienden de a una.
  perform pg_advisory_xact_lock(hashtext('public.nueva_version_parametros'));

  if not v_emergencia and exists (
    select 1 from public.parametros p
     where p.creado_en >= v_inicio_mes and p.creado_en < v_inicio_mes + interval '1 month'
  ) then
    raise exception 'una_vez_al_mes: ya hay una versión de parámetros este mes' using errcode = 'P0001';
  end if;

  update public.parametros p set vigente = false where p.vigente;

  insert into public.parametros (contenido, motivo, emergencia, vigente, creado_por, creado_en)
  values (
    nueva_version_parametros.contenido,
    nueva_version_parametros.motivo,
    v_emergencia,
    true,
    auth.uid()::text,
    now()
  )
  returning * into v_fila;
  return v_fila;
end;
$$;

comment on function public.nueva_version_parametros(jsonb, text, boolean) is
  'El dueño publica una versión nueva de parámetros como fila nueva y vigente; una por mes calendario UTC salvo emergencia con motivo (RF-36 · Spec §6.4).';

revoke all on function public.nueva_version_parametros(jsonb, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.nueva_version_parametros(jsonb, text, boolean) to authenticated;
