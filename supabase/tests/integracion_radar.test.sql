-- pgTAP · integracion_radar (tarea 132 · INT-1 · C9, C10 y C11 · Spec §4.2 Flujos B, C y D · §6.1 · §6.3 · §6.4 ·
-- §1.5 regla 7 · RNF-03). Corre con `pnpm supabase test db` contra la base local (todas las migraciones + semilla). Todo
-- dentro de una transacción que se deshace al final: los secretos de Vault (valores inventados, los de RF-22 C2 y RF-29
-- C2) y las filas. pg_net envía los pedidos solo después del commit, así que con el `rollback` final no sale ninguna
-- llamada real (RT-08). Datos inventados; correos @ejemplo.invalid.
-- Orden: C10 (del aviso al journal por las RPC reales) → C11 (vencida, ignorada y rechazada en el journal) → C9 (permisos
-- de los tres roles y anon, sobre lo que dejaron C10 y C11 más una fila en cada tabla del radar). C9 va al final porque
-- C10 (1) publica la primera versión de parámetros del mes y C10 (6) cuenta una sola posición abierta.
-- Lo escribió el constructor (bloque 10 de #132): el candado del probador no deja escribir `supabase/tests/*.test.sql`.
begin;
select plan(64);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000003201', 'dueno-integracion-radar@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000003202', 'lector-integracion-radar@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000003203', 'sin-fila-integracion-radar@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000003201', 'dueno-integracion-radar@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-000000003202', 'lector-integracion-radar@ejemplo.invalid', 'lector');

-- Activo de prueba fuera de todo clúster (como en 01-spec-RF-33.md §5) y su combinación E5 · 1d activa.
insert into public.activos (id, nombre, paso, valor_por_paso, margen_pct, instrumento_vivo) values
  ('pruebaa', 'Activo de prueba A', 0.1, 0.1, 5, 'XAUUSD')
on conflict (id) do update
  set nombre = excluded.nombre, paso = excluded.paso, valor_por_paso = excluded.valor_por_paso,
      margen_pct = excluded.margen_pct, instrumento_vivo = excluded.instrumento_vivo;
insert into public.combinaciones (id, estrategia_id, activo_id, timeframe, decision, motivo, decidido_por, params_hash, variante_gestion, veto_macro)
values ('00000000-0000-4000-8000-000000003211', 'E5', 'pruebaa', '1d', 'activa', 'prueba de integración',
        'criterios pre-registrados', 'hash-prueba', 'sin_be', false);

-- Vault con los valores de prueba de RF-22 C2 y RF-29 C2 (inventados).
do $$ begin perform vault.create_secret('http://host.docker.internal:54321', 'supabase_url'); end $$;
do $$ begin perform vault.create_secret('clave-de-prueba-no-real', 'service_role_key'); end $$;
do $$ begin perform vault.create_secret('http://host.docker.internal:5678/webhook/pruebas/notificar', 'n8n_notificar_url'); end $$;
do $$ begin perform vault.create_secret('secreto-hmac-de-prueba', 'n8n_webhook_secret'); end $$;

-- Pedidos de la cola de pg_net, con el cuerpo como jsonb (se lee como postgres).
create function pg_temp.cola() returns table (url text, headers jsonb, cuerpo jsonb) language sql stable as $$
  select q.url, q.headers, convert_from(q.body, 'utf8')::jsonb from net.http_request_queue q
$$;

-- ═══════════════════════════════ C10 · del aviso al journal por las RPC reales ═══════════════════════════════
-- (1) El dueño publica la primera versión de parámetros (con los clústeres que exige limite_posiciones()).
-- Sin la versión 1 que carga 0023 (tanda #152, RF-20): con ella, la de este mes chocaría con una_vez_al_mes.
delete from public.parametros;
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000003201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000003201';
select lives_ok(
  $$select public.nueva_version_parametros(
      '{"capital":{"base_usd":5000},"portafolio":{"riesgo_abierto_max_pct":3,"clusters":{},"anti_usd_largos":[]}}',
      'Primera versión de prueba', false)$$,
  'C10 · del aviso al journal por las RPC reales · (1) el dueño publica la primera versión de parámetros'
);
select is((select count(*)::int from public.parametros where vigente), 1,
          'C10 · del aviso al journal por las RPC reales · (1) parametros tiene 1 fila vigente');
select ok((select t.capital_usd = 5000 and t.limite_pct = 3 from public.riesgo_abierto_total t),
          'C10 · del aviso al journal por las RPC reales · (1) riesgo_abierto_total da capital 5000 y límite 3 %');
reset role;

-- (2) service_role inserta la fila que deja `ingest` con el aviso P (alert_name = s, symbol, bar_time y payload sin k).
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
insert into public.eventos_webhook (id, alert_name, symbol, bar_time, payload, ip_origen) values (
  '00000000-0000-4000-8000-000000003221', 'largo', 'XAUUSD', '2026-03-03T22:00:00Z',
  '{"v":1,"s":"largo","sym":"XAUUSD","t":1772575200000,"c":1995,"ema20":1980,"ema50":1960,"ema200":1900,"rsi14":55,"atr14":20,"hi":2000,"lo":1990}',
  '52.89.214.238'
);
reset role;
select is((select count(*)::int from public.jobs_runs j
            where j.job = 'lanzar_detectar' and j.estado = 'ok'
              and j.detalle ->> 'evento_id' = '00000000-0000-4000-8000-000000003221'), 1,
          'C10 · del aviso al journal por las RPC reales · (2) jobs_runs gana 1 fila lanzar_detectar ok');
select is((select count(*)::int from pg_temp.cola() c
            where c.url = 'http://host.docker.internal:54321/functions/v1/detectar'
              and c.cuerpo = '{"evento_id": "00000000-0000-4000-8000-000000003221"}'::jsonb), 1,
          'C10 · del aviso al journal por las RPC reales · (2) la cola de pg_net gana 1 pedido a /functions/v1/detectar');

-- (3) service_role inserta, como `detectar`, la señal nueva (input_snapshot con el aviso sin k y atr14 arriba) y sus dos avisos.
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
insert into public.senales (id, evento_id, combinacion_id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo,
                            pasos, vence_en, input_snapshot) values (
  '00000000-0000-4000-8000-000000003231', '00000000-0000-4000-8000-000000003221', '00000000-0000-4000-8000-000000003211',
  'pruebaa', 'E5', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day',
  '{"aviso":{"v":1,"s":"largo","sym":"XAUUSD","t":1772575200000,"c":1995,"ema20":1980,"ema50":1960,"ema200":1900,"rsi14":55,"atr14":20,"hi":2000,"lo":1990},"atr14":20,"alert_name":"e5_pruebaa_1d","timeframe":"1d"}'
);
insert into public.notificaciones (id, tipo, canal, estado, payload) values
  ('00000000-0000-4000-8000-000000003241', 'senal', 'email', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000003231"}'),
  ('00000000-0000-4000-8000-000000003242', 'senal', 'pushover', 'pendiente', '{"senal_id": "00000000-0000-4000-8000-000000003231"}');
reset role;
select is((select count(*)::int from public.jobs_runs j
            where j.job = 'avisar_notificacion' and j.estado = 'ok'
              and j.detalle ->> 'notificacion_id' in ('00000000-0000-4000-8000-000000003241',
                                                     '00000000-0000-4000-8000-000000003242')), 2,
          'C10 · del aviso al journal por las RPC reales · (3) jobs_runs gana 2 filas avisar_notificacion ok');
select is((select count(*)::int from pg_temp.cola() c
            where c.headers ? 'X-Radar-Signature'
              and c.cuerpo ->> 'notificacion_id' in ('00000000-0000-4000-8000-000000003241',
                                                    '00000000-0000-4000-8000-000000003242')), 2,
          'C10 · del aviso al journal por las RPC reales · (3) la cola gana 2 pedidos con cabecera X-Radar-Signature');

-- (4) n8n devuelve el email como enviado: lanza `redactar`.
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
select lives_ok($$select public.marcar_notificacion('00000000-0000-4000-8000-000000003241', 'enviada', null)$$,
                'C10 · del aviso al journal por las RPC reales · (4) service_role marca el email como enviado');
reset role;
select is((select estado from public.notificaciones where id = '00000000-0000-4000-8000-000000003241'), 'enviada',
          'C10 · del aviso al journal por las RPC reales · (4) la notificación email queda enviada');
select is((select count(*)::int from pg_temp.cola() c
            where c.url = 'http://host.docker.internal:54321/functions/v1/redactar'
              and c.cuerpo = '{"senal_id": "00000000-0000-4000-8000-000000003231"}'::jsonb), 1,
          'C10 · del aviso al journal por las RPC reales · (4) la cola gana 1 pedido a /functions/v1/redactar con el senal_id');
select is((select count(*)::int from public.jobs_runs j
            where j.job = 'lanzar_redactar' and j.estado = 'ok'
              and j.detalle ->> 'senal_id' = '00000000-0000-4000-8000-000000003231'), 1,
          'C10 · del aviso al journal por las RPC reales · (4) jobs_runs gana 1 fila lanzar_redactar ok');

-- (5) `redactar` guarda la explicación con el prompt 1.
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
select lives_ok(
  $$select public.guardar_explicacion(
      '00000000-0000-4000-8000-000000003231',
      '{"linea_1":"a","linea_2":"b","linea_3":"c","linea_4":"d","linea_5":"e","incoherencias":[]}',
      (select p.id from public.prompts p where p.nombre = 'explicacion' and p.version = 1),
      false)$$,
  'C10 · del aviso al journal por las RPC reales · (5) service_role guarda la explicación'
);
reset role;
select ok(
  (select s.estado = 'notificada'
          and s.explicacion = '{"linea_1":"a","linea_2":"b","linea_3":"c","linea_4":"d","linea_5":"e","incoherencias":[]}'::jsonb
          and s.llm_rechazado = false
          and s.entrada = 2000 and s.stop = 1970 and s.objetivo = 2060 and s.pasos = 10
     from public.senales s where s.id = '00000000-0000-4000-8000-000000003231'),
  'C10 · del aviso al journal por las RPC reales · (5) la señal queda notificada (tanda #152 · RF-29), con la explicación, sin rechazo y sus números sin cambio'
);

-- (6) El dueño la ejecuta: abre la posición.
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000003201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000003201';
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000003231', 'ejecutada', 2001.5, null)$$,
                'C10 · del aviso al journal por las RPC reales · (6) el dueño ejecuta la señal');
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000003231'), 'ejecutada',
          'C10 · del aviso al journal por las RPC reales · (6) la señal queda ejecutada');
select ok(
  (select count(*) = 1
          and bool_and(p.estado = 'abierta' and p.entrada_real = 2001.5 and p.stop_actual = 1970 and p.objetivo = 2060
                       and p.atr_entrada = 20)
     from public.posiciones p where p.senal_id = '00000000-0000-4000-8000-000000003231'),
  'C10 · del aviso al journal por las RPC reales · (6) 1 posición abierta con entrada 2001,5, stop 1970, objetivo 2060 y ATR 20'
);
select ok(
  (select count(*) = 1 and bool_and(abs(r.riesgo_usd - 31.5) <= 0.000001)
          and bool_and(r.posicion_id = (select p.id from public.posiciones p
                                         where p.senal_id = '00000000-0000-4000-8000-000000003231'))
     from public.riesgo_abierto r),
  'C10 · del aviso al journal por las RPC reales · (6) riesgo_abierto tiene 1 fila de esa posición con 31,5 USD'
);
select is((select t.posiciones_abiertas from public.riesgo_abierto_total t), 1,
          'C10 · del aviso al journal por las RPC reales · (6) riesgo_abierto_total.posiciones_abiertas = 1');
reset role;

-- (7) Llega una vela posterior de XAUUSD («ninguna»): el guardián la ve.
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
insert into public.eventos_webhook (id, alert_name, symbol, bar_time, payload, ip_origen) values (
  '00000000-0000-4000-8000-000000003222', 'ninguna', 'XAUUSD', '2026-03-04T22:00:00Z',
  '{"v":1,"s":"ninguna","sym":"XAUUSD","t":1772661600000,"c":2010,"ema20":1980,"ema50":1980,"ema200":1900,"rsi14":55,"atr14":20,"hi":2020,"lo":2005}',
  '52.89.214.238'
);
select ok(
  (select g.estrategia_id = 'E5' and g.timeframe = '1d'
          and g.velas @> '[{"close": 2010, "high": 2020, "low": 2005, "ema50": 1980}]'::jsonb
     from public.posiciones_guardian() g
    where g.id = (select p.id from public.posiciones p where p.senal_id = '00000000-0000-4000-8000-000000003231')),
  'C10 · del aviso al journal por las RPC reales · (7) posiciones_guardian() da E5 · 1d y la vela 2010 / 2020 / 2005 / EMA50 1980'
);

-- (8) El guardián registra la regla t15: encola el 🟠 por email y Pushover.
select lives_ok(
  $$select public.registrar_evaluacion_guardian(
      (select p.id from public.posiciones p where p.senal_id = '00000000-0000-4000-8000-000000003231'),
      current_date, 't15', 'cerrar', '{"dias":15,"r_flotante":0.2}')$$,
  'C10 · del aviso al journal por las RPC reales · (8) service_role registra la evaluación t15 · cerrar'
);
select is(
  (select count(*)::int from public.notificaciones n
    where n.tipo = 'cerrar' and n.prioridad = 'alta' and n.estado = 'pendiente'
      and n.payload ->> 'posicion_id' = (select p.id::text from public.posiciones p
                                          where p.senal_id = '00000000-0000-4000-8000-000000003231')),
  2,
  'C10 · del aviso al journal por las RPC reales · (8) notificaciones gana 2 filas cerrar alta pendiente'
);
select ok(
  (select t -> 'datos' -> 'evaluacion' ->> 'r_flotante' = '0.2' and t -> 'datos' -> 'activo' ->> 'nombre' = 'Activo de prueba A'
     from (select public.tomar_notificacion(
                    (select n.id from public.notificaciones n
                      where n.tipo = 'cerrar'
                        and n.payload ->> 'posicion_id' = (select p.id::text from public.posiciones p
                                                            where p.senal_id = '00000000-0000-4000-8000-000000003231')
                      order by n.canal limit 1)) as t) x),
  'C10 · del aviso al journal por las RPC reales · (8) tomar_notificacion trae r_flotante 0.2 y el nombre de pruebaa'
);
reset role;

-- (9) El dueño cierra a mano en el broker y lo registra.
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000003201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000003201';
select lives_ok(
  $$select public.cerrar_posicion(
      (select p.id from public.posiciones p where p.senal_id = '00000000-0000-4000-8000-000000003231'),
      1990, 'manual', 1.5, 'https://ejemplo.invalid/c.png', null)$$,
  'C10 · del aviso al journal por las RPC reales · (9) el dueño cierra la posición'
);
select ok(
  (select p.estado = 'cerrada' and p.r_real is not null and p.motivo_cierre = 'manual'
     from public.posiciones p where p.senal_id = '00000000-0000-4000-8000-000000003231'),
  'C10 · del aviso al journal por las RPC reales · (9) la posición queda cerrada, con r_real y motivo manual'
);
select is((select count(*)::int from public.riesgo_abierto), 0,
          'C10 · del aviso al journal por las RPC reales · (9) riesgo_abierto queda sin filas');
select ok(
  (select j.estado = 'ejecutada' and j.posicion_id = p.id
          and j.r_real = p.r_real and j.resultado_usd = p.resultado_usd and j.swap_usd = p.swap_usd
          and j.cerrada_en = p.cerrada_en
     from public.journal j join public.posiciones p on p.senal_id = j.senal_id
    where j.senal_id = '00000000-0000-4000-8000-000000003231'),
  'C10 · del aviso al journal por las RPC reales · (9) journal trae la señal ejecutada con la posición, r_real, resultado, swap y cierre'
);

-- (10) Una segunda decisión sobre la misma señal falla: no abre otra posición.
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000003231', 'ejecutada', 2001.5, null)$$,
                 'P0001', null,
                 'C10 · del aviso al journal por las RPC reales · (10) decidir otra vez la misma señal lanza error');
