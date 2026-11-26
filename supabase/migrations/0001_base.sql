-- 0001_base · acceso y seguridad (Spec §6.1 · RNF-04 · ADR-001)
-- Quién puede leer: la tabla `usuarios` (id = auth.uid()), con un solo `dueno` en v1 y la base preparada para más
-- usuarios. Las funciones `es_dueno()` y `es_lector()` son las que usan todas las políticas RLS del esquema.
-- Convenciones (Spec §6): español, snake_case, UTC, RLS activa en todas las tablas, escrituras solo por RPC
-- `security definer` o service role; nunca cambios en el panel. Esta migración no escribe datos: la fila del dueño la
-- inserta Sergio con el service role después de invitar al usuario (docs/brain/supabase.md).

create table public.usuarios (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  rol text not null check (rol in ('dueno', 'lector')),
  creado_en timestamptz not null default now()
);

comment on table public.usuarios is 'Quién puede leer el Radar. Un solo dueno en v1 (Spec §6.1). La escribe solo el service role.';
comment on column public.usuarios.rol is 'dueno: lee y decide (RPC); lector: solo lee.';

alter table public.usuarios enable row level security;

-- Un solo dueño en v1 (FA-06: lo que es cierto por construcción se fija en el esquema, no en un comentario).
create unique index usuarios_un_solo_dueno on public.usuarios ((rol)) where rol = 'dueno';

-- Funciones estables para las políticas: security definer para poder leer `usuarios` desde cualquier política sin
-- recursión de RLS; search_path fijo (skill plataforma-datos).
create or replace function public.es_dueno()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuarios u
    where u.id = auth.uid() and u.rol = 'dueno'
  );
$$;

create or replace function public.es_lector()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuarios u
    where u.id = auth.uid() and u.rol in ('dueno', 'lector')
  );
$$;

comment on function public.es_dueno() is 'true si quien llama es el dueno (Spec §6.1).';
comment on function public.es_lector() is 'true si quien llama es dueno o lector (Spec §6.1).';

revoke all on function public.es_dueno() from public;
revoke all on function public.es_lector() from public;
grant execute on function public.es_dueno() to authenticated, service_role;
grant execute on function public.es_lector() to authenticated, service_role;

-- Políticas: authenticated lee si es dueno o lector; nadie más escribe (sin políticas de insert/update/delete:
-- solo el service role, que salta RLS). anon no ve nada.
create policy usuarios_leer on public.usuarios
  for select to authenticated
  using (public.es_lector());

-- Permisos de tabla: lectura para authenticated (bajo RLS); todo para service_role.
revoke all on table public.usuarios from anon, authenticated;
grant select on table public.usuarios to authenticated;
grant all on table public.usuarios to service_role;
