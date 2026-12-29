# Construcción · tarea 152 · bloque 3/7 «guardián, notificaciones y n8n» (RF-24, RF-29, RF-31, RF-37) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/radar-core/src/motor/guardian.ts | M | RF-24: `CostosGuardian`, `atr14?` en `VelaGuardian`, `costos?` y `sinSeriesDiarias?` en la entrada (opcionales, nota 2 de 02-pruebas). BE exacto con `precioBreakEven` (costo ida y vuelta `2 × costoPorLadoPrecio`, swap `financiacionUsd / (pasos × valorPorPaso)`, como `simular.ts`); avisa solo si el stop está del lado de la pérdida respecto del BE; sin costos y con BE pedido lanza. `financiacionUsd`/`financiacionR` (null sin costos). Trailing `cierre − s × ATR_TRAILING × atr14`, solo a favor, `regla = 'be'` + `accion = 'mover_stop_trail'`; lanza sin `atr14`. `sinSeriesDiarias` apaga EMA50 y trailing. Resultado suma `stopPropuesto` |
| packages/radar-core/src/motor/gestion.ts | M | solo `export` de `ATR_TRAILING` |
| packages/radar-core/src/mod.ts | M | exporta `ATR_TRAILING`, tipo `CostosGuardian`, `reconstruirEscalera`, `estadoSemana` y sus tipos |
| packages/radar-core/src/radar/detectar.ts | M | RF-31: `reconstruirEscalera` exportada, parámetro `Pick<EntradaDetectar, 'capitalBase' \| 'cierres' \| 'llenados'>`, cuerpo igual |
| packages/radar-core/src/radar/semana.ts | A | RF-31: `estadoSemana` = escalón de `reconstruirEscalera(...).riesgoPct()` + caída del capital cerrado desde su máximo |
| supabase/functions/guardian/guardian.ts | M | RF-24: `costosDe` (null si falta cualquier campo; tasa del lado), `atr14` por vela, `datos.stop_propuesto/financiacion_usd/financiacion_r`; 4h: vela de `cierre` = 00:00 UTC del día UTC de la corrida, `cierre` como `ts`, `sinSeriesDiarias` |
| supabase/functions/semana/semana.ts | A | RF-31: `manejarPeticion` (405/500 sin clave/401 en tiempo constante con `compararSecreto`/200/500 `semana_fallo`), cierres y llenados como `procesar.ts` (sin `no_llenada`), `semana` = lunes siguiente en Chile, `sesgo = null` |
| supabase/functions/semana/index.ts | A | RF-31: PostgREST mínimo con `fetch`, `conObservabilidad` + `iniciarSentry('semana')` + `crearRegistroJobs` |
| supabase/functions/semana/deno.json | A | `imports` como `detectar/deno.json`, más `"lock": false` (como `guardian`) para no dejar un `deno.lock` suelto |
| supabase/migrations/0025_radar_guardian_ajustes.sql | A | RF-24: `drop` + `create` de `posiciones_guardian()` (cambia el tipo de retorno) con `pasos`, `clase`, `costo_valor` (= `spread_costo`), `costo_unidad` (= `spread_costo_unidad` de 0023), tasas, `valor_por_paso`; cada vela con `cierre` y `atr14` (o null); misma seguridad y permisos. `registrar_evaluacion_guardian()` acepta `mover_stop_trail` |
| supabase/tests/0025_radar_guardian_ajustes.test.sql | A | pgTAP C12–C14 (22 aserciones) |
| supabase/migrations/0026_radar_notificaciones_ajustes.sql | A | RF-29: `marcar_notificacion` pasa la señal `nueva` → `notificada` al primer `enviada` de tipo `senal` (un solo `update public.senales`, dentro de la RPC); `tomar_notificacion` suma `activo.unidad` = `paso_unidad` |
| supabase/tests/0026_radar_notificaciones_ajustes.test.sql | A | pgTAP C1–C5 (25 aserciones) |
| supabase/tests/0017_radar_notificaciones.test.sql | M | solo la aserción de `datos.activo` de C4: `"unidad": null` |
| supabase/tests/integracion_radar.test.sql | M | solo el paso (5) de C10: `s.estado = 'notificada'` |
| supabase/config.toml | M | `[functions.guardian]` y `[functions.semana]` con `verify_jwt = false` |
| scripts/n8n/plantillas.ts | M | RF-29: `activoCorto`, «MOVER STOP» con `stop_propuesto` (precio con 1 a 5 decimales, S6), «financiación estimada», 🔴 «El aviso de señal / de cierre / semanal / del informe mensual», «caída» |
| n8n/workflows/pruebas/RD-notificar.json | M | tramo `<rd-plantillas>` de «Armar envío» = transpilación nueva (7 ediciones puntuales; el test C18 lo compara) |
| n8n/workflows/pruebas/RD-watchdog.json | M | solo los crones: `30,45 19`, `*/15 20`, `0 21` (`* * 1-5`) |
| n8n/workflows/prd/RD-notificar.json · RD-watchdog.json | M | regenerados con `node scripts/n8n/derivar-prd.mjs` desde la vigente de `origin/dev` (los otros 3 `prd/` salieron iguales); `--check` código 0 |
| n8n/datos/README.md | A | RF-31: formato del CSV trimestral, con ejemplo de 2099 |
| infra/n8n/README.md | A | RF-31: variables de `radar-n8n-pruebas` (6 con valor; 9 por nombre, sin valor) |
| infra/healthchecks/checks.json | M | RF-37: `gracia_min` 30 en `vencer-senales`, `aviso: "correo"` en los seis, cron `*/15 20 * * 1-5` en `rd-watchdog` |