reset role;
select is((select count(*)::int from public.posiciones where senal_id = '00000000-0000-4000-8000-000000003231'), 1,
          'C10 · del aviso al journal por las RPC reales · (10) sigue habiendo 1 sola posición de esa señal');

-- ═══════════════════════════════ C11 · vencida, ignorada y rechazada en el journal ═══════════════════════════════
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
insert into public.eventos_webhook (id, alert_name, symbol, bar_time, payload) values
  ('00000000-0000-4000-8000-000000003223', 'largo', 'XAUUSD', '2026-03-05T22:00:00Z', '{"s":"largo","sym":"XAUUSD"}'),
  ('00000000-0000-4000-8000-000000003224', 'largo', 'XAUUSD', '2026-03-06T22:00:00Z', '{"s":"largo","sym":"XAUUSD"}'),
  ('00000000-0000-4000-8000-000000003225', 'largo', 'XAUUSD', '2026-03-09T22:00:00Z', '{"s":"largo","sym":"XAUUSD"}');
insert into public.senales (id, evento_id, combinacion_id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo,
                            pasos, vence_en, motivo_rechazo) values
  ('00000000-0000-4000-8000-000000003232', '00000000-0000-4000-8000-000000003223', '00000000-0000-4000-8000-000000003211',
   'pruebaa', 'E5', 'largo', 'nueva', 2000, 1970, 2060, 10, now() - interval '1 minute', null),
  ('00000000-0000-4000-8000-000000003233', '00000000-0000-4000-8000-000000003224', '00000000-0000-4000-8000-000000003211',
   'pruebaa', 'E5', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day', null),
  ('00000000-0000-4000-8000-000000003234', '00000000-0000-4000-8000-000000003225', '00000000-0000-4000-8000-000000003211',
   'pruebaa', 'E5', 'largo', 'rechazada', 2000, 1970, 2060, 10, null, 'cluster_lleno');
reset role;

select lives_ok($$select public.vencer_senales()$$,
                'C11 · vencida, ignorada y rechazada quedan en el journal con motivo · postgres corre vencer_senales()');

set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000003201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000003201';
select throws_like($$select public.decidir_senal('00000000-0000-4000-8000-000000003232', 'ejecutada', 2001.5, null)$$,
                   '%senal_vencida%',
                   'C11 · vencida, ignorada y rechazada quedan en el journal con motivo · decidir V lanza senal_vencida');
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000003233', 'ignorada', null, 'Llegué tarde a la ventana')$$,
                'C11 · vencida, ignorada y rechazada quedan en el journal con motivo · el dueño ignora I con motivo');
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000003232'), 'vencida',
          'C11 · vencida, ignorada y rechazada quedan en el journal con motivo · V queda vencida');
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000003233'), 'ignorada',
          'C11 · vencida, ignorada y rechazada quedan en el journal con motivo · I queda ignorada');
