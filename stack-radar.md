# Stack del Radar de Oportunidades — `radar/`

Radar de Oportunidades · decisión del equipo verificada al 13-nov-2026 · v1

Este archivo cubre lo que se construye **después** de que el backtest apruebe una estrategia (Puerta 1): semanas 4–12 del plan y lo que viene después. El stack del backtest está en `stack-backtest.md`; la sección **Contrato compartido** es idéntica en ambos.

**Decisión global en una frase.** Un monorepo con pnpm, Supabase como único backend (Postgres + Edge Functions + pg_cron), sin n8n ni VPS en v1, Claude vía SDK TypeScript desde una Edge Function, Next.js en Vercel Hobby después de la semana 8. Todo lo que puede sonar de madrugada pasa por Pushover; todo lo que se lee pasa por Resend.

## Contrato compartido con el backtest (idéntico en `stack-backtest.md`)

| Punto de contacto | Acuerdo |
|---|---|
| Ubicación | Monorepo `radar/`: `backtest/` (Python, uv), `packages/radar-core/` (TypeScript), `supabase/`, `pine/`, `apps/dashboard/` |
| Fuente de verdad de las reglas | `backtest/config/params.yaml` + `criteria.yaml` + `instruments.yaml`, congelados con `canonical_hash` y tag `prereg-YYYY-MM-DD`. radar-core y Pine copian; nunca redefinen |
| Indicadores | Implementación propia en los tres (Python, TS, Pine) con las mismas semillas: EMA α=2/(n+1) sembrada con SMA; RSI y ATR con RMA de Wilder (α=1/n) sembrado con SMA; `tr[0]=high-low`; desviación poblacional (ddof=0) en Bollinger. Tolerancia 1e-6 relativa tras el warmup |
| Fixtures | CSV canónico en `backtest/fixtures/`; espejo JSON en `packages/radar-core/fixtures/`; 20 operaciones por estrategia aprobada + serie completa de indicadores por activo y timeframe; columnas fijadas en `stack-backtest.md` sección 7 |
| Alineación de velas | Vela diaria al cierre de sesión del símbolo (17:00 NY para OANDA); `instruments.yaml` guarda `session_close_utc` por activo; el desfase con los índices cash se calibra en demo antes del paper |
| Señal | Booleano (largo / corto / cerrar / ninguna) al cierre de vela; entrada buy-stop en máximo del tramo + 0,1 ATR; stop y objetivo según `params.yaml` |
| Salida del backtest hacia el radar | Tabla `backtests` (una fila por corrida, `params_hash`) y tabla `combinaciones` (decisión final); CSV y curvas en Supabase Storage. Hasta la Puerta 1 basta `results/summary.csv` |
| Versiones compartidas | Python 3.14 + uv 0.13 · Node 26 LTS + pnpm 12 · TypeScript 7.0 · Vitest 5 · Supabase CLI 3.1 · Pine v6 |

## Cuatro correcciones al blueprint v2 que salieron de esta verificación

1. **Pine:** los placeholders `{{plot("ema20")}}` no funcionan dentro de `alert()`; solo valen en el campo "Mensaje" del diálogo de alertas. El JSON del webhook se construye con `str.format()` en el propio Pine (ejemplo en la sección 3).
2. **Claude:** "temperatura 0" ya no aplica. Sonnet 5.5 devuelve error 400 si se envía `temperature`; Haiku 5.5 recomienda omitirla. Se usa `effort: "low"` más salida estructurada (JSON schema), que es lo que da consistencia.
3. **IDs de modelo:** `claude-haiku-5-5` y `claude-sonnet-5-5`, sin sufijo de fecha: desde la generación 4.6 el ID sin fecha es el snapshot fijo.
4. **n8n y VPS salen de la v1.** El email semanal lo envía `pg_cron → notificar` con plantilla HTML en TypeScript; el manejo de errores lo reemplazan `jobs_runs` + watchdogs + healthchecks.io. n8n se reevalúa en v2 solo si se quiere editar flujos sin código.

