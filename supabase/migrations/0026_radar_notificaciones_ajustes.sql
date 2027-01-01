-- 0026_radar_notificaciones_ajustes · la cola de avisos tras las respuestas de la Tanda 2 (tanda #152 · RF-29 · Spec §4.6
-- RF-29 P3, INT-1 P4 y P7, RF-20 P1 · §6.3 `senales` y `notificaciones`). Solo la diferencia con 0017, que no se edita
-- (§4.7). Las dos funciones se redefinen con la misma firma, `security definer`, `search_path` vacío y los mismos permisos:
--   1. `marcar_notificacion()`: cuando una notificación de tipo `senal` pasa de `pendiente` a `enviada` y su
--      `payload ->> 'senal_id'` es una señal `nueva`, esa señal pasa a `notificada` en la misma transacción (INT-1 P4). No
--      cambia ninguna otra columna de la señal. Con `fallida`, una marca repetida, otro tipo, sin `senal_id` válido o con la
--      señal en otro estado, `senales` no cambia. Es el único paso a `notificada` y va por RPC, nunca por `UPDATE` directo
--      desde fuera (RF-20 P1).
--   2. `tomar_notificacion()`: `datos.activo` de una fila `senal` trae además `unidad` = `activos.paso_unidad` (columna de
--      0023), o `null` sin dato, para que el 🟢 muestre la unidad del paso (RF-29 P3).
-- n8n solo transporta (Spec §1.5 regla 10): la base decide el estado. Sin URL, ref ni valor secreto.

-- ─────────────────────────────── 1. marcar_notificacion(uuid, text, text) ───────────────────────────────
create or replace function public.marcar_notificacion(p_id uuid, p_resultado text, p_error text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_n public.notificaciones%rowtype;
  v_uuid constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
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
    -- El primer aviso enviado de una señal nueva la deja notificada (Spec §4.6 INT-1 P4); el segundo no cambia nada.
    if v_n.tipo = 'senal' and coalesce(v_n.payload ->> 'senal_id', '') ~ v_uuid then
      update public.senales s
         set estado = 'notificada'
       where s.id = (v_n.payload ->> 'senal_id')::uuid
         and s.estado = 'nueva';
    end if;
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
  'Resultado del envío de RD-notificar (enviada o fallida): la base deja enviada, pendiente (< 3 intentos) o fallida con su 🔴; el primer aviso enviado de una señal nueva la pasa a notificada (RF-29 · Spec §9.2 · §4.6 INT-1 P4).';

-- ─────────────────────────────── 2. tomar_notificacion(uuid) ───────────────────────────────
-- La fila pendiente con los datos que piden las plantillas; `null` si ya no está pendiente (RNF-03). No cambia la fila.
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
             'activo', jsonb_build_object('nombre', a.nombre, 'paso', a.paso, 'unidad', a.paso_unidad)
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
  'La notificación pendiente con los datos de su plantilla (señal con la unidad del paso, posición y evaluación, o posiciones abiertas); null si ya no está pendiente. No cambia la fila (RF-29 · Spec §9.2 · §4.6 RF-29 P3).';

-- ─────────────────────────────── permisos (los de 0017) ───────────────────────────────
revoke all on function public.tomar_notificacion(uuid) from public, anon, authenticated, service_role;
revoke all on function public.marcar_notificacion(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.tomar_notificacion(uuid) to service_role;
grant execute on function public.marcar_notificacion(uuid, text, text) to service_role;
