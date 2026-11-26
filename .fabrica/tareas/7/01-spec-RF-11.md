# Spec · tarea 7 · RF-11 · Clasificación de una corrida en TypeScript y en SQL

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 5 «matriz de corridas y clasificación», junto con RF-10)

## 1. Objetivo
Cada corrida del backtest queda con `clasificacion` (`aprobada` / `descartada`) y un `motivo` que nombra cada criterio
de `criteria.yaml` que no cumplió, con su valor y su umbral. La misma regla existe dos veces y da lo mismo: en
`radar-core` (`clasificarBacktest()`, la usa la CLI) y en Postgres (`clasificar_backtest()`, trigger al insertar en
`backtests`, con los criterios versionados en `criterios`). Es para Sergio (la consola IF-01 muestra el semáforo y los
motivos) y para el workflow de la corrida: la base decide, no la pantalla (Spec §1.5 regla 10).

## 2. Contexto (fuentes)
- Spec §3.3 RF-11 (requisito y «Listo cuando»: TS y SQL dan lo mismo sobre 30 filas de prueba, pgTAP + Vitest; el criterio que no se cumple aparece en `motivo` con su valor y su umbral).
- Spec §5.5 RN-28 (criterios in-sample), RN-29 (fuera de muestra), RN-30 (solo `aprobada`/`descartada` a nivel corrida; «no existe observación»), RN-31 (robustez) · §5.4 RN-26 (bloques y periodos de la matriz), RN-27 (métricas por corrida).
- Spec §6 (convenciones) · §6.2 filas `criterios` («`clasificar_backtest()` usa el vigente al insertar y guarda `criterios_version` en la fila») y `backtests` (columnas, `UNIQUE (estrategia_id, activo_id, timeframe, periodo, variante, params_hash)`, «trigger `clasificar_backtest()` al insertar») · §6.1 (RLS, `es_lector()`).
- Spec §10 RNF-01 (un solo código para backtest y radar), RNF-02 (determinismo), RNF-03 (idempotencia), RNF-04 (RLS) · §11 RT-01 (radar-core sin `node:*`, `npm:*`, `jsr:*`), RT-08 (tests sin base remota).
- Spec §3.4 (bloque 5) y §16.4 (tanda) · plan de la llave `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` fila RF-11 (solo índice: «si algo choca, manda la Spec»).
- Issue #7 §Respuestas, última línea: «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que no cambia ninguna regla de trading) y déjalo en los pendientes del PR». Por eso los huecos de §7 no bloquean: llevan su supuesto en §6.
- Spec hermana RF-02 (`01-spec-RF-02.md` de esta tarea): su C7 fija las claves y valores de `criteria.yaml` que esta spec usa; su §3 NO deja aquí «la tabla `criterios` y `clasificar_backtest()` (→ RF-11)»; su `0003_preregistros.sql` crea `preregistros`, a la que apunta `backtests.preregistro_id`.
- ADR-001 (la migración llega a `iapro-dev` solo por GitHub Actions) · ADR-002 (backtest en TypeScript).
- Skills `plataforma-datos` (RLS, `search_path = ''`, pgTAP, mocks, `supabase/migrations/**` alto), `stack-app` (radar-core sin dependencias, Vitest co-ubicado, `pnpm deno:check`), `reglas-proyecto` (la base decide).
- Mapa: RF-11, RN-28 y RN-29 sin ⚠.
- Nota de lectura: el comentario de `supabase/migrations/0002_backtest.sql:4-5` deja `criterios` y `backtests` para el bloque 6 (RF-12); el «Listo cuando» de RF-11 exige el trigger al insertar en `backtests` probado con pgTAP, así que ambas tablas entran aquí (bloque 5). 0002 no se edita (ya aplicada en `dev`).