## 1 · Repositorio, lenguaje y `radar-core`

| Pieza | Elección | Versión verificada | Por qué | Descartado |
|---|---|---|---|---|
| Repos | **Monorepo `radar/`** con el backtest Python como carpeta | — | Un solo lugar para fixtures, Pine, SQL y TS; los tres implementan la misma regla y deben cambiar juntos | Repos separados: los fixtures se desincronizan |
| Gestor | **pnpm workspaces** | pnpm 12.20.0 (12-nov-2026) | 3 paquetes y 1 desarrollador; `workspace:*` basta | Turborepo 2.11.11: caché remota y pipelines que no hacen falta con 2 h/día; npm: sin workspaces estrictos |
| Node | **Node 26 LTS** | v26.13.1 "Latest LTS" (nodejs.org); Node 24 pasa a mantenimiento | Vitest 5 exige ≥ 22; Next 16.3 lo soporta | Node 24: ya en mantenimiento |
| TypeScript | **TS 7.0** (compilador nativo en Go) | 7.0 · 8-jul-2026 | 10× más rápido; Next 16.3 lo usa en `next build` | Mantener TS 6 solo si se adopta typescript-eslint (7.0 aún no trae API); v1 sin ESLint |
| Tests | **Vitest 5** | 5.1.0 · 2-nov-2026 | Un runner para `radar-core` y dashboard; fixtures JSON del backtest | `deno test`: duplicaría runner; Jest: más lento, sin ESM nativo |
| Compartir `radar-core` | **TS puro, cero dependencias, imports relativos con extensión `.ts`** | Supabase CLI permite importar fuera de `supabase/` (changelog 14-feb-2025); Deno 2.1 en hosted desde ago-2025 | Deno lee el código fuente vía `deno.json` imports; Next lo transpila con `transpilePackages` | Publicar en npm/JSR: ciclo de release innecesario; bundle con tsup: dos artefactos que divergen |

**Regla dura de `radar-core`:** ningún `import` de `node:*`, `npm:*` ni `jsr:*`. El CI corre `deno check` sobre `mod.ts` además de Vitest; si Deno no lo compila, no se mergea.

```
radar/
├─ pnpm-workspace.yaml
├─ package.json                  # scripts: test, check, deploy
├─ backtest/                     # Python + uv (stack-backtest.md); exporta fixtures
├─ packages/
│  └─ radar-core/
│     ├─ src/mod.ts              # export * (señal E1, riesgo, tamaño, R, guardián, sesgo)
│     ├─ src/*.ts                # funciones puras, imports con ".ts"
│     ├─ fixtures/e1/*.json      # espejo JSON de backtest/fixtures/
│     ├─ test/*.test.ts          # Vitest: cada fixture = un caso
│     └─ package.json            # "exports": {".": "./src/mod.ts"}, sin "main" compilado
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/0001_*.sql ...  # tablas, RLS, RPC, pg_cron, vault
│  ├─ tests/*.sql                # pgTAP (supabase test db)
│  └─ functions/
│     ├─ ingest/index.ts  + deno.json   # "imports": {"@radar/core": "../../../packages/radar-core/src/mod.ts"}
│     ├─ detectar/  guardian/  notificar/  redactar/
│     └─ _shared/ (supabase client, resend, pushover, cors)
├─ pine/e1_radar.pine            # estrategia v6 con alert()
├─ apps/dashboard/               # Next.js 16.3 (semana 9+); "@radar/core": "workspace:*"
└─ scripts/tv-sim.ts             # simulador de alertas de TradingView
```

## 2 · Supabase

