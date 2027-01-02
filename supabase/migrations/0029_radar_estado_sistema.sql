-- 0029_radar_estado_sistema · los problemas del día que vigila el Flujo E (RF-35 · Spec §9.2 `RD-watchdog` · §4.2
-- Flujo E · §4.3 RF-35 · §4.6 RF-35 P3, RF-31 P5 e INT-1 P7 · §6.3 `alertas_tv`, `jobs_runs`, `notificaciones`)
-- `estado_sistema(p_ahora)` responde lo que pregunta `RD-watchdog` cada 15 minutos entre las 19:30 y las 21:00 de Chile
-- (Spec §9.2): «devuelve cada problema una sola vez al día: latidos faltantes, `jobs_runs` sin ok, alertas por expirar,
-- notificaciones fallidas». Estaba comprometida en la Tanda 2 (Spec §4.6 INT-1 P7) y quedó sin construir, así que el
-- nodo «Estado del sistema» del workflow llamaba a una RPC inexistente.
--
-- ── Forma de la salida: una fila por problema (no un arreglo) ──
-- `returns table (tipo, sujeto, detalle)`. PostgREST devuelve un objeto JSON por fila, n8n convierte cada objeto en un
-- item y el nodo Code «Armar avisos» toma esa forma por su segunda rama (`datos.filter(d => typeof d.tipo === 'string')`)
-- y arma `payload: { problema: p.tipo, sujeto: p.sujeto }`. Sin problemas, PostgREST responde `[]` y el nodo (con
-- `alwaysOutputData`) cuenta 0, sin encolar nada. Se elige esta forma y no un objeto con un arreglo `problemas` porque
-- así el conteo de avisos es el conteo de filas y la pantalla de Sistema (RF-35) no necesita desarmar un JSON anidado.
-- `detalle` es contexto para el journal y para el registro del día; el nodo lo ignora.
-- La función **no encola nada**: el 🔴 emergency lo inserta `RD-watchdog` con el service role (Spec §9.2). La base
-- decide qué es un problema y n8n solo transporta (Spec §1.5 regla 10 · §2.3 DE-04).
--
-- ── Los cuatro problemas (Spec §9.2 · §4.2 Flujo E) ──
--   1. `latido_faltante`      · reutiliza `semaforo_alertas_tv()` de 0021 (Spec §4.6 RF-35 P3): estado `sin_latido`, o
--                               sea sin latido o con uno anterior al último cierre de sesión del activo que ya pasó
--                               (Flujo B). Aquí no se repite nada de ese cálculo. `sujeto` = `alert_name`
--                               (`<estrategia>_<activo>_<timeframe>`, §6.3), que ya nombra el activo.
--   2. `trabajo_sin_ok`       · `jobs_runs` del día (hora de Chile) con `estado = 'error'`, o una corrida que quedó
--                               colgada: sin `fin`, sin `ok` ni `omitido`, empezada hace más de 30 minutos. La gracia
--                               son dos ventanas del watchdog (cada 15 min, §9.2): así no se acusa a una corrida en
--                               curso, empezando por la fila que el propio `RD-watchdog` abre sin `fin` antes de
--                               llamar a esta función. `omitido` nunca es un problema: es un salto a propósito (mercado
--                               cerrado, Spec §4.3 RF-24). `sujeto` = el nombre del trabajo, una sola vez al día aunque
--                               falle muchas veces: cada 🔴 emergency reintenta cada 60 s por 2 h hasta confirmar
--                               (§4.2 Flujo E) y una corrida suelta no debe multiplicar esa alarma; `detalle` lleva
--                               cuántas fueron y la última.
--   3. `alerta_por_expirar`   · también de `semaforo_alertas_tv()`: estados `por_expirar` (menos de 7 días, incluido
--                               hoy) y `expirada` (Spec §9.2 «alertas por expirar»; el semáforo de 0021 S2).
--   4. `notificacion_fallida` · `notificaciones` del día en estado `fallida` (≤ 3 intentos agotados, RF-29). `sujeto` =
--                               el `id` de la fila: cada aviso caído se avisa por separado.
-- El orden es el de la Spec §9.2 y, dentro de cada tipo, por `sujeto`: la salida es estable.
--
-- ── «Una sola vez al día» (Spec §9.2 · §4.6 RF-31 P5) ──
-- La Spec pide el efecto y no nombra el mecanismo. El registro es `jobs_runs`, la tabla que la Spec §6.3 le da a cada
-- cron, Edge Function y workflow «al empezar y al terminar»: esta función, cuando devuelve algo, deja una fila
-- `job = 'estado_sistema'` con `detalle = {"problemas": [{tipo, sujeto}, …]}`, y en la llamada siguiente descarta todo
-- par `{tipo, sujeto}` que ya aparezca en una fila suya del mismo día **en hora de America/Santiago** (el día de Chile,
-- igual que RF-36 cuenta el mes, Spec §4.6 RF-36 P1). Si no hay nada que devolver no escribe ninguna fila, como
-- `reintentar_notificaciones()` de 0017. No se crea ninguna tabla ni se cambia ninguna existente.
-- `notificaciones` **no sirve de registro**: (a) §6.3 no le da ninguna columna de creación (`id`, `tipo`, `prioridad`,
-- `canal`, `payload`, `estado`, `intentos`, `proximo_intento`, `enviada_en`, `confirmada_en`, `error`), así que no se
-- puede preguntar «creada hoy»; y (b) las filas 🔴 las inserta n8n después de esta llamada (Spec §9.2), mientras que el
-- registro tiene que quedar en el mismo instante en que el problema se devuelve, aunque el aviso después no se encole.
-- Por lo mismo, «del día» de una notificación `fallida` se lee de `proximo_intento`, el único instante que la base
-- escribe en toda notificación (0017 `avisar_n8n` lo fija en cada intento) y que en una `fallida` es el de su último
-- intento, a lo más 21 minutos después de encolarla; la ventana del Flujo E nunca cruza la medianoche de Chile, así que
-- el día coincide. Una `fallida` sin `proximo_intento` (insertada a mano, sin pasar por la cola) no se avisa.
--
-- ── Seguridad ──
-- `security definer` con `search_path` vacío: escribe su fila de `jobs_runs` y lee `alertas_tv`, `jobs_runs` y
-- `notificaciones` completas, sin depender de la RLS del que llama (skill `plataforma-datos`). No comprueba
-- `es_dueno()` porque no la llama una sesión: el único `execute` es el de `service_role` (la credencial
-- `RD-supabase-service` de `RD-watchdog`). `authenticated` y `anon` no la ejecutan, y no es para la pantalla: cada
-- llamada consume el «una sola vez al día». `semaforo_alertas_tv()` es `security invoker` y aquí corre con el
-- privilegio de esta función (dueña de las tablas), así que ve todas las alertas.

