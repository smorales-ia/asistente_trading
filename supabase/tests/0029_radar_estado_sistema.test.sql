-- pgTAP · 0029_radar_estado_sistema (RF-35 · C1 a C7 · Spec §9.2 `RD-watchdog` · §4.2 Flujo E · §4.6 RF-35 P3, RF-31 P5
-- e INT-1 P7 · §6.3). Corre con `pnpm supabase test db` contra la base local (migraciones + semilla), dentro de una
-- transacción que se deshace al final. Datos inventados, insertados como postgres.
-- Instante de prueba: `2026-03-03 23:00:00+00` = martes 3 de marzo de 2026, 20:00 de Chile, dentro de la ventana del
-- Flujo E (19:30 a 21:00). En esa fecha Nueva York está en invierno, así que el último cierre de sesión que ya pasó para
-- el activo de prueba es el del mismo martes a las 22:00 UTC (`session_close_utc`, igual que 0021). El día de Chile del
-- instante de prueba (2026-03-03) nunca es el día real en que corre el test, así que nada de lo que escriba `now()`
-- entra en «los problemas del día».
-- Orden de la siembra (importa): las notificaciones se insertan antes de borrar `jobs_runs`, porque la `pendiente`
-- dispara el trigger de 0017 y deja su propia fila en `jobs_runs`; ese borrado deja la tabla solo con las filas de la
-- prueba. Sin secretos en Vault, `avisar_n8n` no llama a nadie: registra `vault_incompleto` y vuelve.
-- Lo escribe el constructor: el candado del probador no deja escribir `supabase/tests/*.test.sql`.
begin;
select plan(41);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into public.activos (id, nombre, session_close_utc, horario_mercado) values
  ('pruebaw', 'Activo de prueba W', '{"invierno": "22:00", "verano": "21:00"}', null);

delete from public.alertas_tv;
insert into public.alertas_tv (id, activo_id, alert_name, ultimo_latido, vence_el) values
  -- (a) latido de ayer: el cierre del martes ya pasó → `sin_latido`.
  ('00000000-0000-4000-8000-000000002911', 'pruebaw', 'e5_pruebaw_1d', '2026-03-02 22:00:00+00', '2026-12-31'),
  -- (b) latido de hoy y vence en 3 días → `por_expirar`.
  ('00000000-0000-4000-8000-000000002912', 'pruebaw', 'e1_pruebaw_1d', '2026-03-03 22:00:00+00', '2026-03-06'),
  -- (c) latido de hoy y venció el domingo → `expirada`.
  ('00000000-0000-4000-8000-000000002913', 'pruebaw', 'e2_pruebaw_1d', '2026-03-03 22:00:00+00', '2026-03-01'),
  -- (d) latido de hoy y sin vencimiento cerca → `sana`: no es problema de nadie.
  ('00000000-0000-4000-8000-000000002914', 'pruebaw', 'e3_pruebaw_1d', '2026-03-03 22:00:00+00', '2026-12-31');

delete from public.notificaciones;
insert into public.notificaciones (id, tipo, prioridad, canal, estado, intentos, error, proximo_intento) values
  -- (a) fallida de hoy (último intento a las 17:00 de Chile) → problema.
  ('00000000-0000-4000-8000-000000002901', 'senal', 'normal', 'email', 'fallida', 3, 'resend 500',
   '2026-03-03 20:00:00+00'),
  -- (b) fallida de ayer → no es del día.
  ('00000000-0000-4000-8000-000000002902', 'cerrar', 'alta', 'pushover', 'fallida', 3, 'pushover 500',
   '2026-03-02 20:00:00+00');
-- (c) pendiente de hoy: no es una caída (dispara el trigger de 0017, que escribe en `jobs_runs` con el `now()` real).
insert into public.notificaciones (id, tipo, prioridad, canal, estado, proximo_intento) values
  ('00000000-0000-4000-8000-000000002903', 'sistema', 'emergency', 'pushover', 'pendiente', '2026-03-03 20:10:00+00');

