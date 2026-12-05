# Spec · tarea 7 · RF-12 · Registro en Supabase (`pnpm backtest subir <run_id>`)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 6 «Supabase», junto con RF-13 y RF-14)

## 1. Objetivo
Dejar cada corrida del backtest registrada en Supabase con la orden `pnpm backtest subir <run_id>`: sube el CSV de
operaciones y la curva al bucket privado `backtests` de Storage, escribe o actualiza la fila de la corrida en `backtests`
con sus enlaces y sincroniza `activos` y `estrategias` desde los yaml. Es para el workflow de la corrida (RF-18), que la
llama por cada corrida de `results/`, y para la consola IF-01 (RF-15 a RF-17), que solo lee. La base guarda lo que se
probó; nadie escribe `combinaciones` por aquí (RN-30).

## 2. Contexto (fuentes)
- Spec §3.3 RF-12 (requisito y «Listo cuando»: re-subir no duplica; URL de Storage 200 con sesión y 401 sin sesión) · §3.2 (Detalle por `/backtest/corridas/[codigo]`; CSV y curva «de Storage») · §3.5 (la Tanda 2 recibe `activos` con paso, tasas, `session_close_utc`, `permite_corto` y clúster).
- Spec §6 (convenciones) · §6.1 (`es_lector()`; escribe solo el service role o una RPC) · §6.2 filas `backtests` (columnas, `timeframe {1d, 4h}`, `UNIQUE (estrategia_id, activo_id, timeframe, periodo, variante, params_hash)`, trigger al insertar), `activos` («Espejo de `instruments.yaml`; `pnpm backtest subir` lo sincroniza»), `estrategias` («Semilla desde `params.yaml`»), `combinaciones` («Solo por RPC `decidir_combinacion()`»), `preregistros`.
- Spec §5.3 RN-25 (cada corrida cuelga de un pre-registro) · §5.4 RN-26 (cada corrida en `backtests` con su `params_hash`; `gestion` «agrupado», `veto` y `portafolio` no son de un activo) · §5.5 RN-30.
- Spec §3.3 RF-10 (`results/<run_id>/{trades.csv,equity.csv,metrics.json,params_hash.txt}` y una imagen PNG o SVG de la curva) · RF-11 (trigger `clasificar_backtest()` al insertar) · RF-18 (`subir` tras cada bloque, con los secretos del environment).
- Spec §10 RNF-03 (idempotencia) y RNF-04 (RLS) · §11 RT-08 y RT-12 (sin red ni base remota en tests) · §2.5.
- Issue #7 §Respuestas: «si algo de la Spec no alcanza para decidir, toma el supuesto más conservador… y déjalo en los pendientes del PR». Por eso P1–P4 no bloquean.
- ADR-001 (la migración llega a `iapro-dev` solo por GitHub Actions) · ADR-002 (backtest en TypeScript).
- Skills `plataforma-datos` (RLS, pgTAP, `UNIQUE` de idempotencia, secretos solo por entorno, mocks), `stack-app` (Vitest co-ubicado, sin dependencias nuevas), `reglas-proyecto` (§1.5 regla 10).
- Specs hermanas leídas (contratos que esta spec respeta):
  - `01-spec-RF-11.md` (bloque 5): crea `backtests` y `criterios` en `0004_backtests.sql` con RLS de solo lectura, política `backtests_leer`, la unicidad con `nulls not distinct` y el trigger; su §3 NO dice «RF-12 no vuelve a crear `backtests` ni `criterios`». Su C12 pone `timeframe` «no nulo» (choque: P1).
  - `01-spec-RF-10.md` C15 y S3: la carpeta de la corrida trae exactamente `trades.csv`, `equity.csv`, `metrics.json`, `params_hash.txt` y `equity.svg`; `metrics.json` trae `codigo`, `estrategia_id`, `activo_id`, `timeframe`, `periodo`, `variante`, `variante_gestion`, `veto_macro`, `params_hash`, `fecha_inicio`, `fecha_fin` y las métricas de §6.2; en las corridas agrupadas `activo_id` y `timeframe` = `agrupado`.
  - `01-spec-RF-02.md` C5 y C8: claves de `params.yaml` (`e1`, `e2`, `e3`, `portafolio.clusters.risk_on`) y de `instruments.yaml` que se sincronizan; crea `preregistros` (0003), `cli.ts` y `config.ts`. Su §3 NO deja aquí «sincronizar `activos` y `estrategias` desde los yaml».
  - `01-spec-RF-18.md` S4 y C6: la fila de `criterios` la carga la subórden `firmar`, no `subir`. C13: `subir` se llama una vez por carpeta de `results/`.
  - `01-spec-RF-16.md` S10 y `01-spec-INT-1.md` S3 y C8: corrida agrupada = `activo_id` y `timeframe` nulos en la base; la curva de la matriz es `equity.svg`.
  - `01-spec-RF-13.md` §3: usa el bucket `backtests` de esta RF (bajo `informes/`).
