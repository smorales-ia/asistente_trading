-- pgTAP · 0027_radar_metricas_mensuales (tanda #152 · bloque 4 · RF-28 · C1, C3 a C17 · Spec §5.7 RN-46 · §6.3 · §6.4 ·
-- §4.6 bloque 5). Corre con `pnpm supabase test db` contra la base local (migraciones + semilla), dentro de una
-- transacción que se deshace al final. Datos inventados, insertados como postgres; correos @ejemplo.invalid.
-- Activos `pruebam` (instrumento PRUEBAM), `pruebak` (PRUEBAK, solo C12, para que sus velas no toquen las de C11) y
-- `pruebac` (solo C7). `parametros`: versión 1 con capital 5000 y versión 2 vigente con 10000. Combinaciones `activa`
-- decididas el 2026-09-01, cada una con su corrida `diseno`/`base` en `backtests_ids` y la caída indicada (G sin ella).
-- Todo refrescar_metricas() corre como postgres; las cifras se leen de la materializada como postgres y la lectura por
-- rol, de la vista `metricas_mensuales`.
-- C1 repite, caso por caso, packages/radar-core/fixtures/caida/casos.json (test de igualdad con drawdownMaxPct; el
-- vitest packages/radar-core/src/estadistica/caida-fixture.test.ts prueba el mismo fixture contra radar-core).
-- Lo escribe el constructor: el candado del probador no deja escribir `supabase/tests/*.test.sql`.
-- Desvío de los datos de la spec (03-construccion.md): en C11 las tres señales tienen su evento en fechas distintas de
-- octubre (todas comparten las velas de PRUEBAM) y C12 usa la combinación K, porque C5 pide B sin cerradas.
begin;
select plan(111);

-- ─────────────────────────────── C1 · caida_maxima_pct igual a radar-core ───────────────────────────────
select ok(
  abs(public.caida_maxima_pct(v.resultados, v.capital) - v.esperado) < 1e-9,
  'C1 · caida_maxima_pct igual a radar-core · ' || v.id
)
  from (values
    ('lista-vacia', 5000::numeric, array[]::numeric[], 0::numeric),
    ('solo-ganancias', 5000, array[100, 250, 50]::numeric[], 0),
    ('rn46-sin-minimo', 5000, array[-100, -100, -50, -50, -50]::numeric[], 7),
    ('sube-y-cae', 5000, array[100, -300, 500, -200]::numeric[], 5.882352941176471),
    ('cinco-perdidas', 5000, array[-200, -200, -200, -200, -200]::numeric[], 20),
    ('acumulada-dos-meses', 5000, array[-150, -150, -50, -50, -50]::numeric[], 9),
    ('nuevo-pico-y-caida', 10000, array[300, -100, -400, 250, -600, 1000, -50]::numeric[], 8.25242718446602)
  ) as v (id, capital, resultados, esperado);
select ok(
  (select p.provolatile = 'i' from pg_proc p where p.oid = 'public.caida_maxima_pct(numeric[],numeric)'::regprocedure),
  'C1 · caida_maxima_pct igual a radar-core · es immutable'
);

-- ─────────────────────────────── C3 · columnas de metricas_mensuales ───────────────────────────────
select has_column('public', 'metricas_mensuales', c, 'C3 · columnas de metricas_mensuales · trae ' || c)
  from unnest(array[
    'combinacion_id', 'mes', 'operaciones', 'profit_factor', 'drawdown_max_pct', 'expectativa_r', 'acierto_pct',
    'ignoradas_ganadoras', 'salidas_regla_dura_al_objetivo', 'propuesta_pausa', 'motivo_pausa',
    'estrategia_id', 'activo_id', 'timeframe', 'operaciones_cerradas_total', 'estado_caida', 'drawdown_diseno_pct',
    'umbral_caida_pct', 'empates_sin_resolver'
  ]) as c;
