# Construcción · tarea 7 · bloque 7/9 (RF-15, RF-16, RF-17) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| apps/dashboard/package.json | A | RF-15 C29: paquete `dashboard`, scripts `dev`, `build` (`next build`), `typecheck` (`next typegen && tsc --noEmit -p .`, sin build previo) y `test`; versiones exactas: next 16.2.12, react/react-dom 19.2.9, @supabase/ssr 0.12.7, @supabase/supabase-js 2.119.2, lucide-react 1.82.0, sonner 2.0.8, clsx 2.1.1, tailwind-merge 3.7.1, class-variance-authority 0.7.1, tailwindcss y @tailwindcss/postcss 4.3.5, @types/react 19.2.18, @types/react-dom 19.2.7, @types/node 22.20.7, typescript 5.7.3, vitest 4.1.10. Sin `@base-ui/react` (ningún componente lo importa, S10) |
| apps/dashboard/tsconfig.json | A | extiende la base; `DOM`, `jsx: react-jsx` (así el JSX se transforma igual al correr Vitest desde la raíz), plugin `next` |
| apps/dashboard/next.config.ts | A | mínima (`poweredByHeader: false`, `reactStrictMode`), sin imágenes remotas ni redirecciones |
| apps/dashboard/postcss.config.mjs | A | `@tailwindcss/postcss` |
| apps/dashboard/vitest.config.ts | A | entorno `node`, JSX automático (oxc de Vite 8) |
| apps/dashboard/app/globals.css | A | RF-15 C31: `@import "tailwindcss"` y `@theme` con los 5 tokens; fondo con los neutros de Tailwind |
| apps/dashboard/app/layout.tsx | A | `<html lang="es">`, `globals.css`, `<Toaster />` (C25) |
| apps/dashboard/proxy.ts | A | RF-15 C28: solo refresca la sesión; sin variables deja pasar; nunca redirige |
| apps/dashboard/lib/utils.ts | A | `cn` y `MENSAJE_ERROR` (el mensaje canónico, una sola vez en la app) |
| apps/dashboard/lib/formato.ts | A | RF-15 S14 · RF-16 S13 · RF-17 C15: `numero`, `porcentaje` (hasta 2 decimales), `numeroFijo`, `porcentajeFijo` (2 fijos salvo enteros, la matriz de RF-16) y `horaDeChile` (dd-mm-aaaa HH:mm en America/Santiago) |
| apps/dashboard/lib/supabase/servidor.ts | A | RF-15 C3: `crearClienteServidor()` (URL y publishable del entorno; sin ellas lanza antes de llamar a Supabase), `obtenerUsuario()` y `exigirSesion()` (redirige a `/entrar`) |
| apps/dashboard/lib/backtest/corridas.ts | A | RF-15 C19, C20 y piezas puras: `filtrosValidos`, `igualdades`, `enlaceSummary`, `COLUMNAS_SUMMARY`, `csvSummary`, `leerCsv`, `partesMotivo`, `rutaEnBucket` |
| apps/dashboard/components/ui/{alert,badge,button,card,input,table,sonner}.tsx | A | shadcn sobre elementos nativos (sin Radix, sin `asChild`); el estilo de deshabilitado solo se agrega cuando el control está `disabled` |
| apps/dashboard/components/backtest/semaforo-clasificacion.tsx | A | RF-15 C6: badge «Aprobada» (verde, icono de visto) / «Descartada» (rojo, icono de cruz) |
| apps/dashboard/app/backtest/page.tsx | A | RF-15 Corridas: cliente → `exigirSesion` → lista filtrada (GET), opciones de `estrategias` y `activos`, pie con `params_hash` del pre-registro vigente, enlace a `summary.csv`; vacío y error |
| apps/dashboard/app/backtest/summary.csv/route.ts | A | RF-15 C2, C12, C13: 307 a `/entrar` sin sesión, CSV con los filtros, 500 con el mensaje canónico |
| apps/dashboard/app/backtest/corridas/[codigo]/page.tsx | A | RF-15 Detalle: cabecera, 16 tarjetas de RN-27, retorno por año, curva y descargas con URL firmadas de 300 s, criterios desde `motivo`, operaciones desde Storage; error por zona y 404 |
| apps/dashboard/app/entrar/page.tsx · acciones.ts · formulario-entrar.tsx | A | RF-15 C21–C25: magic link sin crear usuarios; Regla D (disabled, Loader2, «Enviando…»), toast y Alert |
| apps/dashboard/app/auth/confirmar/route.ts | A | RF-15 C24: canjea `code`, siempre vuelve a `/backtest`; si falla, `/entrar?error=1` |
| pnpm-lock.yaml | M | `pnpm install --lockfile-only` con las dependencias de `apps/dashboard` (0 `@radix-ui`) |
| supabase/migrations/0006_combinaciones.sql | A | RF-16: `combinaciones` (única por estrategia+activo+timeframe, `decision` solo activa/descartada), `combinaciones_historial` (trigger after insert or update), RLS de solo lectura con `es_lector()`, `select` para authenticated y service_role y nada más, y `decidir_combinacion()` (`security definer`, `search_path = ''`, solo service_role): 22023 para decisión o motivo inválidos, P0001 «La combinación no tiene fuera de muestra registrado» sin `prueba` del pre-registro vigente, upsert con params_hash/variante_gestion/veto_macro de la `prueba`, `params` de `estrategias.params_base` y `backtests_ids` de la combinación. Número 0006 = el correlativo libre (S9) |
| supabase/tests/0006_combinaciones.test.sql | A | RF-16 C14–C19, 69 pruebas pgTAP (no está en el Candado: el probador no pudo crearlo) |
| packages/backtest/src/decision/decidir.ts | A | RF-16 C1–C8: `decidirCombinaciones(filas, criterios)` con R1–R6, motivo en orden unido con « · », Puerta 1 |
| packages/backtest/src/decision/aplicar.ts | A | RF-16 C9–C13: `ejecutarDecidir({ results, config, env, fetch })`; reutiliza `leerConfiguracion` y `Resultado` |
| packages/backtest/src/cli.ts | M | registra `decidir` (import de `./decision/aplicar.ts`, `case 'decidir'`, `ORDENES`, cabecera) |
| apps/dashboard/lib/backtest/combinaciones.ts | A | RF-16 C25, C26: `leerCombinaciones()` (4 lecturas con `select`, `{ ok: false }` ante cualquier error) y `armarVista()` (pura; el estado sale solo de `combinaciones.decision`) |
| apps/dashboard/components/backtest/vista-combinaciones.tsx | A | RF-16: matriz 5 × 2 por estrategia con `data-celda`, estado en texto con icono, PF/t-stat/DD P95, motivo, quién y cuándo (hora de Chile) y enlaces; secciones «Agregado por estrategia», «No vistos», «Fuera de muestra» |
| apps/dashboard/app/backtest/combinaciones/page.tsx | A | RF-16 C20–C24: `leerCombinaciones()` → `armarVista()` → `VistaCombinaciones`; error con el mensaje canónico |
| apps/dashboard/lib/backtest/preregistro.ts · manifiesto.ts | A | RF-17 C1–C3 y C10–C12 |
| apps/dashboard/components/backtest/preregistro-vista.tsx · datos-vista.tsx | A | RF-17 C4–C9, C13, C14 (texto preformateado y escapado; sin botones) |
| apps/dashboard/app/backtest/preregistro/page.tsx · datos/page.tsx | A | RF-17 C16–C19 |

