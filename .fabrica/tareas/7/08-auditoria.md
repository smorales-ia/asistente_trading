VEREDICTO: PASA

INTEGRACIÓN: PASA

# Auditoría ciega · tarea 7 · Tanda 1 (backtest y consola IF-01) · modo tanda · vuelta 1

Rama `fabrica/7-radar-a-backtest-completo` (HEAD `2fefeb4`) contra `origin/dev`. Diff: 249 archivos del producto
(`git diff origin/dev...HEAD --stat -- . ':(exclude).fabrica'`: 31 102 inserciones, 9 borrados). Leí solo las 19 specs
(`01-spec-RF-01…RF-18.md`, `01-spec-INT-1.md`) y el `01-spec.md` compuesto (= INT-1); ningún informe 00–07, `issue.md`
ni `estado.json`. Todo lo que sigue lo medí yo en esta nube (FA-138: instalé dependencias antes de juzgar).

**Salvedad única, declarada arriba y abajo:** la nube no tiene Docker (`docker info` falla; `pnpm supabase status`:
«failed to connect to the docker API»), así que los 7 grupos de criterios pgTAP (RF-02 C18–C21, RF-11 C12–C15,
RF-12 C16–C17, RF-16 C14–C19, RF-18 C27, INT-1 C5 y C7) quedan **NO VERIFICABLE en vivo**. Para cada uno apliqué la
vía alterna que su propia spec fija para la nube (RF-02 S9, RF-11 S9, RF-12 S8, RF-16 S14, INT-1 S5): leí la migración y
el pgTAP completos contra el criterio, corrí `node scripts/producto/supabase-validar.mjs` (OK, 7 migraciones, RLS, sin
secretos) y, en RF-11, el test C11 que ata el pgTAP al fixture de 30 filas (verde). No encontré ninguna discrepancia.
La prueba en vivo la da `pnpm supabase test db` con Docker o la primera aplicación de `supabase-deploy.yml` en
`iapro-dev`: **pendiente del PR para Sergio.**

## Criterios estándar (salida de `node scripts/fabrica/alcance.mjs verificar 7`)

```
CE1 OK · 460 archivos, todos en la spec o en .fabrica/tareas/7/
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: completo (revisores: seguridad, codigo, ux, ui)
Criterios estándar: CUMPLE
```
CE4 no aplica (el diff no toca `n8n/workflows/prd/**`). Los avisos `[tamano]` de `brain:check` son de archivos de
`.claude/agents/` que **no** están en el diff (preexistentes); salida 0.

## Gate medido por mí (cabeza de la tanda, una sola vez)

| Comando | Resultado |
|---|---|
| `pnpm install --frozen-lockfile` | 0 · agregó 86 paquetes que faltaban (ver §Hallazgos, H1) |
| `pnpm test` | 0 · dashboard 20 archivos / 63 tests · radar-core 25 / 131 · backtest 46 / 202 → **396 tests verdes** |
| `pnpm typecheck` | 0 · `next typegen && tsc` (dashboard), `tsc` (radar-core, backtest) |
| `pnpm lint` | 0 |
| `pnpm build` (sin variables de Supabase) | 0 · rutas: `/auth/confirmar` `/backtest` `/backtest/combinaciones` `/backtest/corridas/[codigo]` `/backtest/datos` `/backtest/preregistro` `/backtest/summary.csv` `/entrar` |
| `pnpm deno:check` | 0 · imprime `gate-paso deno:check: deno check packages/radar-core/src/mod.ts`, sin `AVISO` |
| `pnpm test:hooks` | 0 · 951 tests, 927 pass, 24 skipped, 0 fail |
| `pnpm brain:check` · `pnpm spec:check` · `pnpm portabilidad:check` | 0 · 0 (116 archivos, 0 errores) · 0 (2/2) |
| `node scripts/producto/supabase-validar.mjs` | 0 · «7 migración(es) bien formadas, con RLS y sin secretos» |
| `pnpm supabase test db` | **NO VERIFICABLE** (sin Docker) |

Nombres de test: `pnpm --filter <pkg> exec vitest run --reporter=verbose` (396 líneas `✓`, todas con su `Cn ·`).

## Cn por RF (OK / FAIL / NO VERIFICABLE · evidencia)

Convención: «test ✓ `<archivo> › <nombre>`» = línea `✓` del reporter verbose. «grep vacío» = salida vacía, código 1.

