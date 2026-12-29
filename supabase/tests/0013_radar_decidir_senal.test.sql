-- pgTAP · 0013_radar_decidir_senal (RF-25 · C1 a C14 · Spec §4.2 Flujo C · §6.3 · §6.4 · RN-04). Corre con
-- `pnpm supabase test db` contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al
-- final. Datos inventados, insertados como postgres; correos @ejemplo.invalid. Cada criterio parte sin posiciones salvo
-- las que nombra su «Dado» (las de antes se borran como postgres, dueño de la tabla).
begin;
select plan(65);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000001301', 'dueno-decide@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000001302', 'lector-decide@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000001303', 'sin-fila-decide@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000001301', 'dueno-decide@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-000000001302', 'lector-decide@ejemplo.invalid', 'lector');
insert into public.activos (id, nombre) values
  ('spx', 'S&P 500'), ('ndx', 'Nasdaq 100'), ('xauusd', 'Oro'), ('eurusd', 'EUR/USD'), ('usdjpy', 'USD/JPY')
on conflict (id) do nothing;
-- Sin la versión 1 que carga 0023 (tanda #152, RF-20): a lo sumo una vigente (parametros_una_vigente de 0022).
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por) values (
  '{"portafolio": {"clusters": {"risk_on": ["spx", "ndx", "btcusdt"]}, "anti_usd_largos": ["eurusd", "xauusd", "spx", "ndx", "btcusdt"]}}',
  'prueba', true, 'pgtap'
);

-- Sesión del dueño para las llamadas (el rol se pone y se saca en cada criterio).
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001301","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001301';

-- ─────────────────────────────── C1 · funciones security definer y permisos ───────────────────────────────
select has_function('public', 'decidir_senal', array['uuid', 'text', 'numeric', 'text'],
                    'C1 · funciones security definer y permisos · existe decidir_senal(uuid, text, numeric, text)');
select has_function('public', 'vencer_senales', array[]::text[],
                    'C1 · funciones security definer y permisos · existe vencer_senales()');
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.decidir_senal(uuid,text,numeric,text)'::regprocedure),
  'C1 · funciones security definer y permisos · decidir_senal es security definer con search_path vacío'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.vencer_senales()'::regprocedure),
  'C1 · funciones security definer y permisos · vencer_senales es security definer con search_path vacío'
);
select ok(has_function_privilege('authenticated', 'public.decidir_senal(uuid,text,numeric,text)', 'execute'),
          'C1 · funciones security definer y permisos · authenticated ejecuta decidir_senal');
select ok(not has_function_privilege('anon', 'public.decidir_senal(uuid,text,numeric,text)', 'execute'),
          'C1 · funciones security definer y permisos · anon no ejecuta decidir_senal');
select ok(not has_function_privilege('authenticated', 'public.vencer_senales()', 'execute'),
          'C1 · funciones security definer y permisos · authenticated no ejecuta vencer_senales');
select ok(not has_function_privilege('anon', 'public.vencer_senales()', 'execute'),
          'C1 · funciones security definer y permisos · anon no ejecuta vencer_senales');

-- ─────────────────────────────── C2 · ejecutada crea la posición ───────────────────────────────
insert into public.parametros_semana (semana, sesgo)
  values (date_trunc('week', now() at time zone 'utc')::date, '{"usd_bias": "neutral"}');
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, input_snapshot, vence_en)
  values ('00000000-0000-4000-8000-000000001321', 'xauusd', 'largo', 'nueva', 2000, 1970, 2060, 10, '{"atr14": 20}',
          now() + interval '1 day');
set local role authenticated;
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001321', 'ejecutada', 2001.5, null)$$,
                'C2 · ejecutada crea la posición · el dueño ejecuta la señal');
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000001321'), 'ejecutada',
          'C2 · ejecutada crea la posición · la señal queda ejecutada');
select is((select count(*)::int from public.posiciones where senal_id = '00000000-0000-4000-8000-000000001321'), 1,
          'C2 · ejecutada crea la posición · existe una sola posición de la señal');
select ok(
  (select p.activo_id = 'xauusd' and p.lado = 'largo' and p.estado = 'abierta' and p.entrada_real = 2001.5
          and p.stop_inicial = 1970 and p.stop_actual = 1970 and p.objetivo = 2060 and p.pasos = 10
          and p.atr_entrada = 20 and p.sesgo_entrada = '{"usd_bias": "neutral"}'::jsonb and p.abierta_en is not null
     from public.posiciones p where p.senal_id = '00000000-0000-4000-8000-000000001321'),
  'C2 · ejecutada crea la posición · la posición trae entrada real, stops, objetivo, pasos, ATR y sesgo de la señal'
);
delete from public.posiciones;

