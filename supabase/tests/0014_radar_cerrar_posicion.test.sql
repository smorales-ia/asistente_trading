-- pgTAP · 0014_radar_cerrar_posicion (RF-26 · C7 a C16 · Spec §6.3 · §6.4 · §7.7 · RN-32). Corre con
-- `pnpm supabase test db` contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al
-- final. Datos inventados, insertados como postgres; correos @ejemplo.invalid. C8 repite, caso por caso, el fixture
-- packages/radar-core/fixtures/cierre/casos.json (test de igualdad con calcularCierre de radar-core; el vitest
-- packages/backtest/src/cierre-fixture.test.ts comprueba que aquí está el id de cada caso). Cada posición se cierra
-- antes de abrir la siguiente, para no tocar el límite de 3 de limite_posiciones().
begin;
select plan(90);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000001401', 'dueno-cierra@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000001402', 'lector-cierra@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000001403', 'sin-fila-cierra@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000001401', 'dueno-cierra@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-000000001402', 'lector-cierra@ejemplo.invalid', 'lector');
-- Activos de prueba fuera de todo clúster, con el valor_por_paso de los casos (pruebad sin valor_por_paso, C11).
insert into public.activos (id, nombre, valor_por_paso) values
  ('pruebaa', 'Activo de prueba A', 0.1),
  ('pruebab', 'Activo de prueba B', 1),
  ('pruebac', 'Activo de prueba C', 0.01),
  ('pruebad', 'Activo de prueba D', null);
-- Sin la versión 1 que carga 0023 (tanda #152, RF-20): a lo sumo una vigente (parametros_una_vigente de 0022).
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por) values (
  '{"portafolio": {"clusters": {"risk_on": ["spx", "ndx", "btcusdt"]}, "anti_usd_largos": ["eurusd", "xauusd", "spx", "ndx", "btcusdt"]}}',
  'prueba', true, 'pgtap'
);

-- Sesión del dueño para las llamadas (el rol se pone y se saca en cada criterio).
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001401","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001401';

-- Tolerancia 1e-6; null solo es igual a null.
create function pg_temp.cerca(a numeric, b numeric) returns boolean language sql immutable as $$
  select (a is null and b is null) or (a is not null and b is not null and abs(a - b) <= 0.000001)
$$;

-- ─────────────────────────────── C7 · cerrar_posicion security definer y permisos ───────────────────────────────
select has_function('public', 'cerrar_posicion', array['uuid', 'numeric', 'text', 'numeric', 'text', 'numeric'],
                    'C7 · cerrar_posicion security definer y permisos · existe cerrar_posicion(uuid, numeric, text, numeric, text, numeric)');
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.cerrar_posicion(uuid,numeric,text,numeric,text,numeric)'::regprocedure),
  'C7 · cerrar_posicion security definer y permisos · security definer con search_path vacío'
);
select ok(has_function_privilege('authenticated', 'public.cerrar_posicion(uuid,numeric,text,numeric,text,numeric)', 'execute'),
          'C7 · cerrar_posicion security definer y permisos · authenticated la ejecuta');
select ok(not has_function_privilege('anon', 'public.cerrar_posicion(uuid,numeric,text,numeric,text,numeric)', 'execute'),
          'C7 · cerrar_posicion security definer y permisos · anon no la ejecuta');