### RF-01 · Indicadores (C1–C14) → todo OK
| Cn | Evidencia |
|---|---|
| C1–C5 | ✓ `src/indicadores/indicadores.test.ts › C1…C5` |
| C6–C8 | ✓ ×5 activos (spx, ndx, xauusd, eurusd, btcusd): «C6 · <activo> coincide con la referencia Pine v6», «C7 · la semilla pandas no pasa…», «C8 · forma del fixture…» |
| C9 | `node scripts/producto/referencia-indicadores.mjs --verificar` → «OK · los 5 fixtures … calzan», exit 0. Copia regenerada con `--dir /tmp/…`, `spx.json` alterado (`esperado.sma20[25]+1`) → `--verificar --dir` imprime «1 fixture(s) no calzan … - spx.json», exit 1 |
| C10 | grep del generador por `radar-core\|indicadores` vacío |
| C11 | los dos grep sobre `packages/radar-core/src` vacíos |
| C12 | `node -e …package.json` exit 0 (sin `dependencies`; devDeps solo typescript/vitest) |
| C13 | `pnpm deno:check` imprime la línea exacta, sin AVISO, exit 0 |
| C14 | `pnpm typecheck` y `pnpm test` nombran `packages/radar-core`; C1–C8 verdes |

### RF-02 · Config congelada, `canonicalHash`, pre-registro (C1–C21)
| Cn | Evidencia |
|---|---|
| C1–C3 | ✓ `src/hash/canonical.test.ts › C1…C3` |
| C4 | grep `node:|npm:|jsr:` en `radar-core/src` vacío · `grep -c '"dependencies"' …radar-core/package.json` = 0 · deno:check 0 |
| C5–C10 | ✓ `src/config.test.ts › C5…C10` |
| C11 | ✓ `src/prereg.test.ts › C11` · `pnpm backtest prereg --solo-archivo` imprime `canonical_hash: ff28e291…d46687` = línea 9 de `prereg.md`, exit 0; `git status --short` vacío (el `git diff --exit-code -- <archivo>` lo bloquea la ceguera: ver H3) |
| C12–C17 | ✓ `src/prereg.test.ts › C12…C17` |
| C18–C21 | **NO VERIFICABLE** (pgTAP). Vía alterna: `0003_preregistros.sql` revisado: columnas y defaults de C18 (:8–18), check `^[0-9a-f]{64}$` (:10), índice único parcial `(vigente) where vigente` (:26), RLS (:28), única política `preregistros_leer` select/authenticated/`es_lector()` (:30–32), `revoke all … from anon, authenticated; grant select … to authenticated` (:34–35); `firmar_preregistro` `security definer` + `set search_path = ''` (:44–45), P0001 en segunda firma e id inexistente (:58–63), execute solo `service_role` (:75–76) → 42501 para anon/authenticated. pgTAP `0003_preregistros.test.sql` (36 aserciones) cubre literalmente C18–C21. `supabase-validar` OK |

### RF-03 · Descarga reproducible (C1–C24) → todo OK
| Cn | Evidencia |
|---|---|
| C1 | ✓ `src/datos/fuentes.test.ts › C1` · C2 ✓ `yahoo.test.ts › C2` · C3 ✓ `fred.test.ts › C3` · C4 ✓ `dukascopy.test.ts › C4` |
| C5–C7 | ✓ `binance.test.ts › C5, C6, C7` · C8 ✓ `bitstamp.test.ts › C8` · C9 ✓ `manifiesto.test.ts › C9` |
| C10–C12 | ✓ `http.test.ts › C10, C11, C12` |
| C13, C14, C15, C20, C23 | ✓ `descargar.test.ts` · C16–C19 ✓ `verificar-datos.test.ts` · C24 ✓ `leer.test.ts › C24` |
| C21 | `pnpm backtest descargar desconocida` → «fuente desconocida «desconocida»; válidas: yahoo, fred, dukascopy, binance, bitstamp», exit 1 |
| C22 | `node -e …backtest/package.json` exit 0 (`dukascopy-node` `1.51.1`; sin zip/retry/http/csv) |

### RF-04 · Velas alineadas y eventos (C1–C22) → todo OK
C1–C2 ✓ `velas/horario.test.ts` · C3–C8 ✓ `velas/alinear.test.ts` · C9 ✓ `velas/origen.test.ts` · C10–C14 ✓
`velas/construir.test.ts` · C15 ✓ `eventos/fed.test.ts` · C16 ✓ `eventos/bls.test.ts` · C17–C21 ✓
`eventos/eventos.test.ts` · C22 `grep -n velas packages/backtest/src/cli.ts`: import `./velas/construir.ts` (:20) y
`case 'velas'` (:56). Nota: `events/{fomc,cpi,nfp}.csv` traen solo el encabezado (`wc -l` = 1 cada uno), como declara
RF-04 S4: pendiente del PR, no FAIL.