-- ─────────────────────────────── C3 · notificada también se decide ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, input_snapshot, vence_en)
  values ('00000000-0000-4000-8000-000000001331', 'xauusd', 'largo', 'notificada', 2000, 1970, 2060, 10, '{"atr14": 20}',
          now() + interval '1 day');
set local role authenticated;
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001331', 'ejecutada', 2001.5, null)$$,
                'C3 · notificada también se decide · el dueño ejecuta una notificada');
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000001331'), 'ejecutada',
          'C3 · notificada también se decide · la señal queda ejecutada');
select is((select count(*)::int from public.posiciones
            where senal_id = '00000000-0000-4000-8000-000000001331' and entrada_real = 2001.5), 1,
          'C3 · notificada también se decide · existe la posición con entrada_real 2001.5');
delete from public.posiciones;

-- ─────────────────────────────── C4 · ignorada guarda el motivo ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en)
  values ('00000000-0000-4000-8000-000000001341', 'xauusd', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day');
set local role authenticated;
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001341', 'ignorada', null, 'Llegué tarde a la ventana')$$,
                'C4 · ignorada guarda el motivo · el dueño ignora la señal con motivo');
reset role;
select ok(
  (select estado = 'ignorada' and motivo_rechazo = 'Llegué tarde a la ventana'
     from public.senales where id = '00000000-0000-4000-8000-000000001341'),
  'C4 · ignorada guarda el motivo · la señal queda ignorada con su motivo'
);
select is((select count(*)::int from public.posiciones where senal_id = '00000000-0000-4000-8000-000000001341'), 0,
          'C4 · ignorada guarda el motivo · no se crea posición');

-- ─────────────────────────────── C5 · ignorada sin motivo se rechaza ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en)
  values ('00000000-0000-4000-8000-000000001351', 'xauusd', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day');
set local role authenticated;
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001351', 'ignorada', null, null)$$,
                 '22023', null, 'C5 · ignorada sin motivo se rechaza · motivo nulo');
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001351', 'ignorada', null, '   ')$$,
                 '22023', null, 'C5 · ignorada sin motivo se rechaza · motivo en blanco');
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000001351'), 'nueva',
          'C5 · ignorada sin motivo se rechaza · la señal sigue nueva');
select is((select count(*)::int from public.posiciones), 0, 'C5 · ignorada sin motivo se rechaza · posiciones no cambia');

-- ─────────────────────────────── C6 · decisión o precio inválidos se rechazan ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en)
  values ('00000000-0000-4000-8000-000000001361', 'xauusd', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day');
set local role authenticated;
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001361', 'ejecutada', null, null)$$,
                 '22023', null, 'C6 · decisión o precio inválidos se rechazan · ejecutada sin precio');
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001361', 'ejecutada', 0, null)$$,
                 '22023', null, 'C6 · decisión o precio inválidos se rechazan · ejecutada con precio 0');
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001361', 'ejecutada', 'NaN'::numeric, null)$$,
                 '22023', null, 'C6 · decisión o precio inválidos se rechazan · ejecutada con precio NaN');
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001361', 'ejecutada', 'Infinity'::numeric, null)$$,
                 '22023', null, 'C6 · decisión o precio inválidos se rechazan · ejecutada con precio Infinity');
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001361', 'cerrada', 2001.5, null)$$,
                 '22023', null, 'C6 · decisión o precio inválidos se rechazan · decisión cerrada');
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000001361'), 'nueva',
          'C6 · decisión o precio inválidos se rechazan · la señal sigue nueva');
select is((select count(*)::int from public.posiciones), 0, 'C6 · decisión o precio inválidos se rechazan · no se crea posición');

-- ─────────────────────────────── C7 · señal vencida → senal_vencida ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en)
  values ('00000000-0000-4000-8000-000000001371', 'xauusd', 'largo', 'vencida', 2000, 1970, 2060, 10, now() + interval '1 day');
set local role authenticated;
select throws_like($$select public.decidir_senal('00000000-0000-4000-8000-000000001371', 'ejecutada', 2001.5, null)$$,
                   '%senal_vencida%', 'C7 · señal vencida → senal_vencida · una vencida responde senal_vencida');
