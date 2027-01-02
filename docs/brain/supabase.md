# Supabase · proyectos, migraciones y lo que hace Sergio

> Norma: Spec §6 (modelo de datos), RNF-04, RF-39, §12. Decisiones: [ADR-001](decisiones/ADR-001-fabrica-supabase-dev-qa-prd.md)
> y [ADR-004](decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md) (solo dev y prd, sin qa).
> Reglas para los agentes: skill `plataforma-datos`. Nombres y dónde vive cada secreto: [ambientes](ambientes.md).
> Aquí ningún valor secreto.

## Proyectos (verificado 2026-11-17 · pantalla · cuentas-y-accesos)

| Proyecto | Ref | Rama | Región · tamaño | Para qué |
|---|---|---|---|---|
| `iapro-dev` | `vhqszrayahmkgaeofhvr` | `dev` | São Paulo · Nano (Free) | integración: lo que ve la fábrica, las sesiones y los tests de humo |
| `iapro-qa` | `dhlwmeqvybuzncdsmpxd` | — | São Paulo · Nano (Free) | **sin uso** desde el 8-dic-2026 (ADR-004): ningún workflow lo toca; Sergio lo borra o lo pausa |
| prd | — | `main` | se crea en la Puerta 2, org Pro aparte | producción; hasta entonces el paso a `main` no despliega nada |

Org `iapro` (Free). Token de acceso **`fabrica-iapro-dev-2`** (29-dic-2026): alcance solo `iapro-dev`; lectura en todo
salvo **Database** (22 endpoints), **Migrations** (6) y **Edge Functions** (10), que van en lectura/escritura; **no vence**.
Los permisos de un token **no se pueden editar** después de crearlo (el menú solo ofrece «View permissions» y «Delete token»):
para cambiarlos se genera otro partiendo del preset «Read-only», se le suben a escritura las capacidades que haga falta, se
pegan las dos copias y recién entonces se borra el viejo. Reemplazó a `fabrica-iapro-dev-qa`, que no podía publicar Edge
Functions.

## Qué vive dónde

