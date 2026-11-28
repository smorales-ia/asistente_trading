# Pruebas en rojo · bloque 7/9 · RF-15, RF-16, RF-17 (tarea 7)

Estado: ROJO (los 20 archivos fallan; ninguna de las tres RF está construida)

## Comando y resumen
`pnpm exec vitest run apps/dashboard packages/backtest/src/decision` (desde la raíz, tras `pnpm install --frozen-lockfile`)
→ **Test Files 20 failed (20) · Tests: no tests** (ningún caso llega a correr).

Razón del rojo: cada archivo falla en su primer `import` con `Cannot find module` del módulo que la spec crea
(`./decidir.ts`, `./aplicar.ts`, `./page.tsx`, `./route.ts`, `./servidor.ts`, `./corridas.ts`, `./formato.ts`, `./preregistro.ts`,
`./manifiesto.ts`, `./acciones.ts`, `./combinaciones.ts`) o con `Cannot find package 'react'` / `'next/server'` (el paquete
`apps/dashboard` y sus dependencias los crea RF-15 §4). Es la razón correcta: los archivos de test parsean y transforman sin error.
Al existir los módulos, cada caso falla por su aserción.

`pnpm typecheck` (raíz → `packages/backtest`): los únicos errores de mis archivos son `TS2307` (módulo por crear) y los `TS7006`
en cascada de `decidir.test.ts` (el tipo de retorno de `decidirCombinaciones` aún no existe); desaparecen al crear `decidir.ts`.
`apps/dashboard` aún no tiene `package.json`, así que sus tests no entran al typecheck hasta que RF-15 lo cree; se escribieron sin
JSX y con `as never` en las props de las páginas, para que no dependan de los tipos de Next.

## Contratos de API que fijan los tests (la spec no nombra las funciones ni las formas)
| Módulo | Contrato |
|---|---|
| `packages/backtest/src/decision/decidir.ts` | `decidirCombinaciones(filas, criterios)` → `{ decisiones: {estrategia_id, activo_id, timeframe, decision, motivo}[], puerta1: boolean, estrategias: {estrategia_id, activos_activos[]}[] }`; `criterios` = `criteria.yaml` parseado; `estrategias` lista solo las que tienen al menos una combinación `activa` |
| `packages/backtest/src/decision/aplicar.ts` | `ejecutarDecidir({ results, config, env, fetch })` → `{ codigo, stdout, stderr }`; `results` = carpeta donde va `decision.json`; `config` = carpeta con `criteria.yaml`. `cli.ts` debe tener `case 'decidir'` e importar `./decision/aplicar` |
| `apps/dashboard/lib/supabase/servidor.ts` | `crearClienteServidor()` (sync o async; los tests la esperan con `await`) y `exigirSesion()`; sin sesión redirige con `redirect('/entrar')` de `next/navigation` |
| `apps/dashboard/lib/backtest/corridas.ts` | `rutaEnBucket(url \| null): string \| null` (bucket `backtests`) y `leerCsv(texto): { encabezado: string[], filas: string[][] }` |
| `apps/dashboard/app/backtest/page.tsx` y `corridas/[codigo]/page.tsx` | `default async function Page({ searchParams })` / `Page({ params })`, con la promesa de Next 16 (los tests pasan una promesa que además trae las propiedades) |
| `apps/dashboard/app/backtest/summary.csv/route.ts` | `GET(request)`; sin sesión responde 307 a `/entrar` con `NextResponse.redirect` (no con `redirect()`, que aquí lanza) |
| `apps/dashboard/app/entrar/acciones.ts` | `enviarEnlace(estadoPrevio, formData)` → `{ estado: 'enviado' }` o `{ estado: 'error', mensaje }` |
| `apps/dashboard/app/entrar/formulario-entrar.tsx` | exporta `VistaFormularioEntrar({ pendiente, estado })` |
| `apps/dashboard/app/auth/confirmar/route.ts` | `GET(request)` con `auth.exchangeCodeForSession(code)`; 307 a `/backtest` o a `/entrar?error=1`. `app/entrar/page.tsx` es `default async function Page({ searchParams })` |
| `apps/dashboard/proxy.ts` | `proxy(request)` y `config.matcher` (cadena o arreglo) |
| `apps/dashboard/lib/backtest/combinaciones.ts` | `leerCombinaciones(): Promise<{ ok: false } \| { ok: true, datos }>` con `datos = { estrategias:{id,nombre}[], activos:{id,nombre}[], backtests[], combinaciones[] }`; `armarVista(datos)` → `{ estrategias: { id, nombre, celdas: { activo_id, timeframe, estado: 'activa'\|'descartada'\|null, profit_factor, t_stat, mc_dd_p95, motivo, decidido_por, decidido_en, codigos[] }[], … }[] }`. La página `combinaciones/page.tsx` es `default async function Page()` y llama `leerCombinaciones()` importado de ese módulo |
| `apps/dashboard/lib/formato.ts` | `horaDeChile(iso \| null)` (fecha `dd-mm-aaaa` y hora `HH:mm`; `—` si no hay fecha válida) |
| `apps/dashboard/lib/backtest/preregistro.ts` | `cargarPreregistro(cliente)` → `{ estado: 'ok', preregistro } \| { estado: 'vacio' } \| { estado: 'error' }` (usa `maybeSingle()` o equivalente: el doble devuelve `data` como objeto) |
| `apps/dashboard/lib/backtest/manifiesto.ts` | `BUCKET_DATOS`, `RUTA_MANIFIESTO`, `cargarManifiesto(cliente)` → `{ estado: 'ok', entradas } \| { estado: 'vacio' } \| { estado: 'error' }` |
| `apps/dashboard/components/backtest/preregistro-vista.tsx` / `datos-vista.tsx` | `PreregistroVista({ resultado })` / `DatosVista({ resultado })` con el resultado de su lector |