select is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and table_name = 'metricas_mensuales'),
  19,
  'C3 · columnas de metricas_mensuales · son 19, ninguna más'
);
select col_type_is('public', 'metricas_mensuales', 'mes', 'date', 'C3 · columnas de metricas_mensuales · mes es date');
select ok(
  exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relname = 'metricas_mensuales_datos' and c.relkind = 'm'),
  'C3 · columnas de metricas_mensuales · los datos son una vista materializada'
);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000002791', 'dueno-metricas@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000002792', 'lector-metricas@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000002793', 'sin-fila-metricas@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000002791', 'dueno-metricas@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-000000002792', 'lector-metricas@ejemplo.invalid', 'lector');
insert into public.activos (id, nombre, instrumento_vivo) values
  ('pruebam', 'Activo de prueba M', 'PRUEBAM'),
  ('pruebak', 'Activo de prueba K', 'PRUEBAK'),
  ('pruebac', 'Activo de prueba C', 'PRUEBAC');

-- Capital de diseño en la versión 1; la vigente trae otro, que no debe usarse (C10).
delete from public.parametros;
insert into public.parametros (version, contenido, motivo, vigente, creado_por) values
  (1, '{"capital": {"base_usd": 5000}}', 'prueba v1', false, 'pgtap'),
  (2, '{"capital": {"base_usd": 10000}}', 'prueba v2', true, 'pgtap');

-- Corridas de diseño (sin clasificar: el trigger exige criterios vigentes y aquí no importa la clasificación).
alter table public.backtests disable trigger backtests_clasificar;
insert into public.backtests (id, codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash, drawdown_max_pct) values
  ('00000000-0000-4000-8000-0000000027b1', 'm27-diseno-a', 'E1', 'pruebam', '1d', 'diseno', 'base', repeat('a', 64), 6.0),
  ('00000000-0000-4000-8000-0000000027b2', 'm27-diseno-b', 'E2', 'pruebam', '1d', 'diseno', 'base', repeat('a', 64), 6.0),
  ('00000000-0000-4000-8000-0000000027b3', 'm27-diseno-c', 'E3', 'pruebam', '1d', 'diseno', 'base', repeat('a', 64), 6.0),
  ('00000000-0000-4000-8000-0000000027b4', 'm27-diseno-d', 'E4', 'pruebam', '1d', 'diseno', 'base', repeat('a', 64), 4.5),
  ('00000000-0000-4000-8000-0000000027c4', 'm27-prueba-d', 'E4', 'pruebam', '1d', 'prueba', 'be_1r', repeat('b', 64), 1.0),
  ('00000000-0000-4000-8000-0000000027b5', 'm27-diseno-e', 'E5', 'pruebam', '1d', 'diseno', 'base', repeat('a', 64), 6.0),
  ('00000000-0000-4000-8000-0000000027b6', 'm27-diseno-f', 'E1', 'pruebam', '4h', 'diseno', 'base', repeat('a', 64), 6.0),
  ('00000000-0000-4000-8000-0000000027b8', 'm27-diseno-h', 'E3', 'pruebam', '4h', 'diseno', 'base', repeat('a', 64), 6.0),
  ('00000000-0000-4000-8000-0000000027b9', 'm27-diseno-k', 'E4', 'pruebak', '1d', 'diseno', 'base', repeat('a', 64), 6.0),
  ('00000000-0000-4000-8000-0000000027d1', 'm27-diseno-p1', 'E1', 'pruebac', '1d', 'diseno', 'base', repeat('a', 64), 1.0),
  ('00000000-0000-4000-8000-0000000027d2', 'm27-diseno-p2', 'E2', 'pruebac', '1d', 'diseno', 'base', repeat('a', 64), 4.0),
  ('00000000-0000-4000-8000-0000000027d3', 'm27-diseno-p3', 'E3', 'pruebac', '1d', 'diseno', 'base', repeat('a', 64), 6.0);
alter table public.backtests enable trigger backtests_clasificar;

