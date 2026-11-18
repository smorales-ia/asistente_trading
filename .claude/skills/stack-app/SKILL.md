---
name: stack-app
description: El stack de este proyecto — monorepo pnpm (packages/radar-core en TypeScript puro sin dependencias, packages/backtest CLI, apps/dashboard Next.js 16 App Router generado en v0.dev), Vitest co-ubicado, deno check para radar-core, Tailwind v4 con @theme, shadcn sobre @base-ui/react sin Radix, paleta del Radar, Regla D, pantalla vs servidor (Server Components + RPC), Supabase Auth, Vercel, Sentry y el gate. La cargan todos los agentes de la fábrica (skill de proyecto de nombre fijo, ADR-028 · ADR-032 de la fábrica); si choca con la spec de una tarea, gana esta skill.
---

# Stack de la app

Skill de proyecto de nombre fijo (ADR-028 · ADR-032 de la fábrica). Si choca con la spec de la tarea, **gana esta
skill** y lo reportas. Lectura de fondo: Spec §2.2 (stack), §2.5 (estructura del repo), §8 (interfaz), §11 (RT) y
[ADR-002](../../../docs/brain/decisiones/ADR-002-backtest-en-typescript.md).

## Base (Spec §2.2 · versiones de la fábrica; se suben cuando la fábrica suba)
Monorepo **pnpm 9.15** (`pnpm-workspace.yaml`: `packages/*`, `apps/*`) · Node **22** (`.nvmrc`) · TypeScript
**5.7.3** (`tsconfig.base.json`) · Vitest **4.1** · Next.js **16.2** App Router · React 19.2 · Tailwind CSS v4 ·
shadcn/ui sobre **`@base-ui/react`** · lucide-react · react-hook-form + zod 4 · sonner · Supabase (CLI fijada en
`package.json`, `pnpm supabase`) · Deno para `deno check`. Dependencias nuevas con versión exacta y solo si la spec lo
dice; las heredadas con `^` las fija `pnpm-lock.yaml`. **Un solo lenguaje: TypeScript** (DE-02); sin Python.

## Paquetes (Spec §2.5)
- **`packages/radar-core`**: TS puro, **cero dependencias**, imports relativos con extensión `.ts`; no importa
  `node:*`, `npm:*` ni `jsr:*` (RT-01). Lo importan el backtest, las Edge Functions (Deno, por `deno.json`, RT-02)
  y el dashboard. Indicadores, estrategias, motor, riesgo, tamaño, guardián, estadística, `canonicalHash`. Sin
  `Date.now()` ni azar sin semilla (RNF-02). Es lo que se opera y lo que se probó: una sola implementación.
- **`packages/backtest`**: CLI Node (script `backtest` de `package.json`, órdenes: descargar, velas, correr, informe, fixtures, subir).
  Sus parámetros pre-registrados (`config/{params,criteria,instruments}.yaml`) son riesgo alto. Los tests usan
  fixtures congelados (300 velas) y **nunca la red** (DE-12); las descargas corren en Actions o en el PC (RT-12).
- **`apps/dashboard`**: Next.js (IF-01 e IF-02), portado desde los prototipos de `docs/_sync_v0/<pantalla>/`
  (referencia visual, no código de producción; versiones con `^` no se copian).
- **`supabase/`**: `config.toml`, `migrations/`, `seed.sql`, `tests/` (pgTAP) y `functions/` (Deno; skill
  `plataforma-datos`). **`pine/`**: una estrategia por archivo, se pega a mano en TradingView (riesgo alto).

## Innegociables de interfaz (Spec §8.1)
- **Nunca Radix**: ningún `@radix-ui/*` en imports, `package.json` ni `pnpm-lock.yaml`. Primitivos de
  `@base-ui/react`; **sin `asChild`** (`render` prop + `nativeButton`).
- **Tokens** como custom properties en `@theme` de `app/globals.css`; **nunca `tailwind.config.*`**; ningún hex suelto
  fuera de la paleta. **Importaciones nombradas** de `components/ui/`; iconos lucide; `cn`.
