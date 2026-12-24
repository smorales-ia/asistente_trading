-- pgTAP · 0010_refirmar_preregistro (RN-25 v1.2.6 · RN-44 · Spec §6.4 · ADR-013). Corre con `pnpm supabase test db`
-- contra la base local (migraciones + semilla). Todo dentro de una transacción que se deshace al final.
begin;
select plan(17);

select has_column('public', 'preregistros', 'reemplaza_a', 'C1 · preregistros.reemplaza_a existe');
select col_type_is('public', 'preregistros', 'reemplaza_a', 'uuid', 'C1 · reemplaza_a es uuid');
select has_column('public', 'preregistros', 'motivo_refirma', 'C1 · preregistros.motivo_refirma existe');
select has_function('public', 'refirmar_preregistro', array['text', 'text', 'text', 'jsonb', 'text', 'text', 'text'], 'C1 · existe refirmar_preregistro');
select is_definer('public', 'refirmar_preregistro', array['text', 'text', 'text', 'jsonb', 'text', 'text', 'text'], 'C1 · refirmar_preregistro es security definer');

-- Punto de partida: un pre-registro firmado y vigente (la firma original) y los criterios versión 1 vigentes.
update public.preregistros set vigente = false where vigente;
update public.criterios set vigente = false where vigente;
insert into public.preregistros (id, canonical_hash, contenido_md, vigente, firmado_en, firmado_por, tag_git)
values ('00000000-0000-4000-8000-000000000a01', repeat('a', 64), '# pre-registro original', true, now() - interval '1 day', 'sergio', 'prereg-2026-11-27');
insert into public.criterios (version, contenido, vigente)
values (901, '{"diseno": {"operaciones_min": 300}}'::jsonb, true)
on conflict (version) do update set contenido = excluded.contenido, vigente = true;

-- C2 · la re-firma declara reemplazar otro hash: falla y no toca nada
set local role service_role;
select throws_ok(
  $$select public.refirmar_preregistro(repeat('f', 64), repeat('b', 64), '# nuevo', '{"diseno": {"operaciones_min": 300}}'::jsonb, 'sergio', 'prereg-2026-12-24', 'RN-44 puerta abierta de E5')$$,
  'P0001', null,
  'C2 · reemplazar un hash que no es el vigente falla'
);
reset role;
select is((select canonical_hash from public.preregistros where vigente), repeat('a', 64), 'C2 · el vigente sigue siendo el original');

-- C3 · la re-firma correcta: nueva fila firmada y vigente; la anterior queda, no vigente; criterios nuevos como versión siguiente
set local role service_role;
select lives_ok(
  $$select public.refirmar_preregistro(repeat('a', 64), repeat('b', 64), '# pre-registro con puerta abierta', '{"diseno": {"operaciones_min": 300}, "excepciones": {"puerta_abierta": {"estrategia": "E5"}}}'::jsonb, 'sergio', 'prereg-2026-12-24', 'RN-44 puerta abierta de E5')$$,
  'C3 · el service role re-firma'
);
reset role;
select is((select canonical_hash from public.preregistros where vigente), repeat('b', 64), 'C3 · el vigente es el nuevo hash');
select ok((select firmado_en is not null and firmado_por = 'sergio' and tag_git = 'prereg-2026-12-24' from public.preregistros where vigente), 'C3 · la fila nueva nace firmada por quien mergeó, con su tag');
select is((select reemplaza_a from public.preregistros where vigente), '00000000-0000-4000-8000-000000000a01'::uuid, 'C3 · reemplaza_a apunta al original');
select is((select motivo_refirma from public.preregistros where vigente), 'RN-44 puerta abierta de E5', 'C3 · motivo_refirma es el declarado');
select ok((select vigente = false and firmado_en is not null from public.preregistros where id = '00000000-0000-4000-8000-000000000a01'), 'C3 · el original queda en la tabla, firmado y no vigente');
select is((select count(*)::int from public.preregistros where vigente), 1, 'C3 · sigue habiendo un solo vigente');
select is((select version from public.criterios where vigente), 902, 'C3 · los criterios nuevos quedan como la versión siguiente, vigente');

-- C4 · no se repite: el vigente ya no es el hash que la declaración reemplaza
set local role service_role;
select throws_ok(
  $$select public.refirmar_preregistro(repeat('a', 64), repeat('c', 64), '# otro', '{}'::jsonb, 'sergio', 'prereg-2026-12-25', 'otra vez')$$,
  'P0001', null,
  'C4 · una segunda re-firma con la misma declaración falla'
);
reset role;

-- C5 · con el fuera de muestra ya corrido no se re-firma
update public.preregistros set oos_corrido = true where vigente;
set local role service_role;
select throws_ok(
  $$select public.refirmar_preregistro(repeat('b', 64), repeat('c', 64), '# otro', '{}'::jsonb, 'sergio', 'prereg-2026-12-25', 'después del fuera de muestra')$$,
  'P0001', null,
  'C5 · con oos_corrido = true la re-firma falla'
);
reset role;

-- C6 · solo el service role
set local role authenticated;
select throws_ok(
  $$select public.refirmar_preregistro(repeat('b', 64), repeat('c', 64), '# otro', '{}'::jsonb, 'sergio', 'prereg-2026-12-25', 'x')$$,
  '42501', null,
  'C6 · authenticated no puede re-firmar'
);
reset role;

select * from finish();
rollback;
