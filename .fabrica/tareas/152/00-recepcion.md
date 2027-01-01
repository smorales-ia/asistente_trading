# Recepción · Tanda C · Ajustes del Radar (#152)

- **Interfaz:** transversal (Tanda con llave `radar-tanda3-20261229`; los requisitos son de IF-02, Spec §4.7). Sin adjuntos.
- **Tipo / scope:** `feat` · `radar` (`interfaces[].scope` de IF-02; regla de scope de `reglas-proyecto`).
- **Modo:** tanda con llave (DF-107). Los IDs del documento van tal cual en la tabla; no se aplica la regla «RF que la Spec no tiene va a Dudas».

## Requisitos
Fuente: Spec §4.7 (líneas 647–701) y §4.6 (líneas 414–646), que manda sobre §4.7. Las RF del issue coinciden con el alcance de §4.7 (sin RF-22, RF-25, RF-35, RF-38, RF-39, que §4.7 deja «Fuera»).

| RF | Fila del mapa (§ de la definición) | Nota |
|---|---|---|
| RF-20 ⚠ | línea 372 (§4.3) · 672 (§4.7) | dos definiciones: leer ambas |
| RF-21 | 373 (§4.3) | §4.6 ×6 |
| RF-23 | 375 (§4.3) | §4.6 ×14 |
| RF-24 ⚠ | 376 (§4.3) · 675 (§4.7) | dos definiciones |
| RF-26 ⚠ | 378 (§4.3) · 673 (§4.7) | dos definiciones |
| RF-27 | 379 (§4.3) | §4.6 ×9 |
| RF-28 ⚠ | 380 (§4.3) · 678 (§4.7) | completa; RN-46 (línea 958, §5.7) |
| RF-29 ⚠ | 381 (§4.3) · 676 (§4.7) | dos definiciones |
| RF-30 ⚠ | 382 (§4.3) · 679 (§4.7) | paridad en dos partes |
| RF-31 | 383 (§4.3) | §4.6 ×19 |
| RF-32 | 384 (§4.3) | §4.6 ×10 |
| RF-33 ⚠ | 385 (§4.3) · 681 (§4.7) | dos definiciones |
| RF-34 ⚠ | 386 (§4.3) · 682 (§4.7) | dos definiciones |
| RF-36 ⚠ | 388 (§4.3) · 683 (§4.7) | dos definiciones |
| RF-37 | 389 (§4.3) | §4.6 ×7 |
| INT-1 | bloque de integración (§4.7, última fila), no es RF | |

Regla de la tanda (§4.7): solo la diferencia entre `dev` y §4.6 / §5.7 / §6.2–§6.4 / §7.6 / §8.3 / §9.2 / §12.3. Lo que ya cumple no se toca. Migraciones 0001–0022 no se editan; los cambios de esquema van desde la 0023. Ninguna regla de trading, parámetro pre-registrado ni criterio cambia.

## Bloques de la tanda
| k | Bloque | RF | Base |
|---|---|---|---|
| 1 | esquema y RPC | RF-20, RF-26 | sí |
| 2 | ingesta y detección | RF-21, RF-23 | sí |
| 3 | guardián, notificaciones y n8n | RF-24, RF-29, RF-31, RF-37 | no |
| 4 | informe mensual y regla de pausa | RF-28 | no |
| 5 | Pine y paridad | RF-30 | no |
| 6 | redactor y pantallas | RF-27, RF-32, RF-33, RF-34, RF-36 | no |
| 7 | integración | INT-1 | no |

## Archivos probables
| Ruta | Estado | Por qué |
|---|---|---|
| `supabase/migrations/0020_radar_riesgo_abierto.sql`, `0021_radar_sistema.sql`, `0022_radar_parametros.sql` | existe (no se editan) | esquema ya aplicado |
| `supabase/migrations/0023_*.sql` en adelante | a crear | cambios de esquema (RF-20, RF-26, RF-37, RF-28, RF-29) |
| `supabase/functions/ingest/index.ts` | existe | contrato del aviso (RF-21) |
| `supabase/functions/detectar/index.ts` | existe | RF-23, latido, vigencia BTC 4h |
| `supabase/functions/guardian/index.ts` | existe | RF-24 |
| `supabase/functions/redactar/index.ts` | existe | RF-27 |
| `packages/radar-core/src/radar/detectar.ts` | existe | RF-23 (núcleo) |
| `packages/radar-core/src/motor/guardian.ts`, `motor/cierre.ts`, `motor/vetos.ts` | existen | RF-24, RF-26, veto macro RN-34 |
| `packages/radar-core/src/redactor/explicacion.ts` | existe | RF-27 |
| `pine/e5_radar.pine` | existe | RF-30 (solo si §4.6 lo pide) · riesgo alto |
| `scripts/n8n/{semana,watchdog,error,notificar,informe}.mjs` y `*.test.mjs` | existen | RF-31, RF-28, RF-37 |
| `n8n/workflows/pruebas/RD-{semana,watchdog,error,notificar,informe}.json` | existen | RF-31, RF-28 |
| `n8n/workflows/prd/RD-*.json` | existen (derivados) | se regeneran con `derivar-prd.mjs` · riesgo alto |
| `apps/dashboard/app/radar/{page,posiciones/page,journal/page,metricas/page,parametros/page,sistema/page}.tsx` | existen | RF-32, RF-33, RF-34, RF-36 |
| Gate de los tests de `scripts/n8n` (RF-31, RF-37) | ruta por confirmar | si toca `.github/` o `factory.config.json`, lo abre la llave o queda anotado |

## Riesgo previsible
- **Alto:** `supabase/migrations/**` (RF-20, RF-26, RF-28, RF-29, RF-37), `supabase/functions/ingest/**` (RF-21), `pine/e5_radar.pine` (RF-30), `n8n/workflows/prd/**` e derivados.
- **Medio:** `supabase/functions/detectar/**`, `guardian/**`, `redactar/**` (capa de cálculo), `scripts/n8n/*.mjs`, `packages/radar-core/**` (motor, por cambio de transición).
- **Candado:** si el gate de `scripts/n8n` pide tocar `.github/**` o `factory.config.json`, queda fuera de la llave (núcleo) y lo anota el constructor. Nadie lo rodea.

## Pedidos hermanos
| #N o «sin número» | qué se le deja | cita |
|---|---|---|
| sin número | RF-22, RF-25, RF-35, RF-38 y RF-39: fuera de esta tanda, sin cambios pedidos. Si aparece una diferencia con §4.6 se anota en pendientes del PR. | Spec §4.7 «Alcance» (línea 658) |

No hay alcance sin dueño: §4.7 fija el destino y los pendientes.

## Dudas
- RF-35 aparece ×12 en §4.6 pero no está en la guía de §4.7 ni en el alcance. Se anota en pendientes del PR; si la spec encuentra diferencia, no se construye.
- Los números de RN-46 (umbral de pausa 3 %–8 %) ya están en §4.6 y en el issue. No es decisión nueva.
- Los pendientes de §4.6 («escalar la vara por la raíz de las operaciones») no se construyen: van como pendiente del PR.

Sin `BLOQUEADO`: el issue y la Spec cubren el alcance.
