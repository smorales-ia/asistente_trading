# Pruebas en rojo · tarea 7 · bloque 8/9 · RF-18 (corrida en GitHub Actions)

## Contrato de API que fijan los tests (la spec no nombra las funciones)
Todas reciben dobles inyectados y devuelven `{ codigo, stdout, stderr }` (tipo `Resultado` de `prereg.ts`):
- `ejecutarFirmar({ argv, raiz, env, fetch, sleep, ahora, ejecutar })` en `corrida/firmar.ts` (argv = lo que sigue a `corrida firmar`).
- `prepararDatos({ raiz, env, fetch, ejecutar })` en `corrida/datos-mercado.ts`.
- `escribirPuerta1({ raiz, env, fetch, mencion })` en `corrida/puerta1.ts` (escribe `<raiz>/results/puerta1.md`).
- `ejecutarCorrida({ argv, raiz, env, fetch, sleep, ahora, ejecutar })` en `corrida/orquestar.ts`: el despachador de `corrida <firmar|automatica|manual>` (argv = lo que sigue a `corrida`). El `cli.ts` solo lo enruta.
- `ejecutar(argv)` = corre otra orden de la misma CLI y devuelve su código. `raiz` = carpeta del paquete con `config/`, `data/` y `results/`. `GITHUB_OUTPUT`, `GITHUB_SERVER_URL`, `GITHUB_REPOSITORY` y `GITHUB_RUN_ID` salen de `env`.
- Decisiones donde la spec no precisaba: el manifiesto ausente del bucket es 400 o 404 (C15), cualquier otro estado es error; las subidas de C15 van después de `verificar-datos` y antes de `velas`.

## Tabla Cn → test → falla con
| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1–C8 | `packages/backtest/src/corrida/firmar.test.ts` | `C1 · sin variables de la base no hace nada` … `C8 · firma rechazada sin secretos ni tag` | `Cannot find module './firmar.ts'` (lo crea la spec) |
| C14–C17 | `packages/backtest/src/corrida/datos-mercado.test.ts` | `C14 · baja los datos del bucket`, `C15 · descarga y deja los datos en el bucket`, `C16 · error de Storage sin secretos ni cuerpo`, `C17 · un path del manifiesto no sale de data/raw` (3 paths) | `Cannot find module './datos-mercado.ts'` |
| C18, C19 | `packages/backtest/src/corrida/puerta1.test.ts` | `C18 · resumen por estrategia con mención`, `C19 · sin combinaciones no hay resumen` | `Cannot find module './orquestar.ts'` / `'./puerta1.ts'` |
| C9–C13, C20, C21 | `packages/backtest/src/corrida/orquestar.test.ts` | `C9 · ningún bloque sin firma`, `C10 · secuencia completa…`, `C10 · sin --mencion…`, `C11 …`, `C12 …`, `C13 …`, `C20 · ningún error imprime la clave ni el cuerpo` (9 casos), `C21 · la CLI enruta corrida y sus subórdenes` | `Cannot find module './orquestar.ts'` |
| C22–C26 | `packages/backtest/src/corrida/workflow.test.ts` | `C22 · …`, `C23 · …`, `C24 · …`, `C25 · …`, `C26 · la copia en .github es idéntica` | `ENOENT … packages/backtest/ci/backtest-corrida.yml` (lo crea la spec) |

Todos fallan por un módulo o archivo que la spec crea (§4), no por un typo ni un mock mal armado. El detalle de las aserciones del comportamiento (escrituras con tabla, cuerpo y número de llamadas; ausencia con su gemelo de presencia; secuencia exacta de `ejecutar`) queda listo para cuando existan los módulos.

## Comando y resumen
- `pnpm exec vitest run packages/backtest/src/corrida` → 5 archivos fallidos (carga), 0 casos ejecutados, 0 pasados: 4 por `Cannot find module` y `workflow.test.ts` por `ENOENT` del yml.
- `pnpm typecheck` → los únicos errores son `TS2307 Cannot find module './datos-mercado.ts' | './firmar.ts' | './orquestar.ts' | './puerta1.ts'` en mis tests (módulos que la spec crea); ninguno de tipos propios.

## Cn sin test
- **C27** (pgTAP del bucket `datos-mercado`): el candado de `probador-rojo` solo deja escribir `*.test.ts` y `*.test.tsx`; `supabase/tests/0007_datos_mercado.test.sql` fue rechazado. Queda con su verificación: `pnpm supabase test db` (base local) · `grep -c "on conflict (id) do nothing" supabase/migrations/0007_datos_mercado.sql` ≥ 1 · `node scripts/producto/supabase-validar.mjs` código 0. Pendiente para el constructor o el responsable: escribir el pgTAP (9 aserciones: bucket `public = false`; dueño ve 1 manifiesto y 0 crudos; sin fila 0; anon 0; una sola política que nombra `'datos-mercado'`, SELECT para `authenticated` con `es_lector()`; ninguna de escritura ni de `anon`).
- **C20 (grep)**: `grep -rnE --exclude-dir=.fabrica "console\.(log|error|warn).*SUPABASE_SECRET_KEY" packages/backtest/src/corrida` lo mide el auditor o el gate; el caso de Vitest cubre la parte de la salida.
- Lo que solo se mide en vivo (spec §6): terminar en verde, las 30 filas de `base`, el issue abierto.

## Candado
Archivos de test que creé (el constructor no puede editarlos):
- `packages/backtest/src/corrida/firmar.test.ts`
- `packages/backtest/src/corrida/datos-mercado.test.ts`
- `packages/backtest/src/corrida/puerta1.test.ts`
- `packages/backtest/src/corrida/orquestar.test.ts`
- `packages/backtest/src/corrida/workflow.test.ts`
