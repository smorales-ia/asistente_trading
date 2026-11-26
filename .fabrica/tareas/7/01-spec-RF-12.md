# Spec · tarea 7 · RF-12 · Registro en Supabase (`pnpm backtest subir <run_id>`)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 6 «Supabase», junto con RF-13 y RF-14)

## 1. Objetivo
Dejar cada corrida del backtest registrada en Supabase: la tabla `backtests` (con su unicidad, RLS y el bucket privado
`backtests` de Storage) y la orden `pnpm backtest subir <run_id>`, que sube el CSV de operaciones y la curva a Storage,
escribe o actualiza la fila de la corrida con sus enlaces y sincroniza `activos` y `estrategias` desde los yaml. Es para
el workflow de la corrida (RF-18), que la llama tras cada bloque, y para la consola IF-01 (RF-15 a RF-17), que solo lee:
la base guarda lo que se probó y nadie escribe `combinaciones` por aquí (RN-30).

## 2. Contexto (fuentes)
- Spec §3.3 RF-12 (requisito y «Listo cuando») · §3.2 (pantallas que leen `backtests`: ruta `/backtest/corridas/[codigo]`, CSV y curva «de Storage») · §3.5 (lo que la Tanda 2 recibe: `activos` con paso, tasas, `session_close_utc`, `permite_corto`, clúster).
- Spec §6 (convenciones: español, `snake_case`, `uuid`, UTC, `creado_en`) · §6.1 (`es_lector()`, escribe solo el service role o una RPC) · §6.2 filas `backtests`, `activos` («Espejo de `instruments.yaml`; `pnpm backtest subir` lo sincroniza»), `estrategias` («Semilla desde `params.yaml`»), `combinaciones` («Solo por RPC `decidir_combinacion()`»), `preregistros`.
- Spec §5.3 RN-25 (cada corrida cuelga de un pre-registro) · §5.4 RN-26 («cada corrida queda en `backtests` con su `params_hash`»; corridas «agrupadas» y de «portafolio» que no son de un solo activo) y RN-27 (métricas) · §5.5 RN-30.
- Spec §3.3 RF-10 (cada corrida deja `results/<run_id>/{trades.csv,equity.csv,metrics.json,params_hash.txt}` y una imagen PNG o SVG de la curva) · RF-11 (trigger `clasificar_backtest()` al insertar, tabla `criterios`) · RF-18 (la corrida sube a Supabase con los secretos del environment).
- Spec §10 RNF-03 (re-subir no duplica) y RNF-04 (RLS) · §11 RT-08 y RT-12 (sin red ni base remota en tests) · §2.5 (estructura del repo).
- Issue #7 §Respuestas: «si algo de la Spec no alcanza para decidir, toma el supuesto más conservador… y déjalo en los pendientes del PR».
- ADR-001 (la migración llega a `iapro-dev` solo por GitHub Actions) · ADR-002 (backtest en TypeScript).
- Skills `plataforma-datos` (RLS en toda tabla, políticas, pgTAP por tabla, `UNIQUE` de idempotencia, secretos solo por entorno, mocks), `stack-app` (Vitest co-ubicado, sin dependencias nuevas), `reglas-proyecto` (§1.5 regla 10).
- Spec hermana `01-spec-RF-02.md` §3 NO: deja a RF-12 la tabla `backtests` y «sincronizar `activos` y `estrategias` desde los yaml (`pnpm backtest subir`, Spec §6.2)»; crea `preregistros` (0003), `packages/backtest/src/{cli.ts,config.ts}` y los yaml que se leen aquí. Grep `RF-12` en las demás specs de la tanda: solo RF-02 y RF-04 (subir velas a Storage, que es de RF-18, no de aquí).
- Mapa: RF-12 sin ⚠.
- Premisa medida (FA-48): `packages/` no existe en la rama; `supabase/migrations/` trae solo `0001_base.sql` y `0002_backtest.sql` (`estrategias`, `activos`); ningún bucket en una migración; `.gitignore` ya ignora `packages/backtest/results/` (según la spec de RF-04 §2). `.github/workflows/supabase-deploy.yml:104` aplica `db push --include-all --remote --yes` **sin** `--include-seed`: la semilla no llega a `iapro-dev` (ver S4). Nada de RF-12 está hecho.

