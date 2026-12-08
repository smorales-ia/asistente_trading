# Spec · bloque 6/9 · Supabase: esquema, Storage, subida, informe, fixtures (tarea 7)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-12 · C1». -->

- **Bloque:** 6/9 · **RF:** RF-12, RF-13, RF-14 · **Base:** no

---

<!-- 01-spec-RF-12.md -->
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

---

<!-- 01-spec-RF-13.md -->
# Spec · tarea 7 · RF-13 · Informe por estrategia (`pnpm backtest informe`)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 6 «Supabase», junto con RF-12 y RF-14)

## 1. Objetivo
La CLI del backtest gana la orden `pnpm backtest informe`, que lee las corridas de `packages/backtest/results/` y escribe
un informe Markdown por estrategia (`results/informe-e1.md`, `-e2`, `-e3`) con las métricas agrupadas del diseño, el PF
por combinación, la robustez, los no vistos, el portafolio, el Monte Carlo, el fuera de muestra, la tabla de criterios
(cada uno con su valor y su umbral) y la decisión; y lo sube a Storage. Es para Sergio (lo lee en la Puerta 1, por el
issue que abre RF-18) y para el workflow de la corrida. Solo cifras y la decisión: ninguna recomendación.

## 2. Contexto (fuentes)
- **Spec §3.3 RF-13** (orden, archivo `results/informe-<estrategia>.md`, «subido a Storage», contenido; «Listo cuando»:
  cita cada criterio con valor y umbral; sin recomendaciones de operar, solo cifras y la decisión) · **§3.1 (d)** y
  **§3.5** · **§3.4** (bloque 6) · **§16.4** (tanda).
- **Spec §5.4 RN-26** (bloques `veto`, `robustez`, `no_vistos`, `portafolio`, `prueba`) · **RN-27** (métricas por corrida)
  · **§5.5 RN-28** (criterios in-sample, agrupando los 5 activos: tabla de 11 criterios) · **RN-29** (fuera de muestra
  agrupado por estrategia) · **RN-30** (decisión por estrategia: `activa` si aprobó diseño, robustez, no vistos y fuera de
  muestra, o `descartada`; no existe «observación») · **RN-31** (desplome PF < 1,0 en robustez).
- **Spec §3.3 RF-18** (orden de la corrida automática: subida → informe → decisión; el issue «Puerta 1» lleva «el enlace al
  informe») · **§2.5** (`results/` fuera de git) · **§10 RNF-02** (determinismo) · **§11 RT-08** y **RT-12** (sin red ni
  base remota en tests).
- Issue #7 §Respuestas, última línea: «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que
  no cambia ninguna regla de trading) y déjalo en los pendientes del PR» (base de S1–S9 y P1–P4). ADR-002 (backtest en
  TypeScript) · ADR-001 (Storage de `iapro-dev` solo lo escribe Actions).
- **Tanda con llave** (`referencia.md` §Tanda «Con llave»): el issue nombra como requisitos los RF de la Spec; el plan
  `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` solo asigna RF-13 al bloque 6 (fila «RF-13 · Informe por estrategia ·
  6 · Supabase») sin criterios propios, así que la fuente del requisito sigue siendo la Spec §3.3 RF-13.