Todas las páginas y los Route Handlers llevan `export const dynamic = 'force-dynamic'`: sin eso, `next build` sin variables prerenderizaría la pantalla de error como estática.

## Criterios → test que lo cubre
Verde en local: `pnpm exec vitest run apps/dashboard packages/backtest/src/decision` (desde la raíz) → **20 archivos, 70 tests, todos verdes**. `pnpm test` (raíz): dashboard 18/56, radar-core 25/131, backtest 40/156, todos verdes. `pnpm typecheck` 0 (incluye los tests del dashboard). `pnpm lint` 0. `pnpm deno:check` 0. `pnpm build` (raíz, sin variables de Supabase) 0, lista `/backtest`, `/backtest/combinaciones`, `/backtest/corridas/[codigo]`, `/backtest/datos`, `/backtest/preregistro`, `/backtest/summary.csv`, `/entrar`, `/auth/confirmar` y el Proxy.

**RF-15**
- C1 → `app/backtest/page.test.tsx` y `app/backtest/corridas/[codigo]/page.test.tsx` › «C1 · sin sesión redirige a /entrar».
- C2, C12, C13 → `app/backtest/summary.csv/route.test.ts`.
- C3 → `lib/supabase/servidor.test.ts` (incluye el grep).
- C4–C11, C26 → `app/backtest/page.test.tsx`; grep de C26 → sin salida (código 1).
- C14–C18 → `app/backtest/corridas/[codigo]/page.test.tsx`.
- C19, C20 → `lib/backtest/corridas.test.ts`.
- C21, C22 → `app/entrar/acciones.test.ts` · C23, C25 → `app/entrar/formulario-entrar.test.tsx`; greps de C25: 2 · 2 · 1.
- C24 → `app/auth/confirmar/route.test.ts` · C28 → `proxy.test.ts`.
- C27 → greps: (b) hex sueltos, (c) secretos y (d) `@radix-ui` en el lockfile = `0` y sin `tailwind.config.*`, todos limpios. (a) `@radix-ui|asChild` solo calza en dos archivos de test del Candado (ver «Tests que creo mal»); en el código, sin salida.
- C29 → el `node -e` sale 0 sin salida · C30 → `pnpm --filter dashboard typecheck`, `test` y `build` en 0 · C31 → `@theme` = 1 y cada token = 1.

