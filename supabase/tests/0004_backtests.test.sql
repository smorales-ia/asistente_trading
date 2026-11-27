-- pgTAP · 0004_backtests (RF-11 · C12 a C15 · Spec §6.2 · RNF-03 · RNF-04). Corre con `pnpm supabase test db`
-- contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al final.
-- Las 30 filas de C13 son las de packages/radar-core/fixtures/clasificacion/filas.json, en su orden, con su resultado
-- esperado escrito a mano (lo ata a este archivo el test C11 de packages/backtest/src/clasificacion-fixture.test.ts).
begin;
select plan(53);

-- C12 (a) · criterios
select has_table('public', 'criterios', 'C12 · existe la tabla criterios');
select col_type_is('public', 'criterios', 'version', 'integer', 'C12 · criterios.version es integer');
select col_is_pk('public', 'criterios', 'version', 'C12 · criterios.version es la clave primaria');
select col_hasnt_default('public', 'criterios', 'version', 'C12 · criterios.version sin valor por defecto');
select col_type_is('public', 'criterios', 'contenido', 'jsonb', 'C12 · criterios.contenido es jsonb');
select col_not_null('public', 'criterios', 'contenido', 'C12 · criterios.contenido no nulo');
select col_type_is('public', 'criterios', 'vigente', 'boolean', 'C12 · criterios.vigente es boolean');
select col_not_null('public', 'criterios', 'vigente', 'C12 · criterios.vigente no nulo');
select col_type_is('public', 'criterios', 'creado_en', 'timestamp with time zone', 'C12 · criterios.creado_en es timestamptz');
select col_default_is('public', 'criterios', 'creado_en', 'now()', 'C12 · criterios.creado_en now() por defecto');

-- C12 (b) · backtests: columnas y tipos, en su orden
select has_table('public', 'backtests', 'C12 · existe la tabla backtests');
select results_eq(
  $$select a.attname::text collate "default", format_type(a.atttypid, a.atttypmod)
      from pg_attribute a
     where a.attrelid = 'public.backtests'::regclass and a.attnum > 0 and not a.attisdropped
     order by a.attnum$$,
  $$values ('id'::text, 'uuid'::text), ('codigo', 'text'), ('estrategia_id', 'text'), ('activo_id', 'text'),
           ('timeframe', 'text'), ('periodo', 'text'), ('variante', 'text'), ('params_hash', 'text'),
           ('preregistro_id', 'uuid'), ('fecha_inicio', 'date'), ('fecha_fin', 'date'), ('operaciones', 'integer'),
           ('saltadas_por_tamano', 'integer'), ('profit_factor', 'numeric'), ('retorno_neto_pct', 'numeric'),
           ('drawdown_max_pct', 'numeric'), ('acierto_pct', 'numeric'), ('ratio_promedio', 'numeric'),
           ('expectativa_r', 'numeric'), ('t_stat', 'numeric'), ('peor_anio_pct', 'numeric'),
           ('mayor_ganadora_pct', 'numeric'), ('racha_perdedora', 'integer'), ('costo_promedio_r', 'numeric'),
           ('dias_promedio', 'numeric'), ('mc_dd_p95', 'numeric'), ('mc_pf_p5', 'numeric'), ('clasificacion', 'text'),
           ('motivo', 'text[]'), ('criterios_version', 'integer'), ('csv_url', 'text'), ('curva_url', 'text'),
           ('metrics', 'jsonb'), ('creado_en', 'timestamp with time zone')$$,
  'C12 · backtests tiene exactamente las columnas de Spec §6.2 con sus tipos'
);
select col_is_pk('public', 'backtests', 'id', 'C12 · backtests.id es la clave primaria');
select col_has_default('public', 'backtests', 'id', 'C12 · backtests.id con valor por defecto');
select col_not_null('public', 'backtests', 'codigo', 'C12 · backtests.codigo no nulo');
select col_is_unique('public', 'backtests', 'codigo', 'C12 · backtests.codigo único');
select col_not_null('public', 'backtests', 'estrategia_id', 'C12 · backtests.estrategia_id no nulo');
select col_is_null('public', 'backtests', 'activo_id', 'C12 · backtests.activo_id admite null');
select col_not_null('public', 'backtests', 'periodo', 'C12 · backtests.periodo no nulo');
select col_not_null('public', 'backtests', 'params_hash', 'C12 · backtests.params_hash no nulo');
select col_default_is('public', 'backtests', 'creado_en', 'now()', 'C12 · backtests.creado_en now() por defecto');
select fk_ok('public', 'backtests', 'estrategia_id', 'public', 'estrategias', 'id', 'C12 · estrategia_id → estrategias(id)');
select fk_ok('public', 'backtests', 'activo_id', 'public', 'activos', 'id', 'C12 · activo_id → activos(id)');
select fk_ok('public', 'backtests', 'preregistro_id', 'public', 'preregistros', 'id', 'C12 · preregistro_id → preregistros(id)');
select fk_ok('public', 'backtests', 'criterios_version', 'public', 'criterios', 'version', 'C12 · criterios_version → criterios(version)');