-- ─────────────────────────────── C8 · igualdad con radar-core caso por caso ───────────────────────────────
-- Los mismos casos del fixture (datos y esperado). activo: pruebaa = 0.1, pruebab = 1, pruebac = 0.01 por paso.
create temp table casos (
  caso text primary key,
  senal_id uuid not null,
  posicion_id uuid not null,
  activo_id text not null,
  lado text not null,
  entrada numeric not null,
  entrada_real numeric not null,
  stop_inicial numeric not null,
  stop_actual numeric not null,
  objetivo numeric not null,
  pasos numeric not null,
  precio numeric not null,
  motivo text not null,
  swap_usd numeric not null,
  dolar_observado numeric,
  dias integer not null,
  r_planificado numeric not null,
  r_real numeric not null,
  slippage_r numeric,
  costo_total_usd numeric not null,
  resultado_usd numeric not null,
  resultado_clp numeric
);
grant select on casos to authenticated;
insert into casos values
  ('largo-gap-con-dolar', '00000000-0000-4000-8000-000000001411', '00000000-0000-4000-8000-000000001421', 'pruebaa', 'largo',
   2000, 2001, 1970, 1970, 2060, 10, 1960, 'gap', 2.5, 950, 7, -1, -1.45, 0.3333333333333333, 13.5, -43.5, -41325),
  ('largo-stop-exacto', '00000000-0000-4000-8000-000000001412', '00000000-0000-4000-8000-000000001422', 'pruebaa', 'largo',
   2000, 2000, 1970, 1970, 2060, 10, 1970, 'stop', 1.5, null, 3, -1, -1.05, 0, 1.5, -31.5, null),
  ('corto-gap-con-dolar', '00000000-0000-4000-8000-000000001413', '00000000-0000-4000-8000-000000001423', 'pruebab', 'corto',
   100, 99.5, 110, 110, 80, 5, 113, 'gap', 0.8, 900, 5, -1, -1.366, 0.3, 18.3, -68.3, -61470),
  ('corto-tp-abono', '00000000-0000-4000-8000-000000001414', '00000000-0000-4000-8000-000000001424', 'pruebab', 'corto',
   100, 100, 110, 110, 80, 5, 80, 'tp', -1.2, null, 0, 2, 2.024, 0, -1.2, 101.2, null),
  ('largo-be-con-dolar', '00000000-0000-4000-8000-000000001415', '00000000-0000-4000-8000-000000001425', 'pruebac', 'largo',
   50, 50.2, 48, 50, 54, 100, 49.9, 'be', 0.3, 940, 8, 0, -0.3, 0.05, 0.6, -0.6, -564),
  ('largo-t25-mercado', '00000000-0000-4000-8000-000000001416', '00000000-0000-4000-8000-000000001426', 'pruebaa', 'largo',
   2000, 2000, 1970, 1970, 2060, 10, 2015, 't25', 4, null, 25, 0.5, 0.3666666666666667, null, 4, 11, null),
  ('largo-tp-con-dolar', '00000000-0000-4000-8000-000000001417', '00000000-0000-4000-8000-000000001427', 'pruebab', 'largo',
   200, 200.5, 196, 196, 208, 2, 207.6, 'tp', 0.4, 955.5, 9, 2, 1.725, 0.1, 2.2, 13.8, 13185.9),
  ('corto-manual-sin-dolar', '00000000-0000-4000-8000-000000001418', '00000000-0000-4000-8000-000000001428', 'pruebaa', 'corto',
   2500, 2499, 2540, 2520, 2420, 4, 2470, 'manual', -0.6, null, 2, 0.75, 0.7625, null, -0.2, 12.2, null);

-- Abre (como postgres) la posición de un caso con su señal ejecutada; abierta_en = ahora − días del caso, en horas
-- exactas (los días se cuentan en fechas UTC).
create procedure pg_temp.abrir(nombre text) language sql as $$
  insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos)
    select c.senal_id, c.activo_id, c.lado, 'ejecutada', c.entrada, c.stop_inicial, c.objetivo, c.pasos
      from pg_temp.casos c where c.caso = nombre;
  insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos, abierta_en)
    select c.posicion_id, c.senal_id, c.activo_id, c.lado, 'abierta', c.entrada_real, c.stop_inicial, c.stop_actual,
           c.objetivo, c.pasos, now() - make_interval(hours => 24 * c.dias)
      from pg_temp.casos c where c.caso = nombre;
$$;

