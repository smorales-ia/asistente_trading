# Pruebas · tarea 152 · bloque 6/7 «redactor y pantallas» (RF-27, RF-32, RF-33, RF-34, RF-36)

Estado: ROJO confirmado. Fallan 43 casos y un archivo entero (módulo que la spec crea), todos por lo que todavía no existe.

Rutas sin prefijo: `apps/dashboard/`.

## Cn → test

### RF-27 (verde de entrada: premisa medida en spec §2 y §6)

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1 | `packages/radar-core/src/redactor/explicacion-ajustes.test.ts` | «RF-27 · C1 · …» | pasa de entrada |
| C2 | ídem | «RF-27 · C2 · …» | pasa de entrada |
| C3 | `supabase/functions/redactar/redactar-ajustes.test.ts` | «RF-27 · C3 · …» | pasa de entrada |

### RF-32

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1 | `components/radar/tarjeta-senal.test.tsx` | «RF-32 · C1 · …» | `'🟢 SEÑAL · ORO (XAU/USD) · largo'` en vez de `… ORO · largo` |
| C2 | ídem | «RF-32 · C2 · …» | sin `Tamaño 6 pasos (0,6 oz)` |
| C3 | ídem | «RF-32 · C3 · precios con el formato del correo» | pasa de entrada (la tarjeta ya coincide) |
| C3 | `lib/formato.test.ts` | «RF-32 · C3 · precio es numero de las plantillas» | `0.95 con 1: expected '1,0' to be '0,9'` |
| C4 | `tarjeta-senal.test.tsx` | «RF-32 · C4 · …» | sin `✓ Sin posición abierta en el activo ok` |
| C5 | ídem | «RF-32 · C5 · …» | no hay sección `Incoherencias` |
| C6 | ídem | «RF-32 · C6 · …» | falla el gemelo de presencia: no hay `aria-label="Incoherencias"` |
| C7 | `components/radar/grafico-tradingview.test.tsx` | «RF-32 · C7 · …» | `symbol` no es `BINANCE:BTCUSDT` |
| C8 | `tarjeta-senal.test.tsx` | «RF-32 · C8 · …» | props sin `broker` |
| C9 | `lib/radar/senales.test.ts` | «RF-32 · C9 · …» | `select` sin `paso_unidad` |
| C10 | `lib/radar/posiciones.test.ts` | «RF-32 · C10 · …» | `broker` `[undefined, undefined]` |
| C10 | `components/radar/tabla-posiciones.test.tsx` (nuevo) | «RF-32 · C10 · …» | el gráfico no recibe `broker` |
| C11 | `app/auth/confirmar/route.test.ts` | «RF-32 · C11 · …» | `location` termina en `/backtest` |
| C12 | `components/radar/navegacion-radar.test.tsx` (nuevo) | «RF-32 · C12 · …» | no hay enlace fuera del `<nav>` |
| C13 | `components/backtest/navegacion-backtest.test.tsx` (nuevo) | «RF-32 · C13 · …» | ídem |

### RF-33

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1 | `lib/radar/posiciones.test.ts` | «Tanda 3 · RF-33 · C1 · …» | `financiacion_r` indefinida |
| C2 | ídem | «Tanda 3 · RF-33 · C2 · …» | `ok: true` con error en `evaluaciones_guardian` |
| C3 | `app/radar/posiciones/page.test.tsx` | «Tanda 3 · RF-33 · C3 · …» | encabezado `Financiación (R)` |
| C4 | ídem | «Tanda 3 · RF-33 · C4 · …» | texto viejo de la regla BE |
| C5 | ídem | «Tanda 3 · RF-33 · C5 · …» | solo hay `Cerré` |
| C6, C7 | `components/radar/formulario-mover-stop.test.tsx` (nuevo) | «Tanda 3 · RF-33 · C6/C7 · …» | `Cannot find module …/formulario-mover-stop.tsx` |
| C8–C10 | `app/radar/posiciones/acciones.test.ts` | «Tanda 3 · RF-33 · C8/C9/C10 · …» | `mover is not a function` (falta `moverStop`) |
| C11 | `components/radar/formulario-cierre.test.tsx` | «Tanda 3 · RF-33 · C11 · …» | falta `no_llenada` |
| C12 | ídem | «Tanda 3 · RF-33 · C12 · …» | `precio` no queda `disabled` |
| C13 | `acciones.test.ts` | «Tanda 3 · RF-33 · C13 · …» | devuelve error con precio y swap vacíos |

