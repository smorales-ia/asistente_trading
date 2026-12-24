# Recepción · tarea 133 · Tanda: Radar de Oportunidades en vivo (IF-02)

**Interfaz:** IF-02 (Dashboard del Radar) · scope `radar` · **Tipo:** `feat`

Pedido en modo tanda (fase «solo specs» y luego bloques). Los requisitos son RF-20 a RF-39 de la Spec §4 (solo tras la Puerta 1, ya aprobada el 24-dic-2026, Spec §3.6). Sin etiqueta de llave de tanda en la cabecera del issue: es una tanda normal.

## Requisitos

| Requisito | Fila del mapa | Qué pide (resumen) |
|---|---|---|
| RF-20 | línea 359 (§4.3) | Esquema del radar (§6.3): eventos_webhook, senales, posiciones… |
| RF-21 | línea 360 (§4.3) | Edge Function `ingest` (verify_jwt=false), valida `k` |
| RF-22 | línea 361 (§4.3) | Trigger after insert en eventos_webhook que llama a detectar |
| RF-23 | línea 362 (§4.3) | Edge Function `detectar` con radar-core |
| RF-24 | línea 363 (§4.3) | Edge Function `guardian` (pg_cron 17:10 NY) |
| RF-25 | línea 364 (§4.3) | RPC `decidir_senal` |
| RF-26 | línea 365 (§4.3) | RPC `cerrar_posicion` |
| RF-27 | línea 366 (§4.3) | Edge Function `redactar` con Claude (RN-40: Claude no cambia números) |
| RF-28 | línea 367 (§4.3) | Informe mensual: vista materializada `metricas_mensuales` |
| RF-29 | línea 368 (§4.3) | Cola `notificaciones` |
| RF-30 | línea 369 (§4.3) | Pine v6 `pine/<estrategia>_radar.pine` (mapa: ⚠ en la fila) |
| RF-31 | línea 370 (§4.3) | Workflows n8n RD-semana, RD-watchdog, RD-error, RD-notificar, RD-informe |
| RF-32 | línea 371 (§4.3) | IF-02 · Señales (`/radar`) |
| RF-33 | línea 372 (§4.3) | IF-02 · Posiciones (`/radar/posiciones`) |
| RF-34 | línea 373 (§4.3) | IF-02 · Journal y métricas |
| RF-35 | línea 374 (§4.3) | IF-02 · Sistema (`/radar/sistema`) |
| RF-36 | línea 375 (§4.3) | IF-02 · Parámetros (`/radar/parametros`) |
| RF-37 | línea 376 (§4.3) | Observabilidad: jobs_runs en cada cron y Edge Function |
| RF-38 | línea 377 (§4.3) | Simulador `scripts/tv-sim.ts` |
| RF-39 | línea 378 (§4.3) | Supabase por Actions (`supabase-deploy.yml`) (mapa: marca en la fila) |
| INT-1 | Spec §4.5, fila 10 | Bloque de integración (no es una RF) |

Reglas que aplican: Spec §1.5 (la UI solo muestra; la base decide; n8n solo transporta; Claude no cambia números), RN-40, RN-43 (E5, §5.2 y §5.7), D-12 (la fábrica construye IF-02 directo, supuesto vigente desde v1.2.9), ADR-016 (Tanda 2 con E5), skills `reglas-proyecto`, `plataforma-datos`, `plataforma-automatizacion`, `stack-app`.

## Bloques de la tanda

| k | Bloque | RF | Base |
|---|---|---|---|
| 1 | esquema del radar, RLS, RPC y Realtime | RF-20, RF-25, RF-26 | sí |
| 2 | ingesta y detección | RF-21, RF-22, RF-23, RF-38 | sí |
| 3 | guardián de reglas duras | RF-24 | no |
| 4 | notificaciones y n8n: notificar, watchdog, error | RF-29, RF-31, RF-37 | no |
| 5 | informe mensual y vista de métricas | RF-28 | no |
| 6 | Pine v6 y paridad | RF-30 | no |
| 7 | Claude redactor y set de evaluación | RF-27 | no |
| 8 | IF-02: señales, posiciones, journal, sistema, parámetros | RF-32, RF-33, RF-34, RF-35, RF-36 | no |
| 9 | despliegue a prd por Actions | RF-39 | no |
| 10 | integración | INT-1 | no |

Nota: el §4.5 de la Spec reparte RF-31 (bloques 4 y 5) y RF-36 (bloques 1 y 8) entre dos bloques. La regla de la tanda pide una RF por un solo bloque, así que RF-31 va entera al bloque 4 y RF-36 entera al bloque 8. Ver Dudas.

Cubren las 20 RF de §4.5 (3+4+1+3+1+1+1+5+1 = 20).

## Archivos probables

