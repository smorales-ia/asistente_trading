# Pruebas en rojo · tarea 132 · bloque 8/10 «IF-02: señales, posiciones, journal, sistema, parámetros» (RF-32 a RF-36) · vuelta 0

Fecha: 2026-12-25. Datos inventados, sin red, sin base remota.

## Para el constructor (léelo antes)
- **`pnpm typecheck` · esto NO se arregla solo al construir.** Al importar `scripts/n8n/plantillas.ts` desde el dashboard
  (lo pide RF-32 C6), sale `plantillas.ts(295,30): TS2379` por `exactOptionalPropertyTypes`: hoy ningún `tsconfig` revisaba
  ese archivo. Arreglo mínimo, solo de tipo (no cambia la copia transpilada del workflow):
  `evaluacion?: { … } | null | undefined` en la interfaz `EntradaCerrar`. Está fuera de la §4 de RF-32: anótalo como
  desviación en `03-construccion.md`.
- **Migraciones:** la última es `0019`. Van correlativas: RF-33 `0020`, RF-35 `0021`, RF-36 `0022` (RF-33 y RF-35 dicen las
  dos `0021`).
- **Un solo `grafico-tradingview.tsx`** para RF-32 y RF-33: exporta `GraficoTradingView({ simbolo, timeframe? })`,
  `configuracionGrafico(simbolo)` (RF-32) y `configGrafico(simbolo, timeframe)` (RF-33).
- **Validaciones:** la clave es `regla` (tipo `ValidacionDetectar` de radar-core), no `nombre` (RF-32 S3).
- **`metricas_mensuales` no existe** (RF-28 PARCIAL): `/radar/metricas` se prueba con mocks y en la base real mostrará el
  mensaje canónico.
- **Contratos que las specs no nombran y los tests fijan:**
  - `VistaTarjetaSenal({ senal, activo, enVuelo, estado })`; `VistaSenalesEnVivo({ activas, historial, activos, falloRealtime })`;
    `SenalesEnVivo` recibe además `url` y `clave`;
  - `cargarSenales(cliente, ahora: Date)` → `{ activas, historial, activos }` (objeto por id); `inicioDelDiaEnChile(Date)`;
  - `VistaFormularioCierre({ posicionId, pendiente, estado })`; con `pendiente`, también el campo oculto va `disabled`;
  - `VistaSistema({ datos })`; `VistaBotonReintentar({ pendiente, error? })`;
  - `VistaFormularioParametros({ vigente, borrador, motivo, emergencia, pendiente, estado })`, con `vigente` = contenido o `null`;
  - las «Propuestas de pausa» van dentro de un `<section>`; los manejadores y acciones de las vistas son props opcionales.

## Criterio → test
Rutas bajo `apps/dashboard/`. Cada caso se llama `Cn · …` dentro de un `describe` con su RF.

| Cn | Archivo de test | Falla con |
|---|---|---|
| RF-32 C1, C2 | app/radar/layout.test.tsx | `Cannot find module './layout.tsx'` |
| RF-32 C4, C21 | app/radar/page.test.tsx | `Cannot find module './page.tsx'` |
| RF-32 C17, C18 | app/radar/acciones.test.ts | `… './acciones.ts'` |
| RF-32 C3, C14, C15 | lib/radar/senales.test.ts | `… './senales.ts'` |
| RF-32 C5–C11 (C9 tarjeta) | components/radar/tarjeta-senal.test.tsx | `… './tarjeta-senal.tsx'` |
| RF-32 C9 (historial), C13, C16 | components/radar/senales-en-vivo.test.tsx | `… './senales-en-vivo.tsx'` |
| RF-32 C12 · RF-33 C19, C20 | components/radar/grafico-tradingview.test.tsx | `… './grafico-tradingview.tsx'` |
| RF-32 C19 · RF-35 C8 | lib/formato.test.ts | `decimalesPrecio is not a function` · `horaDeNuevaYork is not a function` |
| RF-32 C20 | lib/supabase/navegador.test.ts · lib/supabase/servidor.test.ts | `… './navegador.ts'` · `publica is not a function` |
| RF-33 C7, C8 | lib/radar/posiciones.test.ts | `… './posiciones.ts'` |
| RF-33 C9–C13, C21 | app/radar/posiciones/page.test.tsx | `… './page.tsx'` |
| RF-33 C14–C16 | app/radar/posiciones/acciones.test.ts | `… './acciones.ts'` |
| RF-33 C17, C18 | components/radar/formulario-cierre.test.tsx | `… './formulario-cierre.tsx'` |
| RF-34 C1–C6 | app/radar/journal/page.test.tsx | `… './page.tsx'` |
| RF-34 C7, C8 | lib/radar/journal.test.ts | `… './journal.ts'` |
| RF-34 C9, C10 | app/radar/journal/contador.csv/route.test.ts | `… 'lib/radar/journal.ts'` |
| RF-34 C11 | lib/radar/metricas.test.ts | `… './metricas.ts'` |
| RF-34 C12–C16 | app/radar/metricas/page.test.tsx | `… './page.tsx'` |
| RF-35 C6, C7 | lib/radar/sistema.test.ts | `… './sistema.ts'` |
| RF-35 C9–C11 | components/radar/vista-sistema.test.tsx | `… './vista-sistema.tsx'` |
| RF-35 C12 | components/radar/boton-reintentar.test.tsx | `… './boton-reintentar.tsx'` |
| RF-35 C13 | app/radar/sistema/acciones.test.ts | `… './acciones.ts'` |
| RF-35 C14, C15 | app/radar/sistema/page.test.tsx | `… './page.tsx'` |
| RF-36 C10–C13 | lib/radar/parametros.test.ts | `… './parametros.ts'` |
| RF-36 C14–C16 | app/radar/parametros/page.test.tsx | `… './page.tsx'` |
| RF-36 C17, C18 | components/radar/formulario-parametros.test.tsx | `… './formulario-parametros.tsx'` |
| RF-36 C19, C20 | app/radar/parametros/acciones.test.ts | `… './acciones.ts'` |