### RF-34

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1 | `lib/radar/journal.test.ts` | «RF-34 · C1 · …» | encabezado de 4 columnas |
| C2 | `app/radar/journal/contador.csv/route.test.ts` | «RF-34 · C2 · …» | no hay `neq motivo_cierre` |
| C3 | `lib/radar/metricas.test.ts` | «RF-34 · C3 · …» | `textoCaida is not a function` |
| C4 | ídem | «RF-34 · C4 · …» | `textoPropuesta is not a function` |
| C5 | `app/radar/metricas/page.test.tsx` | «RF-34 · C5 · …» | 8 encabezados en vez de 11 |
| C6 | ídem | «RF-34 · C6 · …» | pasa de entrada (lo que ya cumple sigue) |

### RF-36

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C8 | `app/radar/parametros/acciones.test.ts` | «RF-36 · C8 · …» | mensaje canónico en vez de «Ya publicaste…» |
| C9 | ídem | «C20 · camino de error con el mensaje canónico» | pasa de entrada |
| C10 | ídem | «RF-36 · C10 · …» | canónico en vez del error de formato |
| C11 | `components/radar/formulario-parametros.test.tsx` | «C17 · diff en vivo del borrador» | sin «El borrador tiene un error de formato…» |
| C12 | ídem | «RF-36 · C12 · …» | pasa de entrada |
| C13 | ídem | «RF-36 · C13 · …» | el campo no tiene `required` |

## Casos anteriores ajustados (cambian solo por lo que la spec cambia)

En rojo ahora: tarjeta «C5» y «C6», journal «C7», CSV «C9», cierre «C17», posiciones «C7», «C9» y «C21», métricas
«C12», parámetros «C17». `grafico-tradingview.test.tsx` se rehízo con la firma nueva: «C19» y «C20» quedaron dentro
de «RF-32 · C7».

Cambiados pero en verde: los literales «ORO» de `app/radar/page.test.tsx` y `components/radar/senales-en-vivo.test.tsx`.
Pasan hoy porque la plantilla de la explicación ya escribe «ORO»: no prueban la cabecera. La cabecera la prueba
«RF-32 · C1».

## Corrida

```
pnpm --filter dashboard exec vitest run components/radar lib app/radar app/auth components/backtest
```
19 archivos fallidos y 23 pasados (42); 43 casos fallidos y 95 pasados (138).

```
pnpm exec vitest run packages/radar-core/src/redactor/explicacion-ajustes.test.ts supabase/functions/redactar/redactar-ajustes.test.ts
```
2 archivos y 3 casos pasados.

`pnpm typecheck`: un solo error, `formulario-mover-stop.test.tsx(12,42): TS2307 Cannot find module
'./formulario-mover-stop.tsx'` (se va cuando el constructor crea el componente). `radar-core` y `backtest` sin errores.

## Contratos que fijan los tests

- `GraficoTradingView({ simbolo, broker, timeframe? })`, `configGrafico(simbolo, broker, timeframe?)`,
  `configuracionGrafico(simbolo, broker)`; el archivo no puede contener el texto `OANDA`, ni en comentarios.
- `VistaFormularioMoverStop({ posicionId, pendiente, estado })`; `estado.estado` = `inicial` | `ok` | `error` | `rechazado`.
- `VistaFormularioCierre` acepta la prop opcional `motivo`; `FormularioCierre` la pasa con `useState`.
- `moverStop(previo, formData)` en `app/radar/posiciones/acciones.ts`.
- `leerPosiciones` lee `activos` con `select('id, broker')` y `evaluaciones_guardian` con `.in('posicion_id', ids)`.
- La sección «Incoherencias» es `<section aria-label="Incoherencias">`, con `text-semaforo-ambar` en la sección o la lista.

