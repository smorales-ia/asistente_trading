# Construcción · tarea 7 · bloque 6/9 (RF-12, RF-13, RF-14) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/migrations/0005_backtests_storage.sql | A | RF-12 §3 SÍ: (a) `alter … timeframe drop not null` (en 0004 ya admite null, así que no cambia nada: P1 quedó resuelto en el bloque 5); (b) bucket `backtests` privado (`on conflict (id) do update set public = false`) y una sola política `backtests_objetos_leer` (select, authenticated, `bucket_id = 'backtests' and es_lector()`), sin políticas de escritura; (c) las 3 estrategias y los 9 activos de `seed.sql` con `on conflict (id) do nothing`. Sin `create table`. Número 0005 = el correlativo libre (S5) |
| supabase/tests/0005_backtests_storage.test.sql | A | RF-12 C16, C17 (+ 2 comprobaciones del catálogo de C18). 13 pruebas. No está en el Candado de 02-pruebas.md (el probador no pudo crearlo) y sí en §4 de la spec |
| packages/backtest/src/subir.ts | A | RF-12: `ejecutarSubir({ argv, results, config, env, fetch })`. Orden: entorno → run_id (`^[A-Za-z0-9][A-Za-z0-9._-]*$`, sin `/` ni `..`) → carpeta (metrics.json, trades.csv, curva equity.svg/curva.svg/curva.png, params_hash.txt de 64 hex, claves de identidad, timeframe 1d/4h/agrupado) → GET pre-registro vigente → PATCH `estrategias` (params_base) y `activos` (11 columnas espejo + `cluster`), cada uno con `return=representation` y error si vuelve `[]` → POST a Storage con `x-upsert: true` → POST `backtests?on_conflict=…` con `resolution=merge-duplicates`. `agrupado` → `null`. Reutiliza `leerConfiguracion` (config.ts) y `Resultado` (prereg.ts) |
| packages/backtest/src/__fixtures__/subir/run-prueba-001/{metrics.json,trades.csv,params_hash.txt,equity.svg} | A | RF-12 §4: corrida inventada (los mismos valores que usa el test) |
| packages/backtest/src/informe/datos.ts | A | RF-13: `reunirDatos` y `leerCorridas`. El veto elegido sale de `vetoElegido` de `matriz/elecciones.ts` (RF-10 C5); `agrupar` y `pfPorCombinacion` inyectables |
| packages/backtest/src/informe/criterios.ts | A | RF-13: `evaluarEstrategia` (exportada, para RF-16): 9 filas de diseño, 3 por corrida de robustez (o 3 con `—`), 1 de no vistos, 6 de prueba; formato de umbral `<op> <String(u)>` igual al motivo de RF-11; decisión de S5 |
| packages/backtest/src/informe/markdown.ts | A | RF-13: `escribirInforme`; secciones de C11, tablas de C12, sin fecha ni texto de opinión |
| packages/backtest/src/informe/informe.ts | A | RF-13: `ejecutarInforme({ argv, raiz, env, fetch, agrupar?, pfPorCombinacion? })`; escribe los tres informes y, sin `--solo-archivo`, los sube a `backtests/informes/` e imprime `informe E<n>: <enlace>`. Por defecto usa `agrupar` y `pfPorCombinacion` de `../matriz/elecciones.ts` y `ESTRATEGIAS` de `../matriz/plan.ts` |
| packages/backtest/src/equivalencia/comparar.ts | A | RF-14: `compararFixtures`, `csvAEspejo` (regla de C6), `textoEspejo` (un objeto por línea, salto final). Solo mira `fixtures/series/` y las carpetas `e<n>/` de radar-core (no `indicadores/`, `casos/` ni `clasificacion/`) |
| packages/backtest/src/equivalencia/fixtures.ts | A | RF-14: `ejecutarFixtures({ raizBacktest, raizRadarCore, env, fetch })`: un solo GET a `combinaciones` con `decision=eq.activa`; valida todo en memoria y recién entonces escribe. Reutiliza `COLUMNAS_TRADES` (matriz/salida.ts), `archivoVelas` (matriz/entrada.ts), `leerVelas` (datos/csv.ts) y `ema`, `rsi`, `atr`, `bollinger` de radar-core |
| packages/backtest/src/cli.ts | M | registra `subir`, `informe` y `fixtures` (imports de `./subir`, `./informe/informe`, `./equivalencia/fixtures`), los suma a `ORDENES` y actualiza el comentario de cabecera |

`packages/backtest/src/matriz/elecciones.ts` (§4 de RF-13, «solo si hace falta») **no se tocó**: `vetoElegido`, `agrupar` y `pfPorCombinacion` ya estaban exportadas.

## Criterios → test que lo cubre
Verde en local: `pnpm --filter backtest exec vitest run src/subir.test.ts src/informe src/equivalencia` → **7 archivos, 47 tests, todos verdes**. Suite completa del paquete: 38 archivos, 142 tests verdes. `pnpm typecheck` y `pnpm lint` en 0.

