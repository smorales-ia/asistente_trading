---
name: plataforma-datos
description: La base de datos de este proyecto (Supabase · Postgres) — es el cerebro (estados, reglas, triggers, pg_cron, Vault); RLS en todas las tablas; escrituras solo por RPC security definer o service role; migraciones en supabase/migrations/ y pgTAP; proyectos iapro-dev y prd (se crea al pasar a producción; sin qa); qué nunca se hace en tests ni desde una sesión; qué revisa seguridad y qué sube el riesgo. La cargan todos los agentes de la fábrica (skill de proyecto de nombre fijo, DF-028 · DF-032 de la fábrica); si choca con la spec de una tarea, gana esta skill.
---

# Plataforma de datos · Supabase (Postgres)

Skill de proyecto de nombre fijo (DF-028 · DF-032 de la fábrica). Si choca con la spec de la tarea, **gana esta
skill** y lo reportas. Lectura de fondo: Spec §6 (modelo de datos) y RNF-04, `docs/brain/supabase.md`,
`docs/brain/ambientes.md`, [ADR-001](../../../docs/brain/decisiones/ADR-001-fabrica-supabase-dev-qa-prd.md) y
[ADR-004](../../../docs/brain/decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md) (solo dev y prd).

## La base es el cerebro (Spec §2.1 · §1.5 regla 10)
- Postgres decide y ejecuta: la máquina de estados de `senales` y `posiciones`, `clasificar_backtest()`,
  `limite_posiciones()` (3 y 1 por clúster), `mover_stop()` (solo a favor) y `vencer_senales()` viven en RPC
  `security definer`, triggers y pg_cron. La UI y las Edge Functions llaman RPC; nunca aplican una transición.
- n8n solo transporta y avisa (skill `plataforma-automatizacion`); Claude redacta después y no toca números (RN-40).
- Secretos que necesitan las funciones SQL (`supabase_url`, `service_role_key`, `n8n_webhook_secret`) viven en
  **Vault** y los leen las funciones que llaman `pg_net`; nunca en una tabla ni en el código SQL.

## Cómo se escribe
- **RLS activa en todas las tablas**, sin excepción, también en las de la Tanda 1 (`estrategias`, `activos`,
  `backtests`, `combinaciones`). `authenticated` lee si `es_dueno()` o `es_lector()`; escribe solo el service
  role o una RPC `security definer` con `search_path` fijo que valide al que llama (`es_dueno()`).
- Nunca `UPDATE` directo a `senales`, `posiciones`, `parametros`, `prompts` ni `combinaciones`: estados por RPC
  (`decidir_senal`, `cerrar_posicion`, `mover_stop`, `nueva_version_parametros`, `decidir_combinacion`); una señal
  rechazada también se guarda. `parametros` y `prompts` son solo-agregar (fila nueva por versión).
- Convenciones (Spec §6): nombres en español `snake_case`, `uuid` como clave, `timestamptz` en **UTC**, `creado_en`
  por defecto `now()`, `UNIQUE` donde la Spec lo pide (idempotencia, RNF-03).
- **Migraciones en `supabase/migrations/NNNN_<nombre>.sql`**, numeradas y nunca editadas una vez en `dev`; un cambio
  es una migración nueva. **Nunca cambios en el panel de Supabase**: lo que no está en una migración no existe.
  Cada tabla trae su test pgTAP en `supabase/tests/` (RLS activa, políticas, funciones) y la semilla va en
  `supabase/seed.sql`.
- La UI lee con la clave `publishable` bajo RLS (Server Components + RPC); la `secret`/service role solo en Edge
  Functions, n8n y GitHub Actions. Nada sensible en `NEXT_PUBLIC_*` salvo la URL y la publishable key.
- Realtime: canales privados (`private: true`) con política en `realtime.messages`; Postgres Changes respeta RLS.

## Proyectos y ambientes (Spec §12.1 · docs/brain/ambientes.md)
- **`iapro-dev`** (ref `vhqszrayahmkgaeofhvr`, rama `dev`): el único que ve la fábrica y una sesión. Es
  `plataformas.datos.base_pruebas` de `factory.config.json`.
- **No hay qa** (ADR-004, 8-dic-2026): `iapro-qa` (ref `dhlwmeqvybuzncdsmpxd`) quedó sin uso. **Ninguna sesión, test,
  script ni workflow lo toca.**
- **prd**: no existe hasta la Puerta 2 (org Pro aparte); `base_produccion` es un marcador. Al llegar a `main`
  lo aplica solo GitHub Actions (`.github/workflows/supabase-deploy.yml`, RF-39).
- La URL y las claves salen de variables de entorno (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `SUPABASE_SECRET_KEY`), **nunca fijas en el código**; `SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN` y
  `SUPABASE_DB_PASSWORD` los usa solo la CLI en Actions. Nombres y dónde vive cada uno: `docs/brain/ambientes.md`.
- La CLI va fijada: `pnpm supabase <orden>` (script de `package.json`), nunca `supabase` global ni `latest`.

## Nunca en tests ni en la factory (RT-08)
- Nunca se escribe a prd (ni al viejo `iapro-qa`) desde tests, scripts o sesiones. Los tests usan **mocks del cliente de
  Supabase** (`vi.mock`), fixtures congelados y, para el esquema, pgTAP contra la base local (`pnpm supabase start`
  + `db reset`), nunca contra un proyecto remoto.
- `supabase db push`, `db reset --linked` y `functions deploy` los corre solo GitHub Actions; en una sesión están
  denegados (`.claude/settings.json`). Una sesión puede leer `iapro-dev` por la API con la publishable key.
- Nunca leer ni imprimir `SUPABASE_SECRET_KEY`, `SUPABASE_DB_PASSWORD` ni el token de acceso: se verifican por nombre
  y largo (DF-005 de la fábrica).

## Qué mira cada agente aquí
- **revisor-codigo:** cada tabla nueva con RLS, políticas y pgTAP; escrituras por RPC con `security definer`,
  `set search_path = ''` y comprobación de `es_dueno()`; `UNIQUE` de idempotencia; UTC; tipos TS generados desde el
  esquema (`pnpm supabase gen types`), no escritos a mano.
- **revisor-seguridad:** una tabla sin RLS o una política `using (true)` para escribir; `UPDATE` directo a las tablas
  de estado; service role o `SUPABASE_SECRET_KEY` en un componente `"use client"`, en `NEXT_PUBLIC_*`, en un test o en
  un log; un ref o una URL de proyecto fijos en el código; un secreto fuera de Vault en una función SQL; una RPC
  `security definer` sin `search_path` fijo; escritura posible a prd (o al viejo `iapro-qa`) desde tests o scripts =
  **bloqueante**.
- **revisor-riesgo (juicio):** `supabase/migrations/**` es alto (al llegar a `dev` y `main` se aplica en
  `iapro-dev` y prd; lo suma `riesgo.reglas_proyecto`); una RPC o trigger que cambia una transición de
  `senales`/`posiciones` → al menos `medio` aunque el archivo sea bajo; `supabase/functions/ingest/**` alto (entrada
  del webhook); una migración que borra o cambia tipo de columna con datos → `alto`.
- **probador · constructor:** mocks siempre; afirmar tabla, RPC y argumentos de cada escritura; un pgTAP por tabla
  (`has_table`, `is_rls_enabled` o `relrowsecurity`, políticas esperadas) y uno por RPC con el caso que debe rechazar.