call pg_temp.abrir('largo-gap-con-dolar');
set local role authenticated;
select lives_ok($$select public.cerrar_posicion(c.posicion_id, c.precio, c.motivo, c.swap_usd, 'https://ejemplo.invalid/captura.png', c.dolar_observado) from casos c where c.caso = 'largo-gap-con-dolar'$$,
                'C8 · igualdad con radar-core caso por caso · el dueño cierra largo-gap-con-dolar');
reset role;
call pg_temp.abrir('largo-stop-exacto');
set local role authenticated;
select lives_ok($$select public.cerrar_posicion(c.posicion_id, c.precio, c.motivo, c.swap_usd, 'https://ejemplo.invalid/captura.png', c.dolar_observado) from casos c where c.caso = 'largo-stop-exacto'$$,
                'C8 · igualdad con radar-core caso por caso · el dueño cierra largo-stop-exacto');
reset role;
call pg_temp.abrir('corto-gap-con-dolar');
set local role authenticated;
select lives_ok($$select public.cerrar_posicion(c.posicion_id, c.precio, c.motivo, c.swap_usd, 'https://ejemplo.invalid/captura.png', c.dolar_observado) from casos c where c.caso = 'corto-gap-con-dolar'$$,
                'C8 · igualdad con radar-core caso por caso · el dueño cierra corto-gap-con-dolar');
reset role;
call pg_temp.abrir('corto-tp-abono');
set local role authenticated;
select lives_ok($$select public.cerrar_posicion(c.posicion_id, c.precio, c.motivo, c.swap_usd, 'https://ejemplo.invalid/captura.png', c.dolar_observado) from casos c where c.caso = 'corto-tp-abono'$$,
                'C8 · igualdad con radar-core caso por caso · el dueño cierra corto-tp-abono');
reset role;
call pg_temp.abrir('largo-be-con-dolar');
set local role authenticated;
select lives_ok($$select public.cerrar_posicion(c.posicion_id, c.precio, c.motivo, c.swap_usd, 'https://ejemplo.invalid/captura.png', c.dolar_observado) from casos c where c.caso = 'largo-be-con-dolar'$$,
                'C8 · igualdad con radar-core caso por caso · el dueño cierra largo-be-con-dolar');
reset role;
call pg_temp.abrir('largo-t25-mercado');
set local role authenticated;
select lives_ok($$select public.cerrar_posicion(c.posicion_id, c.precio, c.motivo, c.swap_usd, 'https://ejemplo.invalid/captura.png', c.dolar_observado) from casos c where c.caso = 'largo-t25-mercado'$$,
                'C8 · igualdad con radar-core caso por caso · el dueño cierra largo-t25-mercado');
reset role;
call pg_temp.abrir('largo-tp-con-dolar');
set local role authenticated;
select lives_ok($$select public.cerrar_posicion(c.posicion_id, c.precio, c.motivo, c.swap_usd, 'https://ejemplo.invalid/captura.png', c.dolar_observado) from casos c where c.caso = 'largo-tp-con-dolar'$$,
                'C8 · igualdad con radar-core caso por caso · el dueño cierra largo-tp-con-dolar');
reset role;
call pg_temp.abrir('corto-manual-sin-dolar');
set local role authenticated;
select lives_ok($$select public.cerrar_posicion(c.posicion_id, c.precio, c.motivo, c.swap_usd, 'https://ejemplo.invalid/captura.png', c.dolar_observado) from casos c where c.caso = 'corto-manual-sin-dolar'$$,
                'C8 · igualdad con radar-core caso por caso · el dueño cierra corto-manual-sin-dolar');
reset role;