delete from public.jobs_runs;
insert into public.jobs_runs (job, inicio, fin, estado, detalle) values
  -- (a) dos errores del mismo trabajo el mismo día → un solo problema, con la cuenta en `detalle`.
  ('detectar', '2026-03-03 22:10:00+00', '2026-03-03 22:10:05+00', 'error', '{"motivo": "prueba"}'),
  ('detectar', '2026-03-03 22:25:00+00', '2026-03-03 22:25:05+00', 'error', '{"motivo": "prueba"}'),
  -- (b) corrida colgada: sin `fin` y empezada dos horas antes → problema.
  ('guardian', '2026-03-03 21:00:00+00', null, null, null),
  -- (c) sin `fin` pero empezada hace 5 minutos: está en curso, dentro de la gracia de 30 minutos → no es problema.
  ('semana', '2026-03-03 22:55:00+00', null, null, null),
  -- (d) `ok` y (e) `omitido` (salto a propósito) → no son problema.
  ('refrescar_metricas', '2026-03-03 20:00:00+00', '2026-03-03 20:00:10+00', 'ok', '{"tocadas": 1}'),
  ('vencer_senales', '2026-03-03 20:30:00+00', '2026-03-03 20:30:05+00', 'omitido', '{"motivo": "mercado_cerrado"}'),
  -- (f) error de ayer → no es del día.
  ('ingest', '2026-03-02 22:10:00+00', '2026-03-02 22:10:05+00', 'error', '{"motivo": "prueba"}');

-- Primera llamada de la ventana (`with ordinality` conserva el orden en que la función devuelve las filas).
create temporary table llamada1 on commit drop as
  select * from public.estado_sistema('2026-03-03 23:00:00+00'::timestamptz)
    with ordinality as p (tipo, sujeto, detalle, n);

-- ─────────────────────────────── C1 · la función, su forma y quién la ejecuta ───────────────────────────────
select has_function('public', 'estado_sistema', array['timestamp with time zone'],
                    'C1 · la función, su forma y quién la ejecuta · existe estado_sistema(timestamptz)');
select is(pg_get_function_result('public.estado_sistema(timestamptz)'::regprocedure),
          'TABLE(tipo text, sujeto text, detalle jsonb)',
          'C1 · la función, su forma y quién la ejecuta · devuelve una fila por problema con tipo, sujeto y detalle');
