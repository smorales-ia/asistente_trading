-- pgTAP · 0024_radar_mover_stop_no_llenada (tanda #152 · RF-26 · C2 a C13 · Spec §6.3 `posiciones` · §6.4 · §1.5
-- regla 8). Corre con `pnpm supabase test db` contra la base local (migraciones + semilla), dentro de una transacción
-- que se deshace al final. Datos inventados, insertados como postgres; correos @ejemplo.invalid. Activos `pruebam`
-- (valor_por_paso 0.1) y `pruebaz` (sin valor_por_paso), fuera de todo clúster. Entre criterios, pg_temp.cerrar_abiertas()
-- deja cerradas las posiciones de prueba, para no tocar el límite de 3 de limite_posiciones().
-- Lo escribe el constructor: el candado del probador no deja escribir `supabase/tests/*.test.sql`.
begin;
select plan(40);

-- ─────────────────────────────── Datos de partida ───────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000002401', 'dueno-mover-stop@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000002402', 'lector-mover-stop@ejemplo.invalid'),
  ('00000000-0000-4000-8000-000000002403', 'sin-fila-mover-stop@ejemplo.invalid');
insert into public.usuarios (id, email, rol) values
  ('00000000-0000-4000-8000-000000002401', 'dueno-mover-stop@ejemplo.invalid', 'dueno'),
  ('00000000-0000-4000-8000-000000002402', 'lector-mover-stop@ejemplo.invalid', 'lector');
insert into public.activos (id, nombre, valor_por_paso) values
  ('pruebam', 'Activo de prueba M', 0.1),
  ('pruebaz', 'Activo de prueba Z', null);
-- Sin la versión 1 que carga 0023: parámetros vigentes sin clústeres (limite_posiciones() los exige para abrir).
delete from public.parametros;
insert into public.parametros (contenido, motivo, vigente, creado_por) values (
  '{"portafolio": {"clusters": {}, "anti_usd_largos": []}}', 'prueba', true, 'pgtap'
);

-- Abre (como postgres) una señal ejecutada y su posición.
create procedure pg_temp.abrir(senal uuid, posicion uuid, activo text, lado text, estado text, stop numeric) language sql as $$
  insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos)
    values (senal, activo, lado, 'ejecutada', 2000, stop, case when lado = 'largo' then 2060 else 1940 end, 10);
  insert into public.posiciones (id, senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, objetivo, pasos,
                                 cerrada_en, motivo_cierre)
    values (posicion, senal, activo, lado, estado, 2000, stop, stop, case when lado = 'largo' then 2060 else 1940 end, 10,
            case when estado = 'cerrada' then now() end, case when estado = 'cerrada' then 'manual' end);
$$;
-- Deja cerradas (como postgres) las posiciones de prueba que siguen abiertas.
create procedure pg_temp.cerrar_abiertas() language sql as $$
  update public.posiciones set estado = 'cerrada' where activo_id in ('pruebam', 'pruebaz') and estado <> 'cerrada';
$$;

-- Lo que devuelve mover_stop, para mirarlo después como postgres.
create temporary table devuelta (like public.posiciones);
grant select, insert on devuelta to authenticated;

-- Sesión del dueño (el rol se pone y se saca en cada criterio).
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002401","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002401';

-- ─────────────────────────────── C2 · motivo_cierre acepta no_llenada y rechaza otro texto ───────────────────────────────
insert into public.senales (id, activo_id, lado, estado, entrada, stop, objetivo, pasos)
  values ('00000000-0000-4000-8000-0000000024a1', 'pruebam', 'largo', 'ejecutada', 2000, 1970, 2060, 10);
select lives_ok(
  $$insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, pasos, motivo_cierre)
      values ('00000000-0000-4000-8000-0000000024a1', 'pruebam', 'largo', 'cerrada', 2000, 1970, 1970, 10, 'no_llenada')$$,
  'C2 · motivo_cierre acepta no_llenada y rechaza otro texto · una posición cerrada con no_llenada entra'
);
select throws_ok(
  $$insert into public.posiciones (senal_id, activo_id, lado, estado, entrada_real, stop_inicial, stop_actual, pasos, motivo_cierre)
      values ('00000000-0000-4000-8000-0000000024a1', 'pruebam', 'largo', 'cerrada', 2000, 1970, 1970, 10, 'observacion')$$,
  '23514', null, 'C2 · motivo_cierre acepta no_llenada y rechaza otro texto · observacion falla con 23514'
);

