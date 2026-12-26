# Pruebas en rojo · tarea 132 · bloque 4/10 «notificaciones y n8n» (RF-29, RF-31, RF-37) · vuelta 0

Fecha: 2026-12-25. Datos inventados, sin red, sin base remota.

## Choques entre las specs del bloque (léelo antes de construir)
RF-29 y RF-31 escriben el mismo `scripts/n8n/notificar.mjs` con contratos distintos. RF-31 (P8) deja el contrato en manos
de RF-29, que además es quien firma en la base. Los tests lo resuelven así; no es una decisión de producto.

| Tema | RF-31 decía | Los tests piden |
|---|---|---|
| Firma | `verificarFirma(cuerpo, firma, secreto, {…})` | `verificarFirma({ cuerpo, firma, secreto, crypto })` (RF-29 C18), con los cuatro casos de RF-31 C1 |
| Callback (RF-31 C4) | `…?id=n-1` | `…?id=n-1&firma=<HMAC del id>`; sin firma `ingest-pushover` responde 401. `armarEnvio` recibe `config = { de, para, urlBase, secreto, crypto }` |
| Cuerpo y marca | `{"id"}` · `marcar_notificacion(id, ok, error)` | `{"notificacion_id"}` · resultado `enviada` / `fallida` (RF-29 §3) |

Se mantienen literales y obligan a un puente (cada uno con su caso):
- RD-semana encola `semana: '53'`, `lunes` y las alertas como texto; RF-29 C16 usa `semana` = fecha del lunes y alertas con
  `vence_el`. `plantillaSemana` usa `lunes` si viene, si no `semana`, y acepta las dos formas de alerta.
- RD-watchdog encola `{ problema, sujeto }`; la plantilla 🔴 espera `{ motivo, … }`. Acepta las dos.
- RD-informe puede encolar `narrativa: null`.
- `armarEnvio` llama a `plantillas.email(tipo, payload)` y `.push(…)` (RF-31 C3, C4). Como `renderizar` necesita también
  `datos`, el nodo Code arma ese objeto como adaptador sobre `renderizar(fila)`.

## Contratos que fijan los tests (las specs no los nombraban)
- `plantillaSenal({ senal, activo: { nombre, paso, unidad } })` · `plantillaCerrar({ activo, posicion, regla, accion, dias,
  evaluacion })` · `plantillaSistema({ payload, datos })` · `plantillaSemana(payload)` · `plantillaInforme(payload)`.
- `derivar-prd.mjs --raiz <dir>`: `<dir>` tiene forma de repo (`<dir>/n8n/workflows/{pruebas,prd}/`).
- `firmarId` va dentro del bloque `<rd-puro>`; su firma de argumentos queda libre.
- `crearRegistroJobs`: `empezar` devuelve `null` y `terminar` no lanza si PostgREST falla.
- `revisar(raiz)` ya está escrita en el check de healthchecks (es parte de la prueba): el constructor solo crea el
  inventario y los JSON. Lee `cron.schedule('<nombre>'` e ignora los comentarios `--`.

## Cn → test → falla con
Abreviaturas de archivo (rutas completas en «Candado»): NOT `notificar` · PLA `plantillas` · CONF `confirmar` ·
WD `watchdog` · SEM `semana` · INF `informe` · ERR `error` · DER `derivar-prd` · WF `workflows` · OBS
`_shared/observabilidad` · JOBS `_shared/jobs` · HC `healthchecks` · DOBS `dashboard/lib/observabilidad` · INS
`instrumentation`. Cada caso se llama `RF-xx · Cn · …` (en HC, `Cn · …`, de RF-37).

| Cn | Archivo | Caso | Falla con |
|---|---|---|---|
| RF-29 C13 | PLA | 🟢 señal con el formato literal | `Cannot find module './plantillas.ts'` |
| RF-29 C14 | PLA | 🟠 cerrar | ídem |
| RF-29 C15 | PLA | 🔴 sistema (+ payload de RD-watchdog) | ídem |
| RF-29 C16 | PLA | semana e informe (+ payload de RD-semana y RD-informe) | ídem |
| RF-29 C17 | PLA | renderizar elige por tipo | ídem |
| RF-29 C18 a C20 | NOT | firma 401 · Pushover emergency · bloque puro | `Cannot find module './notificar.mjs'` |
| RF-29 C21 a C24 | CONF | callback · inválidos · sin detalle ni secretos · firmaValida | `Cannot find module '…/notificar.mjs'` (y `./confirmar.ts`) |
| RF-31 C1, C3 a C6 | NOT | firma · email · emergency · prioridades · resultado | `Cannot find module './notificar.mjs'` |
| RF-31 C2 | WF | webhook con cuerpo crudo y 401 | `ENOENT … RD-notificar.json` |
| RF-31 C7 | WD | un 🔴 por problema | `Cannot find module './watchdog.mjs'` |
| RF-31 C8 a C10 | SEM | CSV · semana ISO · notificación | `Cannot find module './semana.mjs'` |
| RF-31 C11 a C15 | INF | mes · lote · estado · resultado · notificación | `Cannot find module './informe.mjs'` |
| RF-31 C16, C17 | ERR | fila y push · sin ejecución | `Cannot find module './error.mjs'` |
| RF-31 C18 a C24 | WF | un caso por Cn (C22 tiene además el del contrato de RF-29) | `ENOENT … n8n/workflows/pruebas/RD-*.json` |
| RF-31 C25 a C27 | DER | derivación · errores · prd/ = derivado | `Cannot find module './derivar-prd.mjs'` |
| RF-37 C1 a C6, C9 | OBS | envoltorio, filtro y recorrido de funciones | `Cannot find module './observabilidad.ts'` |
| RF-37 C7 | JOBS | PostgREST · falla sin lanzar ni loguear | `Cannot find module './jobs.ts'` |
| RF-37 C19, C20 | HC | inventario · ningún cron sin check | `falta infra/healthchecks/checks.json` · `cron vencer_senales: sin check` |
| RF-37 C21 | DOBS | filtro del dashboard | `Cannot find module './observabilidad'` |
| RF-37 C22 | INS | Sentry solo con DSN | `Cannot find module '/instrumentation'` |

