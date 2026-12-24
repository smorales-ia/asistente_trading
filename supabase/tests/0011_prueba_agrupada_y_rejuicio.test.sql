-- pgTAP · 0011_prueba_agrupada_y_rejuicio (RN-29 agrupado · RN-25 v1.2.7 · ADR-014). Corre con `pnpm supabase test db`
-- contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al final.
begin;
select plan(14);

select has_column('public', 'preregistros', 'rejuzga_oos', 'C1 · preregistros.rejuzga_oos existe');
select col_default_is('public', 'preregistros', 'rejuzga_oos', 'false', 'C1 · rejuzga_oos false por defecto');
select has_function('public', 'refirmar_preregistro', array['text', 'text', 'text', 'jsonb', 'text', 'text', 'text', 'boolean'], 'C1 · existe refirmar_preregistro con rejuzga');
select has_function('public', 'refirmar_preregistro', array['text', 'text', 'text', 'jsonb', 'text', 'text', 'text'], 'C1 · la firma de 0010 sigue existiendo');

-- Punto de partida: criterios y un pre-registro firmado, vigente, con el fuera de muestra YA corrido (como el de PR 121).
update public.preregistros set vigente = false where vigente;
update public.criterios set vigente = false where vigente;
insert into public.preregistros (id, canonical_hash, contenido_md, vigente, firmado_en, firmado_por, tag_git, oos_corrido)
values ('00000000-0000-4000-8000-000000000b01', repeat('a', 64), '# pre-registro con oos corrido', true, now() - interval '1 day', 'sergio', 'prereg-2026-12-24', true);
insert into public.criterios (version, contenido, vigente)
values (911, '{"prueba": {"operaciones_min": 50, "expectativa_r_min": 0.15, "expectativa_fraccion_diseno_min": 0.5, "profit_factor_min": 1.2, "dd_max_pct": 18, "neto_positivo": true}}'::jsonb, true)
on conflict (version) do update set contenido = excluded.contenido, vigente = true;

-- C2 · la fila `prueba` agrupada toma la expectativa del diseño de la corrida `veto` agrupada (S6 v1.2.7)
insert into public.backtests (codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash, preregistro_id, operaciones, profit_factor, t_stat, expectativa_r, drawdown_max_pct, retorno_neto_pct, metrics)
values ('t11-veto-e5-agrupado-agrupado-sin', 'E5', null, null, 'veto', 'sin', repeat('1', 64), '00000000-0000-4000-8000-000000000b01', 400, 1.26, 2.2, 0.40, 10, 12, '{"veto_macro": false}');
-- expectativa 0.16: pasa el mínimo (0.15) pero no la mitad del diseño agrupado (0.20)
insert into public.backtests (codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash, preregistro_id, operaciones, profit_factor, t_stat, expectativa_r, drawdown_max_pct, retorno_neto_pct, metrics)
values ('t11-prueba-e5-agrupado-agrupado-sin_be', 'E5', null, null, 'prueba', 'sin_be', repeat('2', 64), '00000000-0000-4000-8000-000000000b01', 60, 1.3, 1.8, 0.16, 12, 6, '{"variante_gestion": "sin_be", "veto_macro": false}');
select is((select clasificacion from public.backtests where codigo = 't11-prueba-e5-agrupado-agrupado-sin_be'), 'descartada', 'C2 · la agrupada se compara con el diseño agrupado (veto): 0,16 < 0,5 × 0,40');
select is((select motivo from public.backtests where codigo = 't11-prueba-e5-agrupado-agrupado-sin_be'), array['prueba.expectativa_fraccion_diseno_min: valor 0.16, umbral >= 0.2'], 'C2 · el motivo trae la fracción del diseño agrupado');
-- con 0.25 pasa todo
insert into public.backtests (codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash, preregistro_id, operaciones, profit_factor, t_stat, expectativa_r, drawdown_max_pct, retorno_neto_pct, metrics)
values ('t11-prueba-e5-agrupado-agrupado-con', 'E5', null, null, 'prueba', 'con', repeat('3', 64), '00000000-0000-4000-8000-000000000b01', 60, 1.3, 1.8, 0.25, 12, 6, '{"variante_gestion": "sin_be", "veto_macro": true}');
select is((select clasificacion from public.backtests where codigo = 't11-prueba-e5-agrupado-agrupado-con'), 'aprobada', 'C2 · la agrupada con 0,25 aprueba RN-29');
-- por combinación sigue mirando su propia fila `diseno` (sin ella, la fracción no cumple: S6)
insert into public.backtests (codigo, estrategia_id, activo_id, timeframe, periodo, variante, params_hash, preregistro_id, operaciones, profit_factor, t_stat, expectativa_r, drawdown_max_pct, retorno_neto_pct, metrics)
values ('t11-prueba-e5-btcusdt-1d-sin_be', 'E5', 'btcusdt', '1d', 'prueba', 'sin_be', repeat('4', 64), '00000000-0000-4000-8000-000000000b01', 60, 1.3, 1.8, 0.25, 12, 6, '{"variante_gestion": "sin_be", "veto_macro": false}');
select is((select motivo from public.backtests where codigo = 't11-prueba-e5-btcusdt-1d-sin_be'), array['prueba.expectativa_fraccion_diseno_min: valor 0.25, umbral >= null'], 'C2 · por combinación no usa el veto agrupado: sin fila diseno propia, la fracción no cumple');

-- C3 · con oos_corrido = true, sin rejuzga la re-firma falla (igual que 0010)
set local role service_role;
select throws_ok(
  $$select public.refirmar_preregistro(repeat('a', 64), repeat('b', 64), '# nuevo', '{"excepciones": {"refirma": {"rejuzga_fuera_de_muestra": true}}}'::jsonb, 'sergio', 'prereg-2026-12-25', 'x', false)$$,
  'P0001', null,
  'C3 · con el fuera de muestra corrido y rejuzga = false falla'
);
-- C4 · rejuzga = true pero los criterios firmados no lo declaran: falla
select throws_ok(
  $$select public.refirmar_preregistro(repeat('a', 64), repeat('b', 64), '# nuevo', '{"prueba": {"operaciones_min": 50}}'::jsonb, 'sergio', 'prereg-2026-12-25', 'x', true)$$,
  'P0001', null,
  'C4 · rejuzga sin declaración en los criterios firmados falla'
);
-- C5 · declarado en los criterios y en el argumento: re-firma y lo anota
select lives_ok(
  $$select public.refirmar_preregistro(repeat('a', 64), repeat('b', 64), '# pre-registro con re-juicio', '{"prueba": {"operaciones_min": 50}, "excepciones": {"refirma": {"rejuzga_fuera_de_muestra": true}}}'::jsonb, 'sergio', 'prereg-2026-12-25', 'RN-29 agrupado · re-juicio de E5 (ADR-014)', true)$$,
  'C5 · con rejuzga declarado re-firma aunque el vigente tenga el fuera de muestra corrido'
);
reset role;
select is((select canonical_hash from public.preregistros where vigente), repeat('b', 64), 'C5 · el vigente es el nuevo hash');
select ok((select rejuzga_oos and oos_corrido = false and reemplaza_a = '00000000-0000-4000-8000-000000000b01'::uuid from public.preregistros where vigente), 'C5 · la fila nueva anota rejuzga_oos, nace con oos_corrido false y apunta al anterior');
select ok((select vigente = false and oos_corrido from public.preregistros where id = '00000000-0000-4000-8000-000000000b01'), 'C5 · el anterior queda no vigente y con su oos_corrido');

select * from finish();
rollback;
