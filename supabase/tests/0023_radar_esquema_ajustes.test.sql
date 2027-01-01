-- pgTAP · 0023_radar_esquema_ajustes (tanda #152 · RF-20 · C1 a C5 · Spec §4.6 «Activos» y Bloque 1 · §6.2 · §6.3).
-- Corre con `pnpm supabase test db` contra la base local (todas las migraciones + semilla), dentro de una transacción
-- que se deshace al final. Datos inventados, insertados como postgres; correos @ejemplo.invalid. C3 y C4 miran la base
-- recién creada, así que van antes que todo lo que escribe; C5 publica una versión y va al final.
-- Lo escribe el constructor (spec RF-20 S7): el candado del probador no deja escribir `supabase/tests/*.test.sql`.
begin;
select plan(25);

-- ─────────────────────────────── C3 · instrumento_vivo y broker por migración ───────────────────────────────
select ok((select a.instrumento_vivo = 'XAUUSD' and a.broker = 'OANDA' from public.activos a where a.id = 'xauusd'),
          'C3 · instrumento_vivo y broker por migración · xauusd = (XAUUSD, OANDA)');
select ok((select a.instrumento_vivo = 'EURUSD' and a.broker = 'OANDA' from public.activos a where a.id = 'eurusd'),
          'C3 · instrumento_vivo y broker por migración · eurusd = (EURUSD, OANDA)');
select ok((select a.instrumento_vivo = 'BTCUSDT' and a.broker = 'BINANCE' from public.activos a where a.id = 'btcusdt'),
          'C3 · instrumento_vivo y broker por migración · btcusdt = (BTCUSDT, BINANCE)');
select is(
  (select count(*)::int from public.activos a
    where a.id in ('spx', 'ndx', 'dax', 'usdjpy', 'ethusdt', 'xagusd')
      and a.instrumento_vivo is null and a.broker is null),
  6,
  'C3 · instrumento_vivo y broker por migración · spx, ndx, dax, usdjpy, ethusdt y xagusd siguen con los dos en null'
);

-- ─────────────────────────────── C4 · versión 1 de parametros ───────────────────────────────
select is((select count(*)::int from public.parametros), 1, 'C4 · versión 1 de parametros · exactamente 1 fila');
select ok(
  (select p.version = 1 and p.vigente and not p.emergencia and btrim(p.motivo) <> '' from public.parametros p),
  'C4 · versión 1 de parametros · version 1, vigente, sin emergencia y con motivo'
);
select is(
  (select array_agg(k order by k) from public.parametros p, jsonb_object_keys(p.contenido) as k),
  (select array_agg(k order by k) from unnest(array[
    'capital', 'riesgo', 'topes', 'portafolio', 'entrada', 'stop', 'objetivo', 'gestion', 'robustez', 'salidas',
    'fin_de_semana', 'veto_macro', 'e1', 'e2', 'e3', 'e4', 'e5', 'periodos', 'estadistica']) as k),
  'C4 · versión 1 de parametros · las 19 claves de primer nivel de params.yaml'
);
select is((select p.contenido #>> '{capital,base_usd}' from public.parametros p), '5000',
          'C4 · versión 1 de parametros · capital.base_usd = 5000');
select is((select p.contenido #>> '{e5,ventana_velas,4h}' from public.parametros p), '1512',
          'C4 · versión 1 de parametros · e5.ventana_velas.4h = 1512');
select is((select p.contenido #>> '{estadistica,semilla}' from public.parametros p), '20261113',
          'C4 · versión 1 de parametros · estadistica.semilla = 20261113');

-- ─────────────────────────────── C2 · columnas espejo nuevas en activos ───────────────────────────────
select col_type_is('public', 'activos', 'clase', 'text', 'C2 · columnas espejo nuevas en activos · clase es text');
select col_type_is('public', 'activos', 'stop_tope_pct', 'numeric', 'C2 · columnas espejo nuevas en activos · stop_tope_pct es numeric');
select col_type_is('public', 'activos', 'paso_unidad', 'text', 'C2 · columnas espejo nuevas en activos · paso_unidad es text');
select col_type_is('public', 'activos', 'spread_costo_unidad', 'text', 'C2 · columnas espejo nuevas en activos · spread_costo_unidad es text');
select col_is_null('public', 'activos', 'clase', 'C2 · columnas espejo nuevas en activos · clase admite nulo');
select col_is_null('public', 'activos', 'stop_tope_pct', 'C2 · columnas espejo nuevas en activos · stop_tope_pct admite nulo');
select col_is_null('public', 'activos', 'paso_unidad', 'C2 · columnas espejo nuevas en activos · paso_unidad admite nulo');
select col_is_null('public', 'activos', 'spread_costo_unidad', 'C2 · columnas espejo nuevas en activos · spread_costo_unidad admite nulo');
select policies_are('public', 'activos', array['activos_leer'],
                    'C2 · columnas espejo nuevas en activos · activos_leer sigue siendo la única política');

-- ─────────────────────────────── C1 · notas_journal exige exactamente uno ───────────────────────────────
-- Activo de prueba fuera de todo clúster: limite_posiciones() lee la versión 1 y no choca.
insert into public.activos (id, nombre) values ('prueba23', 'Activo de prueba 0023');
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos)
  values ('00000000-0000-4000-8000-000000002311', 'prueba23', 'largo', 'ejecutada', 2000, 1970, 2060, 10);
insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos)
  values ('00000000-0000-4000-8000-000000002321', '00000000-0000-4000-8000-000000002311', 'prueba23', 'largo', 'abierta',
          2000, 1970, 1970, 2060, 10);

select throws_ok(
  $$insert into public.notas_journal (senal_id, posicion_id, texto)
      values ('00000000-0000-4000-8000-000000002311', '00000000-0000-4000-8000-000000002321', 'Nota con los dos')$$,
  '23514', null, 'C1 · notas_journal exige exactamente uno · (a) con señal y posición a la vez falla con 23514'
);
select throws_ok(
  $$insert into public.notas_journal (senal_id, posicion_id, texto) values (null, null, 'Nota sin dueño')$$,
  '23514', null, 'C1 · notas_journal exige exactamente uno · (b) sin señal ni posición falla con 23514'
);
select lives_ok(
  $$insert into public.notas_journal (senal_id, texto) values ('00000000-0000-4000-8000-000000002311', 'Nota de la señal')$$,
  'C1 · notas_journal exige exactamente uno · (c) solo con la señal entra'
);
select lives_ok(
  $$insert into public.notas_journal (posicion_id, texto) values ('00000000-0000-4000-8000-000000002321', 'Nota de la posición')$$,
  'C1 · notas_journal exige exactamente uno · (d) solo con la posición entra'
);

-- ─────────────────────────────── C5 · la siguiente versión es la 2 ───────────────────────────────
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000002301', 'dueno-ajustes@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values ('00000000-0000-4000-8000-000000002301', 'dueno-ajustes@ejemplo.invalid', 'dueno');
create temporary table v1_c5 on commit drop as select p.contenido from public.parametros p where p.version = 1;
-- Un `rollback` no deshace `nextval`: los archivos anteriores (0012…0022 insertan en `parametros`) dejan la secuencia
-- más adelante que en la base recién creada. Se vuelve al estado que deja 0023 en una base nueva (última = 1, ya usada)
-- y se mide que la RPC publique la 2 con eso.
select setval('public.parametros_version_seq', 1);

set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002301","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002301';
select ok(
  (select r.version = 2 and r.vigente
     from public.nueva_version_parametros('{"prueba": 1}', 'Prueba de secuencia', true) r),
  'C5 · la siguiente versión es la 2 · la fila devuelta es la version 2 y vigente'
);
reset role;
select ok(
  (select not p.vigente and p.contenido = (select c.contenido from v1_c5 c) from public.parametros p where p.version = 1),
  'C5 · la siguiente versión es la 2 · la version 1 queda no vigente y con el mismo contenido'
);

select * from finish();
rollback;