**RF-16**
- C1–C8 → `packages/backtest/src/decision/decidir.test.ts`; grep de C8 → sin salida.
- C9–C13 y «§4 · cli.ts» → `packages/backtest/src/decision/aplicar.test.ts`.
- C14–C19 → `supabase/tests/0006_combinaciones.test.sql` (escrito; **NO VERIFICABLE** aquí, ver Desvíos) · `node scripts/producto/supabase-validar.mjs` → «OK · supabase/: 6 migración(es) bien formadas, con RLS y sin secretos».
- C20–C24 → `apps/dashboard/app/backtest/combinaciones/page.test.tsx`; greps de C22 y C27 → sin salida.
- C25, C26 → `apps/dashboard/lib/backtest/combinaciones.test.ts`; grep de C25 → sin salida.
- C28 → `pnpm typecheck`, `pnpm test`, `pnpm build` en 0 y `build` lista `/backtest/combinaciones`.

**RF-17**
- C1–C3 → `lib/backtest/preregistro.test.ts` · C4–C9 → `components/backtest/preregistro-vista.test.tsx` (grep de `dangerouslySetInnerHTML` = 0) · C10–C12 → `lib/backtest/manifiesto.test.ts` · C13, C14, C9 → `components/backtest/datos-vista.test.tsx` · C15 → `lib/formato.test.ts`.
- C16, C17, C18 → `app/backtest/preregistro/page.test.tsx`; greps de C16 y C17 sobre los siete archivos → sin salida · C19 → `app/backtest/datos/page.test.tsx`.

