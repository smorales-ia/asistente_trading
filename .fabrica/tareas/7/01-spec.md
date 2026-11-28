# Spec · bloque 7/9 · IF-01: corridas, detalle, combinaciones, pre-registro, datos (tarea 7)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-15 · C1». -->

- **Bloque:** 7/9 · **RF:** RF-15, RF-16, RF-17 · **Base:** no

---

<!-- 01-spec-RF-15.md -->
# Spec · tarea 7 · RF-15 · IF-01 · Corridas y Detalle de corrida

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 7 «IF-01», junto con RF-16 y RF-17)

## 1. Objetivo
Sergio puede leer en la consola IF-01 las corridas del backtest. La pantalla **Corridas** (`/backtest`) trae la tabla de
`backtests` filtrable, el semáforo `aprobada` / `descartada`, el `params_hash` vigente y la descarga de `summary.csv`. La
pantalla **Detalle de corrida** (`/backtest/corridas/[codigo]`) trae métricas, curva, motivos de descarte y la lista de
operaciones que se lee desde Storage. Todo es de solo lectura, en Server Components bajo RLS: la base decide y la
pantalla muestra (Spec §1.5 regla 10). Como es la primera pantalla del producto, esta RF también crea la base de la app
`apps/dashboard`, la función que exige sesión y la entrada con magic link a la que redirige sin sesión.