select ok(
  p.estado = 'cerrada' and p.cerrada_en is not null
  and p.precio_cierre = c.precio and p.motivo_cierre = c.motivo and p.swap_usd = c.swap_usd
  and p.captura_url = 'https://ejemplo.invalid/captura.png'
  and p.dolar_observado is not distinct from c.dolar_observado
  and pg_temp.cerca(p.r_planificado, c.r_planificado) and pg_temp.cerca(p.r_real, c.r_real)
  and pg_temp.cerca(p.slippage_r, c.slippage_r) and pg_temp.cerca(p.costo_total_usd, c.costo_total_usd)
  and p.dias = c.dias and pg_temp.cerca(p.resultado_usd, c.resultado_usd)
  and pg_temp.cerca(p.resultado_clp, c.resultado_clp),
  'C8 · igualdad con radar-core caso por caso · ' || c.caso || ' da lo mismo que calcularCierre'
)
  from casos c join public.posiciones p on p.id = c.posicion_id
 order by c.caso;

-- ─────────────────────────────── C9 · un stop con gap registra slippage_r ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos) values
  ('00000000-0000-4000-8000-000000001491', 'pruebaa', 'largo', 'ejecutada', 2000, 1970, 2060, 10),
  ('00000000-0000-4000-8000-000000001492', 'pruebaa', 'largo', 'ejecutada', 2000, 1970, 2060, 10);
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos) values
  ('00000000-0000-4000-8000-000000001493', '00000000-0000-4000-8000-000000001491', 'pruebaa', 'largo', 'abierta', 2000, 1970, 1970, 2060, 10),
  ('00000000-0000-4000-8000-000000001494', '00000000-0000-4000-8000-000000001492', 'pruebaa', 'largo', 'abierta', 2000, 1970, 1970, 2060, 10);
set local role authenticated;
select lives_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-000000001493', 1962, 'stop', 0, null, null)$$,
                'C9 · un stop con gap registra slippage_r · el dueño cierra en 1962 con motivo stop');
select lives_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-000000001494', 1970, 'stop', 0, null, null)$$,
                'C9 · un stop con gap registra slippage_r · el dueño cierra otra en 1970 con motivo stop');
reset role;
select ok(
  (select p.slippage_r > 0 and pg_temp.cerca(p.slippage_r, 8.0 / 30) from public.posiciones p
    where p.id = '00000000-0000-4000-8000-000000001493'),
  'C9 · un stop con gap registra slippage_r · bajo el stop: slippage_r = 8 ÷ 30 > 0'
);
select ok(
  (select p.slippage_r = 0 from public.posiciones p where p.id = '00000000-0000-4000-8000-000000001494'),
  'C9 · un stop con gap registra slippage_r · en el stop: slippage_r = 0'
);

-- ─────────────────────────────── C10 · breakeven y reducida también se cierran ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos) values
  ('00000000-0000-4000-8000-0000000014a1', 'pruebaa', 'largo', 'ejecutada', 2000, 1970, 2060, 10),
  ('00000000-0000-4000-8000-0000000014a2', 'pruebab', 'corto', 'ejecutada', 100, 110, 80, 5);
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos) values
  ('00000000-0000-4000-8000-0000000014a3', '00000000-0000-4000-8000-0000000014a1', 'pruebaa', 'largo', 'breakeven', 2000, 1970, 2000, 2060, 10),
  ('00000000-0000-4000-8000-0000000014a4', '00000000-0000-4000-8000-0000000014a2', 'pruebab', 'corto', 'reducida', 100, 110, 105, 80, 5);
set local role authenticated;
select lives_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014a3', 2000, 'be', 0.5, null, null)$$,
                'C10 · breakeven y reducida también se cierran · el dueño cierra la de breakeven');
select lives_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014a4', 90, 'manual', 0, null, 950)$$,
                'C10 · breakeven y reducida también se cierran · el dueño cierra la reducida');
reset role;
select ok(
  (select bool_and(p.estado = 'cerrada' and p.r_real is not null) and count(*) = 2 from public.posiciones p
    where p.id in ('00000000-0000-4000-8000-0000000014a3', '00000000-0000-4000-8000-0000000014a4')),
  'C10 · breakeven y reducida también se cierran · ambas quedan cerradas con r_real'
);