select is(
  (select jsonb_agg(jsonb_build_object('estado', j.estado, 'motivo', j.motivo, 'posicion_id', j.posicion_id) order by j.senal_id)
     from public.journal j
    where j.senal_id in ('00000000-0000-4000-8000-000000003232', '00000000-0000-4000-8000-000000003233',
                         '00000000-0000-4000-8000-000000003234')),
  '[{"estado": "vencida", "motivo": null, "posicion_id": null},
    {"estado": "ignorada", "motivo": "Llegué tarde a la ventana", "posicion_id": null},
    {"estado": "rechazada", "motivo": "cluster_lleno", "posicion_id": null}]'::jsonb,
  'C11 · vencida, ignorada y rechazada quedan en el journal con motivo · el journal trae las tres con su motivo y sin posición'
);
select lives_ok(
  $$select senal_id, senal_creada_en, activo_id, lado, estado, motivo, r_real, costo_total_usd, notas from public.journal$$,
  'C11 · vencida, ignorada y rechazada quedan en el journal con motivo · el dueño lee las columnas de COLUMNAS_JOURNAL (RF-34 C1)'
);
select lives_ok(
  $$select cerrada_en, resultado_usd, dolar_observado, swap_usd from public.journal$$,
  'C11 · vencida, ignorada y rechazada quedan en el journal con motivo · el dueño lee las columnas del contador (RF-34 C9)'
);
reset role;