| Pieza | Elección | Verificado | Por qué / cómo | Descartado |
|---|---|---|---|---|
| CLI | `supabase` **3.1.0** (9-nov-2026) | Cambio de ruptura: el gateway ya no añade CORS a `/functions/v1`; cada función emite sus cabeceras | Afecta solo a llamadas desde navegador (dashboard); `ingest` no lo necesita | — |
| Migraciones | `supabase db push`; funciones con `supabase functions deploy` | CLI 3.1 | Esquema en git, nunca en el dashboard | Cambios manuales en la UI |
| Edge Functions | Deno 2.1-compatible, hosted | 256 MB · 2 s CPU/req · wall-clock 150 s Free / 400 s pago · idle 150 s → 504 | `ingest` responde < 300 ms; `detectar` y `redactar` son I/O (no CPU) | Vercel Functions para lógica: separaría el backend en dos |
| Crons | **pg_cron + pg_net** leyendo URL y secret key desde **Vault** | Procedimiento oficial (`vault.create_secret`, `vault.decrypted_secrets`, `net.http_post` con header `apikey`); función con `verify_jwt=false` y `auth: 'secret'` | Sin servicio externo de cron | n8n Schedule, GitHub Actions cron |
| Disparar `detectar` | **Trigger SQL `after insert` en `eventos_webhook`** que llama `net.http_post` (security definer, secreto desde Vault) | Database Webhooks son un envoltorio de pg_net; el del dashboard guarda la clave en la definición del trigger (aparece en dumps) | Asíncrono, no bloquea el insert | Webhook del dashboard (clave expuesta); llamar `detectar` desde `ingest` (rompe el límite de 3 s) |
| Realtime | Canales **privados** (`config: {private: true}`) con política en `realtime.messages`; Postgres Changes respeta RLS | Docs de Realtime Authorization | Solo el dashboard autenticado ve señales | Canales públicos |
| RLS | Función `es_dueno()` = `auth.uid() = '<tu uuid>'`; solo lectura para `authenticated`; escrituras solo vía RPC o service role | pgTAP con `set local role authenticated` + `request.jwt.claims` | Un usuario, pero la política existe desde el día 1 | Sin RLS "porque soy solo yo" |
| Auth | **Magic link** (`signInWithOtp`); 1 petición/60 s, expira 1 h | Docs passwordless | Sin contraseña que rotar | OAuth: más superficie |
| Plan | **Free** semanas 4–8 · **Pro (US$25)** desde la semana 9 | Free: 500 MB, 500k invocaciones, **pausa tras 1 semana sin actividad**, sin backups. Pro: 8 GB, 2M invocaciones, backups diarios 7 días, no se pausa | Con capital real, backups y "no pausa" valen 25 dólares | Pro desde el día 1 (gasto sin señales) |

**Pausa en Free:** la doc cuenta "database requests" de usuarios; no está verificado que la actividad interna de pg_cron cuente. Mitigación en semanas 4–8: un check de healthchecks.io que haga `GET` a PostgREST (`/rest/v1/activos?select=id&limit=1`) dos veces al día, y pasar a Pro en la semana 9.

```bash
# arranque local
pnpm install && supabase start
supabase db reset                     # migraciones + seed
supabase test db                      # pgTAP
pnpm -F @radar/core test              # Vitest con fixtures
supabase functions serve --env-file supabase/.env.local
pnpm tsx scripts/tv-sim.ts packages/radar-core/fixtures/e1/oro_largo_01.json   # POST al webhook local
# despliegue
supabase link --project-ref <ref>
supabase db push
supabase secrets set --env-file supabase/.env.prod          # RESEND_API_KEY, PUSHOVER_*, ANTHROPIC_API_KEY, TV_SECRET
supabase functions deploy ingest detectar guardian notificar redactar
```

## 3 · TradingView

