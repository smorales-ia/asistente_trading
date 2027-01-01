-- pgTAP · integracion_radar_ajustes (tarea 152 · Tanda 3 · INT-1 · C6, C7, C8 y C9 · Spec §4.7 · §4.6 bloque 10 · §5.7
-- RN-46 · §6.3 · §6.4 · §1.5 reglas 7, 8 y 10). La punta a punta de la base con los ajustes de los bloques 1 a 6 dentro:
-- de `nueva` a `notificada` por `marcar_notificacion`, el stop solo a favor, el 🟠 de BE con `stop_propuesto`, el cierre
-- manual y el «No se llenó», las métricas del mes con el capital de la versión 1 de `parametros` y los permisos.
-- Corre con `pnpm supabase test db` contra la base local (todas las migraciones + semilla). Este archivo NO borra la
-- versión 1 de `parametros` que carga 0023: C8 la usa. Todo dentro de una transacción que se deshace al final: los
-- secretos de Vault (valores inventados, los de RF-22 C2 y RF-29 C2) y las filas. pg_net envía los pedidos solo después
-- del commit, así que con el `rollback` final no sale ninguna llamada real (RT-08). Datos inventados; correos
-- @ejemplo.invalid. Lo escribe el constructor (spec INT-1 S5): el candado del probador no abre `supabase/tests/`.
-- Orden: C6 (S1 de punta a punta) → C7 (S2 no llenada) → C8 (cuatro cerradas más y el refresco del mes) → C9 (permisos,
-- con S3 abierta). C8 mueve `cerrada_en` como postgres (spec INT-1 S4): es preparación del dato, no una escritura de la app.
begin;
select plan(62);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000005201', 'dueno-integracion-ajustes@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000005202', 'lector-integracion-ajustes@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000005203', 'sin-fila-integracion-ajustes@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000005201', 'dueno-integracion-ajustes@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-000000005202', 'lector-integracion-ajustes@ejemplo.invalid', 'lector');

-- Activo de prueba fuera de todo clúster con las columnas espejo de 0023 y su combinación E5 · 1d activa, decidida al
-- inicio del mes de hace dos meses (UTC), sin fila de diseño en backtests_ids.
insert into public.activos (id, nombre, paso, valor_por_paso, margen_pct, instrumento_vivo, cluster, clase, stop_tope_pct,
                            paso_unidad, spread_costo, spread_costo_unidad, tasa_largo, tasa_corto) values
  ('pruebaa', 'Activo de prueba A', 0.1, 0.1, 5, 'PRUEBAA', null, 'oro', 2.5, 'oz', 0.3, 'usd', 3.65, 3.65)
on conflict (id) do update
  set nombre = excluded.nombre, paso = excluded.paso, valor_por_paso = excluded.valor_por_paso,
      margen_pct = excluded.margen_pct, instrumento_vivo = excluded.instrumento_vivo, cluster = excluded.cluster,
      clase = excluded.clase, stop_tope_pct = excluded.stop_tope_pct, paso_unidad = excluded.paso_unidad,
      spread_costo = excluded.spread_costo, spread_costo_unidad = excluded.spread_costo_unidad,
      tasa_largo = excluded.tasa_largo, tasa_corto = excluded.tasa_corto;
insert into public.combinaciones (id, estrategia_id, activo_id, timeframe, decision, motivo, decidido_por, params_hash,
                                  variante_gestion, veto_macro, backtests_ids, decidido_en)
values ('00000000-0000-4000-8000-000000005211', 'E5', 'pruebaa', '1d', 'activa', 'prueba de integración',
        'criterios pre-registrados', 'hash-prueba', 'sin_be', false, null,
        (date_trunc('month', now() at time zone 'UTC') - interval '2 months') at time zone 'UTC');

-- Vault con los valores de prueba de RF-22 C2 y RF-29 C2 (inventados).
do $$ begin perform vault.create_secret('http://host.docker.internal:54321', 'supabase_url'); end $$;
do $$ begin perform vault.create_secret('clave-de-prueba-no-real', 'service_role_key'); end $$;
do $$ begin perform vault.create_secret('http://host.docker.internal:5678/webhook/pruebas/notificar', 'n8n_notificar_url'); end $$;
do $$ begin perform vault.create_secret('secreto-hmac-de-prueba', 'n8n_webhook_secret'); end $$;