-- ═══════════════════════════════ C9 · permisos de los tres roles y anon ═══════════════════════════════
-- Una fila en cada tabla del radar (como en 01-spec-RF-20.md C10), una señal nueva, una posición abierta de pruebaa, una
-- notificación fallida y una fila de alertas_tv de pruebaa. Los eventos y la evaluación ya los dejaron C10 y C11.
insert into public.eventos_webhook (id, alert_name, symbol, bar_time, payload) values
  ('00000000-0000-4000-8000-000000003226', 'largo', 'XAUUSD', '2026-03-10T22:00:00Z', '{"s":"largo","sym":"XAUUSD"}'),
  ('00000000-0000-4000-8000-000000003227', 'largo', 'XAUUSD', '2026-03-11T22:00:00Z', '{"s":"largo","sym":"XAUUSD"}');
insert into public.senales (id, evento_id, combinacion_id, activo_id, estrategia_id, lado, estado, entrada, stop, objetivo,
                            pasos, vence_en) values
  ('00000000-0000-4000-8000-000000003235', '00000000-0000-4000-8000-000000003226', '00000000-0000-4000-8000-000000003211',
   'pruebaa', 'E5', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day'),
  ('00000000-0000-4000-8000-000000003236', '00000000-0000-4000-8000-000000003227', '00000000-0000-4000-8000-000000003211',
   'pruebaa', 'E5', 'largo', 'ejecutada', 2000, 1970, 2060, 10, null);
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos) values
  ('00000000-0000-4000-8000-000000003251', '00000000-0000-4000-8000-000000003236', 'pruebaa', 'largo', 'abierta', 2000, 1970,
   1970, 2060, 10);
