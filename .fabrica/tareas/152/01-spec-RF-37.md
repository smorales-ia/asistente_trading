# Spec · tarea 152 · RF-37 · Ajustes de observabilidad tras §4.6 (gracias y aviso de healthchecks)

Estado: LISTA

- **Interfaz:** transversal (healthchecks.io y Edge Functions de IF-02, Flujo E) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 3/7 (guardián, notificaciones y n8n; con RF-24, RF-29 y RF-31)

## 1. Objetivo
RF-37 ya está en `dev` (Tanda 2). Aquí entra solo lo que cambian las respuestas de Spec §4.6 RF-37 P1–P5 y el horario
del watchdog de §9.2. El inventario de checks de healthchecks.io, que Sergio usa para crearlos, pasa a decir: 30 minutos
de gracia en `vencer_senales`, aviso por correo y no con alarma, y un cron del check de `RD-watchdog` que calza con el
nuevo horario de 19:30 a 21:00. Así ninguna noche llega un aviso falso. Lo demás de RF-37 ya cumple y no se toca.

## 2. Contexto (fuentes)
- **Spec §4.3 RF-37**: «healthchecks.io (un check por cron + keep-alive)». Listo cuando: «Un cron que no hace ping en su
  ventana genera aviso en healthchecks». El mapa no marca ⚠ en RF-37.
- **Spec §4.7**: fila «RF-31, RF-37» de la guía: «horario del watchdog (§9.2) y un problema una sola vez al día; pruebas
  de `scripts/n8n` en el gate; gracias de healthchecks de RF-37 P5; cron `refrescar_metricas`». Reglas de la tanda: solo
  la diferencia con `dev`; lo que ya cumple no se toca y sus pruebas siguen pasando.
- **Spec §4.6** (manda):
  - RF-37 · P1: el keep-alive va al mover `RD-despertador` a la instancia de pruebas, en una tarea aparte. En esta tanda
    no se toca.
  - RF-37 · P2: el cron `reintentar_notificaciones` queda sin check propio y sin escribir una fila por minuto.
  - RF-37 · P3: el cron de RF-28 se llama `refrescar_metricas` y escribe `jobs_runs` con ese nombre.
  - RF-37 · P4: `redactar` usa el envoltorio común y el Sentry de RF-37, sin registrar dos veces.
  - RF-37 · P5: las gracias sirven, con dos cambios: `vencer_senales` con 30 minutos de gracia, y healthchecks avisa por
    correo, no con alarma.
  - RF-31 · P4: manda el Flujo E: cada 15 minutos de 19:30 a 21:00 de Chile (§9.2).
  - RF-29 · P6 y RF-31 · P3: las pruebas de `scripts/n8n` en el paso `test` del gate son de RF-31, no de RF-37.
- **Spec §9.2** fila `RD-watchdog`: Schedule `30,45 19 * * 1-5`, `*/15 20 * * 1-5` y `0 21 * * 1-5` (America/Santiago),
  con ping a healthchecks.io. **§6.4**: `refrescar_metricas()` con pg_cron `0 6 1 * *`. **§12.2**: healthchecks.io, «un
  check por cron + keep-alive», `HEALTHCHECKS_PING_*`. **RNF-06**: healthchecks.io como testigo externo.
- **ADR-017** (lista «Guardián y avisos»: «horario del watchdog; gracias de healthchecks») · **ADR-003** (healthchecks
  solo recibe pings; el keep-alive llega con `RD-despertador`).
- Skills: `plataforma-automatizacion` (n8n no decide; nada de hosts ni secretos en un JSON), `plataforma-datos` (URL de
  ping solo en Vault o Doppler), `stack-app` (`node --test` para los `*.check.mjs` del producto, sin red).