| Pieza | Estado verificado | Decisión |
|---|---|---|
| Pine | **v6 es la versión vigente**; no existe v7; notas de versión hasta oct-2026 | Estrategia en v6 |
| `alert()` en estrategias | Funciona; las estrategias calculan al cierre por defecto → `alert.freq_once_per_bar_close`; **`alert()` no procesa placeholders `{{…}}`**: el mensaje es un `series string` dinámico | **Construir el JSON con `str.format()` en Pine**, no con `{{plot("ema20")}}` (eso solo vale en el campo Mensaje del diálogo) |
| `alert_message` | Sirve para alertas de llenado de orden; otros placeholders no se aceptan dentro | No se usa: el radar necesita la señal al cierre, no el fill |
| Longitud | Nombre 300 · campo Mensaje 4.000 · **`alert()` 40.960 caracteres**; el cuerpo del webhook tiene el mismo tope | Payload de ~400 bytes: holgado |
| Webhook | POST, **3 s** y se cancela, **IPs 52.89.214.238 · 34.212.75.30 · 54.218.53.128 · 52.32.178.7**, solo puertos 80/443, sin cabeceras personalizadas, `Content-Type: application/json` si el cuerpo es JSON válido, **2FA obligatorio**, sin IPv6 | Secreto dentro del JSON + lista de IPs en `ingest` |
| Alertas por plan | Pricing oficial: Essential US$12,95/mes anual (20 precio + 20 técnicas, **expiran a 2 meses**), Plus 29,95 (100+100, 2 meses), Premium 59,95 (400+400, **sin expiración**) | Inventario v1: 3–5 alertas de estrategia + latido |
| Webhooks por plan | La fila "Webhook notifications" existe en pricing pero los ✓ no son extraíbles por texto; un tercero (oct-2026) dice todo plan pago; otro (mar-2026) dice Plus o superior | **Verificar visualmente el 23 de noviembre antes de pagar.** Si Essential no los trae, el mínimo es Plus |

```pine
//@version=6
strategy("Radar E1", overlay=true, calc_on_every_tick=false)
// ... cálculo de senal, ema20, ema50, atr, hiTramo, loTramo ...
if barstate.isconfirmed
    msg = str.format('{"v":1,"s":"{0}","sym":"{1}","t":{2},"c":{3},"ema20":{4},"ema50":{5},"atr":{6},"hi":{7},"lo":{8},"k":"{9}"}',
         senal, syminfo.tickerid, time, close, ema20, ema50, atr, hiTramo, loTramo, SECRETO)
    alert(msg, alert.freq_once_per_bar_close)
```

## 4 · Notificaciones

| Pieza | Elección | Verificado | Descartado |
|---|---|---|---|
| Email | **Resend vía `fetch` a `api.resend.com/emails`** desde Deno (ejemplo oficial de Supabase) | Free: 3.000/mes, **100/día**, 3 dominios, 30 días de retención | SDK `npm:resend` (innecesario para un endpoint); Gmail SMTP |
| Push urgente | **Pushover** `POST api.pushover.net/1/messages.json` | Prioridad 2 exige `retry ≥ 30 s` y `expire ≤ 10.800 s` (máx. 50 reintentos), `callback` opcional, `receipt` consultable; 1.024 caracteres; **10.000 msg/mes gratis** | — |
| Respaldo push | ntfy solo para Android | FAQ oficial: gratis; app iOS limitada y con desarrollo pausado | ntfy como canal principal en iOS |
| Telegram v2 | **grammY desde una Edge Function `telegram`** (webhook, botones inline) | npm `grammy` 1.42.0 estable; corre en Deno | `node-telegram-bot-api`: Node y polling; nodo n8n: obliga a tener n8n |

## 5 · n8n: no en v1

| Hecho verificado | Consecuencia |
|---|---|
| n8n estable **2.47.5**; 2.0 fue "hardening": task runners aislados por defecto, Code sin acceso a variables de entorno | Más seguro, pero más piezas que mantener |
| Guía oficial Hetzner: CPX11 basta; **≥ 4 GB / 2 vCPU** si se activa n8n Assistant; repo `n8n-docker-caddy` (Caddy + n8n, SQLite) | Un VPS extra solo para un email semanal |
| VPS: DigitalOcean US$4 (512 MB, corto para n8n 2.x) / US$6 (1 GB); Vultr US$5 (1 GB); Hetzner subió precios en jun-2026 y los planes baratos son solo UE; **Oracle Always Free recortado a 2 OCPU/12 GB desde jun-2026** | US$6–10/mes y un punto de falla más |

