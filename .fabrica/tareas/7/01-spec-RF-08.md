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
