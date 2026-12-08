# Spec · bloque 5/9 · matriz de corridas y clasificación (tarea 7)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-10 · C1». -->

- **Bloque:** 5/9 · **RF:** RF-10, RF-11 · **Base:** no

---

<!-- 01-spec-RF-10.md -->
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
- **Spec §5.4 RN-26** (tabla de bloques y cantidades; `sesgo` «solo si D-01 está resuelto») · **RN-27** (métricas por
  corrida) · **§5.3 RN-24** (períodos: diseño 2005–2018, BTC 2017–2021; prueba 2019-01-01 a 2026-11-01; no vistos = todo
  el histórico) · **RN-25** (prueba se niega sin pre-registro firmado y se niega dos veces) · **§5.5 RN-28** (in-sample
  agrupando los 5 activos, «todos deben cumplirse», incluido «activos con PF ≥ 1,0: ≥ 3 de 5»; robustez en las 6
  variantes; no vistos PF agrupado) · **RN-30** (por activo dentro de una estrategia activa: PF ≥ 1,0) · **RN-31**
  (robustez pasa / no pasa; nunca se adopta una variante) · **§5.1 RN-09** (variante de gestión elegida en el agregado
  in-sample por estrategia) · **RN-11** (salida por EMA50 al cierre diario) · **RN-13** (veto con y sin; si empeora PF, se
  quita) · **RN-01** (capital 5.000 USD) · **RN-04** (clústeres y dirección USD) · **RN-19** (cierre de sesión).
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
  S1–S20 y P1–P12). ADR-002 (backtest en TypeScript) · ADR-001 (la base solo la escribe Actions). Tanda con llave: la
  fuente del requisito es la Spec (el plan `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` solo lista RF-10 en el bloque 5).