insert into public.combinaciones (id, estrategia_id, activo_id, timeframe, decision, motivo, backtests_ids, decidido_en, decidido_por) values
  ('00000000-0000-4000-8000-000000002701', 'E1', 'pruebam', '1d', 'activa', 'prueba A', array['00000000-0000-4000-8000-0000000027b1']::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002702', 'E2', 'pruebam', '1d', 'activa', 'prueba B', array['00000000-0000-4000-8000-0000000027b2']::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002703', 'E3', 'pruebam', '1d', 'activa', 'prueba C', array['00000000-0000-4000-8000-0000000027b3']::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002704', 'E4', 'pruebam', '1d', 'activa', 'prueba D',
   array['00000000-0000-4000-8000-0000000027c4', '00000000-0000-4000-8000-0000000027b4']::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002705', 'E5', 'pruebam', '1d', 'activa', 'prueba E', array['00000000-0000-4000-8000-0000000027b5']::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002706', 'E1', 'pruebam', '4h', 'activa', 'prueba F', array['00000000-0000-4000-8000-0000000027b6']::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002707', 'E2', 'pruebam', '4h', 'activa', 'prueba G', array[]::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002708', 'E3', 'pruebam', '4h', 'activa', 'prueba H', array['00000000-0000-4000-8000-0000000027b8']::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002709', 'E4', 'pruebak', '1d', 'activa', 'prueba K', array['00000000-0000-4000-8000-0000000027b9']::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002711', 'E1', 'pruebac', '1d', 'activa', 'prueba P1', array['00000000-0000-4000-8000-0000000027d1']::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002712', 'E2', 'pruebac', '1d', 'activa', 'prueba P2', array['00000000-0000-4000-8000-0000000027d2']::uuid[], '2026-09-01T00:00:00Z', 'pgtap'),
  ('00000000-0000-4000-8000-000000002713', 'E3', 'pruebac', '1d', 'activa', 'prueba P3', array['00000000-0000-4000-8000-0000000027d3']::uuid[], '2026-09-01T00:00:00Z', 'pgtap');

-- Una posición cerrada (como postgres) con su señal ejecutada: largo, entrada 100, stop 90, objetivo 120.
create function pg_temp.cerrada(
  combo uuid, resultado numeric, r numeric, cierre timestamptz, motivo text default 'tp',
  abierta timestamptz default null, activo text default 'pruebam'
) returns void language sql as $$
  with s as (
    insert into public.senales (combinacion_id, activo_id, lado, estado, entrada, stop, objetivo, pasos, creado_en)
      values (combo, activo, 'largo', 'ejecutada', 100, 90, 120, 1, coalesce(abierta, cierre - interval '2 days'))
    returning id
  )
  insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos,
                                 abierta_en, cerrada_en, motivo_cierre, resultado_usd, r_real)
  select s.id, activo, 'largo', 'cerrada', 100, 90, 90, 120, 1, coalesce(abierta, cierre - interval '2 days'), cierre,
         motivo, resultado, r
    from s;
$$;
-- Una vela de eventos_webhook.
create function pg_temp.vela(symbol text, bar timestamptz, s text, hi numeric, lo numeric) returns void language sql as $$
  insert into public.eventos_webhook (alert_name, symbol, bar_time, payload)
    values ('radar-' || lower(symbol) || '-' || s, symbol, bar, jsonb_build_object('s', s, 'hi', hi, 'lo', lo, 'c', lo));
$$;

-- A (C4, C11, C15): tres cerradas en octubre, una no_llenada en octubre y una cerrada en noviembre.
select pg_temp.cerrada('00000000-0000-4000-8000-000000002701', 100, 1.0, '2026-10-10T21:00:00Z');
select pg_temp.cerrada('00000000-0000-4000-8000-000000002701', -50, -0.5, '2026-10-12T21:00:00Z');
select pg_temp.cerrada('00000000-0000-4000-8000-000000002701', 50, 0.5, '2026-10-14T21:00:00Z');
select pg_temp.cerrada('00000000-0000-4000-8000-000000002701', null, null, '2026-10-15T21:00:00Z', 'no_llenada');
select pg_temp.cerrada('00000000-0000-4000-8000-000000002701', 80, 0.8, '2026-11-05T21:00:00Z');
-- C (C5): 4 cerradas de −200 en octubre.
select pg_temp.cerrada('00000000-0000-4000-8000-000000002703', -200, -1, '2026-10-01T21:00:00Z'::timestamptz + d * interval '1 day')
  from generate_series(1, 4) as d;