-- ─────────────────────────────── C11 · datos inválidos o posición cerrada se rechazan ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos) values
  ('00000000-0000-4000-8000-0000000014b1', 'pruebaa', 'largo', 'ejecutada', 2000, 1970, 2060, 10),
  ('00000000-0000-4000-8000-0000000014b2', 'pruebaa', 'largo', 'ejecutada', 2000, 1970, 2060, 10),
  ('00000000-0000-4000-8000-0000000014b3', 'pruebad', 'largo', 'ejecutada', 2000, 1970, 2060, 10);
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos,
                               cerrada_en, precio_cierre, motivo_cierre, swap_usd, r_real) values
  ('00000000-0000-4000-8000-0000000014b4', '00000000-0000-4000-8000-0000000014b1', 'pruebaa', 'largo', 'abierta', 2000, 1970, 1970, 2060, 10,
   null, null, null, null, null),
  ('00000000-0000-4000-8000-0000000014b5', '00000000-0000-4000-8000-0000000014b2', 'pruebaa', 'largo', 'cerrada', 2000, 1970, 1970, 2060, 10,
   '2026-12-01T21:00:00Z', 2060, 'tp', 0, 2),
  ('00000000-0000-4000-8000-0000000014b6', '00000000-0000-4000-8000-0000000014b3', 'pruebad', 'largo', 'abierta', 2000, 1970, 1970, 2060, 10,
   null, null, null, null, null);
set local role authenticated;
select throws_ok(q, null::char(5), null, 'C11 · datos inválidos o posición cerrada se rechazan · ' || d)
  from (values
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', 0, 'stop', 0, null, null)$$, 'precio = 0'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', null, 'stop', 0, null, null)$$, 'precio nulo'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', 1970, 'perdida', 0, null, null)$$, 'motivo perdida'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', 1970, 'stop', null, null, null)$$, 'swap_usd nulo'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', 1970, 'stop', 0, null, 0)$$, 'dolar_observado = 0'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', 'NaN'::numeric, 'stop', 0, null, null)$$, 'precio NaN'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', 'Infinity'::numeric, 'stop', 0, null, null)$$, 'precio Infinity'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', 1970, 'stop', 'NaN'::numeric, null, null)$$, 'swap_usd NaN'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', 1970, 'stop', '-Infinity'::numeric, null, null)$$, 'swap_usd -Infinity'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', 1970, 'stop', 0, null, 'NaN'::numeric)$$, 'dolar_observado NaN'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b4', 1970, 'stop', 0, null, 'Infinity'::numeric)$$, 'dolar_observado Infinity'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014ff', 1970, 'stop', 0, null, null)$$, 'una posición que no existe'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b5', 1970, 'stop', 0, null, null)$$, 'una posición ya cerrada'),
    ($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014b6', 1970, 'stop', 0, null, null)$$, 'un activo sin valor_por_paso')
  ) as v (q, d);
reset role;
select ok(
  (select p.estado = 'abierta' and p.precio_cierre is null and p.r_real is null and p.cerrada_en is null
     from public.posiciones p where p.id = '00000000-0000-4000-8000-0000000014b4'),
  'C11 · datos inválidos o posición cerrada se rechazan · la abierta sigue igual'
);
select ok(
  (select p.estado = 'cerrada' and p.precio_cierre = 2060 and p.r_real = 2 and p.cerrada_en = '2026-12-01T21:00:00Z'
     from public.posiciones p where p.id = '00000000-0000-4000-8000-0000000014b5'),
  'C11 · datos inválidos o posición cerrada se rechazan · la cerrada sigue igual'
);
select ok(
  (select p.estado = 'abierta' and p.precio_cierre is null and p.r_real is null and p.cerrada_en is null
     from public.posiciones p where p.id = '00000000-0000-4000-8000-0000000014b6'),
  'C11 · datos inválidos o posición cerrada se rechazan · la del activo sin valor_por_paso sigue igual'
);
-- Se cierran (como postgres) para dejar cupo a los criterios siguientes.
update public.posiciones set estado = 'cerrada'
 where id in ('00000000-0000-4000-8000-0000000014b4', '00000000-0000-4000-8000-0000000014b6');

