# Reglas · comandos y entorno

Lo que se lee **antes del primer comando de terminal** de cada sesión (FA-131): dónde corre cada cosa, git, pnpm,
Supabase CLI, secretos. Corto a propósito. Las reglas de la fábrica que aplican a comandos están en su
cerebro, [`.fabrica/brain/reglas.md`](../../../.fabrica/brain/reglas.md) (FA-16, FA-46, FA-131, FA-135, FA-137, FA-138, FA-141, FA-146); este repo aún no tiene RO propias.

**Datos del entorno** (hechos, no reglas):
- **PC de Sergio:** Windows 11 + PowerShell 5.1 (sin `&&`; en la Bash del arnés sí). Git for Windows 2.56 en el PATH
  con Git Credential Manager y la identidad `smorales-ia`; `gh` 2.104 autenticado como `smorales-ia`. Node 22.23.5 y
  pnpm 9.15.9. **Sí hay Python 3.14**, pero solo como `python`: `python3` no existe (lo intercepta el atajo de la
  Microsoft Store y falla pidiendo instalarlo). **No hay Deno** (verificado 2026-12-21 · local · entorno-maquina).
- El navegador integrado de la app no copia con los botones «Copy» de Supabase ni Doppler: Sergio copia con
  Ctrl+A / Ctrl+C (verificado 2026-11-17 · local · otro).
- Lo que sí corre en el PC: `pnpm test:hooks`, `pnpm brain:check`, `pnpm spec:check`, `pnpm spec:mapa`,
  `node scripts/fabrica/config.mjs validar`, `node scripts/fabrica/manifiesto.mjs verificar`, `pnpm portabilidad:check`.
  `typecheck`, `lint`, `test`, `deno:check` y `build` corren en el gate de CI o en la nube (FA-46); mientras no haya
  paquetes salen en verde con un aviso (`scripts/producto/gate-paso.mjs`).
- **Supabase CLI** siempre fijada: `pnpm supabase <orden>` (= `pnpm dlx supabase@<versión>` de `package.json`), nunca
  `supabase` global ni `latest`. Base local: `pnpm supabase start`, `pnpm supabase db reset` (migraciones + semilla),
  `pnpm supabase test db` (pgTAP); necesita Docker. `db push`, `db reset --linked`, `link` y `functions deploy` contra
  un proyecto remoto **nunca desde una sesión**: los corre GitHub Actions con los secretos del environment
  (`.github/README.md` §Supabase); en `.claude/settings.json` están denegados.
- **Secretos:** viven en Doppler (`iapro`) y en los environments de GitHub ([ambientes](../ambientes.md)). Nunca
  `doppler` por terminal, nunca leer `.env*`, nunca imprimir un valor: se verifica por nombre y largo.
- Cada comando de terminal vuelve a la raíz del proyecto (`CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR=1`): un `cd` no
  pasa al comando siguiente; para otra carpeta, nombrarla en cada comando (`git -C <carpeta>`). En un worktree, los
  chequeos van con `pnpm -C <worktree> spec:check` (igual `test:hooks`).
- El guardia de comandos (`.claude/hooks/guardia-comandos.mjs`) lee `factory.config.json` de `origin/dev`: en un clon
  nuevo, primero `git fetch origin` y `git remote set-head origin --auto`. Escribe las rutas de los scripts completas y
  literales (con variables no las puede abrir y bloquea).
- Ramas: trabajo en `fabrica/<N>-<slug>` o `claude/<slug>` desde `dev`; PR a `dev`; nunca push a `dev` ni `main`
  (ruleset y guardia). El merge lo pide Sergio o el auto-merge con gate verde.
- Después de tocar `package.json`: `pnpm install --lockfile-only` y `pnpm install --frozen-lockfile`, donde se compile.
- En la nube, antes de medir el gate, siempre `pnpm install --frozen-lockfile` (FA-138), aunque exista `node_modules`
  en la raíz: pueden faltar los de `apps/dashboard` y el binario `deno` (devDependency de `package.json`: así se
  instala Deno para `deno:check`). «vitest: not found», «next: not found» o `spawn deno ENOENT` no son un rojo.
