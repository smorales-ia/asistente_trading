# Construcción · tarea 7 · bloque 9/9 (INT-1) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| `apps/dashboard/app/backtest/layout.tsx` | A | Server Component con `export default async function Layout({ children })`: crea el cliente de servidor, llama `exigirSesion(cliente)` (sin sesión, `redirect('/entrar')`) y pinta `<NavegacionBacktest />` y luego `children` (C1, C4, S1). Si falta la configuración de Supabase muestra el mensaje canónico en un `Alert destructive`, igual que las páginas (sin lanzar). `dynamic = 'force-dynamic'`, como las páginas. Reutiliza `crearClienteServidor`, `exigirSesion` y `MENSAJE_ERROR` de RF-15 (FA-125). |
| `apps/dashboard/components/backtest/navegacion-backtest.tsx` | A | `<nav aria-label="Consola de Backtest">` con 4 `Link` de `next/link`, en el orden de Spec §3.2: Corridas `/backtest`, Estrategias y combinaciones `/backtest/combinaciones`, Pre-registro `/backtest/preregistro`, Datos `/backtest/datos` (S4). Sin `"use client"`, sin estado ni eventos; colores por tokens (`text-acento-hover`), sin hex. |
| `packages/backtest/src/cli.ts` | M | Una línea: la orden desconocida devuelve código 1 (antes 2). El texto ya decía «orden desconocida» y listaba las 10 órdenes (`ORDENES`), así que la frase no cambió (S7). Nadie más dependía del 2 (`grep -rn "orden desconocida" packages scripts .github`: solo `cli.ts` y el test de INT-1; `orquestar.ts` trata cualquier código distinto de 0 como falla). |
| `supabase/tests/integracion_backtest.test.sql` | A | pgTAP de C5 y C7 (26 aserciones): copia del borrador del probador (`.fabrica/tareas/7/02-integracion_backtest.test.sql`, su candado no le deja escribir `*.test.sql`). `diff` contra el borrador: solo cambian las líneas 6–7 del comentario de cabecera (ya no dice «BORRADOR»); el SQL es idéntico. |

## Criterios → test que lo cubre
- C1 → `apps/dashboard/app/backtest/integracion.test.tsx` › «C1 · menú con las cuatro pantallas de la consola» (verde).
- C2 → `apps/dashboard/app/backtest/integracion.test.tsx` › «C2 · de combinaciones al detalle de una corrida» (verde).
- C3 → `env -u SUPABASE_URL -u SUPABASE_PUBLISHABLE_KEY -u SUPABASE_SECRET_KEY pnpm --filter dashboard build`: código 0; la tabla de rutas nombra `/auth/confirmar`, `/backtest`, `/backtest/combinaciones`, `/backtest/corridas/[codigo]`, `/backtest/datos`, `/backtest/preregistro`, `/backtest/summary.csv` y `/entrar` (todas `ƒ` dinámicas).
- C4 → `apps/dashboard/app/backtest/integracion.test.tsx` › «C4 · sin sesión, toda la consola redirige a /entrar» (verde).
- C5 → `supabase/tests/integracion_backtest.test.sql` › aserciones 1–16 («C5 · …»). Ver «Verificación del pgTAP».
- C6 → los dos `grep` de la spec salen sin salida (código 1 y 1) · y `integracion.test.tsx` › «C6 · la consola entera es de solo lectura» (verde).
- C7 → `supabase/tests/integracion_backtest.test.sql` › aserciones 17–26 («C7 · …»). Ver «Verificación del pgTAP».
- C8 → `packages/backtest/src/integracion.test.ts` › «C8 · subir acepta la salida real de la matriz» (verde).
- C9 → `apps/dashboard/app/backtest/integracion.test.tsx` › «C9 · el detalle muestra la curva que sube subir» (verde).
- C10 → `packages/backtest/src/integracion.test.ts` › «C10 · decisión y resumen Puerta 1 dicen lo mismo» (verde).
- C11 → `packages/backtest/src/integracion.test.ts` › «C11 · la CLI conoce todas las órdenes de la corrida» (era el rojo: `expected 2 to be 1`; ahora verde).
- C12 → `grep -c "data/manifest.json"`: `apps/dashboard/lib/backtest/manifiesto.ts` 2, `packages/backtest/src/corrida/datos-mercado.ts` 1 · y `apps/dashboard/lib/backtest/integracion-datos.test.ts` › «C12 · …» (verde).
- C13 → `apps/dashboard/lib/backtest/integracion-datos.test.ts` › «C13 · el manifiesto de RF-03 se lee en la pantalla Datos» (verde).
- C14 → `packages/backtest/src/integracion.test.ts` › «C14 · instruments.yaml real y horario de velas calzan» (verde).
- C15 → `packages/backtest/src/integracion.test.ts` › «C15 · fuente_datos de instruments.yaml existe en el catálogo de RF-03» (verde).
- C16 → `packages/backtest/src/integracion.test.ts` › «C16 · el informe se arma con la salida real de la matriz» (verde).