### RF-05 · Motor (C1–C31) → todo OK
C1–C7 ✓ `motor/fills.test.ts` · C8 ✓ `costos.test.ts` · C9–C11 ✓ `financiacion.test.ts` · C12–C14 ✓ `tamano.test.ts`
(y variantes en `simular.test.ts`) · C15–C18 ✓ `escalera.test.ts` · C19–C23 ✓ `portafolio.test.ts` · C24–C28 ✓
`simular.test.ts` · C29 (**Respuesta** «Motor») y C30 ✓ `motor/casos.test.ts` · C31 grep sobre `src/motor` vacío +
deno:check 0.

### RF-06 · Gestión (C1–C20) → todo OK
C1–C15 ✓ `motor/gestion.test.ts` · C16–C19 ✓ `motor/gestion-simular.test.ts` · C20 grep sobre `gestion.ts` vacío +
deno:check 0.

### RF-07 · Vetos (C1–C15) → todo OK
C1–C6 ✓ `motor/vetos.test.ts` · C7–C11 ✓ `motor/vetos-simular.test.ts` · C12 `pnpm --filter radar-core exec vitest run
src/motor/casos.test.ts` → 2 passed, exit 0 · C13–C14 ✓ `eventos/cargar.test.ts` · C15 grep sobre `vetos.ts` vacío +
deno:check 0.

### RF-08 · Estadística (C1–C14) → todo OK
C1–C5 ✓ `estadistica/metricas.test.ts` · C6 ✓ `azar.test.ts` · C7 ✓ `percentil.test.ts` · C8, C9, C12 ✓
`montecarlo.test.ts` · C10 ✓ `hoja.test.ts` · C11 `node scripts/producto/referencia-estadistica.mjs --verificar` → «OK»,
exit 0; grep del generador vacío · C13 `pnpm exec deno run scripts/producto/montecarlo-paridad.ts` → «paridad
montecarlo: OK», exit 0 · C14 grep sobre `src/estadistica` vacío + deno:check 0.

### RF-09 · Estrategias (C1–C21) → todo OK
C1–C5 ✓ `estrategias/e1.test.ts` · C6–C10 ✓ `e2.test.ts` (C10 además `grep -niE volum e2.ts` vacío) · C11–C15 ✓
`e3.test.ts` y C15 ✓ `comun.test.ts` · C16 ✓ en e1/e2/e3 · C17 ✓ `packages/backtest/src/estrategias.test.ts › C17` +
`prereg --solo-archivo` deja el hash igual (ver RF-02 C11); `params.yaml` :80 `ema_extension: 20 # RN-21`, :89
`ema: [50, 200] # RN-22`, :90 `rsi_periodo: 14 # RN-22` · C18 (**Respuesta**) ✓ ×3 `estrategias/casos.test.ts` y
`motor/casos.test.ts` C29/C30 siguen verdes · C19 ✓ · C20 grep (a) vacío; grep (b) imprime solo
`packages/radar-core/src/estrategias/e2.ts` · C21 greps (a) y (b) vacíos, `grep -cE "e1|e2|e3|alinearDiario" mod.ts` = 4,
typecheck y deno:check 0.

### RF-10 · Matriz (C1–C31) → todo OK
C1, C6, C11, C13, C14, C17 ✓ `matriz/correr.test.ts` · C2, C3, C9, C10, C31 ✓ `matriz/plan.test.ts` · C4, C5, C7, C8,
C25 ✓ `matriz/elecciones.test.ts` · C12 ✓ `matriz/corrida.test.ts` · C15, C16, C30 ✓ `matriz/salida.test.ts` · C18–C22 ✓
`matriz/oos.test.ts` · C23 ✓ `matriz/rendimiento.test.ts` · C24 `grep -n correr cli.ts`: import `./matriz/correr.ts`
(:17), `case 'correr'` (:58) · C26–C29 ✓ `matriz/entrada.test.ts`.

### RF-11 · Clasificación (C1–C15)
| Cn | Evidencia |
|---|---|
| C1–C10 | ✓ `src/clasificacion/clasificar.test.ts › C1…C10` |
| C11 | ✓ `packages/backtest/src/clasificacion-fixture.test.ts › C11` + deno:check 0 |
| C12–C15 | **NO VERIFICABLE** (pgTAP). Vía alterna: `0004_backtests.sql` revisado: `criterios` (:9–14, `version` PK sin default), `backtests` con las columnas y checks de C12 (b) (:22–57; `timeframe` admite null con check `1d/4h`, `clasificacion` solo `aprobada/descartada`), índice único `nulls not distinct` sobre las 6 columnas (:65–66), RLS en ambas (:68–69), políticas `criterios_leer`/`backtests_leer` (:71–77), privilegios (:79–82); `clasificar_backtest()` `returns trigger`, `security definer`, `search_path = ''` (:132–136), P0001 sin vigente (:148–150), orden fijo de motivos y formato `<ruta>: valor <v>, umbral <op> <u>` con `trim_scale` (:117–121), trigger `before insert for each row` y ninguno de update (:216–218). pgTAP `0004_backtests.test.sql` (53 aserciones) inserta las 30 filas y compara con el esperado; C11 (verde) ata ese texto al fixture y a `criteria.yaml`. `supabase-validar` OK |