- Mapa: RF-12 sin ⚠.
- Premisa medida (FA-48): `packages/` no existe en la rama; `supabase/migrations/` trae solo `0001_base.sql` y `0002_backtest.sql` (`estrategias`, `activos` con las columnas espejo de §6.2); `supabase/tests/` trae `0001_base.test.sql` y `0002_backtest.test.sql`; ningún bucket en una migración. `supabase/seed.sql:12-22` carga los 9 activos y `:6-10` las 3 estrategias; `.github/workflows/supabase-deploy.yml:104` aplica `db push --include-all --remote --yes` sin `--include-seed` (S4). Nada de RF-12 está hecho.

## 3. Alcance
**SÍ**
- Migración `0005_backtests_storage.sql`: (a) `public.backtests.timeframe` admite `null` (corrida agrupada), con el check `1d`/`4h` intacto; (b) bucket privado `backtests` de Storage (`public = false`, también si ya existía) con una sola política de lectura en `storage.objects` para `authenticated` con `bucket_id = 'backtests'` y `es_lector()`, sin políticas de escritura; (c) las filas de catálogo que piden las claves foráneas de `backtests`: las 3 estrategias y los 9 activos con los `id`, `nombre`, `permite_corto` y `no_visto` de `supabase/seed.sql`, con `on conflict (id) do nothing`.
- Orden `pnpm backtest subir <run_id>`, en este orden: valida el entorno, el `run_id` y la carpeta `packages/backtest/results/<run_id>/`; busca el pre-registro vigente; sincroniza `estrategias.params_base` y las columnas espejo de `activos` desde los yaml; sube `trades.csv` y la curva al bucket `backtests` bajo `<run_id>/`; y escribe la fila de `backtests` con upsert por la unicidad de §6.2, con `csv_url` y `curva_url`.
- La curva es `equity.svg` (RF-10 C15); si no está, `curva.svg` o `curva.png`, en ese orden (RF-10 permite PNG o SVG).
- `agrupado` en `activo_id` o `timeframe` de `metrics.json` se escribe como `null`.
- Contrato de lectura de `metrics.json`: las claves de identidad y de métricas llevan el nombre de la columna de §6.2 (lista en C8); el objeto completo va además en `metrics jsonb` (con `variante_gestion` y `veto_macro`, que lee RF-16).
- Errores sin secretos ni cuerpo del servicio; un paso que falla corta los siguientes.
- Registrar la orden `subir` en la CLI.

