# `.github/` · el gate del CI y los workflows de la fábrica

Workflows de la **fábrica** (están en `.fabrica/manifiesto.json`; se actualizan copiándolos desde
`smorales-ia/if-ejecutiva`, `docs/brain/fabrica.md`): `gate.yml`, `auto-merge.yml`, `fabrica-*.yml`, `recolector.yml`.
Workflows del **producto**: `supabase-deploy.yml`, `supabase-test.yml` (y, más adelante, `backtest-corrida.yml` y `n8n-prd.yml`, Spec §2.5).
Node sale de `.nvmrc`; los jobs corren en `ubuntu-24.04` fijo; las acciones van por SHA.

## El gate (`workflows/gate.yml`)

Corre en cada PR hacia `dev` o `main` y en cada push a esas ramas (el workflow es de la fábrica y todavía nombra `qa`;
este repo no tiene esa rama, ADR-004). Deja dos checks, los dos requeridos en el ruleset «proteger dev-qa-main»:

- **`gate`**: `pnpm install --frozen-lockfile` y luego `typecheck`, `lint`, `test`, `test:hooks`, `brain:check`,
  `spec:check`, `deno:check`, `portabilidad:check` y `build` (los scripts de `package.json`; mientras no haya paquetes,
  los del producto avisan y salen en verde, `scripts/producto/gate-paso.mjs`). Corren todos aunque uno falle.
- **`secretos`**: gitleaks (config en `gitleaks.toml`) solo sobre los commits nuevos del PR o del push.

**Cómo leerlo:** en el PR, pestaña «Checks» → `gate` → el paso con ✗ es el que falló; su log dice qué archivo y línea.
**Si falla:** se arregla en la misma rama y se vuelve a empujar. `secretos` en rojo = una posible clave: no se
mergea; se saca del commit y se rota la clave en Doppler.
Adaptación de este repo frente a la fábrica: sin el paso `next typegen` ni la clave ficticia de autenticación del
proyecto de origen (`docs/brain/fabrica.md` §Desvíos).

## Supabase (`workflows/supabase-deploy.yml` · Spec RF-39)

- **PR** hacia `dev` o `main` que toca `supabase/**`: job `validar`, sin red ni secretos: cada migración es
  SQL legible, numerada y única; `config.toml` presente.
- **Push a `dev`** → job `desplegar` con el environment **`dev`**: `supabase db push` a `iapro-dev` (y
  `functions deploy` cuando existan funciones). **Push a `main`** → environment **`produccion`**: hoy avisa y no hace
  nada, porque prd no existe (se crea al pasar a producción). Sin `qa` (ADR-004). Un «Run workflow» a mano solo
  despliega desde `dev` o `main`: desde otra rama el job no arranca.
- Secretos **por environment** (Settings → Environments → `dev` / `produccion` → Environment secrets), copias
  de Doppler `iapro` config del mismo nombre, nunca del repo: `SUPABASE_ACCESS_TOKEN` (token `fabrica-iapro-dev-qa`,
  en `dev`), `SUPABASE_DB_PASSWORD` y `SUPABASE_PROJECT_REF` del ambiente. Sin ellos el job avisa y
  termina en verde. Nombres y refs en `docs/brain/ambientes.md`; cómo pegarlos, `docs/brain/supabase.md` §Lo que hace Sergio.
- Nunca `pull_request_target`; datos del evento y secretos solo por `env:`.
- **`workflows/supabase-test.yml`** (job `pgtap`): en el mismo PR levanta la base local de Supabase en el runner
  (Docker, CLI de `package.json`), aplica migraciones y semilla, revisa las funciones SQL con `supabase db lint`
  (rojo solo con un error) y corre los pgTAP de `supabase/tests/` con `supabase test db`. Sin secretos ni proyecto remoto; con `supabase/tests/` vacío avisa y queda en verde.

## Auto-merge, disparo, cierre, adjuntos, parte diario, motor de respaldo

Son de la fábrica y funcionan igual que en su repo de origen: la regla de Sergio (DF-016 de la fábrica) es que lo
que pasó por la fábrica entra a `dev` solo si el riesgo es bajo o medio con auditoría PASA; `main` espera su clic
(sin `qa`, ADR-004). El disparo (`fabrica-disparo.yml`) llama a la rutina «Fábrica» de claude.ai/code cuando Sergio
pone la etiqueta `fabrica` a un issue; secretos `FABRICA_FIRE_URL` y `FABRICA_FIRE_TOKEN` en el environment `fabrica` (solo `main`).
Los workflows de `issues`, `schedule` y `pull_request_target` rigen recién cuando llegan a `main`.
Detalle de cada uno: `docs/brain/rutinas-fabrica.md` y `docs/brain/fabrica.md`.

## Recolector de errores (`workflows/recolector.yml`)

Cada hora lee de Sentry los errores sin resolver (ambiente `production`, `factory.config.json`) y abre un issue
`[error] …` con `error` y `origen:sentry`. Secreto `SENTRY_AUTH_TOKEN` del repo; variables `SENTRY_ORG` y
`SENTRY_PROJECT` (sin ellas usa los del proyecto de origen de la fábrica: ponerlas al crear el proyecto de Sentry).
Sin token termina en verde sin hacer nada.

## Formularios de issue (`ISSUE_TEMPLATE/`)

Tres (pedido, mejora, error) con el campo «Archivos adjuntos», «¿Qué parte del documento?» (4 opciones fijas que lee
la fábrica) y la casilla «Cuidado con los datos». Los ids y las opciones no se cambian (`formularios.check.mjs`);
los textos de ejemplo hablan de este producto. Sin issues en blanco.