insert into public.notificaciones (id, tipo, canal, estado, intentos, payload, error) values
  ('00000000-0000-4000-8000-000000003243', 'senal', 'email', 'fallida', 3, '{"senal_id": "00000000-0000-4000-8000-000000003235"}',
   'sin_respuesta');
insert into public.alertas_tv (activo_id, alert_name, ultimo_latido, estado) values ('pruebaa', 'e5_pruebaa_1d', now(), 'sana');
insert into public.parametros_semana (semana, escalon_riesgo_pct, drawdown_pct) values (date_trunc('week', now())::date, 1, 0);
insert into public.eventos_macro (fecha_utc, pais, evento, impacto, fuente) values
  ('2026-03-18T18:00:00Z', 'US', 'Evento de prueba', 'alto', 'prueba');
insert into public.notas_journal (senal_id, texto) values ('00000000-0000-4000-8000-000000003233', 'Nota de prueba');

-- Lo que ve quien llama en las tablas y vistas del radar (corre con sus permisos: no es security definer).
create function pg_temp.conteos() returns jsonb language sql stable as $$
  select jsonb_build_object(
    'senales', (select count(*) from public.senales),
    'posiciones', (select count(*) from public.posiciones),
    'notificaciones', (select count(*) from public.notificaciones),
    'jobs_runs', (select count(*) from public.jobs_runs),
    'alertas_tv', (select count(*) from public.alertas_tv),
    'parametros', (select count(*) from public.parametros),
    'journal', (select count(*) from public.journal),
    'riesgo_abierto', (select count(*) from public.riesgo_abierto),
    'riesgo_abierto_total', (select count(*) from public.riesgo_abierto_total),
    'semaforo_alertas_tv', (select count(*) from public.semaforo_alertas_tv(now()))
  )