**NO**
- Crear `backtests` o `criterios`, sus políticas, su unicidad y el trigger `clasificar_backtest()`, y calcular `clasificacion`, `motivo` y `criterios_version` (→ #7 RF-11 · Spec §3.3 RF-11; `01-spec-RF-11.md` §3 SÍ, `0004_backtests.sql`): aquí solo se ajusta la nulidad de `timeframe` y la orden nunca envía esas tres columnas.
- Cargar la fila de `criterios` en la base (→ #7 RF-18 · Spec §3.3 RF-18; `01-spec-RF-18.md` S4 y C6, subórden `firmar`).
- Escribir `results/<run_id>/` y `oos_corrido` (→ #7 RF-10 · Spec §3.3 RF-10).
- La tabla `combinaciones`, `combinaciones_historial` y `decidir_combinacion()` (→ #7 RF-16 · Spec §3.3 RF-16): `subir` no escribe `combinaciones` (Spec RF-12).
- `preregistros` y `firmar_preregistro()` (→ #7 RF-02 · Spec §3.3 RF-02): aquí solo se lee la fila vigente.
- El informe y su subida a Storage (→ #7 RF-13 · Spec §3.3 RF-13) y los fixtures de equivalencia (→ #7 RF-14 · Spec §3.3 RF-14).
- El bucket `datos-mercado` y subir velas o el manifiesto (→ #7 RF-18 · Spec §3.3 RF-18, §7.1); el bucket `capturas` (Tanda 2).
- Las pantallas de IF-01 y el `summary.csv` de Corridas (→ #7 RF-15 · Spec §3.2).
- Llamar `subir` desde el workflow y elegir `dev` o `prd` (→ #7 RF-18 · Spec §3.3 RF-18).
- Subir `equity.csv`, `metrics.json` o `params_hash.txt` a Storage (la Spec pide «CSV y curva»).
- Sincronizar a `activos` `nombre`, `spread_costo`, `broker`, `instrumento_vivo`, `horario_mercado` o `fuente_datos` (P2, P3); tocar `estrategias.activa`, `nombre` o `descripcion`.
- Editar `0002_backtest.sql`, `0003` (RF-02) o `0004` (RF-11); cambiar `supabase/seed.sql`, `package.json`, `pnpm-lock.yaml`, los yaml de `packages/backtest/config/` o `docs/brain/supabase.md`; tocar los tests de bloques anteriores.
- Dependencias nuevas: la escritura va por `fetch` a la API REST y a la API de Storage (sin `@supabase/supabase-js`), como RF-02 y RF-10.
- Correr `subir` con las variables reales desde la nube de la fábrica o desde un test (RT-08).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0005_backtests_storage.sql` | crear | `timeframe` nulo, bucket `backtests` privado y su política de lectura, filas de catálogo (número: S5) |
| `supabase/tests/0005_backtests_storage.test.sql` | crear | C16, C17 |
| `packages/backtest/src/subir.ts` | crear | la orden `subir`: carpeta de la corrida, pre-registro vigente, sincronización, Storage y upsert por `fetch` inyectable |
| `packages/backtest/src/subir.test.ts` | crear | C1–C14 |
| `packages/backtest/src/cli.ts` | modificar | registrar `subir <run_id>` (el archivo lo crea RF-02, bloque 1) |
| `packages/backtest/src/__fixtures__/subir/run-prueba-001/metrics.json` | crear | métricas inventadas de una corrida (C8) |
| `packages/backtest/src/__fixtures__/subir/run-prueba-001/trades.csv` | crear | 3 operaciones inventadas |
| `packages/backtest/src/__fixtures__/subir/run-prueba-001/params_hash.txt` | crear | 64 caracteres `a` y salto de línea |
| `packages/backtest/src/__fixtures__/subir/run-prueba-001/equity.svg` | crear | un SVG mínimo |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta RF). En C1–C14 el `fetch` es un doble inyectado; `globalThis.fetch` está
reemplazado (`vi.stubGlobal`) por una función que lanza «red prohibida en tests» y que nunca se llama; la carpeta de
resultados es `src/__fixtures__/subir/` (o una copia temporal, cuando el criterio cambia un archivo) y la de
configuración es `packages/backtest/config/`. Salvo que el criterio diga otra cosa: `SUPABASE_URL =
"https://ejemplo.invalid"`, `SUPABASE_SECRET_KEY = "clave-de-prueba-123"`, y el doble responde al GET del pre-registro
vigente `[{ "id": "00000000-0000-4000-8000-000000000001" }]`, a cada PATCH un arreglo con una fila, a cada subida a
Storage 200 y al POST de `backtests` 201. Se corren con `pnpm --filter backtest exec vitest run src/subir.test.ts`.

*Validación antes de escribir*
- **C1** · Dado un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` · Cuando se ejecuta `subir run-prueba-001` · Entonces sale con código 1, el error nombra las dos variables por su nombre y `fetch` no se llama
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C1 · sin variables de la base no escribe nada»
- **C2** · Dado, en una copia temporal de la carpeta de la corrida, cada uno de estos casos por separado: (a) sin `metrics.json`; (b) sin `trades.csv`; (c) sin `equity.svg`, `curva.svg` ni `curva.png`; (d) `params_hash.txt` con `abc`; (e) `metrics.json` sin una de las claves `estrategia_id`, `activo_id`, `timeframe`, `periodo` o `variante` (un caso por clave); (f) `metrics.json` con `timeframe: "1h"` · Cuando se ejecuta `subir` con ese `run_id` · Entonces cada caso sale con código 1; el error nombra el archivo o la clave que falla (en (c), `equity.svg`; en (f), `timeframe`); y `fetch` no se llama (Spec §6.2 `timeframe {1d, 4h}`; RF-11 C12: `variante` no nula)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C2 · carpeta de la corrida incompleta»
- **C3** · Dado los `run_id` `""`, `../otro`, `a/b` y `..` · Cuando se ejecuta `subir` con cada uno · Entonces sale con código 1 con un error que contiene «pnpm backtest subir <run_id>», no lee fuera de la carpeta de resultados y `fetch` no se llama
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C3 · run_id inválido»
- **C4** · Dado el doble que responde `[]` al GET del pre-registro vigente · Cuando se ejecuta `subir run-prueba-001` · Entonces la única llamada a `fetch` es un GET a `https://ejemplo.invalid/rest/v1/preregistros` con el filtro `vigente=eq.true`, sale con código 1 y el error contiene «pre-registro vigente» (Spec RN-25)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C4 · sin pre-registro vigente no sube»

*Sincronización de catálogos (Spec §6.2)*
- **C5** · Dado `packages/backtest/config/` del repo · Cuando se ejecuta `subir run-prueba-001` · Entonces hay exactamente 9 PATCH a `https://ejemplo.invalid/rest/v1/activos?id=eq.<id>`, uno por activo de `instruments.yaml`, con la cabecera `Prefer` que contiene `return=representation`; el cuerpo de cada uno trae exactamente las claves de esta lista, con el valor de su entrada en `instruments.yaml` (un `null` del yaml va como `null`): `paso`, `valor_por_paso`, `minimo_nocional`, `margen_pct`, `permite_corto`, `session_close_utc`, `tasa_largo`, `tasa_corto`, `tasa_revisada_el`, `tasa_fuente`, `no_visto`; más `cluster` = `<nombre>` cuando el id aparece en la lista `params.yaml` › `portafolio.clusters.<nombre>`; y nada más. Para `spx` el cuerpo incluye `paso: 0.01`, `permite_corto: true`, `tasa_largo: 6.39`, `tasa_corto: -1.39`, `no_visto: false`, `session_close_utc: { "invierno": "21:00", "verano": "20:00" }` y `cluster: "risk_on"`, y no trae `id`, `nombre`, `spread_costo`, `fuente_datos`, `clase` ni `costo_por_operacion`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C5 · activos espejo de instruments.yaml»
- **C6** · Dado `packages/backtest/config/params.yaml` del repo · Cuando se ejecuta `subir run-prueba-001` · Entonces hay exactamente 3 PATCH a `https://ejemplo.invalid/rest/v1/estrategias?id=eq.E1`, `…=eq.E2` y `…=eq.E3`, cuyos cuerpos son exactamente `{ "params_base": <params.e1> }`, `{ "params_base": <params.e2> }` y `{ "params_base": <params.e3> }` (las secciones `e1`, `e2`, `e3` del yaml parseado), sin `activa`, `nombre` ni `descripcion`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C6 · estrategias.params_base desde params.yaml»
- **C7** · Dado el doble que responde `[]` (cero filas actualizadas) al PATCH de `activos?id=eq.xagusd` · Cuando se ejecuta `subir run-prueba-001` · Entonces sale con código 1, el error contiene «xagusd», y no hay ninguna subida a `/storage/v1/` ni POST a `/rest/v1/backtests`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C7 · falta un activo en la base»

*Storage y fila de la corrida*
- **C8** · Dado `run-prueba-001` con `metrics.json` = `{ "codigo": "run-prueba-001", "estrategia_id": "E1", "activo_id": "spx", "timeframe": "1d", "periodo": "diseno", "variante": "base", "variante_gestion": "sin_be", "veto_macro": true, "params_hash": "<"a" × 64>", "fecha_inicio": "2005-01-01", "fecha_fin": "2018-12-31", "operaciones": 120, "profit_factor": 1.42, "retorno_por_anio": { "2005": 3.1 } }` (las demás métricas, valores inventados que fija el probador) · Cuando se ejecuta `subir run-prueba-001` · Entonces:
  - (a) hay un POST a `https://ejemplo.invalid/storage/v1/object/backtests/run-prueba-001/trades.csv` con `Content-Type: text/csv` y otro a `…/backtests/run-prueba-001/equity.svg` con `Content-Type: image/svg+xml`, ambos con la cabecera `x-upsert: true` y con el contenido exacto del archivo;
  - (b) después de los dos, un solo POST a `https://ejemplo.invalid/rest/v1/backtests?on_conflict=estrategia_id,activo_id,timeframe,periodo,variante,params_hash` con `Prefer` que contiene `resolution=merge-duplicates`;
  - (c) su cuerpo JSON tiene exactamente las claves `codigo` (= `"run-prueba-001"`), `estrategia_id`, `activo_id`, `timeframe`, `periodo`, `variante`, `fecha_inicio`, `fecha_fin`, `operaciones`, `saltadas_por_tamano`, `profit_factor`, `retorno_neto_pct`, `drawdown_max_pct`, `acierto_pct`, `ratio_promedio`, `expectativa_r`, `t_stat`, `peor_anio_pct`, `mayor_ganadora_pct`, `racha_perdedora`, `costo_promedio_r`, `dias_promedio`, `mc_dd_p95`, `mc_pf_p5` (cada una con el valor de `metrics.json`, o `null` si falta), `params_hash` (= `"a"` × 64, de `params_hash.txt` sin el salto de línea), `preregistro_id` (= `"00000000-0000-4000-8000-000000000001"`), `metrics` (= el objeto completo de `metrics.json`), `csv_url` = `"https://ejemplo.invalid/storage/v1/object/authenticated/backtests/run-prueba-001/trades.csv"` y `curva_url` = `"https://ejemplo.invalid/storage/v1/object/authenticated/backtests/run-prueba-001/equity.svg"`; no trae en el primer nivel `retorno_por_anio`, `variante_gestion`, `veto_macro`, `clasificacion`, `motivo`, `criterios_version`, `id` ni `creado_en`;
  - (d) todas las llamadas llevan las cabeceras `apikey` y `Authorization: Bearer` con la clave, y sale con código 0
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C8 · sube CSV y curva y escribe la fila con enlaces»
- **C9** · Dado una copia temporal de `run-prueba-001` llamada `gestion-e1-agrupado-agrupado-be_1r`, con `metrics.json` que trae `"codigo": "gestion-e1-agrupado-agrupado-be_1r"`, `"activo_id": "agrupado"`, `"timeframe": "agrupado"`, `"periodo": "gestion"` y `"variante": "be_1r"` · Cuando se ejecuta `subir gestion-e1-agrupado-agrupado-be_1r` · Entonces sale con código 0 y el cuerpo del POST a `backtests` trae `activo_id: null`, `timeframe: null`, `periodo: "gestion"`, `variante: "be_1r"`, `codigo: "gestion-e1-agrupado-agrupado-be_1r"` y `curva_url` que termina en `/backtests/gestion-e1-agrupado-agrupado-be_1r/equity.svg`; y `metrics.activo_id` sigue siendo `"agrupado"` (RF-10 S3; RF-16 S10)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C9 · corrida agrupada con activo y timeframe nulos»
- **C10** · Dado una copia temporal de `run-prueba-001` sin `equity.svg` y con `curva.png` (bytes inventados) · Cuando se ejecuta `subir run-prueba-001` · Entonces sale con código 0, hay un POST a `…/storage/v1/object/backtests/run-prueba-001/curva.png` con `Content-Type: image/png` y `curva_url` termina en `/backtests/run-prueba-001/curva.png` (Spec RF-10: «una imagen PNG o SVG de la curva»)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C10 · curva en PNG»
- **C11** · Dado el mismo doble de C8 · Cuando se ejecuta `subir run-prueba-001` dos veces seguidas · Entonces las dos ejecuciones salen con código 0 y hacen la misma secuencia de llamadas, con las mismas URL, cabeceras (`x-upsert: true`, `resolution=merge-duplicates`) y cuerpos (Spec RF-12: «subir dos veces la misma corrida no duplica», junto con C16)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C11 · re-subir repite el mismo upsert»
- **C12** · Dado el doble que responde a la subida de `trades.csv` con estado 500 y cuerpo `{"message":"detalle interno"}` · Cuando se ejecuta `subir run-prueba-001` · Entonces sale con código 1, el error contiene «500» y «trades.csv», ni el error ni la salida contienen `clave-de-prueba-123` ni `detalle interno`, y no hay POST a `/rest/v1/backtests`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C12 · error de Storage sin secretos ni cuerpo»
- **C13** · Dado el doble que responde al POST de `backtests` con estado 409 y cuerpo `{"message":"detalle interno"}` · Cuando se ejecuta `subir run-prueba-001` · Entonces sale con código 1, el error contiene «409» y «backtests», y ni el error ni la salida contienen `clave-de-prueba-123` ni `detalle interno`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C13 · error al escribir la fila sin secretos ni cuerpo»
- **C14** · Dado la ejecución de C8 · Cuando se revisan todas las URL que recibió `fetch` y el código de la orden · Entonces ninguna URL contiene `/rest/v1/combinaciones`, `/rest/v1/criterios` ni `/rpc/`; la única llamada a `/rest/v1/preregistros` es un GET con `vigente=eq.true`; y `grep -nE "combinaciones|oos_corrido|clasificacion" packages/backtest/src/subir.ts` no devuelve nada (código 1) (Spec RF-12: `combinaciones` solo con `decidir_combinacion()`; RF-10 y RF-11 son dueños de los otros campos)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C14 · no escribe combinaciones, criterios, pre-registro ni clasificación» · y el grep citado

*CLI*
- **C15** · Dado `packages/backtest/src/cli.ts` · Cuando se busca la orden · Entonces `grep -n "subir" packages/backtest/src/cli.ts` devuelve al menos una línea que registra la orden y otra que importa desde `./subir` (registrar la orden no tiene comportamiento propio aparte de C1–C14; RF-18 C13 la llama como `["subir", <run_id>]`)
  · **Verifica:** el grep citado

*Esquema y Storage (pgTAP, base local: `pnpm supabase test db`)*
- **C16** · Dado la base local con todas las migraciones y, dentro de la transacción del test (el `rollback` lo revierte todo), una fila en `criterios` (`version` 1, `vigente` true), una fila de prueba en `preregistros` y los triggers de usuario de `backtests` desactivados (`alter table public.backtests disable trigger user`) · Cuando (a) se inserta una fila con `codigo` `gestion-e1-agrupado-agrupado-be_1r`, `estrategia_id` `E1`, `activo_id` y `timeframe` `null`, `periodo` `gestion`, `variante` `be_1r`, `params_hash` = `'b'` × 64, ese `preregistro_id`, `clasificacion` `descartada`, `motivo` `'{}'` y `criterios_version` 1; (b) se inserta otra con esos mismos seis valores de la unicidad y otro `codigo`; (c) se inserta una con `timeframe` `1h` · Entonces (a) pasa (`lives_ok`); (b) falla con SQLSTATE `23505`; (c) falla con SQLSTATE `23514`; en `pg_attribute`, `backtests.timeframe` tiene `attnotnull = false`; y el índice único sobre exactamente `(estrategia_id, activo_id, timeframe, periodo, variante, params_hash)` tiene `indnullsnotdistinct = true` en `pg_index` (Spec RF-12 y RNF-03: re-subir una corrida agrupada no la duplica)
  · **Verifica:** `supabase/tests/0005_backtests_storage.test.sql` › «C16 · corrida agrupada con timeframe nulo y unicidad»
- **C17** · Dado la base local · Cuando corre el pgTAP · Entonces `storage.buckets` tiene la fila `id = 'backtests'` con `public = false`; con un objeto insertado en `storage.objects` (`bucket_id = 'backtests'`, `name = 'run-prueba-001/trades.csv'`), `select count(*) from storage.objects where bucket_id = 'backtests'` da 1 como `authenticated` con el `sub` de un usuario de prueba con fila en `usuarios` (rol `dueno`), 0 como `authenticated` con el `sub` de un usuario sin fila en `usuarios` y 0 como `anon`; y en `pg_policies` de `storage.objects` no hay ninguna política de `insert`, `update`, `delete` ni `all` cuya expresión nombre `'backtests'` (Spec RF-12: «sin sesión, 401 (RLS)»; §6.1)
  · **Verifica:** `supabase/tests/0005_backtests_storage.test.sql` › «C17 · bucket privado y lectura solo con sesión de lector»
- **C18** · Dado `supabase/migrations/0005_backtests_storage.sql` · Cuando se revisa · Entonces inserta en `public.estrategias` los ids `E1`, `E2`, `E3` y en `public.activos` los ids `spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt`, `dax`, `usdjpy`, `ethusdt`, `xagusd`, con el mismo `nombre`, `permite_corto` y `no_visto` que `supabase/seed.sql`, ambos con `on conflict (id) do nothing`; el bucket lleva `on conflict (id) do update set public = false`; no trae `create table`; y la validación sin red de `supabase/` pasa
  · **Verifica:** `grep -c "on conflict (id) do nothing" supabase/migrations/0005_backtests_storage.sql` da `2` o más · `grep -c "do update set public = false" supabase/migrations/0005_backtests_storage.sql` da `1` o más · `grep -ci "create table" supabase/migrations/0005_backtests_storage.sql` da `0` · cada uno de los 12 ids aparece entre comillas simples en ese archivo (`grep -c "'xagusd'" supabase/migrations/0005_backtests_storage.sql` ≥ 1, y así con los demás) · `node scripts/producto/supabase-validar.mjs` sale con código 0 (numeración correlativa, sin secretos)

Regla D y mensaje canónico: no aplican (no hay pantalla ni mutación desde la UI; los errores son de una CLI que se lee
en el log de Actions, sin secretos ni cuerpo del servicio: C12, C13).

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** `0005_backtests_storage.sql` se aplica en `iapro-dev` al llegar a `dev`, en `iapro-qa` al llegar a `qa` y en prd al llegar a `main`, solo por GitHub Actions (`supabase-deploy.yml`). Quita el `not null` de una columna (no borra datos ni cambia tipos), crea o deja privado un bucket y escribe 12 filas de catálogo sin pisar las que existan (`do nothing`). La orden `subir` escribe en `backtests`, `activos`, `estrategias` y Storage solo cuando la corre el workflow con los secretos del environment (RF-18); los tests simulan `fetch` y nunca tocan una base ni Storage. La sincronización de `activos` es espejo: un `null` del yaml pisa con `null` lo que hubiera en la columna (Spec §6.2 «espejo»). Re-subir una corrida ya clasificada actualiza sus métricas pero no su `clasificacion` (RF-11 C15: el trigger es solo al insertar).
- **Riesgo de seguridad:** `SUPABASE_SECRET_KEY` se lee solo del entorno dentro de `subir.ts` y nunca se imprime (C12, C13); ninguna URL ni ref de proyecto fijos en el código (los enlaces salen de `SUPABASE_URL`); el bucket es privado aunque existiera público desde el panel (`docs/brain/supabase.md:59`) y la lectura exige sesión con fila en `usuarios` (C17). Una política `using (true)` o de escritura para `authenticated` en `storage.objects` sería bloqueante (skill `plataforma-datos`).
- **Nivel esperado: alto.** Lo sube `supabase/migrations/**` (`riesgo.reglas_proyecto` de `factory.config.json`, skill `plataforma-datos`). La tanda entera ya es alta por la llave y por `packages/backtest/config/**` (RF-02). Nunca auto-merge.
- **S1** · `csv_url` y `curva_url` son la URL del punto autenticado de Storage (`<SUPABASE_URL>/storage/v1/object/authenticated/backtests/<run_id>/<archivo>`): responde con sesión de lector y no sin sesión. El código HTTP exacto sin sesión (401 u otro 4xx) lo da Storage y solo se mide en vivo: en la nube de la fábrica queda «NO VERIFICABLE» y lo prueba la primera corrida de RF-18 en `iapro-dev`; aquí se prueba la causa (la política, C17). La pantalla pide URL firmadas desde esa ruta (`01-spec-RF-15.md` S7) · Fuente: Spec §3.3 RF-12 y RF-18; referencia §Dónde se compila.
- **S2** · `codigo` = `run_id` (`metrics.codigo` de RF-10 es el mismo valor) · Fuente: Spec §3.2 (`/backtest/corridas/[codigo]`); `01-spec-RF-10.md` S6.
- **S3** · Corrida agrupada (`gestion`, `veto`, `portafolio`) = `activo_id` y `timeframe` nulos, y la unicidad con `nulls not distinct` (Postgres 17, `supabase/config.toml`) los trata como iguales, para que re-subirla no la duplique · Fuente: Spec §5.4 RN-26, §6.2, RNF-03; `01-spec-RF-11.md` S8, `01-spec-RF-16.md` S10, `01-spec-INT-1.md` S3. Ver P1.
- **S4** · Las filas de catálogo van en la migración porque `supabase-deploy.yml:104` no aplica la semilla en `iapro-dev`/`iapro-qa` y sin ellas las claves foráneas de `backtests` rechazan la primera subida de RF-18; con `do nothing` la semilla local y la sincronización de `subir` siguen mandando sobre el resto de columnas · Fuente: `.github/workflows/supabase-deploy.yml:104`, `supabase/seed.sql:6-22`, Spec §6.2.
- **S5** · Numeración: `0003` es de RF-02, `0004` de RF-11 y `0005` de esta RF (lo mismo suponen `01-spec-RF-16.md` S9 y `01-spec-RF-18.md` S6). Si al construir el bloque 6 el siguiente libre es otro, el constructor usa el correlativo y lo anota en su informe de construcción y en los pendientes del PR · Fuente: `scripts/producto/supabase-validar.mjs:42`.
- **S6** · `params_hash` sale de `params_hash.txt` (el archivo que nombra Spec RF-10); RF-10 C15 garantiza que es igual al de `metrics.json` · Fuente: Spec §3.3 RF-10; `01-spec-RF-10.md` C15.
- **S7** · La orden exige un pre-registro vigente y guarda su `id` en `preregistro_id` (no nulo en RF-11 C12); no exige que esté firmado (lo controla RF-18 antes de cualquier bloque) · Fuente: Spec RN-25, §3.3 RF-02 y RF-18.
- **S8** · El pgTAP necesita la base local (`pnpm supabase start`, Docker); si la nube no la tiene, C16 y C17 quedan «NO VERIFICABLE» en el gate y el auditor revisa el SQL y corre C18 · Fuente: skill `plataforma-datos` §Nunca en tests; referencia §Dónde se compila.
- **S9** · `cli.ts` y `config.ts` (lectura de los yaml) existen desde RF-02; `subir.ts` reutiliza `config.ts` sin cambiarlo · Fuente: `01-spec-RF-02.md` §4.
- Ningún criterio se corrió antes de escribirlo: esta sesión no tiene terminal; los greps de C14, C15 y C18 son literales simples y los mide el probador o el auditor.

## 7. Preguntas abiertas
- P1 · **Choque entre specs hermanas, para el director antes del bloque 5:** `01-spec-RF-11.md` C12 pone `backtests.timeframe` «no nulo, solo `1d`/`4h`», pero las corridas agrupadas de RF-10 (S3, `timeframe` = `agrupado`) se guardan con `timeframe` nulo según RF-16 S10, INT-1 S3 y C8, y esta spec (C9, C16). Esta spec quita el `not null` en `0005` (C16); si RF-11 C12 sigue diciendo «no nulo», su pgTAP del bloque 5 falla al aplicar `0005` y el bloque 6 no puede tocar ese test. Lo conservador es ajustar RF-11 C12 a «`timeframe` admite nulo (= corrida agrupada), check `1d`/`4h`» (con eso el `alter` de `0005` no cambia nada); la Spec §6.2 solo dice `timeframe {1d, 4h}` y no prevé la corrida agrupada (`01-spec-RF-10.md` P7) · **Bloquea:** no (para esta RF) · **Se resuelve con:** Spec §6.2 `backtests`, §5.4 RN-26; `01-spec-RF-11.md` C12
- P2 · `activos.spread_costo` es un solo número y `instruments.yaml` trae `costo_por_operacion` con unidades distintas por activo (pt, usd, pips, pct); esta spec no lo sincroniza. ¿Se llena, y en qué unidad? · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-15 y §6.2 `activos`
- P3 · `activos.fuente_datos` es `text` (`0002_backtest.sql:24`) e `instruments.yaml` lo trae como lista de `{fuente, simbolo, timeframe}` (`01-spec-RF-02.md` C8 (i)); esta spec no lo sincroniza. ¿Se cambia la columna a `jsonb` o se guarda otro texto? · **Bloquea:** no · **Se resuelve con:** Spec §6.2 `activos`, §7.1
- P4 · `codigo` es único y el `run_id` de RF-10 no lleva el `params_hash`: con una versión nueva de `params.yaml` (revisión mensual, Spec §1.5 regla 9), la misma corrida tendría otro `params_hash` y el mismo `codigo`, y la subida fallaría con 409 (C13). En la Tanda 1 hay una sola versión. ¿El `codigo` debe llevar la versión de parámetros? · **Bloquea:** no · **Se resuelve con:** Spec §6.2 `backtests`, §3.2 (ruta por `codigo`); `01-spec-RF-10.md` S6

## 8. Fuera de la Spec
- Nada: el issue pide RF-12 tal como está en la Spec §3.3; los huecos de esquema van a §7 y a los pendientes del PR.