-- D (C6): −100, −100, −50, −50, −50 en octubre, diseño 4,5.
select pg_temp.cerrada('00000000-0000-4000-8000-000000002704', v.r, -0.5, v.t)
  from (values (-100, '2026-10-01T21:00:00Z'::timestamptz), (-100, '2026-10-02T21:00:00Z'), (-50, '2026-10-05T21:00:00Z'),
               (-50, '2026-10-06T21:00:00Z'), (-50, '2026-10-07T21:00:00Z')) as v (r, t);
-- E (C8): +50 ×3 y luego −40 ×5 en octubre (8 operaciones). F: +50 ×3 y −40 ×4 (7).
select pg_temp.cerrada('00000000-0000-4000-8000-000000002705', case when d <= 3 then 50 else -40 end, 0, '2026-10-01T21:00:00Z'::timestamptz + d * interval '1 day')
  from generate_series(1, 8) as d;
select pg_temp.cerrada('00000000-0000-4000-8000-000000002706', case when d <= 3 then 50 else -40 end, 0, '2026-10-01T21:00:00Z'::timestamptz + d * interval '1 day')
  from generate_series(1, 7) as d;
-- G (C9): sin corrida de diseño, 5 cerradas de −200 en octubre.
select pg_temp.cerrada('00000000-0000-4000-8000-000000002707', -200, -1, '2026-10-01T21:00:00Z'::timestamptz + d * interval '1 day')
  from generate_series(1, 5) as d;
-- H (C10): −150, −150 en septiembre y −50 ×3 en octubre.
select pg_temp.cerrada('00000000-0000-4000-8000-000000002708', -150, -1, '2026-09-10T21:00:00Z');
select pg_temp.cerrada('00000000-0000-4000-8000-000000002708', -150, -1, '2026-09-11T21:00:00Z');
select pg_temp.cerrada('00000000-0000-4000-8000-000000002708', -50, -0.5, '2026-10-01T21:00:00Z'::timestamptz + d * interval '1 day')
  from generate_series(1, 3) as d;
-- K (C12): abiertas el 2026-10-01, una cerrada por t15 y otra por stop el 2026-10-16; vela del 2026-10-20 que toca el
-- objetivo y no el stop.
select pg_temp.cerrada('00000000-0000-4000-8000-000000002709', 10, 0.1, '2026-10-16T21:00:00Z', 't15', '2026-10-01T21:00:00Z', 'pruebak');
select pg_temp.cerrada('00000000-0000-4000-8000-000000002709', -100, -1, '2026-10-16T21:00:00Z', 'stop', '2026-10-01T21:00:00Z', 'pruebak');
select pg_temp.vela('PRUEBAK', '2026-10-20T21:00:00Z', 'ninguna', 121, 95);

-- A (C11): tres señales ignoradas, largo, entrada 100, stop 90, objetivo 120, cada una con su evento.
--   (1) evento 10-05: 10-06 llena sin decidir, 10-07 trae señal (hi 130 lo 80: queda fuera), 10-08 toca el objetivo → gana.
--   (2) evento 10-12: 10-13 llena, 10-14 toca stop y objetivo → empate (cuenta como stop).
--   (3) evento 10-15: 10-16 llena y el objetivo llega recién el día 26 (11-10) → fuera de la ventana.
insert into public.eventos_webhook (id, alert_name, symbol, bar_time, payload) values
  ('00000000-0000-4000-8000-0000000027e1', 'radar-pruebam-senal', 'PRUEBAM', '2026-10-05T21:00:00Z', '{"s": "largo", "hi": 100, "lo": 99}'),
  ('00000000-0000-4000-8000-0000000027e2', 'radar-pruebam-senal', 'PRUEBAM', '2026-10-12T21:00:00Z', '{"s": "largo", "hi": 100, "lo": 99}'),
  ('00000000-0000-4000-8000-0000000027e3', 'radar-pruebam-senal', 'PRUEBAM', '2026-10-15T21:00:00Z', '{"s": "largo", "hi": 100, "lo": 99}');
