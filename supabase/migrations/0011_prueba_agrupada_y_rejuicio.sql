-- 0011_prueba_agrupada_y_rejuicio · RN-29 agrupado y re-firma con fuera de muestra corrido (Spec v1.2.7 · ADR-014)
-- 1. `clasificar_backtest()`: la fila `prueba` AGRUPADA por estrategia (activo_id null), que el bloque prueba genera desde
--    v1.2.7 y que es la única que RN-29 juzga («≥ 50 operaciones agrupadas por estrategia»), toma la expectativa del diseño
--    de la corrida `veto` agrupada de la estrategia, igual que el informe (S6). Las filas por combinación no cambian.
-- 2. `refirmar_preregistro()` con `p_rejuzga_fuera_de_muestra`: la re-firma declarada (0010) se negaba si el vigente ya
--    tenía `oos_corrido = true`. La corrida 51614496930 (24-dic-2026) juzgó el fuera de muestra de E5 combinación por
--    combinación por un defecto de implementación; Sergio decidió corregir el bloque y re-juzgar las MISMAS operaciones.
--    Solo con la declaración explícita en `criteria.yaml` (`excepciones.refirma.rejuzga_fuera_de_muestra: true`, parte del
--    hash firmado) la RPC admite reemplazar un vigente con el fuera de muestra corrido; lo anota en `rejuzga_oos`.
--    La firma de 7 argumentos (0010) sigue existiendo y equivale a `false`.

alter table public.preregistros add column rejuzga_oos boolean not null default false;
comment on column public.preregistros.rejuzga_oos is 'true si esta re-firma reemplazó un pre-registro con el fuera de muestra ya corrido, por declaración explícita (RN-25 v1.2.7 · ADR-014).';

create or replace function public.clasificar_backtest()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
  v_c jsonb;
  v_m text[] := array[]::text[];
  v_dias_larga boolean;
  v_disenoR numeric;
  v_fraccion numeric;
  v_antes integer;