reset role;
select is((select count(*)::int from public.posiciones where senal_id = '00000000-0000-4000-8000-000000001371'), 0,
          'C7 · señal vencida → senal_vencida · no se crea posición');

-- ─────────────────────────────── C8 · vence_en cumplido → senal_vencida ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en)
  values ('00000000-0000-4000-8000-000000001381', 'xauusd', 'largo', 'nueva', 2000, 1970, 2060, 10, now() - interval '1 minute');
set local role authenticated;
select throws_like($$select public.decidir_senal('00000000-0000-4000-8000-000000001381', 'ejecutada', 2001.5, null)$$,
                   '%senal_vencida%', 'C8 · vence_en cumplido → senal_vencida · nueva con vence_en pasado responde senal_vencida');
reset role;
select is((select count(*)::int from public.posiciones where senal_id = '00000000-0000-4000-8000-000000001381'), 0,
          'C8 · vence_en cumplido → senal_vencida · no se crea posición');

-- ─────────────────────────────── C9 · solo nueva o notificada se deciden ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en) values
  ('00000000-0000-4000-8000-000000001391', 'xauusd', 'largo', 'ejecutada', 2000, 1970, 2060, 10, now() + interval '1 day'),
  ('00000000-0000-4000-8000-000000001392', 'xauusd', 'largo', 'ignorada', 2000, 1970, 2060, 10, now() + interval '1 day'),
  ('00000000-0000-4000-8000-000000001393', 'xauusd', 'largo', 'rechazada', 2000, 1970, 2060, 10, now() + interval '1 day'),
  ('00000000-0000-4000-8000-000000001394', 'xauusd', 'largo', 'cancelada', 2000, 1970, 2060, 10, now() + interval '1 day');
set local role authenticated;
select throws_ok(format('select public.decidir_senal(%L, %L, 2001.5, null)', id, 'ejecutada'), cod, null,
                 'C9 · solo nueva o notificada se deciden · ' || d || ' se rechaza')
  from (values
    ('00000000-0000-4000-8000-000000001391', 'P0001', 'una ejecutada'),
    ('00000000-0000-4000-8000-000000001392', 'P0001', 'una ignorada'),
    ('00000000-0000-4000-8000-000000001393', 'P0001', 'una rechazada'),
    ('00000000-0000-4000-8000-000000001394', 'P0001', 'una cancelada'),
    ('00000000-0000-4000-8000-0000000013ff', 'P0002', 'un id que no existe')
  ) as v (id, cod, d);
reset role;
select ok(
  (select array_agg(estado order by id) = array['ejecutada', 'ignorada', 'rechazada', 'cancelada']
     from public.senales
    where id in ('00000000-0000-4000-8000-000000001391', '00000000-0000-4000-8000-000000001392',
                 '00000000-0000-4000-8000-000000001393', '00000000-0000-4000-8000-000000001394')),
  'C9 · solo nueva o notificada se deciden · ningún estado cambia'
);
select is((select count(*)::int from public.posiciones), 0, 'C9 · solo nueva o notificada se deciden · posiciones no cambia');

-- ─────────────────────────────── C10 · solo el dueño decide ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en)
  values ('00000000-0000-4000-8000-000000001301', 'xauusd', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day');
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001302","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001302';
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001301', 'ejecutada', 2001.5, null)$$,
                 '42501', null, 'C10 · solo el dueño decide · el lector no decide');
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001303","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001303';
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001301', 'ejecutada', 2001.5, null)$$,
                 '42501', null, 'C10 · solo el dueño decide · un usuario sin fila no decide');
reset role;
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select throws_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001301', 'ejecutada', 2001.5, null)$$,
                 '42501', null, 'C10 · solo el dueño decide · anon no tiene permiso');
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000001301'), 'nueva',
          'C10 · solo el dueño decide · la señal sigue nueva');
select is((select count(*)::int from public.posiciones), 0, 'C10 · solo el dueño decide · no se crea posición');
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001301","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001301';

