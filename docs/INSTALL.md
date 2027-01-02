# Instalar el Radar de Oportunidades en otra empresa o servidor

Esta guía instala el producto **completo y solo**: la base, las funciones, los avisos, el dashboard y la alerta del
gráfico. No necesitas nada de la fábrica de software con que se construyó (Spec §12.6 · RNF-11): el paquete que genera
`scripts/producto/empaquetar.mjs` ya viene sin esas carpetas, y nada de lo que sigue las menciona.

> **El nombre público y el dominio de correo aún no están decididos** (pendiente **D-09**, Spec §15). Donde abajo
> dice `<dominio-de-correo>`, pones el tuyo: no hay un valor oficial que copiar y esta guía no inventa uno. Mientras no
> tengas un dominio verificado en Resend no hay correo; el push y el dashboard igual funcionan.

**Qué necesitas en tu máquina:** Node 22 (`.nvmrc`), `corepack enable` y pnpm 9.15 (`packageManager` de
`package.json`). La CLI de Supabase va fijada en el repo: siempre `pnpm supabase <orden>`, nunca una global ni
`latest`. Para levantar la base local, además Docker.

**Antes de empezar, una cosa:** el sistema **nunca opera solo** (Spec §1.5). Avisa y propone; las órdenes las pone una
persona en el bróker. Instalarlo no cambia eso.

**Cuánto demora:** una tarde. Los pasos 2 a 6 van en ese orden porque cada uno usa lo del anterior.

---

## 1. Las cuentas que tienes que crear

Estas son las de la Spec §12.2 **sin las de la fábrica**: no necesitas el repositorio con sus environments y etiquetas,
ni el gestor de secretos que usa el proyecto de origen, ni las rutinas de la nube, ni la herramienta de prototipos de
interfaz. Nada de eso es producto.

| Servicio | Para qué | ¿Obligatoria? |
|---|---|---|
| **Supabase** | Es el cerebro: base, Auth, Storage, Edge Functions, pg_cron y Vault | Sí |
| **TradingView** | Manda el aviso de la alerta. Cuenta con 2FA y un plan que permita webhooks | Sí |
| **Un host para n8n** (Railway o cualquiera que corra un contenedor) | Transporta y avisa: correo, push, calendario macro, watchdog, informe | Sí, si quieres avisos |
| **Resend** | El correo. Pide un dominio propio verificado con SPF y DKIM (**D-09**) | Para el correo |
| **Pushover** | El aviso al teléfono: un usuario y una aplicación | Para el push |
| **Claude API** | Redacta la explicación de cada señal y el informe mensual. Clave en una cuenta de servicio propia | Para la explicación |
| **healthchecks.io** | Testigo externo: un check por cron y por workflow con horario | Recomendada |
| **Sentry** | Recibe los errores del dashboard y de las funciones. Sin su clave no arranca y no pasa nada | Opcional |
| **Un host de Next.js** (Vercel o cualquiera) | Sirve el dashboard | Sí, si quieres pantalla |
| **Un bróker vinculado a TradingView** | Solo para operar a mano lo que el radar propone; el producto no le manda órdenes | Opcional |
| **Un gestor de secretos** (el que ya uses) | Guarda en un solo lugar los valores de `.env.example` | Recomendada |

Los secretos **nunca** van al repo: `.gitignore` ignora todo `.env*` menos la plantilla. Copia `.env.example` a tu
gestor de secretos, o a un `.env` local que no se versiona, y llena los valores ahí.

---

## 2. La base de datos (Supabase)

Crea el proyecto y, **antes de aplicar nada**, déjalo listo así (Spec §12.2):

- Extensiones: `pg_cron`, `pg_net`, `supabase_vault` y `pgtap`. Las migraciones crean `pg_cron`, `pg_net` y `pgcrypto`
  solas; Vault y pgTAP se habilitan desde el panel.
- Auth: proveedor **Email con magic link** y registro cerrado (`enable_signup = false`, igual que en
  `supabase/config.toml`): al dueño lo invitas tú.
- Buckets de Storage: `backtests`, `datos-mercado` y `capturas`.

### 2.1 Aplica el esquema · `supabase db push`

