# Ambientes, secretos y nube

> Decisiones: [ADR-004](decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md) (solo dev y prd, sin qa; reemplaza los
> ambientes de [ADR-001](decisiones/ADR-001-fabrica-supabase-dev-qa-prd.md)) y, heredadas de la fábrica,
> [DF-004](../../.fabrica/brain/decisiones/DF-004-ambientes-dev-qa-prd.md) y [DF-005](../../.fabrica/brain/decisiones/DF-005-doppler-secretos.md)
> (Doppler). Norma: Spec §12. Aquí ningún valor secreto: solo nombres, refs y largos.

## Mapa (verificado 2026-11-17 · pantalla · cuentas-y-accesos)

| Ambiente | Rama | Supabase (org `iapro`, Free, São Paulo, Nano) | Doppler (workplace `iapro`, proyecto `iapro`) | n8n | Dashboard (Vercel) | Quién lo toca |
|---|---|---|---|---|---|---|
| dev | `dev` | `iapro-dev` · ref `vhqszrayahmkgaeofhvr` | config `dev` | `radar-n8n-pruebas` (Tanda 2) | preview de `dev` | la fábrica (nube), Claude en el PC, Sergio |
| prd | `main` | **no existe**: se crea al pasar a producción (Puerta 2), org Pro aparte (~US$25/mes) | config `prd` (vacía) | `radar-n8n-prd` (Tanda 2) | producción | solo GitHub Actions al llegar a `main`; Sergio |

Los dos ambientes tienen el mismo esquema (migraciones) y la misma semilla; difieren en secretos, URLs y datos.
**No hay qa** desde el 8-dic-2026 (ADR-004): `iapro-qa` (ref `dhlwmeqvybuzncdsmpxd`) quedó sin uso y lo borra o pausa
Sergio; la config `qa` de Doppler y el environment `qa` de GitHub también sobran.

## Variables (nombres; los valores viven en Doppler)

```
SUPABASE_URL · SUPABASE_PROJECT_REF · SUPABASE_PUBLISHABLE_KEY · SUPABASE_DB_PASSWORD
SUPABASE_ACCESS_TOKEN (solo en dev: token «fabrica-iapro-dev-2») · SUPABASE_SECRET_KEY (vacía hasta que exista la app)
```

| Variable | dev | prd | Qué es | Largo esperado |
|---|---|---|---|---|
| `SUPABASE_URL` | sí | — | `https://<ref>.supabase.co` del proyecto | 40 |
| `SUPABASE_PROJECT_REF` | sí | — | el ref del proyecto (no es secreto) | 20 |
| `SUPABASE_PUBLISHABLE_KEY` | sí | — | clave pública para la UI bajo RLS (`sb_publishable_…`) | 46 |
| `SUPABASE_DB_PASSWORD` | sí | — | contraseña de la base (la usa `supabase db push`) | 43 |
| `SUPABASE_ACCESS_TOKEN` | sí | — | token **`fabrica-iapro-dev-2`** (29-dic-2026), alcance **solo** `iapro-dev`: lectura/escritura en **Database** (22 endpoints), **Migrations** (6) y **Edge Functions** (10), lectura en el resto; **no vence**. Los permisos de un token no se pueden editar después de crearlo: para cambiarlos se genera otro y se borra el viejo | — |
| `SUPABASE_SECRET_KEY` | vacía | — | service role (`sb_secret_…`); se llena cuando exista la app o una Edge Function que la use | — |

Lo que llegue después (Tanda 1 y 2): `TV_SECRET`, `N8N_*`, `RESEND_API_KEY`, `PUSHOVER_*`, `ANTHROPIC_API_KEY`,
`SENTRY_*`, `HEALTHCHECKS_PING_*` (Spec §12.2), siempre con el mismo nombre en las dos configs.

**Secretos de las Edge Functions** (Supabase → `iapro-dev` → Edge Functions → Secrets; `SUPABASE_URL` y la service role
las pone Supabase sola). Puestos el 29-dic-2026: `ANTHROPIC_API_KEY` (llave `radar-dev` de la consola, sin vencimiento) y
`TV_SECRET` (48 caracteres al azar; es el campo `k` del JSON de TradingView: el mismo valor va en la alerta del Pine).
Pendiente: `N8N_HMAC_SECRET`, que además debe quedar en Vault como `n8n_webhook_secret` y en la credencial
`RD-firma-HMAC` de n8n (RF-29), junto con `n8n_notificar_url`.

## Segundo lugar: GitHub Environments (copias de Doppler)

Las usa solo `.github/workflows/supabase-deploy.yml` (y el disparo de la fábrica). Doppler sigue siendo la fuente: al
rotar, se pega en los dos. Settings → Environments → New environment; «Deployment branches and tags» → «Selected
branches and tags» con la rama indicada. **Nunca como secretos del repo** (los vería un PR).

