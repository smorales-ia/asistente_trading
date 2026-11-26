# Spec · tarea 7 · RF-10 · Matriz de corridas (`pnpm backtest correr --bloque <bloque>`)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 5 «matriz», junto con RF-11)

## 1. Objetivo
La CLI del backtest gana la orden `pnpm backtest correr --bloque <bloque>`, que arma y corre las corridas de cada bloque
de la matriz de RN-26 (base, gestión, veto, sesgo, robustez, no vistos, portafolio y prueba) con el núcleo `radar-core`, y
deja cada corrida en `packages/backtest/results/<run_id>/` lista para subir (RF-12) y para el informe (RF-13). Es lo que
corre `backtest-corrida.yml` (RF-18) tras el merge. El bloque `prueba` corre una sola vez y solo con el pre-registro
firmado (RN-25): así el fuera de muestra no se puede repetir hasta que salga bien.

## 2. Contexto (fuentes)
- **Spec §3.3 RF-10**: orden, los 8 bloques, archivos por corrida (`trades.csv`, `equity.csv`, `metrics.json`,
  `params_hash.txt` e imagen PNG o SVG de la curva). Listo cuando: la matriz completa (≈ 60 corridas + robustez) en menos
  de 10 minutos en el runner de GitHub; `--bloque prueba` se niega con `preregistros.vigente.oos_corrido = true` (RN-25).
- **Spec §5.4 RN-26** (tabla de bloques y cantidades) · **RN-27** (métricas por corrida) · **§5.3 RN-24** (períodos:
  diseño 2005–2018, BTC 2017–2021; prueba 2019-01-01 a 2026-11-01; no vistos = todo el histórico) · **RN-25** (prueba se
  niega sin pre-registro firmado y se niega dos veces) · **§5.5 RN-28** (in-sample agrupando los 5 activos; robustez en
  las 6 variantes; no vistos PF agrupado) · **RN-30** (por activo dentro de una estrategia activa: PF ≥ 1,0) · **RN-31**
  (robustez pasa / no pasa; nunca se adopta una variante) · **§5.1 RN-09** (variante de gestión elegida en el agregado
  in-sample por estrategia) · **RN-13** (veto con y sin; si empeora PF, se quita) · **RN-01** (capital 5.000 USD).
- **Spec §6.2**: `preregistros.oos_corrido` «lo pone `pnpm backtest correr --bloque prueba`»; columnas de `backtests`
  (nombres de `metrics.json`, `periodo {diseno, gestion, veto, sesgo, robustez, no_visto, prueba, portafolio, guardian}`).
- **Spec §2.5** (`results/` fuera de git; `summary.csv` se sube a Storage) · **§3.2** (Corridas: «descargar
  `summary.csv`») · **§7.5** (CSV canónico y columnas de operaciones) · **§5.8** (fuera de muestra no ciego, elegir el
  mejor de muchos, mirar el futuro).
- **Spec §10 RNF-02** (determinismo), **RNF-08** (matriz completa < 10 min en el runner) · **§11 RT-08** y **RT-12** (sin
  red ni base remota en tests; la nube de la fábrica no descarga) · **§15 D-01 ✅** (fórmulas de `usd_bias`, `rates_bias`,
  `risk_bias`).
- Issue #7 §Respuestas: «Pre-registro (RF-02): la firma es el merge…»; «Si algo de la Spec no alcanza para decidir, toma
  el supuesto más conservador (el que no cambia ninguna regla de trading) y déjalo en los pendientes del PR» (base de
  S1–S14 y P1–P9). ADR-002 (backtest en TypeScript) · ADR-001 (la base solo la escribe Actions).
- Specs hermanas leídas: RF-02 (deja a RF-10 el `--bloque prueba` y quién pone `oos_corrido`; `canonicalHash`, lector de
  yaml, `prereg.ts`, tabla `preregistros`), RF-04 (velas en `data/velas/<activo>_<tf>.csv`; su P3: índices sin 4h
  «afecta a RF-10»), RF-05 (motor y `portafolio.ts`), RF-06 (deja a RF-10 elegir la variante de gestión).
- Mapa: RF-10, RN-24…RN-31 sin ⚠. Skills `stack-app` (CLI Node en `packages/backtest`, Vitest co-ubicado, sin
  dependencias nuevas) y `plataforma-datos` (service role solo en scripts y Actions; mocks del cliente; nunca qa ni prd).