Las **28 migraciones** de `supabase/migrations/` (de `0001_base.sql` a `0028_radar_parametros_mes_chile.sql`) son todo
el esquema: tablas, RLS, las RPC que deciden, los triggers y los crons. No se tocan a mano en el panel: lo que no está
en una migración no existe.

```bash
corepack enable && pnpm install --frozen-lockfile
pnpm supabase link --project-ref <ref-de-tu-proyecto>
pnpm supabase db push --include-all --remote --yes
```

Te va a pedir la contraseña de la base (`SUPABASE_DB_PASSWORD`). Al terminar, en el panel tienen que estar las tablas
y, en `cron.job`, los trabajos `vencer_senales`, `lanzar_guardian_2110_utc`, `lanzar_guardian_2210_utc`,
`reintentar_notificaciones` y `refrescar_metricas`.

### 2.2 Carga los secretos de las funciones · `supabase secrets set`

Las funciones leen sus claves del entorno de Supabase, nunca de un archivo del repo. `SUPABASE_URL` y la clave de
service role las pone Supabase sola: esas no las cargues.

```bash
pnpm supabase secrets set --env-file <tu-archivo-de-secretos>
pnpm supabase secrets list      # revisa los NOMBRES; los valores no se imprimen nunca
```

Las que van aquí, con el detalle en `.env.example`: `TV_SECRET` (el `k` del aviso de TradingView), `N8N_HMAC_SECRET`
(la firma de los webhooks hacia n8n), `ANTHROPIC_API_KEY` y, si usas Sentry, `SENTRY_DSN` y `SENTRY_ENVIRONMENT`.

### 2.3 Despliega las funciones · `supabase functions deploy`

```bash
pnpm supabase functions deploy --yes
```

Son seis, en `supabase/functions/`: `ingest` (recibe el aviso de TradingView y lo guarda), `detectar` (decide la
señal), `guardian` (revisa las posiciones al cierre de Nueva York), `redactar` (la explicación con Claude), `semana`
(la foto semanal) e `ingest-pushover` (la confirmación desde el push). `_shared` y `_integracion` no son funciones: son
código común y pruebas.

Las seis van con `verify_jwt = false` en `supabase/config.toml`, **y está bien**: cada una valida sola quién la llama
(`ingest` revisa la IP de TradingView y el secreto `k`; las demás, la clave del service role, comparada en tiempo
constante). Ese archivo viaja con el paquete: no lo cambies.

### 2.4 Guarda en Vault lo que la base necesita para llamar hacia afuera

La base llama a las funciones y a n8n con `pg_net`, y saca esas claves de **Vault**, nunca de una tabla ni del SQL. En
el panel, en *Project Settings → Vault*, crea estos secretos **con este nombre exacto**:

| Nombre en Vault | Qué es |
|---|---|
| `supabase_url` | la dirección de tu proyecto, `https://<ref>.supabase.co` |
| `service_role_key` | la clave de service role, con que la base llama a `detectar` y a `guardian` |
| `n8n_notificar_url` | la dirección del webhook `RD-notificar` de tu n8n (la tienes después del paso 3) |
| `n8n_webhook_secret` | el mismo valor de `N8N_HMAC_SECRET`: con él la base firma y n8n verifica |
| `healthchecks_vencer_senales` | el ping de healthchecks.io de ese cron (opcional) |
| `healthchecks_guardian` | ídem, del guardián (opcional) |
| `healthchecks_refrescar_metricas` | ídem, de las métricas mensuales (opcional) |

Sin los tres de healthchecks no se rompe nada: el trigger no pinga y sigue. Sin los dos primeros, `detectar` y
`guardian` no se lanzan. La lista completa, con el cron y la gracia de cada check, está en
`infra/healthchecks/checks.json`.

---

## 3. Los avisos (n8n)

n8n **solo transporta y avisa** (Spec §9.1): no recibe el webhook de TradingView y no decide ninguna señal. Si te lo
saltas, el radar igual detecta y guarda; lo que pierdes es el correo, el push y el informe mensual.

### 3.1 Levanta la instancia

Monta un n8n Community propio (en Railway: un servicio Postgres, un servicio n8n y un volumen en `/home/node/.n8n`,
con el chequeo en `/healthz`). Usa **un tag exacto** de n8n, nunca `latest`.