-- Pedidos de la cola de pg_net, con el cuerpo como jsonb (se lee como postgres).
create function pg_temp.cola() returns table (url text, headers jsonb, cuerpo jsonb) language sql stable as $$
  select q.url, q.headers, convert_from(q.body, 'utf8')::jsonb from net.http_request_queue q
$$;

-- ═══════════════════════ C6 · de nueva a notificada, mover stop y cierre ═══════════════════════
-- (1) service_role inserta la fila que deja `ingest` con el aviso P y symbol PRUEBAA.
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
insert into public.eventos_webhook (id, alert_name, symbol, bar_time, payload, ip_origen) values (
  '00000000-0000-4000-8000-000000005221', 'largo', 'PRUEBAA', '2026-03-03T22:00:00Z',
  '{"v":1,"s":"largo","sym":"PRUEBAA","t":1772575200000,"c":1995,"ema20":1980,"ema50":1960,"ema200":1900,"rsi14":55,"atr14":20,"hi":2000,"lo":1990}',
  '52.89.214.238'
);
reset role;
select is((select count(*)::int from public.jobs_runs j
            where j.job = 'lanzar_detectar' and j.estado = 'ok'
              and j.detalle ->> 'evento_id' = '00000000-0000-4000-8000-000000005221'), 1,
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (1) jobs_runs gana 1 fila lanzar_detectar ok');

-- (2) service_role inserta, como `detectar`, la señal S1 nueva y sus dos notificaciones senal pendientes.
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
insert into public.senales (id, evento_id, combinacion_id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo,
                            pasos, vence_en, input_snapshot) values (
  '00000000-0000-4000-8000-000000005231', '00000000-0000-4000-8000-000000005221', '00000000-0000-4000-8000-000000005211',
  'pruebaa', 'E5', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day',
  '{"aviso":{"v":1,"s":"largo","sym":"PRUEBAA","t":1772575200000,"c":1995,"ema20":1980,"ema50":1960,"ema200":1900,"rsi14":55,"atr14":20,"hi":2000,"lo":1990},"atr14":20,"alert_name":"e5_pruebaa_1d","timeframe":"1d"}'
);
insert into public.notificaciones (id, tipo, canal, estado, payload) values
  ('00000000-0000-4000-8000-000000005241', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000005231"}'),
  ('00000000-0000-4000-8000-000000005242', 'senal', 'pushover', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000005231"}');
reset role;
select is((select count(*)::int from public.jobs_runs j
            where j.job = 'avisar_notificacion' and j.estado = 'ok'
              and j.detalle ->> 'notificacion_id' in ('00000000-0000-4000-8000-000000005241',
                                                     '00000000-0000-4000-8000-000000005242')), 2,
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (2) jobs_runs gana 2 filas avisar_notificacion ok');

-- (3) n8n toma el email de S1: el 🟢 trae la unidad del paso (RF-29 P3).
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
select is((select public.tomar_notificacion('00000000-0000-4000-8000-000000005241') -> 'datos' -> 'activo' ->> 'unidad'), 'oz',
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (3) tomar_notificacion trae datos.activo.unidad = oz');

-- (4) n8n devuelve el email y luego el push como enviados: la señal pasa a notificada y se lanza `redactar` una vez.
select lives_ok($$select public.marcar_notificacion('00000000-0000-4000-8000-000000005241', 'enviada', null)$$,
                'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (4) service_role marca el email como enviado');
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000005231'), 'notificada',
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (4) S1 queda notificada tras el email');
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
select lives_ok($$select public.marcar_notificacion('00000000-0000-4000-8000-000000005242', 'enviada', null)$$,
                'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (4) service_role marca el push como enviado');
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000005231'), 'notificada',
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (4) S1 sigue notificada tras la segunda marca');
select is((select count(*)::int from pg_temp.cola() c
            where c.url = 'http://host.docker.internal:54321/functions/v1/redactar'
              and c.cuerpo = '{"senal_id": "00000000-0000-4000-8000-000000005231"}'::jsonb), 1,
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (4) la cola de pg_net gana 1 pedido a /functions/v1/redactar');
select is((select count(*)::int from public.jobs_runs j
            where j.job = 'lanzar_redactar' and j.estado = 'ok'
              and j.detalle ->> 'senal_id' = '00000000-0000-4000-8000-000000005231'), 1,
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (4) jobs_runs gana 1 fila lanzar_redactar ok');

-- (5) El dueño ejecuta S1 (decidir_senal acepta notificada): abre P1.
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000005201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000005201';
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000005231', 'ejecutada', 2001.5, null)$$,
                'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (5) el dueño ejecuta S1');
reset role;
do $$ begin
  perform set_config('integracion_ajustes.p1',
                     (select p.id::text from public.posiciones p where p.senal_id = '00000000-0000-4000-8000-000000005231'), true);
end $$;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000005231'), 'ejecutada',
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (5) S1 queda ejecutada');
select ok((select count(*) = 1 and bool_and(p.estado = 'abierta' and p.stop_actual = 1970)
             from public.posiciones p where p.senal_id = '00000000-0000-4000-8000-000000005231'),
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (5) hay 1 posición P1 abierta con stop_actual 1970');

-- (6) El dueño sube el stop a 1985 (a favor): el riesgo abierto se mide con el stop actual.
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000005201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000005201';
select lives_ok($$select public.mover_stop(current_setting('integracion_ajustes.p1')::uuid, 1985)$$,
                'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (6) el dueño mueve el stop de P1 a 1985');
select ok((select p.stop_actual = 1985 and p.desviacion = false
             from public.posiciones p where p.id = current_setting('integracion_ajustes.p1')::uuid),
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (6) P1 queda con stop_actual 1985 y sin desviación');
select ok((select abs(r.riesgo_usd - 16.5) <= 0.000001
             from public.riesgo_abierto r where r.posicion_id = current_setting('integracion_ajustes.p1')::uuid),
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (6) riesgo_abierto.riesgo_usd de P1 es 16,5');

-- (7) El dueño intenta bajarlo a 1975 (en contra): no se mueve y queda la marca de desviación.
select lives_ok($$select public.mover_stop(current_setting('integracion_ajustes.p1')::uuid, 1975)$$,
                'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (7) mover el stop en contra no lanza error');
select ok((select p.stop_actual = 1985 and p.desviacion = true and p.motivo_desviacion = 'stop_en_contra'
             from public.posiciones p where p.id = current_setting('integracion_ajustes.p1')::uuid),
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (7) P1 sigue en 1985 con desviacion stop_en_contra');
select ok((select abs(r.riesgo_usd - 16.5) <= 0.000001
             from public.riesgo_abierto r where r.posicion_id = current_setting('integracion_ajustes.p1')::uuid),
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (7) riesgo_usd de P1 sigue en 16,5');
reset role;

-- (8) El guardián propone BE con el precio exacto y la financiación estimada (RF-24): encola el 🟠.
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
select lives_ok(
  $$select public.registrar_evaluacion_guardian(
      current_setting('integracion_ajustes.p1')::uuid, current_date, 'be', 'mover_stop_be',
      '{"dias":3,"r_flotante":1,"stop_propuesto":2002.1,"financiacion_usd":0.4,"financiacion_r":0.13}')$$,
  'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (8) service_role registra la evaluación be · mover_stop_be'
);
select is(
  (select count(*)::int from public.notificaciones n
    where n.tipo = 'cerrar' and n.prioridad = 'alta' and n.estado = 'pendiente'
      and n.payload ->> 'posicion_id' = current_setting('integracion_ajustes.p1')),
  2,
  'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (8) notificaciones gana 2 filas cerrar alta pendiente'
);
select ok(
  (select t -> 'datos' -> 'evaluacion' ->> 'stop_propuesto' = '2002.1'
          and t -> 'datos' -> 'evaluacion' ->> 'financiacion_r' = '0.13'
     from (select public.tomar_notificacion(
                    (select n.id from public.notificaciones n
                      where n.tipo = 'cerrar' and n.payload ->> 'posicion_id' = current_setting('integracion_ajustes.p1')
                      order by n.canal limit 1)) as t) x),
  'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (8) tomar_notificacion trae stop_propuesto 2002.1 y financiacion_r 0.13'
);
reset role;

-- (9) El dueño cierra P1 a mano y lo registra.
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000005201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000005201';
select lives_ok(
  $$select public.cerrar_posicion(current_setting('integracion_ajustes.p1')::uuid, 2010, 'manual', 1.5,
                                  'https://ejemplo.invalid/c.png', null)$$,
  'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (9) el dueño cierra P1'
);
select ok((select p.estado = 'cerrada' and p.motivo_cierre = 'manual'
             from public.posiciones p where p.id = current_setting('integracion_ajustes.p1')::uuid),
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (9) P1 queda cerrada con motivo manual');
select is((select count(*)::int from public.riesgo_abierto r
            where r.posicion_id = current_setting('integracion_ajustes.p1')::uuid), 0,
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (9) riesgo_abierto no tiene filas de P1');
select ok((select j.estado = 'ejecutada' and j.posicion_id = current_setting('integracion_ajustes.p1')::uuid
                  and j.r_real is not null
             from public.journal j where j.senal_id = '00000000-0000-4000-8000-000000005231'),
          'INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre · (9) journal trae S1 ejecutada con su posición y r_real');
reset role;

-- ═══════════════════════ C7 · la orden no llenada cancela la señal y no va al CSV ═══════════════════════
-- S2 llevada como S1 en C6 (1)–(5) hasta ejecutada, con su posición P2 abierta.
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
insert into public.eventos_webhook (id, alert_name, symbol, bar_time, payload, ip_origen) values (
  '00000000-0000-4000-8000-000000005222', 'largo', 'PRUEBAA', '2026-03-04T22:00:00Z',
  '{"v":1,"s":"largo","sym":"PRUEBAA","t":1772661600000,"c":1995,"ema20":1980,"ema50":1960,"ema200":1900,"rsi14":55,"atr14":20,"hi":2000,"lo":1990}',
  '52.89.214.238'
);
insert into public.senales (id, evento_id, combinacion_id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo,
                            pasos, vence_en, input_snapshot) values (
  '00000000-0000-4000-8000-000000005232', '00000000-0000-4000-8000-000000005222', '00000000-0000-4000-8000-000000005211',
  'pruebaa', 'E5', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day', '{"atr14":20,"timeframe":"1d"}'
);
insert into public.notificaciones (id, tipo, canal, estado, payload) values
  ('00000000-0000-4000-8000-000000005243', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000005232"}'),
  ('00000000-0000-4000-8000-000000005244', 'senal', 'pushover', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000005232"}');
do $$ begin
  perform public.tomar_notificacion('00000000-0000-4000-8000-000000005243');
  perform public.marcar_notificacion('00000000-0000-4000-8000-000000005243', 'enviada', null);
  perform public.marcar_notificacion('00000000-0000-4000-8000-000000005244', 'enviada', null);
end $$;
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000005232'), 'notificada',
          'INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV · S2 queda notificada tras los dos avisos');
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000005201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000005201';
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000005232', 'ejecutada', 2001.5, null)$$,
                'INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV · el dueño ejecuta S2 (notificada)');
reset role;
do $$ begin
  perform set_config('integracion_ajustes.p2',
                     (select p.id::text from public.posiciones p where p.senal_id = '00000000-0000-4000-8000-000000005232'), true);
end $$;

set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000005201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000005201';
select lives_ok($$select public.cerrar_posicion(current_setting('integracion_ajustes.p2')::uuid, null, 'no_llenada', null, null, null)$$,
                'INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV · el dueño cierra P2 como no_llenada');
select ok((select p.estado = 'cerrada' and p.motivo_cierre = 'no_llenada' and p.resultado_usd is null
             from public.posiciones p where p.id = current_setting('integracion_ajustes.p2')::uuid),
          'INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV · P2 queda cerrada, no_llenada y sin resultado_usd');
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000005232'), 'cancelada',
          'INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV · S2 queda cancelada');
select is((select j.estado from public.journal j where j.senal_id = '00000000-0000-4000-8000-000000005232'), 'cancelada',
          'INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV · journal trae S2 cancelada');
-- La consulta del CSV del contador (RF-34 C2), leída como dueño.
select lives_ok(
  $$select cerrada_en, activo_id, resultado_usd, dolar_observado, resultado_clp, swap_usd from public.journal
     where cerrada_en is not null and motivo_cierre <> 'no_llenada'$$,
  'INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV · el dueño corre la consulta del CSV'
);
select is((select count(*)::int from public.journal
            where cerrada_en is not null and motivo_cierre <> 'no_llenada'
              and posicion_id = current_setting('integracion_ajustes.p2')::uuid), 0,
          'INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV · el CSV no trae ninguna fila de P2');
select is((select count(*)::int from public.journal
            where cerrada_en is not null and motivo_cierre <> 'no_llenada'
              and posicion_id = current_setting('integracion_ajustes.p1')::uuid), 1,
          'INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV · el CSV sí trae la fila de P1');
reset role;

-- ═══════════════ C8 · las métricas del mes usan la versión 1 y dejan fuera la no llenada ═══════════════
-- Cuatro posiciones cerradas más de la misma combinación (como postgres: preparación del dato, S4).
insert into public.senales (id, combinacion_id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo, pasos) values
  ('00000000-0000-4000-8000-000000005233', '00000000-0000-4000-8000-000000005211', 'pruebaa', 'E5', 'largo', 'ejecutada', 2000, 1970, 2060, 10),
  ('00000000-0000-4000-8000-000000005234', '00000000-0000-4000-8000-000000005211', 'pruebaa', 'E5', 'largo', 'ejecutada', 2000, 1970, 2060, 10),
  ('00000000-0000-4000-8000-000000005235', '00000000-0000-4000-8000-000000005211', 'pruebaa', 'E5', 'largo', 'ejecutada', 2000, 1970, 2060, 10),
  ('00000000-0000-4000-8000-000000005236', '00000000-0000-4000-8000-000000005211', 'pruebaa', 'E5', 'largo', 'ejecutada', 2000, 1970, 2060, 10);
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos,
                               motivo_cierre, resultado_usd) values
  ('00000000-0000-4000-8000-000000005253', '00000000-0000-4000-8000-000000005233', 'pruebaa', 'largo', 'cerrada', 2000, 1970, 1970, 2060, 10, 'stop', -100),
  ('00000000-0000-4000-8000-000000005254', '00000000-0000-4000-8000-000000005234', 'pruebaa', 'largo', 'cerrada', 2000, 1970, 1970, 2060, 10, 'stop', -100),
  ('00000000-0000-4000-8000-000000005255', '00000000-0000-4000-8000-000000005235', 'pruebaa', 'largo', 'cerrada', 2000, 1970, 1970, 2060, 10, 'stop', -50),
  ('00000000-0000-4000-8000-000000005256', '00000000-0000-4000-8000-000000005236', 'pruebaa', 'largo', 'cerrada', 2000, 1970, 1970, 2060, 10, 'stop', -50);
-- `cerrada_en` de las seis, a los días 10 a 15 del mes anterior (UTC), en el orden P1, P2 y las cuatro.
update public.posiciones p
   set cerrada_en = ((date_trunc('month', now() at time zone 'UTC') - interval '1 month')
                     + (v.dia - 1) * interval '1 day' + interval '12 hours') at time zone 'UTC'
  from (values
    (current_setting('integracion_ajustes.p1')::uuid, 10),
    (current_setting('integracion_ajustes.p2')::uuid, 11),
    ('00000000-0000-4000-8000-000000005253'::uuid, 12),
    ('00000000-0000-4000-8000-000000005254'::uuid, 13),
    ('00000000-0000-4000-8000-000000005255'::uuid, 14),
    ('00000000-0000-4000-8000-000000005256'::uuid, 15)
  ) as v (id, dia)
 where p.id = v.id;

select is((select (p.contenido #>> '{capital,base_usd}')::numeric from public.parametros p where p.version = 1), 5000::numeric,
          'INT-1 T3 · C8 · las métricas del mes usan la versión 1 y dejan fuera la no llenada · parametros versión 1 trae capital.base_usd 5000');
-- Lo esperado, calculado como postgres con la misma función de la base (caida_maxima_pct no es de authenticated).
do $$ begin
  perform set_config('integracion_ajustes.jobs_refrescar',
                     (select count(*)::text from public.jobs_runs j where j.job = 'refrescar_metricas' and j.estado = 'ok'), true);
  perform set_config('integracion_ajustes.caida',
                     (select public.caida_maxima_pct(
                               array_agg(p.resultado_usd order by p.cerrada_en, p.id),
                               (select (pa.contenido #>> '{capital,base_usd}')::numeric from public.parametros pa where pa.version = 1))::text
                        from public.posiciones p
                        join public.senales s on s.id = p.senal_id
                       where s.combinacion_id = '00000000-0000-4000-8000-000000005211'
                         and p.estado = 'cerrada' and p.motivo_cierre <> 'no_llenada'), true);
end $$;
select ok(current_setting('integracion_ajustes.caida')::numeric > 5.9
          and current_setting('integracion_ajustes.caida')::numeric < 6,
          'INT-1 T3 · C8 · las métricas del mes usan la versión 1 y dejan fuera la no llenada · la caída esperada de los 5 resultados con 5000 es 5,99 %');

select lives_ok($$select public.refrescar_metricas()$$,
                'INT-1 T3 · C8 · las métricas del mes usan la versión 1 y dejan fuera la no llenada · postgres corre refrescar_metricas()');
select is((select count(*)::int from public.jobs_runs j where j.job = 'refrescar_metricas' and j.estado = 'ok'),
          current_setting('integracion_ajustes.jobs_refrescar')::int + 1,
          'INT-1 T3 · C8 · las métricas del mes usan la versión 1 y dejan fuera la no llenada · jobs_runs gana 1 fila refrescar_metricas ok');

set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000005201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000005201';
select ok(
  (select count(*) = 1
          and bool_and(m.operaciones = 5 and m.operaciones_cerradas_total = 5 and m.estado_caida = 'medida'
                       and m.drawdown_max_pct = current_setting('integracion_ajustes.caida')::numeric
                       and m.drawdown_diseno_pct is null and m.propuesta_pausa = false)
     from public.metricas_mensuales m
    where m.combinacion_id = '00000000-0000-4000-8000-000000005211'
      and m.mes = (date_trunc('month', now() at time zone 'UTC') - interval '1 month')::date),
  'INT-1 T3 · C8 · las métricas del mes usan la versión 1 y dejan fuera la no llenada · la fila del mes anterior trae 5 operaciones, 5 cerradas, caída medida igual a caida_maxima_pct, sin diseño y sin propuesta'
);
select lives_ok(
  $$select combinacion_id, mes, operaciones, profit_factor, drawdown_max_pct, expectativa_r, acierto_pct,
           ignoradas_ganadoras, salidas_regla_dura_al_objetivo, propuesta_pausa, motivo_pausa,
           operaciones_cerradas_total, estado_caida, drawdown_diseno_pct, umbral_caida_pct, empates_sin_resolver
      from public.metricas_mensuales$$,
  'INT-1 T3 · C8 · las métricas del mes usan la versión 1 y dejan fuera la no llenada · el dueño lee las 16 columnas de COLUMNAS_METRICAS'
);
reset role;

-- ═══════════════ C9 · solo el dueño escribe; métricas para dueño y lector ═══════════════
-- S3 llevada a ejecutada con su posición P3 abierta (stop 1970).
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
insert into public.eventos_webhook (id, alert_name, symbol, bar_time, payload, ip_origen) values (
  '00000000-0000-4000-8000-000000005223', 'largo', 'PRUEBAA', '2026-03-05T22:00:00Z',
  '{"v":1,"s":"largo","sym":"PRUEBAA","t":1772748000000,"c":1995,"ema20":1980,"ema50":1960,"ema200":1900,"rsi14":55,"atr14":20,"hi":2000,"lo":1990}',
  '52.89.214.238'
);
insert into public.senales (id, evento_id, combinacion_id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo,
                            pasos, vence_en, input_snapshot) values (
  '00000000-0000-4000-8000-000000005237', '00000000-0000-4000-8000-000000005223', '00000000-0000-4000-8000-000000005211',
  'pruebaa', 'E5', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day', '{"atr14":20,"timeframe":"1d"}'
);
reset role;
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000005201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000005201';
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000005237', 'ejecutada', 2001.5, null)$$,
                'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el dueño ejecuta S3');
reset role;
do $$ begin
  perform set_config('integracion_ajustes.p3',
                     (select p.id::text from public.posiciones p where p.senal_id = '00000000-0000-4000-8000-000000005237'), true);
  perform set_config('integracion_ajustes.parametros', (select count(*)::text from public.parametros), true);
end $$;

-- Lo que ve quien llama en metricas_mensuales (corre con sus permisos).
create function pg_temp.metricas() returns integer language sql stable as $$
  select count(*)::int from public.metricas_mensuales
$$;

-- El lector: no escribe por ninguna de las cuatro y lee las métricas como el dueño.
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000005202","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000005202';
select throws_ok($$select public.mover_stop(current_setting('integracion_ajustes.p3')::uuid, 1985)$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el lector no mueve el stop');
select throws_ok($$select public.cerrar_posicion(current_setting('integracion_ajustes.p3')::uuid, null, 'no_llenada', null, null, null)$$,
                 '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el lector no cierra como no_llenada');
select throws_ok($$select public.nueva_version_parametros('{"capital":{"base_usd":5000}}', 'Prueba', false)$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el lector no publica parámetros');
select throws_ok($$select public.refrescar_metricas()$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el lector no refresca las métricas');
do $$ begin perform set_config('integracion_ajustes.metricas_lector', pg_temp.metricas()::text, true); end $$;

-- El usuario sin fila: tampoco escribe y no ve métricas.
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000005203","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000005203';
select throws_ok($$select public.mover_stop(current_setting('integracion_ajustes.p3')::uuid, 1985)$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el usuario sin fila no mueve el stop');
select throws_ok($$select public.cerrar_posicion(current_setting('integracion_ajustes.p3')::uuid, null, 'no_llenada', null, null, null)$$,
                 '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el usuario sin fila no cierra como no_llenada');
select throws_ok($$select public.nueva_version_parametros('{"capital":{"base_usd":5000}}', 'Prueba', false)$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el usuario sin fila no publica parámetros');
select throws_ok($$select public.refrescar_metricas()$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el usuario sin fila no refresca las métricas');
select is(pg_temp.metricas(), 0,
          'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el usuario sin fila cuenta 0 filas en metricas_mensuales');
reset role;

-- anon: nada.
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select throws_ok($$select public.mover_stop(current_setting('integracion_ajustes.p3')::uuid, 1985)$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · anon no mueve el stop');
select throws_ok($$select public.cerrar_posicion(current_setting('integracion_ajustes.p3')::uuid, null, 'no_llenada', null, null, null)$$,
                 '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · anon no cierra como no_llenada');
select throws_ok($$select public.nueva_version_parametros('{"capital":{"base_usd":5000}}', 'Prueba', false)$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · anon no publica parámetros');
select throws_ok($$select public.refrescar_metricas()$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · anon no refresca las métricas');
select throws_ok($$select count(*) from public.metricas_mensuales$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · anon no lee metricas_mensuales');
reset role;

-- Nada cambió con los doce intentos.
select ok((select p.estado = 'abierta' and p.stop_actual = 1970 and p.desviacion = false
             from public.posiciones p where p.id = current_setting('integracion_ajustes.p3')::uuid),
          'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · P3 sigue abierta con stop_actual 1970 y sin desviación');
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000005237'), 'ejecutada',
          'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · S3 sigue ejecutada');
select is((select count(*)::int from public.parametros), current_setting('integracion_ajustes.parametros')::int,
          'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · parametros no gana filas');

-- El dueño: tampoco refresca ni escribe directo; lee las mismas métricas que el lector.
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000005201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000005201';
select throws_ok($$select public.refrescar_metricas()$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el dueño no refresca las métricas');
select throws_ok($$update public.posiciones set stop_actual = 1$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el dueño no hace UPDATE directo a posiciones');
select throws_ok($$insert into public.parametros (version, contenido, motivo, vigente, emergencia, creado_por)
                   values (99, '{"capital":{"base_usd":5000}}', 'Prueba', false, false, 'prueba')$$, '42501', null,
                 'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · el dueño no inserta directo en parametros');
select ok(pg_temp.metricas() >= 1 and pg_temp.metricas() = current_setting('integracion_ajustes.metricas_lector')::int,
          'INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector · dueño y lector cuentan las mismas filas (≥ 1) en metricas_mensuales');
reset role;

select * from finish();
rollback;
