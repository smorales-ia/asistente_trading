# Recepción · issue #132 · Tanda 2 · Radar de Oportunidades en vivo (IF-02)

Interfaz: `IF-02` (Dashboard del Radar) con dependencias transversales (núcleo `radar-core`, Supabase, n8n, Pine, fábrica).
Tipo: `feat` · Scope: `radar` (`interfaces[].scope` de IF-02; lo mismo para lo transversal).

Pedido: tanda de 20 RF (RF-20…RF-39) de la Spec §4.3, construida por bloques según §4.5. Es una de las dos tandas que la
Spec §16.4 permite en un solo PR (Puerta 1 pasada el 24-dic-2026, §3.6). Estrategia aprobada: E5 (RN-43).
Modo tanda: fase «solo specs» primero, después construcción por bloques.

## Requisitos

Todos de la Spec, sección §4.3 (líneas 355–379) salvo donde se indica. Mapa: `docs/brain/spec-mapa.md`.

| ID | Línea (Spec) | Resumen |
|---|---|---|
| RF-20 | 359 (§4.3) | Esquema del radar (§6.3), RLS, RPC security definer, Realtime privado |
| RF-21 | 360 (§4.3) | Edge Function `ingest` (webhook TradingView, `verify_jwt=false`) |
| RF-22 | 361 (§4.3) | Trigger `after insert` en `eventos_webhook` → `detectar` por pg_net |
| RF-23 | 362 (§4.3) | Edge Function `detectar` con radar-core y validaciones RN-34..RN-39 |
| RF-24 | 363 (§4.3) | Edge Function `guardian` (pg_cron 17:10 NY), reglas duras RN-32 |
| RF-25 | 364 (§4.3) | RPC `decidir_senal` (ejecutada/ignorada, límite de posiciones) |
| RF-26 | 365 (§4.3) | RPC `cerrar_posicion` y cálculo de R real en radar-core |
| RF-27 | 366 (§4.3) | Edge Function `redactar` con Claude (RN-40, sin cambiar números) |
| RF-28 | 367 (§4.3) | Informe mensual, vista `metricas_mensuales`, regla de pausa RN-43 |
| RF-29 | 368 (§4.3) | Cola `notificaciones` y aviso firmado a n8n `RD-notificar` |
| RF-30 | 369 (§4.3) | Pine v6 `pine/<estrategia>_radar.pine` y paridad con fixtures |
| RF-31 | 370 (§4.3) | Workflows n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`, `RD-informe` (pruebas/) |
| RF-32 | 371 (§4.3) | IF-02 · Señales (`/radar`) |
| RF-33 | 372 (§4.3) | IF-02 · Posiciones (`/radar/posiciones`) |
| RF-34 | 373 (§4.3) | IF-02 · Journal y métricas (`/radar/journal`, `/radar/metricas`) |
| RF-35 | 374 (§4.3) | IF-02 · Sistema (`/radar/sistema`) |
| RF-36 | 375 (§4.3) | IF-02 · Parámetros (`/radar/parametros`) |
| RF-37 | 376 (§4.3) | Observabilidad: `jobs_runs`, healthchecks.io, Sentry |
| RF-38 | 377 (§4.3) | Simulador `scripts/tv-sim.ts` |
| RF-39 | 378 (§4.3) | Despliegue Supabase por Actions (`supabase-deploy.yml`) |

Otras referencias que la tanda cita: §4.1–§4.2 (flujos A–E, 345–354) · §4.4 (interfaz, 380–385) · §8.1 y §8.3 (pantallas
IF-02, 836–863; §8.4 v0, 864, **no aplica** por el supuesto de D-12) · RN-32, RN-34, RN-39, RN-40, RN-43 (⚠, ver Dudas) ·
RNF-07 (UTC y hora de Chile, línea 945) · RNF-10 (semáforo con texto, línea 948) · RT-12 (línea 969).

## Bloques de la tanda

| k | Bloque | RF | Base |
|---|---|---|---|
| 1 | esquema del radar, RLS, RPC, Realtime | RF-20, RF-25, RF-26 | sí |
| 2 | ingesta y detección | RF-21, RF-22, RF-23, RF-38 | sí |
| 3 | guardián de reglas duras | RF-24 | no |
| 4 | notificaciones y n8n: notificar, watchdog, error | RF-29, RF-31, RF-37 | no |
| 5 | informe mensual y regla de pausa | RF-28 | no |
| 6 | Pine v6 y paridad | RF-30 | no |
| 7 | Claude redactor y set de evaluación | RF-27 | no |
| 8 | IF-02: señales, posiciones, journal, sistema, parámetros | RF-32, RF-33, RF-34, RF-35, RF-36 | no |
| 9 | despliegue a prd por Actions | RF-39 | no |
| 10 | integración | INT-1 | no |

Cada RF va en un solo bloque. Frente a la tabla §4.5 de la Spec (que parte RF-31 entre los bloques 4 y 5 y reparte
RF-36 entre los bloques 1 y 8), aquí RF-31 entero va al bloque 4 (sus cinco workflows se construyen juntos) y RF-36
entero va al bloque 8 (pantalla y su RPC `nueva_version_parametros`, que el bloque 8 construye con la pantalla). Ver Dudas 9.

## Archivos probables

| Ruta | Estado | Por qué |
|---|---|---|
| `packages/radar-core/src/motor/simular.ts`, `motor/vetos.ts`, `motor/tamano.ts`, `motor/gestion.ts`, `motor/escalera.ts`, `motor/portafolio.ts` | existe | RF-23, RF-26: reutilizar, no reescribir (CLAUDE.md, skill stack-app) |
| `packages/radar-core/src/estrategias/e5.ts` | existe | E5 aprobada (RN-43) |
| `packages/radar-core/src/mod.ts` | existe | exportar lo nuevo del motor en vivo |
| `supabase/migrations/0001…0011*.sql` | existe | base de Tanda 1; las nuevas van después (0012 en adelante) |
| `supabase/migrations/00NN_radar_*.sql` (esquema, RPC, triggers, Realtime) | a crear | RF-20, RF-22, RF-25, RF-26, RF-36 · riesgo alto |
| `supabase/tests/00NN_radar*.test.sql` (pgTAP) | a crear | RF-20, RF-25 |
| `supabase/functions/ingest/`, `detectar/`, `guardian/`, `redactar/`, `semana/` | a crear (no existe `supabase/functions/`) | RF-21, RF-23, RF-24, RF-27 · `ingest` riesgo alto |
| `pine/<estrategia>_radar.pine` | a crear (no existe `pine/`) | RF-30 · riesgo alto |
| `scripts/tv-sim.ts` | a crear | RF-38 |
| `scripts/producto/` o `scripts/radar/` (paridad `pnpm radar paridad`) | a crear | RF-30 |
| `n8n/workflows/pruebas/RD-semana.json`, `RD-watchdog.json`, `RD-error.json`, `RD-notificar.json`, `RD-informe.json` | a crear (hoy solo existe `RD-despertador.json`, que no está en RF-31) | RF-31 · `scripts/n8n/*.mjs` con test |
| `apps/dashboard/app/radar/**`, `apps/dashboard/components/radar/**`, `apps/dashboard/lib/radar/**` | a crear | RF-32…RF-36 |
| `packages/radar-core/fixtures/e5/` | a crear **fuera de la nube** (RT-12) | RF-23 necesita los 20 fixtures de E5 · ver Dudas |
| `.github/workflows/supabase-deploy.yml` | a crear | RF-39 · **candado: ningún agente escribe `.github/`** · ver Riesgo |
| `scripts/n8n/*.mjs` | a crear | bloque puro de cada nodo Code (RF-31) |

## Riesgo previsible

- **Alto** (contrato de riesgo y skills de proyecto): `supabase/migrations/**` (RF-20, RF-22, RF-25, RF-26, RF-36 · una RPC
  o trigger que cambia transiciones de `senales`/`posiciones` ya es medio como mínimo) · `supabase/functions/ingest/**`
  (RF-21, entrada del webhook) · `pine/**` (RF-30) · `n8n/workflows/prd/**` e `infra/n8n/prd/**` si llegan (hoy no tocados) ·
  `scripts/n8n/aplicar.mjs` y `derivar-prd.mjs` si se crean (al menos medio).
- **Medio:** `app/api/**` si hay Route Handlers (la skill dice que no los hay con lógica) · `supabase/functions/*` que cambian
  la firma de un webhook (RF-21, RF-29) · `scripts/n8n/*.mjs` sin test.
- **Candado (ruta que ningún agente escribe):** RF-39 pide `.github/workflows/supabase-deploy.yml`. Referencia §Candado
  por agente: `.github/**` no se escribe. **La tarea quedará BLOQUEADA en la etapa de construcción salvo que el
  responsable lo haga o la llave de tanda lo abra** (no hay llave en este pedido). Lo demás de RF-39 (`supabase db lint`,
  `deno check`) se puede escribir fuera de `.github/`.
- Tocar `packages/radar-core` (núcleo) sin tests de propiedades (sin mirar el futuro, costos no negativos) es hallazgo alto.
- Riesgo de escritura a prd: RF-39 y RF-31 (`prd/` derivado) no pueden tocar prd desde tests ni scripts (RT-08).

## Pedidos hermanos

Ninguno. Los 20 RF son de esta tanda. Lo que el pedido nombra como condicionado (D-02, D-13, D-12) son pendientes de §15,
no pedidos de otro número.

| #N o «sin número» | qué se le deja | cita |
|---|---|---|
| — | — | — |

## Dudas

1. **RN-43 tiene dos definiciones** (⚠ en el mapa): §5.2 (línea 513) y §5.7 (línea 650), con referencias a 1108–1111.
   La construcción debe usar la de §5.2 y la de §5.7 cuando chocan. Lo anoto para el redactor; no es bloqueo si las dos
   coinciden en el texto.
2. **Fixtures de E5** (`packages/radar-core/fixtures/e5/`) no existen. RF-23 exige que 20 fixtures produzcan la misma entrada,
   stop, objetivo y tamaño que el backtest (tolerancia 1e-6). Los fixtures se generan en Actions o en el PC (RF-14, RT-12). La
   tanda no los puede crear en la nube. El redactor debe dejar esa dependencia escrita en «Alcance NO» o en un criterio que
   se cierre fuera de la nube.
3. **D-02 (EUR/USD):** la combinación E5·EUR/USD·1d va con `eurusd.activo_v1 = false` hasta confirmar el tamaño en demo
   (Spec §3.6). El pedido dice «activas … EUR/USD 1d (condicionada por D-02)»: se construye con el flag en `false` y el
   redactor lo escribe así. Si Sergio quiere activarla antes, es su decisión.
4. **D-13 (BTC 4h):** el pedido y Spec §15 dicen: se construye como las demás y se vigila **solo en papel**, sin capital real
   hasta definir exchange (RT-11). No bloquea; el redactor debe escribir que no pasa a capital real.
5. **D-12 (v0 o fábrica directa):** el pedido dice «sin v0 (D-12, supuesto de la v1.2.9)», y la Spec §15 D-12 lo confirma
   como supuesto vigente. Se construye desde §8.1 y §8.3. Sergio puede cambiarlo en el issue.
   Choca con §8.4 (procedimiento v0 para IF-02): según la skill, manda el supuesto de D-12 y lo reporto aquí.
6. **RF-31 con `RD-despertador.json`:** existe un workflow de pruebas que no está en la lista de RF-31. No lo toco.
7. **Sin datos de clientes ni adjuntos** en el pedido; no hay `adjuntos/INDICE.md` que leer.
8. **Partición:** 20 RF en un issue. Es la tanda permitida por Spec §16.4 (una sola por PR), no una violación.
9. **Bloques frente a Spec §4.5:** la Spec reparte RF-31 (bloques 4 y 5) y RF-36 (bloques 1 y 8). Se corrige aquí porque
   cada requisito va en un solo bloque (rechazo de la tabla). Si Sergio prefiere el reparto de la Spec, la Spec se
   corrige primero; mientras, manda la tabla de este documento.

## Pendiente para el redactor

- Respetar el orden de la tabla de bloques de este documento (1 a 10). El bloque 9 (RF-39) necesita decisión de `<responsable>` sobre `.github/`.
- No definir indicadores ni motor nuevos: reutilizar `radar-core`.
- Mensaje canónico en errores de red/Supabase/n8n (skill reglas-proyecto); Regla D en todo botón que escriba (RF-25, RF-32,
  RF-33, RF-35 «Reintentar», RF-36).
- Semáforo con texto o icono (RNF-10); hora de Chile y UTC (RNF-07).