## Criterios → test que lo cubre
Corrida de 02-pruebas: `pnpm exec vitest run packages/radar-core/src/motor/guardian packages/radar-core/src/radar/semana.test.ts supabase/functions/guardian supabase/functions/semana scripts/n8n/plantillas.test.ts scripts/n8n/workflows.test.mjs scripts/n8n/semana.test.mjs supabase/functions/_integracion` → 10 archivos, **64 pasados, 0 fallidos** (antes 25 rojos y un archivo que no cargaba). `pnpm --filter dashboard exec vitest run components/radar/tarjeta-senal.test.tsx app/radar/integracion.test.tsx` → 11 pasados. `node --test scripts/producto/healthchecks.check.mjs` → 4 pasados.
- RF-24 · C1–C6, C17 → `guardian-ajustes.test.ts` y `guardian.test.ts` › «C5» de radar-core (verdes).
- RF-24 · C7–C10 → `supabase/functions/guardian/guardian-ajustes.test.ts` (verdes); los C9–C13 de la Tanda 2 siguen verdes.
- RF-24 · C11 → `pnpm test` código 0 (radar-core 202, dashboard 144, backtest 447 + 1 omitido, `supabase/functions` 75, `scripts/n8n` 46) y `pnpm deno:check` código 0 (incluye `guardian` y `semana`).
- RF-24 · C12–C14 → `supabase/tests/0025_radar_guardian_ajustes.test.sql`: **NO VERIFICABLE** en la sesión (no hay demonio de Docker: `docker info` falla); los mide el job `pgtap`.
- RF-24 · C15 → `git diff … 0016_radar_guardian.sql … pine`: vacío para la migración y `pine`; ver Desvíos por `0016_radar_guardian.test.sql`.
- RF-24 · C16 → `grep -A1 [functions.guardian]` da las 2 líneas; grep de hosts en 0025 = `0`; `supabase-validar.mjs` código 0 (26 migraciones).
- RF-29 · C1–C5 → `0026_radar_notificaciones_ajustes.test.sql` + las dos aserciones ajustadas: NO VERIFICABLE (sin Docker), job `pgtap`. `grep -c "s.estado = 'notificada'" integracion_radar.test.sql` = 1.
- RF-29 · C6 → grep de hosts = `0`; `update public.senales` = `1`; `supabase-validar` 0. El `git diff --name-only` de migraciones da varias líneas (bloques 1–3), como avisa 02-pruebas.
- RF-29 · C7–C11 → `scripts/n8n/plantillas.test.ts` (verdes). C12 → `vitest run scripts/n8n` 46 verdes (incluye «RF-31 · C18 · el tramo rd-plantillas…»), `derivar-prd.mjs --check` 0, `deno check scripts/n8n/plantillas.ts` 0, «MOVER STOP» = 1 en los dos JSON, grep de `Date.now|Math.random|fetch(` vacío.
- RF-29 · C13 → `flujo-senal.test.ts` y `tarjeta-senal.test.tsx` verdes; `grep -c "ORO (XAU/USD)"` = 0 en los dos.
- RF-31 · C1 → `workflows.test.mjs` › «RF-31 · C21…» (verde); grep del cron viejo = 0 en los dos; `*/15 20` en prd = 1; `--check` 0.
- RF-31 · C2, C3 → `packages/radar-core/src/radar/semana.test.ts` (verdes); `crearEscalera(` en semana.ts = 0; grep de `node:|Date.now|Math.random|process.env` vacío; `deno:check` 0.
- RF-31 · C4–C6 → `supabase/functions/semana/semana.test.ts` (verdes).
- RF-31 · C7 → `_shared/observabilidad.test.ts` verde (recorre `semana`); `crearRegistroJobs(` = 1; `[functions.semana]` + `verify_jwt = false`; grep de tablas/clave/URL vacío.
- RF-31 · C8 → `scripts/n8n/semana.test.mjs` › «RF-31 · C8…» (verde); grep = 2; `ls n8n/datos/` = `README.md`.
- RF-31 · C9 → `workflows.test.mjs` › «RF-31 · C9…» (verde). El `git diff --name-only … infra/` mostrará también `infra/healthchecks/checks.json` (RF-37, mismo bloque).
- RF-31 · C10 → `vitest run scripts/n8n` verde; `detectar.test.ts` 13 verdes; `gate-paso-n8n.check.mjs` 1 pasado; `portabilidad:check` 0; el `git diff --stat` de los archivos que no se tocan sale vacío.
- RF-37 · C1, C2 → `healthchecks.check.mjs` (4 verdes). C3 → `pnpm test:hooks` 0 y `--lista` nombra `healthchecks.check.mjs`. C4 → `conObservabilidad(` = 1 y `crearRegistroJobs|registrar:` = 0 en `redactar/index.ts`; el `git diff --stat` de `_shared`, 0018 y `RD-despertador` vacío; el grep de `reintentar_notificaciones` da solo 0017.