## Cn → test → falla con
Todos fallan con el `Cannot find module` o `Cannot find package` descrito arriba (el módulo o el paquete lo crea la spec).

| Cn | Archivo de test | Caso |
|---|---|---|
| RF-15 · C1 | `apps/dashboard/app/backtest/page.test.tsx` y `apps/dashboard/app/backtest/corridas/[codigo]/page.test.tsx` | C1 · sin sesión redirige a /entrar |
| RF-15 · C2, C12, C13 | `apps/dashboard/app/backtest/summary.csv/route.test.ts` | C2 · summary.csv sin sesión redirige a /entrar · C12 · … con los filtros de la pantalla · C13 · error al generar summary.csv |
| RF-15 · C3 | `apps/dashboard/lib/supabase/servidor.test.ts` | C3 · cliente con la URL y la clave publishable del entorno (incluye el grep) |
| RF-15 · C4–C11, C26 | `apps/dashboard/app/backtest/page.test.tsx` | C4 … C11 y C26 (incluye el grep de escrituras sobre `app/backtest` y `lib/backtest`) |
| RF-15 · C14–C18 | `apps/dashboard/app/backtest/corridas/[codigo]/page.test.tsx` | C14 … C18 |
| RF-15 · C19, C20 | `apps/dashboard/lib/backtest/corridas.test.ts` | C19 · ruta en el bucket · C20 · lectura del CSV |
| RF-15 · C21, C22 | `apps/dashboard/app/entrar/acciones.test.ts` | C21 · envía el magic link sin crear usuarios · C22 · errores del envío |
| RF-15 · C23, C25 | `apps/dashboard/app/entrar/formulario-entrar.test.tsx` | C23 · Regla D en Entrar · C25 · useActionState, toast y Toaster (grep en el test) |
| RF-15 · C24 | `apps/dashboard/app/auth/confirmar/route.test.ts` | C24 · canje del enlace y vuelta a la consola · C24 · /entrar con error=1 |
| RF-15 · C28 | `apps/dashboard/proxy.test.ts` | C28 · proxy solo refresca la sesión |
| RF-16 · C1–C8 | `packages/backtest/src/decision/decidir.test.ts` | C1 … C8 (C8 incluye el grep de «observaci») |
| RF-16 · C9–C13 | `packages/backtest/src/decision/aplicar.test.ts` | C9 … C13 y «§4 · cli.ts registra la orden decidir» |
| RF-16 · C20–C24, C27 | `apps/dashboard/app/backtest/combinaciones/page.test.tsx` | C20 … C24 (C22 incluye el grep de escrituras; también el de C27) |
| RF-16 · C25, C26 | `apps/dashboard/lib/backtest/combinaciones.test.ts` | C25 · solo lee, bajo RLS, sin clave secreta (incluye el grep) · C26 · el estado sale de combinaciones |
| RF-17 · C1–C3 | `apps/dashboard/lib/backtest/preregistro.test.ts` | C1 · C2 · C3 |
| RF-17 · C4–C9 | `apps/dashboard/components/backtest/preregistro-vista.test.tsx` | C4 … C9 (C7 incluye el grep de `dangerouslySetInnerHTML`) |
| RF-17 · C10–C12 | `apps/dashboard/lib/backtest/manifiesto.test.ts` | C10 · C11 · C12 |
| RF-17 · C13, C14, C9 | `apps/dashboard/components/backtest/datos-vista.test.tsx` | C13 · C14 · C9 · Datos sin botones ni formularios |
| RF-17 · C15 | `apps/dashboard/lib/formato.test.ts` | C15 · hora de Chile con cambio de horario |
| RF-17 · C16, C17, C18 | `apps/dashboard/app/backtest/preregistro/page.test.tsx` | C18 · la página Pre-registro lee con el cliente de la sesión · C16 · … nombra sus piezas · C17 · sin escrituras ni secretos (greps hechos con `fs`) |
| RF-17 · C19 | `apps/dashboard/app/backtest/datos/page.test.tsx` | C19 · la página Datos baja el manifiesto con el cliente de la sesión |

## Desviaciones y decisiones del probador (para el constructor y el auditor)
- **Fixtures de RF-16:** el candado no deja al probador escribir `__fixtures__/decision/*.json`. El «caso activa» y la decisión esperada de C7
  van **en línea** en `decidir.test.ts`; el constructor no necesita crear `caso-activa.json` ni `esperado-filas-rf11.json` (la spec §4 los lista; si INT-1 los quiere, los crea él).