-- ─────────────────────────────── C11 · cuarta posición → limite_posiciones ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en) values
  ('00000000-0000-4000-8000-000000001311', 'spx', 'largo', 'ejecutada', 5000, 4900, 5200, 1, now() + interval '1 day'),
  ('00000000-0000-4000-8000-000000001312', 'xauusd', 'corto', 'ejecutada', 2000, 2030, 1940, 10, now() + interval '1 day'),
  ('00000000-0000-4000-8000-000000001313', 'usdjpy', 'largo', 'ejecutada', 150, 148, 154, 10, now() + interval '1 day'),
  ('00000000-0000-4000-8000-000000001314', 'eurusd', 'corto', 'nueva', 1.10, 1.11, 1.08, 10, now() + interval '1 day');
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos) values
  ('00000000-0000-4000-8000-000000001315', '00000000-0000-4000-8000-000000001311', 'spx', 'largo', 'abierta', 5000, 4900, 4900, 5200, 1),
  ('00000000-0000-4000-8000-000000001316', '00000000-0000-4000-8000-000000001312', 'xauusd', 'corto', 'breakeven', 2000, 2030, 2000, 1940, 10),
  ('00000000-0000-4000-8000-000000001317', '00000000-0000-4000-8000-000000001313', 'usdjpy', 'largo', 'reducida', 150, 148, 149, 154, 10);
set local role authenticated;
select throws_like($$select public.decidir_senal('00000000-0000-4000-8000-000000001314', 'ejecutada', 1.1, null)$$,
                   '%limite_posiciones%', 'C11 · cuarta posición → limite_posiciones · la cuarta se rechaza');
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000001314'), 'nueva',
          'C11 · cuarta posición → limite_posiciones · la señal sigue nueva');
select is((select count(*)::int from public.posiciones where estado <> 'cerrada'), 3,
          'C11 · cuarta posición → limite_posiciones · siguen 3 posiciones no cerradas');
update public.posiciones set estado = 'cerrada' where id = '00000000-0000-4000-8000-000000001317';
set local role authenticated;
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-000000001314', 'ejecutada', 1.1, null)$$,
                'C11 · cuarta posición → limite_posiciones · con una cerrada, la misma llamada pasa');
reset role;
select is((select count(*)::int from public.posiciones where senal_id = '00000000-0000-4000-8000-000000001314'), 1,
          'C11 · cuarta posición → limite_posiciones · se crea la posición');
delete from public.posiciones;

-- ─────────────────────────────── C12 · un clúster por dirección se rechaza ───────────────────────────────
-- La posición spx largo reutiliza la señal ejecutada de C11.
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en) values
  ('00000000-0000-4000-8000-000000001322', 'ndx', 'largo', 'nueva', 18000, 17700, 18600, 1, now() + interval '1 day'),
  ('00000000-0000-4000-8000-000000001323', 'xauusd', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day');
insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos)
  values ('00000000-0000-4000-8000-000000001311', 'spx', 'largo', 'abierta', 5000, 4900, 4900, 5200, 1);
set local role authenticated;
select throws_like($$select public.decidir_senal('00000000-0000-4000-8000-000000001322', 'ejecutada', 18001, null)$$,
                   '%limite_posiciones%', 'C12 · un clúster por dirección se rechaza · ndx largo con spx largo (risk_on)');
select throws_like($$select public.decidir_senal('00000000-0000-4000-8000-000000001323', 'ejecutada', 2001, null)$$,
                   '%limite_posiciones%', 'C12 · un clúster por dirección se rechaza · xauusd largo con spx largo (anti_usd)');
reset role;
select is((select count(*)::int from public.posiciones
            where senal_id in ('00000000-0000-4000-8000-000000001322', '00000000-0000-4000-8000-000000001323')), 0,
          'C12 · un clúster por dirección se rechaza · ninguna crea posición');
select ok(
  (select bool_and(estado = 'nueva') from public.senales
    where id in ('00000000-0000-4000-8000-000000001322', '00000000-0000-4000-8000-000000001323')),
  'C12 · un clúster por dirección se rechaza · las dos señales siguen nuevas'
);
delete from public.posiciones;

-- Parámetros vigentes sin `portafolio`: el límite por clúster no se apaga; ejecutar se rechaza (RN-04 · S5).
-- A lo sumo una fila vigente (índice parametros_una_vigente de 0022): la de partida se apaga mientras dura el escenario.
update public.parametros set vigente = false where vigente;
insert into public.parametros (contenido, motivo, vigente, creado_por)
  values ('{"riesgo": {"pct": 1}}', 'prueba sin portafolio', true, 'pgtap');
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en)
  values ('00000000-0000-4000-8000-000000001324', 'xauusd', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day');
set local role authenticated;
select throws_like($$select public.decidir_senal('00000000-0000-4000-8000-000000001324', 'ejecutada', 2001, null)$$,
                   '%limite_posiciones%', 'C12 · un clúster por dirección se rechaza · parámetros vigentes sin portafolio se rechazan');
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-000000001324'), 'nueva',
          'C12 · un clúster por dirección se rechaza · sin portafolio la señal sigue nueva');