select ok(
  (select p.prosecdef and p.provolatile = 'v' and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.estado_sistema(timestamptz)'::regprocedure),
  'C1 · la función, su forma y quién la ejecuta · es security definer, volatile y con search_path vacío'
);
select ok(has_function_privilege('service_role', 'public.estado_sistema(timestamptz)', 'execute'),
          'C1 · la función, su forma y quién la ejecuta · el service role (RD-watchdog) la ejecuta');
select ok(not has_function_privilege(r, 'public.estado_sistema(timestamptz)', 'execute'),
          'C1 · la función, su forma y quién la ejecuta · ' || r || ' no la ejecuta')
  from unnest(array['anon', 'authenticated']) as r;
set local role authenticated;
select throws_ok($$select * from public.estado_sistema()$$, '42501', null,
                 'C1 · la función, su forma y quién la ejecuta · authenticated recibe 42501 al llamarla');
reset role;

-- ─────────────────────────────── C2 · latidos faltantes desde semaforo_alertas_tv ───────────────────────────────
select is((select count(*)::int from llamada1 p where p.tipo = 'latido_faltante'), 1,
          'C2 · latidos faltantes desde semaforo_alertas_tv · un solo latido faltante');
select is((select p.sujeto from llamada1 p where p.tipo = 'latido_faltante'), 'e5_pruebaw_1d',
          'C2 · latidos faltantes desde semaforo_alertas_tv · el sujeto es el alert_name de la alerta sin latido');
select ok(
  (select p.detalle ->> 'activo_id' = 'pruebaw' and p.detalle ->> 'activo' = 'Activo de prueba W'
          and p.detalle ->> 'ultimo_latido' is not null
     from llamada1 p where p.tipo = 'latido_faltante'),
  'C2 · latidos faltantes desde semaforo_alertas_tv · el detalle trae activo, nombre y último latido'
);
select is((select count(*)::int from llamada1 p where p.sujeto = 'e3_pruebaw_1d'), 0,
          'C2 · latidos faltantes desde semaforo_alertas_tv · la alerta sana no es problema de ningún tipo');

-- ─────────────────────────────── C3 · alertas por expirar y expiradas ───────────────────────────────
select is((select count(*)::int from llamada1 p where p.tipo = 'alerta_por_expirar'), 2,
          'C3 · alertas por expirar y expiradas · dos alertas avisadas, una por sujeto');
select is((select string_agg(p.sujeto, ',' order by p.sujeto) from llamada1 p where p.tipo = 'alerta_por_expirar'),
          'e1_pruebaw_1d,e2_pruebaw_1d',
          'C3 · alertas por expirar y expiradas · son la que vence en 3 días y la vencida');
select ok(
  (select p.detalle ->> 'estado' = 'por_expirar' and p.detalle ->> 'vence_el' = '2026-03-06'
     from llamada1 p where p.sujeto = 'e1_pruebaw_1d'),
  'C3 · alertas por expirar y expiradas · la que vence en 3 días va con estado por_expirar y su fecha'
);
select ok(
  (select p.detalle ->> 'estado' = 'expirada' from llamada1 p where p.sujeto = 'e2_pruebaw_1d'),
  'C3 · alertas por expirar y expiradas · la vencida va con estado expirada'
);

-- ─────────────────────────────── C4 · jobs_runs sin ok del día ───────────────────────────────
select is((select string_agg(p.sujeto, ',' order by p.sujeto) from llamada1 p where p.tipo = 'trabajo_sin_ok'),
          'detectar,guardian',
          'C4 · jobs_runs sin ok del día · el que falló y el que quedó colgado, uno por trabajo');
select is((select p.detalle ->> 'corridas' from llamada1 p where p.sujeto = 'detectar'), '2',
          'C4 · jobs_runs sin ok del día · dos errores del mismo trabajo son un problema con dos corridas');
select ok(
  (select (p.detalle ->> 'sin_fin')::int = 1 and p.detalle ->> 'ultima' is not null
     from llamada1 p where p.sujeto = 'guardian'),
  'C4 · jobs_runs sin ok del día · la corrida colgada se cuenta como sin fin y trae su última hora'
);
select is((select count(*)::int from llamada1 p where p.sujeto = j), 0,
          'C4 · jobs_runs sin ok del día · ' || j || ' no es problema')
  from unnest(array['refrescar_metricas', 'vencer_senales', 'semana', 'ingest']) as j;

-- ─────────────────────────────── C5 · notificaciones fallidas del día ───────────────────────────────
select is((select count(*)::int from llamada1 p where p.tipo = 'notificacion_fallida'), 1,
          'C5 · notificaciones fallidas del día · una sola caída avisada');
select is((select p.sujeto from llamada1 p where p.tipo = 'notificacion_fallida'),
          '00000000-0000-4000-8000-000000002901',
          'C5 · notificaciones fallidas del día · el sujeto es el id de la notificación caída');
select ok(
  (select p.detalle ->> 'aviso' = 'senal' and p.detalle ->> 'canal' = 'email' and (p.detalle ->> 'intentos')::int = 3
     from llamada1 p where p.tipo = 'notificacion_fallida'),
  'C5 · notificaciones fallidas del día · el detalle trae el tipo de aviso, el canal y los intentos'
);
select is((select count(*)::int from llamada1 p where p.sujeto = '00000000-0000-4000-8000-000000002902'), 0,
          'C5 · notificaciones fallidas del día · la fallida de ayer no se repite hoy');
select is((select count(*)::int from llamada1 p where p.sujeto = '00000000-0000-4000-8000-000000002903'), 0,
          'C5 · notificaciones fallidas del día · una pendiente no es una caída');

-- ─────────────────────────────── C6 · la forma de salida y el registro del día ───────────────────────────────
select is((select count(*)::int from llamada1), 6,
          'C6 · la forma de salida y el registro del día · seis problemas en la primera llamada');
select is(
  (select string_agg(p.tipo || '/' || p.sujeto, ', ' order by p.n) from llamada1 p),
  'latido_faltante/e5_pruebaw_1d, trabajo_sin_ok/detectar, trabajo_sin_ok/guardian, '
  || 'alerta_por_expirar/e1_pruebaw_1d, alerta_por_expirar/e2_pruebaw_1d, '
  || 'notificacion_fallida/00000000-0000-4000-8000-000000002901',
  'C6 · la forma de salida y el registro del día · el orden es el de la Spec §9.2 y, dentro del tipo, por sujeto'
);
select ok(
  (select bool_and(p.tipo is not null and btrim(p.tipo) <> '' and p.sujeto is not null and btrim(p.sujeto) <> '')
     from llamada1 p),
  'C6 · la forma de salida y el registro del día · toda fila trae tipo y sujeto, que es lo que arma el payload del 🔴'
);
select is(
  (select count(*)::int from public.jobs_runs j
    where j.job = 'estado_sistema' and (j.inicio at time zone 'America/Santiago')::date = '2026-03-03'),
  1,
  'C6 · la forma de salida y el registro del día · la llamada deja una fila estado_sistema en jobs_runs'
);
select ok(
  (select j.estado = 'ok' and j.fin is not null and jsonb_array_length(j.detalle -> 'problemas') = 6
     from public.jobs_runs j where j.job = 'estado_sistema'),
  'C6 · la forma de salida y el registro del día · esa fila queda en ok, con fin y con los seis problemas'
);
select is(
  (select string_agg(distinct c.clave, ',' order by c.clave)
     from public.jobs_runs j
     cross join lateral jsonb_array_elements(j.detalle -> 'problemas') as e (valor)
     cross join lateral jsonb_object_keys(e.valor) as c (clave)
    where j.job = 'estado_sistema'),
  'sujeto,tipo',
  'C6 · la forma de salida y el registro del día · el registro guarda solo el par tipo y sujeto de cada problema'
);

-- ─────────────────────────────── C7 · cada problema una sola vez al día ───────────────────────────────
-- Segunda llamada de la misma ventana, con todo igual: nada se repite.
create temporary table llamada2 on commit drop as
  select * from public.estado_sistema('2026-03-03 23:00:00+00'::timestamptz)
    with ordinality as p (tipo, sujeto, detalle, n);
select is((select count(*)::int from llamada2), 0,
          'C7 · cada problema una sola vez al día · la segunda llamada del mismo día no devuelve nada');
select is((select count(*)::int from public.jobs_runs j where j.job = 'estado_sistema'), 1,
          'C7 · cada problema una sola vez al día · sin problemas nuevos no escribe otra fila en jobs_runs');

-- Una caída nueva, el mismo día: sale sola, sin arrastrar las ya avisadas.
insert into public.notificaciones (id, tipo, prioridad, canal, estado, intentos, error, proximo_intento) values
  ('00000000-0000-4000-8000-000000002904', 'semana', 'normal', 'email', 'fallida', 3, 'resend 500',
   '2026-03-03 20:30:00+00');
create temporary table llamada3 on commit drop as
  select * from public.estado_sistema('2026-03-03 23:00:00+00'::timestamptz)
    with ordinality as p (tipo, sujeto, detalle, n);
select is((select count(*)::int from llamada3), 1,
          'C7 · cada problema una sola vez al día · un problema nuevo del mismo día sí se devuelve');
select is((select p.tipo || '/' || p.sujeto from llamada3 p),
          'notificacion_fallida/00000000-0000-4000-8000-000000002904',
          'C7 · cada problema una sola vez al día · y es solo el nuevo, no los seis de la primera llamada');
select is((select count(*)::int from public.jobs_runs j where j.job = 'estado_sistema'), 2,
          'C7 · cada problema una sola vez al día · con problema nuevo deja otra fila en jobs_runs');
select ok(
  exists (
    select 1 from public.jobs_runs j
     where j.job = 'estado_sistema'
       and jsonb_array_length(j.detalle -> 'problemas') = 1
       and j.detalle -> 'problemas' -> 0 ->> 'sujeto' = '00000000-0000-4000-8000-000000002904'
  ),
  'C7 · cada problema una sola vez al día · la fila nueva registra solo el problema nuevo'
);

-- Al día siguiente el problema que sigue vivo vuelve a avisarse; lo de ayer ya no es «del día».
create temporary table llamada4 on commit drop as
  select * from public.estado_sistema('2026-03-04 23:00:00+00'::timestamptz)
    with ordinality as p (tipo, sujeto, detalle, n);
select ok(
  exists (select 1 from llamada4 p where p.tipo = 'alerta_por_expirar' and p.sujeto = 'e2_pruebaw_1d'),
  'C7 · cada problema una sola vez al día · al día siguiente la alerta vencida se vuelve a avisar'
);
select is((select count(*)::int from llamada4 p where p.tipo = 'trabajo_sin_ok'), 0,
          'C7 · cada problema una sola vez al día · los jobs_runs de ayer ya no son del día');

select * from finish();
rollback;