insert into public.senales (combinacion_id, evento_id, activo_id, lado, estado, entrada, stop, objetivo, pasos, creado_en) values
  ('00000000-0000-4000-8000-000000002701', '00000000-0000-4000-8000-0000000027e1', 'pruebam', 'largo', 'ignorada', 100, 90, 120, 1, '2026-10-05T21:05:00Z'),
  ('00000000-0000-4000-8000-000000002701', '00000000-0000-4000-8000-0000000027e2', 'pruebam', 'largo', 'ignorada', 100, 90, 120, 1, '2026-10-12T21:05:00Z'),
  ('00000000-0000-4000-8000-000000002701', '00000000-0000-4000-8000-0000000027e3', 'pruebam', 'largo', 'ignorada', 100, 90, 120, 1, '2026-10-15T21:05:00Z');
select pg_temp.vela('PRUEBAM', '2026-10-06T21:00:00Z', 'ninguna', 101, 95);
select pg_temp.vela('PRUEBAM', '2026-10-07T21:00:00Z', 'largo', 130, 80);
select pg_temp.vela('PRUEBAM', '2026-10-08T21:00:00Z', 'ninguna', 121, 96);
select pg_temp.vela('PRUEBAM', '2026-10-13T21:00:00Z', 'ninguna', 101, 95);
select pg_temp.vela('PRUEBAM', '2026-10-14T21:00:00Z', 'ninguna', 125, 85);
select pg_temp.vela('PRUEBAM', '2026-10-16T21:00:00Z', 'ninguna', 101, 95);
select pg_temp.vela('PRUEBAM', '2026-11-10T21:00:00Z', 'ninguna', 121, 95);

-- Refresco (como postgres).
select public.refrescar_metricas();

-- Lectura de una celda de la materializada (como postgres).
create function pg_temp.celda(combo text, mes text, columna text) returns text language plpgsql as $$
declare v text;
begin
  execute format('select (%I)::text from public.metricas_mensuales_datos where combinacion_id = %L::uuid and mes = %L::date',
                 columna, '00000000-0000-4000-8000-0000000027' || combo, mes) into v;
  return v;
end;
$$;

-- ─────────────────────────────── C4 · métricas del mes sin no_llenada ───────────────────────────────
select is(pg_temp.celda('01', '2026-10-01', 'operaciones'), '3', 'C4 · métricas del mes sin no_llenada · operaciones 3 (la no_llenada no cuenta)');
select ok(abs(pg_temp.celda('01', '2026-10-01', 'profit_factor')::numeric - 3) < 1e-9, 'C4 · métricas del mes sin no_llenada · profit_factor 3');
select ok(abs(pg_temp.celda('01', '2026-10-01', 'expectativa_r')::numeric - 0.3333) < 1e-4, 'C4 · métricas del mes sin no_llenada · expectativa_r ≈ 0,3333');
select ok(abs(pg_temp.celda('01', '2026-10-01', 'acierto_pct')::numeric - 66.67) < 1e-2, 'C4 · métricas del mes sin no_llenada · acierto_pct ≈ 66,67');
select is(pg_temp.celda('01', '2026-11-01', 'operaciones'), '1', 'C4 · métricas del mes sin no_llenada · noviembre trae solo la suya');
select is(pg_temp.celda('01', '2026-09-01', 'operaciones'), '0', 'C4 · métricas del mes sin no_llenada · desde el mes de decidido_en (septiembre, 0)');

-- ─────────────────────────────── C5 · sin_datos e insuficiente, nunca 0,0 ───────────────────────────────
select is(pg_temp.celda('02', '2026-10-01', 'operaciones'), '0', 'C5 · sin_datos e insuficiente, nunca 0,0 · B 0 operaciones');
select is(pg_temp.celda('02', '2026-10-01', 'estado_caida'), 'sin_datos', 'C5 · sin_datos e insuficiente, nunca 0,0 · B sin_datos');
select is(pg_temp.celda('02', '2026-10-01', 'drawdown_max_pct'), null, 'C5 · sin_datos e insuficiente, nunca 0,0 · B caída null');
select is(pg_temp.celda('02', '2026-10-01', 'propuesta_pausa'), 'false', 'C5 · sin_datos e insuficiente, nunca 0,0 · B sin propuesta');
select is(pg_temp.celda('03', '2026-10-01', 'estado_caida'), 'insuficiente', 'C5 · sin_datos e insuficiente, nunca 0,0 · C insuficiente');
select is(pg_temp.celda('03', '2026-10-01', 'drawdown_max_pct'), null, 'C5 · sin_datos e insuficiente, nunca 0,0 · C caída null');
select is(pg_temp.celda('03', '2026-10-01', 'propuesta_pausa'), 'false', 'C5 · sin_datos e insuficiente, nunca 0,0 · C sin propuesta');
select is(pg_temp.celda('03', '2026-10-01', 'motivo_pausa'), null, 'C5 · sin_datos e insuficiente, nunca 0,0 · C sin motivo');