$$;

-- (a) dueño y lector cuentan lo mismo (≥ 1 en cada una).
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000003201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000003201';
do $$ begin perform set_config('integracion_radar.conteos_dueno', pg_temp.conteos()::text, true); end $$;
select ok(
  (select bool_and(e.valor::int >= 1) and count(*) = 10
     from jsonb_each_text(current_setting('integracion_radar.conteos_dueno')::jsonb) as e (tabla, valor)),
  'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (a) el dueño ve ≥ 1 fila en las 10 tablas y vistas'
);
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000003202","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000003202';
select is(pg_temp.conteos(), current_setting('integracion_radar.conteos_dueno')::jsonb,
          'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (a) el lector cuenta las mismas filas que el dueño');

-- (d) el lector no escribe por ninguna RPC de la pantalla.
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000003235', 'ejecutada', 2001.5, null)$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) el lector no decide una señal');
select throws_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-000000003251', 1990, 'manual', 0, 'https://ejemplo.invalid/c.png', null)$$,
                 '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) el lector no cierra una posición');
select throws_ok($$select public.reintentar_notificacion('00000000-0000-4000-8000-000000003243')$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) el lector no reintenta una notificación');
select throws_ok($$select public.nueva_version_parametros('{"capital":{"base_usd":5000}}', 'Prueba', false)$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) el lector no publica parámetros');