-- ─────────────────────────────── C3 · mover_stop security definer y permisos ───────────────────────────────
select has_function('public', 'mover_stop', array['uuid', 'numeric'],
                    'C3 · mover_stop security definer y permisos · existe mover_stop(uuid, numeric)');
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""'] and p.prorettype = 'public.posiciones'::regtype
     from pg_proc p where p.oid = 'public.mover_stop(uuid,numeric)'::regprocedure),
  'C3 · mover_stop security definer y permisos · security definer, search_path vacío y devuelve public.posiciones'
);
select ok(has_function_privilege('authenticated', 'public.mover_stop(uuid,numeric)', 'execute'),
          'C3 · mover_stop security definer y permisos · authenticated la ejecuta');
select ok(not has_function_privilege('anon', 'public.mover_stop(uuid,numeric)', 'execute'),
          'C3 · mover_stop security definer y permisos · anon no la ejecuta');

-- ─────────────────────────────── C4 · largo a favor sube el stop ───────────────────────────────
call pg_temp.abrir('00000000-0000-4000-8000-0000000024b1', '00000000-0000-4000-8000-0000000024c1', 'pruebam', 'largo', 'abierta', 1970);
delete from devuelta;
set local role authenticated;
select lives_ok($$insert into devuelta select * from public.mover_stop('00000000-0000-4000-8000-0000000024c1', 1985)$$,
                'C4 · largo a favor sube el stop · el dueño mueve el stop a 1985');
reset role;
select ok(
  (select d.stop_actual = 1985 and d.stop_inicial = 1970 and not d.desviacion and d.motivo_desviacion is null
     from devuelta d where d.id = '00000000-0000-4000-8000-0000000024c1'),
  'C4 · largo a favor sube el stop · la fila devuelta trae stop 1985, stop inicial 1970 y sin desviación'
);
select ok(
  (select p.stop_actual = 1985 and p.stop_inicial = 1970 and not p.desviacion and p.motivo_desviacion is null
     from public.posiciones p where p.id = '00000000-0000-4000-8000-0000000024c1'),
  'C4 · largo a favor sube el stop · la fila guardada trae stop 1985, stop inicial 1970 y sin desviación'
);
call pg_temp.cerrar_abiertas();

-- ─────────────────────────────── C5 · corto a favor baja el stop ───────────────────────────────
call pg_temp.abrir('00000000-0000-4000-8000-0000000024b2', '00000000-0000-4000-8000-0000000024c2', 'pruebam', 'corto', 'abierta', 1.1050);
set local role authenticated;
select lives_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c2', 1.1000)$$,
                'C5 · corto a favor baja el stop · el dueño mueve el stop a 1.1000');
reset role;
select ok(
  (select p.stop_actual = 1.1000 and not p.desviacion from public.posiciones p where p.id = '00000000-0000-4000-8000-0000000024c2'),
  'C5 · corto a favor baja el stop · la posición queda con stop 1.1000 y sin desviación'
);
call pg_temp.cerrar_abiertas();

-- ─────────────────────────────── C6 · largo en contra no mueve y marca desviación ───────────────────────────────
call pg_temp.abrir('00000000-0000-4000-8000-0000000024b3', '00000000-0000-4000-8000-0000000024c3', 'pruebam', 'largo', 'abierta', 1970);
delete from devuelta;
set local role authenticated;
select lives_ok($$insert into devuelta select * from public.mover_stop('00000000-0000-4000-8000-0000000024c3', 1960)$$,
                'C6 · largo en contra no mueve y marca desviación · la llamada no lanza error');
reset role;
select ok(
  (select d.stop_actual = 1970 and d.desviacion and d.motivo_desviacion = 'stop_en_contra'
     from devuelta d where d.id = '00000000-0000-4000-8000-0000000024c3'),
  'C6 · largo en contra no mueve y marca desviación · la fila devuelta sigue con stop 1970 y marca stop_en_contra'
);
select ok(
  (select p.stop_actual = 1970 and p.desviacion and p.motivo_desviacion = 'stop_en_contra'
     from public.posiciones p where p.id = '00000000-0000-4000-8000-0000000024c3'),
  'C6 · largo en contra no mueve y marca desviación · la fila guardada sigue con stop 1970 y marca stop_en_contra'
);
call pg_temp.cerrar_abiertas();

-- ─────────────────────────────── C7 · corto en contra no mueve y marca desviación ───────────────────────────────
call pg_temp.abrir('00000000-0000-4000-8000-0000000024b4', '00000000-0000-4000-8000-0000000024c4', 'pruebam', 'corto', 'abierta', 1.1050);
set local role authenticated;
select lives_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c4', 1.1100)$$,
                'C7 · corto en contra no mueve y marca desviación · la llamada no lanza error');