select is((select count(*)::int from public.posiciones where senal_id = '00000000-0000-4000-8000-000000001324'), 0,
          'C12 · un clúster por dirección se rechaza · sin portafolio no se crea posición');
-- Se quita (como postgres) para que los criterios siguientes usen la fila con clústeres.
delete from public.parametros where motivo = 'prueba sin portafolio';
update public.parametros set vigente = true where motivo = 'prueba';

-- ─────────────────────────────── C13 · clúster en dirección contraria se acepta ───────────────────────────────
-- Escenario A: spx largo abierta; ndx corto (risk_on, dirección contraria).
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en)
  values ('00000000-0000-4000-8000-0000000013a1', 'ndx', 'corto', 'nueva', 18000, 18300, 17400, 1, now() + interval '1 day');
insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos)
  values ('00000000-0000-4000-8000-000000001311', 'spx', 'largo', 'abierta', 5000, 4900, 4900, 5200, 1);
set local role authenticated;
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-0000000013a1', 'ejecutada', 17999, null)$$,
                'C13 · clúster en dirección contraria se acepta · A: ndx corto con spx largo abierta');
reset role;
select is((select estado from public.senales where id = '00000000-0000-4000-8000-0000000013a1'), 'ejecutada',
          'C13 · clúster en dirección contraria se acepta · A: la señal queda ejecutada');
select is((select count(*)::int from public.posiciones where senal_id = '00000000-0000-4000-8000-0000000013a1'), 1,
          'C13 · clúster en dirección contraria se acepta · A: se crea la posición');
delete from public.posiciones;

-- Escenario B: xauusd corto abierta; eurusd corto (anti_usd cuenta solo largos).
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en)
  values ('00000000-0000-4000-8000-0000000013b1', 'eurusd', 'corto', 'nueva', 1.10, 1.11, 1.08, 10, now() + interval '1 day');
insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos)
  values ('00000000-0000-4000-8000-000000001312', 'xauusd', 'corto', 'abierta', 2000, 2030, 2030, 1940, 10);
set local role authenticated;
select lives_ok($$select public.decidir_senal('00000000-0000-4000-8000-0000000013b1', 'ejecutada', 1.1, null)$$,
                'C13 · clúster en dirección contraria se acepta · B: eurusd corto con xauusd corto abierta');
reset role;
select is((select count(*)::int from public.posiciones where senal_id = '00000000-0000-4000-8000-0000000013b1'), 1,
          'C13 · clúster en dirección contraria se acepta · B: se crea la posición');
delete from public.posiciones;

-- ─────────────────────────────── C14 · vencer_senales y su cron cada 15 min ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, vence_en) values
  ('00000000-0000-4000-8000-0000000013c1', 'xauusd', 'largo', 'nueva', 2000, 1970, 2060, 10, now() - interval '1 minute'),
  ('00000000-0000-4000-8000-0000000013c2', 'xauusd', 'largo', 'notificada', 2000, 1970, 2060, 10, now() - interval '1 minute'),
  ('00000000-0000-4000-8000-0000000013c3', 'xauusd', 'largo', 'nueva', 2000, 1970, 2060, 10, now() + interval '1 day'),
  ('00000000-0000-4000-8000-0000000013c4', 'xauusd', 'largo', 'ejecutada', 2000, 1970, 2060, 10, now() - interval '1 minute');
select lives_ok('select public.vencer_senales()', 'C14 · vencer_senales y su cron cada 15 min · postgres corre vencer_senales()');
select ok(
  (select array_agg(estado order by id) = array['vencida', 'vencida', 'nueva', 'ejecutada']
     from public.senales
    where id in ('00000000-0000-4000-8000-0000000013c1', '00000000-0000-4000-8000-0000000013c2',
                 '00000000-0000-4000-8000-0000000013c3', '00000000-0000-4000-8000-0000000013c4')),
  'C14 · vencer_senales y su cron cada 15 min · vencen la nueva y la notificada con vence_en pasado; las otras no cambian'
);
select ok(
  exists (select 1 from cron.job j
           where j.jobname = 'vencer_senales' and j.schedule = '*/15 * * * *' and j.command like '%vencer_senales()%'),
  'C14 · vencer_senales y su cron cada 15 min · cron.job vencer_senales cada 15 minutos'
);

select * from finish();
rollback;