Corridas: `pnpm exec vitest run app/backtest/integracion.test.tsx lib/backtest/integracion-datos.test.ts` (en `apps/dashboard`) → 2 archivos, 7 casos pasados · `pnpm exec vitest run src/integracion.test.ts` (en `packages/backtest`) → 6 pasados · suites completas sin regresiones: `apps/dashboard` 20 archivos / 63 casos, `packages/backtest` 46 / 202 · `pnpm typecheck` código 0 · `pnpm lint` sin errores · `node scripts/fabrica/alcance.mjs verificar 7` → CE1, CE2, CE3 OK (carril `completo`) · `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/7/01-spec.md` → código 0 («SIN PLANTILLAS»).

### Verificación del pgTAP (C5, C7)
Sin daemon de Docker en la nube, `pnpm supabase test db` no corre (S5). Lo medí en un Postgres 16 del sistema, de usar y tirar,
fuera del repo: instalé `postgresql-16-pgtap` con apt (paquete del sistema, no del proyecto), armé stubs mínimos de Supabase
(roles `anon` / `authenticated` / `service_role` con `bypassrls`, `auth.users`, `auth.uid()` que lee
`request.jwt.claim.sub` o `request.jwt.claims`, `storage.buckets` y `storage.objects` con RLS, y los privilegios por
defecto de Supabase sobre `public`), apliqué `0001`–`0007` y `seed.sql`, y corrí los archivos con `psql`:
`integracion_backtest.test.sql` **26 de 26 `ok`**; como control, `0004` 53/53, `0006` 69/69 y `0007` 9/9. Después borré
la base y detuve el clúster. Diferencias con Supabase local que conviene tener presentes: usa Postgres 17 y el Storage y
Auth reales (un trigger de Storage que restrinja el `insert` directo en `storage.objects` lo diría al correrlo ahí). Para el
gate y el auditor sigue siendo **NO VERIFICABLE** con la CLI; el CI tampoco corre pgTAP (`grep "test db" .github/workflows/*.yml` vacío).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- El layout no usa `exigirSesion()` sin argumento: crea antes el cliente con `crearClienteServidor()` para mostrar el
  mensaje canónico si falta la configuración, en vez de dejar que el error suba a la página de error de Next.js. Es lo
  mismo que hacen las páginas de RF-15. Sin sesión el resultado es el de la spec (`NEXT_REDIRECT:/entrar`).
- Cabecera del pgTAP: dos líneas de comentario distintas del borrador (ya no dice «BORRADOR»). El SQL no cambió.

## Notas fuera de alcance (FA-128, no las cambié)
- `/backtest/summary.csv` es un Route Handler: el layout no lo cubre (los layouts no envuelven Route Handlers). Su sesión
  la exige el propio handler de RF-15; RLS sigue como segunda capa.
- `.github/workflows/backtest-corrida.yml` sigue fuera (candado, spec §3 NO): pendiente del PR.
- Los pgTAP de `supabase/tests/` no los corre ningún workflow: conviene un paso de CI con `pnpm supabase start` + `test db`.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