-- ─────────────────────────────── C6 · la caída propone sin mínimo de operaciones ───────────────────────────────
select is(pg_temp.celda('04', '2026-10-01', 'estado_caida'), 'medida', 'C6 · la caída propone sin mínimo de operaciones · medida');
select ok(abs(pg_temp.celda('04', '2026-10-01', 'drawdown_max_pct')::numeric - 7) < 1e-9, 'C6 · la caída propone sin mínimo de operaciones · caída 7');
select ok(abs(pg_temp.celda('04', '2026-10-01', 'drawdown_diseno_pct')::numeric - 4.5) < 1e-9, 'C6 · la caída propone sin mínimo de operaciones · vara 4,5 (la de diseno/base, no la de prueba)');
select ok(abs(pg_temp.celda('04', '2026-10-01', 'umbral_caida_pct')::numeric - 6.75) < 1e-9, 'C6 · la caída propone sin mínimo de operaciones · umbral 6,75');
select is(pg_temp.celda('04', '2026-10-01', 'propuesta_pausa'), 'true', 'C6 · la caída propone sin mínimo de operaciones · propuesta con 5 operaciones');
select is(pg_temp.celda('04', '2026-10-01', 'motivo_pausa'), 'Caída 7,0 % sobre el umbral de 6,8 %', 'C6 · la caída propone sin mínimo de operaciones · motivo');

-- ─────────────────────────────── C7 · umbral acotado a 3 %–8 % ───────────────────────────────
select ok(abs(pg_temp.celda('11', '2026-10-01', 'umbral_caida_pct')::numeric - 3) < 1e-9, 'C7 · umbral acotado a 3 %–8 % · diseño 1,0 → 3');
select ok(abs(pg_temp.celda('12', '2026-10-01', 'umbral_caida_pct')::numeric - 6) < 1e-9, 'C7 · umbral acotado a 3 %–8 % · diseño 4,0 → 6');
select ok(abs(pg_temp.celda('13', '2026-10-01', 'umbral_caida_pct')::numeric - 8) < 1e-9, 'C7 · umbral acotado a 3 %–8 % · diseño 6,0 → 8');

-- ─────────────────────────────── C8 · la rama PF exige 8 operaciones ───────────────────────────────
select ok(abs(pg_temp.celda('05', '2026-10-01', 'profit_factor')::numeric - 0.75) < 1e-9, 'C8 · la rama PF exige 8 operaciones · E PF 0,75');
select is(pg_temp.celda('05', '2026-10-01', 'propuesta_pausa'), 'true', 'C8 · la rama PF exige 8 operaciones · E con propuesta');
select is(pg_temp.celda('05', '2026-10-01', 'motivo_pausa'), 'PF del mes 0,75 con 8 operaciones', 'C8 · la rama PF exige 8 operaciones · E motivo');
select is(pg_temp.celda('06', '2026-10-01', 'operaciones'), '7', 'C8 · la rama PF exige 8 operaciones · F 7 operaciones');
select is(pg_temp.celda('06', '2026-10-01', 'propuesta_pausa'), 'false', 'C8 · la rama PF exige 8 operaciones · F sin propuesta');
select is(pg_temp.celda('06', '2026-10-01', 'motivo_pausa'), null, 'C8 · la rama PF exige 8 operaciones · F sin motivo');