- Mensajes de commit multilínea por archivo o con `-F -`; cada commit con el `Co-Authored-By` que pide la sesión.
- **La corrida del backtest la dispara Sergio, y siempre con la rama puesta.** Un merge a `dev` **no** la corre: el job
  `automatica` firma el pre-registro, lo encuentra ya firmado y se salta todo en ~30 s (medido en los merges de los PR
  70, 75 y 76). Corre solo con disparo manual de `backtest-corrida.yml` y `-f modo=automatica`, **con `--ref dev`**: sin
  esa bandera sale desde `main` y el environment `dev` lo rechaza en 1 segundo («Branch "main" is not allowed to deploy
  to dev due to environment protection rules»). Una sesión no puede dispararla: el
  [guardia](../../../.claude/hooks/guardia-comandos.mjs) lo bloquea por cualquier vía (`gh workflow run`,
  `gh run rerun`, la API), porque los workflows con secretos los lanzan GitHub o Sergio. Se le deja el comando en pantalla
  (verificado 2026-12-16 · local · corridas 49683129933 y 49880377423).
- **FRED no se alcanza desde los runners de GitHub.** Dos corridas separadas por cinco horas murieron en el mismo punto
  y con el mismo error: `GET https://fred.stlouisfed.org/graph/fredgraph.csv?id=DTWEXBGS: error de red (fetch failed)
  tras 4 intentos` (es un fallo de conexión, no un código HTTP). Desde el PC de Sergio el mismo pedido responde HTTP 200,
  así que el descargador está bueno: es la red del runner, y no se arregla con más reintentos ni con otro endpoint. Por
  eso `node packages/backtest/src/datos/semilla.ts <fuente...> [--subir]` acepta **varias fuentes** (y `todas`): los datos
  se bajan desde el PC y se dejan en el bucket `datos-mercado`, y la corrida los siembra antes de descargar. El 429 de
  Yahoo que estrenó la semilla ya no existe (User-Agent del PR #76; 786 archivos de Yahoo bajados en Actions)
  (verificado 2026-12-17 · nube · corridas 49880377423 y 49940654825).
- **El Fed sí se alcanza desde un runner; el BLS no.** En la corrida 50346043229 las 23 páginas del Fed respondieron
  200 y solo un año de 22 quedó corto («2020 (7 de 8)»: el mínimo de 8 por año no vale para 2020, que tuvo una reunión
  programada cancelada). El BLS, en cambio, respondió **HTTP 403** en `cpi.htm` y `empsit.htm` con el User-Agent de
  navegador que ya usa el proyecto: es la IP del datacenter de GitHub, no el User-Agent, así que no se arregla con más
  reintentos. Como el respaldo a mano de `packages/backtest/events/*.csv` (Spec §7.1) tiene solo el encabezado, `velas`
  terminó en 1 y la corrida murió ahí. Desde una sesión de la fábrica no se alcanza ninguna de las dos fuentes (ni
  tampoco FRED): el proxy las bloquea y el pedido de abrirlas queda negado (AM9, en la nube nadie aprueba permisos), así
  que **ningún diagnóstico de estos lectores se puede cerrar mirando la página desde la nube**. Por eso
  `pnpm backtest eventos [--evento fomc|cpi|nfp]` hace solo ese paso donde las páginas sí se alcancen, los años cortos
  salen en el log con los títulos que el lector no entendió, y las filas que no validaron quedan en
  `data/raw/eventos/<evento>-rechazado.csv`. **En el PC**, donde no se instalan dependencias (FA-46), el mismo paso va
  por `node scripts/producto/bajar-eventos.mjs [fomc] [cpi] [nfp]`, que importa solo el módulo de eventos y corre con
  Node 22 en un repo recién clonado; después se commitean los `events/*.csv` como respaldo a mano
  (verificado 2026-12-19 · nube · corrida 50346043229).
- **El 403 del BLS ya no mata la corrida: el respaldo del repo está lleno.** Desde el PC bajaron `fomc.csv` 193 filas,
  `cpi.csv` y `nfp.csv` 263 cada uno (el informe del CPI de octubre de 2025 nunca se publicó: 2025 trae 11). Con esos
  archivos versionados y la red **entera** bloqueada (403 en todo pedido, sin páginas en caché, como un clon recién
  hecho en el runner), los tres eventos salen en **código 0** con el aviso «se usa el archivo del repo (respaldo a
  mano)». Dos tests lo dejan fijo en el gate, para que un CSV corto se note acá y no un día después, cuando Sergio
  dispara la corrida: los `events/*.csv` del repo tienen que pasar `validarEventos`, y la corrida con la red muerta
  tiene que salir en verde (`packages/backtest/src/eventos/eventos.test.ts`). Lo que el PC necesitaba para poder
  bajarlos: la raíz del script sale de `fileURLToPath`, porque `new URL(...).pathname` en Windows devuelve «/C:/...» y
  la caché terminaba en «C:\C:\...» (verificado 2026-12-21 · local · PR 91).

Numeración y forma de citar: [README](README.md).