Además: `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm brain:check` 0 errores · `node scripts/fabrica/alcance.mjs verificar 152` CUMPLE (CE1–CE3). `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/152/01-spec.md` → código 0 «SIN PLANTILLAS», pero ese script mira solo lo commiteado (`<base>...HEAD`) y los cambios aún no están en un commit: hay que correrlo otra vez después del commit. A mano: el diff de `prd/RD-watchdog.json` contra `origin/dev` cambia solo los crones, y el de `prd/RD-notificar.json` no quita ningún `$env.*` ni `{{ … }}`.

## Pendientes del aprobador
- No aplica (vuelta 1).

## Desvíos
- **Clave del stop propuesto: `stop_propuesto`, no `stop_nuevo`.** RF-29 S3/C9 dice `stop_nuevo`; RF-24 guarda `stop_propuesto` y los tests siguen a RF-24 (nota 1 de 02-pruebas; RF-29 S3 permite ajustar la plantilla). La plantilla lee solo `stop_propuesto`.
- **Migraciones `0025` y `0026`** (S1 de las dos specs): RF-24 usa `0025_radar_guardian_ajustes` y RF-29 `0026_radar_notificaciones_ajustes`, con sus pgTAP del mismo número (nota 3 de 02-pruebas). Las rutas de RF-29 C4–C6 cambian a `0026`.
- **S2 de RF-24:** la unidad del costo de RF-20 se llama `activos.spread_costo_unidad` (0023); la migración la lee con ese nombre y la devuelve como `costo_unidad`.
- **`semana/deno.json`** trae `"lock": false` además del `imports` de `detectar`: sin eso `deno check` deja un `deno.lock` sin seguimiento (le pasó a `detectar`, que sigue con el suyo suelto y no va al commit).
- **RF-24 C15:** `git diff origin/dev...HEAD -- supabase/tests/0016_radar_guardian.test.sql` no sale vacío: trae 2 líneas del bloque 1 (comentario y `delete from public.parametros` por la versión 1 de 0023). Este bloque no lo toca.
- **RF-31 C9:** el `git diff --name-only … infra/` va a imprimir también `infra/healthchecks/checks.json`, que pide RF-37 en este mismo bloque: choque entre specs hermanas, no un archivo de más.
- **pgTAP sin correr:** la sesión no tiene demonio de Docker; las 47 aserciones nuevas y las 2 ajustadas las mide el job `pgtap`.

## Notas para el PR (fuera del alcance, FA-128)
- **Aviso de trailing con palabra interna** (hueco que anota 02-pruebas): con `accion = 'mover_stop_trail'` el 🟠 sale «🟠 CERRAR · … · Acción: mover_stop_trail en tu ventana». RF-29 lo deja en su NO y su P2 lo pregunta; el texto es de producto. No lo inventé. Pregunta para Sergio: ¿«🟠 MOVER STOP · … · Acción: mover el stop a <precio> (trailing) en tu ventana»? Lo cierra INT-1 o una respuesta.
- Riesgo de datos en `dev` (RF-24 §6): hasta que `pnpm backtest subir` llene `clase`, `spread_costo` y `spread_costo_unidad`, una posición `be_1r`/`be_1_5r` con +1R cuenta como error en el guardián (C9).
- `estado_sistema()` sigue sin existir (RF-31 P1): `RD-watchdog` queda con el horario nuevo pero sin RPC que llamar.
- Pendientes para Sergio de RF-37 §6: gracia de 30 min en `vencer-senales`, cron `*/15 20 * * 1-5` en el check `rd-watchdog` y los seis checks avisando por correo, en healthchecks.io.
- La copia de `prd/` puede estar atrasada respecto del workflow real de producción (aviso de CE4).
- `infra/n8n/README.md` usa `N8N_BLOCK_ENV_ACCESS_IN_NODE` (S5 de RF-31): conviene confirmar el nombre con la versión de n8n fijada en Railway.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