## 3. Alcance
**SÍ**
- `clasificarBacktest(fila, criterios, contexto)` en `packages/radar-core/src/clasificacion/`: función pura y determinista que devuelve `{ clasificacion, motivo }` con las reglas de C1–C9; exportada desde `src/mod.ts`; sin imports `node:*`/`npm:*`/`jsr:*`.
- Formato único del motivo, igual en TS y en SQL: `<ruta del criterio>: valor <v>, umbral <op> <u>` (ruta = la clave de `criteria.yaml`; `<v>` y `<u>` = número en su forma decimal más corta, o `null`; `<op>` ∈ `>=`, `<=`, `>`, `<`); `motivo` vacío ⇔ `aprobada`.
- Fixture compartido de exactamente 30 filas en `packages/radar-core/fixtures/clasificacion/filas.json`, con los criterios (= `criteria.yaml`) y el resultado esperado de cada fila escrito a mano; lo usan el Vitest de radar-core, el pgTAP y (más adelante) RF-16.
- Migración `0004_backtests.sql`: tablas `criterios` y `backtests` (columnas de §6.2) con RLS de solo lectura, la unicidad de §6.2, un solo `criterios` vigente, y la función de trigger `clasificar_backtest()` (`before insert` en `backtests`) que fija `clasificacion`, `motivo` y `criterios_version` con la misma regla; sin criterios vigentes, el insert falla.
- pgTAP `0004_backtests.test.sql` que inserta las 30 filas del fixture y compara `clasificacion` y `motivo` con lo esperado.
- Un test en `packages/backtest` que ata las tres copias: los criterios del fixture son iguales a `config/criteria.yaml` y el pgTAP trae cada `codigo` y cada motivo esperado del fixture.

