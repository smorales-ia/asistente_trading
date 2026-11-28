# Pruebas en rojo · tarea 7 · bloque 9/9 · INT-1 (integración de la Tanda 1)

## Contrato que fijan los tests (la spec no nombra las funciones)
- `apps/dashboard/app/backtest/layout.tsx`: `export default async function Layout({ children })`. Llama `exigirSesion()` y pinta `<nav aria-label="Consola de Backtest">` con 4 enlaces (Corridas, Estrategias y combinaciones, Pre-registro, Datos) y después `children`. Sin `"use client"`.
- `apps/dashboard/components/backtest/navegacion-backtest.tsx`: sin `"use client"` (C6 lo lee del disco).
- `packages/backtest/src/cli.ts` no exporta el despachador: corre `main(process.argv)` al importarse y deja el código en `process.exitCode`. El test lo importa con `process.argv` fijado y redirige su raíz a una carpeta temporal simulando `node:url` (`fileURLToPath` de `src/cli.ts`). C11 exige código 1 para una orden desconocida (hoy es 2).

## Tabla Cn → test → falla con
| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1, C2, C4, C6, C9 | `apps/dashboard/app/backtest/integracion.test.tsx` | `C1 · menú con las cuatro pantallas de la consola`, `C2 · de combinaciones al detalle de una corrida`, `C4 · sin sesión, toda la consola redirige a /entrar`, `C6 · la consola entera es de solo lectura`, `C9 · el detalle muestra la curva que sube subir` | `Cannot find module '/app/backtest/layout.tsx'` (lo crea la spec, §4) |
| C12 | `apps/dashboard/lib/backtest/integracion-datos.test.ts` | `C12 · la pantalla Datos baja el manifiesto que sube la corrida` | pasa hoy (RF-17 y RF-18 ya traen `data/manifest.json`); guarda contra regresión |
| C13 | `apps/dashboard/lib/backtest/integracion-datos.test.ts` | `C13 · el manifiesto de RF-03 se lee en la pantalla Datos` | pasa hoy (RF-03 y RF-17 ya existen); guarda contra regresión |
| C11 | `packages/backtest/src/integracion.test.ts` | `C11 · la CLI conoce todas las órdenes de la corrida` | `AssertionError: expected 2 to be 1` (el despachador devuelve 2 para «orden desconocida»; la spec pide 1; §4 permite tocar `cli.ts`) |
| C8 | `packages/backtest/src/integracion.test.ts` | `C8 · subir acepta la salida real de la matriz` | pasa hoy (RF-10 C15 y RF-12 ya traen `equity.svg` y `agrupado` → `null`) |
| C10 | `packages/backtest/src/integracion.test.ts` | `C10 · decisión y resumen Puerta 1 dicen lo mismo` | pasa hoy (RF-16 y RF-18 ya existen) |
| C14 | `packages/backtest/src/integracion.test.ts` | `C14 · instruments.yaml real y horario de velas calzan` | pasa hoy |
| C15 | `packages/backtest/src/integracion.test.ts` | `C15 · fuente_datos de instruments.yaml existe en el catálogo de RF-03` | pasa hoy |
| C16 | `packages/backtest/src/integracion.test.ts` | `C16 · el informe se arma con la salida real de la matriz` | pasa hoy |

Los verdes son esperables en una integración: prueban piezas de bloques ya construidos. Los rojos (C1, C2, C4, C6, C9 por el layout que falta; C11 por el código 1) son los que obligan a construir lo de INT-1. Comprobé que C1, C2, C4, C6 y C9 pasan con un layout correcto (copia temporal con un layout de prueba, ya borrada) y que el resto de C11 pasa si se espera el código 2.

## Comando y resumen
- `pnpm exec vitest run src/integracion.test.ts` (en `packages/backtest`) → 6 casos: 5 pasados, 1 fallido (C11).
- `pnpm exec vitest run app/backtest/integracion.test.tsx lib/backtest/integracion-datos.test.ts` (en `apps/dashboard`) → `integracion.test.tsx` falla al cargar (0 casos, falta `layout.tsx`); `integracion-datos.test.ts` 2 pasados.
- `pnpm typecheck` (backtest) → sin errores. `pnpm typecheck` (dashboard) → único error de mis archivos: `TS2307 Cannot find module './layout.tsx'` en `integracion.test.tsx` (el módulo lo crea la spec).

## Cn sin test (o sin poder escribirlo)
- **C5 y C7** (pgTAP): el candado de `probador-rojo` no deja escribir `supabase/tests/integracion_backtest.test.sql` (solo `*.test.ts` y `*.test.tsx`). El pgTAP completo (26 aserciones: C5 (a)–(d) con dueno, lector, sin fila y anon; C7 de la firma a la decisión con historial) está escrito en `.fabrica/tareas/7/02-integracion_backtest.test.sql`. Pendiente para el constructor o el responsable: copiarlo tal cual a `supabase/tests/integracion_backtest.test.sql`. Verificación: `pnpm supabase test db` (base local, necesita Docker; en la nube no hay daemon, así que quedó sin correr: NO VERIFICABLE, spec S5).
- **C3**: `pnpm --filter dashboard build` (sin variables de Supabase), código 0 y las 8 rutas en su salida; corre en la nube o en el CI.
- **C6 (grep)**: los dos `grep` de la spec están además dentro del caso de Vitest (recorre `app`, `components` y `lib` sin los `*.test.*`); hoy el primero sale sin coincidencias.
- **C12 (grep)**: los dos `grep -c "data/manifest.json"` también van dentro del caso de Vitest.
- Lo que solo se mide en vivo: la corrida automática en `iapro-dev` y la consola desplegada con sesión real.

## Candado
Archivos de test que creé (el constructor no puede editarlos):
- `apps/dashboard/app/backtest/integracion.test.tsx`
- `apps/dashboard/lib/backtest/integracion-datos.test.ts`
- `packages/backtest/src/integracion.test.ts`

Borrador (no es un archivo de test de la app; está en la carpeta de la tarea): `.fabrica/tareas/7/02-integracion_backtest.test.sql`.