## Sin test de vitest

| Cn | Motivo | Verificación |
|---|---|---|
| RF-27 · C4, C5 | texto de configuración y búsquedas | los `grep` de la spec |
| RF-27 · C6; RF-32 · C14; RF-33 · C14; RF-34 · C7 | diff y suite completa | los comandos de cada criterio |
| RF-36 · C1–C5 | pgTAP; el candado del probador no abre `supabase/tests/` (spec S6) | los escribe el constructor; job `pgtap` |
| RF-36 · C6, C7, C14, C15 | pgTAP, diff y `grep` | los comandos de cada criterio |
| RF-36 · C16 | suite completa | `pnpm --filter dashboard test` y el `git diff` de la spec |

## Candado

- `packages/radar-core/src/redactor/explicacion-ajustes.test.ts`
- `supabase/functions/redactar/redactar-ajustes.test.ts`
- `apps/dashboard/app/auth/confirmar/route.test.ts`
- `apps/dashboard/app/radar/journal/contador.csv/route.test.ts`
- `apps/dashboard/app/radar/metricas/page.test.tsx`
- `apps/dashboard/app/radar/page.test.tsx`
- `apps/dashboard/app/radar/parametros/acciones.test.ts`
- `apps/dashboard/app/radar/posiciones/acciones.test.ts`
- `apps/dashboard/app/radar/posiciones/page.test.tsx`
- `apps/dashboard/components/backtest/navegacion-backtest.test.tsx`
- `apps/dashboard/components/radar/formulario-cierre.test.tsx`
- `apps/dashboard/components/radar/formulario-mover-stop.test.tsx`
- `apps/dashboard/components/radar/formulario-parametros.test.tsx`
- `apps/dashboard/components/radar/grafico-tradingview.test.tsx`
- `apps/dashboard/components/radar/navegacion-radar.test.tsx`
- `apps/dashboard/components/radar/senales-en-vivo.test.tsx`
- `apps/dashboard/components/radar/tabla-posiciones.test.tsx`
- `apps/dashboard/components/radar/tarjeta-senal.test.tsx`
- `apps/dashboard/lib/formato.test.ts`
- `apps/dashboard/lib/radar/journal.test.ts`
- `apps/dashboard/lib/radar/metricas.test.ts`
- `apps/dashboard/lib/radar/posiciones.test.ts`
- `apps/dashboard/lib/radar/senales.test.ts`

## Vuelta 2 · pendientes del aprobador (solo tests)

Los dos cambios ajustan el dato o la forma del test; ninguna afirmación cambia de sentido. No hay rojo que confirmar: el
código ya cumple la Spec y los dos fallos eran de los tests.

| Pendiente | Cn | Archivo de test | Cambio | Antes fallaba con |
|---|---|---|---|---|
| 1 | RF-32 · C14 · RF-33 · C14 | `apps/dashboard/app/radar/posiciones/page.test.tsx` | filas A y B con `broker: 'OANDA'`, C con `broker: 'BINANCE'` | «C21»: ningún gráfico (`null`) en vez de 3 |
| 2 | RF-36 · C15 | `apps/dashboard/components/radar/formulario-parametros.test.tsx` | el texto viejo de la aserción negativa se arma con `join('')` | el tercer `grep` de C15 imprimía esa línea |

Comandos y resumen:
- `pnpm --filter dashboard exec vitest run app/radar/posiciones/page.test.tsx components/radar/tabla-posiciones.test.tsx components/radar/formulario-parametros.test.tsx`: 3 archivos y 14 casos pasados, 0 fallidos.
- `pnpm --filter dashboard test`: 53 archivos y 179 casos pasados, 0 fallidos.
- `pnpm typecheck`: sin errores.
- `grep -rnF --exclude-dir=node_modules --exclude-dir=.next --include=*.ts --include=*.tsx "El borrador no es un JSON válido." apps/dashboard`: sin salida.

Candado: los dos archivos ya estaban en la lista.
