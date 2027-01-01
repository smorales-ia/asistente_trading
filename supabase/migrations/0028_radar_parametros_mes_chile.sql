-- 0028_radar_parametros_mes_chile · el mes de la regla de parámetros en hora de Chile y el motivo obligatorio siempre
-- (Tanda 3 · RF-36 · Spec §4.6 RF-36 P1 y P6 · §6.3 `parametros` · §6.4 · §1.5 regla 9).
-- Reemplaza `nueva_version_parametros(contenido, motivo, emergencia)` de 0022 (que no se edita, Spec §4.7) con la misma
-- firma, el mismo retorno, los mismos privilegios, `search_path` vacío, la comprobación del dueño, la del objeto JSON,
-- el candado de a una, el paso de la vigente anterior a `vigente = false` y la inserción de la fila nueva. Cambian solo
-- dos cosas:
--   1. Una versión choca si su `creado_en` cae en el mismo mes calendario de America/Santiago que `now()` (P1); antes se
--      contaba en el mes calendario de Greenwich. El rechazo sigue empezando con `una_vez_al_mes` (la pantalla lo
--      reconoce por ese texto, Spec §4.6 RF-36 P3).
--   2. El motivo es obligatorio siempre, con o sin emergencia (P6): nulo, vacío o de solo espacios se rechaza con 22023.
-- La emergencia sigue saltándose la regla del mes y queda guardada con su motivo (P2). No escribe filas.

create or replace function public.nueva_version_parametros(contenido jsonb, motivo text, emergencia boolean)
returns public.parametros
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_mes_chile timestamp := date_trunc('month', now() at time zone 'America/Santiago');
  v_emergencia boolean := coalesce(nueva_version_parametros.emergencia, false);
  v_fila public.parametros;
begin
  if not public.es_dueno() then
    raise exception 'nueva_version_parametros: solo el dueño publica parámetros' using errcode = '42501';
  end if;
  if nueva_version_parametros.contenido is null or jsonb_typeof(nueva_version_parametros.contenido) <> 'object' then
    raise exception 'nueva_version_parametros: el contenido debe ser un objeto JSON' using errcode = '22023';
  end if;
  if nueva_version_parametros.motivo is null or btrim(nueva_version_parametros.motivo) = '' then
    raise exception 'nueva_version_parametros: el motivo es obligatorio' using errcode = '22023';
  end if;

  -- Dos publicaciones a la vez no se saltan la regla del mes: se atienden de a una.
  perform pg_advisory_xact_lock(hashtext('public.nueva_version_parametros'));

  -- El mes calendario se cuenta en hora de Chile (con su cambio de horario), no en el de la base.
  if not v_emergencia and exists (
    select 1 from public.parametros p
     where date_trunc('month', p.creado_en at time zone 'America/Santiago') = v_mes_chile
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
  'El dueño publica una versión nueva de parámetros como fila nueva y vigente, siempre con motivo; una por mes calendario de Chile (America/Santiago) salvo emergencia (RF-36 · Spec §4.6 RF-36 P1, P2 y P6 · §6.4).';

revoke all on function public.nueva_version_parametros(jsonb, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.nueva_version_parametros(jsonb, text, boolean) to authenticated;
