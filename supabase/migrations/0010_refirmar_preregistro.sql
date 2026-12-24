-- 0010_refirmar_preregistro · re-firma declarada del pre-registro (RN-25 v1.2.6 · RN-44 · Spec §6.4 · ADR-013)
-- Hasta aquí la firma era única e irreversible (0003): ninguna corrida posterior a la Tanda 1 podía llegar al bloque
-- prueba, porque el hash de los archivos ya no era el firmado (corrida 51500572155, 24-dic-2026). Esta RPC la repite
-- UNA vez y solo con una re-firma declarada en `criteria.yaml` (`excepciones.refirma`): el hash firmado que reemplaza
-- y el motivo. La llama el workflow con el service role, al llegar el merge a `dev` (quien mergeó firma).
--   · Exige que el vigente esté firmado, que su hash sea exactamente `p_reemplaza_hash` y que su fuera de muestra NO
--     haya corrido (`oos_corrido = false`): un pre-registro cuyo fuera de muestra ya se gastó no se reemplaza (RN-25).
--   · Deja el anterior en la tabla, no vigente; la fila nueva nace firmada, vigente y con `reemplaza_a` y `motivo_refirma`.
--   · Si los criterios cambiaron, registra la versión siguiente de `criterios` como vigente (una sola vigente, 0004).
-- Un segundo merge no la repite: el vigente ya tiene otro hash y la declaración no le calza.

alter table public.preregistros
  add column reemplaza_a uuid references public.preregistros(id),
  add column motivo_refirma text;

comment on column public.preregistros.reemplaza_a is 'El pre-registro firmado que esta fila reemplazó con refirmar_preregistro() (RN-25 v1.2.6); null en la firma original.';
comment on column public.preregistros.motivo_refirma is 'Motivo declarado en criteria.yaml (excepciones.refirma.motivo) de la re-firma; null en la firma original.';

create or replace function public.refirmar_preregistro(
  p_reemplaza_hash text,
  p_canonical_hash text,
  p_contenido_md text,
  p_criterios jsonb,
  p_firmado_por text,
  p_tag_git text,
  p_motivo text
)
returns public.preregistros
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_vigente public.preregistros;
  v_nueva public.preregistros;
  v_criterios jsonb;
  v_version integer;
begin
  if p_firmado_por is null or btrim(p_firmado_por) = '' then
    raise exception 'refirmar_preregistro: falta quién firma' using errcode = 'P0001';
  end if;
  if p_tag_git is null or btrim(p_tag_git) = '' then
    raise exception 'refirmar_preregistro: falta el tag de git' using errcode = 'P0001';
  end if;
  if p_motivo is null or btrim(p_motivo) = '' then
    raise exception 'refirmar_preregistro: falta el motivo declarado' using errcode = 'P0001';
  end if;
  if p_canonical_hash is null or p_canonical_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'refirmar_preregistro: el hash nuevo no es un sha256 en hexadecimal' using errcode = 'P0001';
  end if;
  if p_contenido_md is null or btrim(p_contenido_md) = '' then
    raise exception 'refirmar_preregistro: falta el contenido del pre-registro' using errcode = 'P0001';
  end if;
  if p_criterios is null or jsonb_typeof(p_criterios) <> 'object' then
    raise exception 'refirmar_preregistro: los criterios deben ser un objeto' using errcode = 'P0001';
  end if;
  if p_canonical_hash = p_reemplaza_hash then
    raise exception 'refirmar_preregistro: el hash nuevo es el mismo que reemplaza; nada que re-firmar' using errcode = 'P0001';
  end if;

  select * into v_vigente from public.preregistros where vigente for update;
  if not found then
    raise exception 'refirmar_preregistro: no hay pre-registro vigente' using errcode = 'P0001';
  end if;
  if v_vigente.firmado_en is null then
    raise exception 'refirmar_preregistro: el vigente no está firmado; la primera firma es firmar_preregistro()' using errcode = 'P0001';
  end if;
  if v_vigente.canonical_hash <> p_reemplaza_hash then
    raise exception 'refirmar_preregistro: la re-firma declara reemplazar % y el vigente firmado es %', p_reemplaza_hash, v_vigente.canonical_hash using errcode = 'P0001';
  end if;
  if v_vigente.oos_corrido then
    raise exception 'refirmar_preregistro: el fuera de muestra ya corrió con el pre-registro vigente; no se re-firma (RN-25)' using errcode = 'P0001';
  end if;

  update public.preregistros set vigente = false where id = v_vigente.id;
  insert into public.preregistros (canonical_hash, contenido_md, vigente, firmado_en, firmado_por, tag_git, reemplaza_a, motivo_refirma)
  values (p_canonical_hash, p_contenido_md, true, now(), p_firmado_por, p_tag_git, v_vigente.id, p_motivo)
  returning * into v_nueva;

  select contenido into v_criterios from public.criterios where vigente;
  if v_criterios is null or v_criterios <> p_criterios then
    update public.criterios set vigente = false where vigente;
    select coalesce(max(version), 0) + 1 into v_version from public.criterios;
    insert into public.criterios (version, contenido, vigente) values (v_version, p_criterios, true);
  end if;

  return v_nueva;
end;
$$;

comment on function public.refirmar_preregistro(text, text, text, jsonb, text, text, text) is 'Re-firma declarada del pre-registro (RN-25 v1.2.6 · RN-44 · ADR-013): una vez, solo si el vigente firmado es el hash que la declaración reemplaza y su fuera de muestra no corrió. La llama el workflow con el service role.';

revoke all on function public.refirmar_preregistro(text, text, text, jsonb, text, text, text) from public, anon, authenticated;
grant execute on function public.refirmar_preregistro(text, text, text, jsonb, text, text, text) to service_role;