## Comandos corridos y resumen
```
pnpm exec vitest run scripts/n8n supabase/functions/ingest-pushover supabase/functions/_shared
  → Test Files 11 failed (11) · Tests 9 failed (9): 10 archivos no cargan (módulo que crea la spec) y 9 casos de WF sin JSON
pnpm --filter dashboard exec vitest run lib/observabilidad.test.ts instrumentation.test.ts
  → Test Files 2 failed (2) · 1 caso fallido y 1 archivo que no carga
node --test scripts/producto/healthchecks.check.mjs
  → tests 2 · pass 0 · fail 2
pnpm typecheck
  → solo 3 TS2307 en los dos tests del dashboard, por los módulos que crea la spec
```
Control: contra una implementación desechable en el scratchpad (con JSON de n8n y migración de cron sintéticos) pasan
51/51 de `scripts/n8n` y `supabase/functions`, 2/2 del dashboard y 2/2 de healthchecks. El dashboard se controló sin
instalar `@sentry/nextjs` (va simulado). Después se ajustó solo el tipado de una línea de CONF.

## Avisos para el constructor
- El gate no corre `scripts/n8n/*.test.*`: córrelos con `pnpm exec vitest run scripts/n8n` (RF-31 P3, RF-29 P6).
- Ninguna de las dos specs pone las plantillas TypeScript dentro del nodo Code de RD-notificar (RF-29 lo deja a RF-31 y
  RF-31 no trae el archivo ni el criterio). Ningún test lo cubre: queda para que lo resuelvas o lo anotes.
- `test:hooks` queda en rojo por HC hasta que existan el inventario y los workflows.

## Cn sin test (se verifican con comando o pgTAP)
| Cn | Cómo se verifica | Motivo |
|---|---|---|
| RF-29 C1 a C11 | `pnpm supabase test db` (`supabase/tests/0017_radar_notificaciones.test.sql`) | pgTAP: el candado no deja al probador escribir `.sql`; lo escribe el constructor. En la nube, NO VERIFICABLE (sin Docker) |
| RF-29 C12 | el `grep -cE` de la spec y `node scripts/producto/supabase-validar.mjs` | texto SQL |
| RF-29 C17 (resto), C20 (resto), C24 (resto) | `deno check scripts/n8n/plantillas.ts` y los `grep` de la spec | chequeo de Deno y búsqueda en el código |
| RF-29 C25 | los `grep`, `git diff` y `deno check` de la spec | lectura de `index.ts`, `deno.json` y `config.toml` |
| RF-31 C28 | `pnpm portabilidad:check` y el `git diff --stat` de la spec | estado de la rama |
| RF-37 C8, C10, C23 | los `grep`, `pnpm deno:check` y `pnpm --filter dashboard typecheck/test/build` | código, dependencias y build |
| RF-37 C11 a C17 | `pnpm supabase test db` (`supabase/tests/0018_radar_observabilidad.test.sql`) | pgTAP, como arriba |
| RF-37 C15 (resto) | el `grep -cE` de la spec y `supabase-validar.mjs` | texto SQL |
| RF-37 C18 | `pnpm test:hooks` y `node scripts/producto/test-hooks.mjs --lista` | es sobre la propia corrida de HC |
| RF-37 C24 | `pnpm portabilidad:check` y `pnpm exec vitest run --dir supabase/functions` | corrida completa |

## Vuelta 2 · pendiente [probador-rojo] de `06-aprobacion.json`
| Cn | Archivo | Caso | Estado |
|---|---|---|---|
| RF-31 C18 | `scripts/n8n/workflows.test.mjs` | el tramo rd-plantillas del JSON es la transpilación de plantillas.ts | Nace en verde: la copia vigente ya calza. Caso de guardia, el constructor no tiene que regenerar el nodo |

Opciones que dan la copia vigente: `ts.transpileModule` con `target: ES2022`, `module: ESNext`, `removeComments: true`;
después se quita `export ` al inicio de línea y se compara sin los espacios de los extremos. La línea de apertura de la
marca lleva texto y queda fuera del tramo.

- `pnpm exec vitest run scripts/n8n/workflows.test.mjs` → 1 archivo, 10 pasados, 0 fallidos.
- Control del rojo (en memoria, sin tocar el repo): la misma comparación da igual con la fuente vigente y distinta al
  cambiar `'día 25'` por `'día 26'` en `plantillas.ts`.
- `pnpm typecheck` en verde.

## Candado (el constructor no puede editarlos)
- scripts/n8n/notificar.test.mjs
- scripts/n8n/plantillas.test.ts
- scripts/n8n/watchdog.test.mjs
- scripts/n8n/semana.test.mjs
- scripts/n8n/informe.test.mjs
- scripts/n8n/error.test.mjs
- scripts/n8n/derivar-prd.test.mjs
- scripts/n8n/workflows.test.mjs
- supabase/functions/ingest-pushover/confirmar.test.ts
- supabase/functions/_shared/observabilidad.test.ts
- supabase/functions/_shared/jobs.test.ts
- scripts/producto/healthchecks.check.mjs
- apps/dashboard/lib/observabilidad.test.ts
- apps/dashboard/instrumentation.test.ts