- RF-12 · C1–C14 → `packages/backtest/src/subir.test.ts` › «C1 …» a «C14 …» (verdes). C14 grep `grep -nE "combinaciones|oos_corrido|clasificacion" packages/backtest/src/subir.ts` → sin salida (código 1).
- RF-12 · C15 → `subir.test.ts` › «C15 …» (verde) y el grep: `cli.ts:16 import { ejecutarSubir } from './subir.ts'`, `cli.ts:57 case 'subir':`.
- RF-12 · C16, C17 → `supabase/tests/0005_backtests_storage.test.sql` (escrito; **NO VERIFICABLE** en esta sesión, ver Desvíos).
- RF-12 · C18 → greps sobre la migración: `on conflict (id) do nothing` = 2 · `do update set public = false` = 1 · `create table` = 0 · los 12 ids entre comillas simples = 1 cada uno · `node scripts/producto/supabase-validar.mjs` → «OK · supabase/: 5 migración(es) bien formadas, con RLS y sin secretos» (código 0).
- RF-13 · C3, C4 → `packages/backtest/src/informe/datos.test.ts` (verdes).
- RF-13 · C5–C10 → `packages/backtest/src/informe/criterios.test.ts` (verdes).
- RF-13 · C11–C13 → `packages/backtest/src/informe/markdown.test.ts` (verdes).
- RF-13 · C1, C2, C14–C18 → `packages/backtest/src/informe/informe.test.ts` (verdes). Greps de C14 (`Date\.now|new Date\(`) y C18 (`rest/v1|/rpc/|combinaciones|decision\.json`) sobre los 4 archivos → sin salida (código 1).
- RF-13 · C19 → `informe.test.ts` › «C19 …» (verde) y greps: `cli.ts:13 import { ejecutarInforme } from './informe/informe.ts'`, `cli.ts:59 case 'informe':`, `informe.ts:11-12 import … from '../matriz/…'`.
- RF-14 · C1–C10, C13 → `packages/backtest/src/equivalencia/fixtures.test.ts` (verdes). Grep de C2 (`method: *['"](POST|PATCH|PUT|DELETE)|/rpc/`) → sin salida (código 1). Greps de C13: `fixtures.ts:15 import { atr, bollinger, ema, rsi } from 'radar-core'`, `cli.ts:12 import { ejecutarFixtures } from './equivalencia/fixtures.ts'`, `cli.ts:61 case 'fixtures':`.
- RF-14 · C11, C12 → `packages/backtest/src/equivalencia/comparar.test.ts` (verdes; C12 informa 0 pares: el PR no trae fixtures reales, S7).
- CE1–CE3: `node scripts/fabrica/alcance.mjs verificar 7` → «Criterios estándar: CUMPLE». `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/7/01-spec.md` → «SIN PLANTILLAS» (código 0).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- **pgTAP de 0005 sin correr.** El bloque 5 lo corrió con un Postgres 16 del sistema y stubs; aquí lo intenté en `/var/tmp/pgrf12` y el candado del constructor bloqueó el comando («es una carpeta que contiene archivos bajo candado»). No lo reintenté por otra vía (FA-141). C16 y C17 quedan **NO VERIFICABLE** para el gate o el auditor. Riesgos que conviene mirar al correrlo en la base local: (1) el `insert` directo en `storage.objects` y en `auth.users` como `postgres` (en Supabase local se permite; si una versión nueva de Storage lo restringe con un trigger, el test lo dirá); (2) la sesión de `authenticated` se arma con `set local "request.jwt.claims"` y `set local "request.jwt.claim.sub"`, que es lo que lee `auth.uid()`.
- **`alter … drop not null` en 0005 es un no-op:** `0004_backtests.sql` ya creó `timeframe` sin `not null` (el bloque 5 tomó la salida conservadora de P1). Se deja igual porque la spec lo pide en (a) y no daña.
- **Salida de `informe --solo-archivo`:** imprime `informe E<n>: results/informe-e<n>.md`; con subida, solo las líneas con el enlace de Storage (la spec fija solo esa línea en C15).
- **`fixtures`, combinaciones repetidas:** si la base devuelve dos filas con la misma estrategia, activo y timeframe, se escribe un solo fixture (la primera fila). No hay criterio que lo pida; es para no escribir dos veces el mismo archivo.
- Ninguno más.

## Notas para el PR (FA-128; fuera del alcance, no se aplicaron)
- Las preguntas abiertas de las tres specs siguen para Sergio: RF-12 P2 (`spread_costo`), P3 (`fuente_datos` es text y el yaml trae una lista), P4 (`codigo` sin versión de parámetros: con un `params.yaml` nuevo la subida chocaría con 409); RF-13 P1–P4; RF-14 P1 (quién corre `pnpm backtest fixtures` con datos reales y commitea los archivos), P2–P4.
- `subir` reutiliza `leerConfiguracion`, que también lee `criteria.yaml` y `prereg.md`: la carpeta `config/` debe estar completa (lo está en el repo y en el workflow).

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