-- C12 (c) · unicidad de §6.2 con null igual a null
select ok(
  exists (
    select 1
      from pg_index i
     where i.indrelid = 'public.backtests'::regclass
       and i.indisunique
       and i.indnullsnotdistinct
       and (select array_agg(a.attname::text order by k.ord)
              from unnest(i.indkey::int2[]) with ordinality as k (attnum, ord)
              join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum)
           = array['estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante', 'params_hash']
  ),
  'C12 · índice único (estrategia_id, activo_id, timeframe, periodo, variante, params_hash) nulls not distinct'
);

-- C12 (d) · RLS, políticas y permisos
select ok((select relrowsecurity from pg_class where oid = 'public.criterios'::regclass), 'C12 · RLS activa en criterios');
select ok((select relrowsecurity from pg_class where oid = 'public.backtests'::regclass), 'C12 · RLS activa en backtests');
select policies_are('public', 'criterios', array['criterios_leer'], 'C12 · criterios: solo la política de lectura');
select policies_are('public', 'backtests', array['backtests_leer'], 'C12 · backtests: solo la política de lectura');
select ok(
  (select cmd = 'SELECT' and roles = array['authenticated']::name[] and qual like '%es_lector()%'
     from pg_policies where schemaname = 'public' and tablename = 'criterios' and policyname = 'criterios_leer'),
  'C12 · criterios_leer: select para authenticated con es_lector()'
);
select ok(
  (select cmd = 'SELECT' and roles = array['authenticated']::name[] and qual like '%es_lector()%'
     from pg_policies where schemaname = 'public' and tablename = 'backtests' and policyname = 'backtests_leer'),
  'C12 · backtests_leer: select para authenticated con es_lector()'
);
select table_privs_are('public', 'criterios', 'anon', array[]::text[], 'C12 · anon sin permisos en criterios');
select table_privs_are('public', 'backtests', 'anon', array[]::text[], 'C12 · anon sin permisos en backtests');
select table_privs_are('public', 'criterios', 'authenticated', array['SELECT'], 'C12 · authenticated solo lee criterios');
select table_privs_are('public', 'backtests', 'authenticated', array['SELECT'], 'C12 · authenticated solo lee backtests');

-- C13 · datos: criterios versión 1 (= criteria.yaml), un pre-registro de prueba y las 30 filas del fixture, en su
-- orden, como service role. Todas entran con clasificacion = aprobada y motivo = {} para probar que el trigger los pisa.
set local role service_role;
insert into public.criterios (version, contenido, vigente) values (1, '{"diseno":{"operaciones_min":300,"activos_pf_1_min":3,"profit_factor_min":1.3,"t_stat_min":2,"expectativa_r_min":0.2,"expectativa_r_min_larga":0.35,"duracion_larga_dias":10,"mc_dd_p95_max_pct":25,"mc_pf_p5_min":1.1,"peor_anio_min_pct":-8,"mayor_ganadora_max_pct":25},"robustez":{"variantes":6,"pf_mayor_que":1.15,"dd_menor_que_pct":20,"pf_desplome":1},"no_vistos":{"pf_min":1.1},"prueba":{"operaciones_min":50,"profit_factor_min":1.2,"dd_max_pct":18,"expectativa_r_min":0.15,"expectativa_fraccion_diseno_min":0.5,"neto_positivo":true},"decision":{"activo_pf_min":1,"puerta1_activos_min":3,"estados":["activa","descartada"]},"timeframe":{"principal":"1d","score_4h_factor_min":1.5,"pf_min":1.3,"mc_dd_p95_max_pct":25,"ventanas_dia_max":2}}'::jsonb, true);