**Decisión:** el email semanal lo manda `pg_cron → notificar` con plantilla HTML en TypeScript; el error workflow lo reemplazan `jobs_runs` + watchdog + healthchecks. n8n se reevalúa en v2 solo si se quiere editar flujos sin código; Telegram ya no lo requiere. Si ya existe un VPS con n8n, puede usarse para lo no crítico, nunca para `ingest`.

Docker Compose mínimo (solo si se decide n8n en v2), basado en el repo oficial `n8n-docker-caddy`:

```yaml
services:
  caddy:
    image: caddy:2
    ports: ["80:80", "443:443"]
    volumes: ["./Caddyfile:/etc/caddy/Caddyfile", "caddy_data:/data"]
  n8n:
    image: docker.n8n.io/n8nio/n8n:2.47.5
    restart: always
    environment:
      - N8N_HOST=n8n.tudominio.cl
      - WEBHOOK_URL=https://n8n.tudominio.cl/
      - N8N_ENCRYPTION_KEY=${N8N_ENCRYPTION_KEY}
      - GENERIC_TIMEZONE=America/Santiago
    volumes: ["n8n_data:/home/node/.n8n"]
volumes: { caddy_data: {}, n8n_data: {} }
# Caddyfile:  n8n.tudominio.cl { reverse_proxy n8n:5678 }
# backup: tar del volumen n8n_data + export de workflows, diario, a Supabase Storage
```

## 6 · Claude API

| Pieza | Verificado | Decisión |
|---|---|---|
| Modelos | **`claude-haiku-5-5`** (7-oct-2026; US$0,10/0,50 por MTok hasta 100k) y **`claude-sonnet-5-5`** (28-sep-2026; US$2/10). Desde la generación 4.6 el ID sin fecha es el snapshot fijo | Pinear esos IDs en `prompts.modelo` |
| Temperatura | **Sonnet 5.5 devuelve 400 si se envía `temperature`**; Haiku 5.5: omitir `temperature`/`top_p`/`top_k`. Razonamiento adaptativo controlado con `effort` | **`effort: "low"` + salida estructurada** |
| Salida estructurada | GA, sin cabecera beta: `output_config.format = {type:"json_schema", schema}`; `additionalProperties:false` obligatorio; compatible con Batch (50 %) | Esquema `explicacion_v1` con 5 líneas + `incoherencias[]`; sin campo de score |
| Prompt caching | Lecturas al 10 % (5 % en Sonnet 5.5); **mínimo 512 tokens cacheables** | El system prompt del redactor cabe; caché de 5 min solo útil si hay varias señales seguidas |
| Batch | 50 % de descuento | Informe mensual con Sonnet 5.5 |
| SDK | **`@anthropic-ai/sdk` 1.8.0** (10-nov-2026); Deno soportado (`npm:@anthropic-ai/sdk`); timeout por defecto 10 min, 2 reintentos | En la Edge Function: `timeout: 20_000, maxRetries: 1`; la señal y el push ya se enviaron antes |
| Versionado de prompts | — | Tabla `prompts(id, nombre, version, system, schema_json, modelo, effort, hash, activo)`; `senales.prompt_id`; nunca UPDATE, fila nueva |

## 7 · Observabilidad y pruebas locales