-- ─────────────────────────────── C9 · sin fila de diseño no hay propuesta ───────────────────────────────
select ok(abs(pg_temp.celda('07', '2026-10-01', 'drawdown_max_pct')::numeric - 20) < 1e-9, 'C9 · sin fila de diseño no hay propuesta · caída 20');
select is(pg_temp.celda('07', '2026-10-01', 'drawdown_diseno_pct'), null, 'C9 · sin fila de diseño no hay propuesta · vara null');
select is(pg_temp.celda('07', '2026-10-01', 'umbral_caida_pct'), null, 'C9 · sin fila de diseño no hay propuesta · umbral null');
select is(pg_temp.celda('07', '2026-10-01', 'propuesta_pausa'), 'false', 'C9 · sin fila de diseño no hay propuesta · sin propuesta');

-- ─────────────────────────────── C10 · caída acumulada, capital de diseño, sin reinicio ───────────────────────────────
select is(pg_temp.celda('08', '2026-09-01', 'estado_caida'), 'insuficiente', 'C10 · caída acumulada, capital de diseño, sin reinicio · septiembre insuficiente');
select is(pg_temp.celda('08', '2026-10-01', 'operaciones_cerradas_total'), '5', 'C10 · caída acumulada, capital de diseño, sin reinicio · octubre 5 cerradas en total');
select ok(abs(pg_temp.celda('08', '2026-10-01', 'drawdown_max_pct')::numeric - 9) < 1e-9, 'C10 · caída acumulada, capital de diseño, sin reinicio · caída 9 con el capital de la versión 1');

-- ─────────────────────────────── C11 · ignoradas que ganaron, cota inferior ───────────────────────────────
select is(pg_temp.celda('01', '2026-10-01', 'ignoradas_ganadoras'), '1', 'C11 · ignoradas que ganaron, cota inferior · 1 (la vela con señal no cuenta, el día 26 tampoco)');
select ok(pg_temp.celda('01', '2026-10-01', 'empates_sin_resolver')::int >= 1, 'C11 · ignoradas que ganaron, cota inferior · empates ≥ 1 por la (2)');

-- ─────────────────────────────── C12 · salidas por regla dura ───────────────────────────────
select is(pg_temp.celda('09', '2026-10-01', 'salidas_regla_dura_al_objetivo'), '1', 'C12 · salidas por regla dura · 1 (la t15; la de stop no cuenta)');

-- ─────────────────────────────── C13 · solo dueño, lector y service_role leen ───────────────────────────────
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002791","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002791';
select ok((select count(*) from public.metricas_mensuales) > 0, 'C13 · solo dueño, lector y service_role leen · el dueño lee');
reset role;
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002792","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002792';
select ok((select count(*) from public.metricas_mensuales) > 0, 'C13 · solo dueño, lector y service_role leen · el lector lee');
reset role;
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002793","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002793';
select is((select count(*)::int from public.metricas_mensuales), 0, 'C13 · solo dueño, lector y service_role leen · el ajeno ve 0 filas');
select throws_ok('select count(*) from public.metricas_mensuales_datos', '42501', null,
                 'C13 · solo dueño, lector y service_role leen · authenticated no lee la materializada');
reset role;
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
set local "request.jwt.claim.sub" to '';
select ok((select count(*) from public.metricas_mensuales) > 0, 'C13 · solo dueño, lector y service_role leen · service_role lee');
reset role;
select ok(not has_table_privilege('anon', 'public.metricas_mensuales', 'select'), 'C13 · solo dueño, lector y service_role leen · anon no lee');
select ok(not has_table_privilege(r, 'public.metricas_mensuales_datos', 'select'),
          'C13 · solo dueño, lector y service_role leen · ' || r || ' no lee la materializada')
  from unnest(array['anon', 'authenticated', 'service_role']) as r;

-- ─────────────────────────────── C14 · el informe no escribe en combinaciones ni parametros ───────────────────────────────
select ok(not has_table_privilege(r, 'public.metricas_mensuales', p),
          'C14 · el informe no escribe en combinaciones ni parametros · ' || r || ' sin ' || p || ' en metricas_mensuales')
  from unnest(array['anon', 'authenticated', 'service_role']) as r
 cross join unnest(array['insert', 'update', 'delete']) as p;
select ok(not has_table_privilege('service_role', t, p),
          'C14 · el informe no escribe en combinaciones ni parametros · service_role sin ' || p || ' en ' || t)
  from unnest(array['public.combinaciones', 'public.parametros']) as t
 cross join unnest(array['insert', 'update', 'delete']) as p;