- **Premisa medida (FA-48), código de `dev`:**
  - `infra/healthchecks/checks.json`: 6 checks. `vencer-senales` trae `gracia_min: 10`. `rd-watchdog` trae
    `cron: "*/15 19-21 * * 1-5"`, que espera pings a las 21:15, 21:30 y 21:45. Con el horario de §9.2, que termina a las
    21:00, ese check avisaría en falso cada día hábil. Ningún check dice por qué canal avisa.
  - `scripts/producto/healthchecks.check.mjs`: el caso «C19 · un check por cron con su ventana» compara el inventario
    con `ESPERADO` (`deepEqual`), así que todo cambio del JSON exige cambiar `ESPERADO`. `revisar(raiz)` y `SIN_CHECK`
    (`reintentar_notificaciones: 'P2'`, `RD-despertador: 'P1'`) no necesitan cambios.
  - `n8n/workflows/pruebas/RD-watchdog.json:15-16`: hoy dispara con `*/15 19-21 * * 1-5` y `45 19 * * 1-5`. El cambio
    al horario de §9.2 es de RF-31.
  - **Ya cumple, no se toca:**
    - P1: `RD-despertador.json` sin ping y en `SIN_CHECK`.
    - P2: `reintentar_notificaciones()` escribe `jobs_runs` solo si tocó filas (`0017_radar_notificaciones.sql:247,282`)
      y está en `SIN_CHECK`.
    - P3: el check `refrescar-metricas` ya existe, con `fuente`, `job` y `vault` `refrescar_metricas` y cron
      `0 6 1 * *` (§6.4). `ping_healthchecks()` de `0018` hace ping a cualquier `job` que tenga su clave en Vault. Ningún
      `cron.schedule('refrescar_metricas'` existe aún: lo crea RF-28.
    - P4: `supabase/functions/redactar/index.ts:34` usa `conObservabilidad` e `iniciarSentry('redactar')` sin
      `registrar`. `jobs_runs` lo escribe solo `redactarSenal` (`redactar.ts:107,123`). El caso «RF-37 · C9 · toda Edge
      Function lleva Sentry» ya recorre `redactar`.
    - Gate: `scripts/producto/gate-paso.mjs` ya suma `vitest run --dir scripts/n8n` (`gate-paso-n8n.check.mjs`).
- **Specs hermanas:** `01-spec-RF-24.md` deja «el envoltorio de observabilidad y Sentry (RF-37)» en su NO, sin pedir
  cambios. Esta spec tampoco los toca. Grep `→ #152` en `.fabrica/tareas/`: ninguna spec deja algo a RF-37. RF-28 y
  RF-31 de esta tanda aún no tienen spec. La base es la spec de RF-37 de la Tanda 2
  (`.fabrica/tareas/132/01-spec-RF-37.md`): sus C1–C24 siguen valiendo, salvo la tabla de su C19, que cambia aquí.
- Pedido: sin adjuntos. El issue trae «Respuestas», que remiten a §4.6 (aplicada arriba). Para RF-37 no trae nada propio.

## 3. Alcance
**SÍ**
- En `infra/healthchecks/checks.json`:
  - `vencer-senales` pasa a `gracia_min: 30` (§4.6 RF-37 P5).
  - Cada check trae una clave nueva, `aviso`, con el valor `"correo"` (§4.6 RF-37 P5: correo, no alarma) (S1).
  - `rd-watchdog` pasa a `cron: "*/15 20 * * 1-5"`, que calza dentro del horario de §9.2 (S2).
  - Lo demás queda igual: nombres, fuentes, jobs, zonas, variables, vault y las otras gracias.
- En `scripts/producto/healthchecks.check.mjs`:
  - `ESPERADO` con la tabla nueva, y un caso que exige `aviso: "correo"` en cada check.
  - Un caso que prueba que el cron `refrescar_metricas` de RF-28 queda cubierto por su check y que otro nombre no
    (§4.6 RF-37 P3).
  - `revisar(raiz)` y `SIN_CHECK` no cambian.

