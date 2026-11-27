# Spec · bloque 4/9 · estrategias E1, E2, E3 y estadística (tarea 7)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-08 · C1». -->

- **Bloque:** 4/9 · **RF:** RF-08, RF-09 · **Base:** no

---

<!-- 01-spec-RF-08.md -->
# Spec · tarea 7 · RF-08 Estadística (bloque 4 de la tanda)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 · **Bloque:** 4 (estrategias y estadística) con RF-09

## 1. Objetivo
Construir en `packages/radar-core/src/estadistica/` las funciones puras que convierten la lista de operaciones cerradas
de una corrida en las métricas de RN-27: profit factor, retorno, drawdown, acierto, expectativa en R, t-stat, peor año,
Monte Carlo DD P95 por permutación y PF P5 por bootstrap, con semilla fija. Son las cifras con las que RF-11 clasifica y
RF-13 informa; se comprueban contra una hoja de valores congelada y dan lo mismo en Node y en Deno.

## 2. Contexto (fuentes)
- Spec §3.3 **RF-08** (requisito y «Listo cuando»: hoja congelada en fixtures con ≤ 1e-9 de diferencia; misma semilla,
  mismo Monte Carlo en Node y en Deno) · Spec §3.4 bloque 4 · Spec §3.5 (la Tanda 2 importa la estadística).
- Spec §5.4 **RN-27** (lista de métricas por corrida) · §5.4 **RN-26** bloque `portafolio` («Monte Carlo 1.000
  remuestreos») · §5.5 **RN-28** (t-stat ≥ 2, MC DD P95 ≤ 25 %, MC PF P5 ≥ 1,1, peor año ≥ −8 %, mayor ganadora ≤ 25 %
  del neto: los usa RF-11) · §5.8 «Elegir el mejor de muchos» y «Una operación explica el 40 %».
- Spec §6.2 tabla `backtests` (nombres de las columnas de métricas: `operaciones`, `saltadas_por_tamano`,
  `profit_factor`, `retorno_neto_pct`, `drawdown_max_pct`, `acierto_pct`, `ratio_promedio`, `expectativa_r`, `t_stat`,
  `peor_anio_pct`, `mayor_ganadora_pct`, `racha_perdedora`, `costo_promedio_r`, `dias_promedio`, `mc_dd_p95`,
  `mc_pf_p5`, y `metrics jsonb` para el resto).
- Spec §10 **RNF-02** (determinismo, Monte Carlo con semilla fija, pruebas repetidas en Node y Deno) · **RNF-08**
  (semilla fija) · Spec §11 **RT-01** (`radar-core` sin `node:*`/`npm:*`/`jsr:*`, imports relativos `.ts`, `deno check`
  sobre `src/mod.ts`) · Spec §2.3 **DE-02** y **DE-12** (TypeScript; tests con fixtures, sin red) · ADR-002.
- Hermanas en esta tanda: spec de **RF-01** (crea `packages/radar-core`, `src/mod.ts`, el `tsconfig` que incluye los
  JSON de `fixtures/`, y `deno` como devDependency de la raíz, su S2) · spec de **RF-02** C5 (`params.yaml` trae
  `estadistica.semilla` 20261113 y `estadistica.remuestreos` 1000) · spec de **RF-05** (la operación del motor: R neto,
  costos, financiación, 1R en USD; motivos de salto `riesgo_fuera_de_rango` y `margen`, sus C12 y C13; su §2 lista los
  campos que lee RF-08) · spec de **RF-10** (escribe en `metrics.json` las claves de §6.2 que devuelve esta RF) · spec de
  **RF-11** (convención: `drawdown_max_pct` y `mc_dd_p95` como magnitud positiva; `peor_anio_pct` con signo) · spec de
  **RF-12** C8 (`retorno_por_anio` con años como texto, `{ "2005": 3.1 }`).
- Respuestas del issue: «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que no cambia
  ninguna regla de trading) y déjalo en los pendientes del PR».
- Mapa de la Spec: RF-08 y RN-27 sin ⚠. Fuente del requisito en esta tanda con llave: la Spec (el plan
  `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` dice «Norma: la Spec … si algo choca, manda la Spec»).
- `factory.config.json` → `riesgo.reglas_proyecto`: `src/estadistica/**` no figura (sí `src/motor/**` y
  `src/estrategias/**`). Skills: `stack-app` §Paquetes y §Tests y gate; `reglas-proyecto` §Decisiones (§1.5).
- Código actual (FA-48): `packages/` no existe en la rama; nada de RF-08 está hecho. `radar-core` y `src/mod.ts` los crea
  RF-01 en el bloque 1.

## 3. Alcance
**SÍ**
- Tipos de entrada en `tipos.ts`: operación cerrada con `llenado` y `salida` (instantes UTC), `resultado_usd` (neto de
  costos y financiación), `r_neto`, `costos_usd`, `financiacion_usd`, `riesgo_usd` (1R en USD); lista de saltadas con su
  `motivo`; opciones `capital_inicial`, `semilla`, `remuestreos` (obligatorias: sus valores vienen de `params.yaml`,
  RF-02; `radar-core` no lee archivos).
- `crearAzar(semilla)`: generador mulberry32 (S1) que devuelve una función sin argumentos con valores en [0, 1).
- `percentil(valores, p)`: interpolación lineal de hoja de cálculo (PERCENTIL.INC, en inglés PERCENTILE.INC; S2).
- `calcularMetricas(operaciones, saltadas, opciones)`: un objeto con las claves de §6.2 nombradas en §2 más
  `retorno_por_anio` (año UTC de salida como texto de 4 cifras, p. ej. `"2024"` → %), `costo_promedio_r_spread` y
  `costo_promedio_r_financiacion`, con las definiciones de S3–S8. Las operaciones se procesan en el orden recibido (S3).
- Monte Carlo DD P95 por permutación (Fisher–Yates) y PF P5 por bootstrap con reemplazo, `remuestreos` veces cada uno,
  con la semilla recibida (S9).
- Cifra no definida → `null` (S8).
- Hoja congelada `packages/radar-core/fixtures/estadistica/hoja.json` (operaciones inventadas y valores esperados) y su
  generador independiente `scripts/producto/referencia-estadistica.mjs`, con modo `--verificar` (S10).
- Paridad Node–Deno: `packages/radar-core/fixtures/estadistica/paridad.json` con las cifras del Monte Carlo de la hoja
  tal como las da `radar-core`, comprobadas igual (`===`) desde Vitest (Node) y desde un script de Deno (S11).
- Exportar `crearAzar`, `percentil` y `calcularMetricas` desde `packages/radar-core/src/mod.ts`.