### RF-12 · `subir` y Storage (C1–C18)
| Cn | Evidencia |
|---|---|
| C1–C14 | ✓ `src/subir.test.ts › C1…C14` · C14 además grep `combinaciones|oos_corrido|clasificacion` en `subir.ts` vacío |
| C15 | ✓ test «C15 · cli.ts registra la orden…» · grep: import `./subir.ts` (:19), `case 'subir'` (:60) |
| C16–C17 | **NO VERIFICABLE** (pgTAP). Vía alterna: `0005_backtests_storage.sql`: `drop not null` (:13), bucket privado con `on conflict (id) do update set public = false` (:16–18), única política `backtests_objetos_leer` select/authenticated/`bucket_id = 'backtests' and es_lector()` (:22–24), sin políticas de escritura. pgTAP `0005_backtests_storage.test.sql` (13 aserciones) cubre C16 (a–c), `attnotnull = false`, `indnullsnotdistinct` y C17 con dueno / sin fila / anon |
| C18 | `grep -c "on conflict (id) do nothing"` = 2 · `grep -c "do update set public = false"` = 1 · `grep -ci "create table"` = 0 · los 12 ids aparecen 1 vez cada uno · filas de catálogo iguales a `supabase/seed.sql` (:6–22: mismos `nombre`, `permite_corto`, `no_visto`) · `supabase-validar` 0 |

### RF-13 · Informe (C1–C19) → todo OK
C1, C2, C14–C18 ✓ `informe/informe.test.ts` (C14 además grep `Date\.now|new Date\(` vacío; C18 además grep
`rest/v1|/rpc/|combinaciones|decision\.json` vacío) · C3, C4 ✓ `informe/datos.test.ts` · C5–C10 ✓
`informe/criterios.test.ts` · C11–C13 ✓ `informe/markdown.test.ts` · C19 ✓ test + grep: import `./informe/informe.ts`
(:16), `case 'informe'` (:62); `informe.ts` importa `../matriz/elecciones.ts` y `../matriz/plan.ts` (:11–12).

### RF-14 · Fixtures de equivalencia (C1–C13) → todo OK
C1–C10 ✓ `equivalencia/fixtures.test.ts` (C2 además grep `method: POST|PATCH|PUT|DELETE|/rpc/` vacío) · C11, C12 ✓
`equivalencia/comparar.test.ts` (C12 pasa con 0 pares: estado del PR, RF-14 S7) · C13 ✓ test + grep: `fixtures.ts`
importa `radar-core` (:15); `cli.ts` import `./equivalencia/fixtures.ts` (:15), `case 'fixtures'` (:64).

### RF-15 · Corridas, Detalle, Entrar (C1–C31) → todo OK
| Cn | Evidencia |
|---|---|
| C1 | ✓ `app/backtest/page.test.tsx › C1` y ✓ `app/backtest/corridas/[codigo]/page.test.tsx › C1` |
| C2, C12, C13 | ✓ `app/backtest/summary.csv/route.test.ts` |
| C3 | ✓ `lib/supabase/servidor.test.ts › C3` + grep `SUPABASE_SECRET_KEY|service_role|NEXT_PUBLIC_` en `servidor.ts` vacío |
| C4–C11, C26 | ✓ `app/backtest/page.test.tsx` · C26 además grep de escrituras en `app/backtest` y `lib/backtest` vacío |
| C14–C18 | ✓ `app/backtest/corridas/[codigo]/page.test.tsx` |
| C19, C20 | ✓ `lib/backtest/corridas.test.ts` |
| C21, C22 | ✓ `app/entrar/acciones.test.ts` · C23 ✓ `formulario-entrar.test.tsx › C23 · Regla D en Entrar` · C24 ✓ ×2 `app/auth/confirmar/route.test.ts` |
| C25 | `grep -c useActionState` = 2 · `grep -cE "toast\.(success|error)\("` = 2 · `grep -c "<Toaster" layout.tsx` = 1 (+ test ✓ C25) |
| C27 | grep `@radix-ui|asChild` vacío · grep hex suelto vacío · grep `SUPABASE_SECRET_KEY|service_role|NEXT_PUBLIC_` vacío · `grep -c "@radix-ui" pnpm-lock.yaml` = 0 · `find … tailwind.config.*` vacío |
| C28 | ✓ `proxy.test.ts › C28` |
| C29 | `node -e …dashboard/package.json` exit 0 (lista cerrada, versiones exactas, Next 16.2.x, React 19.2.x, 3 scripts) |
| C30 | `pnpm typecheck`/`test`/`build` de la raíz corren los tres scripts de `dashboard` → 0, 0, 0 (tabla del gate) |
| C31 | `grep -c "@theme"` = 1 · las 5 líneas de tokens `grep -cF` = 1 cada una |