**NO**
- Crear el cron `refrescar_metricas`, la función `refrescar_metricas()` ni su fila de `jobs_runs` con
  `job = 'refrescar_metricas'` (→ #152 · RF-28 · Spec §4.6 RF-37 P3, «el cron de RF-28», y §4.7, fila RF-28; el issue lo
  pide con palabras en `issue.md:17`, «RF-28 se construye completa»). RF-28 aún no tiene spec: si su cron usa otro
  nombre, C2 lo hace fallar en el bloque 4.
- Cambiar el horario de `RD-watchdog.json` (pruebas o prd), `estado_sistema()` o el «un problema una sola vez al día»
  (→ #152 · RF-31 · Spec §4.6 RF-31 P4 y P5, y §4.7, fila «RF-31, RF-37»). RF-31 aún no tiene spec. El check de C1
  calza con el horario de hoy y con el de §9.2 (S2).
- Las pruebas de `scripts/n8n` en el gate (`gate-paso.mjs`): ya están, y según §4.6 RF-31 P3 son de RF-31.
- El keep-alive y `RD-despertador.json` (§4.6 RF-37 P1, tarea aparte). El check `reintentar_notificaciones` y su
  `jobs_runs` (§4.6 RF-37 P2: queda como está).
- `supabase/functions/_shared/**`, los `index.ts` de las Edge Functions, `redactar` (P4 ya cumple),
  `apps/dashboard/instrumentation.ts`, `apps/dashboard/lib/observabilidad.ts` y la migración `0018` (ni ninguna de
  `0001`–`0022`, §4.7).
- Una migración nueva: RF-37 no cambia el esquema. `ping_healthchecks()` ya sirve para `refrescar_metricas`.
- Crear o cambiar los checks en healthchecks.io, su integración de correo, o cargar URLs en Doppler o Vault: lo hace
  Sergio, y va a los pendientes del PR (§6). Ningún script llama a la API de healthchecks.io.
- Una prueba que compare el cron de cada check con el schedule de su workflow (no lo pide la Spec, ver §8).
- Dependencias nuevas, `package.json`, `.github/**`, `factory.config.json`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `infra/healthchecks/checks.json` | modificar | `gracia_min` 30 en `vencer-senales`, `aviso: "correo"` en los seis, cron `*/15 20 * * 1-5` en `rd-watchdog` |
| `scripts/producto/healthchecks.check.mjs` | modificar | `ESPERADO` nuevo y los casos de C1 y C2. `revisar` y `SIN_CHECK` sin cambios |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/152/` · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca `n8n/workflows/prd/**`).

**Del cambio.** Sin red. `node --test` corre sin dependencias. No hay pantalla, botón ni mutación: no aplican la Regla D ni
el mensaje canónico de la UI.

- **C1** · Dado `infra/healthchecks/checks.json` con este cambio · Cuando se lee y se compara · Entonces es un arreglo de
  exactamente 6 objetos. Cada uno trae exactamente las claves `nombre`, `fuente`, `job`, `cron`, `tz`, `gracia_min`, `aviso`,
  `variable` y `vault`, con estos valores, en este orden de filas:

  | nombre | fuente | job | cron | tz | gracia_min | aviso | variable | vault |
  |---|---|---|---|---|---|---|---|---|
  | `vencer-senales` | `vencer_senales` | `vencer_senales` | `*/15 * * * *` | `UTC` | 30 | `correo` | `HEALTHCHECKS_PING_VENCER_SENALES` | `healthchecks_vencer_senales` |
  | `guardian` | `lanzar_guardian_2110_utc`, `lanzar_guardian_2210_utc` | `guardian` | `10 17 * * 1-5` | `America/New_York` | 30 | `correo` | `HEALTHCHECKS_PING_GUARDIAN` | `healthchecks_guardian` |
  | `refrescar-metricas` | `refrescar_metricas` | `refrescar_metricas` | `0 6 1 * *` | `UTC` | 60 | `correo` | `HEALTHCHECKS_PING_REFRESCAR_METRICAS` | `healthchecks_refrescar_metricas` |
  | `rd-watchdog` | `RD-watchdog` | `null` | `*/15 20 * * 1-5` | `America/Santiago` | 10 | `correo` | `HEALTHCHECKS_PING_RD_WATCHDOG` | `null` |
  | `rd-semana` | `RD-semana` | `null` | `30 19 * * 0` | `America/Santiago` | 60 | `correo` | `HEALTHCHECKS_PING_RD_SEMANA` | `null` |
  | `rd-informe` | `RD-informe` | `null` | `0 7 1 * *` | `America/Santiago` | 1500 | `correo` | `HEALTHCHECKS_PING_RD_INFORME` | `null` |

  En cada fila con `job`, `vault` es `healthchecks_` + `job`. El texto del archivo no calza (sin distinguir mayúsculas)
  con `http`, `hc-ping`, `pushover`, `emergency` ni un UUID. El caso de la Tanda 2 «C19 · un check por cron con su
  ventana» compara contra esta misma tabla (`ESPERADO`) y pasa.
  · **Verifica:** `scripts/producto/healthchecks.check.mjs` › «RF-37 · C1 · 30 min de gracia en vencer_senales, aviso por correo y watchdog de 19:30 a 21:00»
- **C2** · Dado `revisar(raiz)`, exportada de `healthchecks.check.mjs`, y una carpeta temporal con una copia de
  `infra/healthchecks/checks.json` del repo · Cuando se agrega una migración
  `supabase/migrations/0099_x.sql` con `select cron.schedule('refrescar_metricas', '0 6 1 * *', $$select public.refrescar_metricas()$$);`
  y se corre `revisar` · Entonces devuelve `[]`. Con la misma migración pero con el nombre `'refrescar_metricas_mes'`,
  devuelve exactamente 1 problema, que contiene `refrescar_metricas_mes`. Y `revisar` sobre el repositorio devuelve `[]`.
  · **Verifica:** `scripts/producto/healthchecks.check.mjs` › «RF-37 · C2 · el cron refrescar_metricas de RF-28 tiene su check»
- **C3** · Dado la rama con esta RF · Cuando se corren estos comandos · Entonces:
  - `node --test scripts/producto/healthchecks.check.mjs` termina con código 0, con los casos de la Tanda 2 «C19 · un
    check por cron con su ventana» y «C20 · ningún cron sin su check», y los de C1 y C2;
  - `pnpm test:hooks` termina con código 0 y `node scripts/producto/test-hooks.mjs --lista` imprime una línea con
    `scripts/producto/healthchecks.check.mjs`;
  - `grep -c "reintentar_notificaciones: 'P2'" scripts/producto/healthchecks.check.mjs` y
    `grep -c "'RD-despertador': 'P1'" scripts/producto/healthchecks.check.mjs` imprimen `1` cada uno (P1 y P2 siguen sin
    check).
  · **Verifica:** esos comandos, con esa salida.
- **C4** · Dado lo que ya cumple (§4.6 RF-37 P1, P2 y P4) · Cuando se corren estos comandos · Entonces:
  - `grep -c "conObservabilidad(" supabase/functions/redactar/index.ts` imprime `1`, y
    `grep -cE "crearRegistroJobs|registrar:" supabase/functions/redactar/index.ts` imprime `0` (P4: un solo registro);
  - `pnpm exec vitest run supabase/functions/_shared/observabilidad.test.ts` termina con código 0, con el caso
    «RF-37 · C9 · toda Edge Function lleva Sentry»;
  - `git diff --stat origin/dev...HEAD -- supabase/functions/_shared/observabilidad.ts supabase/functions/_shared/sentry.ts supabase/functions/_shared/jobs.ts supabase/migrations/0018_radar_observabilidad.sql n8n/workflows/pruebas/RD-despertador.json ':(exclude).fabrica'`
    no imprime nada;
  - `grep -lE "cron\.schedule\('reintentar_notificaciones'|function public\.reintentar_notificaciones" supabase/migrations/*.sql`
    imprime solo `supabase/migrations/0017_radar_notificaciones.sql` (P2: ninguna migración nueva le cambia el cron ni el
    registro).
  · **Verifica:** esos comandos, con esa salida. Antes de Vitest en la nube: `test -d node_modules || pnpm install --frozen-lockfile`.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: bajo** para esta RF: `infra/healthchecks/**` y `scripts/producto/*.check.mjs` no están en
  el contrato de riesgo ni en `riesgo.reglas_proyecto`. Subiría a medio si tocara `n8n/workflows/pruebas/**` con un cambio
  de firma, y a alto si tocara una migración, `n8n/workflows/prd/**` o `infra/n8n/prd/**` (nada de eso entra aquí). La
  tanda ya sale alta por otros bloques y nunca entra con auto-merge.
- **Escrituras irreversibles:** ninguna. No hay migración ni escritura a la base o al orquestador. Ningún test llama a
  healthchecks.io (RT-08).
- **Seguridad:** las URL de ping son secretas. Siguen fuera del inventario (C1: sin `http`, `hc-ping` ni UUID) y fuera de
  toda migración.
- **Pendientes del PR para Sergio** (fuera de la nube; el repo solo deja el inventario):
  1. En healthchecks.io, poner la gracia de `vencer-senales` en 30 minutos.
  2. Cambiar el cron del check `rd-watchdog` a `*/15 20 * * 1-5` (America/Santiago) cuando RF-31 cambie el horario del
     workflow. Con el horario de hoy, el check viejo también sirve.
  3. Dejar los seis checks avisando por correo (integración Email), sin Pushover ni alarma.
- **S1** · `aviso: "correo"` es el lugar del repo donde queda la respuesta P5 («avisa por correo, no con alarma»). El
  inventario ya es lo que Sergio usa para crear los checks (Tanda 2, `01-spec-RF-37.md` §3), y el canal se configura en
  healthchecks.io, no en el código. Fuente: Spec §4.6 RF-37 P5.
- **S2** · healthchecks.io acepta un solo cron por check, y el horario de §9.2 necesita tres expresiones. Se elige
  `*/15 20 * * 1-5`, porque sus disparos (20:00, 20:15, 20:30 y 20:45) son a la vez del horario de §9.2 y del de hoy
  (`*/15 19-21`). Un ping a las 19:30, 19:45 o 21:00 llega antes de lo esperado y healthchecks lo acepta. Después del
  último ping, el siguiente esperado es al otro día hábil a las 20:00. Así no hay aviso falso, y si el watchdog no corre
  en la noche, healthchecks avisa a las 20:10 (gracia 10). Fuente: Spec §9.2 fila `RD-watchdog`, §4.6 RF-31 P4, §4.3
  RF-37 «Listo cuando».
- **S3** · El nombre `refrescar_metricas` y `job = 'refrescar_metricas'` en `jobs_runs` los pone RF-28 (§4.6 RF-37 P3).
  Si su spec usa otro, C2 y el caso «C20» fallan en el bloque 4, e INT-1 arregla el choque (§4.7).

## 7. Preguntas abiertas
Ninguna. §4.6 RF-37 P1–P5 cubre todo; el cron del check del watchdog es técnico (S2).

## 8. Fuera de la Spec
- Una prueba que compare el cron de cada check con el schedule de su workflow o de su `cron.schedule`: evitaría otro aviso
  falso como el de `rd-watchdog`, pero la Spec no la pide. Va como mejora en los pendientes del PR.
- El ping de falla inmediata (`/fail`) y las reglas de alerta de Sentry siguen fuera, igual que en la Tanda 2.