-- ─────────────────────────────── C12 · solo el dueño cierra ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos)
  values ('00000000-0000-4000-8000-0000000014c1', 'pruebaa', 'largo', 'ejecutada', 2000, 1970, 2060, 10);
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos)
  values ('00000000-0000-4000-8000-0000000014c2', '00000000-0000-4000-8000-0000000014c1', 'pruebaa', 'largo', 'abierta', 2000, 1970, 1970, 2060, 10);
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001402","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001402';
select throws_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014c2', 1970, 'stop', 0, null, null)$$,
                 '42501', null, 'C12 · solo el dueño cierra · el lector no cierra');
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001403","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001403';
select throws_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014c2', 1970, 'stop', 0, null, null)$$,
                 '42501', null, 'C12 · solo el dueño cierra · un usuario sin fila no cierra');
reset role;
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select throws_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014c2', 1970, 'stop', 0, null, null)$$,
                 '42501', null, 'C12 · solo el dueño cierra · anon no tiene permiso');
reset role;
select is((select estado from public.posiciones where id = '00000000-0000-4000-8000-0000000014c2'), 'abierta',
          'C12 · solo el dueño cierra · la posición sigue abierta');
update public.posiciones set estado = 'cerrada' where id = '00000000-0000-4000-8000-0000000014c2';
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001401","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001401';

-- ─────────────────────────────── C13 · journal con security_invoker y solo lectura ───────────────────────────────
select ok(
  (select c.relkind = 'v' and c.reloptions @> array['security_invoker=true'] from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'journal'),
  'C13 · journal con security_invoker y solo lectura · journal es una vista con security_invoker=true'
);
select table_privs_are('public', 'journal', 'authenticated', array['SELECT'],
                       'C13 · journal con security_invoker y solo lectura · authenticated solo lee journal');
select table_privs_are('public', 'journal', 'anon', array[]::text[],
                       'C13 · journal con security_invoker y solo lectura · anon sin permisos en journal');

-- ─────────────────────────────── C14 · columnas del journal ───────────────────────────────
select has_column('public', 'journal', c, 'C14 · columnas del journal · journal.' || c)
  from unnest(array[
    'senal_id', 'senal_creada_en', 'activo_id', 'estrategia_id', 'lado', 'estado', 'motivo', 'entrada', 'stop',
    'objetivo', 'posicion_id', 'entrada_real', 'abierta_en', 'cerrada_en', 'precio_cierre', 'motivo_cierre', 'swap_usd',
    'costo_total_usd', 'r_planificado', 'r_real', 'slippage_r', 'dias', 'resultado_usd', 'dolar_observado',
    'resultado_clp', 'captura_url', 'desviacion', 'motivo_desviacion', 'notas'
  ]) as c;
select col_type_is('public', 'journal', 'notas', 'text[]', 'C14 · columnas del journal · journal.notas es text[]');

-- ─────────────────────────────── C15 · journal con ejecutadas, ignoradas y rechazadas con motivo ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos, motivo_rechazo) values
  ('00000000-0000-4000-8000-0000000014d1', 'pruebaa', 'largo', 'ejecutada', 2000, 1970, 2060, 10, null),
  ('00000000-0000-4000-8000-0000000014d2', 'pruebaa', 'largo', 'ignorada', 2000, 1970, 2060, 10, 'Llegué tarde a la ventana'),
  ('00000000-0000-4000-8000-0000000014d3', 'pruebaa', 'largo', 'rechazada', 2000, 1970, 2060, 10, 'cluster_lleno');
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos, abierta_en)
  values ('00000000-0000-4000-8000-0000000014d4', '00000000-0000-4000-8000-0000000014d1', 'pruebaa', 'largo', 'abierta',
          2001, 1970, 1970, 2060, 10, now() - interval '3 days');