### RF-16 · Decisión por combinación y pantalla (C1–C28)
| Cn | Evidencia |
|---|---|
| C1–C8 | ✓ `src/decision/decidir.test.ts › C1…C8` · C8 además `grep -niE observaci decidir.ts` vacío. **Observación (no FAIL, ver H4):** los fixtures `src/__fixtures__/decision/{caso-activa,esperado-filas-rf11}.json` de §4 no existen; el caso activa y la decisión esperada van en línea en el test (`decidir.test.ts:14–15` lo declara) y el comportamiento de C1 y C7 se prueba igual |
| C9–C13 | ✓ `src/decision/aplicar.test.ts › C9…C13` (+ «§4 · cli.ts registra la orden decidir») |
| C14–C19 | **NO VERIFICABLE** (pgTAP). Vía alterna: `0006_combinaciones.sql`: columnas y checks de C14 (:9–25, unique `(estrategia_id, activo_id, timeframe)`), historial (:32–48), RLS y políticas de solo lectura (:52–61), `revoke all … from anon, authenticated, service_role; grant select … to authenticated, service_role` (:65–66), trigger de historial `after insert or update` (:91–93), `decidir_combinacion` `security definer` + `search_path = ''` (:105–106), 22023 para decision/motivo inválidos (:116–121), P0001 con el mensaje literal «La combinación no tiene fuera de muestra registrado» solo con corrida `prueba` del pre-registro vigente (:123–137), upsert con `params_hash`, `variante_gestion`, `veto_macro` de la `prueba`, `params` de `estrategias.params_base`, `backtests_ids` y `decidido_por = 'criterios pre-registrados'` (:139–170), execute solo `service_role` (:177–178). pgTAP `0006_combinaciones.test.sql` (69 aserciones) cubre C14–C19 |
| C20–C24 | ✓ `app/backtest/combinaciones/page.test.tsx` · C22 además grep `use client|decidir_combinacion|rpc|insert|…|<form|onClick` en los 3 archivos vacío |
| C25, C26 | ✓ `lib/backtest/combinaciones.test.ts` · C25 además grep de secretos en los 3 archivos vacío |
| C27 | grep `@radix-ui|asChild|#hex` en los 3 archivos vacío |
| C28 | typecheck/test/build 0; `pnpm build` lista `/backtest/combinaciones` |

### RF-17 · Pre-registro y Datos (C1–C19) → todo OK
C1–C3 ✓ `lib/backtest/preregistro.test.ts` · C4–C9 ✓ `components/backtest/preregistro-vista.test.tsx` (C7 además
`grep -c dangerouslySetInnerHTML` = 0) · C9 Datos ✓ `datos-vista.test.tsx › C9` · C10–C12 ✓ `lib/backtest/manifiesto.test.ts`
· C13, C14 ✓ `datos-vista.test.tsx` · C15 ✓ `lib/formato.test.ts › C15` · C16 los 6 `grep -c` dan 2 cada uno;
`grep -lE "use client"` sobre los 7 archivos vacío (+ test ✓ C16) · C17 grep de escrituras/secretos/Radix/hex sobre
los 7 archivos vacío; `git diff origin/dev...HEAD --stat -- 'apps/dashboard/app/backtest/preregistro'
'apps/dashboard/app/backtest/datos' ':(exclude).fabrica'` muestra solo los 2 `page.tsx` y los 2 `page.test.tsx`
(+ test ✓ C17) · C18 ✓ `preregistro/page.test.tsx › C18` · C19 ✓ `datos/page.test.tsx › C19`.

### RF-18 · Corrida en Actions (C1–C27)
| Cn | Evidencia |
|---|---|
| C1–C8 | ✓ `src/corrida/firmar.test.ts › C1…C8` |
| C9–C13, C21 | ✓ `src/corrida/orquestar.test.ts` (C9 ×2, C10 ×4) |
| C14–C17 | ✓ `src/corrida/datos-mercado.test.ts` (C17 ×3 paths) |
| C18, C19 | ✓ `src/corrida/puerta1.test.ts` |
| C20 | ✓ ×9 llamadas con red · grep `console\.(log|error|warn).*SUPABASE_SECRET_KEY` en `src/corrida` vacío |
| C22–C26 | ✓ `src/corrida/workflow.test.ts › C22…C26`. Leí `packages/backtest/ci/backtest-corrida.yml`: secretos solo por `env:` (:55–57, :125–127), ningún `${{` dentro de `run:`, acciones por SHA, `persist-credentials: false` y credencial del tag por `GIT_CONFIG_*` enmascarada (:86–93). `.github/workflows/backtest-corrida.yml` **no existe** (C26 pasa con el aviso; RF-18 S1: pendiente del PR, la fábrica no escribe `.github/`) |
| C27 | **NO VERIFICABLE** (pgTAP). Vía alterna: `0007_datos_mercado.sql`: bucket privado `on conflict (id) do nothing` (:8–10, `grep -c` = 1) + `update … set public = false` (:12), única política `datos_mercado_manifiesto_leer` select/authenticated acotada a `bucket_id = 'datos-mercado' and name = 'data/manifest.json' and es_lector()` (:16–18), sin escritura ni anon. pgTAP `0007_datos_mercado.test.sql` (9 aserciones) cubre C27. `supabase-validar` 0 |