- `jobs_runs(job, inicio, fin, estado, detalle)`; cada cron escribe al empezar y al terminar.
- **healthchecks.io Free: 20 checks**, 100 entradas de log por check. Uno por cron (`plan_semanal`, `watchdog_latido`, `guardian`) + uno "keep-alive".
- Sentry opcional: `import * as Sentry from 'npm:@sentry/deno@^8'` (ejemplo oficial de Supabase).
- `supabase logs` cubre local y hosted desde CLI 3.1.
- Local: `supabase start` → `functions serve` → `scripts/tv-sim.ts` envía fixtures al webhook con el secreto y simula reintentos duplicados (prueba del `UNIQUE`). Los triggers locales llaman a `host.docker.internal`, no a `localhost`.

## 8 · Dashboard (semana 9+)

| Pieza | Verificado | Decisión |
|---|---|---|
| Next.js | **16.3** (3-ago-2026), App Router, Turbopack, soporta TS 7 | `apps/dashboard` |
| Cliente | `@supabase/supabase-js` **2.119.0** + `@supabase/ssr` | Server Components leen con RLS; Realtime en cliente |
| Gráfico | Widget **Advanced Chart** gratuito (web component o iframe) | Símbolo `OANDA:XAUUSD`; mantener la atribución del widget |
| Hosting | **Vercel Hobby**: gratis, funciones hasta 300 s, 1 h de logs, 100 deploys/día | Uso personal; sin VPS que mantener |

## 9 · Seguridad

1. Secretos de funciones: `supabase secrets set`; secretos que lee SQL (URL, secret key): **Vault**. Nota oficial: pg_net deja la clave descifrada en `net.http_request_queue` hasta enviar; aceptable con un solo rol humano.
2. `ingest`: `verify_jwt=false`; compara `k` del JSON en tiempo constante; rechaza IP fuera de las 4 oficiales (leer `x-forwarded-for`, verificar en local qué cabecera entrega el gateway); responde 200 siempre tras validar (TradingView reintenta solo ante 5xx).
3. RLS en todas las tablas; escrituras solo por RPC `security definer` o service role; claves publishable/secret nuevas de Supabase, nunca la anon en crons.
4. Dependencias fijadas en `deno.json` y `pnpm-lock.yaml`; `pnpm audit` mensual con el informe.

## 10 · Costos y orden de construcción

| Fase | Supabase | TradingView | VPS | Claude | Otros | Total/mes |
|---|---|---|---|---|---|---|
| Semanas 4–8 (papel manual) | 0 | 12,95–59,95 (según plan anual elegido el 23-nov) | 0 | 0 | Pushover 4,99 una vez | **US$13–60** |
| Semanas 9–12 (radar completo) | 25 | ídem | 0 | < 1 | 0 | **US$39–86** |
| Meses 4–6 (capital) | 25 | ídem | 0 (n8n fuera) | < 1 | Vercel 0 | **US$39–86** |

**Semanas 4–7:** migraciones base (`activos`, `parametros`, `eventos_webhook`, `senales`, `posiciones`, `jobs_runs`), RLS + pgTAP, `radar-core` con fixtures, Pine v6 con `alert()`, `ingest` + trigger + `detectar`, Resend/Pushover en `notificar`, `guardian` reglas duras, crons y watchdogs en pg_cron, healthchecks. Sin Claude, sin dashboard.

**Semanas 9–12:** Supabase Pro; `redactar` (Haiku 5.5, salida estructurada, set de evaluación); `decidir_senal()` y journal; vista `metricas_mensuales` + informe Batch (Sonnet 5.5); dashboard básico en Next 16.3 si sobra tiempo.

**Después (mes 7+):** Telegram con grammY en Edge Function; reglas de guardián que aprueben la Fase 3; n8n solo si aporta algo que el código no da.

## Verificado / No verificado