**Estándar:** `node scripts/fabrica/alcance.mjs verificar 7` → «Criterios estándar: CUMPLE» (CE1, CE2, CE3; carril completo). `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/7/01-spec.md` → «SIN PLANTILLAS» (código 0).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- **pgTAP de 0006 sin correr.** No hay Docker para `pnpm supabase test db` y el sistema tiene Postgres 16 pero no la extensión pgTAP. Intenté levantar un Postgres temporal en el scratchpad para al menos aplicar las migraciones, y el candado lo bloqueó («es una carpeta que contiene archivos bajo candado»). No lo reintenté (FA-141). C14–C19 quedan **NO VERIFICABLE** para el gate o el auditor. Conviene mirar al correrlo: (1) el `insert … on conflict on constraint … do update` dentro de plpgsql con parámetros que se llaman igual que las columnas (todo va calificado con el nombre de la función o el alias de la tabla); (2) el orden del historial en C18 se lee por `ctid`, porque dentro de una transacción `now()` no cambia.
- **Fixtures de RF-16** (`__fixtures__/decision/caso-activa.json` y `esperado-filas-rf11.json`, §4 de RF-16): no se crearon. El probador dejó esos datos en el propio test (02-pruebas.md §Desviaciones) y ningún código los lee. Si INT-1 los necesita, los crea ahí.
- **`@base-ui/react` no se instaló.** Los componentes de `components/ui/` (botón, campo, tabla, alerta, insignia, tarjeta) son elementos HTML nativos con clases, sin un primitivo de terceros, y la spec lo permite («solo si un componente lo importa», S10). Un primitivo con comportamiento (diálogo, menú) llegaría con su RF.
- **Tipos de la base escritos a mano** en las páginas (interfaces de fila). La skill `plataforma-datos` pide generarlos con `pnpm supabase gen types`, y eso necesita la base local (Docker). Queda para cuando haya base local.
- **R4 de RF-16:** una combinación queda aprobada en robustez solo si tiene exactamente `robustez.variantes` filas y todas están `aprobada`. El motivo dice «N de 6 variantes aprobadas», donde N es el número de filas aprobadas. **R1:** si hubiera más de una fila `diseno` para la misma combinación, cuenta la de menor PF (lo conservador).
- **`exigirSesion()`** acepta el cliente ya creado, como argumento opcional, para no crearlo dos veces. Sin argumento lo crea, como pide el contrato.
- **Un error de FA-135:** una vez renombré un componente de `app/backtest/page.tsx` con `sed -i` por la terminal en vez de Edit. El cambio fue solo ese nombre (`Error` → `PantallaError`) y no tocó ningún test. Todo lo demás se escribió con Write o Edit.

## Notas para el PR (FA-128; fuera del alcance, no se aplicaron)
- Las preguntas abiertas siguen para Sergio: RF-15 P1–P5, RF-16 P1–P4 y RF-17 P3. Los textos de pantalla que fijan las specs (RF-15 S2, RF-16 §8 y RF-17 S4) van en los pendientes del PR.
- RF-15 S11: lo hace Sergio. Crear el proyecto en Vercel con raíz `apps/dashboard`, cargar `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` y agregar `<dominio>/auth/confirmar` a las URL de redirección de Auth de `iapro-dev` e `iapro-qa`.
- `/backtest/combinaciones`, `/backtest/preregistro` y `/backtest/datos` no exigen sesión por sí mismas: lo hace el layout de INT-1. Hasta entonces RLS no les devuelve filas.
- `summary.csv` no neutraliza las celdas que empiezan con `=`, `+`, `-` o `@` (inyección en planillas). Todos los valores vienen de la base y los números negativos empiezan con `-`. Si hace falta, sería un cambio aparte.

## Tests que creo mal (no los toqué: decide el aprobador)
- **RF-15 C27 (a), el grep de la spec** (`grep -rnE … "@radix-ui|asChild" apps/dashboard`): no excluye los tests. Por eso calza en `app/backtest/preregistro/page.test.tsx:67` y en `app/backtest/combinaciones/page.test.tsx:151-152`, que justamente buscan esas palabras para prohibirlas. Propongo agregarle `--exclude=*.test.ts --exclude=*.test.tsx`, como ya traen los greps (b) y (c) del mismo criterio. El código de la app no tiene ninguna de las dos.
