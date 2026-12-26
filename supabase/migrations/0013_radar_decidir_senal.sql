-- 0013_radar_decidir_senal · decidir una señal y vencer las que nadie decidió (RF-25 · Spec §4.2 Flujo C · §6.3 · §6.4)
-- `decidir_senal()`: el dueño marca «ejecutada» (con el precio real: abre la posición en la misma transacción) o
-- «ignorada» (con motivo, que queda en `senales.motivo_rechazo`, S4). Solo se deciden señales `nueva` o `notificada`
-- con `vence_en` sin cumplir; una vencida responde `senal_vencida`.
-- `limite_posiciones()`: trigger antes de cada insert en `posiciones` con los límites de RN-04 (Spec §1.5 regla 5):
-- 3 posiciones no cerradas y 1 por clúster en la misma dirección. Los clústeres salen de la fila vigente de
-- `parametros` con las claves de params.yaml (`portafolio.clusters`, ambas direcciones; `portafolio.anti_usd_largos`,
-- solo largos), igual que packages/backtest/src/matriz/entrada.ts los arma para radar-core (S5, §1.5 regla 2).
-- `vencer_senales()`: la corre pg_cron cada 15 minutos; `vence_en` ya viene calculado por detectar contando solo velas
-- de mercado abierto (RF-23, S6). Todo lo decide Postgres: la pantalla (RF-32) solo llama a la RPC.

create extension if not exists pg_cron;

-- Clústeres de un activo en una dirección según la fila vigente de parámetros (S5). Sin fila vigente: error, nunca se
-- opera sin parámetros.
create or replace function public.clusters_de(activo text, lado text)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_contenido jsonb;
  v_permite_corto boolean;
  v_clusters text[];
begin
  select p.contenido into v_contenido
    from public.parametros p
   where p.vigente
   order by p.version desc
   limit 1;
  if v_contenido is null then
    raise exception 'limite_posiciones: no hay parámetros vigentes' using errcode = 'P0001';
  end if;
  -- Sin clústeres en los parámetros vigentes el límite de 1 por clúster quedaría apagado: error, nunca se abre en abierto.
  if jsonb_typeof(v_contenido -> 'portafolio' -> 'clusters') is distinct from 'object'
     or jsonb_typeof(v_contenido -> 'portafolio' -> 'anti_usd_largos') is distinct from 'array' then
    raise exception 'limite_posiciones: los parámetros vigentes no traen los clústeres' using errcode = 'P0001';
  end if;

  select coalesce(a.permite_corto, true) into v_permite_corto from public.activos a where a.id = clusters_de.activo;

  select coalesce(array_agg(c.nombre order by c.nombre), '{}')
    into v_clusters
    from jsonb_each(v_contenido -> 'portafolio' -> 'clusters') as c (nombre, miembros)
   where jsonb_typeof(c.miembros) = 'array'
     and c.miembros ? clusters_de.activo
     and (clusters_de.lado = 'largo' or coalesce(v_permite_corto, true));

  if clusters_de.lado = 'largo'
     and jsonb_typeof(v_contenido -> 'portafolio' -> 'anti_usd_largos') = 'array'
     and (v_contenido -> 'portafolio' -> 'anti_usd_largos') ? clusters_de.activo then
    v_clusters := v_clusters || 'anti_usd'::text;
  end if;
  return v_clusters;
end;
$$;

comment on function public.clusters_de(text, text) is 'Clústeres de un activo en una dirección según los parámetros vigentes (RN-04 · RF-25 S5).';

revoke all on function public.clusters_de(text, text) from public, anon, authenticated, service_role;

-- Límite del portafolio al abrir una posición (RN-04 · RN-35 · RN-36): 3 no cerradas y 1 por clúster y dirección.
create or replace function public.limite_posiciones()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_abiertas integer;
  v_nuevos text[];
  v_choca text;
begin
  -- Una posición que ya entra cerrada no ocupa cupo.
  if new.estado = 'cerrada' then
    return new;
  end if;
  -- Dos decisiones a la vez no se saltan el límite: se cuentan de a una.
  perform pg_advisory_xact_lock(hashtext('public.limite_posiciones'));

  select count(*) into v_abiertas from public.posiciones p where p.estado <> 'cerrada';
  if v_abiertas >= 3 then
    raise exception 'limite_posiciones: ya hay 3 posiciones abiertas' using errcode = 'P0001';
  end if;

  v_nuevos := public.clusters_de(new.activo_id, new.lado);
  if cardinality(v_nuevos) > 0 then
    select c.nombre into v_choca
      from public.posiciones p
     cross join lateral unnest(public.clusters_de(p.activo_id, p.lado)) as c (nombre)
     where p.estado <> 'cerrada'
       and p.lado = new.lado
       and c.nombre = any (v_nuevos)
     order by c.nombre
     limit 1;
    if v_choca is not null then
      raise exception 'limite_posiciones: cluster_% lleno en esa dirección', v_choca using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