**Verificado (fuente oficial o fecha explícita):** IDs, fechas, precios y restricción de `temperature` de Haiku 5.5 y Sonnet 5.5; SDK TS 1.8.0; salida estructurada GA; límites de Edge Functions; procedimiento pg_cron + pg_net + Vault; Database Webhooks (pg_net, clave en trigger); Realtime privado; magic link; pricing Free/Pro y pausa a 1 semana; CLI 3.1.0 y cambio de CORS; Deno 2.1 en hosted; importar fuera de `supabase/`; pgTAP vía CLI; Pine v6 vigente; `alert()` sin placeholders; límites 300/4.000/40.960; webhook 3 s, 4 IPs, puertos, 2FA; alertas y expiración por plan (pricing oficial); Resend Free; Pushover API y 10.000/mes; ntfy iOS; grammY 1.42.0; n8n 2.47.5 y requisitos; Next 16.3; TS 7.0; Vitest 5.1 (Node ≥ 22); pnpm 12.20; Turborepo 2.11.11; supabase-js 2.119; Node 26 LTS; healthchecks Free 20; Vercel Hobby; Oracle Free recortado; DigitalOcean/Vultr planes de entrada.

**No verificado (decidir con cautela):** si Essential incluye webhooks (✓ no extraíbles del pricing; terceros se contradicen); si la actividad de pg_cron evita la pausa de Free; cabecera exacta con la IP de origen en Edge Functions; condiciones de uso del widget Advanced Chart; precios 2026 de Hetzner en EE. UU.; uso comercial en Vercel Hobby (irrelevante aquí); fecha exacta del paso de Node 24 a mantenimiento; detalle del compose oficial de n8n (la página carga el YAML desde GitHub).

## Fuentes

- Claude: https://platform.claude.com/docs/models/overview · https://platform.claude.com/docs/en/models/haiku-5-5/overview.md · https://platform.claude.com/docs/en/models/sonnet-5-5/overview.md · https://platform.claude.com/docs/en/about-claude/models/model-ids-and-versions · https://platform.claude.com/docs/en/build-with-claude/structured-outputs · https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/typescript.md
- Supabase: https://supabase.com/docs/guides/functions/limits · https://supabase.com/docs/guides/functions/schedule-functions.md · https://supabase.com/docs/guides/database/webhooks.md · https://supabase.com/docs/guides/realtime/authorization.md · https://supabase.com/docs/guides/functions/dependencies.md · https://supabase.com/pricing.md · https://newreleases.io/project/github/supabase/cli/release/v3.1.0 · https://supabase.com/changelog/33613-deploy-edge-functions-from-cli-without-needing-docker-import-files-outside-of-su.md · https://supabase.com/docs/guides/local-development/testing/overview.md · https://supabase.com/docs/guides/auth/auth-email-passwordless · https://supabase.com/docs/guides/functions/examples/sentry-monitoring.md · https://jsr.io/@supabase/supabase-js@2.119.0
- TradingView: https://www.tradingview.com/support/solutions/43000529348 · https://tradingview.com/pine-script-docs/concepts/alerts · https://tradingview.com/pine-script-docs/faq/alerts/ · https://tradingview.com/pine-script-docs/release-notes · https://kr.tradingview.com/support/solutions/43000773947/ · https://www.tradingview.com/pricing/ · https://crosstrade.io/blog/tradingview-plan-for-webhook-alerts · https://es.tradingview.com/widget-docs/widgets/charts/advanced-chart/
- Notificaciones: https://resend.com/pricing.md · https://www.resend.com/docs/send-with-supabase-edge-functions.md · https://pushover.net/api · https://docs.ntfy.sh/faq/ · https://jsr.io/@grammyjs/grammy
- n8n / VPS: https://docs.n8n.io/changelog/ · https://docs.n8n.io/changelog/release-notes-2.x · https://docs.n8n.io/deploy/host-n8n/install-options/install-using-docker-compose.md · https://docs.n8n.io/deploy/host-n8n/install-options/use-a-cloud-provider/deploy-to-hetzner · https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/ · https://vercel.com/docs/plans/hobby
- Toolchain: https://nodejs.org/en/blog/announcements/evolving-the-nodejs-release-schedule · https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ · https://nextjs.org/blog/next-16-3 · https://releases.sh/pnpm/pnpm.md · https://releases.sh/vitest/vitest.md