create or replace function public.estado_sistema(p_ahora timestamptz default now())
returns table (
  tipo text,
  sujeto text,
  detalle jsonb
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  -- El día del problema se cuenta en hora de Chile, no en la de la base (Spec §4.6 RF-36 P1).
  v_hoy date := (p_ahora at time zone 'America/Santiago')::date;
  -- Dos ventanas del watchdog: antes de eso, una corrida sin `fin` está en curso, no colgada (Spec §9.2).
  v_gracia constant interval := interval '30 minutes';
  v_vistos jsonb;
  v_nuevos jsonb := '[]'::jsonb;
  v_clave jsonb;
  v_fila record;
begin
  -- Lo que esta misma función ya devolvió hoy (hora de Chile). El `case` deja la consulta a salvo de una fila de
  -- `jobs_runs` cuyo `detalle` no traiga un arreglo `problemas`.
  select coalesce(jsonb_agg(e.valor), '[]'::jsonb)
    into v_vistos
    from public.jobs_runs j
    cross join lateral jsonb_array_elements(
           case when jsonb_typeof(j.detalle -> 'problemas') = 'array' then j.detalle -> 'problemas'
                else '[]'::jsonb end
         ) as e (valor)
   where j.job = 'estado_sistema'
     and (j.inicio at time zone 'America/Santiago')::date = v_hoy;

  for v_fila in
    with semaforo as (
      -- Una sola llamada al semáforo de 0021 para los problemas 1 y 3 (Spec §4.6 RF-35 P3).
      select * from public.semaforo_alertas_tv(p_ahora)
    )
    select 1 as orden,
           'latido_faltante'::text as tipo,
           s.alert_name as sujeto,
           jsonb_build_object('activo_id', s.activo_id, 'activo', s.activo_nombre,
                              'ultimo_latido', s.ultimo_latido) as detalle
      from semaforo s
     where s.estado = 'sin_latido'
    union all
    select 2,
           'trabajo_sin_ok'::text,
           j.job,
           jsonb_build_object('corridas', count(*), 'ultima', max(j.inicio),
                              'sin_fin', count(*) filter (where j.fin is null))
      from public.jobs_runs j
     where (j.inicio at time zone 'America/Santiago')::date = v_hoy
       -- El registro del día de esta función no se vigila a sí mismo.
       and j.job <> 'estado_sistema'
       and (
         j.estado = 'error'
         or (j.estado is distinct from 'ok' and j.estado is distinct from 'omitido'
             and j.fin is null and j.inicio <= p_ahora - v_gracia)
       )
     group by j.job
    union all
    select 3,
           'alerta_por_expirar'::text,
           s.alert_name,
           jsonb_build_object('activo_id', s.activo_id, 'estado', s.estado, 'vence_el', s.vence_el)
      from semaforo s
     where s.estado in ('por_expirar', 'expirada')
    union all
    select 4,
           'notificacion_fallida'::text,
           n.id::text,
           jsonb_build_object('aviso', n.tipo, 'canal', n.canal, 'intentos', n.intentos)
      from public.notificaciones n
     where n.estado = 'fallida'
       and (n.proximo_intento at time zone 'America/Santiago')::date = v_hoy
     order by 1, 3
  loop
    v_clave := jsonb_build_object('tipo', v_fila.tipo, 'sujeto', v_fila.sujeto);
    -- Ya avisado hoy, o repetido dentro de esta misma llamada (dos alertas con el mismo `alert_name`).
    continue when v_vistos @> jsonb_build_array(v_clave) or v_nuevos @> jsonb_build_array(v_clave);
    v_nuevos := v_nuevos || jsonb_build_array(v_clave);
    tipo := v_fila.tipo;
    sujeto := v_fila.sujeto;
    detalle := v_fila.detalle;
    return next;
  end loop;

  -- El registro del día: solo si hubo algo que devolver (como `reintentar_notificaciones()` de 0017). `inicio` y `fin`
  -- son `p_ahora` porque la función responde en una consulta: el comienzo y el fin de la corrida del watchdog los
  -- escribe n8n en su propia fila (`job = 'RD-watchdog'`, Spec §9.2).
  if jsonb_array_length(v_nuevos) > 0 then
    insert into public.jobs_runs (job, inicio, fin, estado, detalle)
      values ('estado_sistema', p_ahora, p_ahora, 'ok', jsonb_build_object('problemas', v_nuevos));
  end if;
  return;
end;
$$;

comment on function public.estado_sistema(timestamptz) is
  'Los problemas del día que vigila el Flujo E, una fila por problema (tipo, sujeto, detalle) y cada uno una sola vez al día en hora de Chile: latidos faltantes y alertas por expirar desde semaforo_alertas_tv(), jobs_runs sin ok y notificaciones fallidas (RF-35 · Spec §9.2 RD-watchdog · §4.6 RF-35 P3 e INT-1 P7). No encola avisos: eso es de RD-watchdog.';

-- ── Permisos: solo el service role (n8n `RD-watchdog`); ni anon, ni authenticated, ni la pantalla ──
revoke all on function public.estado_sistema(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.estado_sistema(timestamptz) to service_role;