## Comandos corridos y resumen
```
cd apps/dashboard && pnpm exec vitest run app/radar components/radar lib/radar lib/supabase lib/formato.test.ts
  Test Files  28 failed (28) · Tests  3 failed | 2 passed (5)
  25 archivos no cargan (Cannot find module de lo que crea la spec); 3 casos fallan por la función que falta
pnpm install --frozen-lockfile   → ok (faltaba @sentry/nextjs)
pnpm typecheck                   → 34 errores: 33 TS2307/TS2305 de lo que falta crear y el TS2379 de plantillas.ts (arriba)
pnpm lint                        → sin errores
```
**No verificado:** en 25 archivos ninguna aserción llegó a correr porque el módulo no existe. Si al construir un test
parece mal armado (mocks, orden de llamadas, forma del HTML), anótalo en `03-construccion.md` para el aprobador.

## Sin test de vitest
| Cn | Verificación | Motivo |
|---|---|---|
| RF-33 C1–C6 | `pnpm supabase test db` (pgTAP de la migración de RF-33) | SQL: el probador no escribe `.sql`; lo escribe el constructor. En la nube, NO VERIFICABLE (sin Docker) |
| RF-35 C1–C5 | ídem (pgTAP de RF-35) | ídem |
| RF-36 C1–C9 | ídem (pgTAP de RF-36) | ídem |
| RF-32 C21 (diff) | `git diff --name-only origin/dev...HEAD -- …` de la spec | estado de la rama |
| RF-34 C17 | los dos `grep` y el `git diff` de la spec | texto y rama |
| RF-35 C16, C17 | los comandos de la spec | texto SQL, diff y gate |
| RF-36 C21, C22 | los `grep` y el `git diff` de la spec | texto y rama |

## Candado (el constructor no puede editarlos)
- apps/dashboard/app/radar/layout.test.tsx
- apps/dashboard/app/radar/page.test.tsx
- apps/dashboard/app/radar/acciones.test.ts
- apps/dashboard/app/radar/posiciones/page.test.tsx
- apps/dashboard/app/radar/posiciones/acciones.test.ts
- apps/dashboard/app/radar/journal/page.test.tsx
- apps/dashboard/app/radar/journal/contador.csv/route.test.ts
- apps/dashboard/app/radar/metricas/page.test.tsx
- apps/dashboard/app/radar/sistema/page.test.tsx
- apps/dashboard/app/radar/sistema/acciones.test.ts
- apps/dashboard/app/radar/parametros/page.test.tsx
- apps/dashboard/app/radar/parametros/acciones.test.ts
- apps/dashboard/components/radar/tarjeta-senal.test.tsx
- apps/dashboard/components/radar/senales-en-vivo.test.tsx
- apps/dashboard/components/radar/grafico-tradingview.test.tsx
- apps/dashboard/components/radar/formulario-cierre.test.tsx
- apps/dashboard/components/radar/vista-sistema.test.tsx
- apps/dashboard/components/radar/boton-reintentar.test.tsx
- apps/dashboard/components/radar/formulario-parametros.test.tsx
- apps/dashboard/lib/radar/senales.test.ts
- apps/dashboard/lib/radar/posiciones.test.ts
- apps/dashboard/lib/radar/journal.test.ts
- apps/dashboard/lib/radar/metricas.test.ts
- apps/dashboard/lib/radar/sistema.test.ts
- apps/dashboard/lib/radar/parametros.test.ts
- apps/dashboard/lib/supabase/navegador.test.ts
- apps/dashboard/lib/supabase/servidor.test.ts
- apps/dashboard/lib/formato.test.ts
- apps/dashboard/app/backtest/integracion.test.tsx (tocado en la vuelta 2)

## Vuelta 2 · pendiente del aprobador: el caso C6 de IF-01 alcanzaba a IF-02
| Cn | Archivo de test | Nombre del caso | Fallaba con |
|---|---|---|---|
| INT-1 (IF-01, tarea #7) · C6 | apps/dashboard/app/backtest/integracion.test.tsx | `C6 · la consola entera es de solo lectura` | `04-gate.json`: `app/radar/acciones.ts` contiene `.rpc(` (línea 45) |

- El recorrido salta solo `app/radar`, `components/radar` y `lib/radar`. La regex y las demás aserciones no cambian.
- Se agrega una aserción de presencia: el recorrido sigue incluyendo `app/backtest/page.tsx`,
  `components/backtest/navegacion-backtest.tsx` y `lib/supabase/servidor.ts`.
- Es una corrección de un test que ya estaba en `dev`: queda en verde, no en rojo.

```
cd apps/dashboard && pnpm exec vitest run app/backtest/integracion.test.tsx
  Test Files  1 passed (1) · Tests  5 passed (5)
pnpm typecheck  → ok (dashboard, radar-core, backtest)
pnpm lint       → sale 0
```
**Contraprueba** (copia de `app/`, `components/`, `lib/` en el scratchpad; el código de la app no se tocó): sin cambios
`C6` pasa; con `// x.rpc(` agregado en `app/backtest/page.tsx`, en `components/backtest/navegacion-backtest.tsx` o en
`lib/supabase/servidor.ts`, `C6` falla en los tres casos (`AssertionError … not to match /\.(rpc|insert|…)/`).

El otro pendiente de la vuelta (`supabase/tests/0013_radar_decidir_senal.test.sql`) es pgTAP del constructor.