- Premisa medida (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `scripts/producto/gate-paso.mjs`
  líneas 36–40 llevan `pnpm backtest <orden>` a `pnpm --filter backtest run cli -- <orden>`; `.gitignore` líneas 16–18
  ignoran `packages/backtest/data/*` y `packages/backtest/results/`. Nada de RF-10 está hecho.

## 3. Alcance
**SÍ**
- Orden `correr` en la CLI de `packages/backtest` con `--bloque` obligatorio y uno de: `base`, `gestion`, `veto`, `sesgo`,
  `robustez`, `no_vistos`, `portafolio`, `prueba`. Cualquier otro valor (también `guardian`, Fase 3) falla sin correr nada.
- Plan de cada bloque (función pura) con las cantidades de RN-26, cada corrida con `codigo` = `run_id`, `estrategia_id`,
  `activo_id`, `timeframe`, `periodo`, `variante`, `variante_gestion`, `veto_macro`, `fecha_inicio`, `fecha_fin` (S1–S6):
  - `base`: E1, E2, E3 × `spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt` × `1d`, `4h` = 30; periodo `diseno`; gestión `sin_be`
    y veto macro activo.
  - `gestion`: 3 estrategias × las 4 variantes de `params.gestion.variantes` = 12; cada una agrupa los 5 activos × 2
    timeframes del diseño; periodo `gestion`.
  - `veto`: 3 estrategias × con / sin veto = 6, con la variante elegida en `gestion`; agrupadas; periodo `veto`.
  - `sesgo`: no corre (S7): avisa y deja el sesgo sin adoptar.
  - `robustez`: 6 por combinación viva, con las 6 variantes declaradas en `params.robustez.variantes`; periodo `robustez`.
  - `no_vistos`: `dax`, `usdjpy`, `ethusdt`, `xagusd` × estrategias vivas, en los timeframes donde la estrategia tiene
    combinaciones vivas; todo el histórico de cada archivo de velas; periodo `no_visto`.
  - `portafolio`: 1 por estrategia viva, con sus combinaciones vivas sobre `portafolio.ts` (RF-05); periodo `portafolio`.
  - `prueba`: 1 por combinación viva; 2019-01-01 a 2026-11-01 (`btcusdt`: 2022-01-01 a 2026-11-01); periodo `prueba`.
- Elecciones entre bloques, recalculadas desde los `metrics.json` de `results/` (sin archivo de estado aparte):
  variante de gestión por estrategia (mayor `profit_factor`; empate: la primera en el orden de `params.gestion.variantes`),
  veto por estrategia (se quita solo si `profit_factor` sin veto > con veto), y combinaciones y estrategias vivas (S8–S10)
  con la clasificación de RF-11 inyectada como función.
- Una corrida: lee `data/velas/<activo>_<tf>.csv`, pasa a la estrategia (RF-09) también las velas anteriores a
  `fecha_inicio` (calentamiento), simula solo las señales cuya vela de señal cae entre `fecha_inicio` y `fecha_fin`
  (incluidas) con el motor (RF-05, RF-06, RF-07), y calcula las métricas de RN-27 con RF-08; capital inicial
  `params.capital.base_usd`.
- Validación previa, antes de simular nada: cada archivo de velas que el plan necesita existe, y cada instrumento del plan
  tiene no nulos `valor_por_paso`, `margen_pct`, `costo_por_operacion`, `tasa_largo` y, si `permite_corto`, `tasa_corto`;
  si no, la orden falla nombrando el archivo o el activo y el campo, sin escribir en `results/`.
- Requisitos entre bloques: `veto` necesita `gestion`; `robustez` necesita `veto`; `no_vistos` necesita `robustez`;
  `portafolio` y `prueba` necesitan `no_vistos`. Sin ellos en `results/`, la orden falla nombrando el bloque que falta.
- Salida por corrida en `packages/backtest/results/<run_id>/`: `trades.csv`, `equity.csv`, `metrics.json`,
  `params_hash.txt` y `equity.svg` (S11, S12); y `packages/backtest/results/summary.csv` con una fila por corrida.
- Misma entrada → mismos bytes en todos los archivos de `results/` (RNF-02).
- Bloque `prueba` contra `preregistros` por la API REST, con `SUPABASE_URL` y `SUPABASE_SECRET_KEY` del entorno: se niega
  sin variables, sin fila vigente, sin firma (`firmado_en` nulo), con `oos_corrido = true` o con un hash de los archivos
  distinto de `canonical_hash`; si todo está bien, marca `oos_corrido = true` de forma atómica antes de la primera
  simulación (S13).
- Prueba de tiempo con velas sintéticas del tamaño real: `--bloque base` (30 corridas) en menos de 120 s en el gate.

**NO**
- Clasificar una corrida, la tabla `criterios` y `clasificar_backtest()` en SQL (→ RF-11 de esta tanda #7 · Spec §3.3
  RF-11): RF-10 llama la función de clasificación de RF-11 y no reimplementa ningún umbral de `criteria.yaml`.
- Subir corridas a `backtests` o a Storage y sincronizar `activos` (→ RF-12 de esta tanda #7 · Spec §3.3 RF-12); el informe
  (→ RF-13 · §3.3); los fixtures de equivalencia (→ RF-14 · §3.3); `decidir_combinacion()` (→ RF-16 · §3.3).
- Firmar el pre-registro, crear el tag y que ningún bloque del workflow corra sin firma; bajar datos del bucket
  `datos-mercado/`; el orden de los bloques en `backtest-corrida.yml` (→ RF-18 de esta tanda #7 · Spec §3.3 RF-18; RF-02
  ya lo dejó ahí). Fuera de `prueba`, la orden no consulta la base.
- Indicadores, estrategias, motor, gestión, vetos y métricas (→ RF-01, RF-09, RF-05, RF-06, RF-07, RF-08 de esta tanda
  #7 · Spec §3.3): RF-10 los compone, no los reescribe ni los copia.
- Tocar `packages/backtest/config/**` (pre-registro, riesgo alto): RF-10 no agrega `robustez.variantes` ni completa los
  `null` de `instruments.yaml`; si faltan, el bloque falla y avisa (P2, P5).
- Inventar la regla de filtro del sesgo macro, las 6 variantes de robustez, velas 4h de `^GSPC` o `^NDX`, o valores de
  instrumentos que la Spec no da (Respuestas del issue: supuesto conservador).
- La corrida base con capital 3.000 USD (RN-01): RF-18 fija «una corrida `base` … deja 30 filas» (P6).
- Elegir entre 4h y diario (RN-05) ni la decisión final por combinación (RN-30, RF-16).
- Bloque `guardian` (Fase 3, RN-33) y correr la matriz real en la nube de la fábrica (DE-12, RT-12).
- Dependencias nuevas (el SVG se escribe como texto; `fetch`, `node:fs` y `node:crypto` de Node 22 alcanzan), o modificar
  `prereg.ts` y `config.ts` de RF-02 (se importan tal cual).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/matriz/plan.ts` | crear | plan puro de cada bloque: corridas, `run_id`, períodos (RN-24, RN-26) |
| `packages/backtest/src/matriz/plan.test.ts` | crear | C2, C3, C9, C10 |
| `packages/backtest/src/matriz/elecciones.ts` | crear | variante de gestión, veto, combinaciones y estrategias vivas desde `metrics.json`; clasificador inyectado |
| `packages/backtest/src/matriz/elecciones.test.ts` | crear | C4, C5, C7, C8 |
| `packages/backtest/src/matriz/corrida.ts` | crear | una corrida: velas, calentamiento, filtro de período, estrategia + motor + métricas |
| `packages/backtest/src/matriz/corrida.test.ts` | crear | C12 |
| `packages/backtest/src/matriz/salida.ts` | crear | escribe `results/<run_id>/*` y `results/summary.csv` |
| `packages/backtest/src/matriz/salida.test.ts` | crear | C15, C16 |
| `packages/backtest/src/matriz/oos.ts` | crear | consulta del pre-registro vigente y marca atómica de `oos_corrido` por `fetch` |
| `packages/backtest/src/matriz/oos.test.ts` | crear | C18–C22 |
| `packages/backtest/src/matriz/correr.ts` | crear | orden `correr`: argumentos, validación previa, requisitos entre bloques, orquestación |
| `packages/backtest/src/matriz/correr.test.ts` | crear | C1, C6, C11, C13, C14, C17 |
| `packages/backtest/src/matriz/rendimiento.test.ts` | crear | C23 (velas sintéticas del tamaño real, semilla fija) |
| `packages/backtest/src/cli.ts` | modificar | registrar la orden `correr` (C24) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** En todos, la raíz del paquete es una carpeta temporal del test con `config/`, `data/velas/` y `results/`
de prueba (velas sintéticas, instrumentos con todos los campos inventados salvo que el criterio diga otra cosa), `fetch`
es un doble del test y, salvo C12 y C23, la simulación de una corrida y el clasificador de RF-11 son funciones
inyectadas. Se corren con `pnpm --filter backtest exec vitest run src/matriz`.

*Orden y plan*
- **C1** · Dado la orden `correr` · Cuando se llama con `--bloque guardian`, con `--bloque otro` y sin `--bloque` ·
  Entonces las tres terminan con código distinto de 0, el mensaje contiene los 8 valores válidos (`base`, `gestion`,
  `veto`, `sesgo`, `robustez`, `no_vistos`, `portafolio`, `prueba`), `results/` queda vacía y `fetch` no se llama
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C1 · bloque desconocido no corre nada»
- **C2** · Dado el plan del bloque `base` · Cuando se pide · Entonces trae 30 corridas, una por cada combinación de E1, E2,
  E3 × `spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt` × `1d`, `4h`; `run_id` con la forma
  `<bloque>-<estrategia>-<activo>-<timeframe>-<variante>` en minúsculas (p. ej. `base-e1-spx-1d-base`), los 30 distintos;
  `periodo` `diseno`, `variante` `base`, `variante_gestion` `sin_be`, `veto_macro` `true`; `fecha_inicio` / `fecha_fin`
  `2005-01-01` / `2018-12-31`, salvo `btcusdt`: `2017-01-01` / `2021-12-31` (RN-24)
  · **Verifica:** `packages/backtest/src/matriz/plan.test.ts` › «C2 · plan base de 30 corridas»
- **C3** · Dado `params.gestion.variantes` = `[sin_be, be_1r, be_1_5r, trailing_2atr_tras_1r]` y la variante elegida
  `be_1r` para E1 · Cuando se piden los planes `gestion` y `veto` · Entonces `gestion` trae 12 corridas con `run_id`
  `gestion-<e>-agrupado-agrupado-<variante>` (e ∈ e1, e2, e3; las 4 variantes), `periodo` `gestion`, `veto_macro` `true`,
  cada una con las 10 combinaciones de su estrategia (5 activos × 2 timeframes, fechas de diseño de C2); y `veto` trae 6
  con `run_id` `veto-<e>-agrupado-agrupado-con` y `-sin`, `periodo` `veto`, `veto_macro` `true` / `false`, y las dos de E1
  con `variante_gestion` `be_1r`
  · **Verifica:** `packages/backtest/src/matriz/plan.test.ts` › «C3 · planes gestion y veto agrupados»

*Elecciones entre bloques*
- **C4** · Dado en `results/` los `metrics.json` de `gestion` con `profit_factor` de E1 = 1,2 (`sin_be`), 1,4 (`be_1r`),
  1,4 (`be_1_5r`), 1,1 (`trailing_2atr_tras_1r`) y de E2 = 1,0 en las cuatro · Cuando se calcula la variante elegida ·
  Entonces E1 = `be_1r` (mayor PF; empate con `be_1_5r` gana la primera del orden de `params.gestion.variantes`) y
  E2 = `sin_be`
  · **Verifica:** `packages/backtest/src/matriz/elecciones.test.ts` › «C4 · variante de gestión por mayor PF agregado»
- **C5** · Dado los `metrics.json` de `veto` con `profit_factor` con / sin: E1 1,30 / 1,35 · E2 1,30 / 1,30 · E3 1,40 /
  1,35 · Cuando se calcula el veto elegido · Entonces E1 `false` (sin veto mejora el PF: se quita), E2 `true` y E3 `true`
  (RN-13)
  · **Verifica:** `packages/backtest/src/matriz/elecciones.test.ts` › «C5 · el veto se quita solo si empeora el PF»
- **C6** · Dado `results/` vacía · Cuando corre `correr --bloque sesgo` · Entonces termina con código 0, la salida contiene
  «sesgo» y «sin regla de filtro en la Spec», no crea ninguna carpeta en `results/`, no llama la simulación ni `fetch`, y
  las elecciones posteriores usan sesgo `false` (S7)
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C6 · sesgo no se adopta sin regla»
- **C7** · Dado las corridas de `veto` de C5 y un clasificador inyectado que devuelve `aprobada` para la corrida elegida
  de E1 (`veto-e1-…-sin`) y de E3 (`veto-e3-…-con`) y `descartada` para la de E2; y en `trades.csv` de la corrida elegida
  de E1 operaciones que dan PF por combinación `spx-1d` 1,2 · `spx-4h` 0,9 · `ndx-1d` 1,0 · `xauusd-1d` 1,5 y < 1,0 en las
  otras 6 · Cuando se calculan las combinaciones vivas tras el diseño · Entonces el clasificador se llamó solo con la
  sección `diseno` de `criteria.yaml` (`{ diseno: … }`) y con las métricas de las corridas elegidas; E1 tiene vivas
  exactamente `spx-1d`, `ndx-1d`, `xauusd-1d` (PF ≥ `decision.activo_pf_min` = 1,0, RN-30) y E2 ninguna
  · **Verifica:** `packages/backtest/src/matriz/elecciones.test.ts` › «C7 · vivas tras el diseño»
- **C8** · Dado las vivas de C7 para E1 y los `metrics.json` de sus 6 corridas de `robustez` por combinación, con un
  clasificador inyectado que devuelve `descartada` solo para `robustez-e1-ndx-1d-r4` · Cuando se calculan las vivas tras
  la robustez · Entonces el clasificador se llamó con la sección `robustez` (`{ robustez: … }`) una vez por corrida, y E1
  queda viva en `spx-1d` y `xauusd-1d`, no en `ndx-1d` (una sola variante caída descarta la combinación, RN-28 y RN-31)
  · **Verifica:** `packages/backtest/src/matriz/elecciones.test.ts` › «C8 · robustez pasa o no pasa en las 6 variantes»
- **C9** · Dado E1 viva en `spx-1d` y `xauusd-1d` y `params.robustez.variantes` con 6 entradas `{ ruta, valor }` (p. ej.
  `{ ruta: e1.ema.0, valor: 16 }`) cuyo valor está a no más de 20 % del valor base de esa ruta · Cuando se pide el plan
  `robustez` · Entonces trae 12 corridas `robustez-e1-<activo>-1d-r1` … `-r6`, `periodo` `robustez`, fechas de diseño,
  y la corrida `rK` usa los parámetros de `params.yaml` con solo la ruta de la entrada K cambiada a su valor; y Dado
  `params.robustez.variantes` ausente, `null`, con 5 entradas o con una entrada a más de 20 % del base, Cuando corre
  `correr --bloque robustez`, Entonces termina con código distinto de 0, el mensaje contiene `params.robustez.variantes`
  y no se crea ninguna carpeta `robustez-*` (S9)
  · **Verifica:** `packages/backtest/src/matriz/plan.test.ts` › «C9 · plan robustez con las 6 variantes declaradas»
- **C10** · Dado E1 con vivas `spx-1d` y `btcusdt-1d` tras la robustez, la variante elegida `be_1r`, y un clasificador que
  aprueba sus no vistos · Cuando se piden los planes `no_vistos`, `portafolio` y `prueba` · Entonces `no_vistos` trae
  4 corridas `no_vistos-e1-<dax|usdjpy|ethusdt|xagusd>-1d-be_1r`, `periodo` `no_visto`, con `fecha_inicio` y `fecha_fin` =
  primera y última vela de cada archivo; la evaluación llama al clasificador con `{ no_vistos: … }` y las métricas de las
  operaciones de las 4 corridas juntas; `portafolio` trae 1 corrida `portafolio-e1-agrupado-agrupado-be_1r`, `periodo`
  `portafolio`, fechas de diseño, con `spx-1d` y `btcusdt-1d`; y `prueba` trae `prueba-e1-spx-1d-be_1r` (`2019-01-01` /
  `2026-11-01`) y `prueba-e1-btcusdt-1d-be_1r` (`2022-01-01` / `2026-11-01`), `periodo` `prueba` (S5, S10)
  · **Verifica:** `packages/backtest/src/matriz/plan.test.ts` › «C10 · planes no_vistos, portafolio y prueba»
- **C11** · Dado elecciones sin ninguna combinación viva y un pre-registro vigente firmado con `oos_corrido = false` ·
  Cuando corre `correr --bloque robustez`, luego `no_vistos`, `portafolio` y `prueba` · Entonces las cuatro terminan con
  código 0 y una salida que contiene «ninguna combinación viva», no crean carpetas en `results/` y en `prueba` no hay
  ninguna llamada `PATCH` a `fetch`
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C11 · sin vivas no corre ni marca el fuera de muestra»

*Una corrida*
- **C12** · Dado `data/velas/spx_1d.csv` con velas diarias de lunes a viernes del 2004-06-01 al 2019-03-29, una estrategia
  espía que devuelve señales largas en las velas del 2004-12-31, 2005-01-03, 2018-12-31 y 2019-01-02, y el motor real de
  RF-05 · Cuando se corre `base-e1-spx-1d-base` · Entonces la estrategia recibió velas desde el 2004-06-01; `trades.csv`
  solo trae operaciones cuyo `signal_ts` es la vela del 2005-01-03 o la del 2018-12-31 (las otras dos quedan fuera del
  período); y la operación del 2018-12-31 puede tener `exit_ts` en 2019 (la salida usa velas posteriores a `fecha_fin`)
  · **Verifica:** `packages/backtest/src/matriz/corrida.test.ts` › «C12 · calentamiento y filtro de período»
- **C13** · Dado un `instruments.yaml` de prueba con `spx.valor_por_paso: null` (y, en otro caso, `xauusd.tasa_corto: null`
  con `permite_corto: true`; y en otro, sin `data/velas/ndx_4h.csv`) · Cuando corre `correr --bloque base` · Entonces
  termina con código distinto de 0; el mensaje contiene `spx` y `valor_por_paso` (o `xauusd` y `tasa_corto`, o
  `ndx_4h.csv`); la simulación inyectada no se llamó ni una vez y `results/` queda sin carpetas nuevas
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C13 · validación previa de velas e instrumentos»
- **C14** · Dado `results/` sin las corridas del bloque requisito · Cuando corre `--bloque veto` (sin `gestion`),
  `robustez` (sin `veto`), `no_vistos` (sin `robustez`), `portafolio` (sin `no_vistos`) y `prueba` (sin `no_vistos`) ·
  Entonces cada una termina con código distinto de 0, el mensaje nombra el bloque que falta (`gestion`, `veto`,
  `robustez`, `no_vistos`, `no_vistos`), no se crea ninguna carpeta y en `prueba` no hay `PATCH`
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C14 · requisitos entre bloques»

*Salida*
- **C15** · Dado una corrida simulada con 3 operaciones y un `params.yaml` de prueba · Cuando se escribe su salida ·
  Entonces `results/<run_id>/` tiene exactamente `trades.csv`, `equity.csv`, `metrics.json`, `params_hash.txt` y
  `equity.svg`; `trades.csv` tiene encabezado `activo,timeframe,` seguido de las columnas de operaciones de Spec §7.5 (de
  `trade_id` a `params_hash`, en ese orden) y 3 filas; `equity.csv` tiene encabezado `ts_utc,capital_usd`, una fila
  inicial con `fecha_inicio` y `params.capital.base_usd` y una por operación cerrada en orden de `exit_ts`;
  `metrics.json` tiene las claves `codigo`, `estrategia_id`, `activo_id`, `timeframe`, `periodo`, `variante`,
  `variante_gestion`, `veto_macro`, `params_hash`, `fecha_inicio`, `fecha_fin` y las de métricas de `backtests` (Spec §6.2:
  `operaciones`, `saltadas_por_tamano`, `profit_factor`, `retorno_neto_pct`, `drawdown_max_pct`, `acierto_pct`,
  `ratio_promedio`, `expectativa_r`, `t_stat`, `peor_anio_pct`, `mayor_ganadora_pct`, `racha_perdedora`,
  `costo_promedio_r`, `dias_promedio`, `mc_dd_p95`, `mc_pf_p5`); `params_hash.txt` es exactamente el `canonicalHash` del
  objeto de `params.yaml` (64 caracteres `[0-9a-f]`) seguido de un salto de línea, igual al `params_hash` de
  `metrics.json` y de cada fila de `trades.csv`; y `equity.svg` empieza con `<svg`, trae
  `xmlns="http://www.w3.org/2000/svg"` y un `<polyline` cuyo atributo `points` tiene tantos pares como filas de datos
  tiene `equity.csv`
  · **Verifica:** `packages/backtest/src/matriz/salida.test.ts` › «C15 · archivos de una corrida»
- **C16** · Dado `results/` con las carpetas `base-e1-spx-1d-base` y `base-e2-ndx-4h-base` y una corrida nueva
  `veto-e1-agrupado-agrupado-con` · Cuando se escribe la salida · Entonces `results/summary.csv` tiene como encabezado las
  claves de `metrics.json` de C15 en ese orden y 3 filas, una por carpeta, ordenadas por `codigo`
  · **Verifica:** `packages/backtest/src/matriz/salida.test.ts` › «C16 · summary.csv con una fila por corrida»
- **C17** · Dado la misma raíz de prueba · Cuando corre `correr --bloque base` dos veces, borrando `results/` entre una y
  otra · Entonces el sha256 de cada archivo de `results/` es igual en las dos corridas (RNF-02)
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C17 · misma entrada, mismos bytes»

*Bloque `prueba` y pre-registro* (con `SUPABASE_URL = "https://ejemplo.invalid"`, `SUPABASE_SECRET_KEY =
"clave-de-prueba-123"`, `results/` con los bloques requisito y una combinación viva, salvo que el criterio diga otra cosa)
- **C18** · Dado un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` · Cuando corre `correr --bloque prueba` ·
  Entonces termina con código distinto de 0, el mensaje nombra las dos variables, `fetch` no se llama, la simulación no se
  llama y no hay carpeta `prueba-*`
  · **Verifica:** `packages/backtest/src/matriz/oos.test.ts` › «C18 · sin variables de la base no corre»
- **C19** · Dado `fetch` que responde al GET del vigente `[{ id, canonical_hash: <hash de los archivos>, firmado_en:
  "2026-11-27T00:00:00Z", oos_corrido: true }]` · Cuando corre `correr --bloque prueba` · Entonces termina con código
  distinto de 0, el mensaje contiene `oos_corrido`, no hay `PATCH`, la simulación no se llama y no hay carpeta `prueba-*`
  (RF-10 «Listo cuando», RN-25)
  · **Verifica:** `packages/backtest/src/matriz/oos.test.ts` › «C19 · se niega a correr dos veces»
- **C20** · Dado `fetch` que responde al GET (a) `[]`, (b) una fila con `firmado_en: null` y `oos_corrido: false`, (c) una
  fila firmada con `oos_corrido: false` y otro `canonical_hash` · Cuando corre `correr --bloque prueba` · Entonces las tres
  terminan con código distinto de 0 sin `PATCH` ni simulación; el mensaje de (a) contiene «pre-registro vigente», el de (b)
  «sin firmar» y el de (c) trae los dos hashes (el de los archivos y el de la fila) (RN-25, Spec §5.8)
  · **Verifica:** `packages/backtest/src/matriz/oos.test.ts` › «C20 · sin vigente, sin firma o con otro hash no corre»
- **C21** · Dado `fetch` que responde al GET una fila firmada, con el hash de los archivos y `oos_corrido: false`, y al
  `PATCH` la fila con `oos_corrido: true` · Cuando corre `correr --bloque prueba` · Entonces `fetch` recibe primero un GET a
  `https://ejemplo.invalid/rest/v1/preregistros` con `vigente=eq.true` y después un solo `PATCH` a
  `https://ejemplo.invalid/rest/v1/preregistros` con `id=eq.<id>` y `oos_corrido=eq.false`, cabecera
  `Prefer: return=representation`, cuerpo JSON exactamente `{"oos_corrido":true}`, y `apikey` y `Authorization: Bearer`
  con la clave; el `PATCH` ocurre antes de la primera llamada a la simulación; termina con código 0 y deja la carpeta
  `prueba-*` de la combinación viva; y si el `PATCH` responde `[]` (otra corrida lo marcó antes), termina con código
  distinto de 0, el mensaje contiene `oos_corrido` y la simulación no se llama
  · **Verifica:** `packages/backtest/src/matriz/oos.test.ts` › «C21 · marca oos_corrido antes de simular»
- **C22** · Dado `fetch` que responde al GET con estado 500 y cuerpo `{"message":"detalle interno"}` · Cuando corre
  `correr --bloque prueba` · Entonces termina con código distinto de 0, el mensaje contiene «500», ni el mensaje ni la
  salida contienen `clave-de-prueba-123` ni `detalle interno`, y no hay `PATCH` ni simulación
  · **Verifica:** `packages/backtest/src/matriz/oos.test.ts` › «C22 · error de la base sin secretos ni cuerpo»

*Tiempo y CLI*
- **C23** · Dado velas sintéticas generadas con semilla fija para los 5 activos de `base` (diario: cada día de lunes a
  viernes del 2004-01-01 al 2018-12-31; 4h: 6 velas por esos mismos días; `btcusdt` del 2016-01-01 al 2021-12-31),
  instrumentos completos y las estrategias, el motor y las métricas reales de `radar-core` (sin inyectar) · Cuando corre
  `correr --bloque base` · Entonces termina con código 0 en menos de 120 s y deja 30 carpetas en `results/` (aproximación
  en el gate de RF-10 «< 10 minutos»; la medición real es el log de la corrida de RF-18, S14)
  · **Verifica:** `packages/backtest/src/matriz/rendimiento.test.ts` › «C23 · bloque base del tamaño real en < 120 s»
- **C24** · Dada la CLI de `packages/backtest` · Cuando se busca la orden · Entonces `correr` está registrada y llama la
  función de `src/matriz/correr.ts`
  · **Verifica:** `grep -n "correr" packages/backtest/src/cli.ts` devuelve al menos una línea que registra la orden y otra
  que importa desde `./matriz/correr` (registrar una orden no tiene comportamiento propio aparte de C1–C22)

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** `correr --bloque prueba` escribe `preregistros.oos_corrido = true` en la base con la
  clave de servicio. Solo lo corre `backtest-corrida.yml` (RF-18) en el environment `dev` contra `iapro-dev`; los tests
  simulan `fetch` y nunca tocan una base (RT-08). Una vez marcado, el fuera de muestra no se repite (RN-25): si la
  simulación falla después de la marca, el fuera de muestra queda gastado (S13, P1). Ningún otro bloque escribe en la base
  ni en n8n; `results/` está fuera de git.
- **Riesgo de seguridad:** `SUPABASE_SECRET_KEY` solo se lee del entorno dentro de `oos.ts` y nunca se imprime (C22);
  ninguna URL ni ref de proyecto fijos en el código (skill `plataforma-datos`).
- **Riesgo de que la corrida automática no llegue a la Puerta 1:** con lo que dejan las specs hermanas, `base` falla en la
  validación previa (C13) hasta que se completen los `null` de `instruments.yaml` (`valor_por_paso` y `margen_pct` en los
  9 activos, `xauusd.tasa_corto`: RF-02 C8 y su P1) y existan velas 4h de `spx` y `ndx` (RF-04 P3); y `robustez` falla
  hasta que `params.yaml` traiga `robustez.variantes` (P2). Es la salida conservadora (no inventa ninguna regla ni valor),
  pero va a los pendientes del PR para que Sergio lo complete antes de mergear.
- **Nivel esperado:** **bajo** por el script (`packages/backtest/src/**` no está en la tabla de alto ni en
  `riesgo.reglas_proyecto`); el revisor-riesgo puede subirlo a **medio** por la escritura irreversible de `oos_corrido`
  (skill `plataforma-datos` §Qué mira). La tanda completa queda **alta** por otros bloques (`packages/backtest/config/**`,
  `supabase/migrations/**`, `pnpm-lock.yaml`, `.github/**`). Lo subiría en esta RF tocar `packages/backtest/config/**`
  (lo excluye §3 NO).
- **S1** · Los 5 activos del diseño son los de §6.2 con `no_visto = false`: `spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt`
  (RN-26 «5 activos»; RF-02 C8 (a)); `eurusd` entra aunque `activo_v1 = false` (D-02 solo afecta al vivo). Fuente: RN-24,
  RN-26, Spec §6.2.
- **S2** · Configuración de `base`: gestión `sin_be` y veto macro activo; RN-13 enuncia el veto como regla que «se quita»
  si empeora el PF, y RN-09 no da una variante por defecto (la sin gestión es la que no agrega nada). Las reglas de fin de
  semana (RN-12) rigen siempre. Ver P3.
- **S3** · «Agrupado» (RN-26 en `gestion`, RN-09 «agregado in-sample por estrategia») = las operaciones de las 10
  combinaciones de la estrategia (5 activos × 2 timeframes), cada una simulada por separado, juntas en una sola lista de
  métricas; `activo_id` y `timeframe` = `agrupado`. Así se mantienen las 12 y 6 corridas de RN-26. Ver P7.
- **S4** · «La mejor» variante (RN-09) = mayor `profit_factor` neto agregado, la misma métrica que RN-13 usa para el veto;
  empate → la primera de `params.gestion.variantes` (la menos intervenida). El veto se quita solo si el PF sin veto es
  estrictamente mayor. Ver P3.
- **S5** · BTC: el diseño es 2017–2021 (RN-24), así que su prueba empieza el 2022-01-01 para no repetir velas del diseño
  (§5.8 «Fuera de muestra no ciego»). Ver P4.
- **S6** · `run_id` = `codigo` de `backtests` (Spec §6.2 y ruta `/backtest/corridas/[codigo]` de §3.2), con la forma de C2;
  en `robustez` el sufijo es `r1`…`r6`, y después de `gestion` el sufijo es la variante elegida.
- **S7** · `sesgo`: D-01 ✅ da las fórmulas de `usd_bias`, `rates_bias`, `risk_bias`, pero la Spec no dice cómo filtran una
  señal (qué sesgo exige cada activo y dirección). Inventarlo sería una regla de trading nueva; no correrlo equivale a no
  adoptar el filtro («queda solo si mejora PF sin subir DD», RN-26), que no cambia ninguna regla. Ver P8.
- **S8** · Estrategia viva tras el diseño = la corrida agrupada de su configuración elegida (variante + veto) sale
  `aprobada` con la clasificación de RF-11 usando solo la sección `diseno` de `criteria.yaml` (robustez y no vistos aún no
  existen); combinación viva = estrategia viva × activo × timeframe con PF ≥ `decision.activo_pf_min` en esa corrida
  (RN-30, aplicado antes para no gastar el fuera de muestra en lo que no se operaría). Ver P7.
- **S9** · Las 6 variantes de robustez («±20 %», RN-26 y RN-28) las declara el pre-registro en
  `params.robustez.variantes` como 6 pares `{ ruta, valor }` dentro de ±20 % del valor base; la Spec no dice qué
  parámetros se mueven y elegirlos en el código sería ajustar después de ver (RN-31). Ver P2.
- **S10** · Tras la robustez, una combinación sigue viva si sus 6 corridas salen `aprobada` con la sección `robustez`; la
  estrategia sigue viva si tiene al menos una combinación viva y sus no vistos (4 activos, en los timeframes de sus
  combinaciones vivas, todo el histórico) salen `aprobada` con la sección `no_vistos` sobre las operaciones juntas («PF
  agrupado», RN-28). `portafolio` y `prueba` usan esas vivas. Ver P7.
- **S11** · La imagen de la curva es `equity.svg` (RF-10 permite PNG o SVG; el SVG se escribe como texto, sin
  dependencias). `trades.csv` usa las columnas de §7.5 precedidas de `activo,timeframe` (necesarias en las corridas
  agrupadas). `equity.csv` = capital tras cada operación cerrada. Fuente: Spec §3.3 RF-10, §7.5.
- **S12** · `params_hash` = `canonicalHash` del objeto de `params.yaml` (RF-02), el mismo en todas las corridas de una
  versión de parámetros («`params_hash` vigente», §3.2); lo que cambia entre corridas va en `variante`, `variante_gestion`
  y `veto_macro`. Ver P9.
- **S13** · Orden de `prueba`: variables → GET del vigente y sus comprobaciones → validación previa y vivas → si hay vivas,
  `PATCH` atómico (`oos_corrido=eq.false`) → simulación. Marcar antes de simular es lo conservador para un fuera de
  muestra ciego (nadie ve un resultado parcial y vuelve a correr). Ver P1.
- **S14** · La nube de la fábrica no tiene datos reales (RT-12): el «< 10 minutos» de la matriz completa se mide en el log
  de la primera corrida de `backtest-corrida.yml` (RF-18) y va a los pendientes del PR; C23 es la aproximación que el gate
  puede correr.

## 7. Preguntas abiertas
Todas con supuesto y sin bloquear (issue #7 §Respuestas: «toma el supuesto más conservador… y déjalo en los pendientes
del PR»). Son para Sergio en la lista de pendientes del PR.
- P1 · Si la corrida `prueba` falla después de marcar `oos_corrido` (p. ej. se cae el runner), ¿el fuera de muestra queda
  gastado o se permite repetirla? · **Bloquea:** no (S13) · **Se resuelve con:** Spec §5.3 RN-25 y §6.2 `preregistros`
- P2 · ¿Qué 6 parámetros (y con qué valores) son las «6 variantes ±20 %» de robustez de cada estrategia? Sin ellos en
  `params.yaml` antes del merge, `robustez` no corre · **Bloquea:** no (S9) · **Se resuelve con:** Spec §5.4 RN-26, §5.5
  RN-28 y RN-31; `prereg.md` «Variantes permitidas» (RN-25)
- P3 · ¿Con qué gestión y con o sin veto corre `base`, y qué métrica define «la mejor» variante de RN-09? · **Bloquea:**
  no (S2, S4) · **Se resuelve con:** Spec §5.1 RN-09 y RN-13, §5.4 RN-26
- P4 · El fuera de muestra de BTC, ¿empieza en 2019 (RN-24 literal, se solapa con su diseño 2017–2021) o en 2022? ·
  **Bloquea:** no (S5) · **Se resuelve con:** Spec §5.3 RN-24
- P5 · `base` necesita velas 4h de `^GSPC` y `^NDX`, que Yahoo no trae (RF-04 P3), y valores que `instruments.yaml` deja
  en `null`: ¿de dónde salen antes del merge? · **Bloquea:** no (C13 falla y avisa) · **Se resuelve con:** Spec §7.1,
  §5.4 RN-26, §15 D-02 y D-03; spec de RF-02 P1
- P6 · ¿La corrida base con 3.000 USD de RN-01 es un bloque más (RF-18 fija 30 filas en `base`) o queda para después? ·
  **Bloquea:** no (fuera de RF-10) · **Se resuelve con:** Spec §5.1 RN-01, §3.3 RF-18
- P7 (para RF-11, RF-12 e INT-1) · Las corridas agrupadas (`gestion`, `veto`, `portafolio`) no calzan con
  `backtests.timeframe {1d, 4h}` ni con un `activo_id` de `activos` (Spec §6.2), y «combinación viva» y «estrategia viva»
  no están definidas en la Spec · **Bloquea:** no (S3, S8, S10) · **Se resuelve con:** Spec §6.2, §5.4 RN-26, §5.5 RN-28
- P8 · ¿Cómo filtra el sesgo macro una señal (qué valor de `usd_bias`, `rates_bias`, `risk_bias` exige cada activo y
  dirección)? Mientras, `sesgo` no corre y el filtro no se adopta · **Bloquea:** no (S7) · **Se resuelve con:** Spec §5.4
  RN-26, §15 D-01, §5.7 RN-42
- P9 · `params_hash` de una corrida, ¿es el hash de `params.yaml` (uno por versión) o el de los parámetros efectivos de esa
  corrida (distinto en cada variante de robustez)? · **Bloquea:** no (S12) · **Se resuelve con:** Spec §5.4 RN-26, §6.2

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-10 tal como está en la Spec §3.3. El formato de `run_id` (S6), el orden de
  desempate de la variante (S4) y el archivo `summary.csv` (Spec §2.5 y §3.2, sin RF que lo nombre; lo escribe la matriz
  porque es la que llena `results/`) se fijan para que la salida sea determinista; no son reglas de trading nuevas.