begin
  select c.version, c.contenido into v_version, v_c from public.criterios c where c.vigente;
  if not found then
    raise exception 'clasificar_backtest: no hay criterios vigentes' using errcode = 'P0001';
  end if;

  if new.periodo in ('diseno', 'gestion', 'veto', 'sesgo', 'portafolio') then
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.operaciones_min', new.operaciones, '>=', v_c #> '{diseno,operaciones_min}');
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.profit_factor_min', new.profit_factor, '>=', v_c #> '{diseno,profit_factor_min}');
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.t_stat_min', new.t_stat, '>=', v_c #> '{diseno,t_stat_min}');
    -- RN-28: ≥ 0,35R si la duración media supera 10 días; una duración (o un límite) que falta exige la larga (S3).
    v_dias_larga := new.dias_promedio is null
      or jsonb_typeof(v_c #> '{diseno,duracion_larga_dias}') is distinct from 'number'
      or new.dias_promedio > (v_c #>> '{diseno,duracion_larga_dias}')::numeric;
    if v_dias_larga then
      v_m := public.clasificar_backtest_criterio(v_m, 'diseno.expectativa_r_min_larga', new.expectativa_r, '>=', v_c #> '{diseno,expectativa_r_min_larga}');
    else
      v_m := public.clasificar_backtest_criterio(v_m, 'diseno.expectativa_r_min', new.expectativa_r, '>=', v_c #> '{diseno,expectativa_r_min}');
    end if;
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.mc_dd_p95_max_pct', new.mc_dd_p95, '<=', v_c #> '{diseno,mc_dd_p95_max_pct}');
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.mc_pf_p5_min', new.mc_pf_p5, '>=', v_c #> '{diseno,mc_pf_p5_min}');
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.peor_anio_min_pct', new.peor_anio_pct, '>=', v_c #> '{diseno,peor_anio_min_pct}');
    v_m := public.clasificar_backtest_criterio(v_m, 'diseno.mayor_ganadora_max_pct', new.mayor_ganadora_pct, '<=', v_c #> '{diseno,mayor_ganadora_max_pct}');
  elsif new.periodo = 'robustez' then
    v_m := public.clasificar_backtest_criterio(v_m, 'robustez.pf_mayor_que', new.profit_factor, '>', v_c #> '{robustez,pf_mayor_que}');
    v_m := public.clasificar_backtest_criterio(v_m, 'robustez.dd_menor_que_pct', new.drawdown_max_pct, '<', v_c #> '{robustez,dd_menor_que_pct}');
  elsif new.periodo = 'no_visto' then
    v_m := public.clasificar_backtest_criterio(v_m, 'no_vistos.pf_min', new.profit_factor, '>=', v_c #> '{no_vistos,pf_min}');
  elsif new.periodo = 'prueba' then
    v_m := public.clasificar_backtest_criterio(v_m, 'prueba.operaciones_min', new.operaciones, '>=', v_c #> '{prueba,operaciones_min}');
    v_m := public.clasificar_backtest_criterio(v_m, 'prueba.profit_factor_min', new.profit_factor, '>=', v_c #> '{prueba,profit_factor_min}');
    v_m := public.clasificar_backtest_criterio(v_m, 'prueba.dd_max_pct', new.drawdown_max_pct, '<=', v_c #> '{prueba,dd_max_pct}');
    -- RN-29: la expectativa da un solo motivo; la fracción del diseño solo se informa si llega al mínimo (C7).
    v_antes := cardinality(v_m);
    v_m := public.clasificar_backtest_criterio(v_m, 'prueba.expectativa_r_min', new.expectativa_r, '>=', v_c #> '{prueba,expectativa_r_min}');
    if cardinality(v_m) = v_antes then
      -- Expectativa de diseño (S6): el mayor `expectativa_r` de las corridas `diseno` ya guardadas del mismo grupo.
      -- v1.2.7 (RN-29 · ADR-014): la fila `prueba` AGRUPADA (activo_id null) se compara con el diseño agrupado, que es la
      -- corrida `veto` de la estrategia (no hay `diseno` agrupado); por combinación sigue igual.
      if new.activo_id is null then
        select max(b.expectativa_r) into v_disenoR
          from public.backtests b
         where b.periodo = 'veto'
           and b.estrategia_id = new.estrategia_id
           and b.activo_id is null
           and b.preregistro_id is not distinct from new.preregistro_id;
      else
        select max(b.expectativa_r) into v_disenoR
          from public.backtests b
         where b.periodo = 'diseno'
           and b.estrategia_id = new.estrategia_id
           and b.activo_id is not distinct from new.activo_id
           and b.timeframe is not distinct from new.timeframe
           and b.preregistro_id is not distinct from new.preregistro_id;
      end if;
      if jsonb_typeof(v_c #> '{prueba,expectativa_fraccion_diseno_min}') = 'number' then
        v_fraccion := (v_c #>> '{prueba,expectativa_fraccion_diseno_min}')::numeric;
      end if;
      v_m := public.clasificar_backtest_criterio(v_m, 'prueba.expectativa_fraccion_diseno_min', new.expectativa_r, '>=', to_jsonb(v_fraccion * v_disenoR));
    end if;
    -- RN-29: neto positivo. `false` no exige nada; un valor que falta no cumple (S2).
    if (v_c #> '{prueba,neto_positivo}') = 'true'::jsonb then
      v_m := public.clasificar_backtest_criterio(v_m, 'prueba.neto_positivo', new.retorno_neto_pct, '>', to_jsonb(0));
    elsif (v_c #> '{prueba,neto_positivo}') is distinct from 'false'::jsonb then
      v_m := public.clasificar_backtest_criterio(v_m, 'prueba.neto_positivo', new.retorno_neto_pct, '>', null::jsonb);
    end if;
  else
    v_m := array_append(v_m, 'periodo ' || new.periodo || ': sin criterios pre-registrados');
  end if;

  new.clasificacion := case when cardinality(v_m) = 0 then 'aprobada' else 'descartada' end;
  new.motivo := v_m;
  new.criterios_version := v_version;
  return new;
end;
$$;


create or replace function public.refirmar_preregistro(
  p_reemplaza_hash text,
  p_canonical_hash text,
  p_contenido_md text,
  p_criterios jsonb,
  p_firmado_por text,
  p_tag_git text,
  p_motivo text,
  p_rejuzga_fuera_de_muestra boolean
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
  -- La declaración debe venir en los criterios firmados, no solo en el argumento (RN-25: lo que vale es lo pre-registrado).
  if coalesce(p_rejuzga_fuera_de_muestra, false) and (p_criterios #> '{excepciones,refirma,rejuzga_fuera_de_muestra}') is distinct from 'true'::jsonb then
    raise exception 'refirmar_preregistro: rejuzga_fuera_de_muestra no está declarado en los criterios firmados' using errcode = 'P0001';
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
  if v_vigente.oos_corrido and not coalesce(p_rejuzga_fuera_de_muestra, false) then
    raise exception 'refirmar_preregistro: el fuera de muestra ya corrió con el pre-registro vigente; no se re-firma sin rejuzga_fuera_de_muestra declarado (RN-25)' using errcode = 'P0001';
  end if;

  update public.preregistros set vigente = false where id = v_vigente.id;
  insert into public.preregistros (canonical_hash, contenido_md, vigente, firmado_en, firmado_por, tag_git, reemplaza_a, motivo_refirma, rejuzga_oos)
  values (p_canonical_hash, p_contenido_md, true, now(), p_firmado_por, p_tag_git, v_vigente.id, p_motivo, v_vigente.oos_corrido and coalesce(p_rejuzga_fuera_de_muestra, false))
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

comment on function public.refirmar_preregistro(text, text, text, jsonb, text, text, text, boolean) is 'Re-firma declarada del pre-registro (RN-25 v1.2.7 · ADR-013 · ADR-014): una vez, solo si el vigente firmado es el hash que la declaración reemplaza; con el fuera de muestra ya corrido, solo si los criterios firmados declaran rejuzga_fuera_de_muestra. La llama el workflow con el service role.';

-- La firma de 0010 queda como atajo equivalente a «sin re-juicio».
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
language sql
volatile
security definer
set search_path = ''
as $$
  select public.refirmar_preregistro(p_reemplaza_hash, p_canonical_hash, p_contenido_md, p_criterios, p_firmado_por, p_tag_git, p_motivo, false);
$$;

revoke all on function public.refirmar_preregistro(text, text, text, jsonb, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.refirmar_preregistro(text, text, text, jsonb, text, text, text, boolean) to service_role;
revoke all on function public.refirmar_preregistro(text, text, text, jsonb, text, text, text) from public, anon, authenticated;
grant execute on function public.refirmar_preregistro(text, text, text, jsonb, text, text, text) to service_role;
