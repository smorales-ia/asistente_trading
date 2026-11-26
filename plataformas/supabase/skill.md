## Supabase

Sección para la skill `plataforma-datos` de un proyecto cuya base de datos es Supabase (Postgres). Lo propio del
proyecto (refs de cada ambiente, tablas, RPC y qué decide cada una) va en la config y en la skill del proyecto.

### La base decide
- Postgres es el cerebro: estados, reglas y transiciones viven en funciones `security definer`, triggers y `pg_cron`.
  La UI y las Edge Functions llaman RPC; nunca aplican una transición. El orquestador solo transporta y avisa.
- Los secretos que necesita una función SQL (URL del proyecto, clave de servicio, secreto de un webhook) viven en
  **Vault**; nunca en una tabla ni escritos en el SQL.

### Cómo se escribe
- **RLS activa en todas las tablas**, sin excepción. `authenticated` lee según sus políticas; escribe solo el service
  role o una RPC `security definer` con `search_path` fijo (`set search_path = ''`) que valida a quien llama.
- Nunca `UPDATE` directo a una tabla de estado: la transición va por su RPC.
- **Migraciones** numeradas en `supabase/migrations/`, nunca editadas después de llegar a la rama de integración: un
  cambio es una migración nueva. Nada se cambia en el panel: lo que no está en una migración no existe.
- Cada tabla trae su prueba pgTAP en `supabase/tests/` (RLS activa, políticas, funciones) y la semilla va en
  `supabase/seed.sql`.
- La UI lee con la clave `publishable` bajo RLS; la `secret` (o el service role) solo en Edge Functions, el
  orquestador y GitHub Actions. Ninguna variable pública del navegador lleva más que la URL y la publishable.
- Realtime: canales privados con su política; Postgres Changes respeta RLS.
- Tipos TS generados desde el esquema (`supabase gen types`), no escritos a mano. Tiempos en `timestamptz` y UTC.

### Proyectos y ambientes
- Un proyecto por ambiente (pruebas, qa, producción), cada uno con su ref de 20 letras. Una sesión de la fábrica
  solo ve el de pruebas; qa y producción los escribe solo GitHub Actions al llegar a su rama (adaptador, DF-019).
- La URL y las claves salen de variables de entorno (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `SUPABASE_SECRET_KEY`), **nunca fijas en el código**. `SUPABASE_ACCESS_TOKEN` y `SUPABASE_DB_PASSWORD` los usa
  solo la CLI en Actions.
- La CLI va fijada en `package.json` (`pnpm supabase <orden>`), nunca global ni `latest`.

### Nunca en tests ni en la fábrica
- Nunca se escribe a qa ni a producción desde tests, scripts o sesiones. Tests con mocks del cliente; el esquema se
  prueba con pgTAP contra la base local (`supabase start` + `db reset`), nunca contra un proyecto remoto.
- `db push`, `db reset --linked` y `functions deploy` los corre solo GitHub Actions.
- Una clave secreta, la contraseña de la base o el token de acceso nunca se leen ni se imprimen: se comprueban por
  nombre y largo.

### Qué mira cada agente
- **revisor-seguridad:** una tabla sin RLS o una política `using (true)` para escribir; `UPDATE` directo a una tabla
  de estado; la clave secreta en el navegador, en una variable pública, en un test o en un log; un ref fijo en el
  código; una RPC `security definer` sin `search_path` fijo; escritura posible a qa o producción (bloqueante).
- **revisor-codigo:** cada tabla nueva con RLS, políticas y pgTAP; escrituras por RPC; idempotencia con `UNIQUE`.
- **revisor-riesgo:** `supabase/migrations/**` es alto; una RPC o un trigger que cambia una transición sube al menos
  a `medio`; una migración que borra o cambia el tipo de una columna con datos, a `alto`.