- **Paleta del Radar:** fondo neutro; acento teal `#0F766E` (hover `#115E59`); semáforo verde `#15803D` (señal),
  ámbar `#D97706` (cerrar / atención), rojo `#B91C1C` (sistema); el semáforo siempre con texto o icono.
- Regla D (skill `reglas-proyecto`) con `Loader2` y gerundio con `…`; toast sonner + Alert destructive.
- Server Component por defecto; `"use client"` solo con estado o eventos. Computador (1280 px) como objetivo; la
  pantalla **IF-02 Señales** además legible a 375 px con toques ≥ 44 px (RNF-10). Hora de Chile y hora del símbolo
  (NY) cuando aplica; en la base todo UTC (RNF-07).
- Severidad (revisor-ui): Radix, `asChild`, `tailwind.config` o semáforo solo por color = bloqueante.

## Pantalla y servidor
- **Pantalla:** `apps/dashboard/app/**` (salvo lo de servidor), `apps/dashboard/components/**`, `*.tsx`, `*.css`.
- **Servidor:** Server Components que leen Supabase con la clave `publishable` bajo RLS y llaman RPC (skill
  `plataforma-datos`); Edge Functions en `supabase/functions/`. **No hay Route Handlers con lógica de negocio.**
- **Sesión:** Supabase Auth con magic link (DE-08); `usuarios.rol` decide (`dueno`, `lector`); RLS es la segunda capa.
- **Secretos:** Doppler (workplace `iapro`, proyecto `iapro`, configs `dev`/`qa`/`prd`); nunca leer `.env*` ni
  imprimir un secreto; ambientes `dev → qa → prd` (`docs/brain/ambientes.md`).
- **Errores a Sentry** (RNF-06): servidor con `@sentry/nextjs`, Edge Functions con `npm:@sentry/deno`; nunca
  payloads, secretos ni precios de una señal en el evento.
- Hosting: Vercel Hobby (`dev` y `qa` como previews, `main` producción; D-05).

## Tests y gate
- Vitest, tests **co-ubicados** (`*.test.ts`, sin carpetas `tests/`), sin dependencias de testing nuevas. Mocks del
  cliente de Supabase, de n8n, de Resend, de Pushover y de Claude siempre (RT-08). `node --test` para los
  `*.check.mjs` de la fábrica y del producto. pgTAP para el esquema (base local).
- Propiedades que todo motor y estrategia prueban (DE-02): sin mirar el futuro (cambiar velas posteriores no cambia la
  señal), costos nunca negativos, fixtures verificados a mano (gap, stop y objetivo en la misma vela).
- Corre `pnpm typecheck` además de Vitest (Vitest no revisa tipos) y `pnpm deno:check` si tocas `radar-core`.
- Gate (`factory.config.json` → `gate.completo`): `typecheck`, `lint`, `test`, `test:hooks`, `deno:check`,
  `brain:check`, `spec:check`, `portabilidad:check`, `build`. Mientras no haya paquetes, los pasos del producto
  salen en verde con un aviso (`scripts/producto/gate-paso.mjs`). Se compila en la nube o en el CI, no en el PC de Sergio.
- Portabilidad (RT-13 · RNF-11): ningún archivo del producto nombra a la empresa ni a las plataformas del proyecto de
  origen de la fábrica; lo vigila `pnpm portabilidad:check`.

## Qué mira cada agente aquí
- **revisor-ui:** §Innegociables; el prototipo v0 que cite la spec (carpeta `_sync_v0` de `docs/`); IF-02 Señales a 375 px.
- **revisor-seguridad:** `SUPABASE_SECRET_KEY` o service role en la pantalla o en `NEXT_PUBLIC_*`; un `fetch` del
  navegador a Supabase con otra clave que la publishable; `radar-core` importando `node:*` o leyendo `process.env`.
- **auditor:** nada de `@radix-ui`, `asChild`, `tailwind.config`; `radar-core` sin dependencias; `pnpm build` si el
  diff toca páginas o configuración; `deno check` si toca `radar-core`.