- **RF-16 C2(a), C2(b) y C5(c):** como están escritos, quitar o bajar el PF de `spx` deja solo 2 activos con PF ≥ 1 y R2 también falla, así que el motivo
  tendría dos partes y no la que la spec cita. Para aislar R1 el test sube `eurusd` a 1,05 en esos casos (3 activos siguen cumpliendo R2). Pendiente de la spec: confirmarlo.
- **RF-16 C7:** el fixture de RF-11 trae 7 filas `prueba` para `E1 spx-1d` (una aprobada y seis descartadas). El test lee R6 de forma conservadora
  («faltar un dato no aprueba»): todas deben estar aprobadas. Motivos esperados escritos a mano arriba del caso, en el propio test. Si el responsable prefiere «alguna aprobada», cambia el esperado de esa fila.
- **RF-16 C20 vs RF-15 C5:** la matriz pide «2,50» y «20,50 %» (2 decimales fijos) y Corridas/Detalle piden «2,5» (hasta 2 decimales). Los tests siguen cada criterio literal;
  el constructor necesita un formato con decimales mínimos para la matriz.
- **RF-16 C20 orden de celdas:** el test exige las 10 celdas por estrategia y los activos en el orden `spx, ndx, xauusd, eurusd, btcusdt`, sin fijar si el recorrido es por activo o por timeframe.

## Cn sin test de Vitest y por qué
| Cn | Motivo | Verificación |
|---|---|---|
| RF-16 · C14, C15, C16, C17, C18, C19 | pgTAP (`*.test.sql`): el candado de probador-rojo solo abre `*.test.ts` y `*.test.tsx` | `supabase/tests/0006_combinaciones.test.sql` por el constructor o el responsable; `pnpm supabase test db` (base local, Docker) y `node scripts/producto/supabase-validar.mjs` |
| RF-15 · C27 | greps y lockfile sobre el árbol completo de `apps/dashboard` | los cinco comandos de la spec en el gate |
| RF-15 · C29 | `node -e` sobre `apps/dashboard/package.json` | el comando de la spec |
| RF-15 · C30 | requiere `pnpm install` y `next build` | `pnpm --filter dashboard typecheck`, `test` y `build` |
| RF-15 · C31 | greps sobre `globals.css` | los `grep` de la spec |
| RF-16 · C28 | gate del bloque | `pnpm typecheck`, `pnpm test`, `pnpm build` |
| RF-17 · C17 (segunda parte) | `git diff origin/dev...HEAD --stat` | el comando de la spec |

## Candado (el constructor no puede editarlos)
- `packages/backtest/src/decision/decidir.test.ts`
- `packages/backtest/src/decision/aplicar.test.ts`
- `apps/dashboard/proxy.test.ts`
- `apps/dashboard/lib/formato.test.ts`
- `apps/dashboard/lib/supabase/servidor.test.ts`
- `apps/dashboard/lib/backtest/corridas.test.ts`
- `apps/dashboard/lib/backtest/combinaciones.test.ts`
- `apps/dashboard/lib/backtest/preregistro.test.ts`
- `apps/dashboard/lib/backtest/manifiesto.test.ts`
- `apps/dashboard/components/backtest/preregistro-vista.test.tsx`
- `apps/dashboard/components/backtest/datos-vista.test.tsx`
- `apps/dashboard/app/backtest/page.test.tsx`
- `apps/dashboard/app/backtest/summary.csv/route.test.ts`
- `apps/dashboard/app/backtest/corridas/[codigo]/page.test.tsx`
- `apps/dashboard/app/backtest/combinaciones/page.test.tsx`
- `apps/dashboard/app/backtest/preregistro/page.test.tsx`
- `apps/dashboard/app/backtest/datos/page.test.tsx`
- `apps/dashboard/app/entrar/acciones.test.ts`
- `apps/dashboard/app/entrar/formulario-entrar.test.tsx`
- `apps/dashboard/app/auth/confirmar/route.test.ts`

## Vuelta 2 · bloque 7/9 · pendiente [probador-rojo] (RF-15 · C27 a)
- Tocados: `apps/dashboard/app/backtest/combinaciones/page.test.tsx` (comentario sin la palabra prohibida y patrón `PROHIBIDOS_UI` armado con `join`) y `apps/dashboard/app/backtest/preregistro/page.test.tsx` (patrón de Radix y `asChild` armado con `join`, aparte del resto del patrón). Mismas aserciones de RF-16 · C27 y RF-17 · C17.
- `grep -rnE --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.fabrica "@radix-ui|asChild" apps/dashboard` → sin salida (código 1).
- `pnpm exec vitest run apps/dashboard/app/backtest/combinaciones apps/dashboard/app/backtest/preregistro` → 2 archivos, 8 pasados, 0 fallidos (verde: es un arreglo de forma de tests ya en verde, no un caso nuevo).
- `pnpm typecheck` → sin errores.
- Candado: sin cambios en la lista de arriba (mismos dos archivos ya listados).