- **Specs hermanas leídas** (todas de esta tarea #7):
  - RF-10: `results/<run_id>/metrics.json` con las claves de su C15 (`codigo`, `estrategia_id`, `activo_id`,
    `timeframe`, `periodo`, `variante`, `variante_gestion`, `veto_macro`, `params_hash`, `fecha_inicio`, `fecha_fin` y las
    16 métricas de §6.2); `periodo` ∈ `diseno, gestion, veto, sesgo, robustez, no_visto, prueba, portafolio`; corridas
    agrupadas con `activo_id` = `agrupado`; `run_id` `veto-<e>-agrupado-agrupado-con|sin`, `robustez-<e>-<activo>-<tf>-rK`,
    `no_vistos-<e>-<activo>-1d-<variante>`, `portafolio-<e>-agrupado-agrupado-<variante>`, `prueba-<e>-<activo>-<tf>-<variante>`
    (sus C3, C9, C10); regla del veto elegido (su C5: se quita solo si el PF sin veto es mayor); PF por combinación de la
    corrida elegida (su C7) y métricas de operaciones juntas (su C10) en `src/matriz/elecciones.ts`. Su §3 NO deja aquí
    «el informe (→ RF-13 · §3.3)».
  - RF-11: `clasificarBacktest(fila, criterios, contexto)` en `radar-core` y el formato del motivo
    `<ruta>: valor <v>, umbral <op> <u>` (números con `String(n)`, `null` literal; sus C2–C8); no lee
    `diseno.activos_pf_1_min` (su S1).
  - RF-12: bucket privado `backtests` de Storage (lo crea su migración) y el patrón de escritura por `fetch` con
    `x-upsert: true`, sin `@supabase/supabase-js` (su C8); su §3 NO deja aquí «el informe por estrategia y su subida a
    Storage».
  - RF-16: `pnpm backtest decidir` escribe `results/decision.json` (su §3 SÍ y C11) y su §3 NO deja aquí «el informe por
    estrategia con la decisión (→ RF-13)». Su P4 propone que RF-13 cite `decision.json`; no se toma: en RF-18 C10 el
    orden es `["informe"]` y después `["decidir"]`, así que al correr `informe` ese archivo aún no existe (S10).
  - RF-18: invoca `["informe"]` sin argumentos tras los `subir` (su C10) y su §3 NO deja aquí «escribir el informe y
    subirlo a Storage»; su resumen «Puerta 1» nombra `informe-e1.md` del disco (su C18).
  - INT-1: su C11 exige que el despachador de la CLI conozca la orden `informe`; une la prueba de punta a punta (C19 de
    esta spec).
  - RF-02: claves de `criteria.yaml` (su C7) y `src/config.ts` (lector de yaml) y `src/cli.ts`.
  - RF-08: su §3 NO deja aquí «el informe (→ #7 RF-13)».
  - Grep `→ #7` en las specs de la tanda: solo RF-08 y RF-18 nombran RF-13, y lo que dejan está en §3 SÍ.
- Mapa: RF-13 y RN-26…RN-31 sin ⚠. Skills `stack-app` (CLI Node en `packages/backtest`, Vitest co-ubicado, sin
  dependencias nuevas), `plataforma-datos` (escritura solo con la clave de servicio en Actions; mocks; nunca qa ni prd),
  `reglas-proyecto` (§1.5 regla 3: la decisión la da código determinista).
- Premisa medida (FA-48, 27-nov-2026): `packages/` no existe en la rama (Glob `packages/**/*.ts` sin resultados). Nada de
  RF-13 está hecho.

## 3. Alcance
**SÍ**
- Orden `informe` en la CLI de `packages/backtest`: sin argumentos escribe y sube los tres informes (E1, E2, E3); con
  `--solo-archivo` solo los escribe. Sin `--solo-archivo` exige `SUPABASE_URL` y `SUPABASE_SECRET_KEY` antes de leer nada.
- Reunir los datos de cada estrategia desde los `metrics.json` de `results/*/` (por `estrategia_id` y `periodo`):
  - diseño agrupado = la corrida `periodo: "veto"` con el veto elegido por la regla de RF-10 C5;
  - PF por combinación (activo × timeframe) de esa corrida, con la función de RF-10 (inyectable);
  - robustez = las corridas `periodo: "robustez"`, agrupadas por `activo_id` + `timeframe`;
  - no vistos = las corridas `periodo: "no_visto"` y sus métricas agrupadas (función de agrupación de RF-10, inyectable);
  - portafolio = la corrida `periodo: "portafolio"`;
  - fuera de muestra = las corridas `periodo: "prueba"` y sus métricas agrupadas (misma función).
- Evaluar los criterios de `criteria.yaml` por estrategia y la decisión de RN-30 (función pura `evaluarEstrategia`,
  exportada para que RF-16 la pueda reutilizar), con el formato de valor y umbral de RF-11 y lo que falta como `null`, que
  no cumple.
- Escribir el Markdown con las secciones de C11 y C12, determinista (sin fecha ni hora del sistema) y sin recomendaciones.
- Subir cada informe al bucket `backtests` en `informes/informe-<e>.md` por `fetch` con upsert e imprimir su enlace.
- Errores sin secretos ni cuerpo del servicio; un paso que falla corta los siguientes.

**NO**
- Correr la matriz, escribir `results/<run_id>/`, elegir la variante de gestión o calcular métricas de una corrida (→ RF-10
  y RF-08 de esta tanda #7 · Spec §3.3 RF-10, RF-08): el informe lee y reutiliza, no recalcula una corrida.
- Clasificar una fila de `backtests` o cambiar el formato del motivo (→ RF-11 de esta tanda #7 · Spec §3.3 RF-11).
- Crear el bucket `backtests`, escribir filas en `backtests`, `activos` o `estrategias` (→ RF-12 de esta tanda #7 · Spec
  §3.3 RF-12); llamar `decidir_combinacion()`, escribir `combinaciones` o `results/decision.json`, y la decisión por
  combinación y por activo (RN-30 «se opera donde PF ≥ 1,0 y el tamaño es ejecutable») (→ RF-16 de esta tanda #7 · Spec
  §3.3 RF-16). El informe tampoco lee `results/decision.json` (S10).
- Llamar `informe` desde `backtest-corrida.yml`, abrir el issue «Puerta 1» y la Puerta 1 entre estrategias
  (`decision.puerta1_activos_min`) (→ RF-18 de esta tanda #7 · Spec §3.3 RF-18, §5.5 RN-30).
- Mostrar el informe en IF-01 (→ RF-15 a RF-17 de esta tanda #7 · Spec §3.2: ninguna pantalla lo nombra).
- Secciones de los bloques `base`, `gestion` y `sesgo` (RF-13 no las nombra); el bloque `guardian` (Fase 3, RN-33).
- Métricas que `metrics.json` no trae (el «retorno por año» de RN-27 no está en RF-10 C15): el informe no las calcula.
- Textos de opinión, consejos o pronósticos; traducir los nombres de las métricas (las filas llevan la clave de §6.2).
- Tocar `packages/backtest/config/**`, `supabase/**`, `package.json`, `pnpm-lock.yaml` o `.github/**`; dependencias
  nuevas (`fetch`, `node:fs` y `node:path` de Node 22 alcanzan).
- Correr `informe` sin `--solo-archivo` desde la nube de la fábrica o desde un test (RT-08).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/informe/datos.ts` | crear | `reunirDatos`: lee `results/*/metrics.json`, elige el diseño agrupado, arma las secciones; `agrupar` y `pfPorCombinacion` inyectables |
| `packages/backtest/src/informe/datos.test.ts` | crear | C3, C4 |
| `packages/backtest/src/informe/criterios.ts` | crear | `evaluarEstrategia`: filas de criterios y decisión (RN-28 a RN-31) |
| `packages/backtest/src/informe/criterios.test.ts` | crear | C5–C10 |
| `packages/backtest/src/informe/markdown.ts` | crear | `escribirInforme`: texto Markdown del informe |
| `packages/backtest/src/informe/markdown.test.ts` | crear | C11–C13 |
| `packages/backtest/src/informe/informe.ts` | crear | orden `informe`: argumentos, variables, escritura de los tres archivos, subida a Storage por `fetch` inyectable |
| `packages/backtest/src/informe/informe.test.ts` | crear | C1, C2, C14–C18 |
| `packages/backtest/src/cli.ts` | modificar | registrar la orden `informe` (C19; el archivo lo crea RF-02) |
| `packages/backtest/src/matriz/elecciones.ts` | modificar | solo si hace falta: exportar la regla del veto elegido, el PF por combinación y la agrupación de operaciones, sin cambiar su comportamiento (S2) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Convenciones de todos los criterios: la raíz del paquete es una carpeta temporal del test con `config/`
(copia de `packages/backtest/config/`) y `results/` con carpetas de corridas inventadas, cada una con su `metrics.json`
(claves de RF-10 C15; valores inventados que fija el probador salvo los que dice el criterio); `agrupar` y
`pfPorCombinacion` son dobles del test salvo en C19; `globalThis.fetch` está reemplazado (`vi.stubGlobal`) por una función
que lanza «red prohibida en tests» y nunca se llama, y `fetch` es un doble inyectado; `SUPABASE_URL =
"https://ejemplo.invalid"` y `SUPABASE_SECRET_KEY = "clave-de-prueba-123"` salvo que el criterio diga otra cosa. Criterios
= `criteria.yaml` (RF-02 C7). «Fila diseño base» = la de RF-11: `operaciones` 400, `profit_factor` 1.5, `t_stat` 2.5,
`expectativa_r` 0.3, `dias_promedio` 6, `mc_dd_p95` 20, `mc_pf_p5` 1.2, `peor_anio_pct` -5, `mayor_ganadora_pct` 10,
`drawdown_max_pct` 12, `retorno_neto_pct` 40. «Estrategia que aprueba» = E1 con: diseño agrupado = fila diseño base;
`pfPorCombinacion` → `spx-1d` 1.2, `ndx-1d` 1.1, `xauusd-1d` 1.3 y 0.8 en las otras 7; 6 corridas `robustez` de `spx-1d`
con `profit_factor` 1.3 y `drawdown_max_pct` 15; `agrupar` de no vistos → `profit_factor` 1.2; `agrupar` de prueba →
`operaciones` 60, `profit_factor` 1.3, `drawdown_max_pct` 15, `expectativa_r` 0.2, `retorno_neto_pct` 8.

*Orden y datos*
- **C1** · Dado un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` y `results/` con corridas · Cuando se ejecuta la
  orden `informe` sin `--solo-archivo` · Entonces sale con código 1, el error nombra las dos variables por su nombre,
  `fetch` no se llama y no se crea ningún `results/informe-*.md`
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C1 · sin variables de la base no escribe nada»
- **C2** · Dado `results/` vacía (y, en otro caso, sin la carpeta `results/`) · Cuando se ejecuta `informe --solo-archivo`
  · Entonces sale con código 1, el error contiene «no hay corridas en results/», no se crea ningún archivo y `fetch` no se
  llama
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C2 · sin corridas no hay informe»
- **C3** · Dado `results/` con, para E1, `veto-e1-agrupado-agrupado-con` (`veto_macro: true`, `profit_factor` 1.30) y
  `veto-e1-agrupado-agrupado-sin` (`veto_macro: false`, `profit_factor` 1.35); para E2, `veto-e2-agrupado-agrupado-con` y
  `veto-e2-agrupado-agrupado-sin` ambas con `profit_factor` 1.30; para E1 además una corrida de cada `periodo` `diseno`
  (bloque `base`), `gestion`, `robustez` (2), `no_visto` (2), `portafolio` y `prueba` (2); y corridas de E3 de los mismos
  periodos · Cuando se llama `reunirDatos` para E1 y para E2 · Entonces el diseño agrupado de E1 es
  `veto-e1-agrupado-agrupado-sin` y el de E2 es `veto-e2-agrupado-agrupado-con` (RF-10 C5: el veto se quita solo si el PF
  sin veto es mayor); las secciones de E1 traen exactamente sus 2 corridas `robustez`, sus 2 `no_visto`, su `portafolio` y
  sus 2 `prueba`, ordenadas por `codigo`; y ninguna sección trae corridas `diseno`, `gestion`, `sesgo` ni de E3
  · **Verifica:** `packages/backtest/src/informe/datos.test.ts` › «C3 · elige el diseño agrupado y separa las secciones»
- **C4** · Dado los `results/` de C3 · Cuando se llama `reunirDatos` para E1 · Entonces `pfPorCombinacion` se llamó una vez
  con la carpeta de `veto-e1-agrupado-agrupado-sin`; `agrupar` se llamó dos veces, con los `codigo` de las 2 corridas
  `no_visto` de E1 y con los de sus 2 corridas `prueba` (cada lista ordenada); y las métricas agrupadas de no vistos y de
  fuera de muestra son lo que devolvió `agrupar`. Y Dado E2 sin corridas `no_visto` ni `prueba` y E3 sin corridas `veto`,
  Cuando se llama `reunirDatos` para cada una, Entonces `agrupar` no se llama para esas secciones y quedan en `null`, y para
  E3 el diseño agrupado es `null` y `pfPorCombinacion` no se llama
  · **Verifica:** `packages/backtest/src/informe/datos.test.ts` › «C4 · agrupa no vistos y fuera de muestra»

*Criterios y decisión (`evaluarEstrategia`)*
- **C5** · Dado la estrategia que aprueba · Cuando se llama `evaluarEstrategia` · Entonces las 9 primeras filas son, en este
  orden, `{ ruta, corrida, valor, umbral, cumple }` con `corrida` = `veto-e1-agrupado-agrupado-sin`:
  `diseno.operaciones_min` 400 `>= 300` sí · `diseno.activos_pf_1_min` 3 `>= 3` sí · `diseno.profit_factor_min` 1.5
  `>= 1.3` sí · `diseno.t_stat_min` 2.5 `>= 2` sí · `diseno.expectativa_r_min` 0.3 `>= 0.2` sí ·
  `diseno.mc_dd_p95_max_pct` 20 `<= 25` sí · `diseno.mc_pf_p5_min` 1.2 `>= 1.1` sí · `diseno.peor_anio_min_pct` -5
  `>= -8` sí · `diseno.mayor_ganadora_max_pct` 10 `<= 25` sí (RN-28, en el orden de su tabla, sin «Robustez» ni «No
  vistos»); y con la fila diseño base cambiada a `profit_factor` 1.1, `t_stat` 1.5 y `mayor_ganadora_pct` 30, esas tres
  filas dan `cumple: false` y el texto `<ruta>: valor <valor>, umbral <umbral>` de cada fila con `cumple: false` es igual a
  un elemento del `motivo` que devuelve `clasificarBacktest` (RF-11) con la misma fila y `periodo: "diseno"`, y viceversa
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C5 · criterios del diseño con valor y umbral»
- **C6** · Dado la estrategia que aprueba con el diseño agrupado cambiado a `dias_promedio` 11 (y, en otro caso, `null`) ·
  Cuando se llama `evaluarEstrategia` · Entonces la quinta fila es `diseno.expectativa_r_min_larga`, valor 0.3, umbral
  `>= 0.35`, `cumple: false`; y con `dias_promedio` 10 es `diseno.expectativa_r_min`, umbral `>= 0.2` (misma regla que
  RF-11 C4)
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C6 · duración media > 10 días exige 0,35R»
- **C7** · Dado `pfPorCombinacion` → `spx-1d` 1.2, `spx-4h` 0.9, `ndx-1d` 0.99, `ndx-4h` 0.98, `xauusd-1d` 0.7,
  `xauusd-4h` 1.0, `eurusd-1d` 0.5, `eurusd-4h` 0.5, `btcusdt-1d` 1.01, `btcusdt-4h` `null` · Cuando se llama
  `evaluarEstrategia` · Entonces la fila `diseno.activos_pf_1_min` tiene valor 3 (`spx`, `xauusd`, `btcusdt`: un activo
  cuenta si al menos una de sus combinaciones tiene PF ≥ `decision.activo_pf_min` = 1.0; `null` no cuenta) y umbral
  `>= 3`, `cumple: true`; y con `spx-1d` en 0.99 el valor es 2 y `cumple: false` (S4)
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C7 · activos con PF ≥ 1,0»
- **C8** · Dado 6 corridas `robustez` de `spx-1d` (`robustez-e1-spx-1d-r1` … `-r6`) con `profit_factor` 1.3 y
  `drawdown_max_pct` 15, salvo `-r2` con `profit_factor` 1.15 y `-r5` con `profit_factor` 0.95 · Cuando se llama
  `evaluarEstrategia` · Entonces, tras las 9 de diseño, hay 18 filas: por cada corrida en orden de `codigo`,
  `robustez.pf_mayor_que` (umbral `> 1.15`), `robustez.dd_menor_que_pct` (umbral `< 20`) y `robustez.pf_desplome` (umbral
  `>= 1`), con `corrida` = su `codigo`; `-r2` da `robustez.pf_mayor_que` valor 1.15 `cumple: false` y
  `robustez.pf_desplome` `cumple: true`; `-r5` da `false` en `robustez.pf_mayor_que` y en `robustez.pf_desplome`; las demás
  dan `true` en las tres (RN-28 robustez, RN-31)
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C8 · robustez por variante con su desplome»
- **C9** · Dado la estrategia que aprueba · Cuando se llama `evaluarEstrategia` · Entonces, tras las de robustez, siguen en
  este orden: `no_vistos.pf_min` (corrida `no_vistos agrupado`) valor 1.2 umbral `>= 1.1` sí; y con corrida `prueba
  agrupado`: `prueba.operaciones_min` 60 `>= 50` sí · `prueba.profit_factor_min` 1.3 `>= 1.2` sí · `prueba.dd_max_pct` 15
  `<= 18` sí · `prueba.expectativa_r_min` 0.2 `>= 0.15` sí · `prueba.expectativa_fraccion_diseno_min` 0.2 `>= 0.15` sí
  (umbral = 0.5 × `expectativa_r` del diseño agrupado, 0.3) · `prueba.neto_positivo` 8 `> 0` sí (RN-28 no vistos, RN-29
  agrupado por estrategia; formato de RF-11 C7)
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C9 · no vistos y fuera de muestra agrupados»
- **C10** · Dado la estrategia que aprueba más 6 corridas `robustez` de `ndx-1d` con `profit_factor` 1.0 · Cuando se llama
  `evaluarEstrategia` · Entonces la decisión es `activa` (basta una combinación con sus 6 variantes cumpliendo: RF-10 S10).
  Y Dado la estrategia que aprueba con un solo cambio en cada caso: (a) `t_stat` del diseño 1.9; (b) las 6 de `spx-1d` con
  una en `profit_factor` 1.1; (c) solo 5 corridas `robustez` de `spx-1d` (`robustez.variantes` = 6); (d) `agrupar` de no
  vistos con `profit_factor` 1.0; (e) `agrupar` de prueba con `retorno_neto_pct` 0; (f) diseño agrupado `null`; (g) sin
  corridas `robustez`; (h) `agrupar` de prueba `null` · Cuando se llama `evaluarEstrategia` · Entonces la decisión es
  `descartada` en los 8 casos; en (f) las 9 filas de diseño traen valor `null` y `cumple: false`; en (g) hay 3 filas de
  robustez con `corrida` `—`, valor `null` y `cumple: false`; en (h) las 6 filas de prueba traen valor `null` (RN-30: no
  existe «observación»; lo que falta no aprueba, S3)
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C10 · decisión activa o descartada»

*Markdown (`escribirInforme`)*
- **C11** · Dado los datos y la evaluación de la estrategia que aprueba · Cuando se llama `escribirInforme` · Entonces el
  texto empieza con `# Informe E1`, luego una línea `params_hash: <valores>` con los `params_hash` distintos de sus corridas
  ordenados y separados por `, `, y trae estos encabezados `##` exactamente en este orden: `Diseño agrupado (5 activos)`,
  `Por combinación (diseño)`, `Robustez`, `No vistos`, `Portafolio`, `Monte Carlo`, `Fuera de muestra`, `Criterios`,
  `Decisión`
  · **Verifica:** `packages/backtest/src/informe/markdown.test.ts` › «C11 · secciones en orden»
- **C12** · Dado los datos de C11 · Cuando se llama `escribirInforme` · Entonces: (a) `Diseño agrupado`, `Portafolio` y la
  fila agrupada de `No vistos` y de `Fuera de muestra` son tablas `| Métrica | Valor |` con las 16 claves de métricas de
  RF-10 C15 en ese orden (`operaciones` … `mc_pf_p5`); (b) `Por combinación` es `| Activo | Timeframe | PF |` con una fila
  por combinación ordenada por activo y timeframe; (c) `Robustez` es `| Corrida | PF | DD % |` y `No vistos` y `Fuera de
  muestra` abren con `| Corrida | Operaciones | PF |` con una fila por corrida; (d) `Monte Carlo` es `| Corrida | DD P95 % |
  PF P5 |` con el diseño agrupado y el portafolio; (e) `Criterios` es `| Criterio | Corrida | Valor | Umbral | Cumple |`
  con una fila por cada fila de `evaluarEstrategia`, en su orden, `Cumple` = `sí` o `no` (p. ej. `| diseno.operaciones_min
  | veto-e1-agrupado-agrupado-sin | 400 | >= 300 | sí |`); (f) bajo `Decisión` hay exactamente una línea no vacía,
  `Decisión: activa` (o `Decisión: descartada`); (g) un valor que falta se escribe `null`; los números con `String(n)`
  (RF-11 S7)
  · **Verifica:** `packages/backtest/src/informe/markdown.test.ts` › «C12 · tablas, criterios con valor y umbral, y decisión»
- **C13** · Dado el informe de la estrategia que aprueba y el del caso (a) de C10 (descartada) · Cuando se buscan en el
  texto, sin distinguir mayúsculas, las expresiones `recomend`, `suger`, `aconsej`, `conviene`, `deber[ií]a`, `compr[ae]`,
  `vend[ae]`, `oportunidad`, `pronóstico` y `!` · Entonces ninguna aparece en ninguno de los dos (RF-13 «no contiene
  recomendaciones de operar: solo cifras y la decisión»)
  · **Verifica:** `packages/backtest/src/informe/markdown.test.ts` › «C13 · sin recomendaciones»

*Archivos y Storage (orden `informe`)*
- **C14** · Dado `results/` con corridas de E1, E2 y E3 · Cuando se ejecuta `informe --solo-archivo` dos veces, borrando los
  informes entre una y otra · Entonces sale con código 0 las dos veces, deja exactamente `results/informe-e1.md`,
  `results/informe-e2.md` y `results/informe-e3.md`, el sha256 de cada uno es igual en las dos ejecuciones (RNF-02),
  `fetch` no se llama y no se crea ni cambia ningún otro archivo de `results/`
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C14 · tres informes, mismos bytes, sin subir» · y
  `grep -nE "Date\.now|new Date\(" packages/backtest/src/informe/datos.ts packages/backtest/src/informe/criterios.ts packages/backtest/src/informe/markdown.ts packages/backtest/src/informe/informe.ts`
  sin salida (código 1)
- **C15** · Dado `results/` de C14 y el doble de `fetch` que responde 200 · Cuando se ejecuta `informe` · Entonces hay
  exactamente 3 llamadas, en orden e1, e2, e3, todas POST a
  `https://ejemplo.invalid/storage/v1/object/backtests/informes/informe-<e>.md` con `Content-Type: text/markdown;
  charset=utf-8`, `x-upsert: true`, `apikey` y `Authorization: Bearer` con la clave, y como cuerpo el contenido exacto del
  archivo escrito; la salida estándar trae, por cada una, la línea `informe E<n>:
  https://ejemplo.invalid/storage/v1/object/authenticated/backtests/informes/informe-e<n>.md`; sale con código 0
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C15 · sube los tres informes a Storage»
- **C16** · Dado el mismo caso de C15 · Cuando se ejecuta `informe` dos veces seguidas · Entonces las dos salen con código 0
  y hacen la misma secuencia de llamadas, con las mismas URL, cabeceras y cuerpos (re-subir reemplaza, no duplica)
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C16 · re-subir repite el mismo upsert»
- **C17** · Dado el doble de `fetch` que responde a la subida de `informe-e1.md` con estado 500 y cuerpo
  `{"message":"detalle interno"}` · Cuando se ejecuta `informe` · Entonces sale con código 1, el error contiene «500» e
  «informe-e1.md», ni el error ni la salida contienen `clave-de-prueba-123` ni `detalle interno`, y no hay llamadas para
  `informe-e2.md` ni `informe-e3.md`
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C17 · error de Storage sin secretos ni cuerpo»
- **C18** · Dado la ejecución de C15 · Cuando se revisan todas las URL que recibió `fetch` y el código de la orden ·
  Entonces todas empiezan con `https://ejemplo.invalid/storage/v1/object/backtests/informes/`; y
  `grep -nE "rest/v1|/rpc/|combinaciones|decision\.json" packages/backtest/src/informe/informe.ts packages/backtest/src/informe/datos.ts packages/backtest/src/informe/criterios.ts packages/backtest/src/informe/markdown.ts`
  no devuelve nada (código 1) (el informe no escribe en la base ni lee la decisión de RF-16: RF-12 y RF-16 son dueños de
  esas escrituras)
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C18 · solo Storage, nunca la base» · y el grep citado

*CLI y cableado*
- **C19** · Dada la CLI de `packages/backtest` · Cuando se busca la orden y su cableado · Entonces `informe` está
  registrada en `src/cli.ts` y llama la función de `src/informe/informe.ts`; y `informe.ts`, cuando no recibe dobles, pasa
  a `reunirDatos` como `agrupar` y `pfPorCombinacion` funciones importadas desde `../matriz/` (las de RF-10, S2)
  · **Verifica:** `grep -n "informe" packages/backtest/src/cli.ts` devuelve una línea que registra la orden y otra que
  importa desde `./informe/informe` · `grep -n "../matriz/" packages/backtest/src/informe/informe.ts` devuelve al menos una
  línea de import (registrar y cablear no tienen comportamiento propio aparte de C1–C18; la prueba de punta a punta con
  las funciones reales y el despachador es de INT-1, su C11)

## 6. Riesgos y supuestos
- **Riesgo de datos:** la orden escribe en el bucket privado `backtests` de Storage (`informes/informe-e<n>.md`, con
  upsert: reemplaza la versión anterior, sin historial) solo cuando la corre `backtest-corrida.yml` con los secretos del
  environment `dev` (RF-18); no escribe en ninguna tabla ni en n8n. Es la única escritura irreversible de esta RF (la
  versión anterior del informe se pierde; la recupera el artefacto de 14 días de RF-18). Los tests simulan `fetch` y nunca
  tocan Storage ni una base (RT-08). `results/` está fuera de git.
- **Riesgo de seguridad:** `SUPABASE_SECRET_KEY` solo se lee del entorno dentro de `informe.ts` y nunca se imprime (C17);
  ninguna URL ni ref de proyecto fijos en el código: el enlace sale de `SUPABASE_URL` (skill `plataforma-datos`).
- **Riesgo de coherencia:** la decisión del informe (por estrategia) y la que RF-16 escribe con `decidir_combinacion()`
  (por combinación) salen de dos piezas; si RF-16 no reutiliza `evaluarEstrategia`, pueden contradecirse (P1; INT-1 P2).
- **Nivel esperado:** **bajo** por el script (`packages/backtest/src/**` no está en la tabla de alto ni en
  `riesgo.reglas_proyecto`); el revisor-riesgo puede subirlo a **medio** por la escritura en Storage de `iapro-dev`. La
  tanda completa queda **alta** por otros bloques (`packages/backtest/config/**`, `supabase/migrations/**`,
  `pnpm-lock.yaml`, `.github/**`) y por ser tanda con llave (no se baja). Lo subiría en esta RF tocar
  `packages/backtest/config/**`, `supabase/**` o `package.json` (los excluye §3 NO).
- **S1** · Nombre del archivo y de su objeto en Storage: `informe-e1.md` (id de la estrategia en minúsculas, como los
  `run_id` de RF-10 C2), en el bucket `backtests` de RF-12 bajo `informes/` (ningún `run_id` empieza con `informes`). La
  Spec dice «subido a Storage» sin bucket; `backtests` es el bucket privado de los resultados del backtest y su política de
  lectura de RF-12 cubre el objeto · Fuente: Spec §3.3 RF-13, RF-12; spec de RF-12 §3 SÍ; spec de RF-10 C2.
- **S2** · El informe no recalcula métricas de corridas: el veto elegido, el PF por combinación y las métricas de
  operaciones juntas salen de las funciones de RF-10 (`src/matriz/elecciones.ts`), para que el informe diga lo mismo que la
  matriz usó. Si alguna no está exportada, el constructor solo la exporta, sin cambiar su comportamiento; si vive en otro
  archivo de `src/matriz/`, la exporta allí y lo anota en su informe de construcción y en los pendientes del PR (CE1 marcará
  la ruta: lo decide el aprobador) · Fuente: FA-125; spec de RF-10 C5, C7, C10.
- **S3** · Un valor o un grupo que falta (`null`, sin corridas) no cumple, y la estrategia queda `descartada` · Fuente:
  issue §Respuestas («el supuesto más conservador»); RN-28 «Todos deben cumplirse»; spec de RF-11 S2.
- **S4** · «Activos con PF ≥ 1,0» (RN-28) = activos del diseño con al menos una combinación (activo × timeframe) con
  PF ≥ `decision.activo_pf_min` (1.0, el mismo umbral que RF-10 C7 usa para las combinaciones vivas); un PF `null` no
  cuenta · Fuente: RN-28, RN-30; spec de RF-10 C7. Ver P2.
- **S5** · Decisión por estrategia (RN-30) = `activa` si cumplen las 9 filas de diseño, al menos una combinación tiene sus
  `robustez.variantes` (6) corridas cumpliendo las 3 filas de robustez, cumple `no_vistos.pf_min` y cumplen las 6 filas de
  fuera de muestra; si no, `descartada`. Que una combinación caiga en robustez no descarta la estrategia (RF-10 S10 y C8:
  sigue con las demás) · Fuente: RN-30, RN-31; spec de RF-10 C8 y S10. Ver P1.
- **S6** · Fuera de muestra y no vistos se juzgan agrupados por estrategia (RN-29 «≥ 50 operaciones agrupadas por
  estrategia»; RN-28 «PF agrupado»), y la expectativa de diseño para la fracción de RN-29 es la del diseño agrupado de la
  misma estrategia · Fuente: RN-28, RN-29. Ver P3.
- **S7** · `robustez.pf_desplome` (RN-31) va como fila propia con umbral `>= 1` aunque `robustez.pf_mayor_que` (> 1,15) ya
  lo cubra: RF-13 pide citar cada criterio de `criteria.yaml`. No van como filas los parámetros que no son un umbral
  sobre una cifra (`diseno.duracion_larga_dias`, que elige la fila de expectativa; `robustez.variantes`, que cuenta en
  S5; `decision.*`) · Fuente: spec de RF-02 C7; Spec §3.3 RF-13.
- **S8** · Las filas de las tablas usan las claves de §6.2 (`profit_factor`, `mc_dd_p95`…) y no una traducción: así no se
  inventan rótulos y el informe calza con `backtests` y con IF-01 · Fuente: Spec §6.2, RN-27.
- **S9** · El informe no lleva fecha de generación (RNF-02: misma entrada, mismos bytes); la fecha la da el commit y el
  artefacto de la corrida (RF-18) · Fuente: Spec §10 RNF-02, §3.3 RF-18.
- **S10** · La decisión del informe la calcula `evaluarEstrategia` y no se lee de `results/decision.json` de RF-16: en la
  corrida automática `informe` va antes que `decidir` (Spec §3.3 RF-18 «informe (RF-13); decisión por combinación
  (RF-16)»; spec de RF-18 C10), así que ese archivo aún no existe · Fuente: Spec §3.3 RF-18; spec de RF-16 P4.
- Sin interfaz ni mutación desde una pantalla: no aplican la Regla D ni el mensaje canónico al usuario (los errores son de
  una CLI que se lee en el log de Actions).
- Ningún criterio se corrió antes de escribirlo: esta sesión no tiene terminal; los greps de C14, C18 y C19 son literales
  simples sobre archivos de §4 (no recursivos) y los mide el probador o el auditor.

## 7. Preguntas abiertas
Todas con supuesto y sin bloquear (issue #7 §Respuestas: «toma el supuesto más conservador… y déjalo en los pendientes
del PR»). Son para Sergio en la lista de pendientes del PR.
- P1 (para RF-16 e INT-1) · ¿La decisión por combinación de RF-16 debe salir de la misma evaluación que el informe
  (`evaluarEstrategia`), para que el informe y `combinaciones` nunca digan cosas distintas? Esta spec la exporta (S5) ·
  **Bloquea:** no · **Se resuelve con:** Spec §3.3 RF-13 y RF-16, §5.5 RN-30
- P2 · «Activos con PF ≥ 1,0: ≥ 3 de 5» (RN-28): ¿el PF de un activo es el de cada combinación (activo × timeframe, basta
  una) o el de sus dos timeframes juntos? Esta spec cuenta el activo si una combinación llega a 1,0 (S4) · **Bloquea:** no ·
  **Se resuelve con:** Spec §5.5 RN-28 y RN-30
- P3 · RN-29 «no menor a la mitad de la del diseño»: ¿la del diseño agrupado de la estrategia (esta spec, S6) o la de cada
  combinación (RF-11 S6, por fila)? · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-29
- P4 · ¿En qué bucket y ruta de Storage vive el informe? Esta spec usa `backtests/informes/` (S1) · **Bloquea:** no ·
  **Se resuelve con:** Spec §3.3 RF-13, §6 (Storage)

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-13 tal como está en la Spec §3.3. El nombre del objeto en Storage (S1), el
  orden de las secciones y de las filas (C11, C12) y la línea `informe E<n>: <enlace>` (para el issue de RF-18) se fijan
  para que la salida sea determinista y verificable; no son reglas de trading nuevas.
- El «retorno por año» de RN-27 no está en `metrics.json` (RF-10 C15) y el informe no lo muestra; si Sergio lo quiere en
  el informe, primero tiene que escribirlo la matriz.

---

<!-- 01-spec-RF-14.md -->
# Spec · tarea 7 · RF-14 · Fixtures de equivalencia (`pnpm backtest fixtures`)

Estado: LISTA

- **Interfaz:** IF-01 (CLI `packages/backtest`) · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 6 «Supabase», junto con RF-12 y RF-13)

## 1. Objetivo
La CLI del backtest gana la orden `pnpm backtest fixtures`, que deja en el repo, para cada estrategia aprobada, las
operaciones y la serie completa de indicadores con las que la Tanda 2 comprobará que el Pine (RF-30) y `detectar`
(RF-23) operan exactamente lo que se probó (Spec §1.5 regla 2, RNF-01). Salen en CSV canónico, que manda, y en un espejo
JSON; un test falla si los dos difieren.

## 2. Contexto (fuentes)
- **Spec §3.3 RF-14** (requisito: 20 operaciones por estrategia aprobada y la serie completa de indicadores por activo
  y timeframe, CSV en `packages/backtest/fixtures/`, espejo JSON en `packages/radar-core/fixtures/`, columnas de §7.5;
  «Listo cuando»: si CSV y JSON difieren manda el CSV y el test falla; `warmup=1` en las primeras 2.000 velas, excluidas
  de la comparación). Mapa: RF-14 sin ⚠.
- Plan de la llave `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` §Requisitos de la tanda (fila RF-14, «Fixtures de
  equivalencia para la Tanda 2», bloque 6) y su línea «Norma»: el texto normativo es la Spec §3.3; si algo choca, manda la Spec.
- **Spec §7.5** (CSV canónico UTF-8, coma, punto decimal, ISO-8601 UTC; columnas de `{activo}_{tf}_indicadores.csv` y de
  `{estrategia}_{activo}_{tf}_trades.csv`, «20 operaciones»; espejo JSON en `packages/radar-core/fixtures/`).
- **Spec §3.5** (la Tanda 2 verifica contra estos fixtures el Pine y `detectar`; `combinaciones` es «la única tabla que el
  radar consulta para saber qué vigilar») · **§6.2** fila `combinaciones` (`estrategia_id`, `activo_id`, `timeframe`,
  `decision {activa, descartada}`, `params_hash`, `variante_gestion`, `veto_macro`) · **§5.5 RN-30** (estrategia `activa`
  = aprobó diseño, robustez, no vistos y fuera de muestra; por activo se opera donde PF ≥ 1,0).
- **Spec §16.4** (plantilla del issue de la Tanda 2: «los fixtures están en `packages/radar-core/fixtures/<estrategia>/`»)
  · **§2.5** (estructura: `packages/radar-core/fixtures/` en JSON; `packages/backtest` con la orden `fixtures`).
- **Spec §5.1 RN-18** (semilla Pine de los indicadores) · **§5.2** (Bollinger 20 / 2, RSI 14, ATR 14; EMA 20/50/200 de las
  columnas de §7.5) · **§10 RNF-01** (equivalencia sobre los 20 fixtures por estrategia) y **RNF-02** (determinismo) ·
  **§11 RT-01**, **RT-08** y **RT-12** (sin red ni base remota en tests; la nube de la fábrica no baja datos) · **DE-12**.
- **Spec §3.3 RF-18** (secuencia de la corrida automática: firma, datos, bloques, subida, informe, decisión por
  combinación e issue «Puerta 1»; no nombra `fixtures`).
- Issue #7 §Respuestas, última línea: «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el
  que no cambia ninguna regla de trading) y déjalo en los pendientes del PR» (base de S1–S8 y de P1–P4).
- ADR-002 (backtest en TypeScript, una sola implementación en `radar-core`).
- Specs hermanas leídas (todas de esta tanda #7):
  - **RF-01**: indicadores `ema`, `rsi`, `atr`, `bollinger` → `{ media, superior, inferior }` en `radar-core`, `NaN` sin
    valor; su §3 NO deja aquí «la serie completa de indicadores por activo y timeframe y su espejo CSV/JSON (RF-14)»; sus
    fixtures viven en `packages/radar-core/fixtures/indicadores/`.
  - **RF-02**: paquete `backtest`, `src/cli.ts`, dependencia `radar-core` `workspace:*`, `tsconfig` con `include: ["src"]`.
  - **RF-04**: velas en `packages/backtest/data/velas/<activo>_<tf>.csv` con encabezado `ts_utc,open,high,low,close,volume`.
  - **RF-10**: corridas en `results/<run_id>/`; `trades.csv` con `activo,timeframe,` + las columnas de §7.5; `metrics.json`
    con `estrategia_id`, `periodo`, `variante_gestion`, `veto_macro`, `params_hash`; corridas
    `veto-<e>-agrupado-agrupado-<con|sin>` con la variante de gestión elegida y las 10 combinaciones de la estrategia; su S12:
    `params_hash` es el mismo en todas las corridas de una versión de parámetros; su §3 NO deja aquí los fixtures (→ RF-14).
  - **RF-12**: su §3 NO deja aquí los fixtures; mismo patrón de `fetch` a la API REST con `SUPABASE_URL` y `SUPABASE_SECRET_KEY`.
  - **RF-16**: su §3 SÍ crea `combinaciones` (C14: `estrategia_id` y `activo_id` text, `params_hash`, `variante_gestion`
    y `veto_macro` admiten nulo) y `decidir_combinacion()`, que llena `params_hash` desde la fila `prueba` de la combinación y
    `variante_gestion` y `veto_macro` desde su `metrics` (su C17 y su S7).
  - **RF-18**: su §3 SÍ, orden `corrida automatica`, corre en orden firma, datos, bloques, `subir`, `informe` y `decidir`, y
    escribe `results/puerta1.md`; no trae el paso `fixtures` y ninguna línea suya lo deja a otra RF (P1).
  - **RF-06** P6 (motivos de `exit_reason` de RF-05 frente a §7.5) e **INT-1** P3 (quién corre `fixtures` con datos reales)
    citan esta spec; Grep `→ #7 RF-14` en las specs de la tanda: ninguna línea le deja otra cosa a RF-14.
- Skills `stack-app` (CLI Node, Vitest co-ubicado, sin dependencias nuevas, `radar-core` sin `node:*`), `plataforma-datos`
  (mocks del cliente, nunca qa ni prd, secretos solo del entorno), `reglas-proyecto` (§1.5 reglas 2 y 3).
- Premisa medida (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `.gitignore` ignora
  `packages/backtest/data/*` y `packages/backtest/results/`, no `packages/backtest/fixtures/`;
  `scripts/producto/gate-paso.mjs:36-40` lleva `pnpm backtest <orden>` a `pnpm --filter backtest run cli -- <orden>`. Nada
  de RF-14 está hecho.

## 3. Alcance
**SÍ**
- Orden `fixtures` en la CLI de `packages/backtest` (`pnpm backtest fixtures`), sin argumentos obligatorios.
- Lectura de las combinaciones aprobadas: un solo GET a `<SUPABASE_URL>/rest/v1/combinaciones` con `decision=eq.activa`,
  con `SUPABASE_URL` y `SUPABASE_SECRET_KEY` del entorno. «Estrategia aprobada» = estrategia con al menos una combinación
  `activa` (S1). La orden no escribe nada en la base.
- Por cada combinación activa, el archivo de operaciones `<e>_<activo>_<tf>_trades.csv` (`e` = `estrategia_id` en
  minúsculas): las 20 operaciones de esa combinación con `signal_ts` más reciente, tomadas de la corrida `veto` de
  `results/` cuyo `metrics.json` trae la misma estrategia, `variante_gestion` y `veto_macro` que la combinación (S2, S3),
  con las columnas de §7.5 (de `trade_id` a `params_hash`, sin `activo` ni `timeframe`) y cada valor copiado tal cual.
- Por cada par activo × timeframe distinto de las combinaciones activas, la serie completa `<activo>_<tf>_indicadores.csv`
  desde `data/velas/<activo>_<tf>.csv`: una fila por vela, columnas de §7.5, indicadores calculados con las funciones de
  `radar-core` (RF-01) y `warmup` = 1 en las primeras 2.000 filas y 0 en las demás (S4).
- Espejo JSON de cada CSV en `packages/radar-core/fixtures/`: operaciones en `<e>/<e>_<activo>_<tf>_trades.json`, series en
  `series/<activo>_<tf>_indicadores.json` (S5).
- Validación completa antes de escribir: variables, respuesta de la base, columnas de la combinación, corrida, hash,
  cantidad de operaciones y archivos de velas; si algo falla, la orden termina con código 1 sin escribir ningún archivo.
- Comparador CSV ↔ JSON (CSV manda) y un test sobre las carpetas reales del repo que falla si algún par difiere, si a un
  CSV le falta su JSON o si un JSON no tiene CSV; las filas con `warmup=1` quedan fuera de la comparación.
- Misma entrada → mismos bytes en todos los archivos escritos (RNF-02).
- Errores sin secretos ni cuerpo de la respuesta del servicio.

**NO**
- Decidir qué combinación o estrategia queda activa (RN-28 a RN-30), la tabla `combinaciones` y `decidir_combinacion()`
  (→ #7 RF-16 · Spec §3.3 RF-16; `01-spec-RF-16.md` §3 SÍ, tabla y RPC): aquí solo se lee `decision = activa`.
- Correr la matriz o escribir `results/` (→ #7 RF-10 · Spec §3.3 RF-10); calcular indicadores con otras fórmulas que las
  de `radar-core` o copiarlas (→ #7 RF-01 · Spec §3.3 RF-01).
- Llamar `pnpm backtest fixtures` desde `backtest-corrida.yml` o commitear los fixtures desde un workflow: la secuencia de
  la Spec §3.3 RF-18 no lo trae y `01-spec-RF-18.md` §3 SÍ tampoco, así que no tiene dueño en la Spec; queda en §8 «Fuera
  de la Spec» y en P1 para Sergio.
- Generar en este PR los fixtures reales: requieren velas reales y estrategias aprobadas, que solo existen después de la
  corrida de RF-18 en `iapro-dev` (DE-12, RT-12). Ningún archivo de datos en `packages/backtest/fixtures/` ni en
  `packages/radar-core/fixtures/{series,e1,e2,e3}/` entra en el diff.
- Subir los fixtures a Storage (RF-12 sube solo CSV y curva de una corrida) o al bucket `datos-mercado/`.
- La paridad con el Pine (`pnpm radar paridad`, RF-30), el simulador `scripts/tv-sim.ts` y su JSON por operación (RF-38),
  y comparar `detectar` contra los fixtures (RF-23): Tanda 2 (Spec §4.3), sin número de issue aún.
- Validar o traducir los valores de `exit_reason`, `side` u otras columnas de las operaciones (se copian tal cual; la
  diferencia de nombres de `exit_reason` es `01-spec-RF-06.md` P6).
- Borrar fixtures que ya estén en las carpetas y no correspondan a una combinación activa.
- Tocar `packages/radar-core/fixtures/indicadores/`, `casos/` ni `clasificacion/` (de RF-01, RF-05 y RF-11),
  `packages/backtest/src/__fixtures__/` (de RF-16), `packages/backtest/config/**` (pre-registro), `package.json`,
  `pnpm-lock.yaml`, `supabase/**` o `.github/**`.
- Dependencias nuevas (CSV y JSON se leen y escriben como texto con `node:fs`).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/equivalencia/fixtures.ts` | crear | orden `fixtures`: GET de combinaciones activas por `fetch` inyectable, búsqueda de la corrida `veto`, selección de las 20 operaciones, series con `radar-core`, validación completa y escritura de CSV y JSON (raíces de `packages/backtest` y `packages/radar-core` inyectables) |
| `packages/backtest/src/equivalencia/fixtures.test.ts` | crear | C1–C10 |
| `packages/backtest/src/equivalencia/comparar.ts` | crear | lectura de CSV canónico, conversión al espejo JSON, emparejado de archivos y comparador CSV ↔ JSON con exclusión de `warmup=1` |
| `packages/backtest/src/equivalencia/comparar.test.ts` | crear | C11, C12 |
| `packages/backtest/src/cli.ts` | modificar | registrar la orden `fixtures` (el archivo lo crea RF-02, bloque 1) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto ·
CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** En C1–C10 la raíz de `packages/backtest` y la de `packages/radar-core` son carpetas temporales del test
(con `data/velas/` y `results/` de prueba: velas sintéticas y corridas inventadas), `fetch` es un doble inyectado y
`globalThis.fetch` está reemplazado (`vi.stubGlobal`) por una función que lanza «red prohibida en tests» y que nunca se
llama. Salvo que el criterio diga otra cosa: `SUPABASE_URL = "https://ejemplo.invalid"`, `SUPABASE_SECRET_KEY =
"clave-de-prueba-123"`; el doble responde al GET de combinaciones con estado 200 y
`[{ "estrategia_id": "E1", "activo_id": "xauusd", "timeframe": "1d", "params_hash": "<h>", "variante_gestion": "be_1r", "veto_macro": true }]`
(`<h>` = 64 caracteres `c`); `results/` tiene `veto-e1-agrupado-agrupado-con/` (`metrics.json` con `periodo: "veto"`,
`estrategia_id: "E1"`, `variante_gestion: "be_1r"`, `veto_macro: true`, `params_hash: <h>`; `trades.csv` con encabezado
`activo,timeframe,` + las columnas de operaciones de Spec §7.5, 25 filas `xauusd,1d` con `signal_ts` en 25 días distintos y
10 filas `spx,1d`) y `veto-e1-agrupado-agrupado-sin/` (igual, con `veto_macro: false` y otras 25 filas `xauusd,1d`); y
`data/velas/xauusd_1d.csv` trae 2.100 velas diarias sintéticas con encabezado `ts_utc,open,high,low,close,volume`.
«Escribe» = crea o sobrescribe archivos bajo `<raíz backtest>/fixtures/` o `<raíz radar-core>/fixtures/`.

*Entrada y base de datos (solo lectura)*
- **C1** · Dado un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` · Cuando se ejecuta `fixtures` · Entonces termina
  con código 1, el error nombra las dos variables, `fetch` no se llama y no escribe ningún archivo
  · **Verifica:** `packages/backtest/src/equivalencia/fixtures.test.ts` › «C1 · sin variables de la base no hace nada»
- **C2** · Dado el doble por defecto · Cuando se ejecuta `fixtures` · Entonces `fetch` recibe exactamente una llamada: un
  GET a `https://ejemplo.invalid/rest/v1/combinaciones` con el filtro `decision=eq.activa` y las cabeceras `apikey` y
  `Authorization: Bearer` con la clave; ninguna URL contiene `/rpc/` y no hay ningún POST, PATCH, PUT ni DELETE; y
  `grep -nE "method: *['\"](POST|PATCH|PUT|DELETE)|/rpc/" packages/backtest/src/equivalencia/fixtures.ts` no devuelve nada
  (código 1)
  · **Verifica:** `fixtures.test.ts` › «C2 · solo lee combinaciones activas» · y el grep citado
- **C3** · Dado el doble que responde al GET con estado 500 y cuerpo `{"message":"detalle interno"}` · Cuando se ejecuta
  `fixtures` · Entonces termina con código 1, el error contiene «500» y «combinaciones», ni el error ni la salida contienen
  `clave-de-prueba-123` ni `detalle interno`, y no escribe ningún archivo
  · **Verifica:** `fixtures.test.ts` › «C3 · error de la base sin secretos ni cuerpo»
- **C4** · Dado el doble que responde al GET `[]` · Cuando se ejecuta `fixtures` · Entonces termina con código 0, la salida
  contiene «ninguna estrategia aprobada», no escribe ningún archivo y no lee `results/` ni `data/velas/` (sin estrategia
  `activa` no hay fixtures: RN-30, Spec §3.3 RF-14 «por estrategia aprobada»)
  · **Verifica:** `fixtures.test.ts` › «C4 · sin estrategia aprobada no escribe nada»

*Operaciones (20 por combinación activa)*
- **C5** · Dado el estado por defecto y un archivo previo `<raíz backtest>/fixtures/e3_spx_1d_trades.csv` con contenido
  `x` · Cuando se ejecuta `fixtures` · Entonces termina con código 0 y `<raíz backtest>/fixtures/e1_xauusd_1d_trades.csv`
  tiene: primera línea exactamente `trade_id,side,signal_ts,tramo_len,tramo_high,tramo_low,ema20,ema50,ema200,rsi14,atr14,entry_level,stop_level,tp_level,fill_ts,fill_price,gap_fill,exit_ts,exit_price,exit_reason,days_held,steps,risk_pct,cost_spread_r,cost_funding_r,r_gross,r_net,params_hash`;
  exactamente 20 filas de datos, que son las 20 filas `xauusd,1d` de `veto-e1-agrupado-agrupado-con/trades.csv` con
  `signal_ts` más reciente, en orden ascendente de `signal_ts`, cada celda con el mismo texto que en el origen; ninguna fila
  `spx` ni ninguna de la corrida `-sin`; líneas separadas por `\n` y el archivo termina en `\n`; y
  `e3_spx_1d_trades.csv` sigue con contenido `x` (Spec §7.5 «20 operaciones»)
  · **Verifica:** `fixtures.test.ts` › «C5 · las 20 operaciones más recientes de la combinación, columnas de §7.5»
- **C6** · Dado la ejecución de C5 · Cuando se lee `<raíz radar-core>/fixtures/e1/e1_xauusd_1d_trades.json` · Entonces es
  un arreglo JSON de 20 objetos, en el mismo orden que las filas del CSV, cada uno con exactamente las 28 claves del
  encabezado de C5; cada valor es el número de la celda si la celda es un número decimal (`-?\d+(\.\d+)?([eE][+-]?\d+)?`),
  `null` si la celda está vacía y el texto de la celda en otro caso; y el comparador de C11 no encuentra diferencias entre
  ese CSV y ese JSON
  · **Verifica:** `fixtures.test.ts` › «C6 · espejo JSON de las operaciones»
- **C7** · Dado, en cada caso por separado: (a) `results/` sin ninguna corrida `veto` de E1 con `variante_gestion: "be_1r"`
  y `veto_macro: true`; (b) dos carpetas con esa misma identidad; (c) el `metrics.json` de la corrida `-con` con
  `params_hash` = 64 caracteres `d`; (d) solo 19 filas `xauusd,1d` en su `trades.csv`; (e) la combinación con
  `variante_gestion: null` (y, en otro caso, sin `params_hash`) · Cuando se ejecuta `fixtures` · Entonces cada caso termina
  con código 1 sin escribir ningún archivo (tampoco la serie de indicadores), y el error contiene: (a) y (b) `E1` y `veto`;
  (c) los dos hashes; (d) `E1`, `xauusd`, `1d` y `19`; (e) el nombre de la columna vacía (S2, S3, S6)
  · **Verifica:** `fixtures.test.ts` › «C7 · corrida, hash, cantidad o combinación incompleta: no escribe nada»

*Serie de indicadores por activo y timeframe*
- **C8** · Dado el estado por defecto · Cuando se ejecuta `fixtures` · Entonces `<raíz backtest>/fixtures/xauusd_1d_indicadores.csv`
  tiene primera línea exactamente `ts_utc,open,high,low,close,volume,ema20,ema50,ema200,rsi14,atr14,bb_mid,bb_up,bb_lo,warmup`
  y 2.100 filas de datos en el orden de `data/velas/xauusd_1d.csv`; en cada fila `ts_utc` es el texto de la vela y `open`,
  `high`, `low`, `close` y `volume` valen lo mismo que en la vela; `ema20`, `ema50`, `ema200`, `rsi14`, `atr14`, `bb_mid`,
  `bb_up` y `bb_lo` son, al leerlos como número, iguales (`===`) a `ema(cierres, 20)`, `ema(cierres, 50)`,
  `ema(cierres, 200)`, `rsi(cierres, 14)`, `atr(altos, bajos, cierres, 14)` y `bollinger(cierres, 20, 2)` (`media`,
  `superior`, `inferior`) de `radar-core` en esa posición, y la celda está vacía donde la función devuelve `NaN`; `warmup` es
  `1` en las filas 1 a 2.000 y `0` en las filas 2.001 a 2.100; y `<raíz radar-core>/fixtures/series/xauusd_1d_indicadores.json`
  es su espejo con las reglas de C6. Y Dado un `data/velas/xauusd_1d.csv` de 300 velas · Cuando se ejecuta · Entonces las
  300 filas llevan `warmup` `1` (Spec §3.3 RF-14, §7.5, RN-18, §5.2)
  · **Verifica:** `fixtures.test.ts` › «C8 · serie completa con radar-core y warmup en las primeras 2.000 velas»
- **C9** · Dado el doble que responde al GET con tres combinaciones activas: `E1 xauusd 1d`, `E2 xauusd 1d` y `E1 spx 4h`
  (con sus corridas `veto` y operaciones suficientes en `results/`) y `data/velas/` con `xauusd_1d.csv` y `spx_4h.csv` ·
  Cuando se ejecuta `fixtures` · Entonces escribe exactamente dos series, `xauusd_1d_indicadores.csv` y
  `spx_4h_indicadores.csv` (y sus dos espejos en `series/`), y tres archivos de operaciones, `e1_xauusd_1d_trades.csv`,
  `e2_xauusd_1d_trades.csv` y `e1_spx_4h_trades.csv` (y sus espejos en `e1/` y `e2/`); y Dado lo mismo sin
  `data/velas/spx_4h.csv` · Cuando se ejecuta · Entonces termina con código 1, el error contiene `spx_4h.csv` y no escribe
  ningún archivo
  · **Verifica:** `fixtures.test.ts` › «C9 · una serie por activo y timeframe de las combinaciones activas»
- **C10** · Dado el estado de C9 completo · Cuando se ejecuta `fixtures` dos veces, borrando las carpetas de fixtures entre
  una y otra · Entonces el sha256 de cada archivo escrito es igual en las dos ejecuciones (RNF-02)
  · **Verifica:** `fixtures.test.ts` › «C10 · misma entrada, mismos bytes»

*Equivalencia CSV ↔ JSON (el CSV manda)*
- **C11** · Dado, en una carpeta temporal, un par `xauusd_1d_indicadores.csv` de 2.010 filas (filas 1–2.000 con `warmup`
  `1`) y su espejo JSON generado con las reglas de C6, y un par de operaciones `e1_xauusd_1d_trades.csv` / `e1/e1_xauusd_1d_trades.json`
  · Cuando se comparan · Entonces (a) sin cambios, el comparador devuelve cero diferencias; (b) con el `ema20` de la fila
  2.005 cambiado en el JSON, devuelve una diferencia que nombra el archivo, el `ts_utc` de la fila, la columna `ema20`, el
  valor del CSV y el del JSON, y su texto contiene «manda el CSV»; (c) con el `ema20` de la fila 10 (`warmup` `1`) cambiado
  en el JSON, devuelve cero diferencias; (d) con el `r_net` de una operación cambiado en el JSON, devuelve una diferencia
  que nombra el `trade_id`; (e) con una fila menos en el JSON, con un CSV sin su JSON y con un JSON sin su CSV, devuelve
  una diferencia que nombra el archivo que falta o que no calza (Spec §3.3 RF-14 «Listo cuando»)
  · **Verifica:** `packages/backtest/src/equivalencia/comparar.test.ts` › «C11 · el comparador detecta diferencias y excluye el warmup»
- **C12** · Dado el repo · Cuando corre el test sobre las carpetas reales (`packages/backtest/fixtures/*.csv` frente a
  `packages/radar-core/fixtures/series/*.json` y `packages/radar-core/fixtures/{e1,e2,e3}/*.json`) · Entonces pasa solo si
  el comparador de C11 devuelve cero diferencias, y si devuelve alguna el test falla mostrándolas; sin ningún CSV ni JSON en
  esas carpetas (estado de este PR, S7) pasa e informa 0 pares
  · **Verifica:** `comparar.test.ts` › «C12 · los fixtures del repo: CSV y JSON iguales»

*Composición y CLI*
- **C13** · Dado `packages/backtest/src/equivalencia/fixtures.ts` y `packages/backtest/src/cli.ts` · Cuando se buscan
  imports y registro · Entonces `grep -n "radar-core" packages/backtest/src/equivalencia/fixtures.ts` devuelve al menos una
  línea de import (los indicadores no se reimplementan: RF-01, ADR-002); y `grep -n "fixtures" packages/backtest/src/cli.ts`
  devuelve al menos una línea que registra la orden y otra que importa desde `./equivalencia/fixtures` (registrar la orden no
  tiene comportamiento propio aparte de C1–C10)
  · **Verifica:** los dos greps (no es un test de Vitest: mide la estructura; el comportamiento lo cubren C1–C10)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguna escritura en Supabase (ni `iapro-dev`, ni `iapro-qa`, ni prd) ni en n8n: la orden hace un
  solo GET de lectura (C2). Escribe archivos solo en las dos carpetas de fixtures del repo y nunca borra. Los tests simulan
  `fetch` y usan carpetas temporales (RT-08).
- **Riesgo de seguridad:** `SUPABASE_SECRET_KEY` se lee solo del entorno dentro de `fixtures.ts` y nunca se imprime (C3);
  ninguna URL ni ref de proyecto fijos en el código (skill `plataforma-datos`). La orden la corre el workflow o el PC con
  los secretos del environment, nunca la nube de la fábrica con variables reales.
- **Nivel esperado: bajo** para esta RF por el script (`packages/backtest/src/**` no está en la tabla de alto ni en
  `riesgo.reglas_proyecto`). La tanda completa queda **alta** por otros bloques (`packages/backtest/config/**`,
  `supabase/migrations/**`, `package.json`, `pnpm-lock.yaml`, `.github/**`) y por la llave. Lo subiría en esta RF tocar
  `packages/backtest/config/**` o `package.json` (los excluye §3 NO).
- **S1** · «Estrategia aprobada» = estrategia con al menos una fila de `combinaciones` con `decision = activa`, y las
  combinaciones que reciben fixture son esas filas: la decisión ya la tomó RF-16 con RN-28 a RN-30 y `combinaciones` es lo
  único que el radar consulta, así que la orden no reimplementa ningún criterio · Fuente: Spec §5.5 RN-30, §3.5, §6.2;
  `01-spec-RF-16.md` §3 SÍ.
- **S2** · Las operaciones salen de la corrida `veto` cuya configuración es la que se opera (`variante_gestion` y
  `veto_macro` de la combinación): es la única corrida de RF-10 con la configuración elegida, el período de diseño completo
  y cada combinación simulada por separado; `prueba` (2019–2026) puede no llegar a 20 operaciones por combinación y
  `portafolio` filtra por el límite de posiciones. RF-16 toma `variante_gestion` y `veto_macro` de la fila `prueba`
  (su C17 y su S7), que corre con esa misma configuración, y el `params_hash` es el mismo en todas las corridas de una
  versión (RF-10 S12), así que el hash de la corrida `veto` calza con el de la combinación · Fuente: spec RF-10 C3, C15,
  S3 y S12; spec RF-16 C17 y S7; Spec §1.5 regla 2; issue §Respuestas. Ver P2.
- **S3** · Se toman las 20 con `signal_ts` más reciente (desempate: `trade_id`), que son las que el historial del gráfico de
  TradingView alcanza para la paridad del Pine; con menos de 20 la orden falla en vez de escribir un fixture incompleto ·
  Fuente: Spec §7.5 «20 operaciones», §3.3 RF-30; issue §Respuestas. Ver P2.
- **S4** · `warmup` = 1 en las filas 1 a 2.000 de la serie (contadas desde la primera vela del archivo) y 0 en las demás;
  una serie de 2.000 velas o menos queda entera con `warmup` 1. «Excluidas de la comparación» se aplica al comparador CSV ↔
  JSON de este RF y queda escrito en la columna para la paridad de la Tanda 2 · Fuente: Spec §3.3 RF-14 «Listo cuando». Ver P3.
- **S5** · Nombres: CSV planos en `packages/backtest/fixtures/` con los nombres de §7.5 y `estrategia` en minúsculas (`e1`,
  como los `run_id` de RF-10); espejo de operaciones en `packages/radar-core/fixtures/<e>/` (Spec §16.4) y de series en
  `packages/radar-core/fixtures/series/`, para no mezclarse con los 5 fixtures de 300 velas de RF-01 en
  `fixtures/indicadores/`. Números escritos con la representación decimal más corta de JavaScript (`String(n)`, punto
  decimal), celda vacía para «sin valor» · Fuente: Spec §7.5, §16.4, spec RF-01 §4.
- **S6** · La orden exige `params_hash`, `variante_gestion` y `veto_macro` no nulos en cada combinación activa y que el
  `params_hash` de la corrida sea el de la combinación; si una fila llega con una de esas columnas vacía, la orden falla
  nombrando la columna (C7 e). RF-16 las llena en `decidir_combinacion()` desde la fila `prueba` (su C17 y su S7), pero su
  C14 las deja admitir nulo, así que el chequeo sigue siendo necesario · Fuente: Spec §6.2 `combinaciones`; spec RF-16 C14,
  C17 y S7.
- **S7** · Este PR no trae fixtures reales: la nube de la fábrica no tiene velas reales ni estrategias aprobadas (DE-12,
  RT-12; RF-16 decide recién en la corrida de RF-18). C12 pasa con 0 pares hasta que alguien corra la orden con datos
  reales y commitee los archivos. **Pendiente del PR para Sergio** · Fuente: Spec §3.3 RF-18, DE-12. Ver P1.
- **S8** · `pnpm backtest fixtures` lee `combinaciones` con `SUPABASE_SECRET_KEY`, como las demás órdenes de la CLI que
  hablan con la base (RF-10, RF-12, RF-16 `decidir`) · Fuente: specs RF-10, RF-12 y RF-16; skill `plataforma-datos`
  (service role solo en scripts y Actions).
- Sin interfaz ni mutación desde una pantalla: no aplican la Regla D ni el mensaje canónico al usuario (los errores son de
  una CLI que se lee en el log).
- Los greps de C2 y C13 no los corrí: esta etapa no tiene terminal y los archivos aún no existen; son literales simples
  sobre un archivo (sin `-r`) y los corre el probador o el auditor.

## 7. Preguntas abiertas
Todas con supuesto y sin bloquear (issue #7 §Respuestas: «toma el supuesto más conservador… y déjalo en los pendientes
del PR»). Van a los pendientes del PR para Sergio.
- P1 · ¿Quién corre `pnpm backtest fixtures` con los datos reales y commitea los archivos al repo, y cuándo? La secuencia de
  RF-18 en la Spec no lo trae, la spec de RF-18 tampoco (su orden `corrida automatica` termina en `decidir` y
  `puerta1.md`) y INT-1 lo deja abierto (su P3); los fixtures deben estar en git antes de la Tanda 2 (Spec §3.5, §16.4) ·
  **Bloquea:** no (S7) · **Se resuelve con:** Spec §3.3 RF-18, §3.5, §16.4; `01-spec-RF-18.md` §3 SÍ; `01-spec-INT-1.md` P3
- P2 · ¿De qué corrida y período salen las 20 operaciones (diseño con la configuración elegida, fuera de muestra o todo el
  histórico) y cuáles 20 (las más recientes, las primeras, una muestra que cubra gap, stop y objetivo en la misma vela)? ·
  **Bloquea:** no (S2, S3) · **Se resuelve con:** Spec §3.3 RF-14, §7.5, RNF-01
- P3 · «`warmup=1` en las primeras 2.000 velas excluidas de la comparación»: ¿la exclusión vale para el test CSV ↔ JSON de
  RF-14 o solo para la paridad con el Pine (RF-30), que es donde la historia previa difiere? · **Bloquea:** no (S4) ·
  **Se resuelve con:** Spec §3.3 RF-14 y RF-30, RN-18
- P4 · «La serie completa de indicadores por activo y timeframe»: ¿de todos los activos y timeframes o solo de los de las
  combinaciones activas? Esta spec deja solo los de las activas (lo que la Tanda 2 verifica) para no cargar el repo con
  series que nadie compara · **Bloquea:** no · **Se resuelve con:** Spec §3.3 RF-14, §3.5

## 8. Fuera de la Spec
- Correr `pnpm backtest fixtures` dentro de `backtest-corrida.yml` y commitear los archivos que deja: la Spec §3.3 RF-14
  pide la orden y RF-18 no la pone en la corrida; ninguna spec de la tanda lo toma (P1). No entra al alcance.
- Los nombres de carpeta del espejo (`series/`, `<e>/`), la regla de selección de las 20 operaciones y el formato de
  número del CSV se fijan para que la salida sea determinista (S2–S5); no son reglas de trading nuevas.