- Specs hermanas leídas (todas de esta tarea #7) y lo que dejan a RF-10, todo en el SÍ de abajo:
  - RF-02: el `--bloque prueba` y quién pone `oos_corrido`; `config.ts` (lee los yaml), `prereg.ts` (hash de los
    archivos), `cli.ts`; `params.yaml` trae `periodos.*`, `capital.base_usd`, `estadistica.{semilla,remuestreos}`,
    `veto_macro.*`, `gestion.variantes`, `stop.atr_periodo`, `portafolio.clusters.risk_on` y `portafolio.anti_usd_largos`;
    `instruments.yaml` trae `clase` y deja en `null` `valor_por_paso` y `margen_pct` en los 9 activos (su C8 (j)).
  - RF-04: velas en `data/velas/<activo>_<tf>.csv` con `ts_utc` = apertura; `events/{fomc,cpi,nfp}.csv` con
    `date_utc,event,source_url`; cierre de sesión en `src/velas/horario.ts`; su P3 (índices sin 4h) «afecta a RF-10».
  - RF-05: `Vela = { tiempoCierreUtc, open, high, low, close, cierreDiario }`, `Instrumento` con `clusters` y `usd` (sus
    S9 y S11; su P7 pregunta quién los escribe por activo), series `ema50` y `atr14` que «recibe la simulación».
  - RF-06: elegir la variante de gestión (→ RF-10); su P7: quién calcula y pasa `ema50` y `atr14` (en 4h, la diaria
    alineada con `alinearDiario`).
  - RF-07: «Leer `packages/backtest/events/*.csv` y pasarlos al motor, y correr el bloque `veto` con y sin (→ RF-10)».
  - RF-08: `calcularMetricas(operaciones, saltadas, opciones)` procesa en el orden recibido; ordenar es de quien llama;
    PF en USD con `resultado_usd`; «escribir `metrics.json` y la curva de portafolio (→ RF-10)».
  - RF-09: `Senal`, `velasDiarias` en 4h y `alinearDiario`; «armar las corridas por activo, timeframe y bloque (→ RF-10)».
  - RF-11: `clasificarBacktest(fila, criterios, contexto)`: la sección de `criteria.yaml` la elige `fila.periodo`.
  - RF-12: lee `metrics.json` y sube `trades.csv` y la curva (INT-1 une `equity.svg` y `agrupado`).
  - RF-13: usa `agrupar` y `pfPorCombinacion` de `src/matriz/` y la regla del veto elegido (su C4, C19 y S2).
  - RF-14: copia las columnas §7.5 de `trades.csv`. RF-18: corre los 8 bloques en orden y `subir` por carpeta.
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
  `activo_id`, `timeframe`, `periodo`, `variante`, `variante_gestion`, `veto_macro`, `fecha_inicio`, `fecha_fin` (S1–S6),
  con los períodos leídos de `params.periodos` (C31):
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
- Elecciones entre bloques, recalculadas desde `results/` (sin archivo de estado aparte): variante de gestión por
  estrategia (mayor `profit_factor`; empate: la primera en el orden de `params.gestion.variantes`), veto por estrategia
  (se quita solo si `profit_factor` sin veto > con veto), y combinaciones y estrategias vivas (S8–S10) con la clasificación
  de RF-11 inyectada como función y la regla «activos con PF ≥ 1,0» de RN-28.
- Funciones exportadas desde `src/matriz/elecciones.ts` para que el informe (RF-13) use las mismas: `pfPorCombinacion`,
  `agrupar` y `vetoElegido` (C25).
- Entrada de una corrida (`src/matriz/entrada.ts`): velas del CSV de RF-04 al tipo `Vela` de RF-05 (C26), instrumento de
  `instruments.yaml` y `params.portafolio` al tipo `Instrumento` de RF-05 (C27), series diarias `ema50` y `atr14` y, en 4h,
  `velasDiarias` para la estrategia (C28), y eventos macro de `events/*.csv` para el motor (C29).
- Una corrida: pasa a la estrategia (RF-09) también las velas anteriores a `fecha_inicio` (calentamiento), simula solo las
  señales cuya vela de señal cae entre `fecha_inicio` y `fecha_fin` (incluidas) con el motor (RF-05, RF-06, RF-07), y
  calcula las métricas de RN-27 con RF-08; capital inicial `params.capital.base_usd`; semilla y remuestreos de
  `params.estadistica`.
- Validación previa, antes de simular nada: cada archivo de velas que el plan necesita existe (en 4h, también el `1d` del
  mismo activo); cada instrumento del plan tiene no nulos `clase`, `valor_por_paso`, `margen_pct`, `costo_por_operacion`,
  `tasa_largo` y, si `permite_corto`, `tasa_corto`; y si alguna corrida del plan lleva `veto_macro: true`, cada archivo
  `events/<evento>.csv` de `params.veto_macro.eventos` existe y tiene al menos una fila. Si no, la orden falla nombrando el
  archivo o el activo y el campo, sin escribir en `results/`.
- Requisitos entre bloques: `veto` necesita `gestion`; `robustez` necesita `veto`; `no_vistos` necesita `robustez`;
  `portafolio` y `prueba` necesitan `no_vistos`. Sin ellos en `results/`, la orden falla nombrando el bloque que falta.
- Salida por corrida en `packages/backtest/results/<run_id>/`: `trades.csv`, `equity.csv`, `metrics.json`,
  `params_hash.txt`, `equity.svg` y `operaciones.json` (S11, S12, S15); y `packages/backtest/results/summary.csv` con una
  fila por corrida.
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
- Indicadores, estrategias, motor, gestión, vetos, métricas y el cierre de sesión (→ RF-01, RF-09, RF-05, RF-06, RF-07,
  RF-08, RF-04 de esta tanda #7 · Spec §3.3): RF-10 los importa y compone, no los reescribe, no los copia ni modifica sus
  archivos (`packages/radar-core/src/**`, `packages/backtest/src/velas/**`).
- Tocar `packages/backtest/config/**` (pre-registro, riesgo alto): RF-10 no agrega `robustez.variantes` ni completa los
  `null` de `instruments.yaml`; si faltan, el bloque falla y avisa (P2, P5).
- Inventar la regla de filtro del sesgo macro, las 6 variantes de robustez, velas 4h de `^GSPC` o `^NDX`, fechas de
  eventos o valores de instrumentos que la Spec no da (Respuestas del issue: supuesto conservador).
- La corrida base con capital 3.000 USD (RN-01): RF-18 fija «una corrida `base` … deja 30 filas» (P6).
- Elegir entre 4h y diario (RN-05) ni la decisión final por combinación (RN-30, RF-16).
- Bloque `guardian` (Fase 3, RN-33) y correr la matriz real en la nube de la fábrica (DE-12, RT-12).
- Dependencias nuevas (el SVG se escribe como texto; `fetch`, `node:fs` y `node:crypto` de Node 22 alcanzan), o modificar
  `prereg.ts` y `config.ts` de RF-02 (se importan tal cual).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/matriz/plan.ts` | crear | plan puro de cada bloque: corridas, `run_id`, períodos desde `params.periodos` (RN-24, RN-26) |
| `packages/backtest/src/matriz/plan.test.ts` | crear | C2, C3, C9, C10, C31 |
| `packages/backtest/src/matriz/elecciones.ts` | crear | variante de gestión, veto, vivas; exporta `pfPorCombinacion`, `agrupar`, `vetoElegido`; clasificador inyectado |
| `packages/backtest/src/matriz/elecciones.test.ts` | crear | C4, C5, C7, C8, C25 |
| `packages/backtest/src/matriz/entrada.ts` | crear | velas → `Vela`, yaml → `Instrumento`, series `ema50`/`atr14`, `velasDiarias`, eventos macro |
| `packages/backtest/src/matriz/entrada.test.ts` | crear | C26, C27, C28, C29 |
| `packages/backtest/src/matriz/corrida.ts` | crear | una corrida: entrada, calentamiento, filtro de período, estrategia + motor + métricas |
| `packages/backtest/src/matriz/corrida.test.ts` | crear | C12 |
| `packages/backtest/src/matriz/salida.ts` | crear | escribe `results/<run_id>/*` y `results/summary.csv` |
| `packages/backtest/src/matriz/salida.test.ts` | crear | C15, C16, C30 |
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

**Del cambio.** En todos, la raíz del paquete es una carpeta temporal del test con `config/`, `data/velas/`, `events/` y
`results/` de prueba (velas sintéticas, eventos inventados con al menos una fila por archivo, instrumentos con todos los
campos inventados salvo que el criterio diga otra cosa), `fetch` es un doble del test y, salvo C12, C23 y C26–C28, la
simulación de una corrida y el clasificador de RF-11 son funciones inyectadas. Se corren con
`pnpm --filter backtest exec vitest run src/matriz`. «Criterios» = `criteria.yaml` de RF-02 C7.

*Orden y plan*
- **C1** · Dado la orden `correr` · Cuando se llama con `--bloque guardian`, con `--bloque otro` y sin `--bloque` ·
  Entonces las tres terminan con código distinto de 0, el mensaje contiene los 8 valores válidos (`base`, `gestion`,
  `veto`, `sesgo`, `robustez`, `no_vistos`, `portafolio`, `prueba`), `results/` queda vacía y `fetch` no se llama
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C1 · bloque desconocido no corre nada»
- **C2** · Dado el plan del bloque `base` con el `params.yaml` de RF-02 · Cuando se pide · Entonces trae 30 corridas, una
  por cada combinación de E1, E2, E3 × `spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt` × `1d`, `4h`; `run_id` con la forma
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
  1,35 · Cuando se calcula el veto elegido con `vetoElegido` · Entonces E1 `false` (sin veto mejora el PF: se quita), E2
  `true` y E3 `true` (RN-13)
  · **Verifica:** `packages/backtest/src/matriz/elecciones.test.ts` › «C5 · el veto se quita solo si empeora el PF»
- **C6** · Dado `results/` vacía · Cuando corre `correr --bloque sesgo` · Entonces termina con código 0, la salida contiene
  «sesgo» y «sin regla de filtro en la Spec», no crea ninguna carpeta en `results/`, no llama la simulación ni `fetch`, y
  las elecciones posteriores usan sesgo `false` (S7)
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C6 · sesgo no se adopta sin regla»
- **C7** · Dado las corridas de `veto` de C5, un clasificador inyectado que devuelve `aprobada` para la corrida elegida de
  E1 (`veto-e1-…-sin`) y de E3 (`veto-e3-…-con`) y `descartada` para la de E2; en `operaciones.json` de la corrida elegida
  de E1 operaciones que dan PF por combinación `spx-1d` 1,2 · `spx-4h` 0,9 · `ndx-1d` 1,0 · `xauusd-1d` 1,5 y < 1,0 en las
  otras 6; y en la de E3 PF `spx-1d` 1,1 · `ndx-4h` 1,2 y < 1,0 en las otras 8 · Cuando se calculan las combinaciones vivas
  tras el diseño · Entonces el clasificador se llamó una vez por estrategia, con el objeto completo de los criterios y una
  fila con `periodo` `veto` y las métricas de la corrida elegida (RF-11 la juzga con `diseno.*`); E1 tiene vivas
  exactamente `spx-1d`, `ndx-1d`, `xauusd-1d` (PF ≥ `decision.activo_pf_min` = 1,0, RN-30; 3 activos ≥
  `diseno.activos_pf_1_min` = 3, RN-28); E2 ninguna; y E3 ninguna (aprobada, pero solo 2 activos con PF ≥ 1,0)
  · **Verifica:** `packages/backtest/src/matriz/elecciones.test.ts` › «C7 · vivas tras el diseño»
- **C8** · Dado las vivas de C7 para E1 y los `metrics.json` de sus 18 corridas de `robustez` (6 por combinación), con un
  clasificador inyectado que devuelve `descartada` solo para `robustez-e1-ndx-1d-r4` · Cuando se calculan las vivas tras
  la robustez · Entonces el clasificador se llamó 18 veces, una por corrida, con una fila de `periodo` `robustez`, y E1
  queda viva en `spx-1d` y `xauusd-1d`, no en `ndx-1d` (una sola variante caída descarta la combinación, RN-28 y RN-31)
  · **Verifica:** `packages/backtest/src/matriz/elecciones.test.ts` › «C8 · robustez pasa o no pasa en las 6 variantes»
- **C9** · Dado E1 viva en `spx-1d` y `xauusd-1d` y `params.robustez.variantes` con 6 entradas `{ ruta, valor }` (p. ej.
  `{ ruta: e1.ema.0, valor: 16 }`) cuyo valor está a no más de 20 % del valor base de esa ruta · Cuando se pide el plan
  `robustez` · Entonces trae 12 corridas `robustez-e1-<activo>-1d-r1` … `-r6`, `periodo` `robustez`, fechas de diseño,
  y la corrida `rK` usa los parámetros de `params.yaml` con solo la ruta de la entrada K cambiada a su valor; y Dado
  `params.robustez.variantes` ausente, `null`, con 5 entradas (distinto de `robustez.variantes` = 6 de los criterios) o
  con una entrada a más de 20 % del base, Cuando corre `correr --bloque robustez`, Entonces termina con código distinto
  de 0, el mensaje contiene `params.robustez.variantes` y no se crea ninguna carpeta `robustez-*` (S9)
  · **Verifica:** `packages/backtest/src/matriz/plan.test.ts` › «C9 · plan robustez con las 6 variantes declaradas»
- **C10** · Dado E1 con vivas `spx-1d` y `btcusdt-1d` tras la robustez, la variante elegida `be_1r`, y un clasificador que
  aprueba sus no vistos · Cuando se piden los planes `no_vistos`, `portafolio` y `prueba` · Entonces `no_vistos` trae
  4 corridas `no_vistos-e1-<dax|usdjpy|ethusdt|xagusd>-1d-be_1r`, `periodo` `no_visto`, con `fecha_inicio` y `fecha_fin` =
  primera y última vela de cada archivo; la evaluación llama al clasificador con una fila de `periodo` `no_visto` cuyas
  métricas son las que devuelve `agrupar` con los `codigo` de las 4 corridas; `portafolio` trae 1 corrida
  `portafolio-e1-agrupado-agrupado-be_1r`, `periodo` `portafolio`, fechas de diseño, con `spx-1d` y `btcusdt-1d`; y
  `prueba` trae `prueba-e1-spx-1d-be_1r` (`2019-01-01` / `2026-11-01`) y `prueba-e1-btcusdt-1d-be_1r` (`2022-01-01` /
  `2026-11-01`), `periodo` `prueba` (S5, S10)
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
- **C13** · Dado un `instruments.yaml` de prueba con `spx.valor_por_paso: null` (y, en otros casos, `xauusd.tasa_corto:
  null` con `permite_corto: true`; `eurusd` sin `clase`; sin `data/velas/ndx_4h.csv`; con `data/velas/xauusd_4h.csv` pero
  sin `data/velas/xauusd_1d.csv`) · Cuando corre `correr --bloque base` · Entonces termina con código distinto de 0; el
  mensaje contiene `spx` y `valor_por_paso` (o `xauusd` y `tasa_corto`, `eurusd` y `clase`, `ndx_4h.csv`, `xauusd_1d.csv`);
  la simulación inyectada no se llamó ni una vez y `results/` queda sin carpetas nuevas
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C13 · validación previa de velas e instrumentos»
- **C14** · Dado `results/` sin las corridas del bloque requisito · Cuando corre `--bloque veto` (sin `gestion`),
  `robustez` (sin `veto`), `no_vistos` (sin `robustez`), `portafolio` (sin `no_vistos`) y `prueba` (sin `no_vistos`) ·
  Entonces cada una termina con código distinto de 0, el mensaje nombra el bloque que falta (`gestion`, `veto`,
  `robustez`, `no_vistos`, `no_vistos`), no se crea ninguna carpeta y en `prueba` no hay `PATCH`
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C14 · requisitos entre bloques»

*Salida*
- **C15** · Dado una corrida simulada con 3 operaciones y un `params.yaml` de prueba · Cuando se escribe su salida ·
  Entonces `results/<run_id>/` tiene exactamente `trades.csv`, `equity.csv`, `metrics.json`, `params_hash.txt`,
  `equity.svg` y `operaciones.json`; `trades.csv` tiene encabezado `activo,timeframe,` seguido de las columnas de
  operaciones de Spec §7.5 (de `trade_id` a `params_hash`, en ese orden, sin columnas después) y 3 filas; `equity.csv`
  tiene encabezado `ts_utc,capital_usd`, una fila inicial con `fecha_inicio` y `params.capital.base_usd` y una por
  operación cerrada en orden de `exit_ts`; `metrics.json` tiene las claves `codigo`, `estrategia_id`, `activo_id`,
  `timeframe`, `periodo`, `variante`, `variante_gestion`, `veto_macro`, `params_hash`, `fecha_inicio`, `fecha_fin` y las de
  métricas de `backtests` (Spec §6.2: `operaciones`, `saltadas_por_tamano`, `profit_factor`, `retorno_neto_pct`,
  `drawdown_max_pct`, `acierto_pct`, `ratio_promedio`, `expectativa_r`, `t_stat`, `peor_anio_pct`, `mayor_ganadora_pct`,
  `racha_perdedora`, `costo_promedio_r`, `dias_promedio`, `mc_dd_p95`, `mc_pf_p5`), además de las otras claves que
  devuelve `calcularMetricas` de RF-08 (`retorno_por_anio`, `costo_promedio_r_spread`, `costo_promedio_r_financiacion`)
  con sus mismos valores; `params_hash.txt` es exactamente el `canonicalHash` del objeto de `params.yaml` (64 caracteres
  `[0-9a-f]`) seguido de un salto de línea, igual al `params_hash` de `metrics.json` y de cada fila de `trades.csv`;
  `equity.svg` empieza con `<svg`, trae `xmlns="http://www.w3.org/2000/svg"` y un `<polyline` cuyo atributo `points` tiene
  tantos pares como filas de datos tiene `equity.csv`; y `operaciones.json` es `{ "operaciones": [...], "saltadas": [...] }`
  con las 3 operaciones (cada una con `activo`, `timeframe`, `llenado`, `salida`, `resultado_usd`, `r_neto`, `costos_usd`,
  `financiacion_usd`, `riesgo_usd`) y las saltadas con su `motivo`
  · **Verifica:** `packages/backtest/src/matriz/salida.test.ts` › «C15 · archivos de una corrida»
- **C16** · Dado `results/` con las carpetas `base-e1-spx-1d-base` y `base-e2-ndx-4h-base` y una corrida nueva
  `veto-e1-agrupado-agrupado-con` · Cuando se escribe la salida · Entonces `results/summary.csv` tiene como encabezado las
  claves de `metrics.json` de C15 hasta `mc_pf_p5`, en ese orden (sin las claves extra de RF-08), y 3 filas, una por
  carpeta, ordenadas por `codigo`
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
  instrumentos completos, eventos inventados y las estrategias, el motor y las métricas reales de `radar-core` (sin
  inyectar) · Cuando corre `correr --bloque base` · Entonces termina con código 0 en menos de 120 s y deja 30 carpetas en
  `results/` (aproximación en el gate de RF-10 «< 10 minutos»; la medición real es el log de la corrida de RF-18, S14)
  · **Verifica:** `packages/backtest/src/matriz/rendimiento.test.ts` › «C23 · bloque base del tamaño real en < 120 s»
- **C24** · Dada la CLI de `packages/backtest` · Cuando se busca la orden · Entonces `correr` está registrada y llama la
  función de `src/matriz/correr.ts`
  · **Verifica:** `grep -n "correr" packages/backtest/src/cli.ts` devuelve al menos una línea que registra la orden y otra
  que importa desde `./matriz/correr` (registrar una orden no tiene comportamiento propio aparte de C1–C22)

*Funciones compartidas con el informe (RF-13)*
- **C25** · Dado `results/` con `no_vistos-e1-dax-1d-be_1r` (operaciones con `salida` 2010-03-01 y 2012-05-01, una saltada
  `margen`) y `no_vistos-e1-usdjpy-1d-be_1r` (operaciones con `salida` 2011-01-01 y 2012-05-01, sin saltadas), y un
  `calcularMetricas` espía · Cuando se llama `agrupar(["no_vistos-e1-usdjpy-1d-be_1r", "no_vistos-e1-dax-1d-be_1r"],
  <carpeta results>)` · Entonces `calcularMetricas` recibe las 4 operaciones ordenadas por `salida` ascendente y, a igual
  `salida`, primero la de la corrida que va antes en la lista (usdjpy antes que dax el 2012-05-01), 1 saltada y las
  opciones `capital_inicial` = `params.capital.base_usd`, `semilla` = `params.estadistica.semilla`, `remuestreos` =
  `params.estadistica.remuestreos`, y `agrupar` devuelve lo que devuelve `calcularMetricas`; y Dado la carpeta de C7 de E1,
  Cuando se llama `pfPorCombinacion(<carpeta de veto-e1-agrupado-agrupado-sin>)`, Entonces devuelve un objeto con una clave
  `<activo>-<timeframe>` por combinación presente en su `operaciones.json` (`spx-1d` → 1,2 …) y `null` donde
  `calcularMetricas` da `profit_factor` `null`; las tres (`agrupar`, `pfPorCombinacion`, `vetoElegido`) se exportan desde
  `src/matriz/elecciones.ts`
  · **Verifica:** `packages/backtest/src/matriz/elecciones.test.ts` › «C25 · agrupar y PF por combinación exportados»

*Entrada de una corrida*
- **C26** · Dado `xauusd` con `session_close_utc` {invierno `22:00`, verano `21:00`} y `xauusd_1d.csv` con velas de
  `ts_utc` `2024-01-14T22:00:00Z` y `2024-07-14T21:00:00Z`, `xauusd_4h.csv` con las 6 velas de `2024-01-14T22:00:00Z` a
  `2024-01-15T18:00:00Z`, y `btcusdt` (`session_close_utc: null`) con una vela 1d de `ts_utc` `2024-01-15T00:00:00Z` ·
  Cuando se leen las velas de la corrida · Entonces las velas 1d de `xauusd` tienen `tiempoCierreUtc` `2024-01-15T22:00:00Z`
  y `2024-07-15T21:00:00Z` (primer cierre de sesión posterior a `ts_utc`, con el horario de `src/velas/horario.ts` de
  RF-04) y `cierreDiario` `true`; la de `btcusdt` `2024-01-16T00:00:00Z` (`ts_utc` + 24 h); las 4h tienen `tiempoCierreUtc`
  = `ts_utc` + 4 h y solo la de `2024-01-15T18:00:00Z` tiene `cierreDiario` `true` (su cierre es el de la vela diaria);
  `open`, `high`, `low` y `close` son los números del CSV
  · **Verifica:** `packages/backtest/src/matriz/entrada.test.ts` › «C26 · velas del CSV al tipo Vela con su cierre»
- **C27** · Dado `params.portafolio.clusters.risk_on` = `[spx, ndx, btcusdt]`, `params.portafolio.anti_usd_largos` =
  `[eurusd, xauusd, spx, ndx, btcusdt]` y los instrumentos de prueba · Cuando se arma el `Instrumento` de RF-05 de cada
  activo · Entonces `spx` tiene `clusters` {largo: [`risk_on`, `anti_usd`], corto: [`risk_on`]} y `usd` {largo `contra`,
  corto `favor`}; `btcusdt` {largo: [`risk_on`, `anti_usd`], corto: []} (no permite corto); `xauusd` {largo: [`anti_usd`],
  corto: []} y `usd` {`contra`, `favor`}; `usdjpy` {largo: [], corto: []} y `usd` {`null`, `null`} (S16); y `clase`,
  `permiteCorto`, `valorPorPaso`, `costo` {valor, unidad}, `tasaLargo`, `tasaCorto`, `margenPct` y `stopTopePct` son los del
  yaml, sin cambio (RF-05 S9 y S11)
  · **Verifica:** `packages/backtest/src/matriz/entrada.test.ts` › «C27 · instrumento desde los yaml»
- **C28** · Dado `xauusd` con velas 1d y 4h sintéticas y `params.stop.atr_periodo` 14 · Cuando se arma la entrada de una
  corrida `1d` y de una `4h` · Entonces en `1d` la simulación recibe `ema50` = EMA de 50 y `atr14` = ATR de 14 de RF-01
  sobre las velas 1d, y la estrategia no recibe `velasDiarias`; en `4h` la estrategia recibe `velasDiarias` = las velas 1d
  de C26, y la simulación recibe `ema50` y `atr14` diarios alineados a cada vela 4h con `alinearDiario` de RF-09 (`NaN`
  antes de la primera vela diaria cerrada) (RN-11, RF-06 P7)
  · **Verifica:** `packages/backtest/src/matriz/entrada.test.ts` › «C28 · series diarias para el motor y la estrategia»
- **C29** · Dado `events/fomc.csv` con `2024-03-20`, `events/cpi.csv` con `2024-04-10` y `events/nfp.csv` con `2024-04-05`
  (y `params.veto_macro.eventos` = `[fomc, cpi, nfp]`) · Cuando se arma la entrada de una corrida con `veto_macro: true` y
  de otra con `false` · Entonces la simulación recibe `eventosMacro` con las 3 fechas como `{ fechaUtc, evento }` en orden
  de fecha, y `vetoMacro` `true` en la primera y `false` en la segunda; y Dado `events/cpi.csv` solo con el encabezado
  `date_utc,event,source_url`, Cuando corre `correr --bloque base`, Entonces termina con código distinto de 0, el mensaje
  contiene `cpi.csv` y la simulación no se llama (sin fechas, el veto no se puede probar: RF-04, RN-13)
  · **Verifica:** `packages/backtest/src/matriz/entrada.test.ts` › «C29 · eventos macro para el veto»
- **C30** · Dado una operación simulada de E1 en `spx` `1d` con señal larga en la vela del 2010-03-01 (índice 1.500 de las
  velas, `nivel` 1.105, `stop` 1.090, `objetivo` 1.135), llenada al open 1.107 el 2010-03-02, salida por objetivo el
  2010-03-09, `pasos` 2, `riesgo_usd` 50, `costos_usd` 5, `financiacion_usd` 2,5, `resultado_usd` 92,5 y capital antes de
  la operación 5.000 · Cuando se escribe su fila de `trades.csv` · Entonces `activo` `spx`, `timeframe` `1d`, `side` =
  `direccion` de la señal, `signal_ts` = `tiempoCierreUtc` de la vela de señal, `entry_level` 1105, `stop_level` 1090,
  `tp_level` 1135, `fill_price` 1107, `gap_fill` `true` (llenado ≠ `nivel`), `exit_reason` `tp`, `days_held` = (salida −
  llenado) en días de 86.400 s, `steps` 2, `risk_pct` 1 (50 ÷ 5.000 × 100), `cost_spread_r` 0.1 (5 ÷ 50), `cost_funding_r`
  0.05, `r_net` 1.85 (92,5 ÷ 50) y `r_gross` 2 (`r_net` + `cost_spread_r` + `cost_funding_r`); `ema20`, `ema50`, `ema200`,
  `rsi14` y `atr14` = valor de esas series de RF-01 en el índice de la señal; `tramo_len`, `tramo_high` y `tramo_low` vacíos
  si la señal no los trae (S17); números con `String(n)` y `null` como celda vacía
  · **Verifica:** `packages/backtest/src/matriz/salida.test.ts` › «C30 · columnas de una operación en trades.csv»
- **C31** · Dado un `params.yaml` de prueba con `periodos.diseno` `["2006-01-01", "2017-12-31"]`, `periodos.diseno_btc`
  `["2018-01-01", "2020-12-31"]` y `periodos.prueba` `["2019-01-01", "2026-11-01"]` · Cuando se piden los planes `base` y
  `prueba` (E1 viva en `spx-1d` y `btcusdt-1d`) · Entonces `base` usa `2006-01-01` / `2017-12-31` y, en `btcusdt`,
  `2018-01-01` / `2020-12-31`; `prueba-e1-spx-1d-…` usa `2019-01-01` / `2026-11-01` y `prueba-e1-btcusdt-1d-…`
  `2021-01-01` / `2026-11-01` (el día siguiente al fin de su diseño, porque cae después del inicio de `periodos.prueba`;
  S5): ninguna fecha está escrita en el código
  · **Verifica:** `packages/backtest/src/matriz/plan.test.ts` › «C31 · períodos leídos de params.yaml»

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** `correr --bloque prueba` escribe `preregistros.oos_corrido = true` en la base con la
  clave de servicio. Solo lo corre `backtest-corrida.yml` (RF-18) en el environment `dev` contra `iapro-dev`; los tests
  simulan `fetch` y nunca tocan una base (RT-08). Una vez marcado, el fuera de muestra no se repite (RN-25): si la
  simulación falla después de la marca, el fuera de muestra queda gastado (S13, P1). Ningún otro bloque escribe en la base
  ni en n8n; `results/` está fuera de git.
- **Riesgo de seguridad:** `SUPABASE_SECRET_KEY` solo se lee del entorno dentro de `oos.ts` y nunca se imprime (C22);
  ninguna URL ni ref de proyecto fijos en el código (skill `plataforma-datos`).
- **Riesgo de que la corrida automática no llegue a la Puerta 1:** con lo que dejan las specs hermanas, `base` falla en la
  validación previa (C13, C29) hasta que se completen los `null` de `instruments.yaml` (`valor_por_paso` y `margen_pct` en
  los 9 activos, `xauusd.tasa_corto`: RF-02 C8 (j) y su P1), existan velas 4h de `spx` y `ndx` (RF-04 P3) y los
  `events/*.csv` tengan fechas (RF-04 S4 y P2); y `robustez` falla hasta que `params.yaml` traiga `robustez.variantes`
  (P2). Es la salida conservadora (no inventa ninguna regla ni valor), pero va a los pendientes del PR para que Sergio lo
  complete antes de mergear.
- **Riesgo de coordinación (tanda):** RF-13, RF-16 e INT-1 citan por número C2, C3, C5, C7, C10, C15, C16 y S3, S4, S8,
  S10, S12 de esta spec: esos números no cambian. `operaciones.json` es un archivo más en la carpeta de la corrida: `subir`
  (RF-12) solo exige los suyos y no lo sube; `trades.csv` mantiene solo las columnas §7.5 que copia RF-14.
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
  métricas con el orden de `agrupar` (C25); `activo_id` y `timeframe` = `agrupado` en `metrics.json` (INT-1 lo envía como
  `null` a la base). Así se mantienen las 12 y 6 corridas de RN-26. Ver P7.
- **S4** · «La mejor» variante (RN-09) = mayor `profit_factor` neto agregado, la misma métrica que RN-13 usa para el veto;
  empate → la primera de `params.gestion.variantes` (la menos intervenida). El veto se quita solo si el PF sin veto es
  estrictamente mayor. Ver P3.
- **S5** · BTC: el diseño es 2017–2021 (RN-24), así que su prueba empieza el día siguiente al fin de su diseño (con el
  `params.yaml` de RF-02, el 2022-01-01) para no repetir velas del diseño (§5.8 «Fuera de muestra no ciego»); en general,
  inicio de la prueba = el mayor entre el inicio de `periodos.prueba` y el día siguiente al fin del diseño del activo. Ver P4.
- **S6** · `run_id` = `codigo` de `backtests` (Spec §6.2 y ruta `/backtest/corridas/[codigo]` de §3.2), con la forma de C2;
  en `robustez` el sufijo es `r1`…`r6`, y después de `gestion` el sufijo es la variante elegida.
- **S7** · `sesgo`: D-01 ✅ da las fórmulas de `usd_bias`, `rates_bias`, `risk_bias`, pero la Spec no dice cómo filtran una
  señal (qué sesgo exige cada activo y dirección). Inventarlo sería una regla de trading nueva; no correrlo equivale a no
  adoptar el filtro («queda solo si mejora PF sin subir DD», RN-26), que no cambia ninguna regla. Ver P8.
- **S8** · Estrategia viva tras el diseño = la corrida agrupada de su configuración elegida (variante + veto) sale
  `aprobada` con la clasificación de RF-11 (fila con `periodo` `veto`, juzgada con `diseno.*`) **y** tiene al menos
  `diseno.activos_pf_1_min` activos del diseño con alguna combinación de PF ≥ `decision.activo_pf_min` en esa corrida (RN-28
  «todos deben cumplirse»; RF-11 deja ese criterio fuera; es la misma regla que RF-13 S4); combinación viva = estrategia
  viva × activo × timeframe con PF ≥ `decision.activo_pf_min` en esa corrida (RN-30, aplicado antes para no gastar el
  fuera de muestra en lo que no se operaría). Ver P7.
- **S9** · Las 6 variantes de robustez («±20 %», RN-26 y RN-28) las declara el pre-registro en
  `params.robustez.variantes` como 6 pares `{ ruta, valor }` dentro de ±20 % del valor base; la Spec no dice qué
  parámetros se mueven y elegirlos en el código sería ajustar después de ver (RN-31). Ver P2.
- **S10** · Tras la robustez, una combinación sigue viva si sus 6 corridas salen `aprobada` con `periodo` `robustez`; la
  estrategia sigue viva si tiene al menos una combinación viva y sus no vistos (4 activos, en los timeframes de sus
  combinaciones vivas, todo el histórico) salen `aprobada` con `periodo` `no_visto` sobre las operaciones juntas de
  `agrupar` («PF agrupado», RN-28). `portafolio` y `prueba` usan esas vivas. Ver P7.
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
- **S15** · `operaciones.json` guarda las operaciones y saltadas del motor con los campos en USD que `calcularMetricas`
  necesita (RF-08 S3: PF en USD) y que las columnas de §7.5 no traen; así `agrupar` y `pfPorCombinacion` recalculan sin
  volver a simular y sin agregar columnas a `trades.csv`. Fuente: Spec §7.5; `01-spec-RF-08.md` S3 y S7.
- **S16** · Dirección USD y clústeres por activo salen de `params.portafolio`: largo de un activo de `anti_usd_largos` =
  `contra` y su corto = `favor`; el resto `null` (no cuenta en el riesgo neto USD); `risk_on` en largo y corto, `anti_usd`
  solo en largo; corto vacío si el activo no permite corto. Es lo que fijan RF-05 S9 y S11 para los 5 del diseño; para
  los no vistos (`usdjpy`, `dax`, `ethusdt`, `xagusd`) RN-04 no dice nada. Ver P11.
- **S17** · Las columnas `tramo_len`, `tramo_high` y `tramo_low` (§7.5) quedan vacías: la `Senal` de RF-09 no trae el tramo
  y recalcularlo en la matriz sería una segunda copia de la regla de E1. `gap_fill` = el precio de llenado es distinto de
  `nivel`. `risk_pct` = `riesgo_usd` ÷ capital cerrado antes del llenado × 100. Ver P10.
- **S18** · Hora de cierre de una vela: 1d = primer cierre de sesión posterior a `ts_utc` según `src/velas/horario.ts`
  (RF-04, mismo horario con que se armó la vela), o `ts_utc` + 24 h si `session_close_utc` es `null`; 4h = `ts_utc` + 4 h;
  `cierreDiario` de una 4h = su cierre coincide con el de una vela 1d del mismo activo. Fuente: RN-19, `01-spec-RF-04.md`
  §3 y S1, `01-spec-RF-05.md` §3 (`Vela`).
- **S19** · `ema50` y `atr14` del motor son series diarias (RN-11 «al cierre diario»; RF-06 S3 y P7), con 50 velas (RN-11
  lo nombra con su número) y `stop.atr_periodo`; en 4h se alinean con `alinearDiario`. Fuente: Spec §5.1 RN-09, RN-11.
- **S20** · Un archivo de eventos sin filas con una corrida de veto activo hace fallar la validación: un veto sin fechas
  daría el mismo resultado con y sin veto y RN-13 elegiría mal. Fuente: RN-13; `01-spec-RF-04.md` S4 y P2. Ver P12.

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
- P10 (para RF-09 y RF-14) · Las columnas `tramo_len`, `tramo_high` y `tramo_low` de §7.5 no las trae la señal de RF-09:
  ¿quedan vacías (S17) o E1 debe devolver su tramo en la señal? · **Bloquea:** no (S17) · **Se resuelve con:** Spec §7.5,
  §5.2 RN-20; `01-spec-RF-09.md` §3
- P11 · Para los no vistos, ¿qué clúster y qué dirección USD tienen USD/JPY, DAX, ETH y plata en el portafolio (RN-04 solo
  nombra los 5 del diseño)? Esta spec no les pone ninguno (S16) · **Bloquea:** no (los no vistos corren de a un activo) ·
  **Se resuelve con:** Spec §5.1 RN-04; `01-spec-RF-05.md` P4 y P7
- P12 · Con `events/*.csv` solo con encabezado (RF-04 S4), `base`, `gestion` y `veto` no corren (S20): ¿Sergio los carga
  antes del merge o se acepta correr sin veto? · **Bloquea:** no · **Se resuelve con:** Spec §7.1 (respaldo a mano), RN-13;
  `01-spec-RF-04.md` P2

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-10 tal como está en la Spec §3.3. El formato de `run_id` (S6), el orden de
  desempate de la variante (S4), el orden de `agrupar` (C25), `operaciones.json` (S15) y el archivo `summary.csv` (Spec
  §2.5 y §3.2, sin RF que lo nombre; lo escribe la matriz porque es la que llena `results/`) se fijan para que la salida
  sea determinista y recalculable; no son reglas de trading nuevas.

---

<!-- 01-spec-RF-11.md -->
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
- Spec §5.5 RN-28 (criterios in-sample), RN-29 (fuera de muestra), RN-30 (solo `aprobada`/`descartada`; «No existe observación»), RN-31 (robustez) · §5.4 RN-26 (bloques y periodos de la matriz), RN-27 (métricas por corrida).
- Spec §6 (convenciones) · §6.2 filas `criterios` («`clasificar_backtest()` usa el vigente al insertar y guarda `criterios_version` en la fila») y `backtests` (columnas, `UNIQUE (estrategia_id, activo_id, timeframe, periodo, variante, params_hash)`, «trigger `clasificar_backtest()` al insertar») · §6.1 (RLS, `es_lector()`).
- Spec §10 RNF-01 (un solo código para backtest y radar), RNF-02 (determinismo), RNF-03 (idempotencia), RNF-04 (RLS) · §11 RT-01 (radar-core sin `node:*`, `npm:*`, `jsr:*`), RT-08 (tests sin base remota).
- Spec §3.4 (bloque 5) y §16.4 (tanda) · plan de la llave `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` fila RF-11 (solo índice: «si algo choca, manda la Spec»).
- Issue #7 §Respuestas, última línea: «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que no cambia ninguna regla de trading) y déjalo en los pendientes del PR». Por eso los huecos de §7 no bloquean: llevan su supuesto en §6.
- Specs hermanas de esta tanda (las `01-spec-<RF>.md` de la tarea 7):
  - RF-02: su C7 fija las claves y valores de `criteria.yaml`; su §3 NO deja aquí «la tabla `criterios` y `clasificar_backtest()` (→ RF-11)»; su `0003_preregistros.sql` crea `preregistros` (C18), a la que apunta `backtests.preregistro_id`.
  - RF-12: su §3 NO deja aquí `criterios`, la función y el trigger y el cálculo de `clasificacion`, `motivo` y `criterios_version`; su C13 y C14 fijan el esquema final de `backtests` (con `activo_id`, `timeframe`, `variante`, `preregistro_id`, `clasificacion`, `motivo` y `criterios_version` que admiten `null`, y `params_hash` con check de 64 hex) y su S6 dice que, si RF-11 ya creó la tabla, `0005` solo la completa. Esta spec crea `backtests` con ese mismo esquema (C12) para que el pgTAP de los dos bloques mida lo mismo.
  - RF-10: su §3 NO deja aquí la clasificación y su S8–S10 llaman `clasificarBacktest()` con las secciones `diseno`, `robustez` y `no_vistos` (también sobre corridas agrupadas). Escribe `agrupado` en `metrics.json`; INT-1 (§3 SÍ y S3) lo envía como `null`.
  - RF-13 (formato del motivo, `String(n)`), RF-16 C7 (usa el fixture de 30 filas) y RF-18 S4 y C5 (`corrida firmar` carga la fila `criterios` versión 1 desde `criteria.yaml`).
- ADR-001 (la migración llega a `iapro-dev` solo por GitHub Actions) · ADR-002 (backtest en TypeScript).
- Skills `plataforma-datos` (RLS, `search_path = ''`, pgTAP, mocks, `supabase/migrations/**` alto), `stack-app` (radar-core sin dependencias, Vitest co-ubicado, `pnpm deno:check`), `reglas-proyecto` (la base decide).
- Mapa: RF-11, RN-28 y RN-29 sin ⚠.
- Nota de lectura: el comentario de `supabase/migrations/0002_backtest.sql:4-5` deja `criterios` y `backtests` para el bloque 6 (RF-12); el «Listo cuando» de RF-11 exige el trigger al insertar en `backtests` probado con pgTAP, así que ambas tablas entran aquí (bloque 5). 0002 no se edita (ya aplicada en `dev`).

## 3. Alcance
**SÍ**
- `clasificarBacktest(fila, criterios, contexto)` en `packages/radar-core/src/clasificacion/`: función pura y determinista que devuelve `{ clasificacion, motivo }` con las reglas de C1–C9; exportada desde `src/mod.ts`; sin imports `node:*`/`npm:*`/`jsr:*`.
- Formato único del motivo, igual en TS y en SQL: `<ruta del criterio>: valor <v>, umbral <op> <u>` (ruta = la clave de `criteria.yaml`; `<v>` y `<u>` = número en su forma decimal más corta, o `null`; `<op>` ∈ `>=`, `<=`, `>`, `<`); `motivo` vacío ⇔ `aprobada`; orden fijo de los motivos (C3).
- Fixture compartido de exactamente 30 filas en `packages/radar-core/fixtures/clasificacion/filas.json`, con los criterios (= `criteria.yaml` completo) y el resultado esperado de cada fila escrito a mano; cada fila trae además su identidad válida para el esquema final (C10); lo usan el Vitest de radar-core, el pgTAP y RF-16.
- Migración `0004_backtests.sql`: tabla `criterios` y tabla `backtests` con el esquema completo de C12 (el mismo que mide RF-12 C13 y C14, con la unicidad `nulls not distinct`), RLS de solo lectura, un solo `criterios` vigente, y la función de trigger `clasificar_backtest()` (`before insert` en `backtests`) que fija `clasificacion`, `motivo` y `criterios_version` con la misma regla; sin criterios vigentes, el insert falla.
- pgTAP `0004_backtests.test.sql` que inserta las 30 filas del fixture y compara `clasificacion` y `motivo` con lo esperado.
- Un test en `packages/backtest` que ata las tres copias: los criterios del fixture son iguales a `config/criteria.yaml` y el pgTAP trae cada `codigo` y cada motivo esperado del fixture.

**NO**
- La decisión por combinación y por estrategia (agrupar los 5 activos, «activos con PF ≥ 1,0: ≥ 3 de 5», desplome de una variante de robustez RN-31, Puerta 1), la tabla `combinaciones` y `decidir_combinacion()` (→ RF-16 de esta tanda #7 · Spec §3.3 RF-16, §5.5 RN-30): aquí se clasifica cada fila con sus propias métricas.
- Escribir filas en `backtests` desde la CLI, el upsert por la unicidad, el bucket de Storage, `csv_url`/`curva_url` y las filas de catálogo de `estrategias` y `activos` en una migración (→ RF-12 de esta tanda #7 · Spec §3.3 RF-12): aquí solo existen las tablas y el trigger.
- Cargar la fila de `criterios` desde `criteria.yaml` en `iapro-dev` (→ RF-18 de esta tanda #7, orden `corrida firmar` · Spec §3.3 RF-18, §6.2 `criterios`).
- Traducir `agrupado` de `metrics.json` a `null` al subir (→ INT-1 de esta tanda #7 · Spec §6.2 `backtests`).
- Calcular las métricas de una corrida (→ RF-08 de esta tanda #7 · Spec §3.3 RF-08) o correr la matriz y llamar a `clasificarBacktest()` desde `pnpm backtest correr` (→ RF-10 de esta tanda #7, mismo bloque 5 · Spec §3.3 RF-10).
- Mostrar la clasificación en IF-01 (→ RF-15 de esta tanda #7 · Spec §3.3 RF-15) o guardar la evaluación de los criterios que sí se cumplen (pregunta P1 de RF-15).
- Criterios para el periodo `guardian` (Fase 3, RN-33; la Tanda 1 no lo corre: C9).
- Cambiar `criteria.yaml`, `params.yaml`, `instruments.yaml` o `prereg.md` (pre-registro de RF-02), editar `0002_backtest.sql` o `0003_preregistros.sql`, tocar `supabase/seed.sql`, `package.json` raíz o `.github/`.
- Una categoría intermedia («observación») o un puntaje: solo `aprobada` / `descartada` (RN-28, RN-30).
- Reclasificar al actualizar una fila (Spec §6.2: «al insertar»).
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
objeto con todas las claves de `criteria.yaml` (RF-02 C7); las que usa la clasificación: `diseno.operaciones_min` 300,
`diseno.profit_factor_min` 1.3, `diseno.t_stat_min` 2, `diseno.expectativa_r_min` 0.2, `diseno.expectativa_r_min_larga`
0.35, `diseno.duracion_larga_dias` 10, `diseno.mc_dd_p95_max_pct` 25, `diseno.mc_pf_p5_min` 1.1,
`diseno.peor_anio_min_pct` -8, `diseno.mayor_ganadora_max_pct` 25, `robustez.pf_mayor_que` 1.15,
`robustez.dd_menor_que_pct` 20, `no_vistos.pf_min` 1.1, `prueba.operaciones_min` 50, `prueba.profit_factor_min` 1.2,
`prueba.dd_max_pct` 18, `prueba.expectativa_r_min` 0.15, `prueba.expectativa_fraccion_diseno_min` 0.5,
`prueba.neto_positivo` true (las demás, como `diseno.activos_pf_1_min` o `decision.*`, no se leen aquí: S1). «Fila
diseño base» = `operaciones` 400, `profit_factor` 1.5, `t_stat` 2.5, `expectativa_r` 0.3, `dias_promedio` 6,
`mc_dd_p95` 20, `mc_pf_p5` 1.2, `peor_anio_pct` -5, `mayor_ganadora_pct` 10, `drawdown_max_pct` 12, `retorno_neto_pct` 40.

*`clasificarBacktest()` (radar-core, Vitest)*
- **C1** · Dado la fila diseño base con `periodo: "diseno"` · Cuando se llama `clasificarBacktest(fila, criterios, { expectativaDisenoR: null })` · Entonces devuelve `{ clasificacion: "aprobada", motivo: [] }`; y con los mismos datos y `periodo` = `gestion`, `veto`, `sesgo` y `portafolio` devuelve lo mismo (los cuatro se juzgan con los criterios `diseno.*` de RN-28: S1)
  · **Verifica:** `packages/radar-core/src/clasificacion/clasificar.test.ts` › «C1 · diseño que cumple todo queda aprobada»
- **C2** · Dado la fila diseño base con un solo valor cambiado, en cada caso: `operaciones` 299, `profit_factor` 1.29, `t_stat` 1.99, `expectativa_r` 0.19, `mc_dd_p95` 25.01, `mc_pf_p5` 1.09, `peor_anio_pct` -8.01, `mayor_ganadora_pct` 25.01 · Cuando se clasifica con `periodo: "diseno"` · Entonces cada caso da `descartada` con un `motivo` de un solo elemento, respectivamente: `diseno.operaciones_min: valor 299, umbral >= 300` · `diseno.profit_factor_min: valor 1.29, umbral >= 1.3` · `diseno.t_stat_min: valor 1.99, umbral >= 2` · `diseno.expectativa_r_min: valor 0.19, umbral >= 0.2` · `diseno.mc_dd_p95_max_pct: valor 25.01, umbral <= 25` · `diseno.mc_pf_p5_min: valor 1.09, umbral >= 1.1` · `diseno.peor_anio_min_pct: valor -8.01, umbral >= -8` · `diseno.mayor_ganadora_max_pct: valor 25.01, umbral <= 25`
  · **Verifica:** `clasificar.test.ts` › «C2 · cada criterio RN-28 que falla aparece con valor y umbral»
- **C3** · Dado la fila diseño base con los valores justo en el umbral (`operaciones` 300, `profit_factor` 1.3, `t_stat` 2, `expectativa_r` 0.2, `mc_dd_p95` 25, `mc_pf_p5` 1.1, `peor_anio_pct` -8, `mayor_ganadora_pct` 25) · Cuando se clasifica con `periodo: "diseno"` · Entonces `aprobada` con `motivo: []` (los mínimos y máximos de RN-28 incluyen el umbral); y la fila diseño base con `profit_factor` 1.1, `t_stat` 1.5 y `mayor_ganadora_pct` 30 da tres motivos en este orden: el de `diseno.profit_factor_min`, el de `diseno.t_stat_min` y el de `diseno.mayor_ganadora_max_pct`. Orden fijo de `diseno`: operaciones, profit factor, t-stat, expectativa (`expectativa_r_min` o `expectativa_r_min_larga`, solo una de las dos), MC DD P95, MC PF P5, peor año, mayor ganadora; de `robustez`: PF y luego DD; de `prueba`: el orden de C7
  · **Verifica:** `clasificar.test.ts` › «C3 · el umbral cumple y los motivos van en orden fijo»
- **C4** · Dado la fila diseño base con `dias_promedio` 11 y `expectativa_r` 0.3 · Cuando se clasifica con `periodo: "diseno"` · Entonces `descartada` con `motivo` `["diseno.expectativa_r_min_larga: valor 0.3, umbral >= 0.35"]`; con `dias_promedio` 10 da `aprobada`; y con `dias_promedio` `null` también se usa el umbral de 0.35 (RN-28 «≥ 0,35R si la duración media supera 10 días»; S3)
  · **Verifica:** `clasificar.test.ts` › «C4 · duración media > 10 días exige 0,35R»
- **C5** · Dado una fila con `periodo: "robustez"` · Cuando se clasifica con (a) `profit_factor` 1.16 y `drawdown_max_pct` 19.99, (b) `profit_factor` 1.15 y `drawdown_max_pct` 12, (c) `profit_factor` 1.5 y `drawdown_max_pct` 20 · Entonces (a) `aprobada` con `motivo: []`; (b) `descartada` con `["robustez.pf_mayor_que: valor 1.15, umbral > 1.15"]`; (c) `descartada` con `["robustez.dd_menor_que_pct: valor 20, umbral < 20"]` (RN-28 «PF > 1,15 y DD < 20 %», estrictos); las demás métricas de la fila no se juzgan
  · **Verifica:** `clasificar.test.ts` › «C5 · robustez con PF y DD estrictos»
- **C6** · Dado una fila con `periodo: "no_visto"` · Cuando se clasifica con `profit_factor` 1.1 y con 1.09 · Entonces 1.1 da `aprobada` con `motivo: []` y 1.09 da `descartada` con `["no_vistos.pf_min: valor 1.09, umbral >= 1.1"]`; las demás métricas no se juzgan
  · **Verifica:** `clasificar.test.ts` › «C6 · no vistos con PF ≥ 1,1»
- **C7** · Dado una fila con `periodo: "prueba"`, `operaciones` 60, `profit_factor` 1.3, `drawdown_max_pct` 15, `expectativa_r` 0.2, `retorno_neto_pct` 8 y `contexto.expectativaDisenoR` 0.4 · Cuando se clasifica, y luego con un solo cambio en cada caso: `operaciones` 49, `profit_factor` 1.19, `drawdown_max_pct` 18.01, `expectativa_r` 0.14, `expectativaDisenoR` 0.42, `retorno_neto_pct` 0 · Entonces la fila sin cambios da `aprobada` con `motivo: []` y cada caso da `descartada` con un solo motivo, respectivamente: `prueba.operaciones_min: valor 49, umbral >= 50` · `prueba.profit_factor_min: valor 1.19, umbral >= 1.2` · `prueba.dd_max_pct: valor 18.01, umbral <= 18` · `prueba.expectativa_r_min: valor 0.14, umbral >= 0.15` · `prueba.expectativa_fraccion_diseno_min: valor 0.2, umbral >= 0.21` · `prueba.neto_positivo: valor 0, umbral > 0` (RN-29; el umbral de la fracción es `0.5 × expectativaDisenoR`)
  · **Verifica:** `clasificar.test.ts` › «C7 · fuera de muestra con RN-29»
- **C8** · Dado (a) la fila diseño base con `t_stat` `null`, (b) la fila de C7 con `expectativaDisenoR` `null`, (c) la fila diseño base con criterios donde `diseno.mc_pf_p5_min` es `null` · Cuando se clasifica cada una · Entonces todas dan `descartada` con, respectivamente, `["diseno.t_stat_min: valor null, umbral >= 2"]`, `["prueba.expectativa_fraccion_diseno_min: valor 0.2, umbral >= null"]` y `["diseno.mc_pf_p5_min: valor 1.2, umbral >= null"]` (un valor o un umbral que falta no aprueba: S2)
  · **Verifica:** `clasificar.test.ts` › «C8 · lo que falta no aprueba»
- **C9** · Dado la fila diseño base con `periodo: "guardian"` · Cuando se clasifica · Entonces `descartada` con `motivo` `["periodo guardian: sin criterios pre-registrados"]` (Fase 3, RN-33; S5)
  · **Verifica:** `clasificar.test.ts` › «C9 · guardian sin criterios queda descartada»
- **C10** · Dado `packages/radar-core/fixtures/clasificacion/filas.json` · Cuando el test recorre sus filas en orden y clasifica cada una con los `criterios` del fixture y `expectativaDisenoR` = el mayor `expectativa_r` de las filas anteriores del fixture con `periodo: "diseno"` y el mismo `estrategia_id`, `activo_id`, `timeframe` y `preregistro_id` (`null` igual a `null` en los tres últimos), o `null` si no hay ninguna (la misma búsqueda que hace el trigger en C13) · Entonces hay exactamente 30 filas con `codigo` distinto y cada resultado es igual (`toEqual`) a su `esperado`; cada fila trae `estrategia_id` ∈ `E1`, `E2`, `E3`, `activo_id` ∈ los 9 ids de Spec §6.2 o `null`, `timeframe` ∈ `1d`, `4h` o `null`, `params_hash` de 64 caracteres `[0-9a-f]`, y no hay dos filas con los mismos seis valores (`estrategia_id`, `activo_id`, `timeframe`, `periodo`, `variante`, `params_hash`); y el fixture cubre, como mínimo (una fila puede cubrir más de un caso): una `aprobada` en cada familia (diseño, robustez, no visto, prueba); cada uno de los 18 criterios de C2 (8), C4 (1), C5 (2), C6 (1) y C7 (6) fallando solo; una fila con valores en el umbral; una con `dias_promedio` > 10; una con una métrica `null`; una `prueba` sin fila de diseño previa; una `prueba` con fila de diseño previa; una `guardian`; una en cada periodo `gestion`, `veto`, `sesgo` y `portafolio`; una agrupada (`activo_id` y `timeframe` `null`); y una con al menos dos motivos (el test cuenta cada caso y falla si falta uno). Ninguna fila trae más de 4 decimales ni un valor con |v| ≥ 1 000 000 (Spec §3.3 RF-11 «30 filas de prueba»; S7)
  · **Verifica:** `clasificar.test.ts` › «C10 · las 30 filas de prueba dan lo esperado»

*Las tres copias atadas (Vitest en `packages/backtest`)*
- **C11** · Dado `packages/backtest/config/criteria.yaml`, el fixture de C10 y `supabase/tests/0004_backtests.test.sql` · Cuando corre el test · Entonces (a) el `criterios` del fixture es igual (`toEqual`) a `criteria.yaml` leído con el lector de RF-02 (`packages/backtest/src/config.ts`); (b) el texto del pgTAP contiene el `codigo` de cada una de las 30 filas y, literal, cada cadena de `esperado.motivo` del fixture; (c) ningún archivo de `packages/radar-core/src/clasificacion/` tiene un import de `node:`, `npm:` ni `jsr:` (RT-01)
  · **Verifica:** `packages/backtest/src/clasificacion-fixture.test.ts` › «C11 · fixture, criteria.yaml y pgTAP dicen lo mismo» · y `pnpm deno:check` código 0

*Tablas y trigger (pgTAP, base local: `pnpm supabase test db`)*
- **C12** · Dado la base local con las migraciones y la semilla · Cuando corre el pgTAP · Entonces:
  (a) existe `public.criterios` con `version` (integer, clave primaria, sin valor por defecto), `contenido` (jsonb, no nulo), `vigente` (boolean, no nulo) y `creado_en` (timestamptz, por defecto `now()`);
  (b) existe `public.backtests` con: `id` uuid clave primaria con valor por defecto; `codigo` text no nulo y único; `estrategia_id` text no nulo con clave foránea a `estrategias(id)`; `activo_id` text con clave foránea a `activos(id)` (admite `null`); `timeframe` text con check que admite solo `1d`, `4h` o `null`; `periodo` text no nulo con check que admite solo `diseno, gestion, veto, sesgo, robustez, no_visto, prueba, portafolio, guardian`; `variante` text; `params_hash` text no nulo con check `^[0-9a-f]{64}$`; `preregistro_id` uuid con clave foránea a `preregistros(id)`; `fecha_inicio` y `fecha_fin` date; `operaciones`, `saltadas_por_tamano` y `racha_perdedora` integer; `profit_factor`, `retorno_neto_pct`, `drawdown_max_pct`, `acierto_pct`, `ratio_promedio`, `expectativa_r`, `t_stat`, `peor_anio_pct`, `mayor_ganadora_pct`, `costo_promedio_r`, `dias_promedio`, `mc_dd_p95` y `mc_pf_p5` numeric; `clasificacion` text con check que admite solo `aprobada`, `descartada` o `null`; `motivo` text[]; `criterios_version` integer con clave foránea a `criterios(version)`; `csv_url` y `curva_url` text; `metrics` jsonb; `creado_en` timestamptz con valor por defecto `now()`;
  (c) un índice único sobre exactamente (`estrategia_id`, `activo_id`, `timeframe`, `periodo`, `variante`, `params_hash`) con `indnullsnotdistinct = true` en `pg_index`;
  (d) RLS activa en las dos; políticas exactamente `[criterios_leer]` y `[backtests_leer]` (select para `authenticated` con `es_lector()`); `anon` sin ningún privilegio y `authenticated` solo con `select` en las dos (Spec §6.1, §6.2; es el mismo esquema que mide RF-12 C13 y C14: S8)
  · **Verifica:** `supabase/tests/0004_backtests.test.sql` › «C12 · tablas, RLS y permisos» · y `node scripts/producto/supabase-validar.mjs` código 0 (0004 correlativa, RLS en la misma migración, sin secretos)
- **C13** · Dado una fila de `criterios` (`version` 1, `vigente` true, `contenido` = los `criterios` del fixture), una fila de `preregistros` de prueba (`canonical_hash` = `'a'` × 64, `contenido_md` = `'prueba'`) cuyo `id` usan las filas del fixture que traen pre-registro, y las 30 filas del fixture insertadas en su orden como service role (cada una con `clasificacion` = `aprobada` y `motivo` = `{}` en el `insert`, para probar que el trigger los pisa) · Cuando se leen de vuelta · Entonces cada fila tiene `clasificacion` y `motivo` iguales a su `esperado` del fixture y `criterios_version` = 1, y ninguna de las 30 tiene `clasificacion`, `motivo` ni `criterios_version` en `null` (Spec §3.3 RF-11: «los dos (TS y SQL) dan lo mismo sobre 30 filas»; para `prueba` la función busca en `backtests` la expectativa de diseño con la regla de C10, comparando `activo_id`, `timeframe` y `preregistro_id` con `is not distinct from`)
  · **Verifica:** `supabase/tests/0004_backtests.test.sql` › «C13 · el trigger da lo mismo que el fixture en las 30 filas»
- **C14** · Dado `criterios` con la `version` 1 vigente · Cuando (a) se inserta otra fila de `criterios` con `vigente` true, (b) se inserta dos veces una fila de `backtests` con `estrategia_id` `E1`, `activo_id` `null`, `timeframe` `null`, `periodo` `gestion`, `variante` `be_1r` y `params_hash` = `'c'` × 64 (y otro `codigo`), (c) se quita la vigencia (`update criterios set vigente = false`) y se inserta una fila nueva en `backtests` · Entonces (a) y (b) fallan con SQLSTATE `23505` (un solo vigente; la unicidad de §6.2 trata `null` como igual), y (c) falla con SQLSTATE `P0001` sin dejar la fila (nunca una corrida sin clasificar: S4)
  · **Verifica:** `supabase/tests/0004_backtests.test.sql` › «C14 · unicidades y sin criterios vigentes no inserta» (`throws_ok(..., '23505')`, `throws_ok(..., 'P0001')`)
- **C15** · Dado la migración aplicada · Cuando el pgTAP consulta `pg_proc` y `pg_trigger` · Entonces existe `public.clasificar_backtest()` que devuelve `trigger`, con `proconfig` que contiene `search_path=""`; existe un trigger `before insert` `for each row` en `public.backtests` que la ejecuta; y no hay trigger de `update` en `backtests` que la ejecute (Spec §6.2: «al insertar»)
  · **Verifica:** `supabase/tests/0004_backtests.test.sql` › «C15 · función y trigger al insertar»

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** `0004_backtests.sql` se aplica en `iapro-dev` al llegar a `dev`, en `iapro-qa` al llegar a `qa` y en prd al llegar a `main`, solo por GitHub Actions. Crea tablas vacías y no escribe filas. Sin una fila vigente en `criterios`, todo insert en `backtests` falla (C14 c); la carga `corrida firmar` de RF-18 (S10) antes de la primera subida: si no corre, la subida de RF-12 falla en `dev` (falla segura: no deja corridas sin clasificar). Los tests de Vitest no tocan base; el pgTAP corre en la base local.
- **Riesgo de seguridad:** RLS de solo lectura en las dos tablas; escribe solo el service role (la CLI del workflow). La función del trigger lleva `search_path = ''` y nombres calificados. Una política de escritura para `authenticated` sería bloqueante (skill `plataforma-datos`).
- **Nivel esperado: alto.** Lo sube `supabase/migrations/0004_backtests.sql` (`riesgo.reglas_proyecto`, skill `plataforma-datos`). La tanda sale alta igual (`packages/backtest/config/**`, `package.json`, `.github/**` de otros bloques); nunca auto-merge. No hay datos previos que una columna cambiada pueda perder.
- **Orden con RF-12:** esta spec crea `backtests` y `criterios` en el bloque 5 porque el trigger los necesita, ya con el esquema final que mide RF-12 C13 y C14; RF-12 (bloque 6) los usa y su `0005` no tiene que alterar `backtests` (su S6). Si al construir otra RF de los bloques 1–4 ya tomó el número 0004, el constructor usa el siguiente correlativo y lo anota en su informe de construcción (`supabase-validar.mjs` exige correlativos).
- **El pgTAP corre sobre el esquema final** (después de `0005` y siguientes): por eso las filas del fixture cumplen los checks y claves foráneas de C12 (C10) y C12 no afirma nada que RF-12 C13 contradiga. Si al construir el bloque 6 una columna de RF-12 C13 cambia, el que la cambia ajusta su propia migración, nunca este pgTAP (referencia §Tanda: los tests de bloques anteriores no se tocan).
- **S1** · Cada fila se juzga con sus propias métricas y con los criterios del grupo de su `periodo`: `diseno`, `gestion`, `veto`, `sesgo`, `portafolio` → los 8 de RN-28 medibles en una fila más la regla de duración (C2, C4); `robustez` → RN-28 robustez (C5); `no_visto` → RN-28 no vistos (C6); `prueba` → RN-29 (C7). Lo que exige mirar varias filas a la vez (agrupar 5 activos, «≥ 3 de 5 con PF ≥ 1,0», desplome RN-31, Puerta 1) es de la decisión (RF-16), y RF-10 (S8–S10) pasa al clasificador las corridas agrupadas cuando necesita el agregado · Fuente: Spec §6.2 (`clasificacion` es columna de cada fila de `backtests`), §5.4 RN-26, §5.5; issue §Respuestas (supuesto conservador); spec de RF-10 S8–S10. Ver P1.
- **S2** · Un valor `null` (métrica o umbral) no cumple: la fila queda `descartada` y el motivo lo muestra como `null` · Fuente: issue §Respuestas («el supuesto más conservador»); RN-28 «Todos deben cumplirse»; spec de RF-08 S8 y P4.
- **S3** · La regla de 0,35R se aplica cuando `dias_promedio` > 10 (o es `null`), sin mirar si son largos ni si el instrumento es CFD (la fila no trae ese dato); es más estricta que RN-28 para cortos y para cripto spot · Fuente: RN-28; issue §Respuestas. Ver P2.
- **S4** · Sin `criterios` vigente el trigger rechaza el insert (`P0001`) en vez de dejar la fila sin clasificar; las columnas `clasificacion`, `motivo` y `criterios_version` admiten `null` solo porque RF-12 C14 inserta con los triggers apagados dentro de su transacción · Fuente: Spec §6.2 («usa el vigente al insertar»; `clasificacion` solo admite dos valores); spec de RF-12 C13 y C14.
- **S5** · `guardian` (Fase 3) no tiene criterios en `criteria.yaml`: queda `descartada` con motivo fijo · Fuente: Spec §5.4 (bloque guardian «Fase 3, después del mes 4»), RN-33; RF-02 C7 (sin claves de guardián).
- **S6** · La expectativa de diseño para RN-29 («no menor a la mitad de la del diseño») es el mayor `expectativa_r` entre las corridas `diseno` del mismo `estrategia_id`, `activo_id`, `timeframe` y `preregistro_id` (la más exigente); sin ninguna, el criterio no se cumple · Fuente: RN-29; issue §Respuestas. Ver P3.
- **S7** · Números del motivo: TS `String(n)` y SQL `trim_scale(n)::text` dan el mismo texto para valores de ≤ 4 decimales y |v| < 1 000 000 (por eso C10 los limita); el umbral de la fracción es `0.5 × E`, exacto en binario · Fuente: Postgres 17 (`supabase/config.toml:49`, `major_version = 17`) trae `trim_scale`; la spec de RF-13 usa el mismo `String(n)`.
- **S8** · Corrida agrupada = `activo_id` y `timeframe` `null` (bloques `gestion` «agrupado», `veto`, `portafolio`), y la unicidad de §6.2 usa `nulls not distinct` para que la idempotencia de RF-12 valga también para ellas. `variante` y `preregistro_id` también admiten `null`, como en RF-12 C13. La Spec §6.2 escribe `timeframe {1d, 4h}` sin nombrar el nulo: admitirlo es lo que acordaron RF-12 (S3) e INT-1 (S3, `agrupado` se envía como `null`) · Fuente: Spec §5.4 RN-26, §6.2, RNF-03; specs de RF-12 S3, C13 y C14 y de INT-1 S3.
- **S9** · El pgTAP necesita la base local (`pnpm supabase start`, Docker); si la nube no la tiene, C12–C15 quedan «NO VERIFICABLE» en el gate y el auditor revisa el SQL, corre `supabase-validar.mjs` y C11 (que ata el pgTAP al fixture) · Fuente: skill `plataforma-datos` §Nunca en tests; referencia §Dónde se compila.
- **S10** · La fila de `criterios` en `iapro-dev` (`version` 1, `contenido` = `criteria.yaml`, `vigente` true) la escribe `corrida firmar` de RF-18 antes de cualquier bloque; por eso `version` no tiene valor por defecto (C12 a) · Fuente: spec de RF-18 S4 y C5; Spec §6.2 `criterios`.

## 7. Preguntas abiertas
- P1 · ¿La clasificación de una corrida de un solo activo usa los mínimos de RN-28 pensados para el agregado («operaciones agrupadas ≥ 300»)? Con S1 casi toda corrida de un activo en el bloque `base` saldrá `descartada` por operaciones, aunque la estrategia agrupada apruebe; la decisión que cuenta sigue siendo la de RF-16 · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-28 y §6.2 `backtests.clasificacion`
- P2 · RN-28 pide 0,35R «si la duración media supera 10 días en CFD largos»: la fila no dice si son largos ni CFD; S3 lo aplica a todas · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-28
- P3 · RN-29 «no menor a la mitad de la del diseño»: ¿la expectativa de qué corrida de diseño (variante base o la de gestión elegida; por activo o agrupada)? S6 toma la mayor del mismo activo y timeframe; la spec de RF-13 (S6) toma la del diseño agrupado de la estrategia para el informe · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-29, §5.4 RN-26; spec de RF-13 P3

## 8. Fuera de la Spec
- Nada: el issue pide RF-11 tal como está en la Spec §3.3; el texto exacto del motivo (`<ruta>: valor <v>, umbral <op> <u>`) y su orden los fija esta spec a partir de «con su valor y su umbral» y de las claves de `criteria.yaml`, y los huecos de interpretación van a §7 y a los pendientes del PR.