| Ruta | Estado | Por qué |
|---|---|---|
| `supabase/migrations/0012_*.sql` (nueva) | a crear | Esquema del radar (RF-20). Las migraciones llegan hasta la 0011. Riesgo alto. |
| `supabase/tests/0012_*.test.sql` (nuevo) | a crear | pgTAP por tabla y RPC (skill `plataforma-datos`) |
| `supabase/functions/ingest/`, `detectar/`, `guardian/`, `redactar/` | a crear (la carpeta `supabase/functions` no existe) | RF-21, 23, 24, 27. `ingest` es riesgo alto. |
| `packages/radar-core/src/motor/` (`simular.ts`, `vetos.ts`, `gestion.ts`, `tamano.ts`, `escalera.ts`, `portafolio.ts`) | existe | Reutilizar. Sin copias (RT-01, RNF-01). |
| `packages/radar-core/src/estrategias/e5.ts` | existe | Estrategia aprobada (RN-43) |
| `packages/radar-core/fixtures/e5/` | NO existe | RF-14 pendiente (ADR-016): lo generan Sergio o Actions, nunca la nube |
| `apps/dashboard/app/radar/**` | a crear (hoy solo existen `backtest/` y `entrar/`) | RF-32 a RF-36. Pantalla: revisor-ui, revisor-ux. |
| `pine/<estrategia>_radar.pine` | a crear (`pine/` no existe) | RF-30. Riesgo alto. |
| `scripts/tv-sim.ts` | a crear | RF-38 |
| `scripts/n8n/` | a crear | Bloque puro de cada nodo Code (skill `plataforma-automatizacion`) |
| `n8n/workflows/pruebas/*.json` | parcial (existe `RD-despertador.json`) | RF-31. Riesgo bajo; el derivado `prd/` es alto. |
| `.github/workflows/supabase-deploy.yml` | existe | RF-39 si la spec lo cambia. **Ruta que ningún agente puede escribir (candado, `.github/**`).** |

## Riesgo previsible

- **Alto:** `supabase/migrations/**` (RF-20, RF-22), `supabase/functions/ingest/**` (entrada del webhook), `pine/**` (RF-30), `n8n/workflows/prd/**` e `infra/n8n/prd/**` si se derivan (RF-39, RF-31).
- **Medio:** RPC o trigger que cambia una transición de `senales` o `posiciones` (RF-25, RF-26, RF-24); la capa de servidor (`app/api/**`), si aparece.
- **Candado (quedará BLOQUEADO más adelante si la spec lo pide):** `.github/**` (RF-39 toca `supabase-deploy.yml`). Sin llave de tanda, ningún agente lo escribe. Lo que niegue el candado no se rodea.
- **Riesgo de datos:** RF-14 (fixtures E5) no está en el repo. Los bloques 2 y 6 lo necesitan para probar.

## Pedidos hermanos

| #N o «sin número» | Qué se le deja | Cita |
|---|---|---|
| sin número | D-14 (costo real de OANDA), D-15 (universo ampliado), D-16 (E6) | ADR-016 §Decisión 2–4: son de Sergio y no están en este issue |

No se deja nada de la Spec §4 a «otro pedido». D-02 y D-13 son condiciones en vivo (`eurusd.activo_v1 = false`, BTC solo en papel) y no bloquean la construcción (Spec §3.6, §15).

## Dudas

1. **Fixtures E5 (RF-14).** `packages/radar-core/fixtures/e5/` no existe. ADR-016 dice que es una tarea propia que corre Sergio en Actions o en el PC. Los bloques 2 y 6 quedan sin fixture hasta que eso pase. Propuesta: avanzar con los bloques 1, 3, 4, 5, 7, 8 y 9, y los tests de 2 y 6 con fixtures pendientes. Sergio decide si lo corre antes.
2. **RF-31 y RF-36 repartidas en el §4.5.** Propuesta: RF-31 entera en el bloque 4 y RF-36 entera en el bloque 8 (una RF por bloque). Si `<responsable>` prefiere partirlas, lo dice en la fase de specs.
3. **n8n no instalado (Fase 0).** RF-31 necesita la instancia `radar-n8n-pruebas`. La Spec §9.2 autoriza los cinco workflows de RF-31, así que no hace falta OK adicional. Confirmar que la instancia exista antes del bloque 4.
4. **RF-30 (⚠ en el mapa).** La fila del mapa trae una marca de ⚠. Lee ambas definiciones antes de construir.
5. **D-02 y D-13.** `eurusd.activo_v1 = false` y BTC 4h solo en papel. Son condiciones en vivo, no bloqueos. Los fija la spec (Spec §3.6), no el redactor.

## Adjuntos

No hay adjuntos en esta tarea (no existe `adjuntos/INDICE.md`).