| Environment | Rama permitida | Environment secrets | Estado (26-nov-2026) |
|---|---|---|---|
| `dev` | `dev` | `SUPABASE_ACCESS_TOKEN` (= Doppler dev) · `SUPABASE_DB_PASSWORD` (= Doppler dev) · `SUPABASE_PROJECT_REF` = `vhqszrayahmkgaeofhvr` · `SUPABASE_SECRET_KEY` (clave `backtest-corrida`, para la corrida del backtest) | listo: los creó Claude el 25-nov-2026 y Sergio pegó los valores el 26-nov-2026 ([visita-1](visita-1.md)) |
| `produccion` | `main` | vacío hasta crear prd | creado vacío el 25-nov-2026 |
| `fabrica` | `main` | `FABRICA_FIRE_URL` · `FABRICA_FIRE_TOKEN` (rutina «Fábrica» de claude.ai/code; [rutinas-fabrica](rutinas-fabrica.md)) · después `FABRICA_ADJUNTOS_PAT` | creado el 25-nov-2026; **vacío a propósito**: las rutinas no tienen disparo por API y el Reanudador toma los issues ([rutinas-fabrica](rutinas-fabrica.md) §Identificadores) |

## Reglas

- Una variable nueva se crea en las **dos** configs de Doppler (`dev` y `prd`) para mantener la paridad (en `prd`
  vacía mientras prd no exista); en Doppler, al guardar en `prd` ofrece aplicar a las otras: dejarlas desmarcadas.
- Nada de prd va a dev. Las sesiones y los tests solo ven `dev`.
- Claude nunca escribe ni lee valores secretos: Sergio los pega; Claude verifica por nombre y largo. En el navegador de
  la app los botones «Copy» de Supabase y Doppler fallan: Sergio copia con **Ctrl+A / Ctrl+C** sobre el valor y pega.
- `SUPABASE_PROJECT_REF` no es secreto, pero va igual en el environment para que el workflow no tenga el ref escrito.

## Promoción y rollback

- `dev` se publica solo con lo que pasó por la fábrica (auto-merge con riesgo bajo o medio y auditoría PASA); `prd`
  espera el clic de Sergio (PR `dev → main`). Todo por PR (ruleset «proteger dev-qa-main», que conserva su nombre).
- Una migración que llegó a `dev` no se edita: el arreglo es otra migración (hacia adelante). Si hay que deshacer en
  `iapro-dev`, una migración nueva que revierta y, en el peor caso, `pnpm supabase db reset --linked` **solo en dev y
  solo Sergio** (borra los datos de dev; prohibido en prd).
- Estado de un despliegue: GitHub → Actions → `supabase-deploy` → el run del push; el resumen dice a qué proyecto aplicó.

## Nube (claude.ai/code)

- **Hoy la nube corre en el ambiente por defecto de la cuenta: no hay ambiente `radar` ni `DOPPLER_TOKEN`, y no hacen
  falta.** Se decidió así el 26-nov-2026, para pedirle menos a Sergio, cuando él le dio acceso a este repo a la app de
  Claude en GitHub ([visita-1](visita-1.md) §2 y 3 · [rutinas-fabrica](rutinas-fabrica.md) §Desvíos). Las tandas
  trabajan con fixtures y las corridas reales con secretos van en GitHub Actions, con los secretos de los environments.
  Sin el token, `.claude/hooks/doppler-env.mjs` solo avisa y sigue en verde; `deps-nube.mjs` instala dependencias si
  faltan. **No es un pendiente de Sergio.**
- El ambiente propio **`radar`** se crea recién cuando una tanda necesite secretos en la nube (Tanda 2), con la receta de
  [rutinas-fabrica](rutinas-fabrica.md) §Ambiente de nube: red **Limitada** con `*.supabase.co`, `api.supabase.com`,
  `api.doppler.com`, `cli.doppler.com`, `github.com`, `*.githubusercontent.com`, `deno.land`, `jsr.io`,
  `registry.npmjs.org`, `*.up.railway.app` (cuando exista n8n), **sin** Stooq, Dukascopy ni Binance (RT-12: las descargas
  van en Actions o en el PC); variables `BASH_DEFAULT_TIMEOUT_MS=600000` y `DOPPLER_TOKEN` = token de servicio de Doppler
  (`nube-claude-code`, config `dev`, solo lectura), que genera y pega Sergio en ese momento.
- Conectores de claude.ai **apagados** (alcanzarían producción); en la nube no se pregunta (`nube-sin-preguntas.mjs`).

## Esta máquina (PC de Sergio) (verificado 2026-12-21 · local · entorno-maquina)

Windows 11 Pro; Git for Windows 2.56 en el PATH con la identidad `smorales-ia` y Git Credential Manager; `gh` autenticado
como `smorales-ia` (`gh` 2.104); Node 22.23.5; pnpm 9.15.9; **con Python 3.14, pero solo como `python`** (`python3` no
existe: lo intercepta el atajo de la Microsoft Store); sin Deno ni Docker (la base local de Supabase, `pnpm supabase
start`, necesita Docker: se usa en la nube o se instala cuando haga falta pgTAP local). No se compila en el PC (FA-46).