### INT-1 · Integración (C1–C16)
| Cn | Clase | Evidencia |
|---|---|---|
| C1 | navegación | ✓ `app/backtest/integracion.test.tsx › C1 · menú con las cuatro pantallas` |
| C2 | navegación | ✓ `integracion.test.tsx › C2 · de combinaciones al detalle` |
| C3 | navegación | `pnpm build` (sin variables de Supabase) exit 0 y lista las 8 rutas (tabla del gate) |
| C4 | permisos | ✓ `integracion.test.tsx › C4 · sin sesión, toda la consola redirige a /entrar` |
| C5 | permisos | **NO VERIFICABLE** (pgTAP). `integracion_backtest.test.sql` :11–143 cubre (a) dueno y lector, (b) sin fila, (c) anon 42501 y Storage 0, (d) RPC e insert rechazados con 42501; coherente con los grants de 0001–0007 (`es_lector()` de `0001_base.sql:38`; execute de las RPC solo `service_role`) |
| C6 | permisos | grep de escrituras/`es_dueno`/`'dueno'` en `app`, `components`, `lib` vacío · grep `use client` en `layout.tsx` y `navegacion-backtest.tsx` vacío · ✓ `integracion.test.tsx › C6 · la consola entera es de solo lectura` |
| C7 | estados | **NO VERIFICABLE** (pgTAP). `integracion_backtest.test.sql` :145–231 recorre (1)–(8): firma, P0001 en la segunda, trigger clasifica las 3 corridas, `decidir_combinacion` activa → descartada con historial `[activa, descartada]` |
| C8 | estados | ✓ `packages/backtest/src/integracion.test.ts › C8 · subir acepta la salida real de la matriz` |
| C9 | estados | ✓ `integracion.test.tsx › C9 · el detalle muestra la curva que sube subir` |
| C14, C15 | estados | ✓ `integracion.test.ts › C14` (horario real: 22:00/21:00) y `› C15` (catálogo de RF-03, sin stooq) |
| C10 | documentos | ✓ `integracion.test.ts › C10 · decisión y resumen Puerta 1 dicen lo mismo` |
| C11 | documentos | ✓ `integracion.test.ts › C11 · la CLI conoce todas las órdenes` (`cli.ts:22` lista las 10 órdenes) |
| C12 | documentos | `grep -c "data/manifest.json"` en `manifiesto.ts` = 2 y en `datos-mercado.ts` = 1 · ✓ `lib/backtest/integracion-datos.test.ts › C12` |
| C13 | documentos | ✓ `integracion-datos.test.ts › C13 · el manifiesto de RF-03 se lee en la pantalla Datos` |
| C16 | documentos | ✓ `integracion.test.ts › C16 · el informe se arma con la salida real de la matriz` |

## Las cuatro clases de integración (medidas por mí en el diff completo)

| Clase | Cn de la spec | Mi medición | Resultado |
|---|---|---|---|
| navegación | C1, C2, C3 | El menú (`navegacion-backtest.tsx`) enlaza `/backtest`, `/backtest/combinaciones`, `/backtest/preregistro`, `/backtest/datos`; el Detalle se abre desde Corridas (RF-15 C7) y Combinaciones (RF-16 C20) y vuelve con «Volver a Corridas»; `summary.csv` desde Corridas (C11); `/entrar` se alcanza por la redirección de `exigirSesion()` y `/auth/confirmar` por el enlace del correo, y vuelve a `/backtest` (RF-15 C24). Las 8 rutas existen en el `build`. Ninguna pantalla nueva sin entrada | PASA |
| permisos | C4, C5, C6 | `app/backtest/layout.tsx` llama `exigirSesion()` antes de pintar (C4 ✓); ninguna rama por rol en la UI (grep C6 vacío): dueno y lector ven lo mismo y RLS decide; las RPC `firmar_preregistro` y `decidir_combinacion` solo `service_role` (SQL :75–76 y :177–178); `anon` sin privilegio en las 7 tablas nuevas; los dos Route Handlers (`summary.csv`, `auth/confirmar`) exigen sesión o solo canjean el código (RF-15 C2, C24 ✓). El pgTAP C5 queda NO VERIFICABLE en vivo | PASA |
| estados | C7, C8, C9, C14, C15 | Las transiciones de la tanda son las de `plataforma-datos`: firma por RPC (una vez), clasificación por trigger `before insert`, decisión por RPC con upsert e historial por trigger; todas `security definer` con `search_path = ''`. La UI no aplica ninguna (greps RF-15 C26, RF-16 C22/C25, RF-17 C17, INT-1 C6 vacíos). El recorrido punta a punta tiene su test (pgTAP C7, NO VERIFICABLE en vivo) y la cadena CLI real matriz → `subir` → Detalle (C8, C9 ✓) | PASA |
| documentos | C10, C11, C12, C13, C16 | `puerta1.md`, `informe-e<n>.md` y `data/manifest.json` se prueban con datos inventados y `fetch`/cliente simulados; `globalThis.fetch` lanza «red prohibida en tests» en todas las suites; ningún envío real (el issue lo crea `gh` en el workflow, que aquí no corre; Resend/Pushover/n8n no participan en la Tanda 1) | PASA |