**NO**
- Estrategias E1, E2, E3 (→ #7 RF-09, mismo bloque 4 · Spec §3.3 RF-09 · issue.md:15).
- Producir las operaciones (llenados, salidas, costos, tamaño): lo entrega el motor (→ #7 RF-05 · Spec §3.3 RF-05;
  su spec deja «métricas, Monte Carlo y estadística» a RF-08). Ordenar operaciones o recalcular `r_neto` aquí.
- Correr la matriz, escribir `results/<run_id>/metrics.json` y la curva de portafolio del bloque `portafolio` (→ #7 RF-10
  · Spec §3.3 RF-10 · issue.md:15).
- Comparar las métricas con `criteria.yaml` o decidir `aprobada`/`descartada` (→ #7 RF-11 · Spec §3.3 RF-11 ·
  issue.md:15). El informe (→ #7 RF-13 · issue.md:15) y la fila de `backtests` (→ #7 RF-12 · issue.md:15).
- Leer `params.yaml` o fijar la semilla o los remuestreos dentro de `radar-core` (los pasa quien llama; → #7 RF-02).
- Leer archivos, red, `process.env` o la hora del sistema desde `src/estadistica/` (RT-01, RNF-02); `Math.random`.
- Ninguna dependencia nueva (ni de estadística ni de azar). No tocar `packages/radar-core/src/motor/**`,
  `src/estrategias/**`, `packages/backtest/**`, `supabase/**`, `apps/**`, `package.json` ni `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/estadistica/tipos.ts` | crear | operación cerrada, saltada, opciones y objeto de métricas |
| `packages/radar-core/src/estadistica/azar.ts` | crear | `crearAzar` (mulberry32, S1) |
| `packages/radar-core/src/estadistica/azar.test.ts` | crear | C6 |
| `packages/radar-core/src/estadistica/percentil.ts` | crear | `percentil` (PERCENTIL.INC, S2) |
| `packages/radar-core/src/estadistica/percentil.test.ts` | crear | C7 |
| `packages/radar-core/src/estadistica/metricas.ts` | crear | `calcularMetricas`: métricas de S3–S8 |
| `packages/radar-core/src/estadistica/metricas.test.ts` | crear | C1–C5 |
| `packages/radar-core/src/estadistica/montecarlo.ts` | crear | DD P95 por permutación y PF P5 por bootstrap (S9) |
| `packages/radar-core/src/estadistica/montecarlo.test.ts` | crear | C8, C9, C12 |
| `packages/radar-core/src/estadistica/hoja.test.ts` | crear | C10 |
| `packages/radar-core/fixtures/estadistica/hoja.json` | crear | hoja congelada: opciones, ≥ 60 operaciones inventadas, saltadas, `azar_primeros` y `esperado` |
| `packages/radar-core/fixtures/estadistica/paridad.json` | crear | `mc_dd_p95`, `mc_pf_p5` y `azar_primeros` de la hoja según `radar-core` |
| `scripts/producto/referencia-estadistica.mjs` | crear | generador independiente de `hoja.json` (Node, sin dependencias); `--verificar` |
| `scripts/producto/montecarlo-paridad.ts` | crear | script de Deno: compara con `paridad.json` y escribe `paridad montecarlo: OK` |
| `packages/radar-core/src/mod.ts` | modificar | exportar `crearAzar`, `percentil`, `calcularMetricas` (el archivo lo crea RF-01) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

Convenciones: cifras inventadas; tolerancia absoluta 1e-9 en toda cifra (RF-08); porcentajes como número (1 = 1 %).
**Ejemplo A** (capital inicial 5.000 USD, `riesgo_usd` 50 y `costos_usd` 5 en todas, en este orden):

| # | llenado (UTC) | salida (UTC) | resultado_usd | r_neto | financiacion_usd |
|---|---|---|---:|---:|---:|
| 1 | 2024-01-02 22:00 | 2024-01-05 22:00 | 100 | 2 | 2,5 |
| 2 | 2024-03-04 22:00 | 2024-03-05 22:00 | −50 | −1 | 0 |
| 3 | 2024-06-03 22:00 | 2024-06-04 22:00 | −50 | −1 | 0 |
| 4 | 2024-09-02 22:00 | 2024-09-03 22:00 | −50 | −1 | 0 |
| 5 | 2025-02-03 22:00 | 2025-02-13 22:00 | 150 | 3 | 5 |
| 6 | 2025-05-05 22:00 | 2025-05-09 22:00 | 100 | 2 | 0 |

**Del cambio**

*Métricas por corrida (RN-27, RF-08)*
- **C1** · Dado el Ejemplo A y saltadas vacías · Cuando se llama `calcularMetricas` · Entonces `operaciones` = 6,
  `profit_factor` = 350 ÷ 150 = 2,333333333…, `retorno_neto_pct` = 4, `acierto_pct` = 50, `ratio_promedio` =
  (350 ÷ 3) ÷ 50 = 2,333333333…, `expectativa_r` = 4 ÷ 6 = 0,666666666… y `mayor_ganadora_pct` = 150 ÷ 200 × 100 = 75
  · **Verifica:** `packages/radar-core/src/estadistica/metricas.test.ts` › «C1 · profit factor, retorno, acierto, ratio, expectativa y mayor ganadora»
- **C2** · Dado el Ejemplo A · Cuando se llama `calcularMetricas` · Entonces `t_stat` = (2/3) ÷ (√(52/15) ÷ √6) ≈
  0,877058 (desvío muestral, n − 1; S4) y difiere en más de 0,01 de (2/3) ÷ (√(26/9) ÷ √6) ≈ 0,960769 (desvío poblacional)
  · **Verifica:** `packages/radar-core/src/estadistica/metricas.test.ts` › «C2 · t-stat con desvío muestral»
- **C3** · Dado el Ejemplo A · Cuando se llama `calcularMetricas` · Entonces `drawdown_max_pct` = 150 ÷ 5.100 × 100 =
  2,941176470…, `racha_perdedora` = 3, `retorno_por_anio` = { "2024": −1, "2025": 250 ÷ 4.950 × 100 = 5,050505050… }
  (solo esas dos claves) y `peor_anio_pct` = −1 (S5, S6)
  · **Verifica:** `packages/radar-core/src/estadistica/metricas.test.ts` › «C3 · drawdown, racha y retorno por año»
- **C4** · Dado el Ejemplo A y saltadas con motivos `riesgo_fuera_de_rango`, `margen` y `cluster_risk_on` · Cuando se
  llama `calcularMetricas` · Entonces `costo_promedio_r_spread` = 0,1, `costo_promedio_r_financiacion` = 0,025,
  `costo_promedio_r` = 0,125, `dias_promedio` = 20 ÷ 6 = 3,333333333… y `saltadas_por_tamano` = 2 (S7)
  · **Verifica:** `packages/radar-core/src/estadistica/metricas.test.ts` › «C4 · costo en R, días y saltadas por tamaño»
- **C5** · Dado saltadas vacías, capital 5.000 y, por separado: (a) ninguna operación; (b) dos operaciones +100 y +50;
  (c) tres operaciones −50, 0, −50; (d) tres operaciones +50 con `r_neto` 1; (e) dos operaciones −50 y +30 · Cuando se
  llama `calcularMetricas` · Entonces (a) `operaciones` 0, `saltadas_por_tamano` 0, `retorno_neto_pct` 0,
  `drawdown_max_pct` 0, `racha_perdedora` 0, `retorno_por_anio` {} y todas las demás cifras `null`; (b) `profit_factor`
  y `ratio_promedio` `null`, `mayor_ganadora_pct` 66,666666666…; (c) `acierto_pct` 0, `profit_factor` 0,
  `ratio_promedio` `null` y `racha_perdedora` 1 (el 0 corta la racha); (d) `t_stat` `null`; (e) `mayor_ganadora_pct`
  `null` (S6, S8)
  · **Verifica:** `packages/radar-core/src/estadistica/metricas.test.ts` › «C5 · casos sin cifra definida»

*Azar con semilla y percentil (RF-08, RNF-02)*
- **C6** · Dado `crearAzar(20261113)` creado dos veces y `crearAzar(20261114)` · Cuando se piden 1.000 valores a cada uno
  · Entonces las dos secuencias con 20261113 son iguales valor a valor (`===`), todos los valores están en [0, 1), el
  primer valor con 20261114 es distinto del primero con 20261113 y los 5 primeros con 20261113 son iguales a
  `hoja.json › azar_primeros` con diferencia ≤ 1e-9 (S1)
  · **Verifica:** `packages/radar-core/src/estadistica/azar.test.ts` › «C6 · mulberry32 con semilla fija»
- **C7** · Dado los valores 1, 2, …, 1.000 (desordenados) y, aparte, [3, 1, 2] · Cuando se llama `percentil` con p 0,95 y
  0,05, y con p 0,5 sobre [3, 1, 2] · Entonces devuelve 950,05, 50,95 y 2 (S2)
  · **Verifica:** `packages/radar-core/src/estadistica/percentil.test.ts` › «C7 · PERCENTIL.INC»

*Monte Carlo (RF-08, RN-27, RN-26 «1.000 remuestreos»)*
- **C8** · Dado capital 5.000, semilla 20261113, 1.000 remuestreos y, por separado, 10 operaciones de −50 y 20
  operaciones de +10 · Cuando se llama `calcularMetricas` · Entonces con las 10 pérdidas `mc_dd_p95` = 10 y `mc_pf_p5` = 0;
  con las 20 ganancias `mc_dd_p95` = 0 y `mc_pf_p5` `null` (S8, S9)
  · **Verifica:** `packages/radar-core/src/estadistica/montecarlo.test.ts` › «C8 · Monte Carlo con resultado conocido»
- **C9** · Dado las operaciones y opciones de `hoja.json` · Cuando se llama `calcularMetricas` dos veces con semilla
  20261113 y una vez con 20261114 · Entonces las dos primeras dan `mc_dd_p95` y `mc_pf_p5` iguales (`===`) y la tercera
  difiere en al menos uno de los dos; y el arreglo de operaciones recibido no cambió de orden ni de contenido
  · **Verifica:** `packages/radar-core/src/estadistica/montecarlo.test.ts` › «C9 · misma semilla, mismo resultado»

*Hoja congelada (RF-08 «Listo cuando»)*
- **C10** · Dado `packages/radar-core/fixtures/estadistica/hoja.json` con ≥ 60 operaciones inventadas, salidas en ≥ 3
  años UTC distintos, al menos una con `resultado_usd` 0, ganadoras y perdedoras, y saltadas con ≥ 1 `riesgo_fuera_de_rango`,
  ≥ 1 `margen` y ≥ 1 de otro motivo · Cuando `hoja.test.ts` llama `calcularMetricas` con sus opciones · Entonces
  `esperado` trae todas las claves que devuelve `calcularMetricas` (incluidas `mc_dd_p95`, `mc_pf_p5` y cada año de
  `retorno_por_anio`) y cada una difiere ≤ 1e-9 del valor calculado (`null` solo igual a `null`); y el test falla si la
  hoja no cumple las condiciones del Dado
  · **Verifica:** `packages/radar-core/src/estadistica/hoja.test.ts` › «C10 · valores contra la hoja congelada»
- **C11** · Dado el repo con `hoja.json` · Cuando se corre `node scripts/producto/referencia-estadistica.mjs --verificar`
  y `grep -nE "radar-core/src|from ['\"](npm|jsr):" scripts/producto/referencia-estadistica.mjs` · Entonces el primero
  sale con código 0 (la hoja del repo es la que produce el generador) y el grep no imprime nada (código 1): el generador
  no importa `radar-core` ni dependencias (S10)
  · **Verifica:** los dos comandos (no son vitest: miden la independencia de la referencia)

*Paridad Node–Deno (RF-08 «Listo cuando», RNF-02)*
- **C12** · Dado `packages/radar-core/fixtures/estadistica/paridad.json` · Cuando Vitest (Node) calcula con la hoja
  `mc_dd_p95`, `mc_pf_p5` y los 5 primeros valores de `crearAzar(20261113)` · Entonces los siete valores son iguales
  (`===`) a los de `paridad.json`
  · **Verifica:** `packages/radar-core/src/estadistica/montecarlo.test.ts` › «C12 · paridad en Node»
- **C13** · Dado el mismo `paridad.json` y `hoja.json` · Cuando se corre `pnpm exec deno run scripts/producto/montecarlo-paridad.ts`
  (sin permisos: el script solo importa `packages/radar-core/src/mod.ts` y los dos JSON, y calcula los mismos siete
  valores de C12) · Entonces imprime `paridad montecarlo: OK` y sale con código 0, lo que exige que los siete valores sean
  iguales (`===`) a los de `paridad.json` (S11)
  · **Verifica:** el comando (no es vitest: corre en Deno)

*Pureza (RT-01, RNF-02)*
- **C14** · Dado el código construido · Cuando se corre `grep -rnE --include=*.ts --exclude=*.test.ts --exclude-dir=.fabrica "Date\.now|Math\.random|new Date\(\)|process\.env|from ['\"](node|npm|jsr):" packages/radar-core/src/estadistica`
  y luego `pnpm deno:check` · Entonces el grep no imprime ninguna línea (código 1) y `pnpm deno:check` sale con código 0
  · **Verifica:** los dos comandos (miden importaciones y el chequeo de Deno sobre `src/mod.ts`; el grep abarca solo
  `packages/radar-core/src/estadistica` y excluye los informes de la tarea por FA-137)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. RF-08 no escribe en Supabase ni en n8n: código puro y fixtures en el repo.
- **Riesgo de seguridad:** ninguno propio (sin red, sin secretos, sin `process.env`: C14).
- **Nivel esperado:** **bajo** en este bloque por sí solo (`src/estadistica/**` y `scripts/producto/**` no están en el
  contrato alto ni en `riesgo.reglas_proyecto`). Subiría a medio si las líneas de código superan
  `frenos.limite_lineas_riesgo` (400; las de los `*.test.ts` no cuentan; las de `hoja.json` y `paridad.json` sí podrían) y
  a alto si el constructor tocara `package.json` o `packages/backtest/config/**` (prohibido en §3). La tanda completa
  queda **alta** por otros bloques (`package.json`, `packages/backtest/config/**`, `supabase/migrations/**`, `.github/**`).
- **Comandos de C11, C13 y C14:** no se pudieron correr al escribir la spec (`packages/radar-core/` no existe: lo crea
  RF-01 en el bloque 1). C13 depende de que `pnpm exec deno` exista tras RF-01 (su S2); si el runner no trae el binario,
  C13 queda NO VERIFICABLE y va a los pendientes del PR, sin rebajarlo a aviso. El `--exclude-dir` de C14 va porque la
  carpeta del grep aún no existe y el validador de ceguera (FA-137) la trata como búsqueda sobre todo el repo.
- **Supuestos** (todos van a los pendientes del PR, según la Respuesta «Si algo de la Spec no alcanza…»):
  - S1 · La Spec pide semilla fija `20261113` pero no nombra el generador. Se usa mulberry32 (aritmética entera de 32 bits,
    igual en Node y Deno): `a = semilla >>> 0`; cada valor: `a = (a + 0x6D2B79F5) >>> 0; t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296`. Ver P1.
  - S2 · Percentil = interpolación lineal de hoja de cálculo (PERCENTIL.INC): ordenar ascendente x[0..m−1],
    h = (m − 1) × p, x[⌊h⌋] + (h − ⌊h⌋) × (x[⌊h⌋+1] − x[⌊h⌋]). La Spec no fija el método; este es el de la «hoja de cálculo»
    que nombra RF-08.
  - S3 · Las operaciones llegan ordenadas por salida (el motor recorre el calendario, RF-05) y se procesan en ese orden.
    Ganadora = `resultado_usd` > 0; perdedora = < 0; 0 no es ninguna. `profit_factor` = Σ ganadoras ÷ |Σ perdedoras| en
    USD; `retorno_neto_pct` = Σ `resultado_usd` ÷ capital inicial × 100; `acierto_pct` = ganadoras ÷ operaciones × 100;
    `ratio_promedio` = promedio USD de ganadoras ÷ |promedio USD de perdedoras|; `expectativa_r` = promedio de `r_neto`;
    `mayor_ganadora_pct` = mayor `resultado_usd` ÷ Σ `resultado_usd` × 100. Lo que RN-27 dice «en R» va en R; lo demás en
    USD de la cuenta. Ver P2.
  - S4 · `t_stat` = `expectativa_r` ÷ (desvío muestral de `r_neto` (n − 1) ÷ √n). Conservador: da un t menor que con el
    desvío poblacional, así que no facilita pasar t ≥ 2 (RN-28). La Spec dice «desvío» sin decir cuál. Ver P3.
  - S5 · `drawdown_max_pct` = máximo de (pico − capital) ÷ pico × 100 sobre el capital cerrado tras cada operación, desde el
    capital inicial (el mismo capital cerrado que usa la escalera de RF-05, su S7), como magnitud positiva (convención de
    la spec de RF-11). Retorno de un año = Σ `resultado_usd` de las salidas de ese año UTC ÷ capital cerrado al inicio de
    ese año × 100; solo años con al menos una salida; la clave es el año como texto de 4 cifras (como en la spec de RF-12
    C8); `peor_anio_pct` = el menor, con signo.
  - S6 · `racha_perdedora` = mayor número de perdedoras seguidas en el orden de salida; una operación con resultado 0 la corta.
  - S7 · `costo_promedio_r_spread` = promedio de `costos_usd` ÷ `riesgo_usd`; `costo_promedio_r_financiacion` = promedio de
    `financiacion_usd` ÷ `riesgo_usd`; `costo_promedio_r` (columna de §6.2) = su suma (RN-27: «costo promedio por operación
    en R (spread, financiación)»). `dias_promedio` = promedio de (salida − llenado) en días de 86.400 s (con decimales en
    4h). `saltadas_por_tamano` = saltadas con motivo `riesgo_fuera_de_rango` o `margen` (RN-03; motivos de RF-05 C12 y C13).
  - S8 · Una cifra sin definición matemática vale `null` (sin operaciones; PF y ratio sin perdedoras o sin ganadoras;
    t-stat con n < 2 o desvío 0; mayor ganadora con neto ≤ 0; un remuestreo de bootstrap sin perdedoras cuenta como +∞
    en el orden y, si el P5 toca un +∞, `mc_pf_p5` = `null`). `null` y no `Infinity` porque `metrics.json` (RF-10) es
    JSON. Conservador: un `null` nunca cumple un mínimo de RN-28 (lo aplica RF-11). Ver P4.
  - S9 · Monte Carlo DD P95: `remuestreos` permutaciones de `resultado_usd` con Fisher–Yates (para i de n−1 a 1:
    j = ⌊azar() × (i + 1)⌋, intercambiar i y j), cada una sobre una copia que parte del orden recibido y con un único
    generador `crearAzar(semilla)` para todas; DD de cada permutación con la regla de S5; `mc_dd_p95` = percentil 0,95 (S2).
    PF P5: `remuestreos` muestras de n con reemplazo (índice = ⌊azar() × n⌋), con otro generador `crearAzar(semilla)`
    propio; PF de cada muestra con S3; `mc_pf_p5` = percentil 0,05. Así cada cifra se reproduce sola.
  - S10 · No hay programa de hoja de cálculo en la nube de la fábrica: la «hoja de cálculo congelada en fixtures» es
    `hoja.json`, producida por un generador escrito aparte de `radar-core` que usa solo las fórmulas de hoja de cálculo
    (PROMEDIO, DESVEST.M, RAIZ, PERCENTIL.INC, SUMA) y las reglas S1–S9; las operaciones son inventadas, con semilla fija
    del propio generador. Mismo patrón que RF-01 (`scripts/producto/referencia-indicadores.mjs`). Ver P5.
  - S11 · La paridad se prueba contra un archivo congelado: Node (Vitest, C12) y Deno (C13) comparan con `===` los mismos
    valores de `paridad.json`; si los dos calzan, Node y Deno dan lo mismo. `paridad.json` se escribe una vez con la salida
    de `radar-core` en Node; su exactitud la cubre C10 contra la hoja independiente.

## 7. Preguntas abiertas
Todas con supuesto y sin bloquear (Respuesta del issue: «toma el supuesto más conservador… y déjalo en los pendientes
del PR»). Son para Sergio en la lista de pendientes del PR.
- P1 · ¿Algún generador de azar en particular para el Monte Carlo, o vale mulberry32 con la semilla 20261113? ·
  **Bloquea:** no (S1) · **Se resuelve con:** Spec §3.3 RF-08 · RNF-02
- P2 · El profit factor, el ratio ganancia/pérdida y la mayor ganadora, ¿se miden en USD de la cuenta (con la escalera,
  las operaciones pesan distinto) o en R? · **Bloquea:** no (S3) · **Se resuelve con:** Spec §5.4 RN-27 · §5.5 RN-28
- P3 · El «desvío» del t-stat, ¿muestral (n − 1) o poblacional? · **Bloquea:** no (S4) · **Se resuelve con:** Spec §3.3
  RF-08 · §5.5 RN-28
- P4 (para RF-11) · Una cifra sin definición (`null`: PF sin perdedoras, mayor ganadora con neto ≤ 0), ¿cuenta como
  criterio no cumplido? · **Bloquea:** no (S8) · **Se resuelve con:** Spec §5.5 RN-28 · spec de RF-11
- P5 · ¿La «hoja de cálculo congelada» puede ser un JSON producido por un generador independiente, o Sergio quiere además
  un archivo de hoja de cálculo para abrirlo? · **Bloquea:** no (S10) · **Se resuelve con:** Spec §3.3 RF-08

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-08 tal como está en la Spec §3.3. `retorno_por_anio`,
  `costo_promedio_r_spread` y `costo_promedio_r_financiacion` no son columnas de §6.2 pero sí métricas de RN-27; van en el
  objeto de métricas (y en `metrics jsonb`, RF-12). El generador de azar (S1) y el método de percentil (S2) no están en la
  Spec y se fijan solo para que el resultado sea reproducible (RNF-02); no son reglas de trading nuevas.

---

<!-- 01-spec-RF-09.md -->
# Spec · tarea 7 · RF-09 · Estrategias E1, E2 y E3 (bloque 4 de la tanda)

Estado: LISTA

- **Interfaz:** IF-01 (núcleo `radar-core`) · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 · **Tanda:** con llave `radar-tanda1-20261125`, bloque 4 (estrategias y estadística) junto con RF-08

## 1. Objetivo
`radar-core` gana las tres estrategias de la Spec: E1, E2 y E3. Son funciones puras que reciben velas cerradas y
devuelven señales (dirección, nivel de entrada, stop, objetivo), con los parámetros de `params.yaml` y nunca por activo.
Son las reglas que el backtest prueba y que después el radar va a operar sin cambios (Spec §1.5 reglas 2 y 3): la señal
la decide este código determinista. Las comprueban casos construidos con resultado conocido.

## 2. Contexto (fuentes)
- Spec §3.3 **RF-09**: requisito y «Listo cuando» (los casos construidos de RF-05 de cada estrategia; E2 sin ninguna
  lectura de volumen, comprobado con grep; E3 sin salida EMA50) · Spec §3.4 bloque 4.
- Spec §5.2 **RN-20** (E1), **RN-21** (E2), **RN-22** (E3), **RN-23** (lo que ninguna estrategia hace).
- Spec §5.1 **RN-06** (entrada: buy-stop o sell-stop en el máximo o mínimo del tramo ± 0,1 ATR) · **RN-07** (stop
  inicial: el más amplio entre el tramo y 1,5 × ATR(14); tope de 2,5 % del precio en índices y oro y de 1,2 % en
  EUR/USD, y si lo supera no se opera) · **RN-08** (objetivo 2R; en E3, la media de Bollinger con ≥ 1,0R) · **RN-11**
  (salida contra la EMA50 en E1 y E2, no en E3) · **RN-18** (indicadores con semilla Pine, los de RF-01).
- Spec §5.8 «Mirar el futuro»: la señal sale de la vela cerrada, el timeframe superior va desplazado una vela y hay un
  test de propiedad · Spec §10 **RNF-02** (determinismo) · Spec §11 **RT-01** (`radar-core` sin `node:*`, `npm:*` ni
  `jsr:*`, con imports relativos `.ts` y `deno check` sobre `src/mod.ts`) · Spec §2.3 **DE-02** y **DE-12** (TypeScript;
  tests con fixtures y sin red) · ADR-002.
- Respuestas del issue: «Motor (RF-05, RF-09)»: casos construidos con resultado conocido, escritos a mano en el fixture,
  sin que nadie revise gráficos. Y la última: «Si algo de la Spec no alcanza para decidir, toma el supuesto más
  conservador (el que no cambia ninguna regla de trading) y déjalo en los pendientes del PR». De ahí salen S1 a S13.
- En esta tanda con llave la fuente del requisito es la Spec. El plan `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md`,
  fila RF-09, no agrega criterios propios y dice que, si algo choca, manda la Spec.
- Specs hermanas de #7 que dejan trabajo a RF-09 o fijan formas que RF-09 usa:
  - `01-spec-RF-05.md` §3 NO: las reglas de la señal de E1, E2 y E3, el tope de stop RN-07 y la comprobación de que las
    velas de cada caso disparan su señal. Su S1 deja a RF-09 completar velas previas de calentamiento sin cambiar el
    resultado esperado. Su §3 SÍ define en `motor/tipos.ts` la `Vela` (`tiempoCierreUtc`, `open`, `high`, `low`,
    `close`, `cierreDiario`), la señal «con la forma de RF-09» y un `Instrumento` del motor (`clase`, `costo`, tasas…)
    sin tope de stop. Sus casos los corren C29 y C30 de `motor/casos.test.ts`.
  - `01-spec-RF-06.md` §3 NO: el objetivo de E3 en la media de Bollinger y la salida de E3 por 15 velas. Su
    `gestionarPosicion(e)` recibe `variante`, `estrategia`, `direccion`, `entrada`, `stopInicial`, `objetivo`, `velas`
    (`{ ts, open, high, low, close }`), `ema50`, `atr14`, `swapAcumuladoPrecio` y `costoIdaVueltaPrecio` (su §3 SÍ), y
    pide a RF-09 `alinearDiario` para la EMA50 diaria en 4h.
  - `01-spec-RF-02.md` §3 NO: el uso de los yaml por las estrategias, y deja a RF-09 las claves `e2.ema_extension`,
    `e3.ema` y `e3.rsi_periodo`. Su C5 fija las claves `e1.*`, `e2.*`, `e3.*`, `entrada.offset_atr`, `stop.*` y
    `objetivo.*` de `params.yaml`; su C8 (e), `stop_tope_pct` por activo; su C9, un comentario `RN-xx` en cada línea con
    número; su C11, el hash de `prereg.md` igual al de los archivos.
  - `01-spec-RF-01.md` §3 NO: el máximo y el mínimo de N velas y el rango de la vela. Su `mod.ts` y
    `fixtures/indicadores/spx.json` (300 velas) los usa C16 y C19.
- Código medido (FA-48): `packages/` no existe en la rama (Glob `packages/**/*.ts` vacío, 27-nov-2026). `radar-core` lo
  crean RF-01 y RF-02 (bloque 1), y `motor/` con `fixtures/casos/` lo crea RF-05 (bloque 3). Nada de RF-09 está hecho.
- Mapa: RF-09, RN-20, RN-21 y RN-22 sin ⚠. Hueco que el mapa no marca: RN-21 y RN-22 nombran períodos (EMA20 de E2,
  EMA50, EMA200 y RSI 14 de E3) que el C5 de RF-02 no pone en `params.yaml` (ver S11 y P6).

## 3. Alcance
**SÍ**
- Tipos de `src/estrategias/tipos.ts`:
  - `Vela` y `Senal` se importan de `../motor/tipos.ts` (RF-05 los define, la señal con esta forma). `estrategias/tipos.ts`
    no declara otro tipo con esos nombres ni con el nombre `Instrumento`, para que `mod.ts` no exporte dos tipos iguales.
  - `Senal = { estrategia: 'E1' | 'E2' | 'E3', indice, tiempoCierreUtc, direccion: 'largo' | 'corto', nivel, stop,
    objetivo, salidaEma50: boolean, salidaMaxVelas: number | null }`, con `indice` y `tiempoCierreUtc` de la vela de
    señal. Si a la `Senal` de RF-05 le falta un campo de esta lista, se agrega en `motor/tipos.ts` sin cambiar los que ya
    tiene (S13).
  - `InstrumentoEstrategia = { id: string, stopTopePct: number | null }` (de `stop_tope_pct` de `instruments.yaml`).
  - `Timeframe = '1d' | '4h'` y las series de entrada de cada `reglasEk`.
- Por estrategia, dos funciones puras:
  - `reglasEk(velas, series, params, instrumento[, timeframe])` aplica las reglas sobre series de indicadores ya
    calculadas.
  - `ek(velas, params, instrumento, timeframe[, velasDiarias])` calcula esas series con los indicadores de RF-01 y los
    períodos de `params`, y llama a `reglasEk`.
  - Las dos devuelven `Senal[]` en orden de vela y no modifican la entrada.
- **E1 (RN-20)**:
  - Tendencia en la vela de señal: cierre > EMA50 > EMA200 en largo, o cierre < EMA50 < EMA200 en corto.
  - Tramo: racha de 1 a `e1.tramo_max_velas` velas consecutivas que termina en la vela de señal. En largo cada vela
    tiene mínimo ≤ EMA20 y cierre ≥ EMA50; en corto, máximo ≥ EMA20 y cierre ≤ EMA50.
  - RSI(14) de la vela de señal dentro de `e1.rsi_largo` o `e1.rsi_corto`.
  - |cierre − EMA20| ≤ `e1.extension_atr` × ATR.
  - Entrada: máximo del tramo + `entrada.offset_atr` × ATR (en corto, mínimo del tramo − offset).
  - Stop: el más amplio entre el extremo opuesto del tramo y el nivel ∓ `stop.atr_mult` × ATR.
- **E2 (RN-21)**:
  - Tendencia: cierre > EMA200 (`e2.ema_tendencia`) en largo, o < en corto.
  - Ruptura: cierre > máximo de los `high` de las N velas anteriores (en corto, cierre < mínimo de los `low`), con
    N = `e2.ruptura_velas.1d` o `.4h` según el timeframe.
  - Expansión: rango (máximo − mínimo) ≥ `e2.expansion_atr` × ATR.
  - |cierre − EMA20| ≤ `e2.extension_atr` × ATR.
  - En 4h, la vela de señal cierra entre las horas de `e2.sesion_4h_utc`; `btcusdt` no lleva este filtro.
  - Entrada: máximo de la vela de señal + offset (en corto, mínimo − offset).
  - Stop: el más amplio entre el nivel roto y el nivel ∓ 1,5 ATR.
  - Ninguna lectura de volumen.
- **E3 (RN-22)**:
  - Vela de extremo j: RSI < `e3.rsi_sobreventa` y cierre < banda inferior de Bollinger (`e3.bollinger`); en corto, RSI
    > `e3.rsi_sobrecompra` y cierre > banda superior.
  - Vela de confirmación i = j + 1: su cierre queda dentro de la banda (inferior ≤ cierre ≤ superior). La señal sale en
    i.
  - Sin tendencia en i: |EMA50 − EMA200| < `e3.sin_tendencia_atr` × ATR diario, y |EMA50 − EMA50 de hace
    `e3.pendiente_ema50_velas` velas| < `e3.pendiente_ema50_atr` × ATR diario.
  - Entrada: máximo de las velas j e i + offset (en corto, mínimo − offset).
  - Stop: mínimo de j − 1,5 ATR (en corto, máximo de j + 1,5 ATR).
  - Objetivo: la media de Bollinger en i, solo si |objetivo − nivel| ≥ `objetivo.e3_min_r` × R; si no, no hay señal.
- Comunes a las tres:
  - R = |nivel − stop|. En E1 y E2, objetivo = nivel ± `objetivo.r` × R (RN-08).
  - Tope de RN-07: si |nivel − stop| ÷ nivel × 100 > `instrumento.stopTopePct`, no hay señal. Con `null`, no hay tope.
  - Sin señal mientras una serie que la regla usa no tiene valor (calentamiento: `NaN`).
  - `salidaEma50` es `true` en E1 y E2 y `false` en E3 (RN-11). `salidaMaxVelas` vale `e3.salida_velas` en E3 y `null`
    en E1 y E2 (RN-22).
- Funciones de apoyo en `src/estrategias/comun.ts`:
  - máximo y mínimo de las N velas anteriores.
  - `alinearDiario(tiemposCierre, velasDiarias, serie)`: a cada vela 4h le da el valor de la última vela diaria con
    cierre ≤ el cierre de la vela 4h, o `NaN` si no hay ninguna (S7).
- `params.yaml`: tres claves nuevas, con su cita en un comentario en la misma línea, que RN-21 y RN-22 nombran y RF-02
  no puso: `e2.ema_extension: 20`, `e3.ema: [50, 200]` y `e3.rsi_periodo: 14`. Después, `canonical_hash:` de
  `prereg.md` se regenera con `pnpm backtest prereg --solo-archivo` (S11).
- En los fixtures de RF-05 (`fixtures/casos/e1.json`, `e2.json`, `e3.json`) se pueden agregar velas de calentamiento
  anteriores, `timeframe`, `velasDiarias` y `stopTopePct`. Al anteponer k velas, `senal.indice` y todo índice de vela del
  caso suben en k; fechas, `direccion`, `nivel`, `stop`, `objetivo` y el resultado esperado (llenado, salida,
  `exit_reason`, `r_neto` o `saltada` con su motivo) no cambian. Si un caso no se puede alcanzar así, se reemplaza por
  otro del mismo tipo, con su resultado escrito a mano.
- Exportar desde `src/mod.ts`: `e1`, `e2`, `e3`, sus `reglasEk`, `alinearDiario`, `InstrumentoEstrategia` y los tipos de
  series.

**NO**
- Ejecutar la salida por tiempo de 15 velas de E3 dentro de la simulación. RF-09 la declara en `salidaMaxVelas`; la
  ejecuta `simular.ts` (→ #7 RF-05 · Spec §3.3 RF-05; está en su §3 SÍ: «En E3 (`salidaMaxVelas` = 15), 15 velas sin
  objetivo → cierre de la vela 15 (RN-22)»).
- Ejecutar la salida contra la EMA50, el BE y el trailing (→ #7 RF-06 · Spec §3.3 RF-06). RF-09 solo marca
  `salidaEma50`.
- Llenado de la orden, vencimiento a la vela siguiente, costos, tamaño, escalera y límites de portafolio y de clúster
  (→ #7 RF-05 · Spec §3.3). Veto macro y viernes sin entradas (→ #7 RF-07 · Spec §3.3).
- Cambiar los campos que RF-05 ya puso en `Vela`, `Senal` o en su `Instrumento` de `motor/tipos.ts`, o cualquier otro
  archivo de `motor/` (→ #7 RF-05 · Spec §3.3).
- Indicadores `sma`, `ema`, `rma`, `rsi`, `atr` y `bollinger`: se importan de RF-01 y no se reescriben (→ #7 RF-01 ·
  Spec §3.3).
- Leer `params.yaml` o `instruments.yaml` desde `radar-core` (RT-01). La lectura la hace `packages/backtest/src/config.ts`
  (→ #7 RF-02); armar las corridas por activo, timeframe y bloque, y pasar `stop_tope_pct` a `InstrumentoEstrategia`, es
  de la matriz (→ #7 RF-10 · Spec §3.3).
- Estadística y métricas (→ #7 RF-08, mismo bloque 4 · Spec §3.3).
- Cambiar en `params.yaml` cualquier valor que ya exista, o tocar `criteria.yaml`, `instruments.yaml` o el texto de
  `prereg.md` fuera de la línea `canonical_hash:`.
- Parámetros distintos por activo, volumen en cualquier estrategia, filtro de sesión en 1d, sesgo macro (RN-42, bloque
  `sesgo`) y reglas Fase 3 del guardián (RN-33).
- `pine/**`: el Pine solo se escribe para la estrategia que apruebe (Spec §5.2).
- Dependencias nuevas, `Date.now()`, azar, `process.env` o red en `src/estrategias/`. Tampoco se tocan los tests de
  bloques anteriores.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/estrategias/tipos.ts` | crear | `InstrumentoEstrategia`, `Timeframe`, series de entrada por estrategia; reexporta `Vela` y `Senal` de `motor/tipos.ts` |
| `packages/radar-core/src/estrategias/comun.ts` | crear | máximo y mínimo de N velas previas, objetivo en R, tope RN-07, `alinearDiario` |
| `packages/radar-core/src/estrategias/comun.test.ts` | crear | C15 (parte de `alinearDiario`) |
| `packages/radar-core/src/estrategias/e1.ts` | crear | `reglasE1`, `e1` (RN-20) |
| `packages/radar-core/src/estrategias/e1.test.ts` | crear | C1–C5, C16 (E1) |
| `packages/radar-core/src/estrategias/e2.ts` | crear | `reglasE2`, `e2` (RN-21) |
| `packages/radar-core/src/estrategias/e2.test.ts` | crear | C6–C10, C16 (E2) |
| `packages/radar-core/src/estrategias/e3.ts` | crear | `reglasE3`, `e3` (RN-22) |
| `packages/radar-core/src/estrategias/e3.test.ts` | crear | C11–C15, C16 (E3) |
| `packages/radar-core/src/estrategias/casos.test.ts` | crear | C18, C19 |
| `packages/radar-core/src/motor/tipos.ts` | modificar | solo si a `Senal` de RF-05 le falta un campo de §3 (S13); sin cambiar los existentes |
| `packages/radar-core/src/mod.ts` | modificar | exportar estrategias y tipos (el archivo lo crea RF-01) |
| `packages/radar-core/fixtures/casos/e1.json` | modificar | calentamiento y campos de C18 (el archivo lo crea RF-05) |
| `packages/radar-core/fixtures/casos/e2.json` | modificar | ídem |
| `packages/radar-core/fixtures/casos/e3.json` | modificar | ídem (con `velasDiarias` si un caso es 4h) |
| `packages/backtest/config/params.yaml` | modificar | solo agregar `e2.ema_extension`, `e3.ema`, `e3.rsi_periodo` con su cita (S11) |
| `packages/backtest/config/prereg.md` | modificar | solo la línea `canonical_hash:` regenerada |
| `packages/backtest/src/estrategias.test.ts` | crear | C17 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Convenciones**
- `P` = los parámetros de RF-02 C5 más las tres claves de S11. «P con X» = una copia de P con solo ese cambio, hecha
  dentro del test.
- Velas en formato O/H/L/C. Las velas diarias cierran a las 21:00Z de fechas consecutivas desde el 2025-01-06, salvo que
  el criterio diga otra cosa.
- Instrumento `spx` = `{ id: 'spx', stopTopePct: 2.5 }`.
- Las series de indicadores se dan escritas en el test, vela por vela; un valor único significa el mismo en todas las
  velas.
- Tolerancia de 1e-9 en precios.
- «Sin señal» = `[]`.

*E1 · Pullback en tendencia (RN-20, RN-06, RN-07, RN-08)*
- **C1** · Dado:
  - series EMA20 100, EMA50 98, EMA200 95 y ATR 1.
  - velas 0 · 101/101,8/100,6/101,5 (RSI 62) · 1 · 101,5/101,6/99,8/100,2 (RSI 52) · 2 · 100,2/100,9/99,6/100,4 (RSI 48).

  Cuando se llama `reglasE1(velas, series, P, spx)` · Entonces devuelve dos señales largas:
  - `indice` 1: `nivel` 101,7, `stop` 99,8, `objetivo` 105,5.
  - `indice` 2: `nivel` 101,7, `stop` 99,6, `objetivo` 105,9.

  Ambas con `estrategia` `E1`, `salidaEma50` `true` y `salidaMaxVelas` `null`. La vela 2 cierra un tramo de 2 velas.
  · **Verifica:** `packages/radar-core/src/estrategias/e1.test.ts` › «C1 · E1 largo: tramo, nivel, stop y objetivo 2R»
- **C2** · Dado:
  - series EMA20 100, EMA50 102, EMA200 105 y ATR 1.
  - velas 0 · 99/99,4/98,2/98,5 (RSI 38) · 1 · 98,5/100,2/98,4/99,8 (RSI 50).

  Cuando se llama `reglasE1` · Entonces devuelve una sola señal corta: `indice` 1, `nivel` 98,3, `stop` 100,2 y
  `objetivo` 94,5.
  · **Verifica:** `packages/radar-core/src/estrategias/e1.test.ts` › «C2 · E1 corto»
- **C3** · Dado el caso de C1 · Cuando se cambia una sola cosa por vez · Entonces:
  - (a) RSI de la vela 1 = 56: no hay señal en 1 y la de 2 queda igual que en C1.
  - (b) RSI de la vela 1 = 55: la señal en 1 existe (el rango es inclusivo).
  - (c) EMA200 = 99 en todas las velas: sin señal.
  - (d) ATR de la vela 1 = 0,15: no hay señal en 1, porque |100,2 − 100| > 0,15.
  - (e) EMA200 de la vela 1 = `NaN`: no hay señal en 1.

  · **Verifica:** `packages/radar-core/src/estrategias/e1.test.ts` › «C3 · E1 sin señal si falla una condición»
- **C4** · Dado las series de C1, la vela 0 de C1 y, de la 1 a la 7, siete velas iguales a 101,5/101,6/99,8/100,2 con RSI
  50 · Cuando se llama `reglasE1` · Entonces hay señales largas en los índices 1 a 5 y ninguna en 6 ni en 7 (el tramo
  supera `e1.tramo_max_velas` = 5).
  · **Verifica:** `packages/radar-core/src/estrategias/e1.test.ts` › «C4 · tramo de más de 5 velas no da señal»
- **C5** · Dado el caso de C1 · Cuando el instrumento es `{ id: 'eurusd', stopTopePct: 1.2 }` y, en otro caso,
  `{ id: 'btcusdt', stopTopePct: null }` · Entonces:
  - con 1,2 no hay ninguna señal: 1,9 ÷ 101,7 = 1,87 % y 2,1 ÷ 101,7 = 2,06 %, ambos sobre 1,2 %.
  - con `null` salen las mismas dos señales de C1.

  · **Verifica:** `packages/radar-core/src/estrategias/e1.test.ts` › «C5 · tope de stop RN-07»

*E2 · Ruptura con expansión de rango (RN-21)*
- **C6** · Dado P con `e2.ruptura_velas.1d` = 3, timeframe `1d`, series EMA200 90, EMA20 100 y ATR 1, y las velas:
  0 · 99/100/98,5/99,5 · 1 · 99,5/100,5/99/100 · 2 · 100/100,8/99,5/100,2 · 3 · 100,2/102/100,1/101,5.

  Cuando se llama `reglasE2(velas, series, P, spx, '1d')` · Entonces devuelve una sola señal larga: `indice` 3, `nivel`
  102,1, `stop` 100,6 (gana 1,5 ATR sobre el nivel roto 100,8), `objetivo` 105,1, `salidaEma50` `true` y
  `salidaMaxVelas` `null`.

  Y con ATR 0,5 y EMA20 101 en la vela 3, la señal tiene `nivel` 102,05, `stop` 100,8 (gana el nivel roto) y `objetivo`
  104,55.
  · **Verifica:** `packages/radar-core/src/estrategias/e2.test.ts` › «C6 · E2 largo: ruptura, nivel, stop más amplio»
- **C7** · Dado P con `e2.ruptura_velas.1d` = 3, series EMA200 110, EMA20 100 y ATR 1, y las velas:
  0 · 101/101,5/100/100,5 · 1 · 100,5/101/99,5/100 · 2 · 100/100,5/99,2/99,8 · 3 · 99,8/99,9/98/98,5.

  Cuando se llama `reglasE2` en `1d` · Entonces devuelve una sola señal corta: `indice` 3, `nivel` 97,9, `stop` 99,4 y
  `objetivo` 94,9.
  · **Verifica:** `packages/radar-core/src/estrategias/e2.test.ts` › «C7 · E2 corto»
- **C8** · Dado el caso de C6 (con ATR 1) · Cuando se cambia una sola cosa de la vela 3 · Entonces no hay señal en
  ninguno de estos casos:
  - (a) H 101,6 y L 100,5: el rango 1,1 queda bajo 1,2 ATR.
  - (b) EMA20 99,4: |101,5 − 99,4| = 2,1 > 2 ATR.
  - (c) EMA200 102.
  - (d) cierre 100,8, igual al máximo previo: la ruptura es estricta.

  · **Verifica:** `packages/radar-core/src/estrategias/e2.test.ts` › «C8 · E2 sin señal si falla una condición»
- **C9** · Dado el caso de C6 con timeframe `4h` y P con `e2.ruptura_velas` = `{ 1d: 3, 4h: 3 }` · Cuando la vela 3
  cierra a las 23:00Z o a las 21:00Z · Entonces:
  - a las 23:00Z con `spx`: sin señal.
  - a las 23:00Z con `{ id: 'btcusdt', stopTopePct: null }`: la misma señal de C6.
  - a las 21:00Z con `spx`: la misma señal de C6.

  Y con P con `e2.ruptura_velas` = `{ 1d: 3, 4h: 5 }`: en `4h` no hay señal y en `1d` sí.
  · **Verifica:** `packages/radar-core/src/estrategias/e2.test.ts` › «C9 · E2 en 4h: sesión UTC, BTC sin filtro y N de 4h»
- **C10** · Dado el caso de C6 · Cuando se agrega a cada vela un campo `volume` con valores 0, 1e9, `NaN` y 5, o se
  quita el campo · Entonces la salida de `reglasE2` y de `e2` es idéntica en todos los casos. Y
  `grep -niE "volum" packages/radar-core/src/estrategias/e2.ts` no imprime nada.
  · **Verifica:** `packages/radar-core/src/estrategias/e2.test.ts` › «C10 · E2 no lee volumen», y el grep, con salida
  vacía

*E3 · Reversión en rango (RN-22)*
- **C11** · Dado P con `e3.pendiente_ema50_velas` = 2, timeframe `1d`, series EMA50 100, EMA200 100,3, ATR 0,5 y ATR
  diario 0,5, y las velas:

  | Vela | O/H/L/C | RSI | Bollinger inferior/media/superior |
  |---|---|---|---|
  | 0 | 100/100,4/99,6/100 | 50 | 98,6/100/101,4 |
  | 1 | 100/100,1/99,4/99,5 | 42 | 98,6/100/101,4 |
  | 2 (extremo) | 98,9/99/98,2/98,4 | 25 | 98,6/100/101,4 |
  | 3 (confirmación) | 98,5/98,9/98,3/98,7 | 32 | 98,5/103/107,5 |

  Cuando se llama `reglasE3(velas, series, P, spx)` · Entonces devuelve una sola señal larga: `indice` 3, `nivel` 99,05,
  `stop` 97,45, `objetivo` 103, `estrategia` `E3`, `salidaEma50` `false` y `salidaMaxVelas` 15.
  · **Verifica:** `packages/radar-core/src/estrategias/e3.test.ts` › «C11 · E3 largo: extremo, confirmación, objetivo en la media»
- **C12** · Dado P con `e3.pendiente_ema50_velas` = 2, series EMA50 100, EMA200 99,7, ATR 0,5 y ATR diario 0,5, y las
  velas:

  | Vela | O/H/L/C | RSI | Bollinger inferior/media/superior |
  |---|---|---|---|
  | 0 | 100/100,4/99,6/100 | 50 | 98,6/100/101,4 |
  | 1 | 100/100,6/99,9/100,5 | 58 | 98,6/100/101,4 |
  | 2 | 101,1/101,8/101/101,6 | 75 | 98,6/100/101,4 |
  | 3 | 101,5/101,7/101,1/101,3 | 68 | 92,5/97/101,5 |

  Cuando se llama `reglasE3` · Entonces devuelve una sola señal corta: `indice` 3, `nivel` 100,95, `stop` 102,55 y
  `objetivo` 97.
  · **Verifica:** `packages/radar-core/src/estrategias/e3.test.ts` › «C12 · E3 corto»
- **C13** · Dado el caso de C11 · Cuando se cambia una sola cosa por vez · Entonces:
  - (a) media de Bollinger de la vela 3 = 100,6 (distancia 1,55 < 1R = 1,6): sin señal.
  - (b) esa media = 100,7: la señal sale con `objetivo` 100,7.
  - (c) EMA200 101 en la vela 3: sin señal.
  - (d) EMA50 de la vela 1 = 99,7 (pendiente 0,3 ≥ 0,25): sin señal.
  - (e) cierre de la vela 3 = 98,45, bajo la banda inferior: sin señal.
  - (f) RSI de la vela 2 = 30: sin señal.
  - (g) P sin cambiar (`e3.pendiente_ema50_velas` = 10): sin señal, porque la EMA50 de hace 10 velas no existe.

  · **Verifica:** `packages/radar-core/src/estrategias/e3.test.ts` › «C13 · E3 sin señal si falla una condición»
- **C14** · Dado la señal de C11 · Cuando se pasa a `gestionarPosicion` (RF-06) con:
  - `variante` `sin_be`, `estrategia` = `senal.estrategia`, y `direccion`, `entrada` (= `nivel`), `stopInicial` (=
    `stop`) y `objetivo` de la señal.
  - `velas` con la forma de entrada de RF-06 (`ts`, `open`, `high`, `low`, `close`): 2025-01-10T21:00Z 99/99,3/98,9/99,2
    y 2025-01-13T21:00Z 99,2/99,6/98,8/99.
  - `ema50` [100, 100], `atr14` [0,5, 0,5], `swapAcumuladoPrecio` [0, 0] y `costoIdaVueltaPrecio` 0,2.

  Entonces `motivo` es `abierta`, y la misma llamada con `estrategia` `E1` da `motivo` `ema50`. Además, en las salidas de
  C1, C2, C6 y C7 todas las señales traen `salidaEma50` `true` y `salidaMaxVelas` `null` (RN-11, RN-22).
  · **Verifica:** `packages/radar-core/src/estrategias/e3.test.ts` › «C14 · E3 sin salida EMA50»
- **C15** · Dado velas diarias que cierran el 2025-01-14T21:00Z (ATR 5) y el 2025-01-15T21:00Z (ATR 7) · Cuando se llama
  `alinearDiario` con los cierres 4h 2025-01-14T17:00Z, 2025-01-15T13:00Z, 2025-01-15T21:00Z y 2025-01-16T01:00Z ·
  Entonces devuelve `[NaN, 5, 7, 7]`.

  Y en el caso de C11 con timeframe `4h`, ATR del timeframe 0,5 y ATR diario 0,2 no hay señal, porque 0,3 no es < 0,2.
  Con ATR diario 0,5 sale la señal de C11, con el mismo `stop` 97,45, calculado con el ATR del timeframe.
  · **Verifica:** `packages/radar-core/src/estrategias/comun.test.ts` › «C15 · alinearDiario sin mirar el futuro» y
  `e3.test.ts` › «C15 · E3 en 4h usa el ATR diario para el filtro de tendencia»

*Parámetros desde `params.yaml`, nunca por activo*
- **C16** · Dado las 300 velas de `packages/radar-core/fixtures/indicadores/spx.json` (RF-01) · Cuando se llama cada
  `ek` con P cambiado así:
  - `e1.ema` = [10, 30, 100], `e1.rsi_periodo` = 7 y `stop.atr_periodo` = 10.
  - `e2.ema_tendencia` = 100 y `e2.ema_extension` = 10.
  - `e3.ema` = [30, 100], `e3.rsi_periodo` = 7 y `e3.bollinger` = { periodo: 10, desvios: 1,5 }.

  Entonces cada salida es idéntica a la de su `reglasEk` con las series calculadas directamente con las funciones de
  RF-01 y esos períodos (en `1d`, ATR diario = ATR).
  · **Verifica:** `e1.test.ts`, `e2.test.ts` y `e3.test.ts` de `packages/radar-core/src/estrategias/` › «C16 · ek usa los
  períodos de params»
- **C17** · Dado `packages/backtest/config/params.yaml` leído con `config.ts` (RF-02) · Cuando el test lee las claves
  nuevas y llama `e1`, `e2` y `e3` sobre las velas de `fixtures/indicadores/spx.json` con `params` del yaml y con el
  objeto P escrito a mano · Entonces:
  - las claves valen `e2.ema_extension` 20, `e3.ema` [50, 200] y `e3.rsi_periodo` 14, y cada una de esas líneas del yaml
    trae un comentario con `RN-21` o `RN-22`.
  - las salidas con los dos objetos son idénticas.
  - `pnpm backtest prereg --solo-archivo && git diff --exit-code -- packages/backtest/config/prereg.md ':(exclude).fabrica'`
    sale con código 0: el hash de `prereg.md` es el de los archivos con las claves nuevas.

  · **Verifica:** `packages/backtest/src/estrategias.test.ts` › «C17 · params.yaml alimenta las estrategias», y el
  comando
- **C18** · Dado cada caso de `packages/radar-core/fixtures/casos/e1.json`, `e2.json` y `e3.json` (≥ 5 por archivo, con
  los 5 tipos de RF-05) · Cuando `casos.test.ts` llama la estrategia del archivo con P, las velas del caso, su
  instrumento como `{ id, stopTopePct }`, su `timeframe` (por defecto `1d`) y sus `velasDiarias` si las trae · Entonces:
  - la primera señal que devuelve tiene `indice` y `tiempoCierreUtc` de la vela de señal del caso, y `direccion`,
    `nivel`, `stop` y `objetivo` iguales a los de `senal` del caso, con tolerancia 1e-6.
  - el caso trae ≥ 200 velas antes de la vela de señal.
  - los tests C29 y C30 de RF-05 (`packages/radar-core/src/motor/casos.test.ts`) siguen en verde.

  · **Respuesta:** issue §Respuestas «Motor (RF-05, RF-09)»
  · **Verifica:** `packages/radar-core/src/estrategias/casos.test.ts` › «C18 · <estrategia> reproduce los casos construidos de RF-05», y `pnpm --filter radar-core test`, con código 0
- **C19** · Dado las velas de cada caso de C18 y las 300 de `fixtures/indicadores/spx.json` · Cuando, para cada k desde 0
  hasta la última vela, se llama la estrategia con `velas[0..k]` · Entonces las señales con `indice` ≤ k de la serie
  completa son idénticas a las de la serie cortada. Y reemplazar todas las velas posteriores a k por 50/50/50/50 no
  cambia esas señales (Spec §5.8, sin mirar el futuro).
  · **Verifica:** `packages/radar-core/src/estrategias/casos.test.ts` › «C19 · sin mirar el futuro»
- **C20** · Dado los cinco archivos de código de §4 en `packages/radar-core/src/estrategias/` (`tipos.ts`, `comun.ts`,
  `e1.ts`, `e2.ts` y `e3.ts`) · Cuando se corren los dos comandos siguientes, que nombran cada archivo (sin `-r`) y
  excluyen los informes de la tarea · Entonces:
  - `grep -nwE --exclude-dir=.fabrica "spx|ndx|xauusd|eurusd|dax|usdjpy|ethusdt|xagusd" packages/radar-core/src/estrategias/tipos.ts packages/radar-core/src/estrategias/comun.ts packages/radar-core/src/estrategias/e1.ts packages/radar-core/src/estrategias/e2.ts packages/radar-core/src/estrategias/e3.ts`
    no imprime nada.
  - `grep -ln --exclude-dir=.fabrica "btcusdt" packages/radar-core/src/estrategias/tipos.ts packages/radar-core/src/estrategias/comun.ts packages/radar-core/src/estrategias/e1.ts packages/radar-core/src/estrategias/e2.ts packages/radar-core/src/estrategias/e3.ts`
    imprime solo `packages/radar-core/src/estrategias/e2.ts` (la excepción de sesión que RN-21 nombra).

  · **Verifica:** los dos greps (RF-09 «nunca por activo» y RN-23). No son vitest: miden texto del código fuente.
- **C21** · Dado los mismos cinco archivos de C20 y `packages/radar-core/src/mod.ts` · Cuando se corren los cinco
  comandos siguientes · Entonces:
  - `grep -nE --exclude-dir=.fabrica "from ['\"](node|npm|jsr):|Date\.now|Math\.random|new Date\(\)|process\.env" packages/radar-core/src/estrategias/tipos.ts packages/radar-core/src/estrategias/comun.ts packages/radar-core/src/estrategias/e1.ts packages/radar-core/src/estrategias/e2.ts packages/radar-core/src/estrategias/e3.ts`
    no imprime nada.
  - `grep -nE "(type|interface) (Vela|Senal|Instrumento)\b" packages/radar-core/src/estrategias/tipos.ts` no imprime
    nada: esos tipos vienen de `motor/tipos.ts`.
  - `grep -cE "e1|e2|e3|alinearDiario" packages/radar-core/src/mod.ts` da ≥ 1.
  - `pnpm typecheck` y `pnpm deno:check` terminan con código 0: `mod.ts` no exporta dos miembros con el mismo nombre
    (RT-01, RNF-02).

  · **Verifica:** los cinco comandos. No son vitest: miden importaciones, tipos y el chequeo de Deno sobre `src/mod.ts`.

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. RF-09 no escribe en Supabase ni en n8n; es código puro, fixtures y un archivo de
  configuración del repo.
- **Riesgo de producto:** lo que se programe aquí es la señal que el radar va a operar (§1.5 reglas 2 y 3). Un supuesto
  mal tomado entre S1 y S10 cambia las operaciones de toda la matriz. Por eso todos van a los pendientes del PR para que
  Sergio los vea antes de mergear, porque el merge firma el pre-registro.
- **Riesgo del pre-registro:** C17 agrega 3 claves a `params.yaml` y cambia el hash de `prereg.md`. Eso está permitido
  porque el PR aún no se mergea y la firma es el merge (Respuesta «Pre-registro (RF-02)»). Ningún valor existente
  cambia (§3 NO). RF-02 C9 (comentario con cita en cada línea con número) y C11 (hash igual a los archivos) siguen en
  verde si el constructor cumple C17.
- **Riesgo de coordinación (bloque 3 → 4):** RF-05 define `Vela`, `Senal` e `Instrumento` en `motor/tipos.ts`; esta
  RF los reusa y usa `InstrumentoEstrategia` para no chocar en `mod.ts` (C21). Los fixtures de RF-05 cambian de índices
  al anteponer calentamiento, no de resultado (§3 SÍ y C18).
- **Nivel esperado: alto.**
  - Lo sube `packages/backtest/config/**` (`riesgo.reglas_proyecto`, alto).
  - `packages/radar-core/src/estrategias/**` sola sería **medio** (excepto tests); `motor/tipos.ts` (S13) también es
    **medio** (`packages/radar-core/src/motor/**`).
  - La tanda completa ya es alta por otros bloques.
  - Si el responsable decide no tocar `params.yaml` (P6), este bloque bajaría a medio.
- **Comandos de C10, C17, C20 y C21:** no los corrí al escribir la spec, porque `packages/` aún no existe (lo crean los
  bloques 1 y 3). El auditor los corre sobre la rama. Los greps de C20 y C21 nombran archivo por archivo (sin `-r`) y
  llevan `--exclude-dir=.fabrica`, para no leer los informes de la tarea (FA-137).
- **Supuestos** (todos van a los pendientes del PR, según la Respuesta «Si algo de la Spec no alcanza…»):
  - S1 · El «tramo» de RN-06 en E2 es la vela de ruptura, y en E3 son las velas de extremo y de confirmación. Para el
    largo se toma el máximo de las dos, que da una entrada más alta y es la lectura pesimista. RN-21 y RN-22 no tienen
    fila «Entrada». Ver P1.
  - S2 · En el stop, «1,5 ATR» se mide desde el nivel de entrada y «el más amplio» es el más lejano del nivel (RN-07). En
    E3 el stop es el que fija RN-22, sin la alternativa de 1,5 ATR desde el nivel. En E2, «bajo el nivel roto» = el
    nivel roto mismo, sin margen extra.
  - S3 · Todo «ATR» de las estrategias es el ATR(14) de RN-07 (`stop.atr_periodo`) en la vela de señal. En E3, el filtro
    de tendencia usa el ATR diario (S7).
  - S4 · El tramo de E1 es la racha máxima de velas consecutivas que cumplen la condición y termina en la vela de señal.
    Si supera `e1.tramo_max_velas`, no hay señal. Tendencia, RSI y extensión se miden en la vela de señal. Sale una señal
    por cada vela que cumple: la validez de la orden por una vela (RN-06) y los límites son del motor (RF-05).
  - S5 · Bordes inclusivos: rangos de RSI de E1, extensión (≤), expansión (≥), sesión 07:00–21:00 y objetivo de E3
    (≥ 1R). Bordes estrictos: tendencia, ruptura, RSI < 30 y > 70, «sin tendencia» (<) y el tope de RN-07 (no se opera
    solo si lo supera).
  - S6 · El «máximo de las últimas 20 velas» de RN-21 son los `high` de las N velas anteriores a la de señal (sin ella).
    El «nivel roto» es ese máximo.
  - S7 · En E3 el filtro de tendencia se mide en la vela de confirmación. En 4h, EMA50 y EMA200 son del 4h y el ATR es
    el diario (RN-22 «ATR(14) diario»), tomado de la última vela diaria cerrada (§5.8 «timeframe superior desplazado»).
    La pendiente usa el mismo ATR diario. El ATR del nivel y del stop es el del timeframe propio. Ver P2.
  - S8 · El objetivo de E3 es la media de Bollinger en la vela de señal y queda fijo, coherente con RF-05 («precio fijo
    de la señal») y RF-06 («objetivo como número fijo»). Ver P5.
  - S9 · El tope de RN-07 se mide como |nivel − stop| ÷ nivel. Un instrumento con `stop_tope_pct` `null` (BTC y los no
    vistos, RF-02 C8 (j)) va sin tope, porque RN-07 solo da tope a índices, oro y EUR/USD. Ver P4.
  - S10 · Del filtro de sesión de 4h queda exento solo `btcusdt`, como dice RN-21 al pie de la letra. ETH (no visto) lo
    lleva. Ver P3.
  - S11 · RN-21 nombra la EMA20 de E2 y RN-22 nombra EMA50, EMA200 y RSI 14 de E3, pero el C5 de RF-02 no los pone en
    `params.yaml`. Se agregan `e2.ema_extension: 20 # RN-21`, `e3.ema: [50, 200] # RN-22` y `e3.rsi_periodo: 14 # RN-22`.
    No se inventa ningún valor: son los de la Spec. RF-02 §3 NO lo deja a esta RF. Ver P6.
  - S12 · La salida de 15 velas de E3 viaja en `salidaMaxVelas`; la ejecuta `simular.ts` de RF-05 (su S13 la combina
    con RN-10).
  - S13 · `Senal` es una sola: la de `motor/tipos.ts` (RF-05 §3 SÍ, «la señal con la forma de RF-09»). Si al construir el
    bloque 4 le falta un campo de la lista de §3, se agrega allí sin tocar los demás; no se crea una segunda señal en
    `estrategias/`. Es técnico, no de producto: no va a los pendientes.

## 7. Preguntas abiertas
Todas tienen supuesto y ninguna bloquea (Respuesta del issue: «toma el supuesto más conservador… y déjalo en los
pendientes del PR»). Son para Sergio, en la lista de pendientes del PR.
- P1 · ¿Dónde va la orden de entrada de E2 y E3, que no tienen fila «Entrada» en RN-21 y RN-22? Se toma: E2 en el
  máximo o mínimo de la vela de ruptura ± 0,1 ATR; E3 en el máximo o mínimo de las velas de extremo y confirmación
  ± 0,1 ATR · **Bloquea:** no (S1) · **Se resuelve con:** Spec §5.1 RN-06 · §5.2 RN-21, RN-22
- P2 · En E3 en 4h, ¿«ATR(14) diario» significa el ATR de las velas diarias también para la pendiente de la EMA50, y las
  EMA son del 4h? · **Bloquea:** no (S7) · **Se resuelve con:** Spec §5.2 RN-22 · §5.8
- P3 · ¿ETH/USDT (no visto) también queda sin filtro de sesión en 4h, como BTC? · **Bloquea:** no (S10) · **Se resuelve
  con:** Spec §5.2 RN-21
- P4 · ¿BTC y los activos no vistos operan sin tope de stop, porque RN-07 solo lo da para índices, oro y EUR/USD?
  · **Bloquea:** no (S9) · **Se resuelve con:** Spec §5.1 RN-07
- P5 · El objetivo de E3 (media de Bollinger), ¿queda fijo al valor de la vela de señal o sigue a la media mientras la
  posición está abierta? · **Bloquea:** no (S8) · **Se resuelve con:** Spec §5.1 RN-08 · §5.2 RN-22
- P6 (para RF-02 e INT-1) · El C5 de RF-02 no lista la EMA20 de E2 ni la EMA50, EMA200 y RSI 14 de E3; esta spec los
  agrega a `params.yaml` en el bloque 4 y regenera el hash (RF-02 §3 NO ya se lo deja). Si se prefiere, RF-02 los puede
  traer desde el bloque 1 y esta RF solo los lee · **Bloquea:** no (S11) · **Se resuelve con:** Spec §5.2 RN-21, RN-22 ·
  `01-spec-RF-02.md` C5

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-09 tal como está en la Spec §3.3. Los huecos de detalle quedan como S1 a
  S13 y P1 a P6, sin reglas de trading nuevas.