-- (b) el usuario sin fila no ve nada, salvo la fila única de totales en cero.
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000003203","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000003203';
select is(pg_temp.conteos(),
          '{"senales": 0, "posiciones": 0, "notificaciones": 0, "jobs_runs": 0, "alertas_tv": 0, "parametros": 0,
            "journal": 0, "riesgo_abierto": 0, "riesgo_abierto_total": 1, "semaforo_alertas_tv": 0}'::jsonb,
          'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (b) el usuario sin fila cuenta 0, salvo la fila de totales');
select is((select t.posiciones_abiertas from public.riesgo_abierto_total t), 0,
          'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (b) su fila de totales trae posiciones_abiertas = 0');

-- (d) el usuario sin fila tampoco escribe.
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000003235', 'ejecutada', 2001.5, null)$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) el usuario sin fila no decide una señal');
select throws_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-000000003251', 1990, 'manual', 0, 'https://ejemplo.invalid/c.png', null)$$,
                 '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) el usuario sin fila no cierra una posición');
select throws_ok($$select public.reintentar_notificacion('00000000-0000-4000-8000-000000003243')$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) el usuario sin fila no reintenta una notificación');
select throws_ok($$select public.nueva_version_parametros('{"capital":{"base_usd":5000}}', 'Prueba', false)$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) el usuario sin fila no publica parámetros');
reset role;

-- (c) y (d) anon no lee ni escribe.
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select throws_ok($$select * from public.senales$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (c) anon no lee senales');
select throws_ok($$select * from public.posiciones$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (c) anon no lee posiciones');
select throws_ok($$select * from public.journal$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (c) anon no lee journal');
select throws_ok($$select * from public.riesgo_abierto$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (c) anon no lee riesgo_abierto');
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000003235', 'ejecutada', 2001.5, null)$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) anon no decide una señal');
select throws_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-000000003251', 1990, 'manual', 0, 'https://ejemplo.invalid/c.png', null)$$,
                 '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) anon no cierra una posición');
select throws_ok($$select public.reintentar_notificacion('00000000-0000-4000-8000-000000003243')$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) anon no reintenta una notificación');
select throws_ok($$select public.nueva_version_parametros('{"capital":{"base_usd":5000}}', 'Prueba', false)$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) anon no publica parámetros');
reset role;

-- (d) nada cambió con los doce intentos.
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000003235'), 'nueva',
          'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) la señal sigue nueva');
select is((select count(*)::int from public.posiciones where senal_id = '00000000-0000-4000-8000-000000003235'), 0,
          'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) la señal sigue sin posición');
select ok((select p.estado = 'abierta' and p.cerrada_en is null from public.posiciones p
            where p.id = '00000000-0000-4000-8000-000000003251'),
          'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) la posición sigue abierta');
select ok((select n.estado = 'fallida' and n.intentos = 3 from public.notificaciones n
            where n.id = '00000000-0000-4000-8000-000000003243'),
          'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) la notificación sigue fallida con 3 intentos');
select ok((select count(*) = 1 and bool_and(p.vigente and p.motivo = 'Primera versión de prueba') from public.parametros p),
          'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (d) parametros sigue con 1 sola versión, la vigente de C10');

-- (e) ni el dueño escribe directo ni llama las RPC de n8n y redactar.
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000003201","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000003201';
select throws_ok($$update public.senales set estado = 'ejecutada'$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (e) el dueño no hace UPDATE directo a senales');
select throws_ok($$select public.tomar_notificacion('00000000-0000-4000-8000-000000003243')$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (e) el dueño no llama tomar_notificacion');
select throws_ok($$select public.guardar_explicacion('00000000-0000-4000-8000-000000003235', '{}', null, false)$$, '42501', null,
                 'C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC · (e) el dueño no llama guardar_explicacion');
reset role;

select * from finish();
rollback;