## Alcance (archivo del diff → dentro / fuera)

CE1 OK: los 249 archivos del producto están en la unión de las tablas §4 de las 19 specs. Revisé la lista completa
(`--name-status`, 49 primeros + `--stat` 200 restantes): `apps/dashboard/**` (RF-15, RF-16, RF-17, INT-1),
`package.json` (RF-01: `deno`), `pnpm-lock.yaml` (RF-01, RF-02, RF-03, RF-15), `packages/backtest/**` (RF-02…RF-14,
RF-16, RF-18, INT-1), `packages/radar-core/**` (RF-01, RF-02, RF-05…RF-09, RF-11), `scripts/producto/{referencia-
indicadores.mjs, referencia-estadistica.mjs, montecarlo-paridad.ts}` (RF-01, RF-08), `supabase/migrations/0003…0007`
y `supabase/tests/{0003…0007, integracion_backtest}.test.sql` (RF-02, RF-11, RF-12, RF-16, RF-18, INT-1). Ningún archivo
fuera de alcance. **No** cambian: `docs/**` (la Spec y el brain, R4), `.github/**`, `.claude/**`, `factory.config.json`,
`supabase/seed.sql`, `0001_base.sql`, `0002_backtest.sql`, `pine/**`. Dos archivos de §4 **no** aparecen en el diff
(RF-16 `src/__fixtures__/decision/*.json`, H4): falta, no exceso.

## Reglas duras (parte «auditor» de las skills)

| Regla | Medición | Resultado |
|---|---|---|
| Spec §1.5 intacto; `docs/_md/` sin cambios | ningún `docs/` en el diff; `spec:check` 0 | OK |
| Ninguna señal decidida fuera de `radar-core`; RN-40 | estrategias, motor, gestión, vetos y clasificación viven en `packages/radar-core/src/**`; el backtest las importa (`fixtures.ts:15`, `informe.ts:11`); Claude no participa en la Tanda 1 | OK |
| `radar-core` sin dependencias, sin `node:*`/`npm:*`/`jsr:*`, `deno check` | C12/C4 de RF-01/02 (0 deps), greps C11/C31/C20/C15/C14/C21 vacíos, `deno:check` 0 | OK |
| Nada de `@radix-ui`, `asChild`, `tailwind.config.*` | greps RF-15 C27 vacíos, lock 0, find vacío | OK |
| `pnpm build` por tocar páginas y configuración | 0, 8 rutas | OK |
| Secretos: nada en `NEXT_PUBLIC_*`, `SUPABASE_SECRET_KEY` solo en CLI, sin ref fijo | CE2 OK; greps RF-15 C3/C27, RF-16 C25, RF-17 C17 vacíos; URLs desde `SUPABASE_URL`; workflow con secretos por `env:` | OK |
| Mensaje canónico y Regla D | RF-15 C4, C10, C13, C18, C22, C23 (Loader2, «Enviando…», inputs disabled); RF-16 C23; RF-17 C8, C14, C18, C19 ✓ | OK |
| Arquitectura de datos: RLS en toda tabla nueva, escrituras solo por RPC `security definer` con `search_path = ''` o service role, sin `UPDATE` directo desde el cliente, pgTAP por tabla y RPC, migraciones correlativas no editadas | 7 migraciones revisadas (arriba); `supabase-validar` 0; ninguna política de escritura; `0001`/`0002` intactas | OK |
| Pre-registro (`packages/backtest/config/**`) solo lo que las specs ponen en SÍ | RF-02 lo crea; RF-09 agrega 3 claves con cita y regenera el hash (C17); nadie más lo toca; hash estable | OK |
| Portabilidad (RT-13) | `pnpm portabilidad:check` 0 | OK |
| Tests sin red, sin base remota | `globalThis.fetch` con «red prohibida en tests» en las suites; RF-03 C20, RF-04 C21 ✓; `descargar` real solo con fuente inválida (C21) | OK |