## 2. Contexto (fuentes)
- Spec §3.3 RF-15 (requisito y «Listo cuando»: con 3 corridas en la base de pruebas la tabla las muestra con su clasificación; el detalle carga el CSV desde Storage; sin sesión redirige a `/entrar`).
- Spec §3.2 (ruta base `/backtest`; **solo lectura**; filas «Corridas» y «Detalle de corrida»: qué muestran y sus acciones) · §3.1 (d) (la Tanda 1 deja «la consola IF-01 para leer corridas, métricas y decisiones»).
- Spec §8.1 (reglas de interfaz: Server Components, Tailwind v4 con `@theme`, shadcn sobre `@base-ui/react`, nunca Radix ni `asChild`, Regla D, mensaje canónico, paleta, español con tildes) · §8.2 filas «Corridas» y «Detalle de corrida» (zonas, datos, acciones) · §8.3 fila «Entrar» («Correo → magic link · Supabase Auth») · §4.4 («Entrada con magic link (`/entrar`)»).
- Spec §5.4 RN-27 (métricas por corrida) · §6 (UTC, la UI lee con la clave `publishable` bajo RLS) · §6.1 (`es_lector()`) · §6.2 fila `backtests` (columnas y dominios de `timeframe`, `periodo`, `clasificacion`) y fila `preregistros` (`vigente`).
- Spec §2.2 (stack de UI: Next 16.2.x, React 19.2, Tailwind v4, shadcn/ui sobre `@base-ui/react`, lucide-react, sonner; Supabase Auth con magic link) · §2.3 DE-07 (IF-01 sin v0, la construye la fábrica desde §8) y DE-08 (Auth con Supabase, magic link) · §2.5 (`apps/dashboard/`; `summary.csv` se sube a Storage).
- Spec §10 RNF-04 (RLS, secretos fuera del código), RNF-07 (un dato que es solo fecha no inventa hora), RNF-10 (semáforo con texto o icono) · §11 RT-08 (tests con mocks) y RT-13 (portabilidad).
- Issue #7 §Respuestas: «Interfaz (RF-15 a RF-17): la fábrica la construye con §8.1 y §8.2; sin v0. Hosting en Vercel Hobby (D-05)» y «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que no cambia ninguna regla de trading) y déjalo en los pendientes del PR». Por eso los huecos de §7 no bloquean: cada uno lleva su supuesto en §6.
- Specs hermanas de esta tanda que dejan algo a RF-15 (Grep `RF-15` en las specs de la carpeta de la tarea):
  - RF-11 §3 NO: «Mostrar la clasificación en IF-01 (→ RF-15)»; fija el formato de `motivo` (`<ruta del criterio>: valor <v>, umbral <op> <u>`).
  - RF-12 §3 NO: «Las pantallas de IF-01 y el `summary.csv` de la pantalla Corridas (→ RF-15)»; fija `csv_url`/`curva_url` = `<SUPABASE_URL>/storage/v1/object/authenticated/backtests/<run_id>/<archivo>`, el bucket privado `backtests` con lectura para `es_lector()` (su C15) y `metrics jsonb` con `retorno_por_anio`.
  - RF-16 §3 NO: «Las pantallas Corridas y Detalle de corrida, el `summary.csv` y la redirección a `/entrar` sin sesión (→ RF-15)». Su S13 fija el formato de números de la consola en `apps/dashboard/lib/formato.ts` («`Intl.NumberFormat('es-CL')`, con hasta 2 decimales; … « %»; nulo = «—»»): esta RF usa ese mismo archivo y ese formato (S14).
  - RF-17 §3 NO (y su P1): «La base de la app `apps/dashboard` (…) y la redirección a `/entrar` sin sesión para todo `/backtest/**` (→ RF-15)». La base va en el SÍ (§3, §4). La redirección es `exigirSesion()` de esta RF: la usan Corridas, Detalle y `summary.csv` (C1, C2), y la aplica a toda `/backtest` el layout que crea INT-1 (`01-spec-INT-1.md` §3 SÍ, primera línea; su C4 y su S1). Así RF-17 P1 queda resuelta sin tocar archivos de RF-16 ni de RF-17.
  - RF-18 §3 NO: «Las pantallas de IF-01 (→ #7 RF-15, RF-16, RF-17)».
  - RF-13 §3 NO: «Mostrar el informe en IF-01 (→ RF-15 a RF-17 · Spec §3.2: ninguna pantalla lo nombra)»: la Spec no lo pide en Corridas ni en Detalle, así que no entra (§3 NO y §8).
  - INT-1 usa de esta spec las convenciones de §5, `exigirSesion()`, R3 y los criterios C1, C4, C10, C14, C16, C19, C21, C23, C26 y S11: esta reescritura no los renumera ni cambia lo que ellos citan.
  - RF-02 crea `preregistros`; RF-10 escribe `params_hash` = hash de `params.yaml` (su S12). RF-16 y RF-17 listan los archivos base de `apps/dashboard` como «crear (o reutilizar)»: un solo constructor los hace una vez en el bloque 7.
- ADR-001 (ambientes dev → qa → prd) · skills `stack-app` (§Innegociables, §Pantalla y servidor, §Tests), `reglas-proyecto` (§Cero lógica de negocio en la UI, §Regla D, §Mensajes), `plataforma-datos` (publishable bajo RLS, URL y claves desde el entorno, mocks).
- Mapa: RF-15 sin ⚠.
- Premisa medida (FA-48, 27-nov-2026): `apps/` no existe en la rama (Glob `apps/**/*` vacío); `pnpm-workspace.yaml` ya incluye `apps/*`; `.gitignore` ya ignora `.next/` y `next-env.d.ts`; el `package.json` raíz solo trae `typescript` 5.7.3 y `vitest` 4.1.10, y `scripts/producto/gate-paso.mjs` corre `pnpm -r --if-present run <paso>` en cuanto existe un paquete en `apps/*`. `docs/brain/ambientes.md:20-28` nombra `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` (sin prefijo `NEXT_PUBLIC_`). `supabase/config.toml:172` (`additional_redirect_urls`) y `:185` (`enable_signup = false`). Nada de RF-15 está hecho.

## 3. Alcance
**SÍ**
- App `apps/dashboard` (Next.js App Router, nombre de paquete `dashboard`) con scripts `typecheck`, `test` y `build` para el gate; tokens de la paleta del Radar en `@theme` de `app/globals.css`; layout raíz en español con el `Toaster` de sonner; componentes de `components/ui/` que usan estas pantallas.
- Cliente de Supabase de servidor con `@supabase/ssr`, `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` leídos del entorno; la función exportada `exigirSesion()` (para cualquier página de `/backtest/**`) que, sin usuario, redirige a `/entrar`; `proxy.ts` que solo refresca la sesión.
- Formato de números de la consola en `lib/formato.ts`, compartido con RF-16 (S14).
- Pantalla **Corridas** (`/backtest`): filtros por estrategia, activo, timeframe, periodo, variante y clasificación (formulario GET); tabla con código (enlace al detalle), estrategia, activo, timeframe, periodo, variante, operaciones, PF neto, t-stat, DD máx. y clasificación como badge con texto e icono; pie con el `params_hash` vigente; enlace «Descargar summary.csv»; estados vacío y de error.
- Descarga **`summary.csv`** (`/backtest/summary.csv`): CSV generado en el servidor desde `backtests`, con los mismos filtros, bajo la sesión del usuario.
- Pantalla **Detalle de corrida** (`/backtest/corridas/[codigo]`): cabecera (código, estrategia, activo, timeframe, periodo, variante, hash); tarjetas de métricas de RN-27 (y retorno por año desde `metrics`); curva como imagen de Storage; tabla de criterios desde `motivo`; tabla de operaciones desde el CSV de Storage; enlaces «Descargar CSV» y «Descargar curva»; 404 si el código no existe; error por zona.
- Entrada **`/entrar`** (correo → magic link, sin crear usuarios) con Regla D, y la ruta `/auth/confirmar` que canjea el código del enlace por la sesión y lleva a `/backtest` (S1).
- Camino de error con el mensaje canónico, sin nombres de variables, códigos Postgres ni el cuerpo de un servicio.

**NO**
- Las pantallas Estrategias y combinaciones y la RPC `decidir_combinacion()` (→ RF-16 de esta tanda #7 · Spec §3.3 RF-16) y las pantallas Pre-registro y Datos (→ RF-17 de esta tanda #7 · Spec §3.3 RF-17).
- Un menú de navegación entre las pantallas de IF-01 (→ INT-1 de esta tanda #7, clase «navegación» · Spec §3.2; `01-spec-INT-1.md` §3 SÍ y C1): aquí solo el enlace del código al detalle y «Volver a Corridas».
- Aplicar `exigirSesion()` a las páginas de RF-16 y RF-17 con `apps/dashboard/app/backtest/layout.tsx` (→ INT-1 de esta tanda #7 · Spec §3.3 RF-15 y §3.2 ruta base; `01-spec-INT-1.md` §3 SÍ y C4). Esta RF no crea ese archivo.
- Cualquier escritura a la base desde IF-01: botones de decisión, firma o edición (Spec §3.2 «Solo lectura»); calcular o recalcular una clasificación o un criterio en la pantalla (la clasificación es de RF-11 en Postgres; skill `reglas-proyecto` §Cero lógica de negocio).
- Crear tablas, políticas, buckets o migraciones: `backtests`, `criterios` y el bucket `backtests` son de RF-11 y RF-12 (→ RF-11 y RF-12 de esta tanda #7 · Spec §3.3); `preregistros`, de RF-02. Tocar `supabase/**`.
- Subir `summary.csv` a Storage o escribir el `summary.csv` local de `results/` (→ RF-10 de esta tanda #7 · Spec §3.3 RF-10; S5).
- Mostrar el informe por estrategia de RF-13 (Spec §3.2 y §8.2 no lo ponen en Corridas ni en Detalle; ver §8).
- Sentry en el dashboard (→ RF-37, Tanda 2 · Spec §4.3 RF-37) y las pantallas de IF-02 (→ RF-32 a RF-36, Tanda 2 · Spec §4.4).
- Cerrar sesión, una página raíz `/`, invitar usuarios o gestionar roles (no están en la Spec: §8).
- `react-hook-form` y `zod` (un solo campo: lo valida el navegador con `type="email"` y la acción con una comprobación simple); `next-themes`; ESLint y su configuración (el paquete no define `lint`, igual que `radar-core` en RF-01); dependencias de testing nuevas (`@testing-library/*`, `jsdom`, `happy-dom`).
- `vercel.json`, la configuración del proyecto en Vercel, las variables de entorno de Vercel y las URL de redirección de Auth de `iapro-dev`/`iapro-qa` (las hace Sergio: S11); cambiar `supabase/config.toml`, el `package.json` raíz, `pnpm-workspace.yaml`, `tsconfig.base.json` o `.gitignore`.
- Prototipos v0 o `docs/_sync_v0/` (DE-07).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/package.json` | crear | paquete `dashboard`, `private`, scripts `dev`, `build` (`next build`), `typecheck` (que funcione sin un `next build` previo, p. ej. `next typegen && tsc --noEmit`) y `test` (`vitest run`); dependencias de C29 con versión exacta |
| `apps/dashboard/tsconfig.json` | crear | extiende `../../tsconfig.base.json`; `lib` con `DOM`, `jsx`, plugin `next`, `include` de la app |
| `apps/dashboard/next.config.ts` | crear | configuración mínima de Next (sin `images` remotas ni redirecciones) |
| `apps/dashboard/postcss.config.mjs` | crear | plugin `@tailwindcss/postcss` |
| `apps/dashboard/vitest.config.ts` | crear | entorno `node`, JSX automático para los `*.test.tsx` |
| `apps/dashboard/app/globals.css` | crear | `@import "tailwindcss"` y `@theme` con los tokens de C31 |
| `apps/dashboard/app/layout.tsx` | crear | `<html lang="es">`, `globals.css`, `<Toaster />` |
| `apps/dashboard/proxy.ts` | crear | refresca la sesión de Supabase; nunca redirige (C28) |
| `apps/dashboard/proxy.test.ts` | crear | C28 |
| `apps/dashboard/lib/utils.ts` | crear | `cn` (clsx + tailwind-merge) |
| `apps/dashboard/lib/formato.ts` | crear (o modificar si RF-16 lo crea en el bloque) | número con `Intl.NumberFormat("es-CL")` y hasta 2 decimales, sufijo « %», «—» para nulo (S14) |
| `apps/dashboard/lib/supabase/servidor.ts` | crear | `crearClienteServidor()` y `exigirSesion()` |
| `apps/dashboard/lib/supabase/servidor.test.ts` | crear | C3 |
| `apps/dashboard/lib/backtest/corridas.ts` | crear | funciones puras: filtros válidos, CSV de `summary.csv`, lectura del CSV de operaciones, partes de un `motivo`, ruta en el bucket desde `csv_url`/`curva_url` |
| `apps/dashboard/lib/backtest/corridas.test.ts` | crear | C19, C20 |
| `apps/dashboard/components/ui/alert.tsx` | crear | Alert con variante `destructive` (`role="alert"`) |
| `apps/dashboard/components/ui/badge.tsx` | crear | Badge |
| `apps/dashboard/components/ui/button.tsx` | crear | Button |
| `apps/dashboard/components/ui/card.tsx` | crear | Card |
| `apps/dashboard/components/ui/input.tsx` | crear | Input |
| `apps/dashboard/components/ui/table.tsx` | crear | Table |
| `apps/dashboard/components/ui/sonner.tsx` | crear | `Toaster` de sonner (sin `next-themes`) |
| `apps/dashboard/components/backtest/semaforo-clasificacion.tsx` | crear | badge `aprobada` / `descartada` con texto, icono y token (C6) |
| `apps/dashboard/app/backtest/page.tsx` | crear | pantalla Corridas |
| `apps/dashboard/app/backtest/page.test.tsx` | crear | C1, C4–C11, C26 |
| `apps/dashboard/app/backtest/summary.csv/route.ts` | crear | GET que devuelve `summary.csv` |
| `apps/dashboard/app/backtest/summary.csv/route.test.ts` | crear | C2, C12, C13 |
| `apps/dashboard/app/backtest/corridas/[codigo]/page.tsx` | crear | pantalla Detalle de corrida |
| `apps/dashboard/app/backtest/corridas/[codigo]/page.test.tsx` | crear | C1, C14–C18 |
| `apps/dashboard/app/entrar/page.tsx` | crear | pantalla Entrar |
| `apps/dashboard/app/entrar/acciones.ts` | crear | Server Action `enviarEnlace` |
| `apps/dashboard/app/entrar/acciones.test.ts` | crear | C21, C22 |
| `apps/dashboard/app/entrar/formulario-entrar.tsx` | crear | formulario (`"use client"`, `useActionState`) y su vista sin estado `VistaFormularioEntrar` |
| `apps/dashboard/app/entrar/formulario-entrar.test.tsx` | crear | C23 |
| `apps/dashboard/app/auth/confirmar/route.ts` | crear | GET que canjea `code` por la sesión |
| `apps/dashboard/app/auth/confirmar/route.test.ts` | crear | C24 |
| `pnpm-lock.yaml` | modificar | dependencias de `apps/dashboard` (`pnpm install --lockfile-only`) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta RF). Convenciones de los criterios con Vitest: `@supabase/ssr` y `next/headers`
están simulados (`vi.mock`) y `createServerClient` devuelve un cliente doble (consultas encadenables `from().select()
.eq().order()…`, `auth`, `storage`); `next/navigation` está simulado y `redirect(r)` lanza `Error("NEXT_REDIRECT:" + r)`
y `notFound()` lanza `Error("NEXT_NOT_FOUND")`; `globalThis.fetch` está reemplazado (`vi.stubGlobal`) por una función que
lanza «red prohibida en tests» y nunca se llama; `SUPABASE_URL = "https://ejemplo.invalid"` y `SUPABASE_PUBLISHABLE_KEY =
"clave-publica-de-prueba"`; `auth.getUser()` responde un usuario `{ id: "00000000-0000-4000-8000-0000000000aa" }` salvo
que el criterio diga otra cosa. Las páginas se pintan con `renderToStaticMarkup(await Page(props))` de `react-dom/server`
(la página es la única función `async`; lo que pinta es síncrono: S9). «Mensaje canónico» = **«No pudimos completar la
acción. Intenta nuevamente en unos segundos.»** Números en pantalla con el formato de S14 (`lib/formato.ts`). Corridas
de prueba (inventadas):
- **R1** `codigo` `base-e1-spx-1d-base`, `estrategia_id` `E1`, `activo_id` `spx`, `timeframe` `1d`, `periodo` `diseno`, `variante` `base`, `operaciones` 412, `profit_factor` 1.4237, `t_stat` 2.5, `drawdown_max_pct` 12.3, `clasificacion` `aprobada`, `motivo` `[]`, `criterios_version` 1, `params_hash` `"a"` × 64.
- **R2** `codigo` `base-e2-ndx-4h-base`, `E2`, `ndx`, `4h`, `diseno`, `base`, `operaciones` 120, `profit_factor` 1.1, `t_stat` 1.5, `drawdown_max_pct` 30, `clasificacion` `descartada`, `motivo` `["diseno.operaciones_min: valor 120, umbral >= 300", "diseno.profit_factor_min: valor 1.1, umbral >= 1.3"]`, `criterios_version` 1, `params_hash` `"a"` × 64.
- **R3** `codigo` `gestion-e1-agrupado-agrupado-be_1r`, `E1`, `activo_id` `null`, `timeframe` `null`, `gestion`, `be_1r`, `operaciones` 300, `profit_factor` 1.3, `t_stat` 2, `drawdown_max_pct` 18, `clasificacion` `aprobada`, `motivo` `[]`, `criterios_version` 1, `params_hash` `"a"` × 64.

*Sesión y configuración*
- **C1** · Dado `auth.getUser()` que responde `{ data: { user: null } }` · Cuando se pinta la página de Corridas (sin filtros) y, por separado, la de Detalle con `params` `{ codigo: "base-e1-spx-1d-base" }` · Entonces cada una lanza `NEXT_REDIRECT:/entrar` y el cliente nunca recibe `from("backtests")` (Spec RF-15: «sin sesión redirige a `/entrar`»)
  · **Verifica:** `apps/dashboard/app/backtest/page.test.tsx` › «C1 · sin sesión redirige a /entrar» · y `apps/dashboard/app/backtest/corridas/[codigo]/page.test.tsx` › «C1 · sin sesión redirige a /entrar»
- **C2** · Dado `auth.getUser()` sin usuario · Cuando se llama el GET de `summary.csv` con `new Request("https://ejemplo.invalid/backtest/summary.csv")` · Entonces responde 307 con la cabecera `Location` que termina en `/entrar` y el cliente nunca recibe `from("backtests")`
  · **Verifica:** `apps/dashboard/app/backtest/summary.csv/route.test.ts` › «C2 · summary.csv sin sesión redirige a /entrar»
- **C3** · Dado el entorno de prueba · Cuando se llama `crearClienteServidor()` · Entonces `createServerClient` recibe exactamente `"https://ejemplo.invalid"` y `"clave-publica-de-prueba"` como primeros argumentos; y con `SUPABASE_URL` o `SUPABASE_PUBLISHABLE_KEY` borrados del entorno, `crearClienteServidor()` lanza un error y `createServerClient` no se llama; y `grep -nE "SUPABASE_SECRET_KEY|service_role|NEXT_PUBLIC_" apps/dashboard/lib/supabase/servidor.ts` no devuelve nada (código 1) (Spec §6, RNF-04; skill `plataforma-datos`)
  · **Verifica:** `apps/dashboard/lib/supabase/servidor.test.ts` › «C3 · cliente con la URL y la clave publishable del entorno» · y el grep citado
- **C4** · Dado `createServerClient` simulado para lanzar un error (variables ausentes) · Cuando se pinta la página de Corridas · Entonces el HTML trae un elemento `role="alert"` con el mensaje canónico, no contiene `SUPABASE` ni `<table` y no hay redirección (skill `reglas-proyecto` §Mensajes)
  · **Verifica:** `apps/dashboard/app/backtest/page.test.tsx` › «C4 · sin configuración muestra el mensaje canónico»

*Pantalla Corridas (`/backtest`)*
- **C5** · Dado que la consulta de la lista (la de `from("backtests")` que pide `codigo`) responde R1, R2 y R3 · Cuando se pinta la página sin filtros · Entonces esa consulta pide al menos `codigo, estrategia_id, activo_id, timeframe, periodo, variante, operaciones, profit_factor, t_stat, drawdown_max_pct, clasificacion`, se ordena por `codigo` ascendente y no lleva ningún `eq`; el HTML trae una tabla con los encabezados «Código», «Estrategia», «Activo», «Timeframe», «Periodo», «Variante», «Operaciones», «PF neto», «t-stat», «DD máx.», «Clasificación» en ese orden y exactamente 3 filas de datos en el orden R1, R2, R3; la fila de R1 muestra `E1`, `spx`, `1d`, `diseno`, `base`, «412», «1,42», «2,5» y «12,3 %»; y la fila de R3 muestra «—» en Activo y en Timeframe (Spec RF-15: «Con 3 corridas en la base de pruebas, la tabla las muestra con su clasificación»; §8.2 Corridas; S14)
  · **Verifica:** `apps/dashboard/app/backtest/page.test.tsx` › «C5 · la tabla muestra las 3 corridas»
- **C6** · Dado la misma respuesta de C5 · Cuando se pinta la página · Entonces la celda de clasificación de R1 tiene un badge con el texto «Aprobada», un `<svg` de lucide y una clase que contiene `semaforo-verde`; la de R2, un badge con el texto «Descartada», un `<svg` y una clase que contiene `semaforo-rojo`; y ningún badge de clasificación queda sin texto (Spec §3.2 «semáforo `aprobada` / `descartada`»; §8.1 y RNF-10: semáforo con texto o icono; S3)
  · **Verifica:** `apps/dashboard/app/backtest/page.test.tsx` › «C6 · semáforo con texto e icono»
- **C7** · Dado la misma respuesta de C5 · Cuando se pinta la página · Entonces el código de cada fila es un enlace `<a href="/backtest/corridas/<codigo>">` (con `encodeURIComponent`): `href="/backtest/corridas/base-e1-spx-1d-base"`, `…/base-e2-ndx-4h-base` y `…/gestion-e1-agrupado-agrupado-be_1r` (Spec §3.2 Corridas: «Abrir detalle»)
  · **Verifica:** `apps/dashboard/app/backtest/page.test.tsx` › «C7 · cada código abre su detalle»
- **C8** · Dado `searchParams` `{ estrategia: "E1", activo: "spx", timeframe: "1d", periodo: "diseno", variante: "base", clasificacion: "aprobada" }` · Cuando se pinta la página · Entonces la consulta de la lista lleva exactamente estos 6 `eq`: (`estrategia_id`, `E1`), (`activo_id`, `spx`), (`timeframe`, `1d`), (`periodo`, `diseno`), (`variante`, `base`), (`clasificacion`, `aprobada`); el HTML trae un `<form method="get">` con `<select>` de nombre `estrategia` (opciones = los `id` de `from("estrategias")`), `activo` (los `id` de `from("activos")`), `timeframe` (`1d`, `4h`), `periodo` (los 9 de Spec §6.2) y `clasificacion` (`aprobada`, `descartada`), cada uno con una primera opción «Cualquiera» de valor vacío y con la opción recibida marcada `selected`, un `<input name="variante" value="base">` y un botón «Filtrar»; y con `searchParams` `{ timeframe: "2h", periodo: "otro", clasificacion: "observacion", estrategia: "" }` la consulta de la lista no lleva ningún `eq` (un valor fuera del dominio de §6.2 o vacío se ignora; `estrategia`, `activo` y `variante` se aceptan si tienen de 1 a 64 caracteres) (Spec §3.2 y §8.2: filtros por estrategia, activo, timeframe, periodo, variante y clasificación)
  · **Verifica:** `apps/dashboard/app/backtest/page.test.tsx` › «C8 · filtros por la URL»
- **C9** · Dado que la consulta de la lista responde `[]` · Cuando se pinta la página · Entonces el HTML trae «No hay corridas que coincidan con los filtros.» y ninguna fila de datos (S2)
  · **Verifica:** `apps/dashboard/app/backtest/page.test.tsx` › «C9 · sin corridas»
- **C10** · Dado que la consulta de la lista responde `{ data: null, error: { message: "detalle interno", code: "42501" } }` · Cuando se pinta la página · Entonces el HTML trae `role="alert"` con el mensaje canónico y no contiene `detalle interno`, `42501` ni `<table`
  · **Verifica:** `apps/dashboard/app/backtest/page.test.tsx` › «C10 · error de la base con el mensaje canónico»
- **C11** · Dado `from("preregistros")` con `eq("vigente", true)` que responde `[{ id: "00000000-0000-4000-8000-000000000001" }]` y la consulta del pie (`from("backtests")` con `eq("preregistro_id", "00000000-0000-4000-8000-000000000001")`, orden por `creado_en` descendente, `limit(1)`) que responde `[{ params_hash: "a" × 64 }]` · Cuando se pinta la página sin filtros · Entonces el pie dice «params_hash vigente: » seguido de los 64 caracteres `a`; con `preregistros` que responde `[]` (o el pie sin filas) dice «params_hash vigente: sin corridas del pre-registro vigente»; y el enlace «Descargar summary.csv» tiene `href="/backtest/summary.csv"` sin filtros y `href="/backtest/summary.csv?estrategia=E1&periodo=diseno"` con `searchParams` `{ estrategia: "E1", periodo: "diseno" }` (Spec §3.2 y §8.2: pie con `params_hash` vigente; acción «descargar `summary.csv`»; S6)
  · **Verifica:** `apps/dashboard/app/backtest/page.test.tsx` › «C11 · pie con params_hash vigente y enlace a summary.csv»

*Descarga `summary.csv`*
- **C12** · Dado que la consulta responde R1 y R2 (con todas las columnas de la lista de abajo; las que no fija la convención, `null`) · Cuando se llama el GET con `new Request("https://ejemplo.invalid/backtest/summary.csv?estrategia=E1")` · Entonces la consulta a `backtests` lleva `eq("estrategia_id", "E1")` y orden por `codigo`; la respuesta es 200 con `Content-Type` que empieza con `text/csv`, `Content-Disposition` = `attachment; filename="summary.csv"`; la primera línea del cuerpo es exactamente `codigo,estrategia_id,activo_id,timeframe,periodo,variante,params_hash,fecha_inicio,fecha_fin,operaciones,saltadas_por_tamano,profit_factor,retorno_neto_pct,drawdown_max_pct,acierto_pct,ratio_promedio,expectativa_r,t_stat,peor_anio_pct,mayor_ganadora_pct,racha_perdedora,costo_promedio_r,dias_promedio,mc_dd_p95,mc_pf_p5,clasificacion,motivo,criterios_version`; siguen 2 líneas, una por corrida, en el orden de la respuesta; un `null` va vacío; un número va como `String(n)` (R1: `1.4237`); `motivo` va unido con ` | `; y un campo con coma, comilla o salto de línea va entre comillas dobles con las comillas internas duplicadas, de modo que la línea de R2 termina en `,descartada,"diseno.operaciones_min: valor 120, umbral >= 300 | diseno.profit_factor_min: valor 1.1, umbral >= 1.3",1` (Spec §3.2 Corridas: «descargar `summary.csv`»; S5)
  · **Verifica:** `apps/dashboard/app/backtest/summary.csv/route.test.ts` › «C12 · summary.csv con los filtros de la pantalla»
- **C13** · Dado que la consulta responde `{ data: null, error: { message: "detalle interno", code: "42501" } }` · Cuando se llama el GET · Entonces responde 500 con cuerpo exactamente igual al mensaje canónico y sin `detalle interno` ni `42501`
  · **Verifica:** `apps/dashboard/app/backtest/summary.csv/route.test.ts` › «C13 · error al generar summary.csv»

*Pantalla Detalle de corrida (`/backtest/corridas/[codigo]`)*
Datos de C14–C18, salvo que el criterio diga otra cosa: la consulta `from("backtests")` con `eq("codigo", "base-e2-ndx-4h-base")` responde R2 con `csv_url` = `https://ejemplo.invalid/storage/v1/object/authenticated/backtests/base-e2-ndx-4h-base/trades.csv`, `curva_url` = `…/backtests/base-e2-ndx-4h-base/curva.svg` y `metrics` = `{ "retorno_por_anio": { "2019": 3.1, "2020": 4 } }`; `storage.from("backtests").download("base-e2-ndx-4h-base/trades.csv")` responde un `Blob` con `trade_id,activo,entrada\n1,ndx,100.5\n2,ndx,101\n`; `createSignedUrl(ruta, 300, …)` responde `{ data: { signedUrl: "https://ejemplo.invalid/firmada/<ruta>" } }`.
- **C14** · Dado los datos de arriba · Cuando se pinta la página con `params` `{ codigo: "base-e2-ndx-4h-base" }` · Entonces el `<h1>` dice `base-e2-ndx-4h-base`; la cabecera muestra los rótulos «Estrategia», «Activo», «Timeframe», «Periodo», «Variante» y «params_hash» con `E2`, `ndx`, `4h`, `diseno`, `base` y los 64 `a`; `download` se llamó una sola vez con `"base-e2-ndx-4h-base/trades.csv"`; la tabla de operaciones (bajo el título «Operaciones») tiene los encabezados `trade_id`, `activo`, `entrada` y 2 filas (`1`, `ndx`, `100.5` y `2`, `ndx`, `101`); el enlace «Descargar CSV» apunta a la URL firmada de `base-e2-ndx-4h-base/trades.csv` pedida con `{ download: true }`; y el enlace «Volver a Corridas» tiene `href="/backtest"` (Spec RF-15: «el detalle carga el CSV desde Storage»; §8.2 Detalle: cabecera y tabla de operaciones)
  · **Verifica:** `apps/dashboard/app/backtest/corridas/[codigo]/page.test.tsx` › «C14 · cabecera y operaciones desde Storage»
- **C15** · Dado los datos de arriba · Cuando se pinta la página · Entonces hay una tarjeta por métrica de RN-27 con estos rótulos, en este orden: «Operaciones», «Saltadas por tamaño», «Profit factor neto», «Retorno neto», «Drawdown máximo», «Acierto», «Ratio ganancia/pérdida», «Expectativa (R)», «t-stat», «Peor año», «Mayor ganadora (% del neto)», «Racha perdedora máxima», «Costo promedio (R)», «Días promedio en mercado», «Monte Carlo DD P95», «Monte Carlo PF P5»; «Operaciones» muestra «120», «Profit factor neto» «1,1», «Drawdown máximo» «30 %» y «t-stat» «1,5»; cada métrica `null` muestra «—»; y una tabla «Retorno por año» tiene las filas `2019` · «3,1 %» y `2020` · «4 %» (formato de S14; las métricas `_pct` y `mc_dd_p95` llevan « %», un espacio y el signo) (Spec §3.2 «Métricas (RN-27)»; §5.4 RN-27; §8.2 «tarjetas de métricas»)
  · **Verifica:** `apps/dashboard/app/backtest/corridas/[codigo]/page.test.tsx` › «C15 · tarjetas de métricas de RN-27»
- **C16** · Dado los datos de arriba · Cuando se pinta la página · Entonces bajo el título «Curva de capital» hay un `<img src="https://ejemplo.invalid/firmada/base-e2-ndx-4h-base/curva.svg" alt="Curva de capital de base-e2-ndx-4h-base">` (URL firmada pedida con `createSignedUrl("base-e2-ndx-4h-base/curva.svg", 300)`), el enlace «Descargar curva» apunta a la URL firmada pedida con `{ download: true }`, y ningún `src` ni `href` del HTML contiene `/object/authenticated/` (Spec §3.2: «curva de capital (imagen de Storage)», «Descargar CSV y curva»; S7)
  · **Verifica:** `apps/dashboard/app/backtest/corridas/[codigo]/page.test.tsx` › «C16 · curva desde Storage con URL firmada»
- **C17** · Dado R2 · Cuando se pinta la página · Entonces bajo el título «Criterios» hay una tabla con los encabezados «Criterio», «Valor», «Umbral», «Resultado» y 2 filas: `diseno.operaciones_min` · `120` · `>= 300` · «✗ No cumple» y `diseno.profit_factor_min` · `1.1` · `>= 1.3` · «✗ No cumple»; dado R1 (`aprobada`, `motivo` `[]`, `criterios_version` 1), la zona dice «✓ Cumple todos los criterios pre-registrados (versión 1).» y no hay ninguna fila «✗ No cumple»; y dado R2 con `motivo` `["periodo guardian: sin criterios pre-registrados"]`, hay una fila con ese texto entero en «Criterio», «—» en «Valor» y en «Umbral» y «✗ No cumple» (Spec §3.2: «motivos de descarte, criterios evaluados uno a uno»; §8.2: «criterio · valor · umbral · ✓/✗ con texto»; formato de `motivo` de RF-11; S4)
  · **Verifica:** `apps/dashboard/app/backtest/corridas/[codigo]/page.test.tsx` › «C17 · criterios desde el motivo»
- **C18** · Dado, en cada caso por separado: (a) `download` responde `{ data: null, error: { message: "detalle interno" } }`; (b) `csv_url` `null`; (c) `createSignedUrl` de la curva responde `{ data: null, error: { message: "detalle interno" } }`; (d) la consulta de `backtests` responde `{ data: null, error: null }`; (e) la consulta de `backtests` responde `{ data: null, error: { message: "detalle interno", code: "42501" } }` · Cuando se pinta la página · Entonces (a) y (b): la zona «Operaciones» trae `role="alert"` con el mensaje canónico, sin tabla de operaciones, y la cabecera y las métricas se pintan igual (en (b) `download` no se llama); (c): la zona «Curva de capital» trae `role="alert"` con el mensaje canónico y sin `<img`, y el resto se pinta igual; (d): lanza `NEXT_NOT_FOUND`; (e): el HTML trae `role="alert"` con el mensaje canónico, sin cabecera de corrida y sin `NEXT_NOT_FOUND`; y en ningún caso el HTML contiene `detalle interno` ni `42501`
  · **Verifica:** `apps/dashboard/app/backtest/corridas/[codigo]/page.test.tsx` › «C18 · errores por zona y corrida inexistente»

*Funciones puras (`lib/backtest/corridas.ts`)*
- **C19** · Dado las URL `https://ejemplo.invalid/storage/v1/object/authenticated/backtests/base-e2-ndx-4h-base/trades.csv`, `https://ejemplo.invalid/storage/v1/object/authenticated/otro-bucket/x.csv`, `https://ejemplo.invalid/storage/v1/object/public/backtests/x.csv`, `https://ejemplo.invalid/storage/v1/object/authenticated/backtests/../x.csv` y `null` · Cuando se pide la ruta en el bucket de cada una · Entonces la primera da `base-e2-ndx-4h-base/trades.csv` y las otras cuatro dan `null` (la página las trata como error de la zona, C18)
  · **Verifica:** `apps/dashboard/lib/backtest/corridas.test.ts` › «C19 · ruta en el bucket desde csv_url y curva_url»
- **C20** · Dado el texto `trade_id,nota\n1,"con, coma"\n2,"dice ""hola"""\n` · Cuando se lee como CSV · Entonces da el encabezado `["trade_id","nota"]` y las filas `["1","con, coma"]` y `["2","dice \"hola\""]`; y dado `""` da encabezado y filas vacíos sin lanzar
  · **Verifica:** `apps/dashboard/lib/backtest/corridas.test.ts` › «C20 · lectura del CSV de operaciones»

*Entrada con magic link (`/entrar`, S1)*
- **C21** · Dado `next/headers` con la cabecera `origin` = `https://radar.ejemplo.invalid` y un `FormData` con `correo` = `persona@ejemplo.invalid` · Cuando se llama `enviarEnlace(estadoPrevio, formData)` · Entonces `auth.signInWithOtp` se llama una vez con exactamente `{ email: "persona@ejemplo.invalid", options: { emailRedirectTo: "https://radar.ejemplo.invalid/auth/confirmar", shouldCreateUser: false } }` y devuelve `{ estado: "enviado" }` (Spec §8.3 «Entrar: Correo → magic link»; DE-08; `supabase/config.toml:185` registro cerrado)
  · **Verifica:** `apps/dashboard/app/entrar/acciones.test.ts` › «C21 · envía el magic link sin crear usuarios»
- **C22** · Dado, en cada caso por separado: (a) `signInWithOtp` que responde `{ error: { message: "detalle interno", status: 500 } }`; (b) `correo` = `sin-arroba`; (c) `correo` vacío; (d) sin cabecera `origin` · Cuando se llama `enviarEnlace` · Entonces devuelve exactamente `{ estado: "error", mensaje: "No pudimos completar la acción. Intenta nuevamente en unos segundos." }`; en (b), (c) y (d) `signInWithOtp` no se llama; y el valor devuelto nunca contiene `detalle interno` (skill `reglas-proyecto` §Mensajes)
  · **Verifica:** `apps/dashboard/app/entrar/acciones.test.ts` › «C22 · errores del envío con el mensaje canónico»
- **C23** · Dado `VistaFormularioEntrar` · Cuando se pinta con `renderToStaticMarkup` (a) con `{ pendiente: true, estado: { estado: "inicial" } }`, (b) con `{ pendiente: false, estado: { estado: "inicial" } }`, (c) con `{ pendiente: false, estado: { estado: "error", mensaje: <mensaje canónico> } }` y (d) con `{ pendiente: false, estado: { estado: "enviado" } }` · Entonces (a) el botón tiene `disabled`, contiene un `<svg` con `data-icon="inline-start"` y la clase `animate-spin` y el texto «Enviando…» (con `…`, U+2026), y el `<input name="correo">` tiene `disabled`; (b) el botón dice «Enviar enlace» sin `disabled` y el input es `type="email"` y `required` sin `disabled`; (c) hay `role="alert"` con el mensaje canónico; (d) se lee «Te enviamos un enlace a tu correo. Ábrelo en este navegador para entrar.» (Spec §8.1 Regla D; S2)
  · **Verifica:** `apps/dashboard/app/entrar/formulario-entrar.test.tsx` › «C23 · Regla D en Entrar»
- **C24** · Dado `exchangeCodeForSession` simulado · Cuando se llama el GET de `/auth/confirmar` con (a) `?code=abc` y respuesta `{ error: null }`, (b) `?code=abc` y respuesta `{ error: { message: "detalle interno" } }`, (c) sin `code`, (d) `?code=abc&next=https://otro.invalid` · Entonces (a) y (d) llaman `exchangeCodeForSession("abc")` y responden 307 con `Location` que termina en `/backtest` (el parámetro `next` se ignora); (b) y (c) responden 307 con `Location` que termina en `/entrar?error=1` (en (c) sin llamar `exchangeCodeForSession`); y la página `/entrar` pintada con `searchParams` `{ error: "1" }` trae `role="alert"` con el mensaje canónico
  · **Verifica:** `apps/dashboard/app/auth/confirmar/route.test.ts` › «C24 · canje del enlace y vuelta a la consola»
- **C25** · Dado `apps/dashboard/app/entrar/formulario-entrar.tsx` y `apps/dashboard/app/layout.tsx` · Cuando se revisan · Entonces el formulario usa `useActionState` con `enviarEnlace`, muestra el resultado con `toast.success` (enviado) y `toast.error` (error), y el layout pinta `<Toaster` (Spec §8.1: «resultado por toast sonner + Alert destructive»; el toast no se puede pintar con `renderToStaticMarkup`, por eso grep)
  · **Verifica:** `grep -c "useActionState" apps/dashboard/app/entrar/formulario-entrar.tsx` ≥ 1 · `grep -cE "toast\.(success|error)\(" apps/dashboard/app/entrar/formulario-entrar.tsx` ≥ 2 · `grep -c "<Toaster" apps/dashboard/app/layout.tsx` ≥ 1

*Solo lectura, innegociables y gate*
- **C26** · Dado el código de IF-01 y la respuesta de C5 · Cuando se revisa el código y se pinta la página de Corridas · Entonces `grep -rnE --exclude-dir=.fabrica --exclude=*.test.ts --exclude=*.test.tsx "\.(insert|update|upsert|delete|rpc)\(" apps/dashboard/app/backtest apps/dashboard/lib/backtest` no devuelve nada (código 1) y el HTML de Corridas tiene exactamente un `<button`, el «Filtrar» del formulario GET (Spec §3.2 «Solo lectura»; §1.5 regla 10)
  · **Verifica:** el grep citado · y `apps/dashboard/app/backtest/page.test.tsx` › «C26 · Corridas sin botones de escritura»
- **C27** · Dado `apps/dashboard` · Cuando se revisa · Entonces sin salida (código 1) cada uno de: `grep -rnE --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.fabrica "@radix-ui|asChild" apps/dashboard`; `grep -rnE --include=*.ts --include=*.tsx --include=*.css --exclude=globals.css --exclude=*.test.ts --exclude=*.test.tsx --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.fabrica "#[0-9A-Fa-f]{6}\b" apps/dashboard`; `grep -rnE --exclude-dir=node_modules --exclude-dir=.next --exclude=*.test.ts --exclude=*.test.tsx --exclude-dir=.fabrica "SUPABASE_SECRET_KEY|service_role|NEXT_PUBLIC_" apps/dashboard`; además `grep -c "@radix-ui" pnpm-lock.yaml` imprime `0` y `find apps/dashboard \( -name node_modules -o -name .next \) -prune -o -name 'tailwind.config.*' -print` no imprime nada (Spec §8.1; skill `stack-app` §Innegociables; RNF-04)
  · **Verifica:** los cinco comandos citados
- **C28** · Dado `proxy.ts` con `@supabase/ssr` simulado · Cuando se llama `proxy(new NextRequest("https://ejemplo.invalid/backtest"))` · Entonces `createServerClient` recibe `"https://ejemplo.invalid"` y `"clave-publica-de-prueba"`, `auth.getUser` se llama una vez y la respuesta no es una redirección (sin cabecera `Location`); con las variables borradas devuelve una respuesta sin `Location` y sin llamar `createServerClient`; y `config.matcher` excluye `_next/static`, `_next/image` y `favicon.ico` (la redirección a `/entrar` es de `exigirSesion()`, C1)
  · **Verifica:** `apps/dashboard/proxy.test.ts` › «C28 · proxy solo refresca la sesión»
- **C29** · Dado `apps/dashboard/package.json` · Cuando se ejecuta `node -e "const p=require('./apps/dashboard/package.json');const ok=['next','react','react-dom','@supabase/ssr','@supabase/supabase-js','lucide-react','sonner','clsx','tailwind-merge','class-variance-authority','@base-ui/react','tailwindcss','@tailwindcss/postcss','@types/react','@types/react-dom','@types/node','typescript','vitest'];const d=p.dependencies||{},v=p.devDependencies||{};const malos=[...Object.keys({...d,...v}).filter(k=>!ok.includes(k)),...Object.entries({...d,...v}).filter(([,x])=>!/^\d+\.\d+\.\d+$/.test(x)).map(([k])=>k)];if(!/^16\.2\./.test(d.next||'')||!/^19\.2\./.test(d.react||'')||p.name!=='dashboard'||!(p.scripts&&p.scripts.typecheck&&p.scripts.test&&p.scripts.build))malos.push('base');console.log(malos.join(','));process.exit(malos.length?1:0)"` en la raíz · Entonces sale con código 0: solo dependencias de la lista (en `dependencies` o `devDependencies`), todas con versión exacta, Next 16.2.x y React 19.2.x en `dependencies`, y los tres scripts del gate (Spec §2.2; `CLAUDE.md` §Dependencias: versión exacta; la lista cubre también la de RF-16 S12)
  · **Verifica:** el comando citado
- **C30** · Dado el repo con dependencias instaladas (`test -d node_modules || pnpm install --frozen-lockfile`) y sin variables de Supabase en el entorno · Cuando se ejecutan `pnpm --filter dashboard typecheck`, `pnpm --filter dashboard test` y `pnpm --filter dashboard build` · Entonces los tres salen con código 0
  · **Verifica:** los tres comandos citados
- **C31** · Dado `apps/dashboard/app/globals.css` · Cuando se revisa · Entonces trae `@theme` y cada una de estas líneas: `--color-acento: #0F766E;`, `--color-acento-hover: #115E59;`, `--color-semaforo-verde: #15803D;`, `--color-semaforo-ambar: #D97706;`, `--color-semaforo-rojo: #B91C1C;` (Spec §8.1 paleta; skill `stack-app`: tokens en `@theme`)
  · **Verifica:** `grep -c "@theme" apps/dashboard/app/globals.css` ≥ 1 · `grep -cF -- "--color-acento: #0F766E;" apps/dashboard/app/globals.css` = 1, y así con las otras cuatro líneas

## 6. Riesgos y supuestos
- **Riesgo de datos:** IF-01 no escribe en la base ni en Storage (C26): lee `backtests`, `estrategias`, `activos` y `preregistros` y descarga objetos del bucket `backtests` con la sesión del usuario bajo RLS. La única acción con efecto fuera es `/entrar`, que pide a Supabase Auth enviar un correo, solo cuando alguien lo usa y nunca crea usuarios (`shouldCreateUser: false`); los tests simulan todo. Sin migraciones ni escrituras al orquestador (n8n no existe en la Tanda 1).
- **Riesgo de seguridad:** solo la clave `publishable`, leída en el servidor (nunca `NEXT_PUBLIC_*`, nunca la `secret`: C3, C27); URL y clave desde el entorno, sin ref fijo; las URL firmadas de Storage duran 300 s y solo las pide un usuario con sesión que pasa la política de lectura de RF-12; `/auth/confirmar` siempre vuelve a `/backtest` e ignora cualquier destino de la URL (C24, sin redirección abierta); los errores nunca muestran el cuerpo del servicio (C10, C13, C18, C22).
- **Nivel esperado: alto.** Lo suben `apps/dashboard/package.json` y `pnpm-lock.yaml` (dependencias), `apps/dashboard/next.config.ts` (configuración de Next), `apps/dashboard/proxy.ts` (sucesor del middleware de autenticación), `apps/dashboard/tsconfig.json` y `apps/dashboard/vitest.config.ts` (tabla de `scripts/fabrica/riesgo.mjs`). Los dos Route Handlers (`summary.csv/route.ts`, `auth/confirmar/route.ts`) son capa de servidor (al menos medio por juicio). La tanda entera ya es alta; nunca auto-merge.
- **S1** · `/entrar` y `/auth/confirmar` entran aquí: RF-15 exige redirigir a `/entrar`, la Tanda 1 debe dejar la consola para leer corridas (Spec §3.1 (d)) y la pantalla «Entrar» de §8.3 no tiene RF que la construya (está en §4.4/§8.3, IF-02, sin RF propia); sin ella IF-01 no se podría abrir hasta la Tanda 2. Se hace lo mínimo que §8.3 describe (correo → magic link) · Fuente: Spec §3.3 RF-15, §3.1, §4.4, §8.3, DE-08; issue §Respuestas (supuesto conservador). Ver P4.
- **S2** · Los textos que la Spec no fija los fija esta spec, en español con tuteo y sin exclamaciones, y van a los pendientes del PR para que Sergio los mire: títulos y rótulos de C5, C8, C14–C17 y C23; «Cualquiera», «Filtrar», «No hay corridas que coincidan con los filtros.», «params_hash vigente: sin corridas del pre-registro vigente», «✓ Cumple todos los criterios pre-registrados (versión N).», «✗ No cumple», «Volver a Corridas», «Enviar enlace», «Enviando…» y «Te enviamos un enlace a tu correo. Ábrelo en este navegador para entrar.». Los valores de dominio (`E1`, `spx`, `diseno`, `base`) se muestran tal cual están en la base · Fuente: Spec §8.1 (idioma), §14 (glosario); issue §Respuestas.
- **S3** · Semáforo de dos estados: `aprobada` en verde `#15803D` con icono de visto y `descartada` en rojo `#B91C1C` con icono de cruz, ambos con texto; IF-01 no tiene estado «sistema» ni «cerrar» · Fuente: Spec §3.2 («semáforo `aprobada` / `descartada`»), §8.1 (paleta). Ver P5.
- **S4** · La tabla de criterios sale solo de `motivo` y `criterios_version` (lo que guardó `clasificar_backtest()`): una fila «✗ No cumple» por motivo, con valor y umbral partidos del formato de RF-11; si la corrida está `aprobada` y `motivo` vacío, una sola línea «✓ Cumple todos…». No muestra uno a uno los criterios que se cumplen porque la base no guarda esa evaluación y calcularla en la pantalla sería lógica de negocio en la UI · Fuente: Spec §6.2 (`motivo text[]`, `criterios_version`), RF-11 §3 SÍ (formato del motivo); skill `reglas-proyecto` §Cero lógica de negocio. Ver P1.
- **S5** · `summary.csv` se genera en el servidor desde `backtests`, con los filtros de la pantalla y las columnas de C12 (las de §6.2 menos `id`, `preregistro_id`, `csv_url`, `curva_url`, `metrics` y `creado_en`); siempre calza con la tabla y no depende de que alguien suba el archivo · Fuente: Spec §3.2 y §8.2 (acción «descargar `summary.csv`»), §2.5 («summary.csv se sube a Storage», sin RF que lo suba); RF-12 §3 NO. Ver P2.
- **S6** · «`params_hash` vigente» = el `params_hash` de la corrida más reciente (`creado_en`) del pre-registro `vigente` · Fuente: Spec §3.2, §6.2 (`preregistros.vigente`); RF-10 S12 (un `params_hash` por versión de `params.yaml`). Ver P3.
- **S7** · La curva y las descargas usan URL firmadas de 300 s pedidas en el servidor (`createSignedUrl`): un `<img>` del navegador no puede mandar la sesión al punto autenticado de Storage · Fuente: Spec §3.2 («imagen de Storage», «Descargar CSV y curva»); RF-12 S1.
- **S8** · `variante` se filtra con un campo de texto (sus valores no tienen dominio cerrado en §6.2); los demás filtros son listas · Fuente: Spec §6.2 `backtests`.
- **S9** · Sin dependencias de testing nuevas: las páginas y la vista del formulario se prueban pintando HTML con `react-dom/server`; por eso la página es la única función `async` y la vista de Entrar se separa del estado (`VistaFormularioEntrar`). El toast se verifica con grep (C25) · Fuente: skill `stack-app` §Tests («sin dependencias de testing nuevas»).
- **S10** · Las dependencias de C29 son las del stack de Spec §2.2 más las que shadcn necesita para `cn` y las variantes (`clsx`, `tailwind-merge`, `class-variance-authority`) y el cliente de Supabase para Next (`@supabase/ssr` con `@supabase/supabase-js`); `@base-ui/react` solo si un componente de `components/ui/` lo importa. La lista de C29 incluye la de RF-16 S12, así que un mismo `package.json` cumple las dos specs. El constructor fija la versión exacta que instala · Fuente: Spec §2.2; `CLAUDE.md` §Dependencias; `01-spec-RF-16.md` S12.
- **S11** · Lo que no está en el repo y hace Sergio (va a los pendientes del PR): crear el proyecto en Vercel con raíz `apps/dashboard` (D-05), cargar `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` en sus ambientes y agregar `<dominio>/auth/confirmar` a las URL de redirección de Auth de `iapro-dev` y `iapro-qa`; y que su correo exista en `auth.users` con fila en `usuarios` (registro cerrado). Sin eso la consola compila pero no se puede abrir · Fuente: `docs/brain/ambientes.md`, `supabase/config.toml:172` y `:185`, Spec §6.1.
- **S12** · Columnas y políticas que se leen las crean RF-02 (`preregistros`), RF-11/RF-12 (`backtests`, lectura con `es_lector()`) y RF-12 (bucket `backtests` y su lectura); un usuario con sesión pero sin fila en `usuarios` ve la tabla vacía (C9), porque RLS no le devuelve filas · Fuente: specs de RF-02, RF-11 y RF-12 de esta tanda; Spec §6.1.
- **S13** · «Con 3 corridas en la base de pruebas» se prueba con el cliente simulado (C5); verlo contra `iapro-dev` real necesita las corridas de RF-18 y el despliegue de S11: en la nube de la fábrica queda «NO VERIFICABLE» · Fuente: skill `plataforma-datos` §Nunca en tests; referencia §Dónde se compila.
- **S14** · Un solo formato de números en la consola, el de RF-16 S13: `Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 })` (hasta 2 decimales, sin ceros de relleno: `1.1` → «1,1», `30` → «30»), « %» con un espacio para porcentajes y «—» para `null`, en `apps/dashboard/lib/formato.ts`. Así Corridas, Detalle y Combinaciones muestran igual el mismo número y no hay dos formateadores · Fuente: `01-spec-RF-16.md` S13 y §4; Spec §8.1 (español); skill `reglas-proyecto` §Mensajes.
- RNF-07: las pantallas de esta RF no muestran fechas ni horas (§8.2 no las pide en estas zonas); no aplica.
- Ningún comando ni grep de «Verifica» se corrió antes de escribirlo: esta sesión no tiene terminal; son literales simples que mide el probador o el auditor. Las búsquedas recursivas de C26 y C27 llevan su exclusión de la carpeta de la fábrica (`--exclude-dir=`) antes del patrón (FA-137), como RF-16 C22 e INT-1 C6.

## 7. Preguntas abiertas
- P1 · La tabla de criterios del Detalle pide «✓/✗» por criterio, pero la base solo guarda en `motivo` los que fallan: ¿basta con S4, o `clasificar_backtest()` debe guardar la evaluación de todos los criterios (columna nueva, cambio de RF-11)? · **Bloquea:** no · **Se resuelve con:** Spec §3.2, §8.2 Detalle y §6.2 `backtests`
- P2 · ¿`summary.csv` de la pantalla es el archivo que escribe la matriz en `results/` y se sube a Storage (§2.5), o el que se genera desde la base (S5)? · **Bloquea:** no · **Se resuelve con:** Spec §2.5 y §3.2
- P3 · ¿Qué es el «`params_hash` vigente» del pie: el de la última corrida del pre-registro vigente (S6) o el `canonical_hash` del pre-registro? · **Bloquea:** no · **Se resuelve con:** Spec §3.2 y §6.2
- P4 · La pantalla «Entrar» está en §8.3 (IF-02, Tanda 2) sin RF propia y RF-15 redirige a ella: ¿se confirma que la Tanda 1 la construye (S1)? · **Bloquea:** no · **Se resuelve con:** Spec §4.4, §8.3 y §3.3 RF-15
- P5 · ¿`descartada` va en rojo (S3) o en ámbar? La paleta asigna rojo a «sistema» y ámbar a «cerrar / atención», pensados para IF-02 · **Bloquea:** no · **Se resuelve con:** Spec §8.1 y §3.2

## 8. Fuera de la Spec
- Lo que la Spec no detalla (textos, columnas de `summary.csv`, color de `descartada`, fuente del `params_hash` vigente, formato de números) lo fija esta spec como supuesto en §6 y va a los pendientes del PR; no son reglas de trading.
- Mostrar el informe por estrategia (RF-13) en IF-01: RF-13 §3 NO lo deja a RF-15 a RF-17, pero ninguna fila de Spec §3.2 ni §8.2 lo pide. Queda fuera; si Sergio lo quiere en la consola, es un cambio de la Spec (pendiente del PR).

---

<!-- 01-spec-RF-16.md -->
# Spec · tarea 7 · RF-16 · IF-01 Estrategias y combinaciones (solo lectura) y la RPC `decidir_combinacion`

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 7 «IF-01», junto con RF-15 y RF-17)

## 1. Objetivo
Deja escrita, por código y sin que nadie la elija a mano, la decisión `activa` / `descartada` de cada combinación
estrategia + activo + timeframe que llegó al fuera de muestra. Una función pura aplica RN-28 a RN-30 sobre las corridas
de `backtests`; la orden `pnpm backtest decidir` la guarda con la RPC `decidir_combinacion()` (la llama la corrida de
RF-18); la tabla `combinaciones` guarda el resultado con su historial. Sergio la lee en `/backtest/combinaciones`, una
pantalla de solo lectura sin botones de decisión: él solo confirma la Puerta 1.

## 2. Contexto (fuentes)
- Spec §3.3 RF-16: requisito y «Listo cuando». La RPC rechaza con `P0001` y el mensaje «La combinación no tiene fuera de muestra registrado» si falta la corrida `prueba`. Con las 30 filas de prueba de RF-11, la decisión automática coincide con la de RN-30 calculada a mano. La pantalla no tiene botones de decisión. Fija `decidido_por` = «criterios pre-registrados» y que la RPC se llama tras el bloque `prueba`.
- Spec §3.2: ruta base `/backtest`, «Solo lectura». Fila «Estrategias y combinaciones»: ruta `/backtest/combinaciones`; por estrategia 5 activos × 2 timeframes con estado, PF neto, t-stat, DD P95 y enlaces a sus corridas; agregado por estrategia; no vistos; fuera de muestra. Fila «Detalle de corrida»: ruta `/backtest/corridas/[codigo]`.
- Spec §8.2, fila «Estrategias y combinaciones»: zonas (matriz, agregado, no vistos, fuera de muestra, «decisión aplicada por criterios, con su motivo (sin botón, RF-16)»); datos `backtests` y `combinaciones`; acciones «— (solo lectura)». Spec §8.1: Server Components; tokens en `@theme`; shadcn sobre `@base-ui/react`, sin Radix ni `asChild`; mensaje canónico; semáforo con texto; español con tildes.
- Spec §5.5: RN-28 (in-sample agrupado, «activos con PF ≥ 1,0: ≥ 3 de 5», robustez en las 6 variantes, no vistos), RN-29 (fuera de muestra), RN-30 (decisión por estrategia y por activo, «PF ≥ 1,0 y el tamaño es ejecutable», Puerta 1 = una estrategia `activa` en ≥ 3 de 5 activos, «No existe observación») y RN-31 (desplome de una variante). Spec §5.8: no elegir el mejor de muchos.
- Spec §6: convenciones. §6.1: `es_lector()`; escribe solo el service role o una RPC. §6.2, fila `combinaciones`: columnas; «Solo por RPC `decidir_combinacion()`; historial en `combinaciones_historial` por trigger»; «Es la única tabla que el radar consulta». §6.2, filas `backtests`, `estrategias` y `preregistros`. §6.4, fila `decidir_combinacion(estrategia, activo, timeframe, decision, motivo)`: «Exige corrida `prueba` registrada; nunca observación».
- Spec §10 RNF-03 (idempotencia), RNF-04 (RLS), RNF-07 (UTC en la base; la UI muestra la hora de Chile). §11 RT-08 (tests sin base remota ni red).
- Issue #7 §Respuestas (issue.md:24, :26, :28): «Decisión por combinación (RF-16): la aplica backtest-corrida.yml con RN-28 a RN-30; la pantalla es de solo lectura»; «Interfaz (RF-15 a RF-17): la fábrica la construye con §8.1 y §8.2; sin v0»; «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador … y déjalo en los pendientes del PR». Por eso los huecos de §7 no bloquean y llevan su supuesto en §6.
- Plan de la llave `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md`, fila RF-16: es solo índice («si algo choca, manda la Spec»).
- Specs hermanas leídas (todas las de la tanda ya existen, 27-nov-2026):
  - `01-spec-RF-11.md` §3 NO deja aquí «la decisión por combinación y por estrategia …, la tabla `combinaciones` y `decidir_combinacion()`». Su §3 SÍ crea el fixture de 30 filas `packages/radar-core/fixtures/clasificacion/filas.json` (su C10), que usa RF-16.
  - `01-spec-RF-12.md` §3 NO: «la tabla `combinaciones`, `combinaciones_historial` y `decidir_combinacion()` (→ RF-16)».
  - `01-spec-RF-02.md` §3 NO: «`combinaciones` y `decidir_combinacion()` (→ RF-16)». Su C7 fija en `criteria.yaml` `decision.activo_pf_min` 1.0, `decision.puerta1_activos_min` 3, `diseno.activos_pf_1_min` 3 y `robustez.variantes` 6.
  - `01-spec-RF-10.md` §3 NO: «`decidir_combinacion()` (→ RF-16)» y «la decisión final por combinación (RN-30, RF-16)». Sus S4, S8 y S10: `prueba` corre solo para las combinaciones vivas, y `metrics.json` trae `variante_gestion` y `veto_macro`.
  - `01-spec-RF-13.md` §3 NO deja aquí la decisión por combinación y `results/decision.json`; su S10 no lee `decision.json`; su P1 pregunta si RF-16 reutiliza `evaluarEstrategia` (respuesta en S15 y P4).
  - `01-spec-RF-14.md` §3 NO deja aquí la decisión; lee `combinaciones` con `decision=eq.activa` por REST con la clave de servicio (su C2 y S8) y necesita `params_hash`, `variante_gestion` y `veto_macro` llenos (su P4: los llena la RPC, S7).
  - `01-spec-RF-15.md` §3 SÍ crea la base de `apps/dashboard` (paquete, configuración, `globals.css` con los tokens de su C31, layout, `lib/supabase/servidor.ts` con `crearClienteServidor()`, `components/ui/` con `alert`, `badge`, `card` y `table`, y `components/backtest/semaforo-clasificacion.tsx`) y el formato de números de `lib/backtest/corridas.ts` (su C15). Su §3 NO deja aquí «Las pantallas Estrategias y combinaciones y la RPC `decidir_combinacion()`».
  - `01-spec-RF-17.md` §3 SÍ crea `horaDeChile(iso)` en `lib/backtest/hora-chile.ts` (su C15).
  - `01-spec-RF-18.md` §3 SÍ invoca `["decidir"]` tras `["informe"]` (su C10) y §3 NO deja aquí el cálculo y la llamada a la RPC; su S6 espera la migración `0006` de RF-16 y usa `0007`; su S12 arma el resumen «Puerta 1» leyendo `combinaciones` (C18).
  - `01-spec-INT-1.md`: §3 SÍ exige la sesión en `app/backtest/layout.tsx` y pinta el menú; su S3 fija que la corrida agrupada va con `activo_id` y `timeframe` `null`; une RF-16 C1, C11, C14, C15, C17–C20 y C23, «datos de ejemplo» y «caso activa» (sus C2, C4, C5, C7 y C10).
  - Grep `→ RF-16` y `→ #7 RF-16` en las specs: todo lo que dejan a RF-16 está en §3 SÍ.
- ADR-001 (las migraciones llegan a `iapro-dev` solo por GitHub Actions) · ADR-002 (backtest en TypeScript).
- Skills: `plataforma-datos` (RLS en toda tabla; RPC `security definer` con `search_path = ''`; nunca `UPDATE` directo a `combinaciones`; pgTAP por tabla y por RPC; mocks), `stack-app` (§Innegociables; Server Component por defecto; Vitest co-ubicado sin dependencias de testing nuevas), `reglas-proyecto` (cero lógica de negocio en la UI; mensaje canónico; semáforo con texto; §1.5 reglas 3, 4 y 10).
- Mapa: RF-16, RN-28, RN-29 y RN-30 sin ⚠.
- Premisa medida (FA-48, 27-nov-2026):
  - `apps/` y `packages/` no existen en la rama (Glob vacío).
  - `supabase/migrations/` trae solo `0001_base.sql` y `0002_backtest.sql`; ninguna nombra `combinaciones`.
  - `.gitignore` ya ignora `.next/` y `next-env.d.ts`.
  - `scripts/producto/supabase-validar.mjs` exige `enable row level security` en la misma migración para cada `create table`, también para `combinaciones_historial`.
  - Nada de RF-16 está hecho.

## 3. Alcance
**SÍ**
- Migración con:
  - la tabla `public.combinaciones`, con las columnas de §6.2, una sola fila por `(estrategia_id, activo_id, timeframe)`, `decision` que solo admite `activa` o `descartada`, RLS de solo lectura (`es_lector()`), sin escritura para `anon` ni `authenticated`, y `select` para `service_role` (lo leen RF-14 y RF-18 por REST);
  - la tabla `public.combinaciones_historial`, con una fila por cada insert o update de `combinaciones` (trigger) y la misma RLS de solo lectura;
  - la RPC `public.decidir_combinacion(estrategia, activo, timeframe, decision, motivo)`, `security definer` con `search_path = ''`, que solo puede ejecutar `service_role`. La RPC:
    - rechaza con `P0001` y el mensaje literal de RF-16 si no hay una corrida `prueba` de esa combinación en el pre-registro vigente;
    - rechaza `decision` fuera de `activa` / `descartada` y un `motivo` vacío o nulo;
    - hace upsert de la fila con `params_hash`, `params`, `variante_gestion`, `veto_macro`, `backtests_ids`, `decidido_en` y `decidido_por` = `criterios pre-registrados` (S7).
- Función pura `decidirCombinaciones(filas, criterios)` en `packages/backtest`. Por cada combinación con corrida `prueba` aplica las reglas R1–R6 (S2; RN-28 a RN-31), arma el motivo con un formato fijo y calcula la Puerta 1 (RN-30).
- Orden `pnpm backtest decidir` (sin argumentos, como la invoca RF-18 C10). Lee el pre-registro vigente (exige `oos_corrido = true`) y sus corridas de `backtests` por la API REST, decide con la función pura, llama `decidir_combinacion` por cada combinación, escribe `packages/backtest/results/decision.json` e imprime «Puerta 1: sí» o «Puerta 1: no».
- Prueba de RF-16 «con las 30 filas de prueba de RF-11»: un archivo con la decisión esperada escrita a mano para las combinaciones de ese fixture, comparado con la salida de la función.
- Pantalla `/backtest/combinaciones` (Server Component, solo lectura). Lee `estrategias`, `activos`, `backtests` y `combinaciones` con el cliente de servidor de RF-15 (clave publishable, bajo RLS) y, por estrategia, muestra:
  - la matriz de los 5 activos vistos × `1d`/`4h`, con el estado de la decisión en texto, PF, t-stat y DD P95 de la corrida de diseño, y enlaces a las corridas de la combinación;
  - el motivo de la decisión, quién decidió y cuándo (hora de Chile, con `horaDeChile` de RF-17);
  - las secciones «Agregado por estrategia», «No vistos» y «Fuera de muestra», con la clasificación de cada corrida en el badge de RF-15.
  - Sin botones, sin formularios y sin RPC. Con un error de lectura muestra el mensaje canónico.
- Reutiliza sin modificarlos la base de `apps/dashboard` de RF-15 y el formateador de hora de RF-17 (mismo bloque 7, un solo constructor). Si una función de RF-15 que se necesita (el formato de números) no está exportada, solo se exporta, sin cambiar su comportamiento, y se anota en 03.

**NO**
- Que `backtest-corrida.yml` llame `pnpm backtest decidir` tras el bloque `prueba`, el resumen y el issue «Puerta 1» (→ #7 RF-18 · Spec §3.3 RF-18; `01-spec-RF-18.md` §3 SÍ «`informe`; `decidir` (RF-16); y escribe `results/puerta1.md`» y C10).
- La redirección a `/entrar` sin sesión en `/backtest/combinaciones` y el menú de la consola (→ #7 INT-1 · Spec §3.3 RF-15 «sin sesión redirige a `/entrar`», §3.2; `01-spec-INT-1.md` §3 SÍ, layout de `/backtest` con `exigirSesion()` y menú). Aquí, sin sesión, RLS no devuelve filas y la matriz queda «Sin decisión».
- La base de `apps/dashboard` (paquete, `tsconfig`, Next, Vitest, `globals.css`, layout, cliente de servidor, `components/ui/`, `pnpm-lock.yaml`) y las pantallas Corridas y Detalle (→ #7 RF-15 · Spec §3.3 RF-15; `01-spec-RF-15.md` §3 SÍ y §4).
- Las pantallas Pre-registro y Datos y el formateador `horaDeChile` (→ #7 RF-17 · Spec §3.3 RF-17; `01-spec-RF-17.md` §3 SÍ).
- Clasificar una corrida o tocar `clasificar_backtest()`, `criterios`, `backtests` o su fixture de 30 filas (→ #7 RF-11 y RF-12 · Spec §3.3): aquí se leen tal cual.
- Calcular «vivas», correr bloques o recalcular métricas desde `trades.csv` (→ #7 RF-10 · Spec §3.3 RF-10).
- El informe por estrategia y `evaluarEstrategia` (→ #7 RF-13 · Spec §3.3 RF-13; S15).
- Leer `combinaciones` para los fixtures de equivalencia (→ #7 RF-14 · Spec §3.3 RF-14).
- Cambiar `estrategias.activa` (la Spec no dice quién la escribe; el radar consulta solo `combinaciones`, §6.2; ver P3).
- Un botón, formulario, Server Action, Route Handler o llamada a una RPC desde `apps/dashboard`. Tampoco un estado intermedio («observación», «en revisión»): RN-30.
- Editar `packages/backtest/config/**` (pre-registro, riesgo alto), las migraciones `0001`–`0005` o `0007`, ni `supabase/seed.sql`; tocar `package.json` raíz, `apps/dashboard/package.json`, `pnpm-lock.yaml`, `.github/` o `scripts/`.
- Dependencias nuevas, también de testing (se renderiza con `react-dom/server`); `packages/backtest` escribe por `fetch`, como RF-12 y RF-13.
- Correr `decidir` con variables reales desde la nube de la fábrica o desde un test (RT-08).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0006_combinaciones.sql` | crear | `combinaciones`, `combinaciones_historial`, trigger de historial, RLS, permisos y `decidir_combinacion()` (número: S9) |
| `supabase/tests/0006_combinaciones.test.sql` | crear | C14–C19 |
| `packages/backtest/src/decision/decidir.ts` | crear | `decidirCombinaciones(filas, criterios)`: reglas R1–R6, motivo y Puerta 1 (pura) |
| `packages/backtest/src/decision/decidir.test.ts` | crear | C1–C8 |
| `packages/backtest/src/decision/aplicar.ts` | crear | orden `decidir`: entorno, pre-registro vigente, corridas, llamadas a la RPC por `fetch` inyectable y `results/decision.json` |
| `packages/backtest/src/decision/aplicar.test.ts` | crear | C9–C13 |
| `packages/backtest/src/__fixtures__/decision/esperado-filas-rf11.json` | crear | decisión esperada, escrita a mano, de cada combinación con `prueba` del fixture de 30 filas de RF-11 (C7) |
| `packages/backtest/src/__fixtures__/decision/caso-activa.json` | crear | corridas inventadas de E1 con una combinación que pasa R1–R6 (C1) |
| `packages/backtest/src/cli.ts` | modificar | registrar la orden `decidir` (archivo de RF-02) |
| `apps/dashboard/app/backtest/combinaciones/page.tsx` | crear | Server Component: `leerCombinaciones()` → `armarVista()` → `VistaCombinaciones` |
| `apps/dashboard/app/backtest/combinaciones/page.test.tsx` | crear | C20–C24 |
| `apps/dashboard/components/backtest/vista-combinaciones.tsx` | crear | presentación de la matriz, la decisión y las tres secciones (sin estado ni eventos) |
| `apps/dashboard/lib/backtest/combinaciones.ts` | crear | `leerCombinaciones()` (lectura bajo RLS con `crearClienteServidor()` de RF-15) y `armarVista()` (pura: agrupa por estrategia y celda) |
| `apps/dashboard/lib/backtest/combinaciones.test.ts` | crear | C25, C26 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta RF).

Convenciones de C1–C8:
- «Fila» = objeto con las columnas de `backtests` (§6.2) que usa la decisión: `id`, `codigo`, `estrategia_id`, `activo_id` (nulo = corrida agrupada, S10), `timeframe`, `periodo`, `variante`, `profit_factor`, `clasificacion` y `metrics`.
- `criterios` = `packages/backtest/config/criteria.yaml` parseado (RF-02 C7).
- «Caso activa» = `src/__fixtures__/decision/caso-activa.json`, con estas filas de E1:
  - `diseno`: una por cada activo de `spx`, `ndx`, `xauusd`, `eurusd` y `btcusdt`, todas en `1d`, con `profit_factor` 1.4, 1.2, 1.1, 0.8 y 0.9;
  - `veto`: dos filas agrupadas, `metrics.veto_macro` `true` con PF 1.5 `aprobada` y `false` con PF 1.3 `descartada`;
  - `robustez`: 6 filas `aprobada` en `spx`-`1d`;
  - `no_visto`: una fila `aprobada` en `dax`-`1d`;
  - `prueba`: una fila `aprobada` en `spx`-`1d`.

Motivo de una `descartada` = las partes que fallan, en el orden R1…R6, unidas con « · ». Números en su forma decimal más corta (`String(n)`).

*Decisión por código (función pura, Vitest)*
- **C1** · Dado el caso activa · Cuando se llama `decidirCombinaciones(filas, criterios)` · Entonces `decisiones` trae exactamente una entrada `{ estrategia_id: "E1", activo_id: "spx", timeframe: "1d", decision: "activa", motivo: "criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados" }`. No hay decisión para combinaciones sin fila `prueba` (S1).
  · **Verifica:** `packages/backtest/src/decision/decidir.test.ts` › «C1 · combinación que pasa R1–R6 queda activa»
- **C2** · Dado el caso activa con un solo cambio en cada caso · Cuando se decide · Entonces la decisión de `spx`-`1d` es `descartada` con este `motivo`:
  - (a) la fila `diseno` de `spx`-`1d` con `profit_factor` 0.95 → `diseño: PF 0.95, umbral >= 1` (R1, RN-30 «PF ≥ 1,0»);
  - (b) sin esa fila → `diseño: sin corrida`;
  - (c) la fila `diseno` de `xauusd` con PF 0.99 → `diseño: 2 activos con PF >= 1, umbral >= 3` (R2, RN-28 «≥ 3 de 5»).
  · **Verifica:** `decidir.test.ts` › «C2 · R1 y R2: PF por activo y 3 de 5»
- **C3** · Dado el caso activa con un solo cambio en cada caso · Cuando se decide · Entonces (R3: cuenta la fila `veto` agrupada de mayor PF, y con empate la de `veto_macro` `true`; RF-10 S4; §5.8 no elegir el mejor de muchos):
  - (a) la fila `veto` de `veto_macro` `true` pasa a `descartada` → `descartada` con `diseño agrupado: descartada`;
  - (b) la fila `veto` de `veto_macro` `true` con PF 1.5 `descartada` y la de `false` con PF 1.5 `aprobada` → `descartada` con `diseño agrupado: descartada` (el empate elige la de `true`);
  - (c) sin filas `veto` → `descartada` con `diseño agrupado: sin corrida`;
  - (d) la fila `veto` de `veto_macro` `true` con PF 1.5 `descartada` y la de `false` con PF 1.6 `aprobada` → sigue `activa` (cuenta la de mayor PF, aunque sea la sin veto).
  · **Verifica:** `decidir.test.ts` › «C3 · R3: diseño agrupado con la configuración elegida»
- **C4** · Dado el caso activa con un solo cambio en cada caso · Cuando se decide · Entonces (R4: RN-28 «en las 6 variantes», RN-31; el 6 sale de `criterios.robustez.variantes`):
  - (a) una de las 6 filas `robustez` en `descartada` → `descartada` con `robustez: 5 de 6 variantes aprobadas`;
  - (b) solo 5 filas `robustez` → `descartada` con `robustez: 5 de 6 variantes aprobadas`;
  - (c) las 6 `aprobada` y una séptima fila `robustez` de `ndx`-`1d` en `descartada` → sigue `activa` (cuentan solo las de su combinación).
  · **Verifica:** `decidir.test.ts` › «C4 · R4: robustez en las 6 variantes de la combinación»
- **C5** · Dado el caso activa con un solo cambio en cada caso · Cuando se decide · Entonces:
  - (a) sin la fila `no_visto` → `descartada` con `no vistos: sin corrida` (R5);
  - (b) la fila `prueba` en `descartada` → `descartada` con `fuera de muestra: descartada` (R6, RN-29);
  - (c) la fila `diseno` de `spx`-`1d` con PF 0.95 y la `prueba` en `descartada` → `diseño: PF 0.95, umbral >= 1 · fuera de muestra: descartada` (varias partes, en orden, unidas con « · »).
  · **Verifica:** `decidir.test.ts` › «C5 · R5, R6 y motivo con varias partes»
- **C6** · Dado filas de E1 y E2 armadas para que E1 quede `activa` en `spx`-`1d`, `ndx`-`1d` y `xauusd`-`4h`, y E2 en `spx`-`1d` y `spx`-`4h` · Cuando se decide · Entonces:
  - `puerta1` es `true`;
  - `estrategias` es `[{ estrategia_id: "E1", activos_activos: ["ndx", "spx", "xauusd"] }, { estrategia_id: "E2", activos_activos: ["spx"] }]`;
  - quitando la fila `prueba` de E1 `xauusd`-`4h`, `puerta1` es `false`;
  - `decisiones` va ordenada por `estrategia_id`, `activo_id` y `timeframe` (orden de texto).
  - Regla: RN-30, «al menos una estrategia `activa` en ≥ 3 de 5 activos» (activos distintos; el 3 sale de `criterios.decision.puerta1_activos_min`).
  · **Verifica:** `decidir.test.ts` › «C6 · Puerta 1 con activos distintos»
- **C7** · Dado `packages/radar-core/fixtures/clasificacion/filas.json` (RF-11 C10), donde cada fila toma como `clasificacion` su `esperado.clasificacion`, y `src/__fixtures__/decision/esperado-filas-rf11.json` · Cuando se decide sobre esas 30 filas con el `criterios` del fixture · Entonces `decisiones` es igual (`toEqual`) al arreglo del archivo esperado, que el probador escribe a mano aplicando R1–R6 a cada combinación con fila `prueba` del fixture, y trae al menos una entrada (Spec §3.3 RF-16 «con las 30 filas de prueba de RF-11, la decisión automática coincide con la de RN-30 calculada a mano»).
  · **Verifica:** `decidir.test.ts` › «C7 · las 30 filas de RF-11 dan la decisión calculada a mano»
- **C8** · Dado cualquier salida de C1–C7 · Cuando se revisan todas las `decision` · Entonces cada una es `activa` o `descartada`, y `grep -niE "observaci" packages/backtest/src/decision/decidir.ts` no devuelve nada (código 1) (RN-30, «nunca observación»).
  · **Verifica:** `decidir.test.ts` › «C8 · solo activa o descartada» · y el grep citado

*Orden `pnpm backtest decidir` (Vitest).*

Convenciones de C9–C13:
- `fetch` es un doble inyectado. `globalThis.fetch` se reemplaza con `vi.stubGlobal` por una función que lanza «red prohibida en tests» y que nunca se llama.
- `SUPABASE_URL = "https://ejemplo.invalid"` y `SUPABASE_SECRET_KEY = "clave-de-prueba-123"`.
- Salvo que el criterio diga otra cosa, el doble responde:
  - al GET de `preregistros`: `[{ "id": "00000000-0000-4000-8000-000000000001", "oos_corrido": true }]`;
  - al GET de `backtests`: las filas del caso activa;
  - a cada POST de la RPC: 200.
- `results/` es una carpeta temporal.

- **C9** · Dado un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` · Cuando se ejecuta `decidir` · Entonces sale con código 1, el error nombra las dos variables, `fetch` no se llama y no se escribe `decision.json`.
  · **Verifica:** `packages/backtest/src/decision/aplicar.test.ts` › «C9 · sin variables no decide»
- **C10** · Dado el doble con cada respuesta por separado: (a) `[]` al GET de `preregistros`; (b) `oos_corrido: false` · Cuando se ejecuta `decidir` · Entonces:
  - las dos salen con código 1;
  - la única llamada a `fetch` es un GET a `https://ejemplo.invalid/rest/v1/preregistros` con `vigente=eq.true`;
  - el error de (a) contiene «no hay pre-registro vigente» y el de (b) contiene «el fuera de muestra no se ha corrido»;
  - no hay ningún POST a `/rest/v1/rpc/` (Spec RF-16 «tras el bloque `prueba`»; RN-25).
  · **Verifica:** `aplicar.test.ts` › «C10 · sin pre-registro vigente o sin fuera de muestra no decide»
- **C11** · Dado el doble por defecto · Cuando se ejecuta `decidir` · Entonces:
  - (a) hay un GET a `https://ejemplo.invalid/rest/v1/backtests` con `preregistro_id=eq.00000000-0000-4000-8000-000000000001`;
  - (b) hay exactamente un POST a `https://ejemplo.invalid/rest/v1/rpc/decidir_combinacion` con el cuerpo JSON exacto `{ "estrategia": "E1", "activo": "spx", "timeframe": "1d", "decision": "activa", "motivo": "criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados" }`;
  - (c) todas las llamadas llevan `apikey` y `Authorization: Bearer` con la clave;
  - (d) `results/decision.json` tiene exactamente estas claves: `preregistro_id`, `puerta1` (`false`), `estrategias` (`[{ "estrategia_id": "E1", "activos_activos": ["spx"] }]`) y `decisiones` (las de C1);
  - (e) la salida contiene «Puerta 1: no» y sale con código 0;
  - (f) ninguna URL contiene `/rest/v1/combinaciones` (Spec §6.2: `combinaciones` solo por RPC).
  · **Verifica:** `aplicar.test.ts` › «C11 · llama la RPC por combinación y deja decision.json»
- **C12** · Dado el doble con `[]` al GET de `backtests` · Cuando se ejecuta `decidir` · Entonces:
  - sale con código 0 y no hay POST a `/rest/v1/rpc/`;
  - la salida contiene «ninguna combinación con fuera de muestra» y «Puerta 1: no»;
  - `decision.json` trae `decisiones: []` y `puerta1: false`.
  · **Verifica:** `aplicar.test.ts` › «C12 · sin corridas prueba no llama la RPC»
- **C13** · Dado el doble que responde al POST de la RPC con estado 400 y cuerpo `{"message":"detalle interno"}` · Cuando se ejecuta `decidir` · Entonces:
  - sale con código 1;
  - el error contiene «400» y «E1 spx 1d»;
  - ni el error ni la salida contienen `clave-de-prueba-123` ni `detalle interno`;
  - no se escribe `decision.json`.
  · **Verifica:** `aplicar.test.ts` › «C13 · error de la RPC sin secretos ni cuerpo»

*Esquema y RPC (pgTAP, base local: `pnpm supabase test db`).* Para insertar filas de prueba en `backtests`, el test carga una fila vigente en `criterios` y una en `preregistros`, o desactiva los triggers de usuario de `backtests` dentro de su transacción (como RF-12 C14). El `rollback` lo revierte todo.

- **C14** · Dado la base local con las migraciones · Cuando corre el pgTAP · Entonces existe `public.combinaciones` con estas columnas:
  - `id` uuid con valor por defecto;
  - `estrategia_id` text no nulo, con clave foránea a `estrategias(id)`;
  - `activo_id` text no nulo, con clave foránea a `activos(id)`;
  - `timeframe` text no nulo, con check `1d`/`4h`;
  - `decision` text no nulo, con check que admite solo `activa` y `descartada`;
  - `motivo` text no nulo;
  - `params_hash` text, `params` jsonb, `variante_gestion` text, `veto_macro` boolean y `backtests_ids` uuid[];
  - `decidido_en` timestamptz no nulo;
  - `decidido_por` text no nulo.

  Además:
  - hay un índice único sobre `(estrategia_id, activo_id, timeframe)`;
  - existe `public.combinaciones_historial` con `historial_id` uuid, `registrado_en` timestamptz con valor por defecto `now()` y las mismas columnas de `combinaciones` (con `id` como `combinacion_id`);
  - las dos tablas tienen RLS activa y sus políticas son exactamente `[combinaciones_leer]` y `[combinaciones_historial_leer]` (select para `authenticated` con `es_lector()`);
  - `anon` no tiene ningún privilegio, `authenticated` solo `select` y `has_table_privilege('service_role', 'public.combinaciones', 'select')` es verdadero (lo leen RF-14 C2 y RF-18 C18 por REST).
  · **Verifica:** `supabase/tests/0006_combinaciones.test.sql` › «C14 · tablas, RLS y permisos» · y `node scripts/producto/supabase-validar.mjs` código 0
- **C15** · Dado la migración aplicada · Cuando el pgTAP consulta `pg_proc` y los privilegios · Entonces:
  - `public.decidir_combinacion(text, text, text, text, text)` existe, con `prosecdef = true` y `proconfig` que contiene `search_path=""`;
  - `has_function_privilege('service_role', …, 'execute')` es verdadero;
  - para `authenticated` y `anon` es falso.
  · **Verifica:** `0006_combinaciones.test.sql` › «C15 · RPC security definer solo para service_role»
- **C16** · Dado un pre-registro vigente y, para `E1`-`spx`-`1d`, solo una fila `diseno` en `backtests` · Cuando se llama `decidir_combinacion('E1', 'spx', '1d', 'activa', 'x')` · Entonces:
  - falla con SQLSTATE `P0001` y el mensaje exacto «La combinación no tiene fuera de muestra registrado»;
  - `combinaciones` y `combinaciones_historial` siguen sin filas;
  - lo mismo pasa si la fila `prueba` de esa combinación cuelga de un pre-registro que no es el vigente.
  · **Verifica:** `0006_combinaciones.test.sql` › «C16 · sin corrida prueba registrada rechaza» (`throws_ok(..., 'P0001', 'La combinación no tiene fuera de muestra registrado')`)
- **C17** · Dado un pre-registro vigente y, para `E1`-`spx`-`1d`, tres filas en `backtests` de ese pre-registro (`diseno`, `robustez` y `prueba`; la de `prueba` con `params_hash` = `'c'` × 64 y `metrics` = `{"variante_gestion": "be_1r", "veto_macro": true}`), más una fila `prueba` de `E1`-`ndx`-`1d` · Cuando se llama `decidir_combinacion('E1', 'spx', '1d', 'activa', 'motivo de prueba')` · Entonces hay exactamente una fila en `combinaciones` con:
  - `decision = 'activa'` y `motivo = 'motivo de prueba'`;
  - `params_hash` = `'c'` × 64, `variante_gestion = 'be_1r'` y `veto_macro = true`;
  - `params` = `estrategias.params_base` de `E1`;
  - `backtests_ids` con exactamente los 3 `id` de `spx`-`1d` (sin el de `ndx`);
  - `decidido_por = 'criterios pre-registrados'` y `decidido_en` no nulo.

  Además, `combinaciones_historial` tiene 1 fila con esos mismos valores.
  · **Verifica:** `0006_combinaciones.test.sql` › «C17 · registra la decisión con sus corridas»
- **C18** · Dado el estado final de C17 · Cuando se llama otra vez `decidir_combinacion('E1', 'spx', '1d', 'descartada', 'otro motivo')` · Entonces:
  - `combinaciones` sigue con 1 fila para esa combinación, ahora con `decision = 'descartada'` y `motivo = 'otro motivo'`;
  - `combinaciones_historial` tiene 2 filas: la primera `activa` y la segunda `descartada` (RNF-03; historial por trigger, §6.2).
  · **Verifica:** `0006_combinaciones.test.sql` › «C18 · decidir otra vez actualiza y deja historial»
- **C19** · Dado el estado de partida de C17 · Cuando se llama `decidir_combinacion` con `decision` = `'observación'`, luego con `'activa'` y `motivo` = `''`, y luego con `motivo` nulo · Entonces:
  - las tres fallan con SQLSTATE `22023` y no dejan filas en `combinaciones` ni en `combinaciones_historial`;
  - un `insert` directo en `combinaciones` como `authenticated` falla con `42501` (§6.2 «Solo por RPC»; RN-30 «No existe observación»).
  · **Verifica:** `0006_combinaciones.test.sql` › «C19 · nunca observación, motivo obligatorio y sin escritura directa»

*Pantalla `/backtest/combinaciones` (Vitest).* Convenciones de `01-spec-RF-15.md` §5 (dobles de `@supabase/ssr`, `next/headers` y `next/navigation`; `fetch` que lanza «red prohibida en tests»). La página se pinta con `renderToStaticMarkup(await Page())` de `react-dom/server`, con el módulo `apps/dashboard/lib/backtest/combinaciones.ts` simulado con `vi.mock` para que `leerCombinaciones()` devuelva los datos del caso; `armarVista()` es la real.

«Datos de ejemplo» = valores inventados:
- estrategias `E1` «Estrategia Uno» y `E2` «Estrategia Dos»;
- en `E1`:
  - fila `diseno` de `spx`-`1d` con `codigo` `base-e1-spx-1d`, `profit_factor` 1.42, `t_stat` 2.5 y `mc_dd_p95` 20.5;
  - fila `diseno` de `ndx`-`1d` con `codigo` `base-e1-ndx-1d`;
  - fila `prueba` de `spx`-`1d` con `codigo` `prueba-e1-spx-1d-be_1r`, `aprobada`;
  - fila agrupada `veto` con `codigo` `veto-e1-agrupado-agrupado-con`;
  - fila `no_visto` de `dax`-`1d` con `codigo` `no_vistos-e1-dax-1d-be_1r`;
- en `combinaciones`:
  - `E1`-`spx`-`1d` `activa`, motivo «criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados», `decidido_por` «criterios pre-registrados», `decidido_en` `2026-12-01T15:30:00Z`;
  - `E1`-`ndx`-`1d` `descartada`, motivo «fuera de muestra: descartada».

- **C20** · Dado los datos de ejemplo · Cuando se renderiza la página · Entonces el HTML contiene:
  - el título «Estrategias y combinaciones» y las cabeceras «E1 · Estrategia Uno» y «E2 · Estrategia Dos»;
  - por estrategia, 10 celdas de matriz, cada una con el atributo `data-celda="<activo>-<timeframe>"` (`spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt` × `1d`, `4h`, en ese orden), o sea 20 `data-celda=` en total;
  - «Activa» en la celda `spx-1d` de E1, «Descartada» en la de `ndx-1d` y «Sin decisión» en las otras 8 de E1 y en las 10 de E2;
  - en la celda `spx-1d` de E1 un elemento con una clase que contiene `semaforo-verde`, en la de `ndx-1d` uno con una clase que contiene `semaforo-rojo`, y ninguna celda «Sin decisión» con esas clases (tokens de RF-15 C31; semáforo con texto, §8.1; S16);
  - en la celda `spx-1d`, «1,42», «2,50» y «20,50 %», y «—» donde falta la métrica (formato de números de RF-15 C15);
  - los enlaces `href="/backtest/corridas/base-e1-spx-1d"` y `href="/backtest/corridas/prueba-e1-spx-1d-be_1r"` (Spec §3.2 «enlaces a sus corridas»).
  · **Verifica:** `apps/dashboard/app/backtest/combinaciones/page.test.tsx` › «C20 · matriz 5 × 2 por estrategia con estado en texto»
- **C21** · Dado los datos de ejemplo · Cuando se renderiza · Entonces el HTML contiene:
  - los dos motivos literales;
  - «criterios pre-registrados»;
  - la fecha de la decisión de `spx-1d` en hora de Chile («01-12-2026» y «12:30», como da `horaDeChile` de RF-17 C15) junto a «hora de Chile» (RNF-07);
  - las secciones «Agregado por estrategia», «No vistos» y «Fuera de muestra», con los enlaces a `veto-e1-agrupado-agrupado-con`, `no_vistos-e1-dax-1d-be_1r` y `prueba-e1-spx-1d-be_1r` en su sección;
  - la clasificación de cada corrida en texto («Aprobada» o «Descartada», el badge de RF-15 C6) (Spec §8.2: «decisión aplicada por criterios, con su motivo»; semáforo con texto, §8.1).
  · **Verifica:** `page.test.tsx` › «C21 · motivo, quién y cuándo, y las tres secciones»
- **C22** · Dado los datos de ejemplo · Cuando se renderiza · Entonces:
  - el HTML no contiene `<button`, `<form` ni `<input`;
  - `grep -nE "use client|decidir_combinacion|\.(rpc|insert|update|upsert|delete)\(|<Button|<form|onClick" apps/dashboard/app/backtest/combinaciones/page.tsx apps/dashboard/components/backtest/vista-combinaciones.tsx apps/dashboard/lib/backtest/combinaciones.ts` no devuelve nada (código 1) (Spec RF-16 «la pantalla no tiene botones de decisión»; §3.2 «Solo lectura»).
  · **Verifica:** `page.test.tsx` › «C22 · sin botones ni formularios» · y el grep citado
- **C23** · Dado `leerCombinaciones()` simulado para devolver `{ ok: false }` · Cuando se renderiza · Entonces:
  - el HTML contiene, literal, «No pudimos completar la acción. Intenta nuevamente en unos segundos.» dentro de un elemento con `role="alert"`;
  - no contiene ningún `data-celda=`, ni «Supabase» ni «PGRST» (skill `reglas-proyecto` §Mensajes; que el texto del error no llegue hasta aquí lo prueba C25).
  · **Verifica:** `page.test.tsx` › «C23 · error de lectura con el mensaje canónico»
- **C24** · Dado las dos estrategias de los datos de ejemplo sin ninguna fila en `combinaciones` ni en `backtests` · Cuando se renderiza · Entonces:
  - las 20 celdas dicen «Sin decisión» con «—» en PF, t-stat y DD P95;
  - el HTML no contiene «Activa» (lo que la base no trae, la pantalla no lo deduce: skill `reglas-proyecto` §Cero lógica de negocio en la UI).
  · **Verifica:** `page.test.tsx` › «C24 · sin datos no inventa estado»

*Lectura y pureza de la vista (Vitest)*
- **C25** · Dado `crearClienteServidor()` de `apps/dashboard/lib/supabase/servidor.ts` (RF-15) simulado con `vi.mock` para devolver un cliente doble que anota cada llamada · Cuando se llama `leerCombinaciones()` · Entonces:
  - el cliente recibe `from` con exactamente `estrategias`, `activos`, `backtests` y `combinaciones`, cada una solo con `select`;
  - no se llama `rpc`, `insert`, `update`, `upsert` ni `delete`;
  - si una de las cuatro lecturas devuelve `error` con `message: "detalle interno"`, o si `crearClienteServidor()` lanza, el resultado es exactamente `{ ok: false }` y la promesa no se rechaza;
  - `grep -nE "SUPABASE_SECRET_KEY|service_role|NEXT_PUBLIC_" apps/dashboard/app/backtest/combinaciones/page.tsx apps/dashboard/components/backtest/vista-combinaciones.tsx apps/dashboard/lib/backtest/combinaciones.ts` no devuelve nada (código 1) (skill `plataforma-datos`: la UI lee con la clave publishable bajo RLS).
  · **Verifica:** `apps/dashboard/lib/backtest/combinaciones.test.ts` › «C25 · solo lee, bajo RLS, sin clave secreta» · y el grep citado
- **C26** · Dado los datos de ejemplo · Cuando se llama `armarVista(datos)` · Entonces:
  - la celda `E1`-`spx`-`1d` trae `estado: "activa"`, `profit_factor: 1.42`, el motivo y los `codigo` de sus corridas;
  - la celda `E1`-`eurusd`-`4h` trae `estado: null`;
  - el estado de cada celda sale solo de `combinaciones.decision`: cambiar la `clasificacion` de las filas de `backtests` no cambia ningún `estado`.
  · **Verifica:** `combinaciones.test.ts` › «C26 · el estado sale de combinaciones, no se calcula en la UI»

*Innegociables de interfaz y gate*
- **C27** · Dado los tres archivos de pantalla de esta RF · Cuando se revisan · Entonces `grep -nE "@radix-ui|asChild|#[0-9A-Fa-f]{6}\b" apps/dashboard/app/backtest/combinaciones/page.tsx apps/dashboard/components/backtest/vista-combinaciones.tsx apps/dashboard/lib/backtest/combinaciones.ts` no devuelve nada (código 1): los colores van solo como tokens de `@theme` de RF-15 (Spec §8.1; skill `stack-app` §Innegociables).
  · **Verifica:** el grep citado
- **C28** · Dado el repo con la tarea construida y dependencias instaladas (`test -d node_modules || pnpm install --frozen-lockfile`) · Cuando se corren `pnpm typecheck`, `pnpm test` y `pnpm build` · Entonces los tres salen con código 0 y `pnpm build` lista la ruta `/backtest/combinaciones`.
  · **Verifica:** los tres comandos (gate del bloque 7; `build` corre en la nube o en el CI)

Regla D: **no aplica** (la pantalla no tiene mutación; Spec §8.2 «— (solo lectura)»). El mensaje canónico sí (C23).

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** `0006_combinaciones.sql` se aplica en `iapro-dev` al llegar a `dev`, en `iapro-qa` al llegar a `qa` y en prd al llegar a `main`, solo por GitHub Actions. Crea dos tablas vacías, un trigger y una RPC, y no escribe filas. La RPC escribe en `combinaciones` solo cuando la llama `pnpm backtest decidir` con el service role desde la corrida de RF-18 (environment `dev`, `iapro-dev`). Esa decisión es la que leerá el radar (§6.2 «Es la única tabla que el radar consulta») y la que usan RF-14 (fixtures) y RF-18 (issue «Puerta 1»): una decisión mal calculada pone o quita una combinación del camino crítico de la Tanda 2. Un upsert reemplaza la fila, pero el historial por trigger conserva la anterior. Los tests de Vitest simulan `fetch` y el cliente; el pgTAP corre en la base local con `rollback`. Ningún test toca `iapro-dev`, `iapro-qa` ni prd.
- **Riesgo de seguridad:**
  - la RPC solo la ejecuta `service_role` (C15); ningún usuario con sesión decide (Spec RF-16: «Sergio no decide combinación por combinación»);
  - `SUPABASE_SECRET_KEY` vive solo en `aplicar.ts` y nunca se imprime (C13); los archivos de pantalla no la nombran (C25);
  - sin políticas de escritura; una política `using (true)` para escribir sería bloqueante (skill `plataforma-datos`).
- **Nivel esperado: alto.** Lo sube `supabase/migrations/0006_combinaciones.sql` (`riesgo.reglas_proyecto`; skill `plataforma-datos`). El resto (lib pura, CLI, componentes, tests) es bajo. La tanda ya sale alta por la llave, `packages/backtest/config/**`, `pnpm-lock.yaml` y `.github/**`. Nunca auto-merge.
- **S1** · Una combinación se decide solo si tiene fila `prueba`. La RPC rechaza las demás (§6.4), así que las que no llegaron al fuera de muestra no tienen fila en `combinaciones` y la pantalla las muestra «Sin decisión». · Fuente: Spec §3.3 RF-16 y §6.4; RF-10 S8, S10 y C11.
- **S2** · Reglas de una combinación (E, A, T) con fila `prueba`, sobre las filas de `backtests` del pre-registro vigente. Faltar un dato no aprueba. Es `activa` solo si se cumplen todas:
  - R1: la fila `diseno` (E, A, T) tiene PF ≥ `decision.activo_pf_min`;
  - R2: E cumple R1 en ≥ `diseno.activos_pf_1_min` activos distintos (un activo cuenta si una de sus combinaciones cumple, como RF-13 S4);
  - R3: la fila agrupada `veto` elegida está `aprobada` (S3);
  - R4: hay `robustez.variantes` filas `robustez` (E, A, T) y todas están `aprobada`;
  - R5: E tiene al menos una fila `no_visto` (S4);
  - R6: la fila `prueba` (E, A, T) está `aprobada`.

  · Fuente: RN-28 a RN-31; RF-11 §3 NO; issue §Respuestas (supuesto conservador). Ver P1.
- **S3** · «Diseño agrupado» (R3) = la fila `veto` agrupada de mayor PF, y con empate la de `metrics.veto_macro = true`: es la configuración que RF-10 eligió (su S4: el veto se quita solo si sin veto es estrictamente mejor). No vale «alguna aprobada», que sería elegir el mejor de muchos. · Fuente: RF-10 S4 y S8; Spec §5.8.
- **S4** · R5 solo exige que existan corridas `no_visto`. El «PF agrupado ≥ 1,1» de los no vistos junta las operaciones de 4 corridas, no se puede calcular desde el PF de cada fila, y RF-10 ya lo evalúa antes de correr `prueba` (su S10). Exigir que cada fila `no_visto` apruebe sería una regla más dura que RN-28. · Fuente: RN-28; RF-10 S10. Ver P1.
- **S5** · «El tamaño es ejecutable» (RN-30) no tiene una columna propia en `backtests`. Una combinación cuyo tamaño nunca es ejecutable no opera, así que su `prueba` no llega a 50 operaciones y R6 la descarta (RN-29). · Fuente: RN-30, RN-29; §6.2 `saltadas_por_tamano`. Ver P2.
- **S6** · La orden lee los criterios de `packages/backtest/config/criteria.yaml` con el lector de RF-02 (el mismo commit que firmó el pre-registro) y las corridas de `backtests` en la base, donde `clasificacion` la puso el trigger de RF-11 (la base decide la clasificación; el código solo junta). · Fuente: Spec RF-02, RF-11; §1.5 regla 10.
- **S7** · La RPC copia en la fila de `combinaciones`:
  - `params_hash`, `variante_gestion` y `veto_macro` de la fila `prueba` (las dos últimas desde `metrics`, como las escribe RF-10);
  - `params` de `estrategias.params_base`;
  - en `backtests_ids`, los `id` de todas las filas (E, A, T) del pre-registro vigente.

  `decidido_por` siempre es «criterios pre-registrados». Así RF-14 encuentra esas columnas llenas (su P4). · Fuente: Spec §6.2 `combinaciones`; §3.3 RF-16; RF-10 C16; RF-12 C8; `01-spec-RF-14.md` P4.
- **S8** · Una fila por combinación con upsert, más el historial por trigger: decidir otra vez (otra corrida de RF-18) actualiza la fila y deja la anterior en el historial. Los parámetros de la RPC llevan los nombres de §6.4 (`estrategia`, `activo`, `timeframe`, `decision`, `motivo`), que es como los llama PostgREST; dentro de la función se califican las columnas para no chocar con esos nombres. · Fuente: Spec §6.2, §6.4, RNF-03.
- **S9** · Numeración: `0003` es de RF-02, `0004` de RF-11, `0005` de RF-12, `0006` de RF-16 y `0007` de RF-18 (su S6 espera `0006` aquí). Si al construir el bloque 7 el siguiente libre es otro, el constructor usa el correlativo y lo anota en 03 y en los pendientes del PR (lo exige `supabase-validar.mjs`). · Fuente: §4 de `01-spec-RF-02.md`, `01-spec-RF-11.md`, `01-spec-RF-12.md` y `01-spec-RF-18.md`.
- **S10** · Corrida agrupada = `activo_id` y `timeframe` nulos en `backtests`: lo fija INT-1 (su S3: `subir` envía `null` cuando `metrics.json` trae `agrupado`), igual que RF-11 S8 y RF-12 S3. · Fuente: `01-spec-INT-1.md` S3 y §3 SÍ.
- **S11** · La base de `apps/dashboard` la crea RF-15 en el mismo bloque 7 (`01-spec-RF-15.md` §3 SÍ y §4) y `horaDeChile` la crea RF-17 (su §4). Esta RF no los rehace ni los cambia: los importa. · Fuente: specs de RF-15 y RF-17; FA-125.
- **S12** · Sin dependencias nuevas: la pantalla usa las de RF-15 C29 y el render de prueba es con `react-dom/server`; `packages/backtest` usa `fetch` de Node 22. · Fuente: skill `stack-app` §Base y §Tests; `01-spec-RF-15.md` C29.
- **S13** · Formato en pantalla: números con el formateador de RF-15 (`Intl.NumberFormat('es-CL')`, 2 decimales salvo los enteros; DD P95 con « %»; nulo = «—»), para que la matriz diga lo mismo que Corridas y Detalle; fecha y hora de la decisión con `horaDeChile` de RF-17 (`America/Santiago`) y el rótulo «hora de Chile». · Fuente: RNF-07; `01-spec-RF-15.md` C15; `01-spec-RF-17.md` C15.
- **S14** · El pgTAP necesita la base local (Docker). Si la nube no la tiene, C14–C19 quedan «NO VERIFICABLE» en el gate, y el auditor revisa el SQL y corre `supabase-validar.mjs`. · Fuente: skill `plataforma-datos`; referencia §Dónde se compila.
- **S15** · `decidirCombinaciones` no reutiliza `evaluarEstrategia` de RF-13: esa función evalúa por estrategia desde `results/*/metrics.json` del disco, y esta decide por combinación desde las filas de `backtests` de la base, ya clasificadas por el trigger de RF-11 (S6). Además INT-1 C10 prueba `decidir` solo con la base simulada. Por eso el informe y `combinaciones` pueden decir cosas distintas para una estrategia (riesgo de coherencia; ver P4). · Fuente: `01-spec-RF-13.md` §3 SÍ, S10 y P1; `01-spec-INT-1.md` C10 y P2.
- **S16** · Color del estado en la matriz: `activa` con el token verde y `descartada` con el rojo, igual que `aprobada` / `descartada` en RF-15 (su S3), siempre con el texto. «Sin decisión», sin color de semáforo. · Fuente: Spec §8.1 (paleta, semáforo con texto); `01-spec-RF-15.md` S3 y P5.
- Ningún comando de los criterios se corrió antes de escribirlo: esta sesión no tiene terminal. Los greps de C8, C22, C25 y C27 son literales simples sobre archivos de §4 (no recursivos) y los mide el probador o el auditor.

## 7. Preguntas abiertas
Todas tienen supuesto y no bloquean (issue #7 §Respuestas: «toma el supuesto más conservador… y déjalo en los pendientes del PR»). Son para Sergio, en los pendientes del PR.
- P1 · RN-30 dice que una estrategia es `activa` si «aprobó diseño, robustez, no vistos y fuera de muestra», pero la Spec no dice con qué corridas de `backtests` se mide cada paso cuando hay filas por activo y filas agrupadas. Esta spec fija R1–R6 (S2–S4). ¿Lo confirmas? · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-28 a RN-31, §5.4 RN-26
- P2 · «El tamaño es ejecutable» (RN-30) no tiene una medida propia en `backtests`. ¿Basta con que el fuera de muestra llegue a 50 operaciones (S5)? · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-30, §5.1 RN-03
- P3 · ¿Quién pone `estrategias.activa = true` cuando una estrategia queda `activa`? Ninguna RF lo dice; esta spec no lo toca y el radar lee solo `combinaciones` · **Bloquea:** no · **Se resuelve con:** Spec §6.2 `estrategias` y `combinaciones`; `supabase/migrations/0002_backtest.sql:17`
- P4 (responde a `01-spec-RF-13.md` P1 e INT-1 P2) · El informe (RF-13, por estrategia, desde los archivos de la corrida) y `combinaciones` (RF-16, por combinación, desde la base) deciden con dos piezas y pueden no coincidir: p. ej. RF-13 exige el PF agrupado de los no vistos y del fuera de muestra, y RF-16 mira la clasificación de cada fila (S4, S15). ¿Debe una combinación quedar `activa` solo si su estrategia sale `activa` en el informe? · **Bloquea:** no · **Se resuelve con:** Spec §3.3 RF-13 y RF-16, §5.5 RN-29 y RN-30

## 8. Fuera de la Spec
- Los textos de pantalla que la Spec no fija:
  - rótulos de la matriz y de los estados: «Activa», «Descartada», «Sin decisión»;
  - el texto del motivo de la decisión (formato de C1–C5);
  - los mensajes de la CLI «Puerta 1: sí/no», «no hay pre-registro vigente», «el fuera de muestra no se ha corrido» y «ninguna combinación con fuera de muestra».

  Los fija esta spec para que haya criterios verificables. No cambian ninguna regla de trading. El título «Estrategias y combinaciones» y los nombres de las secciones salen de la Spec §3.2 y §8.2.
- El archivo `results/decision.json` no lo nombra la Spec; es la salida de la orden que INT-1 C10 compara con el resumen «Puerta 1» de RF-18.

---

<!-- 01-spec-RF-17.md -->
# Spec · tarea 7 · RF-17 · IF-01 · Pre-registro y Datos

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 7 «IF-01», junto con RF-15 y RF-16)

## 1. Objetivo
Dos pantallas de solo lectura de la Consola de Backtest para Sergio (rol `dueno`) y un `lector`: **Pre-registro**
(`/backtest/preregistro`), que muestra la fila vigente de `preregistros` (texto, hash, tag, fecha de firma, quién mergeó
y si el fuera de muestra ya se corrió), y **Datos** (`/backtest/datos`), que muestra el manifiesto de los datos
descargados. Así se ve qué quedó firmado y con qué datos se corrió, sin ningún botón que escriba (Spec §3.2: IF-01 es solo lectura).

## 2. Contexto (fuentes)
- Spec §3.3 RF-17 («Listo cuando»: hash vigente igual al de `prereg.md`, la fecha, el tag y quién mergeó; sin botón de firma) · §3.2 filas «Pre-registro» y «Datos» (ruta, qué muestra, acciones «—») y «Solo lectura» · §8.2 filas «Pre-registro» (datos de `preregistros`) y «Datos» (`data/manifest.json` subido a Storage).
- Spec §3.3 RF-02 (`firmado_por` = quien mergeó; tag `prereg-AAAA-MM-DD`; la firma es el merge) · §6.2 fila `preregistros` (`canonical_hash`, `tag_git`, `contenido_md`, `firmado_en`, `firmado_por`, `oos_corrido`, `vigente`; un solo vigente) · §6.1 (`authenticated` lee si `es_lector()`) · §7.1 (los datos de Actions viven en el bucket `datos-mercado/` «con el mismo manifiesto») · §3.3 RF-03 (campos del manifiesto: `path, source_url, downloaded_at_utc, rows, first_ts, last_ts, sha256`).
- Spec §8.1 (Server Components; nunca Radix ni `asChild`; tokens sin hex suelto; mensaje canónico; español con tildes, segunda persona) · §10 RNF-04 (RLS) y RNF-07 (UTC en la base, hora de Chile en la UI; un dato que es solo fecha no inventa hora) · DE-07 (IF-01 sin v0, desde §8) · DE-08 (sesión con magic link).
- Issue #7 §Respuestas «Interfaz (RF-15 a RF-17)» (con §8.1 y §8.2, sin v0) y «Pre-registro (RF-02)» (la firma es el merge, la hace `backtest-corrida.yml`); y «si algo de la Spec no alcanza… el supuesto más conservador… en los pendientes del PR» (rótulos de S4).
- Specs hermanas de esta tanda (todas escritas; leídas el 27-nov-2026):
  - `01-spec-RF-15.md` (mismo bloque 7): crea la base de `apps/dashboard` (paquete, `vitest.config.ts` con entorno `node` y JSX, `app/layout.tsx`, `app/globals.css`), `lib/supabase/servidor.ts` con `crearClienteServidor()` y `exigirSesion()`, y `components/ui/alert.tsx` (`role="alert"`, variante `destructive`) y `components/ui/table.tsx`; sus páginas se prueban con `renderToStaticMarkup(await Page(props))`; su §3 NO deja aquí «las pantallas Pre-registro y Datos».
  - `01-spec-RF-16.md` (mismo bloque 7): crea `apps/dashboard/lib/formato.ts` (número es-CL, «—» para nulo, fecha y hora de Chile: su S13 y C21, «01-12-2026» y «12:30»); su C22 prohíbe `use client`, `.rpc(`, `<form` y `onClick` en `apps/dashboard/lib/backtest`; su §3 NO deja aquí «las pantallas Pre-registro y Datos».
  - `01-spec-RF-02.md` (tabla `preregistros` C18; `prereg.md` con su línea `canonical_hash:`, C10 y C11; su §3 NO deja aquí «La pantalla Pre-registro de IF-01»).
  - `01-spec-RF-03.md` (forma del manifiesto C9; su §3 NO deja aquí «La pantalla "Datos" que muestra el manifiesto»).
  - `01-spec-RF-18.md` §3 SÍ (bucket privado `datos-mercado` con una política `select` para `authenticated`, `name = 'data/manifest.json'` y `es_lector()`; sube `data/manifest.json`) y C27.
  - `01-spec-INT-1.md`: §3 SÍ el layout de `/backtest` que llama `exigirSesion()` y pinta el menú (su S1: así se cubren las páginas de RF-16 y RF-17); C1 usa las rutas de C16; C4 y C6 pintan estas páginas dentro del layout; C12 y C13 usan `cargarManifiesto` y `DatosVista`.
- Skills `stack-app` (§Innegociables, §Pantalla y servidor, §Tests y gate), `reglas-proyecto` (§Mensajes, §Cero lógica de negocio en la UI) y `plataforma-datos` (lectura con la clave `publishable` bajo RLS; mocks del cliente).
- Mapa: RF-17 sin ⚠. Premisa medida (FA-48, 27-nov-2026): `apps/` no existe en la rama (Glob `apps/**/*` vacío); `pnpm-workspace.yaml` ya incluye `apps/*`; ninguna migración crea el bucket `datos-mercado`. Nada de RF-17 está hecho. Sin adjuntos.

## 3. Alcance
**SÍ**
- Lector `cargarPreregistro(cliente)`: lee de `preregistros` la fila con `vigente = true` (solo las columnas que la pantalla muestra) con el cliente que recibe por parámetro y devuelve uno de tres estados: con fila, sin fila o error.
- Pantalla `/backtest/preregistro` (Server Component): crea el cliente con `crearClienteServidor()` de RF-15 (clave `publishable`, sesión, bajo RLS); título «Pre-registro»; hash canónico, tag de git, fecha de firma en hora de Chile, quién firmó (= quien mergeó), estado del fuera de muestra y el texto de `prereg.md` (`contenido_md`) como texto preformateado; estado «sin firmar»; estado sin pre-registro; error con el mensaje canónico, también si no se puede crear el cliente.
- Lector `cargarManifiesto(cliente)`: baja `data/manifest.json` del bucket `datos-mercado` con el cliente que recibe y devuelve sus entradas, «vacío» si el objeto no existe o no trae entradas, o error si la descarga falla o el archivo no tiene la forma de RF-03.
- Pantalla `/backtest/datos` (Server Component): crea el cliente igual que Pre-registro; título «Datos»; una tabla con una fila por archivo (archivo, fuente, filas, primer y último timestamp, sha256, descargado el); estado vacío; error con el mensaje canónico, también si no se puede crear el cliente.
- `horaDeChile(iso)` en `apps/dashboard/lib/formato.ts` (el archivo de formato que crea RF-16 en este bloque) para las fechas con hora (RNF-07); una sola implementación de la hora de Chile en la app.
- Ninguna escritura: ni botón, ni formulario, ni RPC, ni `insert`/`update`/`upsert`/`delete`, ni subida a Storage desde estas pantallas (RF-17 «no tiene botón de firma»; §3.2 «Solo lectura»).

**NO**
- La base de la app `apps/dashboard` (su `package.json`, configuración de Next.js y de Vitest con JSX, `app/layout.tsx`, `app/globals.css` con los tokens), el cliente de servidor `lib/supabase/servidor.ts` y los componentes de `components/ui/` como `Alert` y `Table` (→ RF-15 de esta tanda #7 · Spec §3.3 RF-15; `01-spec-RF-15.md` §3 SÍ y §4; ver S1).
- La redirección a `/entrar` sin sesión para estas dos páginas y el menú entre las pantallas de IF-01, con las pruebas de navegación y permisos por rol (→ INT-1 de esta tanda #7 · Spec §3.2 ruta base `/backtest`, §3.3 RF-15 «sin sesión redirige a `/entrar`», §3.4 fila 9; `01-spec-INT-1.md` §3 SÍ «Layout de `/backtest`… llama `exigirSesion()`» y S1).
- Crear el bucket `datos-mercado`, su política de lectura en `storage.objects` y subir ahí `data/manifest.json` (→ RF-18 de esta tanda #7 · Spec §3.3 RF-18, §7.1; `01-spec-RF-18.md` §3 SÍ y C27; ver S2).
- Firmar el pre-registro, crear el tag o poner `oos_corrido` (→ RF-02, RF-10 y RF-18 de esta tanda #7 · Spec §3.3).
- Cualquier migración, tabla, política o RPC: esta RF solo lee lo que dejan RF-02 (`preregistros`) y RF-18 (el manifiesto en Storage).
- Comparar en la pantalla el hash de la base con el `prereg.md` del repo o mostrar un aviso si difieren (la Spec no lo pide: ver §8).
- Mostrar el informe por estrategia de RF-13 (Spec §3.2 no lo nombra en Pre-registro ni en Datos; `01-spec-RF-13.md` §3 NO).
- Renderizar el Markdown de `contenido_md` con una librería, o cualquier dependencia nueva (Markdown, fechas, testing): el texto va preformateado y las fechas con `Intl` (skill `stack-app`: dependencias solo si la spec lo dice).
- Una segunda función de fecha y hora de Chile (p. ej. un `hora-chile.ts` propio): se usa `lib/formato.ts` (FA-125).
- Leer `data/manifest.json` del repo o del disco: la fuente de la pantalla es el manifiesto subido a Storage (Spec §8.2).
- Sentry, `loading.tsx`, `error.tsx` o metadatos de página propios de estas rutas.
- Tocar `packages/**`, `supabase/**`, `package.json` raíz, `pnpm-lock.yaml` o `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/lib/formato.ts` | modificar (lo crea RF-16 en este bloque; crear si aún no existe) | exporta `horaDeChile(iso)` con `Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago' })`; si RF-16 ya dejó ahí una función de fecha y hora de Chile con este comportamiento, `horaDeChile` es esa misma (exportada con este nombre), no una copia (S5) |
| `apps/dashboard/lib/formato.test.ts` | crear (o modificar si ya existe) | C15 |
| `apps/dashboard/lib/backtest/preregistro.ts` | crear | `cargarPreregistro(cliente)` y su tipo de resultado |
| `apps/dashboard/lib/backtest/preregistro.test.ts` | crear | C1–C3 |
| `apps/dashboard/lib/backtest/manifiesto.ts` | crear | `cargarManifiesto(cliente)`, constantes `BUCKET_DATOS = 'datos-mercado'` y `RUTA_MANIFIESTO = 'data/manifest.json'`, validación de la forma |
| `apps/dashboard/lib/backtest/manifiesto.test.ts` | crear | C10–C12 |
| `apps/dashboard/components/backtest/preregistro-vista.tsx` | crear | vista de la pantalla Pre-registro (recibe el resultado del lector; sin estado ni eventos) |
| `apps/dashboard/components/backtest/preregistro-vista.test.tsx` | crear | C4–C9 |
| `apps/dashboard/components/backtest/datos-vista.tsx` | crear | vista de la pantalla Datos (recibe el resultado del lector) |
| `apps/dashboard/components/backtest/datos-vista.test.tsx` | crear | C13, C14, C9 (sin botones) |
| `apps/dashboard/app/backtest/preregistro/page.tsx` | crear | Server Component: `crearClienteServidor()` → `cargarPreregistro` → `PreregistroVista` |
| `apps/dashboard/app/backtest/preregistro/page.test.tsx` | crear | C18 |
| `apps/dashboard/app/backtest/datos/page.tsx` | crear | Server Component: `crearClienteServidor()` → `cargarManifiesto` → `DatosVista` |
| `apps/dashboard/app/backtest/datos/page.test.tsx` | crear | C19 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de RF-17). En los tests el cliente de Supabase es un doble que anota cada llamada
(tabla o bucket, método y argumentos) y nunca sale a la red (RT-08); las vistas y las páginas se pintan con
`renderToStaticMarkup` de `react-dom/server` (sin dependencias de testing nuevas, S7) y se mira el HTML resultante.
En los tests de las páginas el módulo `apps/dashboard/lib/supabase/servidor.ts` de RF-15 está simulado con `vi.mock`
(por su ruta relativa o el alias `@/`): exporta `crearClienteServidor` (devuelve el doble del criterio) y `exigirSesion`
(resuelve un usuario `{ id: "00000000-0000-4000-8000-0000000000aa" }` sin redirigir). «Mensaje canónico» = **«No
pudimos completar la acción. Intenta nuevamente en unos segundos.»** Fila de prueba por defecto (datos inventados):
`canonical_hash` = el valor de la línea `canonical_hash:` de `packages/backtest/config/prereg.md` (lo crea RF-02),
`tag_git = "prereg-2026-11-27"`, `contenido_md = "Texto de prueba del pre-registro"`, `firmado_en = "2026-11-27T15:30:00Z"`,
`firmado_por = "usuario-de-prueba"`, `oos_corrido = false`.

*Lector del pre-registro*
- **C1** · Dado un doble cuyo `from('preregistros')…` devuelve `{ data: <fila de prueba>, error: null }` · Cuando se llama `await cargarPreregistro(doble)` · Entonces el resultado es `{ estado: 'ok', preregistro: <fila de prueba> }`; el doble recibió exactamente un `from` con `'preregistros'`, un `select` cuyo texto contiene `canonical_hash`, `tag_git`, `contenido_md`, `firmado_en`, `firmado_por` y `oos_corrido`, y un `eq('vigente', true)`; y no recibió `rpc`, `insert`, `update`, `upsert`, `delete` ni otro `from`
  · **Verifica:** `apps/dashboard/lib/backtest/preregistro.test.ts` › «C1 · lee la fila vigente de preregistros»
- **C2** · Dado un doble que devuelve `{ data: null, error: null }` · Cuando se llama `cargarPreregistro` · Entonces el resultado es `{ estado: 'vacio' }`
  · **Verifica:** `apps/dashboard/lib/backtest/preregistro.test.ts` › «C2 · sin pre-registro vigente»
- **C3** · Dado (a) un doble que devuelve `{ data: null, error: { message: "detalle interno", code: "PGRST301" } }` y (b) un doble cuya consulta lanza `new Error("detalle interno")` · Cuando se llama `cargarPreregistro` con cada uno · Entonces ambos resultados son `{ estado: 'error' }` (sin más claves: `JSON.stringify` del resultado no contiene `detalle interno` ni `PGRST301`) y la promesa no se rechaza
  · **Verifica:** `apps/dashboard/lib/backtest/preregistro.test.ts` › «C3 · error de la base sin detalles técnicos»

*Vista Pre-registro*
- **C4** · Dado `{ estado: 'ok', preregistro: <fila de prueba> }` · Cuando se renderiza `PreregistroVista` · Entonces el HTML contiene el título «Pre-registro», los rótulos «Hash canónico», «Tag de git», «Fecha de firma», «Firmado por» y «Fuera de muestra», el hash de la línea `canonical_hash:` de `packages/backtest/config/prereg.md` (64 caracteres, leído del archivo en el test), «prereg-2026-11-27», «usuario-de-prueba», «27-11-2026», «12:30», «hora de Chile», «Aún no se corre» y «Texto de prueba del pre-registro» (Spec RF-17: hash vigente igual al de `prereg.md`, la fecha, el tag y quién mergeó)
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C4 · muestra hash, tag, fecha, quién mergeó y el texto»
- **C5** · Dado la fila de prueba con `oos_corrido = true` · Cuando se renderiza `PreregistroVista` · Entonces el HTML contiene «Ya se corrió» y no contiene «Aún no se corre» (Spec §3.2: si el fuera de muestra ya se corrió)
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C5 · fuera de muestra ya corrido»
- **C6** · Dado la fila de prueba con `firmado_en = null`, `firmado_por = null` y `tag_git = null` · Cuando se renderiza `PreregistroVista` · Entonces el HTML contiene «Sin firmar», el hash y el texto; contiene «—» en el lugar del tag y de quién firmó; y no contiene «hora de Chile» ni «null» ni «undefined»
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C6 · pre-registro todavía sin firmar»
- **C7** · Dado la fila de prueba con `contenido_md = "## Reglas\n<script>alert(1)</script>"` · Cuando se renderiza `PreregistroVista` · Entonces el HTML contiene `## Reglas` y `&lt;script&gt;alert(1)&lt;/script&gt;`, no contiene `<script>` y el texto va dentro de un elemento `<pre` (texto preformateado, sin `dangerouslySetInnerHTML`: `grep -c dangerouslySetInnerHTML apps/dashboard/components/backtest/preregistro-vista.tsx` da `0`)
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C7 · el texto del pre-registro se muestra escapado» · y el grep citado
- **C8** · Dado (a) `{ estado: 'vacio' }` y (b) `{ estado: 'error' }` · Cuando se renderiza `PreregistroVista` con cada uno · Entonces (a) contiene «Todavía no hay un pre-registro vigente.» y no contiene «Hash canónico»; (b) contiene `role="alert"` y el texto literal «No pudimos completar la acción. Intenta nuevamente en unos segundos.» y no contiene «Hash canónico»
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C8 · sin pre-registro y error con el mensaje canónico»
- **C9** · Dado cada estado posible de las dos vistas (`PreregistroVista`: los de C4, C5, C6 y C8; `DatosVista`: los de C13 y C14) · Cuando se renderiza · Entonces ningún HTML contiene `<button`, `<form`, `<input` ni la palabra «Firmar» (Spec RF-17: «no tiene botón de firma»; §3.2 acciones «—»)
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C9 · Pre-registro sin botones ni formularios» y `apps/dashboard/components/backtest/datos-vista.test.tsx` › «C9 · Datos sin botones ni formularios»

*Lector del manifiesto*
- **C10** · Dado un doble cuyo `storage.from('datos-mercado').download('data/manifest.json')` devuelve `{ data: new Blob([<JSON>]), error: null }` con `<JSON>` = un arreglo de 2 entradas inventadas, cada una con `path`, `source_url`, `downloaded_at_utc`, `rows`, `first_ts`, `last_ts` y `sha256` (p. ej. `path: "data/raw/yahoo/GSPC/1d/2024-01.json"`, `source_url: "https://ejemplo.invalid/a"`, `downloaded_at_utc: "2026-11-26T20:00:00Z"`, `rows: 21`, `first_ts: "2024-01-02T00:00:00Z"`, `last_ts: "2024-01-31T00:00:00Z"`, `sha256` = `"c"` × 64; la segunda con `rows: 1234`) · Cuando se llama `await cargarManifiesto(doble)` · Entonces el resultado es `{ estado: 'ok', entradas: [<las 2 entradas, en el mismo orden>] }`; el doble recibió exactamente un `storage.from` con `'datos-mercado'` y un `download` con `'data/manifest.json'`; y no recibió `upload`, `remove`, `update`, `from` de tablas ni `rpc`
  · **Verifica:** `apps/dashboard/lib/backtest/manifiesto.test.ts` › «C10 · baja data/manifest.json del bucket datos-mercado»
- **C11** · Dado (a) un doble cuyo `download` devuelve `{ data: null, error: { message: "Object not found", statusCode: "404" } }` y (b) uno que devuelve un `Blob` con `[]` · Cuando se llama `cargarManifiesto` con cada uno · Entonces ambos resultados son `{ estado: 'vacio' }`
  · **Verifica:** `apps/dashboard/lib/backtest/manifiesto.test.ts` › «C11 · sin manifiesto o sin entradas»
- **C12** · Dado, por separado: (a) `download` que devuelve `{ data: null, error: { message: "detalle interno", statusCode: "500" } }`; (b) `download` que lanza `new Error("detalle interno")`; (c) un `Blob` con el texto `{no es json`; (d) un `Blob` con `{"entradas":[]}` (raíz que no es arreglo); (e) un `Blob` con un arreglo cuya única entrada no trae `sha256` · Cuando se llama `cargarManifiesto` con cada uno · Entonces los cinco resultados son `{ estado: 'error' }` (`JSON.stringify` del resultado no contiene `detalle interno`) y la promesa no se rechaza
  · **Verifica:** `apps/dashboard/lib/backtest/manifiesto.test.ts` › «C12 · descarga fallida o manifiesto con otra forma»

*Vista Datos*
- **C13** · Dado `{ estado: 'ok', entradas: <las 2 entradas de C10> }` · Cuando se renderiza `DatosVista` · Entonces el HTML contiene el título «Datos», una `<table` con los encabezados «Archivo», «Fuente», «Filas», «Primer timestamp (UTC)», «Último timestamp (UTC)», «sha256» y «Descargado el (hora de Chile)», en ese orden; 2 filas de datos con `data/raw/yahoo/GSPC/1d/2024-01.json`, `https://ejemplo.invalid/a`, «21», «1.234», `2024-01-02T00:00:00Z`, `2024-01-31T00:00:00Z`, los 64 caracteres `c`, «26-11-2026» y «17:00» (Spec §3.2 «Datos»: por archivo, fuente, filas, primer y último timestamp, sha256, descargado el)
  · **Verifica:** `apps/dashboard/components/backtest/datos-vista.test.tsx` › «C13 · tabla del manifiesto»
- **C14** · Dado (a) `{ estado: 'vacio' }` y (b) `{ estado: 'error' }` · Cuando se renderiza `DatosVista` con cada uno · Entonces (a) contiene «Todavía no hay datos descargados.» y no contiene `<table`; (b) contiene `role="alert"` y el texto literal «No pudimos completar la acción. Intenta nuevamente en unos segundos.» y no contiene `<table`
  · **Verifica:** `apps/dashboard/components/backtest/datos-vista.test.tsx` › «C14 · sin datos y error con el mensaje canónico»

*Hora de Chile (RNF-07)*
- **C15** · Dado `"2026-11-27T15:30:00Z"` (verano de Chile, UTC−3), `"2026-07-15T15:30:00Z"` (invierno, UTC−4), `null` y `"no-es-fecha"` · Cuando se llama `horaDeChile` (importada de `apps/dashboard/lib/formato.ts`) con cada uno · Entonces el primero contiene «27-11-2026» y «12:30», el segundo contiene «15-07-2026» y «11:30», y los dos últimos devuelven exactamente «—»
  · **Verifica:** `apps/dashboard/lib/formato.test.ts` › «C15 · hora de Chile con cambio de horario»

*Páginas*
- **C16** · Dado las dos páginas · Cuando se buscan sus piezas · Entonces `apps/dashboard/app/backtest/preregistro/page.tsx` nombra `crearClienteServidor`, `cargarPreregistro` y `PreregistroVista`; `apps/dashboard/app/backtest/datos/page.tsx` nombra `crearClienteServidor`, `cargarManifiesto` y `DatosVista`; y ninguno de los archivos de §4 que no son test contiene `"use client"` ni `'use client'` (Server Components, Spec §8.1; rutas de Spec §3.2, las que enlaza el menú de INT-1 C1)
  · **Verifica:** `grep -c "crearClienteServidor" apps/dashboard/app/backtest/preregistro/page.tsx`, `grep -c "cargarPreregistro" apps/dashboard/app/backtest/preregistro/page.tsx` y `grep -c "PreregistroVista" apps/dashboard/app/backtest/preregistro/page.tsx` dan ≥ 1 cada uno · `grep -c "crearClienteServidor" apps/dashboard/app/backtest/datos/page.tsx`, `grep -c "cargarManifiesto" apps/dashboard/app/backtest/datos/page.tsx` y `grep -c "DatosVista" apps/dashboard/app/backtest/datos/page.tsx` dan ≥ 1 cada uno · `grep -lE "[\"']use client[\"']" apps/dashboard/app/backtest/preregistro/page.tsx apps/dashboard/app/backtest/datos/page.tsx apps/dashboard/components/backtest/preregistro-vista.tsx apps/dashboard/components/backtest/datos-vista.tsx apps/dashboard/lib/backtest/preregistro.ts apps/dashboard/lib/backtest/manifiesto.ts apps/dashboard/lib/formato.ts` (sin `-r`: solo esos siete archivos, ninguno en la carpeta de informes de la tarea) sin salida (código 1)
- **C17** · Dado los archivos de §4 que no son test · Cuando se buscan escrituras, secretos e infracciones de interfaz · Entonces no aparece ninguna llamada de escritura ni la clave secreta (`.rpc(`, `.insert(`, `.update(`, `.upsert(`, `.delete(`, `.upload(`, `.remove(`, `firmar_preregistro`, `SUPABASE_SECRET_KEY`, `service_role`) ni `@radix-ui`, `asChild` o un color hex suelto (Spec §8.1; skill `stack-app` §Innegociables; skill `plataforma-datos`: la UI lee con la `publishable` bajo RLS)
  · **Verifica:** `grep -nE "\.(rpc|insert|update|upsert|delete|upload|remove)\(|firmar_preregistro|SUPABASE_SECRET_KEY|service_role|@radix-ui|asChild|#[0-9A-Fa-f]{3,8}\b" apps/dashboard/app/backtest/preregistro/page.tsx apps/dashboard/app/backtest/datos/page.tsx apps/dashboard/components/backtest/preregistro-vista.tsx apps/dashboard/components/backtest/datos-vista.tsx apps/dashboard/lib/backtest/preregistro.ts apps/dashboard/lib/backtest/manifiesto.ts apps/dashboard/lib/formato.ts` (sin `-r`: solo esos siete archivos, ninguno en la carpeta de informes de la tarea) sin salida (código 1) · y `git diff origin/dev...HEAD --stat -- 'apps/dashboard/app/backtest/preregistro' 'apps/dashboard/app/backtest/datos' ':(exclude).fabrica'` muestra solo los dos `page.tsx` y los dos `page.test.tsx`
- **C18** · Dado `crearClienteServidor` simulado que devuelve el doble de C1 · Cuando se pinta `renderToStaticMarkup(await PreregistroPage())` (el `default` de `apps/dashboard/app/backtest/preregistro/page.tsx`) · Entonces el HTML contiene «Pre-registro», «prereg-2026-11-27» y «usuario-de-prueba» y el doble recibió `from('preregistros')`; y dado `crearClienteServidor` simulado para lanzar `new Error("SUPABASE_URL no definida")`, el HTML contiene `role="alert"` con el mensaje canónico, no contiene `SUPABASE` ni «Hash canónico» y la página no lanza (skill `reglas-proyecto` §Mensajes; mismo camino que RF-15 C4)
  · **Verifica:** `apps/dashboard/app/backtest/preregistro/page.test.tsx` › «C18 · la página Pre-registro lee con el cliente de la sesión»
- **C19** · Dado `crearClienteServidor` simulado que devuelve el doble de C10 · Cuando se pinta `renderToStaticMarkup(await DatosPage())` (el `default` de `apps/dashboard/app/backtest/datos/page.tsx`) · Entonces el HTML contiene «Datos», una `<table` con `data/raw/yahoo/GSPC/1d/2024-01.json` y el doble recibió `storage.from('datos-mercado')` y `download('data/manifest.json')`; y dado `crearClienteServidor` simulado para lanzar `new Error("SUPABASE_URL no definida")`, el HTML contiene `role="alert"` con el mensaje canónico, no contiene `SUPABASE` ni `<table` y la página no lanza
  · **Verifica:** `apps/dashboard/app/backtest/datos/page.test.tsx` › «C19 · la página Datos baja el manifiesto con el cliente de la sesión»

Regla D: **no aplica** (ninguna de las dos pantallas tiene una mutación; RF-17 y §3.2 «Solo lectura»).

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno irreversible. Las pantallas solo leen: `preregistros` por la API con la sesión del usuario (RLS, `es_lector()`, RF-02 C18) y un objeto de Storage. No escriben en la base, en Storage ni en el orquestador (n8n no existe en la Tanda 1). Los tests usan dobles del cliente; nunca `iapro-dev`, `iapro-qa` ni prd.
- **Riesgo de seguridad:** la lectura usa el cliente de servidor de RF-15 con la clave `publishable` y la sesión (skill `plataforma-datos`); nunca la `SUPABASE_SECRET_KEY` (C17). El texto del pre-registro se muestra escapado (C7). Los errores no exponen el cuerpo del servicio, códigos Postgres ni nombres de variables (C3, C8, C12, C14, C18, C19). Si el bucket `datos-mercado` quedara con una política `using (true)` o legible por `anon`, sería hallazgo bloqueante de RF-18, no de esta RF. Sin sesión, la redirección la pone el layout de INT-1 (C4 de INT-1); RLS sigue como segunda capa.
- **Nivel esperado: bajo** por los archivos de esta RF (componentes, `lib/` pura, páginas de `app/backtest/**` que no son `app/api/**`, y tests). Lo subiría a medio un Route Handler o un archivo de `app/api/**` (fuera de alcance) y a alto tocar `package.json`, `pnpm-lock.yaml`, `vitest.config.ts`, la configuración de Next.js o `supabase/migrations/**` (fuera de alcance). La tanda entera es **alta** igual (llave, `packages/backtest/config/**`, migraciones y dependencias de otras RF): nunca auto-merge.
- **S1** · RF-15 (mismo bloque 7, se construye antes) deja la base de `apps/dashboard`, Vitest con entorno `node` y JSX, `crearClienteServidor()` y `exigirSesion()` en `apps/dashboard/lib/supabase/servidor.ts`, y `Alert` (con `role="alert"`, variante `destructive`) y `Table` en `components/ui/`. Las páginas de esta RF usan ese cliente; los lectores lo reciben por parámetro, con un tipo estructural mínimo, para probarse con un doble. La sesión para `/backtest/preregistro` y `/backtest/datos` la exige el layout de INT-1, no estas páginas · Fuente: `01-spec-RF-15.md` §3 SÍ y §4; `01-spec-INT-1.md` §3 SÍ y S1; Spec §3.3 RF-15, §3.2.
- **S2** · El manifiesto que lee la pantalla es el objeto `data/manifest.json` del bucket `datos-mercado`; lo sube la corrida de Actions, y RF-18 crea el bucket privado y su única política de lectura en `storage.objects`, para `authenticated` con `es_lector()` y acotada a ese objeto · Fuente: Spec §8.2 «`data/manifest.json` (subido a Storage)», §7.1 «bucket `datos-mercado/`… con el mismo manifiesto», §3.3 RF-18; `01-spec-RF-18.md` §3 SÍ y C27; `01-spec-INT-1.md` §Qué la destrabó y C12.
- **S3** · La raíz de `manifest.json` es un arreglo de entradas con las 7 claves de RF-03 (`rows` número; el resto texto); otra forma es error (C12) · Fuente: Spec §3.3 RF-03; `01-spec-RF-03.md` §3 SÍ y C9 (P3).
- **S4** · Rótulos y textos de estado que la Spec no da literalmente (no cambian ninguna regla de trading): «Hash canónico», «Tag de git», «Fecha de firma», «Firmado por», «Fuera de muestra», «Ya se corrió», «Aún no se corre», «Sin firmar», «Todavía no hay un pre-registro vigente.», «Archivo», «Fuente», «Filas», «Primer timestamp (UTC)», «Último timestamp (UTC)», «sha256», «Descargado el (hora de Chile)», «Todavía no hay datos descargados.». Van a los pendientes del PR para que Sergio los vea · Fuente: Spec §3.2 y §8.2 (nombres de los datos), §8.1 (español, tuteo); issue #7 §Respuestas («el supuesto más conservador… en los pendientes del PR»).
- **S5** · Fechas: `firmado_en` y `downloaded_at_utc` se muestran en hora de Chile (`America/Santiago`, con su cambio de horario) con fecha `dd-mm-aaaa` y hora `HH:mm`, el mismo formato de RF-16 («01-12-2026» y «12:30»), con una sola implementación en `lib/formato.ts`; `first_ts` y `last_ts` se muestran tal como vienen en el manifiesto, rotulados «(UTC)», porque son instantes de velas cuya fecha cambiaría al convertirlos («un dato que es solo fecha no inventa hora») · Fuente: Spec §10 RNF-07; `01-spec-RF-16.md` S13 y C21; FA-125 (reutilizar lo que existe).
- **S6** · «Quién mergeó» es `firmado_por` y «la fecha» es `firmado_en` de la fila vigente; sin firma se muestra «Sin firmar» (no la fecha de creación de la fila) · Fuente: Spec §3.3 RF-02 («`firmado_por` = quien mergeó»), RF-17, §6.2 `preregistros`.
- **S7** · Las vistas y las páginas se prueban con `renderToStaticMarkup` de `react-dom/server` (viene con React; sin `@testing-library/*`), porque no tienen estado ni eventos; es la misma forma que usa RF-15 · Fuente: skill `stack-app` §Tests y gate («sin dependencias de testing nuevas»); `01-spec-RF-15.md` §5 y S9.
- **S8** · «No existe el objeto» se reconoce por un error de Storage con `statusCode` o `status` 404, o con un `message` que contiene «not found» (sin distinguir mayúsculas); cualquier otro error es error (C11, C12). Así, antes de la primera corrida de RF-18 la pantalla dice que no hay datos en vez de mostrar el mensaje de error · Fuente: Spec §8.1 (mensaje canónico solo para error de red o servidor); supuesto conservador del issue #7 §Respuestas.
- **S9** · Los tests de la vista Pre-registro leen `packages/backtest/config/prereg.md` (de RF-02, bloque 1) para el hash de C4; si el archivo no existiera al construir el bloque 7, C4 falla y es un pendiente de RF-02, no de esta RF · Fuente: `01-spec-RF-02.md` §4, C10 y C11.
- **S10** · Si al construir el bloque 7 RF-16 aún no dejó `lib/formato.ts`, esta RF lo crea con `horaDeChile` y RF-16 lo amplía después (un solo constructor en el bloque); nunca quedan dos archivos de formato · Fuente: `01-spec-RF-16.md` §4 («crear (o modificar si RF-15 lo crea en el bloque)»); referencia §Tanda (etapas 2–6 por bloque).

## 7. Preguntas abiertas
- P1 · ¿La spec de RF-15 deja en su SÍ la base de `apps/dashboard` y el cliente de servidor (S1)? Resuelto el 27-nov-2026: `01-spec-RF-15.md` §3 SÍ y §4 los traen; la redirección sin sesión de estas páginas la trae `01-spec-INT-1.md` §3 SÍ (layout) · **Bloquea:** no (resuelto) · **Se resuelve con:** `01-spec-RF-15.md` §3 y §4; `01-spec-INT-1.md` §3 SÍ, S1 y C4.
- P2 · ¿La spec de RF-18 deja en su SÍ el bucket privado `datos-mercado` con política de lectura para `authenticated` con `es_lector()` y la subida de `data/manifest.json` (S2)? Resuelto el 27-nov-2026 al desbloquear #7: `01-spec-RF-18.md` §3 SÍ y C27 lo traen · **Bloquea:** no (resuelto) · **Se resuelve con:** `01-spec-RF-18.md` (Spec §3.3 RF-18, §7.1) y `01-spec-INT-1.md` C12.
- P3 · ¿El constructor de RF-03 deja la raíz de `manifest.json` como arreglo (S3)? Si deja un objeto, el lector de esta RF lo trata como error y INT-1 C13 lo detecta · **Bloquea:** no · **Se resuelve con:** `01-spec-RF-03.md` §3 SÍ y C9, y el código de `packages/backtest/src/datos/manifiesto.ts` al construir.

## 8. Fuera de la Spec
- Un aviso en la pantalla Pre-registro cuando el hash de la base no coincide con el `prereg.md` del repo: la Spec pide mostrar el hash vigente (RF-17) y deja la igualdad a la orden `prereg` (RF-02 C16); no entra.