**NO**
- La decisión por combinación y por estrategia (agrupar los 5 activos, «activos con PF ≥ 1,0: ≥ 3 de 5», desplome de una variante de robustez RN-31, Puerta 1), la tabla `combinaciones` y `decidir_combinacion()` (→ RF-16 de esta tanda #7 · Spec §3.3 RF-16, §5.5 RN-30): aquí se clasifica cada fila con sus propias métricas.
- Escribir filas en `backtests` desde la CLI, el upsert por la unicidad, Storage y `csv_url`/`curva_url` (→ RF-12 de esta tanda #7 · Spec §3.3 RF-12): aquí solo existen las tablas y el trigger. RF-12 no vuelve a crear `backtests` ni `criterios`.
- Cargar la fila de `criterios` desde `criteria.yaml` en una base remota (la Spec no dice quién lo hace: P1).
- Calcular las métricas de una corrida (→ RF-08 · Spec §3.3 RF-08) o correr la matriz y llamar a `clasificarBacktest()` desde `pnpm backtest correr` (→ RF-10, mismo bloque 5 · Spec §3.3 RF-10).
- Mostrar la clasificación en IF-01 (→ RF-15 de esta tanda #7 · Spec §3.3 RF-15).
- Criterios para el periodo `guardian` (Fase 3, RN-33; la Tanda 1 no lo corre: C9).
- Cambiar `criteria.yaml`, `params.yaml`, `instruments.yaml` o `prereg.md` (pre-registro de RF-02), editar `0002_backtest.sql` o `0003_preregistros.sql`, tocar `supabase/seed.sql`, `package.json` raíz o `.github/`.
- Una categoría intermedia («observación») o un puntaje: solo `aprobada` / `descartada` (RN-28, RN-30).
- Dependencias nuevas.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/clasificacion/clasificar.ts` | crear | `clasificarBacktest`, tipos `FilaClasificable`, `Criterios`, `ResultadoClasificacion` y el formato del motivo |
| `packages/radar-core/src/clasificacion/clasificar.test.ts` | crear | C1–C10 |
| `packages/radar-core/fixtures/clasificacion/filas.json` | crear | `criterios` (= `criteria.yaml`) y 30 filas `{ codigo, fila, esperado: { clasificacion, motivo } }` |
| `packages/radar-core/src/mod.ts` | modificar | exportar `clasificarBacktest` y sus tipos (el archivo lo crea RF-01, bloque 1) |
| `packages/backtest/src/clasificacion-fixture.test.ts` | crear | C11 |
| `supabase/migrations/0004_backtests.sql` | crear | tablas `criterios` y `backtests`, RLS, unicidades, función de trigger `clasificar_backtest()` y trigger `before insert` |
| `supabase/tests/0004_backtests.test.sql` | crear | C12–C15 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta RF). Convenciones de todos los criterios: porcentajes como número (1 = 1 %);
`drawdown_max_pct` y `mc_dd_p95` como magnitud positiva; `peor_anio_pct` y `retorno_neto_pct` con signo; criterios =
objeto con las claves de `criteria.yaml` (RF-02 C7): `diseno.operaciones_min` 300, `diseno.profit_factor_min` 1.3,
`diseno.t_stat_min` 2, `diseno.expectativa_r_min` 0.2, `diseno.expectativa_r_min_larga` 0.35,
`diseno.duracion_larga_dias` 10, `diseno.mc_dd_p95_max_pct` 25, `diseno.mc_pf_p5_min` 1.1,
`diseno.peor_anio_min_pct` -8, `diseno.mayor_ganadora_max_pct` 25, `robustez.pf_mayor_que` 1.15,
`robustez.dd_menor_que_pct` 20, `no_vistos.pf_min` 1.1, `prueba.operaciones_min` 50, `prueba.profit_factor_min` 1.2,
`prueba.dd_max_pct` 18, `prueba.expectativa_r_min` 0.15, `prueba.expectativa_fraccion_diseno_min` 0.5,
`prueba.neto_positivo` true. «Fila diseño base» = `operaciones` 400, `profit_factor` 1.5, `t_stat` 2.5,
`expectativa_r` 0.3, `dias_promedio` 6, `mc_dd_p95` 20, `mc_pf_p5` 1.2, `peor_anio_pct` -5, `mayor_ganadora_pct` 10,
`drawdown_max_pct` 12, `retorno_neto_pct` 40.

*`clasificarBacktest()` (radar-core, Vitest)*
- **C1** · Dado la fila diseño base con `periodo: "diseno"` · Cuando se llama `clasificarBacktest(fila, criterios, { expectativaDisenoR: null })` · Entonces devuelve `{ clasificacion: "aprobada", motivo: [] }`; y con los mismos datos y `periodo` = `gestion`, `veto`, `sesgo` y `portafolio` devuelve lo mismo (los cuatro se juzgan con los criterios `diseno.*` de RN-28)
  · **Verifica:** `packages/radar-core/src/clasificacion/clasificar.test.ts` › «C1 · diseño que cumple todo queda aprobada»
- **C2** · Dado la fila diseño base con un solo valor cambiado, en cada caso: `operaciones` 299, `profit_factor` 1.29, `t_stat` 1.99, `expectativa_r` 0.19, `mc_dd_p95` 25.01, `mc_pf_p5` 1.09, `peor_anio_pct` -8.01, `mayor_ganadora_pct` 25.01 · Cuando se clasifica con `periodo: "diseno"` · Entonces cada caso da `descartada` con un `motivo` de un solo elemento, respectivamente: `diseno.operaciones_min: valor 299, umbral >= 300` · `diseno.profit_factor_min: valor 1.29, umbral >= 1.3` · `diseno.t_stat_min: valor 1.99, umbral >= 2` · `diseno.expectativa_r_min: valor 0.19, umbral >= 0.2` · `diseno.mc_dd_p95_max_pct: valor 25.01, umbral <= 25` · `diseno.mc_pf_p5_min: valor 1.09, umbral >= 1.1` · `diseno.peor_anio_min_pct: valor -8.01, umbral >= -8` · `diseno.mayor_ganadora_max_pct: valor 25.01, umbral <= 25`
  · **Verifica:** `clasificar.test.ts` › «C2 · cada criterio RN-28 que falla aparece con valor y umbral»
- **C3** · Dado la fila diseño base con los valores justo en el umbral (`operaciones` 300, `profit_factor` 1.3, `t_stat` 2, `expectativa_r` 0.2, `mc_dd_p95` 25, `mc_pf_p5` 1.1, `peor_anio_pct` -8, `mayor_ganadora_pct` 25) · Cuando se clasifica con `periodo: "diseno"` · Entonces `aprobada` con `motivo: []` (los mínimos y máximos de RN-28 incluyen el umbral); y la fila diseño base con `profit_factor` 1.1, `t_stat` 1.5 y `mayor_ganadora_pct` 30 da tres motivos en este orden: el de `diseno.profit_factor_min`, el de `diseno.t_stat_min` y el de `diseno.mayor_ganadora_max_pct` (orden fijo = el de la lista de C2, con el de expectativa en su lugar)
  · **Verifica:** `clasificar.test.ts` › «C3 · el umbral cumple y los motivos van en orden fijo»
- **C4** · Dado la fila diseño base con `dias_promedio` 11 y `expectativa_r` 0.3 · Cuando se clasifica con `periodo: "diseno"` · Entonces `descartada` con `motivo` `["diseno.expectativa_r_min_larga: valor 0.3, umbral >= 0.35"]`; con `dias_promedio` 10 da `aprobada`; y con `dias_promedio` `null` también se usa el umbral de 0.35 (RN-28 «≥ 0,35R si la duración media supera 10 días»; supuesto S3)
  · **Verifica:** `clasificar.test.ts` › «C4 · duración media > 10 días exige 0,35R»
- **C5** · Dado una fila con `periodo: "robustez"` · Cuando se clasifica con (a) `profit_factor` 1.16 y `drawdown_max_pct` 19.99, (b) `profit_factor` 1.15 y `drawdown_max_pct` 12, (c) `profit_factor` 1.5 y `drawdown_max_pct` 20 · Entonces (a) `aprobada` con `motivo: []`; (b) `descartada` con `["robustez.pf_mayor_que: valor 1.15, umbral > 1.15"]`; (c) `descartada` con `["robustez.dd_menor_que_pct: valor 20, umbral < 20"]` (RN-28 «PF > 1,15 y DD < 20 %», estrictos); las demás métricas de la fila no se juzgan
  · **Verifica:** `clasificar.test.ts` › «C5 · robustez con PF y DD estrictos»
- **C6** · Dado una fila con `periodo: "no_visto"` · Cuando se clasifica con `profit_factor` 1.1 y con 1.09 · Entonces 1.1 da `aprobada` con `motivo: []` y 1.09 da `descartada` con `["no_vistos.pf_min: valor 1.09, umbral >= 1.1"]`; las demás métricas no se juzgan
  · **Verifica:** `clasificar.test.ts` › «C6 · no vistos con PF ≥ 1,1»
- **C7** · Dado una fila con `periodo: "prueba"`, `operaciones` 60, `profit_factor` 1.3, `drawdown_max_pct` 15, `expectativa_r` 0.2, `retorno_neto_pct` 8 y `contexto.expectativaDisenoR` 0.4 · Cuando se clasifica, y luego con un solo cambio en cada caso: `operaciones` 49, `profit_factor` 1.19, `drawdown_max_pct` 18.01, `expectativa_r` 0.14, `expectativaDisenoR` 0.42, `retorno_neto_pct` 0 · Entonces la fila sin cambios da `aprobada` con `motivo: []` y cada caso da `descartada` con un solo motivo, respectivamente: `prueba.operaciones_min: valor 49, umbral >= 50` · `prueba.profit_factor_min: valor 1.19, umbral >= 1.2` · `prueba.dd_max_pct: valor 18.01, umbral <= 18` · `prueba.expectativa_r_min: valor 0.14, umbral >= 0.15` · `prueba.expectativa_fraccion_diseno_min: valor 0.2, umbral >= 0.21` · `prueba.neto_positivo: valor 0, umbral > 0` (RN-29; el umbral de la fracción es `0.5 × expectativaDisenoR`)
  · **Verifica:** `clasificar.test.ts` › «C7 · fuera de muestra con RN-29»
- **C8** · Dado (a) la fila diseño base con `t_stat` `null`, (b) la fila de C7 con `expectativaDisenoR` `null`, (c) la fila diseño base con criterios donde `diseno.mc_pf_p5_min` es `null` · Cuando se clasifica cada una · Entonces todas dan `descartada` con, respectivamente, `["diseno.t_stat_min: valor null, umbral >= 2"]`, `["prueba.expectativa_fraccion_diseno_min: valor 0.2, umbral >= null"]` y `["diseno.mc_pf_p5_min: valor 1.2, umbral >= null"]` (un valor o un umbral que falta no aprueba: supuesto S2)
  · **Verifica:** `clasificar.test.ts` › «C8 · lo que falta no aprueba»
- **C9** · Dado la fila diseño base con `periodo: "guardian"` · Cuando se clasifica · Entonces `descartada` con `motivo` `["periodo guardian: sin criterios pre-registrados"]` (Fase 3, RN-33; supuesto S5)
  · **Verifica:** `clasificar.test.ts` › «C9 · guardian sin criterios queda descartada»
- **C10** · Dado `packages/radar-core/fixtures/clasificacion/filas.json` · Cuando el test recorre sus filas en orden y clasifica cada una con los `criterios` del fixture y `expectativaDisenoR` = el mayor `expectativa_r` de las filas anteriores del fixture con `periodo: "diseno"` y el mismo `estrategia_id`, `activo_id` (nulo igual a nulo), `timeframe` y `preregistro_id` (o `null` si no hay ninguna; la misma búsqueda que hace el trigger en C13) · Entonces hay exactamente 30 filas con `codigo` distinto y cada resultado es igual (`toEqual`) a su `esperado`; y el fixture cubre, como mínimo: una `aprobada` en cada familia (diseño, robustez, no visto, prueba); cada uno de los 18 criterios de C2 (8), C4 (1), C5 (2), C6 (1) y C7 (6) fallando solo; una fila con valores en el umbral; una con `dias_promedio` > 10; una con una métrica `null`; una `prueba` sin fila de diseño previa; una `guardian`; una en cada periodo `gestion`, `veto`, `sesgo` y `portafolio`; y una con al menos dos motivos (el test cuenta cada caso y falla si falta uno). Ninguna fila trae más de 4 decimales ni un valor con |v| ≥ 1 000 000 (Spec §3.3 RF-11 «30 filas de prueba»)
  · **Verifica:** `clasificar.test.ts` › «C10 · las 30 filas de prueba dan lo esperado»

*Las tres copias atadas (Vitest en `packages/backtest`)*
- **C11** · Dado `packages/backtest/config/criteria.yaml`, el fixture de C10 y `supabase/tests/0004_backtests.test.sql` · Cuando corre el test · Entonces (a) el `criterios` del fixture es igual (`toEqual`) a `criteria.yaml` parseado; (b) el texto del pgTAP contiene el `codigo` de cada una de las 30 filas y, literal, cada cadena de `esperado.motivo` del fixture; (c) ningún archivo de `packages/radar-core/src/clasificacion/` tiene un import de `node:`, `npm:` ni `jsr:` (RT-01)
  · **Verifica:** `packages/backtest/src/clasificacion-fixture.test.ts` › «C11 · fixture, criteria.yaml y pgTAP dicen lo mismo» · y `pnpm deno:check` código 0

*Tablas y trigger (pgTAP, base local: `pnpm supabase test db`)*
- **C12** · Dado la base local con las migraciones y la semilla · Cuando corre el pgTAP · Entonces: existe `public.criterios` con `version` (integer, clave), `contenido` (jsonb, no nulo), `vigente` (boolean, no nulo) y `creado_en` (timestamptz, por defecto `now()`); existe `public.backtests` con `id` (uuid, clave, por defecto aleatorio), `codigo` (text, no nulo, único) y las demás columnas de Spec §6.2 con estos tipos y reglas: `estrategia_id` (no nulo, FK a `estrategias`), `activo_id` (FK a `activos`, nulo = corrida agrupada), `timeframe` (no nulo, solo `1d`/`4h`), `periodo` (no nulo, solo los 9 de §6.2), `variante` y `params_hash` (text, no nulos), `preregistro_id` (no nulo, FK a `preregistros`), `operaciones`, `saltadas_por_tamano` y `racha_perdedora` (integer), las demás métricas de RN-27 listadas en §6.2 (numeric), `clasificacion` (no nulo, solo `aprobada`/`descartada`), `motivo` (text[], no nulo), `criterios_version` (no nulo, FK a `criterios.version`), `csv_url`, `curva_url`, `metrics` (jsonb), `creado_en` (timestamptz, por defecto `now()`); RLS activa en las dos; políticas exactamente `[criterios_leer]` y `[backtests_leer]` (select para `authenticated` con `es_lector()`); `anon` sin `select` y `authenticated` sin `insert`, `update` ni `delete` en ninguna de las dos
  · **Verifica:** `supabase/tests/0004_backtests.test.sql` › «C12 · tablas, RLS y permisos» · y `node scripts/producto/supabase-validar.mjs` código 0 (0004 correlativa, RLS en la misma migración, sin secretos)
- **C13** · Dado una fila de `criterios` (`version` 1, `vigente` true, `contenido` = los `criterios` del fixture), la fila de `preregistros` de prueba que usan las filas del fixture y las 30 filas del fixture insertadas en su orden como service role (cada una con `clasificacion` = `aprobada` y `motivo` = `{}` en el `insert`, para probar que el trigger los pisa) · Cuando se leen de vuelta · Entonces cada fila tiene `clasificacion` y `motivo` iguales a su `esperado` del fixture y `criterios_version` = 1 (Spec §3.3 RF-11: «los dos (TS y SQL) dan lo mismo sobre 30 filas»; para `prueba` la función busca en `backtests` la expectativa de diseño con la regla de C10)
  · **Verifica:** `supabase/tests/0004_backtests.test.sql` › «C13 · el trigger da lo mismo que el fixture en las 30 filas»
- **C14** · Dado `criterios` con la `version` 1 vigente · Cuando (a) se inserta otra fila de `criterios` con `vigente` true, (b) se inserta dos veces una fila de `backtests` con la misma `estrategia_id`, `activo_id` `null`, `timeframe`, `periodo`, `variante` y `params_hash` (y otro `codigo`), (c) se quita la vigencia (`update criterios set vigente = false`) y se inserta una fila nueva en `backtests` · Entonces (a) y (b) fallan con SQLSTATE `23505` (un solo vigente; la unicidad de §6.2 trata `activo_id` nulo como igual, `nulls not distinct`), y (c) falla con SQLSTATE `P0001` sin dejar la fila (nunca una corrida sin clasificar: supuesto S4)
  · **Verifica:** `supabase/tests/0004_backtests.test.sql` › «C14 · unicidades y sin criterios vigentes no inserta» (`throws_ok(..., '23505')`, `throws_ok(..., 'P0001')`)
- **C15** · Dado la migración aplicada · Cuando el pgTAP consulta `pg_proc` y `pg_trigger` · Entonces existe `public.clasificar_backtest()` que devuelve `trigger`, con `proconfig` que contiene `search_path=""`; existe un trigger `before insert` `for each row` en `public.backtests` que la ejecuta; y no hay trigger de `update` en `backtests` que reclasifique (Spec §6.2: «al insertar»)
  · **Verifica:** `supabase/tests/0004_backtests.test.sql` › «C15 · función y trigger al insertar»

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** `0004_backtests.sql` se aplica en `iapro-dev` al llegar a `dev`, en `iapro-qa` al llegar a `qa` y en prd al llegar a `main`, solo por GitHub Actions. Crea tablas vacías y no escribe filas. Sin una fila vigente en `criterios`, todo insert en `backtests` falla (C14 c): si nadie la carga antes de la primera corrida (P1), la subida de RF-12 y la corrida de RF-18 fallan en `dev` (falla segura: no deja corridas sin clasificar). Los tests de Vitest no tocan base; el pgTAP corre en la base local.
- **Riesgo de seguridad:** RLS de solo lectura en las dos tablas; escribe solo el service role (la CLI del workflow). La función del trigger lleva `search_path = ''` y nombres calificados.
- **Nivel esperado: alto.** Lo sube `supabase/migrations/0004_backtests.sql` (`riesgo.reglas_proyecto`, skill `plataforma-datos`). La tanda sale alta igual (`packages/backtest/config/**`, `package.json`, `.github/**` de otros bloques); nunca auto-merge.
- **Orden con RF-12:** esta spec crea `backtests` y `criterios` en el bloque 5 porque el trigger los necesita; RF-12 (bloque 6) los usa y no los vuelve a crear. Si al construir otra RF de los bloques 1–4 ya tomó el número 0004, el constructor usa el siguiente correlativo y lo anota en 03 (`supabase-validar.mjs` exige correlativos).
- **S1** · Cada fila se juzga con sus propias métricas y con los criterios del grupo de su `periodo`: `diseno`, `gestion`, `veto`, `sesgo`, `portafolio` → los 8 de RN-28 medibles en una fila más la regla de duración (C2, C4); `robustez` → RN-28 robustez (C5); `no_visto` → RN-28 no vistos (C6); `prueba` → RN-29 (C7). Lo que exige mirar varias filas a la vez (agrupar 5 activos, «≥ 3 de 5 con PF ≥ 1,0», desplome RN-31, Puerta 1) es de la decisión (RF-16) · Fuente: Spec §6.2 (`clasificacion` es columna de cada fila de `backtests`), §5.4 RN-26, §5.5; issue §Respuestas (supuesto conservador). Ver P2.
- **S2** · Un valor `null` (métrica o umbral) no cumple: la fila queda `descartada` y el motivo lo muestra como `null` · Fuente: issue §Respuestas («el supuesto más conservador»); RN-28 «Todos deben cumplirse».
- **S3** · La regla de 0,35R se aplica cuando `dias_promedio` > 10 (o es `null`), sin mirar si son largos ni si el instrumento es CFD (la fila no trae ese dato); es más estricta que RN-28 para cortos y para cripto spot · Fuente: RN-28; issue §Respuestas. Ver P3.
- **S4** · Sin `criterios` vigente el trigger rechaza el insert (`P0001`) en vez de dejar la fila sin clasificar · Fuente: Spec §6.2 («usa el vigente al insertar»; `clasificacion` solo admite dos valores).
- **S5** · `guardian` (Fase 3) no tiene criterios en `criteria.yaml`: queda `descartada` con motivo fijo · Fuente: Spec §5.4 (bloque guardian «Fase 3, después del mes 4»), RN-33; RF-02 C7 (sin claves de guardián).
- **S6** · La expectativa de diseño para RN-29 («no menor a la mitad de la del diseño») es el mayor `expectativa_r` entre las corridas `diseno` del mismo `estrategia_id`, `activo_id`, `timeframe` y `preregistro_id` (la más exigente); sin ninguna, el criterio no se cumple · Fuente: RN-29; issue §Respuestas. Ver P4.
- **S7** · Números del motivo: TS `String(n)` y SQL `trim_scale(n)::text` dan el mismo texto para valores de ≤ 4 decimales y |v| < 1 000 000 (por eso C10 los limita); el umbral de la fracción es `0.5 × E`, exacto en binario · Fuente: Postgres 17 (`supabase/config.toml:49`, `major_version = 17`) trae `trim_scale`.
- **S8** · `activo_id` nulo = corrida agrupada (bloque `gestion` «agrupado», `portafolio` «1 por estrategia») y la unicidad de §6.2 usa `nulls not distinct` para que la idempotencia de RF-12 valga también para ellas · Fuente: Spec §5.4 RN-26, §6.2, RNF-03; Postgres 17.
- **S9** · El pgTAP necesita la base local (`pnpm supabase start`, Docker); si la nube no la tiene, C12–C15 quedan «NO VERIFICABLE» en el gate y el auditor revisa el SQL, corre `supabase-validar.mjs` y C11 (que ata el pgTAP al fixture) · Fuente: skill `plataforma-datos` §Nunca en tests; referencia §Dónde se compila.

## 7. Preguntas abiertas
- P1 · ¿Quién escribe la fila de `criterios` desde `criteria.yaml` en `iapro-dev` antes de la primera corrida (¿`pnpm backtest subir`, como hace con `activos`, o el paso de firma de RF-18?)? Sin ella ningún insert en `backtests` pasa (S4) · **Bloquea:** no (para RF-11; lo deben tomar RF-12 o RF-18 de esta tanda) · **Se resuelve con:** Spec §6.2 filas `criterios` y `activos`, §3.3 RF-12 y RF-18
- P2 · ¿La clasificación de una corrida de un solo activo usa los mínimos de RN-28 pensados para el agregado («operaciones agrupadas ≥ 300»)? Con S1 casi toda corrida de un activo en el bloque `base` saldrá `descartada` por operaciones, aunque la estrategia agrupada apruebe; la decisión que cuenta sigue siendo la de RF-16 · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-28 y §6.2 `backtests.clasificacion`
- P3 · RN-28 pide 0,35R «si la duración media supera 10 días en CFD largos»: la fila no dice si son largos ni CFD; S3 lo aplica a todas · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-28
- P4 · RN-29 «no menor a la mitad de la del diseño»: ¿la expectativa de qué corrida de diseño (variante base o la de gestión elegida; por activo o agrupada)? S6 toma la mayor del mismo activo y timeframe · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-29, §5.4 RN-26

## 8. Fuera de la Spec
- Nada: el issue pide RF-11 tal como está en la Spec §3.3; el texto exacto del motivo (`<ruta>: valor <v>, umbral <op> <u>`) lo fija esta spec a partir de «con su valor y su umbral» y de las claves de `criteria.yaml`, y los huecos de interpretación van a §7 y a los pendientes del PR.