## Hallazgos (ninguno es FAIL; cada uno con su evidencia y su archivo)

- **H1 · El guardia `test -d node_modules || pnpm install --frozen-lockfile` no basta cuando el diff agrega paquetes al workspace.** El `node_modules` de la raíz existía, pero `apps/dashboard` no tenía `next` instalado: la primera corrida de `pnpm test` falló en 14 archivos («Cannot find package 'next/server'») y `pnpm typecheck` en «next: not found». `pnpm install --frozen-lockfile` agregó 86 paquetes y todo quedó verde. Es un «vitest: not found» disfrazado (FA-138): la regla debería pedir el install siempre, o comprobar el `node_modules` de cada paquete del diff. Alcance: factory.
- **H2 · pgTAP NO VERIFICABLE en la nube (sin Docker).** Detalle arriba. Pendiente del PR: correr `pnpm supabase test db` con Docker o confiar la primera verificación a `supabase-deploy.yml` en `iapro-dev`. Alcance: plataforma:supabase.
- **H3 · Dos comandos «Verifica» que las specs asignan al auditor chocan con sus propios hooks.** (a) RF-01 C9 pide «una copia de la carpeta en un temporal»: el candado bloqueó `cp packages/radar-core/fixtures/indicadores/*.json /tmp/…` (y con los 5 nombres exactos) por nombrar archivos que el auditor no escribe; usé `--dir <tmp>` del propio generador, que escribe la copia sin nombrar el repo. (b) RF-02 C11 y RF-09 C17 piden `git diff --exit-code -- packages/backtest/config/prereg.md ':(exclude).fabrica'`: la ceguera lo bloqueó dos veces (también con `--stat -- . ':(exclude).fabrica'`); usé `git status --short` (vacío). No rodeé nada: cambié de comando. Para la próxima spec: los «Verifica» del auditor deben ser comandos que `candado.mjs` y `ceguera.mjs` acepten, o los hooks deben aceptar `git diff --exit-code … ':(exclude).fabrica'` y un `cp` cuyo destino es temporal. Alcance: factory.
- **H4 · RF-16 §4 lista `packages/backtest/src/__fixtures__/decision/{caso-activa,esperado-filas-rf11}.json` y no existen.** `decidir.test.ts:14–15`: «El caso activa y la decisión esperada de C7 van en línea: el candado no deja al probador escribir los .json de `__fixtures__/decision/`». El comportamiento de C1 y C7 está probado (✓) y la decisión esperada sigue escrita a mano, así que no es FAIL; es un desvío de forma que el aprobador dejó pasar y una limitación del candado del probador-rojo (abre tests, no fixtures JSON junto a ellos). Alcance: factory.
- **H5 · Pendientes que las specs ya declaran y el estado final confirma** (para la lista del PR, no FAIL): `events/{fomc,cpi,nfp}.csv` solo con encabezado (RF-04 S4); `.github/workflows/backtest-corrida.yml` sin copiar (RF-18 S1, C26 avisa); `instruments.yaml` con `null` + pendiente y velas 4h de spx/ndx sin fuente (RF-02 C8 j, RF-04 P3, RF-10 §6); fixtures de RF-01 sintéticos (S1) y de RF-14 ausentes (S7); `brain:check` avisa `[tamano]` en 8 archivos de `.claude/agents/` preexistentes.

## Comandos corridos (resumen)

`git fetch origin dev` · `git diff origin/dev...HEAD --stat|--name-status -- . ':(exclude).fabrica'` · `pnpm install
--frozen-lockfile` · `pnpm test` · `pnpm typecheck` · `pnpm lint` · `pnpm build` · `pnpm deno:check` · `pnpm test:hooks`
· `pnpm brain:check` · `pnpm spec:check` · `pnpm portabilidad:check` · `node scripts/fabrica/alcance.mjs verificar 7` ·
`node scripts/producto/supabase-validar.mjs` · `pnpm --filter {radar-core,backtest,dashboard} exec vitest run
--reporter=verbose` · `pnpm --filter radar-core exec vitest run src/motor/casos.test.ts` · `node
scripts/producto/referencia-indicadores.mjs --verificar [--dir]` · `node scripts/producto/referencia-estadistica.mjs
--verificar` · `pnpm exec deno run scripts/producto/montecarlo-paridad.ts` · `pnpm backtest prereg --solo-archivo` ·
`pnpm backtest descargar desconocida` · `git status --short` · todos los `grep`, `node -e` y `find` citados arriba ·
`docker info` y `pnpm supabase status` (para constatar la ausencia de base local).