insert into public.preregistros (id, canonical_hash, contenido_md)
values ('00000000-0000-4000-8000-0000000000b1', repeat('a', 64), 'prueba');

insert into public.backtests (
  codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash, preregistro_id,
  operaciones, profit_factor, t_stat, expectativa_r, dias_promedio, mc_dd_p95, mc_pf_p5, peor_anio_pct,
  mayor_ganadora_pct, drawdown_max_pct, retorno_neto_pct, clasificacion, motivo
) values
  ('clasif-01-diseno-aprobada', 'E1', 'spx', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, 2.5, 0.42, 6, 20, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-02-diseno-en-umbral', 'E1', 'ndx', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 300, 1.3, 2, 0.2, 10, 25, 1.1, -8, 25, 12, 40, 'aprobada', '{}'),
  ('clasif-03-diseno-operaciones', 'E1', 'xauusd', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 299, 1.5, 2.5, 0.3, 6, 20, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-04-diseno-profit-factor', 'E1', 'eurusd', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.29, 2.5, 0.3, 6, 20, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-05-diseno-t-stat', 'E1', 'btcusdt', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, 1.99, 0.3, 6, 20, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-06-diseno-expectativa', 'E2', 'spx', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, 2.5, 0.19, 6, 20, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-07-diseno-mc-dd', 'E2', 'ndx', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, 2.5, 0.3, 6, 25.01, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-08-diseno-mc-pf', 'E2', 'xauusd', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, 2.5, 0.3, 6, 20, 1.09, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-09-diseno-peor-anio', 'E2', 'eurusd', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, 2.5, 0.3, 6, 20, 1.2, -8.01, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-10-diseno-mayor-ganadora', 'E2', 'btcusdt', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, 2.5, 0.3, 6, 20, 1.2, -5, 25.01, 12, 40, 'aprobada', '{}'),
  ('clasif-11-diseno-duracion-larga', 'E3', 'spx', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, 2.5, 0.3, 11, 20, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-12-diseno-t-stat-null', 'E3', 'ndx', '1d', 'diseno', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, null, 0.3, 6, 20, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-13-sesgo-agrupada-tres-motivos', 'E3', null, null, 'sesgo', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.1, 1.5, 0.3, 6, 20, 1.2, -5, 30, 12, 40, 'aprobada', '{}'),
  ('clasif-14-robustez-aprobada', 'E1', 'spx', '1d', 'robustez', 'r1', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 120, 1.16, 1.2, 0.1, 6, 30, 0.9, -9, 10, 19.99, 20, 'aprobada', '{}'),
  ('clasif-15-robustez-profit-factor', 'E1', 'spx', '1d', 'robustez', 'r2', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.15, 2.5, 0.3, 6, 20, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-16-robustez-drawdown', 'E1', 'spx', '1d', 'robustez', 'r3', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, 2.5, 0.3, 6, 20, 1.2, -5, 10, 20, 40, 'aprobada', '{}'),
  ('clasif-17-no-visto-aprobada', 'E1', 'dax', '1d', 'no_visto', 'be_1r', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 40, 1.1, 0.8, 0.05, 6, 35, 0.7, -12, 40, 22, 5, 'aprobada', '{}'),
  ('clasif-18-no-visto-profit-factor', 'E1', 'usdjpy', '1d', 'no_visto', 'be_1r', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.09, 2.5, 0.3, 6, 20, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-19-prueba-aprobada-con-diseno', 'E1', 'spx', '1d', 'prueba', 'be_1r', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 60, 1.3, 1.8, 0.25, 6, 22, 1, -6, 15, 15, 8, 'aprobada', '{}'),
  ('clasif-20-prueba-operaciones', 'E1', 'spx', '1d', 'prueba', 'be_1r', '2222222222222222222222222222222222222222222222222222222222222222', '00000000-0000-4000-8000-0000000000b1', 49, 1.3, 1.8, 0.25, 6, 22, 1, -6, 15, 15, 8, 'aprobada', '{}'),
  ('clasif-21-prueba-profit-factor', 'E1', 'spx', '1d', 'prueba', 'be_1r', '3333333333333333333333333333333333333333333333333333333333333333', '00000000-0000-4000-8000-0000000000b1', 60, 1.19, 1.8, 0.25, 6, 22, 1, -6, 15, 15, 8, 'aprobada', '{}'),
  ('clasif-22-prueba-drawdown', 'E1', 'spx', '1d', 'prueba', 'be_1r', '4444444444444444444444444444444444444444444444444444444444444444', '00000000-0000-4000-8000-0000000000b1', 60, 1.3, 1.8, 0.25, 6, 22, 1, -6, 15, 18.01, 8, 'aprobada', '{}'),
  ('clasif-23-prueba-expectativa', 'E1', 'spx', '1d', 'prueba', 'be_1r', '5555555555555555555555555555555555555555555555555555555555555555', '00000000-0000-4000-8000-0000000000b1', 60, 1.3, 1.8, 0.14, 6, 22, 1, -6, 15, 15, 8, 'aprobada', '{}'),
  ('clasif-24-prueba-fraccion-diseno', 'E1', 'spx', '1d', 'prueba', 'be_1r', '6666666666666666666666666666666666666666666666666666666666666666', '00000000-0000-4000-8000-0000000000b1', 60, 1.3, 1.8, 0.2, 6, 22, 1, -6, 15, 15, 8, 'aprobada', '{}'),
  ('clasif-25-prueba-neto', 'E1', 'spx', '1d', 'prueba', 'be_1r', '7777777777777777777777777777777777777777777777777777777777777777', '00000000-0000-4000-8000-0000000000b1', 60, 1.3, 1.8, 0.25, 6, 22, 1, -6, 15, 15, 0, 'aprobada', '{}'),
  ('clasif-26-prueba-sin-diseno', 'E2', 'ndx', '4h', 'prueba', 'be_1r', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 60, 1.3, 1.8, 0.25, 2, 22, 1, -6, 15, 15, 8, 'aprobada', '{}'),
  ('clasif-27-guardian', 'E1', 'spx', '1d', 'guardian', 'base', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-4000-8000-0000000000b1', 400, 1.5, 2.5, 0.3, 6, 20, 1.2, -5, 10, 12, 40, 'aprobada', '{}'),
  ('clasif-28-gestion-agrupada', 'E1', null, null, 'gestion', 'be_1r', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', null, 1200, 1.45, 3.1, 0.28, 7.5, 18.5, 1.25, -4.25, 3.5, 11, 85, 'aprobada', '{}'),
  ('clasif-29-veto-agrupada', 'E2', null, null, 'veto', 'con', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', null, 900, 1.2, 2.4, 0.22, 5, 21, 1.12, -6.5, 4, 14, 30, 'aprobada', '{}'),
  ('clasif-30-portafolio-agrupada', 'E3', null, null, 'portafolio', 'be_1r', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', null, 650, 1.35, 2.2, 0.24, 8, 24, 1.15, -7, 6, 16, 55, 'aprobada', '{}');
reset role;

-- C13 · el trigger da lo mismo que el fixture en las 30 filas
create temp table esperado (codigo text primary key, clasificacion text not null, motivo text[] not null) on commit drop;
insert into esperado (codigo, clasificacion, motivo) values
  ('clasif-01-diseno-aprobada', 'aprobada', array[]::text[]),
  ('clasif-02-diseno-en-umbral', 'aprobada', array[]::text[]),
  ('clasif-03-diseno-operaciones', 'descartada', array['diseno.operaciones_min: valor 299, umbral >= 300']),
  ('clasif-04-diseno-profit-factor', 'descartada', array['diseno.profit_factor_min: valor 1.29, umbral >= 1.3']),
  ('clasif-05-diseno-t-stat', 'descartada', array['diseno.t_stat_min: valor 1.99, umbral >= 2']),
  ('clasif-06-diseno-expectativa', 'descartada', array['diseno.expectativa_r_min: valor 0.19, umbral >= 0.2']),
  ('clasif-07-diseno-mc-dd', 'descartada', array['diseno.mc_dd_p95_max_pct: valor 25.01, umbral <= 25']),
  ('clasif-08-diseno-mc-pf', 'descartada', array['diseno.mc_pf_p5_min: valor 1.09, umbral >= 1.1']),
  ('clasif-09-diseno-peor-anio', 'descartada', array['diseno.peor_anio_min_pct: valor -8.01, umbral >= -8']),
  ('clasif-10-diseno-mayor-ganadora', 'descartada', array['diseno.mayor_ganadora_max_pct: valor 25.01, umbral <= 25']),
  ('clasif-11-diseno-duracion-larga', 'descartada', array['diseno.expectativa_r_min_larga: valor 0.3, umbral >= 0.35']),
  ('clasif-12-diseno-t-stat-null', 'descartada', array['diseno.t_stat_min: valor null, umbral >= 2']),
  ('clasif-13-sesgo-agrupada-tres-motivos', 'descartada', array['diseno.profit_factor_min: valor 1.1, umbral >= 1.3', 'diseno.t_stat_min: valor 1.5, umbral >= 2', 'diseno.mayor_ganadora_max_pct: valor 30, umbral <= 25']),
  ('clasif-14-robustez-aprobada', 'aprobada', array[]::text[]),
  ('clasif-15-robustez-profit-factor', 'descartada', array['robustez.pf_mayor_que: valor 1.15, umbral > 1.15']),
  ('clasif-16-robustez-drawdown', 'descartada', array['robustez.dd_menor_que_pct: valor 20, umbral < 20']),
  ('clasif-17-no-visto-aprobada', 'aprobada', array[]::text[]),
  ('clasif-18-no-visto-profit-factor', 'descartada', array['no_vistos.pf_min: valor 1.09, umbral >= 1.1']),
  ('clasif-19-prueba-aprobada-con-diseno', 'aprobada', array[]::text[]),
  ('clasif-20-prueba-operaciones', 'descartada', array['prueba.operaciones_min: valor 49, umbral >= 50']),
  ('clasif-21-prueba-profit-factor', 'descartada', array['prueba.profit_factor_min: valor 1.19, umbral >= 1.2']),
  ('clasif-22-prueba-drawdown', 'descartada', array['prueba.dd_max_pct: valor 18.01, umbral <= 18']),
  ('clasif-23-prueba-expectativa', 'descartada', array['prueba.expectativa_r_min: valor 0.14, umbral >= 0.15']),
  ('clasif-24-prueba-fraccion-diseno', 'descartada', array['prueba.expectativa_fraccion_diseno_min: valor 0.2, umbral >= 0.21']),
  ('clasif-25-prueba-neto', 'descartada', array['prueba.neto_positivo: valor 0, umbral > 0']),
  ('clasif-26-prueba-sin-diseno', 'descartada', array['prueba.expectativa_fraccion_diseno_min: valor 0.25, umbral >= null']),
  ('clasif-27-guardian', 'descartada', array['periodo guardian: sin criterios pre-registrados']),
  ('clasif-28-gestion-agrupada', 'aprobada', array[]::text[]),
  ('clasif-29-veto-agrupada', 'descartada', array['diseno.profit_factor_min: valor 1.2, umbral >= 1.3']),
  ('clasif-30-portafolio-agrupada', 'aprobada', array[]::text[]);

select is((select count(*)::int from public.backtests where codigo like 'clasif-%'), 30, 'C13 · entraron las 30 filas del fixture');
select results_eq(
  $$select b.codigo, b.clasificacion, b.motivo from public.backtests b where b.codigo like 'clasif-%' order by b.codigo$$,
  $$select e.codigo, e.clasificacion, e.motivo from esperado e order by e.codigo$$,
  'C13 · clasificacion y motivo de cada fila = su esperado del fixture'
);
select is(
  (select count(*)::int from public.backtests
    where codigo like 'clasif-%' and (clasificacion is null or motivo is null or criterios_version is null)),
  0,
  'C13 · ninguna fila queda con clasificacion, motivo o criterios_version en null'
);
select is(
  (select count(*)::int from public.backtests where codigo like 'clasif-%' and criterios_version = 1),
  30,
  'C13 · las 30 filas guardan criterios_version = 1'
);

-- C12 (b) · checks de backtests (con criterios vigentes, para que el trigger no falle antes que el check)
set local role service_role;
select throws_ok(
  $$insert into public.backtests (codigo, estrategia_id, timeframe, periodo, params_hash) values ('c12-tf', 'E1', '1w', 'diseno', repeat('d', 64))$$,
  '23514', null,
  'C12 · timeframe solo admite 1d, 4h o null'
);
select throws_ok(
  $$insert into public.backtests (codigo, estrategia_id, periodo, params_hash) values ('c12-periodo', 'E1', 'otro', repeat('d', 64))$$,
  '23514', null,
  'C12 · periodo solo admite los 9 de Spec §6.2'
);
select throws_ok(
  $$insert into public.backtests (codigo, estrategia_id, periodo, params_hash) values ('c12-hash', 'E1', 'diseno', 'NO-ES-UN-HASH')$$,
  '23514', null,
  'C12 · params_hash solo acepta 64 caracteres [0-9a-f]'
);
select throws_ok(
  $$update public.backtests set clasificacion = 'observacion' where codigo = 'clasif-01-diseno-aprobada'$$,
  '23514', null,
  'C12 · clasificacion solo admite aprobada, descartada o null (no hay observación, RN-30)'
);

-- C14 · unicidades y sin criterios vigentes no inserta
select throws_ok(
  $$insert into public.criterios (version, contenido, vigente) values (2, '{}'::jsonb, true)$$,
  '23505', null,
  'C14 · un segundo criterio vigente falla'
);
select lives_ok(
  $$insert into public.backtests (codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash)
    values ('c14-agrupada-1', 'E1', null, null, 'gestion', 'be_1r', repeat('c', 64))$$,
  'C14 · entra una corrida agrupada'
);
select throws_ok(
  $$insert into public.backtests (codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash)
    values ('c14-agrupada-2', 'E1', null, null, 'gestion', 'be_1r', repeat('c', 64))$$,
  '23505', null,
  'C14 · la misma corrida agrupada no entra dos veces (null igual a null)'
);
update public.criterios set vigente = false;
select throws_ok(
  $$insert into public.backtests (codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash)
    values ('c14-sin-criterios', 'E1', 'spx', '1d', 'diseno', 'base', repeat('e', 64))$$,
  'P0001', null,
  'C14 · sin criterios vigentes el insert falla'
);
reset role;
select is((select count(*)::int from public.backtests where codigo = 'c14-sin-criterios'), 0, 'C14 · la fila sin criterios no quedó');

-- C15 · función y trigger al insertar
select function_returns('public', 'clasificar_backtest', array[]::name[], 'trigger', 'C15 · clasificar_backtest() devuelve trigger');
select ok(
  (select 'search_path=""' = any (proconfig) from pg_proc where oid = 'public.clasificar_backtest()'::regprocedure),
  'C15 · clasificar_backtest con search_path vacío'
);
select ok(
  exists (
    select 1 from pg_trigger t
     where t.tgrelid = 'public.backtests'::regclass
       and t.tgfoid = 'public.clasificar_backtest()'::regprocedure
       and not t.tgisinternal
       and (t.tgtype & 1) = 1   -- for each row
       and (t.tgtype & 2) = 2   -- before
       and (t.tgtype & 4) = 4   -- insert
  ),
  'C15 · trigger before insert for each row en backtests que ejecuta clasificar_backtest()'
);
select ok(
  not exists (
    select 1 from pg_trigger t
     where t.tgrelid = 'public.backtests'::regclass
       and t.tgfoid = 'public.clasificar_backtest()'::regprocedure
       and (t.tgtype & 16) = 16  -- update
  ),
  'C15 · ningún trigger de update en backtests ejecuta clasificar_backtest() (solo al insertar)'
);

select * from finish();
rollback;