Las variables del servicio están, con su valor fijo y su para qué, en **`infra/n8n/README.md`**:
`NODE_FUNCTION_ALLOW_BUILTIN=crypto` (para que el nodo que firma pueda usar `crypto`),
`N8N_BLOCK_ENV_ACCESS_IN_NODE=false`, `GENERIC_TIMEZONE`, `EXECUTIONS_DATA_MAX_AGE`,
`N8N_DIAGNOSTICS_ENABLED=false` y `PORT`. Las secretas van sin valor en ese archivo y las llenas tú: están en
`.env.example`, sección 3.

> La zona horaria que trae el repo es `America/Santiago`, porque los horarios de los workflows son de Chile (Spec
> §9.2). Si operas desde otro país, ese es el valor que vas a querer revisar.

### 3.2 Crea las credenciales dentro de n8n

Se crean en la propia instancia, **por nombre exacto**, y nunca salen al repo: `RD-resend`, `RD-pushover`,
`RD-supabase-service`, `RD-firma-HMAC`, `RD-healthchecks` y `RD-claude`.

### 3.3 Carga los workflows

Los seis workflows vienen exportados en el repo. Para una instalación de producción usa los de
**`n8n/workflows/prd/`** (`RD-error`, `RD-humo`, `RD-informe`, `RD-notificar`, `RD-semana`, `RD-watchdog`); los de
`n8n/workflows/pruebas/` son los mismos con el prefijo de webhook `pruebas/` en vez de `prd/`, para una instancia de
pruebas.

Los de `prd/` **no se editan a mano**: son la derivación de los de `pruebas/`. Si cambias uno, lo regeneras y lo
revisas:

```bash
node scripts/n8n/derivar-prd.mjs          # reescribe n8n/workflows/prd/
node scripts/n8n/derivar-prd.mjs --check  # no escribe: falla si prd/ no calza con pruebas/
```

Para meterlos a la instancia, impórtalos con *Import from File* en n8n, uno por archivo, y déjalos **encendidos**.
Después marca `RD-error` como *error workflow* global en los ajustes de los demás, y copia la dirección del webhook de
`RD-notificar` a `n8n_notificar_url` en Vault (paso 2.4).

> **Ojo, falta una pieza:** la Spec §9.4 y §12.6 regla 5 hablan de aplicar los workflows con
> `scripts/n8n/aplicar.mjs`, que **aún no está escrito** en el repo. Mientras no exista, la carga es a mano, como
> acabas de leer. Lo que sí existe es `scripts/n8n/derivar-prd.mjs`, el que mantiene `prd/` fiel a `pruebas/`.

---

## 4. El dashboard (Vercel o cualquier host de Next.js)

`apps/dashboard` es una app de Next.js con App Router, sin nada atado a un host: sirve Vercel igual que cualquier otro
que corra Next.

- Conecta el repo (o sube el paquete) y apunta el proyecto a `apps/dashboard`.
- Variables del entorno **del servidor** (sección 1 de `.env.example`): `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`,
  que es la clave **pública**: la pantalla lee con ella y RLS la contiene. Si usas Sentry, además `SENTRY_DSN`.
- **Nunca** pongas la clave secreta ni la de service role en el dashboard, ni en una variable `NEXT_PUBLIC_*`.
- En Supabase → Auth, agrega la dirección del dashboard a las URL de redirección, o el magic link no vuelve.
- El primer usuario: invítalo desde Auth (el registro está cerrado) y déjalo con rol `dueno` en la tabla `usuarios`.

Para probarlo en tu máquina:

```bash
pnpm --filter dashboard dev
```

---

## 5. La alerta del gráfico (el Pine, pegado en TradingView)

El archivo es **`pine/e5_radar.pine`** y se pega a mano: TradingView no se instala desde el repo.

1. En TradingView: *Pine Editor* → pega el contenido de `pine/e5_radar.pine` → *Add to chart*.
2. En los ajustes del indicador, en **«Clave del aviso (k)»**, pega **tu propio** `TV_SECRET`: el mismo valor que
   cargaste en el paso 2.2. El archivo no trae ningún secreto y no debe traerlo nunca.