reset role;
select ok(
  (select p.stop_actual = 1.1050 and p.desviacion and p.motivo_desviacion = 'stop_en_contra'
     from public.posiciones p where p.id = '00000000-0000-4000-8000-0000000024c4'),
  'C7 · corto en contra no mueve y marca desviación · la posición sigue con stop 1.1050 y marca stop_en_contra'
);
call pg_temp.cerrar_abiertas();

-- ─────────────────────────────── C8 · mover_stop rechaza datos inválidos y posición cerrada ───────────────────────────────
call pg_temp.abrir('00000000-0000-4000-8000-0000000024b5', '00000000-0000-4000-8000-0000000024c5', 'pruebam', 'largo', 'abierta', 1970);
call pg_temp.abrir('00000000-0000-4000-8000-0000000024b6', '00000000-0000-4000-8000-0000000024c6', 'pruebam', 'largo', 'cerrada', 1970);
set local role authenticated;
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c5', 1970)$$, '22023', null,
                 'C8 · mover_stop rechaza datos inválidos y posición cerrada · igual al actual');
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c5', null)$$, '22023', null,
                 'C8 · mover_stop rechaza datos inválidos y posición cerrada · null');
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c5', 0)$$, '22023', null,
                 'C8 · mover_stop rechaza datos inválidos y posición cerrada · 0');
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c5', -1)$$, '22023', null,
                 'C8 · mover_stop rechaza datos inválidos y posición cerrada · -1');
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c5', 'NaN')$$, '22023', null,
                 'C8 · mover_stop rechaza datos inválidos y posición cerrada · NaN');
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c5', 'Infinity')$$, '22023', null,
                 'C8 · mover_stop rechaza datos inválidos y posición cerrada · Infinity');
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024ff', 1985)$$, 'P0002', null,
                 'C8 · mover_stop rechaza datos inválidos y posición cerrada · posición que no existe');
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c6', 1985)$$, 'P0001', null,
                 'C8 · mover_stop rechaza datos inválidos y posición cerrada · posición cerrada');
reset role;
select ok(
  (select count(*) = 2 and bool_and(p.stop_actual = 1970 and not p.desviacion)
     from public.posiciones p where p.id in ('00000000-0000-4000-8000-0000000024c5', '00000000-0000-4000-8000-0000000024c6')),
  'C8 · mover_stop rechaza datos inválidos y posición cerrada · las dos posiciones siguen con stop 1970 y sin desviación'
);
call pg_temp.cerrar_abiertas();

-- ─────────────────────────────── C9 · solo el dueño mueve el stop ───────────────────────────────
call pg_temp.abrir('00000000-0000-4000-8000-0000000024b7', '00000000-0000-4000-8000-0000000024c7', 'pruebam', 'largo', 'abierta', 1970);
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002402","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002402';
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c7', 1985)$$, '42501', null,
                 'C9 · solo el dueño mueve el stop · el lector no lo mueve');
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002403","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002403';
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c7', 1985)$$, '42501', null,
                 'C9 · solo el dueño mueve el stop · un usuario sin fila no lo mueve');
reset role;
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
set local "request.jwt.claim.sub" to '';
select throws_ok($$select public.mover_stop('00000000-0000-4000-8000-0000000024c7', 1985)$$, '42501', null,
                 'C9 · solo el dueño mueve el stop · anon no tiene permiso');
reset role;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002401","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002401';
select ok(
  (select p.stop_actual = 1970 and not p.desviacion from public.posiciones p where p.id = '00000000-0000-4000-8000-0000000024c7'),
  'C9 · solo el dueño mueve el stop · la posición sigue con stop 1970 y sin desviación'
);
call pg_temp.cerrar_abiertas();

-- ─────────────────────────────── C10 · no_llenada cierra sin resultado y cancela la señal ───────────────────────────────
call pg_temp.abrir('00000000-0000-4000-8000-0000000024b8', '00000000-0000-4000-8000-0000000024c8', 'pruebam', 'largo', 'abierta', 1970);
set local role authenticated;
select lives_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000024c8', null, 'no_llenada', null, null, null)$$,
                'C10 · no_llenada cierra sin resultado y cancela la señal · el dueño cierra con no_llenada');