-- ─────────────────────────────── C15 · refresco materializado con jobs_runs ───────────────────────────────
select pg_temp.cerrada('00000000-0000-4000-8000-000000002701', 20, 0.2, '2026-10-20T21:00:00Z');
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
select is(
  (select operaciones from public.metricas_mensuales
    where combinacion_id = '00000000-0000-4000-8000-000000002701' and mes = '2026-10-01'),
  3,
  'C15 · refresco materializado con jobs_runs · antes del refresco sigue 3'
);
reset role;
select public.refrescar_metricas();
set local role service_role;
set local "request.jwt.claims" to '{"role":"service_role"}';
select is(
  (select operaciones from public.metricas_mensuales
    where combinacion_id = '00000000-0000-4000-8000-000000002701' and mes = '2026-10-01'),
  4,
  'C15 · refresco materializado con jobs_runs · después del refresco, 4'
);
reset role;
select ok(
  (select j.estado = 'ok' and j.fin is not null
     from public.jobs_runs j where j.job = 'refrescar_metricas' order by j.inicio desc limit 1),
  'C15 · refresco materializado con jobs_runs · jobs_runs refrescar_metricas en ok con fin'
);

-- ─────────────────────────────── C16 · seguridad y cron de refrescar_metricas ───────────────────────────────
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
    where p.oid = 'public.refrescar_metricas()'::regprocedure),
  'C16 · seguridad y cron de refrescar_metricas · security definer con search_path vacío'
);
select ok(not has_function_privilege(r, 'public.refrescar_metricas()', 'execute'),
          'C16 · seguridad y cron de refrescar_metricas · ' || r || ' no la ejecuta')
  from unnest(array['anon', 'authenticated', 'service_role']) as r;
select ok(not has_function_privilege(r, f, 'execute'),
          'C16 · seguridad y cron de refrescar_metricas · ' || r || ' no ejecuta ' || f)
  from unnest(array['anon', 'authenticated', 'service_role']) as r
 cross join unnest(array['public.caida_maxima_pct(numeric[],numeric)',
                         'public.metricas_desenlace(text,text,numeric,numeric,numeric,timestamptz,timestamptz,boolean)']) as f;
select ok(
  exists (select 1 from cron.job j
           where j.jobname = 'refrescar_metricas' and j.schedule = '0 6 1 * *'
             and j.command like '%public.refrescar_metricas()%'),
  'C16 · seguridad y cron de refrescar_metricas · cron refrescar_metricas a las 06:00 UTC del día 1'
);

-- ─────────────────────────────── C17 · bucket informes y prompt del informe ───────────────────────────────
select ok((select b.public = false from storage.buckets b where b.id = 'informes'),
          'C17 · bucket informes y prompt del informe · informes existe y es privado');
select ok(
  exists (select 1 from pg_policies p
           where p.schemaname = 'storage' and p.tablename = 'objects' and p.cmd = 'SELECT'
             and p.roles = array['authenticated']::name[]
             and p.qual like '%informes%' and p.qual like '%es_lector()%'),
  'C17 · bucket informes y prompt del informe · select para authenticated con es_lector()'
);
select is(
  (select count(*)::int from pg_policies p
    where p.schemaname = 'storage' and p.tablename = 'objects' and p.cmd <> 'SELECT'
      and (coalesce(p.qual, '') like '%informes%' or coalesce(p.with_check, '') like '%informes%')),
  0,
  'C17 · bucket informes y prompt del informe · ninguna política de escritura en informes'
);
select ok(
  (select p.modelo = 'claude-sonnet-5-5' and p.effort = 'low' and p.activo
          and p.schema_json -> 'additionalProperties' = 'false'::jsonb
          and p.schema_json #>> '{properties,narrativa,type}' = 'string'
          and p.system like '%piso de seguridad, no un monitor%'
          and p.hash ~ '^[0-9a-f]{64}$'
     from public.prompts p where p.nombre = 'informe_mensual' and p.version = 1),
  'C17 · bucket informes y prompt del informe · prompt informe_mensual v1 con Sonnet, effort low y salida estructurada'
);

select * from finish();
rollback;
