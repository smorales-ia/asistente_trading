-- 0003_preregistros · pre-registro del backtest (RF-02 · RN-25 · Spec §6.2 · §6.4)
-- `preregistros`: la fila que congela params.yaml, criteria.yaml, instruments.yaml y prereg.md con su canonical_hash.
-- La crea `pnpm backtest prereg` con el service role (solo desde el workflow de la corrida, RF-18). Un solo `vigente`
-- (índice único parcial). `firmar_preregistro()` firma una sola vez: una segunda firma, o una id que no existe, falla.
-- `oos_corrido` lo pone `pnpm backtest correr --bloque prueba` (RF-10). Lectura bajo RLS para dueno y lector; nadie
-- escribe por política (solo el service role y esta RPC). Convenciones (Spec §6): español, snake_case, UTC.

create table public.preregistros (
  id uuid primary key default gen_random_uuid(),
  canonical_hash text not null check (canonical_hash ~ '^[0-9a-f]{64}$'),
  tag_git text,
  contenido_md text not null,
  firmado_en timestamptz,
  firmado_por text,
  oos_corrido boolean not null default false,
  vigente boolean not null default false,
  creado_en timestamptz not null default now()
);

comment on table public.preregistros is 'Pre-registro del backtest (RN-25 · Spec §6.2): hash de los yaml y de prereg.md, firma única y oos_corrido.';
comment on column public.preregistros.canonical_hash is 'canonicalHash de params, criteria, instruments y prereg.md sin su línea de hash (RF-02).';
comment on column public.preregistros.firmado_en is 'Se llena una sola vez con firmar_preregistro() (RF-02 · RF-18).';
comment on column public.preregistros.oos_corrido is 'true cuando ya corrió el bloque prueba: no se corre dos veces (RN-25 · RF-10).';

-- Un solo pre-registro vigente (Spec §6.2): una segunda fila con vigente = true falla con 23505.
create unique index preregistros_un_solo_vigente on public.preregistros ((vigente)) where vigente;

alter table public.preregistros enable row level security;

create policy preregistros_leer on public.preregistros
  for select to authenticated
  using (public.es_lector());

revoke all on table public.preregistros from anon, authenticated;
grant select on table public.preregistros to authenticated;
grant all on table public.preregistros to service_role;

-- Firma única (Spec §6.4). La llama el workflow de la corrida con el service role (RF-18): `p_firmado_por` = quien
-- mergeó y `p_tag_git` = el tag `prereg-AAAA-MM-DD`. Sin sesión de usuario: anon y authenticated no la ejecutan.
create or replace function public.firmar_preregistro(p_id uuid, p_firmado_por text, p_tag_git text)
returns public.preregistros
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_fila public.preregistros;
begin
  if p_firmado_por is null or btrim(p_firmado_por) = '' then
    raise exception 'firmar_preregistro: falta quién firma' using errcode = 'P0001';
  end if;
  if p_tag_git is null or btrim(p_tag_git) = '' then
    raise exception 'firmar_preregistro: falta el tag de git' using errcode = 'P0001';
  end if;

  select * into v_fila from public.preregistros where id = p_id for update;
  if not found then
    raise exception 'firmar_preregistro: no existe el pre-registro %', p_id using errcode = 'P0001';
  end if;
  if v_fila.firmado_en is not null then
    raise exception 'firmar_preregistro: el pre-registro % ya está firmado', p_id using errcode = 'P0001';
  end if;

  update public.preregistros
     set firmado_en = now(), firmado_por = p_firmado_por, tag_git = p_tag_git
   where id = p_id
  returning * into v_fila;
  return v_fila;
end;
$$;

comment on function public.firmar_preregistro(uuid, text, text) is 'Firma una sola vez un pre-registro (Spec §6.4 · RF-02). Solo service_role.';

revoke all on function public.firmar_preregistro(uuid, text, text) from public, anon, authenticated;
grant execute on function public.firmar_preregistro(uuid, text, text) to service_role;