reset role;
select ok(
  (select p.estado = 'cerrada' and p.motivo_cierre = 'no_llenada' and p.cerrada_en is not null
          and p.precio_cierre is null and p.swap_usd is null and p.dolar_observado is null and p.r_planificado is null
          and p.r_real is null and p.slippage_r is null and p.costo_total_usd is null and p.dias is null
          and p.resultado_usd is null and p.resultado_clp is null
     from public.posiciones p where p.id = '00000000-0000-4000-8000-0000000024c8'),
  'C10 · no_llenada cierra sin resultado y cancela la señal · la posición queda cerrada, con no_llenada y sin resultado'
);
select is((select s.estado from public.senales s where s.id = '00000000-0000-4000-8000-0000000024b8'), 'cancelada',
          'C10 · no_llenada cierra sin resultado y cancela la señal · la señal queda cancelada');

-- ─────────────────────────────── C11 · no_llenada ignora precio, swap y dólar ───────────────────────────────
call pg_temp.abrir('00000000-0000-4000-8000-0000000024b9', '00000000-0000-4000-8000-0000000024c9', 'pruebaz', 'corto', 'abierta', 2030);
set local role authenticated;
select lives_ok(
  $$select public.cerrar_posicion('00000000-0000-4000-8000-0000000024c9', 1990, 'no_llenada', 3.5, 'https://ejemplo.invalid/captura.png', 950)$$,
  'C11 · no_llenada ignora precio, swap y dólar · el dueño cierra con no_llenada aunque el activo no tenga valor_por_paso'
);
reset role;
select ok(
  (select p.estado = 'cerrada' and p.captura_url = 'https://ejemplo.invalid/captura.png'
          and p.precio_cierre is null and p.swap_usd is null and p.dolar_observado is null
          and p.resultado_usd is null and p.resultado_clp is null
     from public.posiciones p where p.id = '00000000-0000-4000-8000-0000000024c9'),
  'C11 · no_llenada ignora precio, swap y dólar · la posición queda cerrada con la captura y sin precio, swap, dólar ni resultado'
);
select is((select s.estado from public.senales s where s.id = '00000000-0000-4000-8000-0000000024b9'), 'cancelada',
          'C11 · no_llenada ignora precio, swap y dólar · la señal queda cancelada');

-- ─────────────────────────────── C12 · el journal muestra la orden no llenada ───────────────────────────────
set local role authenticated;
select ok(
  (select count(*) = 1 and bool_and(j.estado = 'cancelada' and j.motivo_cierre = 'no_llenada' and j.resultado_usd is null
                                     and j.r_real is null)
     from public.journal j where j.senal_id = '00000000-0000-4000-8000-0000000024b8'),
  'C12 · el journal muestra la orden no llenada · el dueño ve la señal cancelada, con no_llenada y sin resultado ni R'
);
reset role;

-- ─────────────────────────────── C13 · no_llenada rechaza al lector y a la posición cerrada ───────────────────────────────
call pg_temp.abrir('00000000-0000-4000-8000-0000000024ba', '00000000-0000-4000-8000-0000000024ca', 'pruebam', 'largo', 'abierta', 1970);
call pg_temp.abrir('00000000-0000-4000-8000-0000000024bb', '00000000-0000-4000-8000-0000000024cb', 'pruebam', 'largo', 'cerrada', 1970);
create temporary table antes_c13 on commit drop as
  select p.* from public.posiciones p
   where p.id in ('00000000-0000-4000-8000-0000000024ca', '00000000-0000-4000-8000-0000000024cb');
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002402","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002402';
select throws_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000024ca', null, 'no_llenada', null, null, null)$$,
                 '42501', null, 'C13 · no_llenada rechaza al lector y a la posición cerrada · el lector no cierra');
set local "request.jwt.claims" to '{"sub":"00000000-0000-4000-8000-000000002401","role":"authenticated"}';
set local "request.jwt.claim.sub" to '00000000-0000-4000-8000-000000002401';
select throws_ok($$select public.cerrar_posicion('00000000-0000-4000-8000-0000000024cb', null, 'no_llenada', null, null, null)$$,
                 'P0001', null, 'C13 · no_llenada rechaza al lector y a la posición cerrada · la posición ya cerrada no se cierra otra vez');
reset role;
select ok(
  (select count(*) = 2 and bool_and(s.estado = 'ejecutada') from public.senales s
    where s.id in ('00000000-0000-4000-8000-0000000024ba', '00000000-0000-4000-8000-0000000024bb')),
  'C13 · no_llenada rechaza al lector y a la posición cerrada · las dos señales siguen ejecutadas'
);
select ok(
  (select count(*) = 2 and bool_and(row(p.*)::text = row(a.*)::text)
     from public.posiciones p join antes_c13 a on a.id = p.id),
  'C13 · no_llenada rechaza al lector y a la posición cerrada · las dos posiciones siguen sin cambios'
);

select * from finish();
rollback;