## 3. Alcance
**SÍ**
- Tabla `public.backtests` con las columnas de Spec §6.2, claves foráneas a `estrategias`, `activos` y `preregistros`, `UNIQUE (estrategia_id, activo_id, timeframe, periodo, variante, params_hash)` que trata dos `null` como iguales, RLS activa, solo la política de lectura `backtests_leer` (`authenticated` con `es_lector()`) y escritura solo del service role.
- Bucket privado `backtests` de Storage creado en la migración, con una política de lectura en `storage.objects` para `authenticated` con `es_lector()` y sin políticas de escritura (sube solo el service role).
- Las filas de catálogo que `backtests` necesita por sus claves foráneas (las 3 estrategias y los 9 activos con los mismos `id`, `nombre`, `permite_corto` y `no_visto` de `supabase/seed.sql`), insertadas por la migración con `on conflict (id) do nothing`.
- Orden `pnpm backtest subir <run_id>` que, en este orden: valida entorno, `run_id` y archivos de `packages/backtest/results/<run_id>/`; busca el pre-registro vigente; sincroniza `estrategias.params_base` y las columnas espejo de `activos` desde los yaml; sube `trades.csv` y la curva al bucket `backtests` en `<run_id>/`; y escribe la fila de `backtests` con upsert por la unicidad, con `csv_url` y `curva_url`.
- Contrato de lectura de `metrics.json`: las claves de identidad y de métricas llevan el nombre de la columna de §6.2 (lista en C8); lo demás del archivo va solo dentro de `metrics jsonb`.
- Errores sin secretos ni cuerpo del servicio; un paso que falla corta los siguientes.

