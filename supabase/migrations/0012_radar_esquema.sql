-- 0012_radar_esquema · tablas del radar (RF-20 · Spec §6.3 · §6.1 · RNF-04 · Tanda 2, bloque 1)
-- Las 12 tablas de §6.3 con sus columnas, los conjuntos cerrados como `check`, los UNIQUE de idempotencia (RNF-03) y las
-- claves foráneas. RLS en todas: `authenticated` lee si es dueno o lector (`es_lector()`), nadie escribe por política.
-- Solo-agregar (§6.3, §1.5 regla 7, skill plataforma-datos): ni `authenticated` ni `service_role` hacen UPDATE ni
-- DELETE directo en `senales`, `posiciones`, `parametros` y `prompts`; los cambios de estado los hacen las RPC con
-- los permisos de su dueño `postgres` (RF-25, RF-26 y RF-36), como en 0006_combinaciones.sql. El service role sí
-- inserta eventos y señales, también las rechazadas (lo usan `ingest` y `detectar`, RF-21 y RF-23).
-- Realtime: `senales` y `posiciones` en la publicación `supabase_realtime`, con canal privado (política en
-- `realtime.messages`). Esta migración no crea funciones. Convenciones (Spec §6): español, snake_case, UTC, uuid.

-- ── Parámetros versionados (RN-43 · §1.5 regla 9) ──
create table public.parametros (
  version serial primary key,
  contenido jsonb not null,
  motivo text,
  vigente boolean not null default false,
  creado_en timestamptz not null default now(),
  creado_por text
);

comment on table public.parametros is 'Parámetros del radar, una fila por versión (Spec §6.3). Nunca UPDATE: fila nueva con nueva_version_parametros() (RF-36).';

create table public.parametros_semana (
  id uuid primary key default gen_random_uuid(),
  semana date not null check (extract(isodow from semana) = 1),
  escalon_riesgo_pct numeric,
  drawdown_pct numeric,
  sesgo jsonb,
  calculado_en timestamptz not null default now()
);

comment on table public.parametros_semana is 'Escalón de riesgo, drawdown y sesgo de cada semana (lunes) · Flujo A (Spec §4.2 · §6.3).';

create table public.eventos_macro (
  id uuid primary key default gen_random_uuid(),
  fecha_utc timestamptz not null,
  pais text,
  evento text not null,
  impacto text,
  fuente text,
  cargado_el date not null default ((now() at time zone 'utc')::date),
  constraint eventos_macro_unico unique (fecha_utc, evento)
);

comment on table public.eventos_macro is 'Calendario macro de la semana (Flujo A · Spec §6.3).';

create table public.alertas_tv (
  id uuid primary key default gen_random_uuid(),
  activo_id text not null references public.activos (id),
  alert_name text not null,
  ultimo_latido timestamptz,
  vence_el date,
  estado text not null default 'sana' check (estado in ('sana', 'sin_latido', 'por_expirar', 'expirada'))
);

comment on table public.alertas_tv is 'Salud de cada alerta de TradingView: la actualiza detectar con las señales «ninguna»; la lee el watchdog (Spec §6.3).';

-- ── Entrada del webhook y señales (DE-05 · RF-21 · RF-23) ──
create table public.eventos_webhook (
  id uuid primary key default gen_random_uuid(),
  alert_name text not null,
  symbol text not null,
  bar_time timestamptz not null,
  payload jsonb not null,
  ip_origen text,
  recibido_en timestamptz not null default now(),
  procesado_en timestamptz,
  constraint eventos_webhook_unico unique (alert_name, symbol, bar_time)
);

comment on table public.eventos_webhook is 'Cada alerta recibida por ingest, una sola vez por vela (UNIQUE, RNF-03 · Spec §6.3).';

create table public.prompts (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  version integer not null,
  system text not null,
  schema_json jsonb,
  modelo text,
  effort text,
  hash text,
  activo boolean not null default false
);

comment on table public.prompts is 'Prompts de redactar, una fila por versión (Spec §6.3). Nunca UPDATE.';