comment on function public.limite_posiciones() is 'Trigger de posiciones: 3 posiciones no cerradas y 1 por clúster en la misma dirección (RN-04 · RF-25).';

revoke all on function public.limite_posiciones() from public, anon, authenticated, service_role;

create trigger limite_posiciones
  before insert on public.posiciones
  for each row execute function public.limite_posiciones();

-- Decisión del dueño sobre una señal (Spec §6.4 · RF-25). Los parámetros llevan los nombres de §6.4 (así los llama
-- PostgREST); dentro se califican con el nombre de la función para no chocar con las columnas. Devuelve el id de la
-- posición creada (null si la señal se ignoró).
create or replace function public.decidir_senal(senal_id uuid, decision text, precio_real numeric, motivo text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_senal public.senales;
  v_sesgo jsonb;
  v_posicion uuid;
begin
  if not public.es_dueno() then
    raise exception 'decidir_senal: solo el dueño decide una señal' using errcode = '42501';
  end if;
  if decidir_senal.decision is null or decidir_senal.decision not in ('ejecutada', 'ignorada') then
    raise exception 'decidir_senal: la decisión solo puede ser ejecutada o ignorada' using errcode = '22023';
  end if;

  select s.* into v_senal from public.senales s where s.id = decidir_senal.senal_id for update;
  if not found then
    raise exception 'decidir_senal: la señal no existe' using errcode = 'P0002';
  end if;

  if v_senal.estado = 'vencida'
     or (v_senal.estado in ('nueva', 'notificada') and v_senal.vence_en is not null and v_senal.vence_en <= now()) then
    raise exception 'senal_vencida: la señal ya venció' using errcode = 'P0001';
  end if;
  if v_senal.estado not in ('nueva', 'notificada') then
    raise exception 'decidir_senal: la señal ya está %', v_senal.estado using errcode = 'P0001';
  end if;

  if decidir_senal.decision = 'ignorada' then
    if decidir_senal.motivo is null or btrim(decidir_senal.motivo) = '' then
      raise exception 'decidir_senal: falta el motivo para ignorar la señal' using errcode = '22023';
    end if;
    update public.senales s
       set estado = 'ignorada',
           motivo_rechazo = decidir_senal.motivo
     where s.id = v_senal.id;
    return null;
  end if;

  -- Número finito y mayor que 0: 'NaN' e 'Infinity' son datos imposibles (NaN se ordena sobre todo número).
  if decidir_senal.precio_real is null
     or not (decidir_senal.precio_real > 0 and decidir_senal.precio_real < 'Infinity'::numeric) then
    raise exception 'decidir_senal: el precio real debe ser mayor que 0' using errcode = '22023';
  end if;

  -- Sesgo de la semana de la decisión (S3): la fila más reciente que no sea posterior a hoy (UTC).
  select ps.sesgo into v_sesgo
    from public.parametros_semana ps
   where ps.semana <= (now() at time zone 'utc')::date
   order by ps.semana desc, ps.calculado_en desc
   limit 1;

  -- El trigger limite_posiciones() rechaza la cuarta o la del mismo clúster: la señal queda como estaba.
  insert into public.posiciones (
    senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos, atr_entrada,
    sesgo_entrada, abierta_en
  ) values (
    v_senal.id, v_senal.activo_id, v_senal.lado, 'abierta', decidir_senal.precio_real, v_senal.stop, v_senal.stop,
    v_senal.objetivo, v_senal.pasos, (v_senal.input_snapshot ->> 'atr14')::numeric, v_sesgo, now()
  )
  returning id into v_posicion;

  update public.senales s set estado = 'ejecutada' where s.id = v_senal.id;
  return v_posicion;
end;
$$;

comment on function public.decidir_senal(uuid, text, numeric, text) is 'El dueño ejecuta (abre la posición) o ignora (con motivo) una señal nueva o notificada no vencida (Spec §6.4 · RF-25).';

revoke all on function public.decidir_senal(uuid, text, numeric, text) from public, anon, authenticated, service_role;
grant execute on function public.decidir_senal(uuid, text, numeric, text) to authenticated;

-- Vencimiento de las señales que nadie decidió a tiempo (Spec §6.4). Devuelve cuántas venció.
create or replace function public.vencer_senales()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cuantas integer;
begin
  update public.senales s
     set estado = 'vencida'
   where s.estado in ('nueva', 'notificada')
     and s.vence_en <= now();
  get diagnostics v_cuantas = row_count;
  return v_cuantas;
end;
$$;

comment on function public.vencer_senales() is 'Pasa a vencida las señales nueva o notificada con vence_en cumplido; la corre pg_cron cada 15 minutos (Spec §6.4 · RF-25).';

revoke all on function public.vencer_senales() from public, anon, authenticated, service_role;

select cron.schedule('vencer_senales', '*/15 * * * *', $$select public.vencer_senales()$$);