set local role authenticated;
select lives_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000014d4', 1960, 'gap', 2.5, 'https://ejemplo.invalid/captura.png', 950)$$,
                'C15 · journal con ejecutadas, ignoradas y rechazadas con motivo · el dueño cierra la posición de la ejecutada');
reset role;
insert into public.notas_journal (senal_id, posicion_id, texto, creado_en) values
  ('00000000-0000-4000-8000-0000000014d1', null, 'Nota de la señal', now() - interval '2 minutes'),
  (null, '00000000-0000-4000-8000-0000000014d4', 'Nota de la posición', now() - interval '1 minute');
set local role authenticated;
select is(
  (select count(*)::int from public.journal
    where senal_id in ('00000000-0000-4000-8000-0000000014d1', '00000000-0000-4000-8000-0000000014d2',
                       '00000000-0000-4000-8000-0000000014d3')),
  3,
  'C15 · journal con ejecutadas, ignoradas y rechazadas con motivo · una fila por señal'
);
select ok(
  (select j.posicion_id = p.id and j.r_real = p.r_real and j.slippage_r = p.slippage_r and j.resultado_usd = p.resultado_usd
          and j.dolar_observado = p.dolar_observado and j.swap_usd = p.swap_usd and j.cerrada_en = p.cerrada_en
     from public.journal j join public.posiciones p on p.id = '00000000-0000-4000-8000-0000000014d4'
    where j.senal_id = '00000000-0000-4000-8000-0000000014d1'),
  'C15 · journal con ejecutadas, ignoradas y rechazadas con motivo · la ejecutada trae los datos de su posición'
);
select ok(
  (select j.notas @> array['Nota de la señal', 'Nota de la posición'] from public.journal j
    where j.senal_id = '00000000-0000-4000-8000-0000000014d1'),
  'C15 · journal con ejecutadas, ignoradas y rechazadas con motivo · la ejecutada trae las dos notas'
);
select ok(
  (select j.estado = 'ignorada' and j.motivo = 'Llegué tarde a la ventana' and j.posicion_id is null from public.journal j
    where j.senal_id = '00000000-0000-4000-8000-0000000014d2'),
  'C15 · journal con ejecutadas, ignoradas y rechazadas con motivo · la ignorada trae su motivo y sin posición'
);
select ok(
  (select j.estado = 'rechazada' and j.motivo = 'cluster_lleno' and j.posicion_id is null from public.journal j
    where j.senal_id = '00000000-0000-4000-8000-0000000014d3'),
  'C15 · journal con ejecutadas, ignoradas y rechazadas con motivo · la rechazada trae su motivo y sin posición'
);
reset role;

-- ─────────────────────────────── C16 · el journal respeta RLS ───────────────────────────────
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001402","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001402';
select is(
  (select count(*)::int from public.journal
    where senal_id in ('00000000-0000-4000-8000-0000000014d1', '00000000-0000-4000-8000-0000000014d2',
                       '00000000-0000-4000-8000-0000000014d3')),
  3,
  'C16 · el journal respeta RLS · el lector ve las 3'
);
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000001403","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000001403';
select is(
  (select count(*)::int from public.journal
    where senal_id in ('00000000-0000-4000-8000-0000000014d1', '00000000-0000-4000-8000-0000000014d2',
                       '00000000-0000-4000-8000-0000000014d3')),
  0,
  'C16 · el journal respeta RLS · el usuario sin fila ve 0'
);
reset role;
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select throws_ok('select count(*) from public.journal', '42501', null, 'C16 · el journal respeta RLS · anon no lee journal');
reset role;

select * from finish();
rollback;