create table public.senales (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid references public.eventos_webhook (id),
  combinacion_id uuid references public.combinaciones (id),
  activo_id text references public.activos (id),
  estrategia_id text references public.estrategias (id),
  lado text not null check (lado in ('largo', 'corto')),
  estado text not null default 'nueva'
    check (estado in ('nueva', 'notificada', 'ejecutada', 'ignorada', 'rechazada', 'vencida', 'cancelada')),
  entrada numeric,
  stop numeric,
  objetivo numeric,
  pasos numeric,
  riesgo_real_pct numeric,
  margen_pct numeric,
  input_snapshot jsonb,
  validaciones jsonb[],
  motivo_rechazo text,
  parametros_version integer,
  params_hash text,
  vence_en timestamptz,
  explicacion jsonb,
  prompt_id uuid references public.prompts (id),
  llm_rechazado boolean not null default false,
  creado_en timestamptz not null default now(),
  constraint senales_evento_unico unique (evento_id)
);

comment on table public.senales is 'Toda señal, también las rechazadas (Spec §1.5 regla 7 · §6.3). UPDATE directo prohibido: estados por RPC y por vencer_senales().';
comment on column public.senales.motivo_rechazo is 'Motivo de una rechazada y, desde decidir_senal (RF-25), el de una ignorada.';

-- ── Posiciones y su seguimiento (RF-24 · RF-25 · RF-26) ──
create table public.posiciones (
  id uuid primary key default gen_random_uuid(),
  senal_id uuid not null references public.senales (id),
  activo_id text not null references public.activos (id),
  lado text not null check (lado in ('largo', 'corto')),
  estado text not null default 'abierta' check (estado in ('abierta', 'breakeven', 'reducida', 'cerrada')),
  entrada_real numeric not null,
  stop_inicial numeric not null,
  stop_actual numeric not null,
  objetivo numeric,
  pasos numeric not null,
  atr_entrada numeric,
  sesgo_entrada jsonb,
  abierta_en timestamptz not null default now(),
  cerrada_en timestamptz,
  precio_cierre numeric,
  motivo_cierre text check (motivo_cierre in ('stop', 'tp', 'be', 'trail', 't15', 't25', 'ema50', 'gap', 'manual')),
  swap_usd numeric,
  costo_total_usd numeric,
  r_planificado numeric,
  r_real numeric,
  slippage_r numeric,
  dias integer,
  resultado_usd numeric,
  dolar_observado numeric,
  resultado_clp numeric,
  captura_url text,
  desviacion boolean not null default false,
  motivo_desviacion text
);

comment on table public.posiciones is 'Posiciones reales (Spec §6.3). UPDATE directo prohibido: se abren con decidir_senal() y se cierran con cerrar_posicion().';
comment on column public.posiciones.swap_usd is 'Positivo = se pagó; negativo = abono (como financiacion_usd del backtest).';

create table public.evaluaciones_guardian (
  id uuid primary key default gen_random_uuid(),
  posicion_id uuid not null references public.posiciones (id),
  dia date not null,
  datos jsonb,
  regla text not null check (regla in ('ema50', 't15', 't25', 'gap', 'be', 'ninguna')),
  accion text,
  creado_en timestamptz not null default now(),
  constraint evaluaciones_guardian_unico unique (posicion_id, dia)
);

comment on table public.evaluaciones_guardian is 'Una evaluación del guardián por posición y día (UNIQUE · Spec §6.3).';

-- ── Avisos y corridas (RF-29) ──
create table public.notificaciones (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('senal', 'cerrar', 'sistema', 'semana', 'informe')),
  prioridad text not null default 'normal' check (prioridad in ('normal', 'alta', 'emergency')),
  canal text not null check (canal in ('email', 'pushover', 'telegram')),
  payload jsonb,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'enviada', 'fallida', 'confirmada')),
  intentos integer not null default 0,
  proximo_intento timestamptz,
  enviada_en timestamptz,
  confirmada_en timestamptz,
  error text
);

comment on table public.notificaciones is 'Cola de avisos: un trigger la lleva a n8n RD-notificar; ≤ 3 intentos (RF-29 · Spec §6.3).';