3. Crea la alerta con la condición del indicador, una por activo, y en *Webhook URL* pon la dirección de tu función
   `ingest`. Deja marcado «Once per bar close».
4. La señal sale solo en gráfico **diario** o de **4 horas**: en otro timeframe el indicador no corre.

Qué tiene que aguantar el webhook, porque así manda TradingView (Spec §7.2): corta a los 3 segundos, reintenta solo si
recibe un 5xx, llega desde sus IP fijas, solo por los puertos 80 y 443 y **sin cabeceras propias**. Por eso el secreto
va dentro del JSON, en `k`, y no en un encabezado.

Deja anotados en la tabla `alertas_tv` la versión y el hash del archivo que pegaste, y la fecha en que vencen las
alertas si tu plan las caduca: el watchdog avisa siete días antes.

---

## 6. La semilla de `activos`

`supabase/seed.sql` deja las filas con que arranca el sistema: las estrategias (`E1`, `E2`, `E3`) y los **activos**
(`spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt`, `dax`, `usdjpy`, `ethusdt`, `xagusd`). Es **idempotente**: puedes correrla
las veces que quieras.

En la base local la corre sola `pnpm supabase db reset`. Contra tu proyecto, pégala en el editor SQL del panel o
córrela con `psql` sobre la cadena de conexión de tu base.

Las estrategias entran **apagadas** (`activa = false`) y varios activos vienen marcados `no_visto`, a propósito: una
estrategia se enciende cuando aprueba fuera de muestra, no al instalar. Los pasos, las tasas, los márgenes, los
horarios y los clústeres **no** están en la semilla: salen de `packages/backtest/config/` y los sube `pnpm backtest
subir`. Qué activos sigues y con qué parámetros es decisión tuya, fila por fila, en `activos` y `parametros`: no se
escribe en el código (Spec §12.6 regla 3).

---

## 7. Comprueba que quedó andando

```bash
pnpm install --frozen-lockfile
pnpm typecheck && pnpm lint && pnpm test       # el código, sin red
pnpm supabase start && pnpm supabase db reset  # base local: migraciones + semilla
pnpm supabase test db                          # pgTAP: RLS, políticas y RPC
```

De punta a punta, con la función `ingest` sirviéndose en tu máquina:

```bash
pnpm supabase functions serve --env-file <tu-archivo-de-secretos>
node scripts/tv-sim.ts <aviso.json>            # hace de TradingView: le pone el k y manda el POST
```

`scripts/tv-sim.ts` es el simulador del webhook: arma el aviso con `TV_SECRET` del entorno y lo manda a `ingest`. Con
`--duplicado` compruebas que un reintento de TradingView no duplica nada, y con `--secreto-malo`, que un `k`
equivocado recibe 401. Nunca apunta a producción.

Si todo está bien: el aviso queda en `eventos_webhook`, `detectar` escribe la señal en `senales`, la notificación sale
por n8n y la señal aparece en la pantalla de Señales del dashboard.

> La Spec §12.6 regla 6 pide además que responda el workflow de humo (`RD-humo`, Spec §9.2). Impórtalo como los demás
> (paso 3.3), déjalo encendido y pide con GET la dirección `/webhook/prd/humo` de tu instancia (en una de pruebas,
> `/webhook/pruebas/humo`), por ejemplo desde el navegador. Si n8n está andando responde `{"ok":true,"motor":"n8n"}`.
> No usa credenciales ni toca la base: sirve aunque aún no hayas cargado ninguna.

---

## 8. Lo que esta guía no cubre

- **Operar.** El radar avisa y propone; las órdenes las pone una persona en el bróker, con el stop siempre puesto.
- **Qué reglas usar.** Los umbrales, los activos y los parámetros son decisiones de quien opera, no del instalador.
- **Las corridas del backtest.** Descargan datos de mercado y corren aparte, no en el servidor del radar.
- **El nombre público y el dominio de correo** (**D-09**): sin decidir. Mientras tanto, `<dominio-de-correo>` es el
  tuyo, y sin dominio verificado en Resend el correo no sale.

Si algo no calza con lo que lees acá, manda la Spec (`docs/_md/`), que es el único documento normativo.