| Dónde | Qué |
|---|---|
| `supabase/config.toml` | configuración del proyecto local (CLI 3.2.0 fijada en `package.json`): puertos, Auth con email, sin registro abierto |
| `supabase/migrations/NNNN_*.sql` | el esquema, **única fuente**: nunca cambios en el panel. Hoy son **28**, correlativas desde `0001_base.sql` (`usuarios`, `es_dueno()`, `es_lector()`, RLS) hasta `0028_radar_parametros_mes_chile.sql`; una ya aplicada nunca se reescribe, se corrige con otra nueva |
| `supabase/seed.sql` | semilla de `estrategias` (E1, E2, E3) y `activos` (los 9 ids de la Spec §6.2); solo columnas que la Spec fija hoy; lo demás lo sincroniza la orden «subir» del backtest desde su archivo de instrumentos (Tanda 1, RF-14) |
| `supabase/tests/*.sql` | pgTAP, uno por tabla: tabla existe, RLS activa, políticas esperadas, nadie escribe salvo el service role |
| `supabase/functions/` | las 6 Edge Functions (Deno) que entraron con la Tanda 2: `ingest`, `detectar`, `guardian`, `redactar`, `semana` e `ingest-pushover`, más el código común de `_shared/` y `_integracion/`, que no son funciones |
| Vault (en cada proyecto) | `supabase_url`, `service_role_key`, `n8n_webhook_secret`, `n8n_notificar_url` y `healthchecks_<job>` para las funciones SQL que llaman `pg_net` (Tanda 2; verificado 2026-12-26 · repo · migraciones 0017 y 0018) |
| Doppler `iapro` | las variables ([ambientes](ambientes.md)) |
| GitHub Environments `dev` / `produccion` | copias para `supabase-deploy.yml`: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF` |

## Cómo llega una migración a cada proyecto (RF-39)

1. La fábrica (o una sesión) escribe `supabase/migrations/NNNN_<nombre>.sql` + su pgTAP, en una rama, y abre PR a `dev`.
2. En el PR, `supabase-deploy.yml` job `validar` (sin red): numeración única y correlativa, SQL legible, `config.toml`
   presente. Además `supabase-test.yml` levanta la base local, corre `supabase db lint` (rojo solo con un error) y
   los pgTAP. El gate corre aparte: su paso `deno:check` hace `deno check` de `radar-core` y, con la Tanda 2 (RF-21),
   de cada Edge Function. `supabase/migrations/**` es riesgo alto: lo mergea Sergio. El contrato de estos dos
   workflows lo fija `scripts/producto/supabase-deploy.check.mjs` (corre en `pnpm test:hooks`).
3. Al llegar a `dev`, job `desplegar` con el environment `dev`: `supabase link --project-ref $SUPABASE_PROJECT_REF` y
   `supabase db push` → `iapro-dev`. Al llegar a `main` (PR `dev → main`), el environment
   `produccion`: hoy avisa «prd no existe» y termina en verde. No hay paso por `qa` (ADR-004). El job solo arranca
   en `dev` y `main`, también con «Run workflow» a mano.
   **CLI 3.x:** `db push` apunta a la base local por defecto; el workflow usa `db push --include-all --remote --yes` y `functions deploy --yes` (sin terminal, todo cambio en el proyecto remoto pide `--yes`; 26-nov-2026).
4. Una migración ya aplicada en `dev` no se edita: el cambio siguiente es otra migración.
5. **La primera migración (`0001_base.sql`) se aplica en `iapro-dev` cuando Sergio mergea el PR de la Fase 0 a `dev`**
   con los secretos del environment `dev` ya pegados. Si el environment está vacío, el job avisa y queda en verde; se
   repite con «Re-run jobs» después de pegar los secretos. **Hecho el 26-nov-2026:** `0001` y `0002` quedaron aplicadas
   en `iapro-dev` (PR #1, #3 y #4 a `dev`); la promoción a `qa` (PR #5) encontró `iapro-qa` pausado y el despliegue se
   repitió después de reanudarlo.
6. **Los proyectos Free se pausan** cuando pasan días sin uso (le pasó a `iapro-qa` el 26-nov-2026). Se reanudan desde el
   panel de Supabase (botón «Restore project» del proyecto) y después se repite el job con «Re-run jobs». Si un despliegue
   a `dev` falla con un error de conexión, revisar esto primero.

Pruebas locales (cuando haya Docker): `pnpm supabase start` · `pnpm supabase db reset` (migraciones + semilla) ·
`pnpm supabase test db` (pgTAP). Nunca `db push` ni `db reset --linked` desde una sesión.
**En el CI** los corre `.github/workflows/supabase-test.yml` (job `pgtap`): en cada PR hacia `dev` o `main` que toca
`supabase/**` levanta la base local en el runner (Docker), aplica migraciones y semilla y corre `supabase test db`; sin
secretos ni proyecto remoto, y si `supabase/tests/` está vacío avisa y queda en verde (28-nov-2026).
**En la nube de la fábrica no corre Docker** (el programa está, pero `docker info` sale en 1: no hay servicio): ahí un
pgTAP queda NO VERIFICABLE en la sesión y lo mide `supabase-test.yml` en el PR. Sí hay un Postgres 16 del sistema: con él
se puede hacer un humo con stubs de Vault, `pg_net` y pgTAP, que se informa como humo, nunca como pgTAP verde
(verificado 2026-12-26 · nube · barrido; tarea #132).

## Panel de Supabase: lo que hay que revisar una vez (pendiente de verificar en vivo)

Checklist de `iapro-dev` (y de prd cuando exista; Spec §12.2). Claude lo revisa con Sergio conectado en el navegador de
la app; lo que falte se activa desde el panel y se anota aquí con fecha. Nada de esto vive en una migración salvo las
extensiones, que la migración puede crear (`create extension if not exists …`), pero la que requiere plan o botón se
marca aquí.

| Qué | Dónde en el panel | Estado |
|---|---|---|
| Extensiones `pg_cron`, `pg_net`, `supabase_vault`, `pgtap` | Database → Extensions | sin verificar en vivo desde 2026-11-17 · cuentas-y-accesos |
| Auth: proveedor Email con **magic link** (sin registro abierto: `enable_signup = false`; el dueño se invita) | Authentication → Providers → Email | sin verificar en vivo desde 2026-11-17 · cuentas-y-accesos |
| Buckets `backtests`, `datos-mercado`, `capturas` (privados) | Storage → New bucket | sin verificar en vivo desde 2026-11-17 · cuentas-y-accesos |
| Fila del dueño en `usuarios` (`rol = dueno`, con el `id` de `auth.users` de Sergio) | SQL Editor (service role) tras invitar al usuario | pendiente: después de aplicar `0001_base.sql` |

## Lo que hace Sergio (un paso a la vez; Claude le marca el botón)

1. **GitHub → Settings → Environments → New environment** `dev` → «Configure environment» → Deployment branches and
   tags → «Selected branches and tags» → Add → `dev`. En «Environment secrets» → «Add environment secret»:
   `SUPABASE_ACCESS_TOKEN` (en Doppler `iapro` → `dev` → la fila → Ctrl+A / Ctrl+C del valor), `SUPABASE_DB_PASSWORD`
   (Doppler `dev`) y `SUPABASE_PROJECT_REF` = `vhqszrayahmkgaeofhvr`. El token debe poder **publicar Edge Functions**
   (permiso `edge_functions_write`), además de tocar la base: sin él, `db push` pasa y `functions deploy` falla con 403
   (25-dic-2026, primer despliegue de la Tanda 2; resuelto el 29-dic-2026 con el token `fabrica-iapro-dev-2`, y las cinco
   funciones quedaron publicadas en `iapro-dev`).
2. `produccion`: rama `main`, sin secretos por ahora. `fabrica`: rama `main`; sus secretos salen de la rutina
   «Fábrica» ([rutinas-fabrica](rutinas-fabrica.md)). No hay environment `qa` (ADR-004).
3. Mergear el PR de la Fase 0 a `dev` → Actions → `supabase-deploy` → el run debe decir «aplicado en iapro-dev». Si dice
   «sin secretos», pegar los del paso 1 y «Re-run jobs».
4. Panel de Supabase: iniciar sesión en el navegador de la app y recorrer con Claude la tabla de arriba.

## Despertador (para que dev no se pause)

Decisión: [ADR-003](decisiones/ADR-003-despertador-supabase-n8n.md). El workflow `RD-despertador`
(`n8n/workflows/pruebas/RD-despertador.json`) corre en la instancia de pruebas del n8n de la fábrica a las 09:00 y
21:00 de Chile y pide `GET /storage/v1/bucket` a `iapro-dev` con su clave publicable (hasta el 8-dic-2026 también a
`iapro-qa`; ADR-004 lo sacó). Una ejecución en verde = el proyecto recibió una consulta real. Estado: **encendido y
probado** (verificado 2026-11-28 · pantalla · cuentas-y-accesos) con los dos nodos; **falta reimportar** en n8n el
JSON sin el nodo de qa (lo hace Sergio con Claude: borrar el workflow viejo, pegar el nuevo, activarlo) y borrar la
credencial `RD-supabase-qa-publica`.

Cómo se carga (una vez; Claude marca cada botón en el navegador de la app):
1. n8n de pruebas → **Overview → Create → Credential** → «Header Auth» → nombre `RD-supabase-dev-publica`,
   *Name* = `apikey`, *Value* = la clave publicable de dev (Doppler `iapro` → `dev` → `SUPABASE_PUBLISHABLE_KEY`,
   Ctrl+A / Ctrl+C; la pega Sergio) → **Save**.
2. **Create → Workflow** → pegar el JSON del repo en el lienzo (Ctrl+V) → **Save** → abrir cada nodo «Despertar …» y
   confirmar que muestra su credencial.
3. **Execute workflow**: los dos nodos (disparo y «Despertar iapro-dev») deben quedar en verde con `[]` (o la lista
   de buckets).
4. Interruptor **Inactive → Active** arriba a la derecha.

Si una ejecución queda en rojo: el proyecto puede estar pausado (reanudarlo en el panel de Supabase, botón «Restore»)
o la clave cambió (volver a pegarla en la credencial). Cuando exista `radar-n8n-pruebas` (Tanda 2), se carga allá y
aquí se apaga.