create table public.jobs_runs (
  id uuid primary key default gen_random_uuid(),
  job text not null,
  inicio timestamptz not null default now(),
  fin timestamptz,
  estado text check (estado in ('ok', 'error', 'omitido')),
  detalle jsonb
);

comment on table public.jobs_runs is 'Cada cron, Edge Function y workflow escribe al empezar y al terminar (Spec §6.3).';

create table public.notas_journal (
  id uuid primary key default gen_random_uuid(),
  posicion_id uuid references public.posiciones (id),
  senal_id uuid references public.senales (id),
  texto text not null,
  creado_en timestamptz not null default now()
);

comment on table public.notas_journal is 'Lo que no es dato: comentarios de Sergio sobre una señal o una posición (Spec §6.3).';

-- ── RLS: una política de lectura por tabla; ninguna de escritura ──
alter table public.parametros enable row level security;
alter table public.parametros_semana enable row level security;
alter table public.eventos_macro enable row level security;
alter table public.alertas_tv enable row level security;
alter table public.eventos_webhook enable row level security;
alter table public.prompts enable row level security;
alter table public.senales enable row level security;
alter table public.posiciones enable row level security;
alter table public.evaluaciones_guardian enable row level security;
alter table public.notificaciones enable row level security;
alter table public.jobs_runs enable row level security;
alter table public.notas_journal enable row level security;

create policy parametros_leer on public.parametros for select to authenticated using (public.es_lector());
create policy parametros_semana_leer on public.parametros_semana for select to authenticated using (public.es_lector());
create policy eventos_macro_leer on public.eventos_macro for select to authenticated using (public.es_lector());
create policy alertas_tv_leer on public.alertas_tv for select to authenticated using (public.es_lector());
create policy eventos_webhook_leer on public.eventos_webhook for select to authenticated using (public.es_lector());
create policy prompts_leer on public.prompts for select to authenticated using (public.es_lector());
create policy senales_leer on public.senales for select to authenticated using (public.es_lector());
create policy posiciones_leer on public.posiciones for select to authenticated using (public.es_lector());
create policy evaluaciones_guardian_leer on public.evaluaciones_guardian for select to authenticated using (public.es_lector());
create policy notificaciones_leer on public.notificaciones for select to authenticated using (public.es_lector());
create policy jobs_runs_leer on public.jobs_runs for select to authenticated using (public.es_lector());
create policy notas_journal_leer on public.notas_journal for select to authenticated using (public.es_lector());

-- ── Permisos de tabla ──
-- anon: nada. authenticated: solo SELECT (bajo RLS).
revoke all on table
  public.parametros, public.parametros_semana, public.eventos_macro, public.alertas_tv, public.eventos_webhook,
  public.prompts, public.senales, public.posiciones, public.evaluaciones_guardian, public.notificaciones,
  public.jobs_runs, public.notas_journal
  from anon, authenticated, service_role;
grant select on table
  public.parametros, public.parametros_semana, public.eventos_macro, public.alertas_tv, public.eventos_webhook,
  public.prompts, public.senales, public.posiciones, public.evaluaciones_guardian, public.notificaciones,
  public.jobs_runs, public.notas_journal
  to authenticated, service_role;
-- service_role, en las tablas de solo-agregar: solo inserta (las posiciones las abre decidir_senal, RF-25).
grant insert on table public.senales, public.parametros, public.prompts to service_role;
-- service_role, en las demás: lee y escribe (Edge Functions y n8n; RF-21 a RF-31).
grant insert, update, delete on table
  public.parametros_semana, public.eventos_macro, public.alertas_tv, public.eventos_webhook,
  public.evaluaciones_guardian, public.notificaciones, public.jobs_runs, public.notas_journal
  to service_role;
revoke all on sequence public.parametros_version_seq from anon, authenticated;
grant usage on sequence public.parametros_version_seq to service_role;

-- ── Realtime privado (Spec §6.1): Postgres Changes respeta la RLS de arriba ──
alter publication supabase_realtime add table public.senales, public.posiciones;

create policy radar_realtime_leer on realtime.messages
  for select to authenticated
  using (public.es_lector());
