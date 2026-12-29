-- 0020_radar_riesgo_abierto · riesgo abierto, nocional y margen de las posiciones (RF-33 · RN-04 · Spec §6.3 «Vistas» · §8.3)
-- `riesgo_abierto`: una fila por posición abierta, en breakeven o reducida, con el riesgo que queda con el stop actual
-- (BE aporta 0, S1), el nocional y el margen (con `entrada_real`, S4), los días calendario UTC (S3) y la última
-- evaluación del guardián. `riesgo_abierto_total`: siempre una fila, con la suma del riesgo, el capital, el límite de
-- los parámetros vigentes, el apalancamiento efectivo y el margen libre. Las dos corren con los permisos de quien lee
-- (`security_invoker`), así respetan la RLS de las tablas. Esta migración no crea funciones ni toca tablas: la pantalla
-- (/radar/posiciones) solo muestra lo que calcula Postgres (Spec §1.5 regla 10).
--   riesgo_usd   = máx(0, signo × (entrada_real − stop_actual)) × pasos × valor_por_paso   (signo +1 largo, −1 corto)
--   nocional_usd = pasos × valor_por_paso × entrada_real · margen_usd = nocional_usd × margen_pct ÷ 100
--   capital      = parametros vigente → contenido.capital.base_usd + suma de resultado_usd de las cerradas (S2)

create view public.riesgo_abierto
with (security_invoker = true)
as
with capital as (
  select (
           select case when jsonb_typeof(pa.contenido #> '{capital,base_usd}') = 'number'
                       then (pa.contenido #>> '{capital,base_usd}')::numeric end
             from public.parametros pa
            where pa.vigente
            order by pa.version desc
            limit 1
         ) + coalesce((select sum(pc.resultado_usd) from public.posiciones pc where pc.estado = 'cerrada'), 0)
         as capital_usd
)
select
  p.id as posicion_id,
  p.activo_id,
  a.nombre as activo_nombre,
  a.instrumento_vivo,
  c.timeframe,
  p.lado,
  p.estado,
  p.entrada_real,
  p.stop_actual,
  p.objetivo,
  p.pasos,
  p.abierta_en,
  ((now() at time zone 'utc')::date - (p.abierta_en at time zone 'utc')::date) as dias,
  r.riesgo_usd,
  r.riesgo_usd / nullif(k.capital_usd, 0) * 100 as riesgo_pct,
  n.nocional_usd,
  n.nocional_usd * a.margen_pct / 100 as margen_usd,
  g.regla as ultima_regla,
  g.accion as ultima_accion,
  g.dia as ultimo_dia,
  case when jsonb_typeof(g.datos -> 'r_flotante') = 'number' then (g.datos ->> 'r_flotante')::numeric end as r_flotante
from public.posiciones p
join public.activos a on a.id = p.activo_id
left join public.senales s on s.id = p.senal_id
left join public.combinaciones c on c.id = s.combinacion_id
cross join capital k
cross join lateral (
  select greatest(0, (case when p.lado = 'corto' then -1 else 1 end) * (p.entrada_real - p.stop_actual))
         * p.pasos * a.valor_por_paso as riesgo_usd
) r
cross join lateral (select p.pasos * a.valor_por_paso * p.entrada_real as nocional_usd) n
left join lateral (
  select eg.regla, eg.accion, eg.dia, eg.datos
    from public.evaluaciones_guardian eg
   where eg.posicion_id = p.id
   order by eg.dia desc
   limit 1
) g on true
where p.estado in ('abierta', 'breakeven', 'reducida');

comment on view public.riesgo_abierto is
  'Riesgo con el stop actual (BE aporta 0), nocional, margen, días y última evaluación del guardián de cada posición no cerrada (RN-04 · RF-33). security_invoker: respeta la RLS.';

create view public.riesgo_abierto_total
with (security_invoker = true)
as
with capital as (
  select (
           select case when jsonb_typeof(pa.contenido #> '{capital,base_usd}') = 'number'
                       then (pa.contenido #>> '{capital,base_usd}')::numeric end
             from public.parametros pa
            where pa.vigente
            order by pa.version desc
            limit 1
         ) + coalesce((select sum(pc.resultado_usd) from public.posiciones pc where pc.estado = 'cerrada'), 0)
         as capital_usd,
         (
           select case when jsonb_typeof(pa.contenido #> '{portafolio,riesgo_abierto_max_pct}') = 'number'
                       then (pa.contenido #>> '{portafolio,riesgo_abierto_max_pct}')::numeric end
             from public.parametros pa
            where pa.vigente
            order by pa.version desc
            limit 1
         ) as limite_pct
),
suma as (
  select count(ra.posicion_id)::integer as posiciones_abiertas,
         coalesce(sum(ra.riesgo_usd), 0) as riesgo_abierto_usd,
         coalesce(sum(ra.nocional_usd), 0) as nocional_usd,
         coalesce(sum(ra.margen_usd), 0) as margen_usado_usd
    from public.riesgo_abierto ra
)
select
  s.posiciones_abiertas,
  s.riesgo_abierto_usd,
  k.capital_usd,
  s.riesgo_abierto_usd / nullif(k.capital_usd, 0) * 100 as riesgo_abierto_pct,
  k.limite_pct,
  s.nocional_usd,
  s.nocional_usd / nullif(k.capital_usd, 0) as apalancamiento_x,
  s.margen_usado_usd,
  k.capital_usd - s.margen_usado_usd as margen_libre_usd,
  (k.capital_usd - s.margen_usado_usd) / nullif(k.capital_usd, 0) * 100 as margen_libre_pct
from capital k
cross join suma s;

comment on view public.riesgo_abierto_total is
  'Una fila: riesgo abierto total contra el límite de los parámetros vigentes, apalancamiento efectivo y margen libre (RN-04 · RF-33). security_invoker: respeta la RLS.';

-- ── Permisos: authenticated solo lee (bajo la RLS de las tablas); anon, nada ──
revoke all on table public.riesgo_abierto, public.riesgo_abierto_total from public, anon, authenticated, service_role;
grant select on table public.riesgo_abierto, public.riesgo_abierto_total to authenticated, service_role;