**NO**
- Escribir `results/<run_id>/` (la matriz y sus archivos) y `oos_corrido` (→ RF-10 de esta tanda #7 · Spec §3.3 RF-10).
- La tabla `criterios`, la función y el trigger `clasificar_backtest()` y el cálculo de `clasificacion`, `motivo` y `criterios_version` (→ RF-11 de esta tanda #7 · Spec §3.3 RF-11): aquí las columnas existen y la orden `subir` nunca las envía.
- La tabla `combinaciones`, `combinaciones_historial` y `decidir_combinacion()` (→ RF-16 de esta tanda #7 · Spec §3.3 RF-16): `subir` no escribe `combinaciones` (Spec RF-12).
- `preregistros` y `firmar_preregistro()` (los crea RF-02, bloque 1); aquí solo se lee la fila vigente.
- El informe por estrategia y su subida a Storage (→ RF-13 de esta tanda #7 · Spec §3.3 RF-13) y los fixtures de equivalencia (→ RF-14 · Spec §3.3 RF-14).
- El bucket `datos-mercado/` y subir velas o datos (→ RF-18 de esta tanda #7 · Spec §3.3 RF-18); el bucket `capturas` (Tanda 2).
- Las pantallas de IF-01 y el `summary.csv` de la pantalla Corridas (→ RF-15 de esta tanda #7 · Spec §3.2 «Corridas»).
- Llamar `subir` desde el workflow y elegir `dev` o `prd` (→ RF-18 · Spec §3.3 RF-18).
- Subir `equity.csv` o `metrics.json` a Storage (la Spec pide «CSV y curva»).
- Sincronizar a `activos` columnas que `instruments.yaml` no tiene con el mismo nombre (`spread_costo`, `broker`, `instrumento_vivo`, `fuente_datos`, `horario_mercado`, `tasa_fuente`) o cambiar `nombre`; tocar `estrategias.activa` o `estrategias.nombre` (ver P2).
- Editar `0002_backtest.sql` o la migración de RF-02; cambiar `supabase/seed.sql`, `package.json`, `pnpm-lock.yaml`, los yaml de `packages/backtest/config/` o `docs/brain/supabase.md`.
- Dependencias nuevas: la escritura va por `fetch` a la API REST y a la API de Storage (sin `@supabase/supabase-js`), como RF-02.
- Correr `subir` con las variables reales desde la nube de la fábrica o desde un test (RT-08).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0005_backtests.sql` | crear | tabla `backtests`, índice único, RLS, permisos, filas de catálogo, bucket `backtests` y su política de lectura en `storage.objects` (número: S5) |
| `supabase/tests/0005_backtests.test.sql` | crear | C13–C15 |
| `packages/backtest/src/subir.ts` | crear | la orden `subir`: lectura de la carpeta de la corrida, pre-registro vigente, sincronización, Storage y upsert por `fetch` inyectable |
| `packages/backtest/src/subir.test.ts` | crear | C1–C12 |
| `packages/backtest/src/cli.ts` | modificar | enrutar la orden `subir <run_id>` (el archivo lo crea RF-02, bloque 1) |
| `packages/backtest/src/__fixtures__/subir/run-prueba-001/metrics.json` | crear | métricas inventadas de una corrida (C8) |
| `packages/backtest/src/__fixtures__/subir/run-prueba-001/trades.csv` | crear | 3 operaciones inventadas |
| `packages/backtest/src/__fixtures__/subir/run-prueba-001/params_hash.txt` | crear | 64 caracteres `a` y salto de línea |
| `packages/backtest/src/__fixtures__/subir/run-prueba-001/curva.svg` | crear | un SVG mínimo |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta RF). En C1–C12 el `fetch` es un doble inyectado, `globalThis.fetch` está
reemplazado (`vi.stubGlobal`) por una función que lanza «red prohibida en tests» y que nunca se llama, la carpeta de
resultados es `src/__fixtures__/subir/` (o una copia temporal) y la de configuración es `packages/backtest/config/`.
Salvo que el criterio diga otra cosa: `SUPABASE_URL = "https://ejemplo.invalid"`, `SUPABASE_SECRET_KEY =
"clave-de-prueba-123"`, y el doble responde al GET del pre-registro vigente `[{ "id": "00000000-0000-4000-8000-000000000001" }]`,
a cada PATCH un arreglo con una fila, a cada subida a Storage 200 y al POST de `backtests` 201.

*Validación antes de escribir*
- **C1** · Dado un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` · Cuando se ejecuta `subir run-prueba-001` · Entonces sale con código 1, el error nombra las dos variables por su nombre y `fetch` no se llama
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C1 · sin variables de la base no escribe nada»
- **C2** · Dado, en una copia temporal de la carpeta de la corrida, cada uno de estos casos por separado: (a) sin `metrics.json`, (b) sin `trades.csv`, (c) sin `curva.png` ni `curva.svg`, (d) `params_hash.txt` con `abc`, (e) `metrics.json` sin `estrategia_id` o sin `periodo` · Cuando se ejecuta `subir` con ese `run_id` · Entonces cada caso sale con código 1, el error nombra el archivo o la clave que falla y `fetch` no se llama
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C2 · carpeta de la corrida incompleta»
- **C3** · Dado los `run_id` `""`, `../otro`, `a/b` y `..` · Cuando se ejecuta `subir` con cada uno · Entonces sale con código 1 con un error que contiene «pnpm backtest subir <run_id>», no lee fuera de la carpeta de resultados y `fetch` no se llama
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C3 · run_id inválido»
- **C4** · Dado el doble que responde `[]` al GET del pre-registro vigente · Cuando se ejecuta `subir run-prueba-001` · Entonces la única llamada a `fetch` es un GET a `https://ejemplo.invalid/rest/v1/preregistros` con el filtro `vigente=eq.true`, sale con código 1 y el error dice que no hay pre-registro vigente (Spec §3.1 (e), RN-25)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C4 · sin pre-registro vigente no sube»

*Sincronización de catálogos (Spec §6.2)*
- **C5** · Dado `packages/backtest/config/` del repo · Cuando se ejecuta `subir run-prueba-001` · Entonces hay exactamente 9 PATCH a `https://ejemplo.invalid/rest/v1/activos?id=eq.<id>`, uno por activo de `instruments.yaml`, con la cabecera `Prefer` que contiene `return=representation`; el cuerpo de cada uno trae exactamente las claves de esta lista que su entrada de `instruments.yaml` tiene, con el mismo valor (un `null` del yaml va como `null`): `paso`, `valor_por_paso`, `minimo_nocional`, `margen_pct`, `permite_corto`, `session_close_utc`, `tasa_largo`, `tasa_corto`, `tasa_revisada_el`, `no_visto`; más `cluster` = `<nombre>` cuando el id aparece en `params.yaml` `portafolio.clusters.<nombre>`; y nada más. Para `spx` el cuerpo incluye `paso: 0.01`, `permite_corto: true`, `tasa_largo: 6.39`, `tasa_corto: -1.39`, `no_visto: false`, `session_close_utc: { "invierno": "21:00", "verano": "20:00" }` y `cluster: "risk_on"`, y no trae `nombre`, `spread_costo` ni `id`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C5 · activos espejo de instruments.yaml»
- **C6** · Dado `packages/backtest/config/params.yaml` del repo · Cuando se ejecuta `subir run-prueba-001` · Entonces hay exactamente 3 PATCH a `https://ejemplo.invalid/rest/v1/estrategias?id=eq.E1`, `…=eq.E2` y `…=eq.E3`, cuyos cuerpos son exactamente `{ "params_base": <params.e1> }`, `{ "params_base": <params.e2> }` y `{ "params_base": <params.e3> }` (las secciones `e1`, `e2`, `e3` del yaml parseado), sin `activa` ni `nombre`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C6 · estrategias.params_base desde params.yaml»
- **C7** · Dado el doble que responde `[]` (cero filas actualizadas) al PATCH de `activos?id=eq.xagusd` · Cuando se ejecuta `subir run-prueba-001` · Entonces sale con código 1, el error contiene «xagusd», y no hay ninguna subida a `/storage/v1/` ni POST a `/rest/v1/backtests`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C7 · falta un activo en la base»

*Storage y fila de la corrida*
- **C8** · Dado `run-prueba-001` con `metrics.json` = `{ "estrategia_id": "E1", "activo_id": "spx", "timeframe": "1d", "periodo": "diseno", "variante": "base", "fecha_inicio": "2005-01-03", "fecha_fin": "2018-12-31", "operaciones": 120, "profit_factor": 1.42, "retorno_por_anio": { "2005": 3.1 } }` (las demás métricas, valores inventados que fija el probador) · Cuando se ejecuta `subir run-prueba-001` · Entonces:
  (a) hay un POST a `https://ejemplo.invalid/storage/v1/object/backtests/run-prueba-001/trades.csv` con `Content-Type: text/csv`, otro a `…/backtests/run-prueba-001/curva.svg` con `Content-Type: image/svg+xml`, ambos con la cabecera `x-upsert: true` y con el contenido exacto del archivo;
  (b) después de los dos, un solo POST a `https://ejemplo.invalid/rest/v1/backtests?on_conflict=estrategia_id,activo_id,timeframe,periodo,variante,params_hash` con `Prefer` que contiene `resolution=merge-duplicates`;
  (c) su cuerpo JSON tiene exactamente las claves `codigo` (= `"run-prueba-001"`), `estrategia_id`, `activo_id`, `timeframe`, `periodo`, `variante`, `fecha_inicio`, `fecha_fin`, `operaciones`, `saltadas_por_tamano`, `profit_factor`, `retorno_neto_pct`, `drawdown_max_pct`, `acierto_pct`, `ratio_promedio`, `expectativa_r`, `t_stat`, `peor_anio_pct`, `mayor_ganadora_pct`, `racha_perdedora`, `costo_promedio_r`, `dias_promedio`, `mc_dd_p95`, `mc_pf_p5` (cada una con el valor de `metrics.json`, o `null` si falta), `params_hash` (= `"a"` × 64, sin el salto de línea), `preregistro_id` (= `"00000000-0000-4000-8000-000000000001"`), `metrics` (= el objeto completo de `metrics.json`, con `retorno_por_anio`), `csv_url` = `"https://ejemplo.invalid/storage/v1/object/authenticated/backtests/run-prueba-001/trades.csv"` y `curva_url` = `"https://ejemplo.invalid/storage/v1/object/authenticated/backtests/run-prueba-001/curva.svg"`; no trae `retorno_por_anio` en el primer nivel ni `clasificacion`, `motivo`, `criterios_version`, `id` o `creado_en`;
  (d) todas las llamadas llevan las cabeceras `apikey` y `Authorization: Bearer` con la clave, y sale con código 0
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C8 · sube CSV y curva y escribe la fila con enlaces»
- **C9** · Dado el mismo doble de C8 · Cuando se ejecuta `subir run-prueba-001` dos veces seguidas · Entonces las dos ejecuciones salen con código 0 y hacen la misma secuencia de llamadas, con las mismas URL, cabeceras (`x-upsert: true`, `resolution=merge-duplicates`) y cuerpos (Spec RF-12: «subir dos veces la misma corrida no duplica», junto con C14)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C9 · re-subir repite el mismo upsert»
- **C10** · Dado el doble que responde a la subida de `trades.csv` con estado 500 y cuerpo `{"message":"detalle interno"}` · Cuando se ejecuta `subir run-prueba-001` · Entonces sale con código 1, el error contiene «500» y «trades.csv», ni el error ni la salida contienen `clave-de-prueba-123` ni `detalle interno`, y no hay POST a `/rest/v1/backtests`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C10 · error de Storage sin secretos ni cuerpo»
- **C11** · Dado el doble que responde al POST de `backtests` con estado 409 y cuerpo `{"message":"detalle interno"}` · Cuando se ejecuta `subir run-prueba-001` · Entonces sale con código 1, el error contiene «409» y «backtests», y ni el error ni la salida contienen `clave-de-prueba-123` ni `detalle interno`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C11 · error al escribir la fila sin secretos ni cuerpo»
- **C12** · Dado la ejecución de C8 · Cuando se revisan todas las URL que recibió `fetch` y el código de la orden · Entonces ninguna URL contiene `/rest/v1/combinaciones` ni `/rpc/`; la única llamada a `/rest/v1/preregistros` es un GET con `vigente=eq.true`; y `grep -nE "combinaciones|oos_corrido|clasificacion" packages/backtest/src/subir.ts` no devuelve nada (código 1) (Spec RF-12: `combinaciones` solo con `decidir_combinacion()`; RF-10 y RF-11 son dueños de los otros campos)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C12 · no escribe combinaciones, pre-registro ni clasificación» · y el grep citado

*Esquema y Storage (pgTAP, base local)*
- **C13** · Dado la base local con las migraciones · Cuando corre el pgTAP · Entonces existe `public.backtests` con: `id` uuid con valor por defecto; `codigo` text no nulo y único; `estrategia_id` text no nulo con clave foránea a `estrategias(id)`; `activo_id` text con clave foránea a `activos(id)` (admite `null`); `timeframe` text con check que admite solo `1d`, `4h` o `null`; `periodo` text no nulo con check que admite solo `diseno, gestion, veto, sesgo, robustez, no_visto, prueba, portafolio, guardian`; `variante` text; `params_hash` text no nulo con check `^[0-9a-f]{64}$`; `preregistro_id` uuid con clave foránea a `preregistros(id)`; `fecha_inicio` y `fecha_fin` date; `operaciones`, `saltadas_por_tamano` y `racha_perdedora` integer; `profit_factor`, `retorno_neto_pct`, `drawdown_max_pct`, `acierto_pct`, `ratio_promedio`, `expectativa_r`, `t_stat`, `peor_anio_pct`, `mayor_ganadora_pct`, `costo_promedio_r`, `dias_promedio`, `mc_dd_p95` y `mc_pf_p5` numeric; `clasificacion` text con check que admite solo `aprobada`, `descartada` o `null`; `motivo` text[]; `criterios_version` integer; `csv_url` y `curva_url` text; `metrics` jsonb; `creado_en` timestamptz con valor por defecto `now()`. RLS activa; políticas exactamente `[backtests_leer]` (select para `authenticated` con `es_lector()`); `anon` sin ningún privilegio y `authenticated` solo con `select`
  · **Verifica:** `supabase/tests/0005_backtests.test.sql` › «C13 · tabla, RLS y permisos» (`pnpm supabase test db`)
- **C14** · Dado `backtests` con sus triggers de usuario desactivados dentro de la transacción del test (`alter table public.backtests disable trigger user`, que el `rollback` revierte) y una fila con `estrategia_id = 'E1'`, `activo_id = null`, `timeframe = null`, `periodo = 'gestion'`, `variante = 'be_1r'` y `params_hash` = `'b'` × 64 · Cuando se inserta otra fila con esos mismos seis valores y otro `codigo` · Entonces falla con SQLSTATE `23505`; y el índice único sobre exactamente esas seis columnas tiene `indnullsnotdistinct = true` en `pg_index`
  · **Verifica:** `supabase/tests/0005_backtests.test.sql` › «C14 · unicidad de la corrida, también con null»
- **C15** · Dado la base local · Cuando corre el pgTAP · Entonces `storage.buckets` tiene la fila `id = 'backtests'` con `public = false`; y con un objeto insertado en `storage.objects` (`bucket_id = 'backtests'`, `name = 'run-prueba-001/trades.csv'`): como `authenticated` con el `sub` de un usuario de prueba con fila en `usuarios` (rol `dueno`) la consulta `select count(*) from storage.objects where bucket_id = 'backtests'` da 1, como `authenticated` con el `sub` de un usuario sin fila en `usuarios` da 0 y como `anon` da 0; y en `pg_policies` de `storage.objects` no hay ninguna política de `insert`, `update` ni `delete` cuya expresión nombre `'backtests'` (Spec RF-12: «sin sesión, 401 (RLS)»)
  · **Verifica:** `supabase/tests/0005_backtests.test.sql` › «C15 · bucket privado y lectura solo con sesión de lector»
- **C16** · Dado `supabase/migrations/0005_backtests.sql` · Cuando se revisa · Entonces inserta en `public.estrategias` los ids `E1`, `E2`, `E3` y en `public.activos` los ids `spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt`, `dax`, `usdjpy`, `ethusdt`, `xagusd`, con el mismo `nombre`, `permite_corto` y `no_visto` que `supabase/seed.sql`, ambos con `on conflict (id) do nothing`; y la validación sin red de `supabase/` pasa
  · **Verifica:** `grep -c "on conflict (id) do nothing" supabase/migrations/0005_backtests.sql` da `2` o más · cada uno de los 12 ids aparece entre comillas simples en ese archivo (`grep -c "'xagusd'" supabase/migrations/0005_backtests.sql` ≥ 1, y así con los demás) · `node scripts/producto/supabase-validar.mjs` sale con código 0 (numeración correlativa, RLS en la misma migración, sin secretos)

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** la migración `0005` se aplica en `iapro-dev` al llegar a `dev`, en `iapro-qa` al llegar a `qa` y en prd al llegar a `main`, solo por GitHub Actions (`supabase-deploy.yml`); crea un bucket y escribe 12 filas de catálogo (sin pisar las que existan: `do nothing`). La orden `subir` escribe en `backtests`, `activos`, `estrategias` y Storage solo cuando la corre el workflow con los secretos del environment (RF-18); los tests simulan `fetch` y nunca tocan una base ni Storage. La sincronización de `activos` es espejo: un `null` del yaml pisa con `null` lo que hubiera en la columna (Spec §6.2 «espejo»).
- **Riesgo de seguridad:** `SUPABASE_SECRET_KEY` se lee solo del entorno dentro de `subir.ts` y nunca se imprime (C10, C11); ninguna URL ni ref de proyecto fijos en el código (la URL de los enlaces sale de `SUPABASE_URL`); el bucket es privado y la lectura exige sesión con fila en `usuarios` (C15). Una política `using (true)` o de escritura para `authenticated` en `storage.objects` o en `backtests` sería bloqueante (skill `plataforma-datos`).
- **Nivel esperado: alto.** Lo sube `supabase/migrations/**` (`riesgo.reglas_proyecto` de `factory.config.json`). La tanda entera ya es alta por la llave y por `packages/backtest/config/**` (RF-02). Nunca auto-merge.
- **S1** · La URL guardada en `csv_url` y `curva_url` es la del punto autenticado de Storage (`<SUPABASE_URL>/storage/v1/object/authenticated/backtests/<run_id>/<archivo>`): responde con sesión de lector y no sin sesión, que es el «Listo cuando» de RF-12. El código HTTP exacto sin sesión (401 u otro 4xx) lo da Storage y solo se mide en vivo: en la nube de la fábrica queda «NO VERIFICABLE» y lo prueba la primera corrida de RF-18 en `iapro-dev`; aquí se prueba la causa (la política, C15) · Fuente: Spec §3.3 RF-12 y RF-18; referencia §Dónde se compila.
- **S2** · `codigo` = `run_id` y es único: la pantalla Detalle abre una corrida por `/backtest/corridas/[codigo]` · Fuente: Spec §3.2.
- **S3** · `activo_id`, `timeframe` y `variante` admiten `null` (corridas agrupadas y de portafolio, que no son de un solo activo) y la unicidad los trata como iguales (`nulls not distinct`, Postgres 17 de `supabase/config.toml`), para que re-subir una corrida agrupada no la duplique · Fuente: Spec §5.4 RN-26 (bloques `gestion` «agrupado» y `portafolio`), §3.3 RF-12, RNF-03 (P1).
- **S4** · Las filas de catálogo van en la migración porque `supabase-deploy.yml:104` no aplica la semilla en `iapro-dev`/`iapro-qa` y sin ellas las claves foráneas de `backtests` rechazan la primera subida de RF-18; con `do nothing` la semilla local y la sincronización de `subir` siguen mandando sobre el resto de columnas · Fuente: `.github/workflows/supabase-deploy.yml:104`, `supabase/seed.sql:12-22`, Spec §6.2.
- **S5** · Numeración: `0003` es de RF-02 (`0003_preregistros.sql`) y se espera que RF-11 (bloque 5) deje `0004` con `criterios`; si al construir el bloque 6 el siguiente número libre es otro, el constructor usa el siguiente correlativo y lo anota en su informe de construcción y en los pendientes del PR (CE1 marcará la ruta distinta: la decide el aprobador) · Fuente: `scripts/producto/supabase-validar.mjs:42` (numeración correlativa), `01-spec-RF-02.md` §4.
- **S6** · Si al construir el bloque 6 `backtests` ya existe porque RF-11 la creó en el bloque 5 para probar su trigger, esta RF no la recrea: `0005` la completa con `alter table` hasta cumplir C13 y C14; los criterios miden el esquema final, no qué migración lo creó. El trigger `clasificar_backtest()` es de RF-11 y C14 lo apaga solo dentro de su transacción · Fuente: Spec §3.4 (bloque 5 antes que el 6), §3.3 RF-11 y RF-12; `supabase/migrations/0002_backtest.sql:4-5`.
- **S7** · `metrics.json` de RF-10 usa los nombres de columna de §6.2 para identidad y métricas (`periodo` con los valores de §6.2: `diseno` y `no_visto`, no los nombres de bloque `base` y `no_vistos`); la curva se llama `curva.png` o `curva.svg` · Fuente: Spec §6.2 `backtests` y §3.3 RF-10 (P3).
- **S8** · La orden exige un pre-registro vigente y guarda su `id` en `preregistro_id`; no exige que esté firmado (eso lo controla RF-18 antes de cualquier bloque) · Fuente: Spec §3.1 (e), RN-25, §3.3 RF-02 y RF-18.
- **S9** · El pgTAP necesita la base local (`pnpm supabase start`, Docker); si la nube no la tiene, C13–C15 quedan «NO VERIFICABLE» en el gate y el auditor revisa el SQL y corre C16 · Fuente: skill `plataforma-datos` §Nunca en tests; referencia §Dónde se compila.
- **S10** · `packages/backtest/src/cli.ts` y `config.ts` (lectura de los yaml) existen desde RF-02; `subir.ts` reutiliza `config.ts` sin cambiarlo · Fuente: `01-spec-RF-02.md` §4; FA-125.
- Sin interfaz ni mutación desde la pantalla: no aplican la Regla D ni el mensaje canónico al usuario (los errores son de una CLI que se lee en el log de Actions).
- Ningún criterio se corrió antes de escribirlo: esta sesión no tiene terminal; los greps de C12 y C16 son literales simples y los mide el probador o el auditor.

## 7. Preguntas abiertas
- P1 · ¿Cómo se identifican en `backtests` las corridas agrupadas (bloque `gestion`) y las de `portafolio`, que no son de un solo activo ni, quizás, de un solo timeframe? Esta spec deja `activo_id` y `timeframe` en `null` para ellas (S3) · **Bloquea:** no · **Se resuelve con:** Spec §5.4 RN-26 y §6.2 `backtests`
- P2 · `activos.spread_costo` es un solo número y `instruments.yaml` trae `costo_por_operacion` con unidades distintas por activo (pt, usd, pips, pct); esta spec no lo sincroniza. ¿Se llena, y en qué unidad? · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-15 y §6.2 `activos`
- P3 · Nombres de las claves de `metrics.json` y de la imagen de la curva: los fija esta spec (S7) y RF-10 debe escribirlos así · **Bloquea:** no · **Se resuelve con:** Spec §3.3 RF-10 y la spec de RF-10 de esta tanda

## 8. Fuera de la Spec
- Nada: el issue pide RF-12 tal como está en la Spec §3.3; los huecos de esquema van a §7 y a los pendientes del PR.
