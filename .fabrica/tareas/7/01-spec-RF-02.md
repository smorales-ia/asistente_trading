# Spec · tarea 7 · RF-02 · Configuración congelada, `canonicalHash()` y pre-registro

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 1 «cimientos», junto con RF-01)

## 1. Objetivo
Dejar congelados los parámetros, criterios e instrumentos del backtest (`packages/backtest/config/`) y el documento
`prereg.md`, con un hash canónico (`canonicalHash()` en `radar-core`) que cambia si cambia cualquier valor; el comando
`pnpm backtest prereg` que escribe ese hash y registra la fila en `preregistros`; y la RPC `firmar_preregistro()` que
acepta una sola firma. Es para Sergio (su merge del PR de la Tanda 1 es la firma) y para el workflow de la corrida
(RF-18), que firma antes de cualquier bloque: así el fuera de muestra no se puede diseñar mirando el resultado (RN-25).

## 2. Contexto (fuentes)
- Spec §3.3 RF-02 (requisito y «Listo cuando») · §3.1 (b) y (e) · §3.5 · §5.3 RN-24, RN-25 · §5.8 «Fuera de muestra no ciego».
- Spec §6 (convenciones) · §6.2 fila `preregistros` · §6.4 `firmar_preregistro(id)` · §10 RNF-02 (determinismo), RNF-03 (idempotencia), RNF-04 (RLS).
- Contenido de los yaml, cada valor con su cita: Spec §5.1 RN-01…RN-17 y RN-19 · §5.2 RN-20, RN-21, RN-22 · §5.5 RN-28…RN-31 · §3.3 RF-04 (cierre de XAUUSD), RF-08 (semilla y remuestreos), RF-09 («nunca por activo») · §15 D-02 (lo que vale mientras) y D-03 (el backtest usa la vela cash) · §1.4 (expectativa a 6 meses).
- Spec §11 RT-01 (radar-core sin `node:*`, `npm:*` ni `jsr:*`), RT-08 y RT-12 (sin red ni base remota en tests) · §2.5 (estructura del repo) · §16.4 (tanda).
- Issue #7 §Respuestas «Pre-registro (RF-02)»: la firma es el merge a `dev` y la hace `backtest-corrida.yml` antes de cualquier bloque; y «si algo de la Spec no alcanza, el supuesto más conservador… en los pendientes del PR».
- ADR-001 (ambientes; la migración llega a `iapro-dev` solo por GitHub Actions) · ADR-002 (backtest en TypeScript).
- Skills `plataforma-datos` (RLS, RPC `security definer` con `search_path = ''`, pgTAP, mocks), `stack-app` (paquetes, Vitest co-ubicado, dependencias exactas), `reglas-proyecto` (`packages/backtest/config/**` es pre-registro).
- Mapa: RF-02 sin ⚠. Matiz de la Spec (no es ⚠): §6.4 da la firma `firmar_preregistro(id)` y RF-02 dice que se llama «con `firmado_por` = quien mergeó»; esta spec fija la firma técnica en C19 (ver S3).
- Nota de lectura: el comentario de `supabase/migrations/0002_backtest.sql:4-5` dice que `preregistros` llega con el bloque 6 (RF-12); la Spec pone la tabla y la RPC en el «Listo cuando» de RF-02, así que entran aquí. 0002 no se edita (ya aplicada en `dev`).

## 3. Alcance
**SÍ**
- `canonicalHash(valor)` en `packages/radar-core`: JSON canónico (claves ordenadas en todos los niveles, sin espacios) y sha256 en hexadecimal; no cambia con el orden de claves y cambia si cambia cualquier valor; sin dependencias ni imports `node:*`/`npm:*`/`jsr:*`.
- `packages/backtest/config/params.yaml`, `criteria.yaml` e `instruments.yaml` con los valores que fija la Spec (C5, C7 y C8), cada valor numérico con su cita en un comentario; lo que la Spec no da va en `null` con `# pendiente` y se lista en `prereg.md`.
- `packages/backtest/config/prereg.md` con reglas, variantes permitidas, criterios, expectativa a 6 meses, pendientes y una línea `canonical_hash:`.
- El hash del pre-registro = `canonicalHash` de los tres yaml (como objetos) y del texto de `prereg.md` sin su línea `canonical_hash:`; el hash escrito en `prereg.md` coincide con el de los archivos del repo.
- `pnpm backtest prereg`: calcula el hash, lo escribe en `prereg.md` y registra la fila en `preregistros` (solo con las variables de entorno del workflow); `--solo-archivo` escribe solo el archivo. Idempotente: con la misma fila vigente no escribe nada; con una vigente distinta falla.
- Migración `0003_preregistros.sql`: tabla `preregistros` (§6.2) con RLS, un solo `vigente`, y la RPC `firmar_preregistro()` que firma una vez y rechaza la segunda; con su pgTAP.
- Los paquetes mínimos para que lo anterior compile y se pruebe: `packages/radar-core` (si RF-01 no lo creó ya en este bloque) y `packages/backtest` (nombre `backtest`, script `cli`, que es lo que llama `scripts/producto/gate-paso.mjs`).

**NO**
- Llamar `firmar_preregistro()` desde el workflow, crear el tag `prereg-AAAA-MM-DD` y que ningún bloque corra sin pre-registro firmado (→ RF-18 de esta tanda #7 · Spec §3.3 RF-18): aquí solo existen la RPC y el comando que deja la fila.
- `--bloque prueba` que se niega con `oos_corrido = true` y quien pone `oos_corrido` (→ RF-10 de esta tanda #7 · Spec §3.3 RF-10, §6.2).
- La pantalla Pre-registro de IF-01 (→ RF-17 de esta tanda #7 · Spec §3.3 RF-17).
- La tabla `criterios` y `clasificar_backtest()` (→ RF-11 de esta tanda #7 · Spec §3.3 RF-11), `backtests` (→ RF-12 · §3.3), `combinaciones` y `decidir_combinacion()` (→ RF-16 · §3.3); sincronizar `activos` y `estrategias` desde los yaml (→ RF-12, `pnpm backtest subir`, Spec §6.2).
- `params_hash` de cada corrida y el uso de los yaml por el motor o las estrategias (→ RF-05, RF-09, RF-10 de esta tanda #7 · Spec §3.3).
- Indicadores y fixtures de velas (→ RF-01, mismo bloque 1 · Spec §3.3 RF-01).
- Inventar un valor de trading que la Spec no da (costos, tasas, pasos, márgenes, horarios de los activos no vistos, el tramo de drawdown 8–10 %): va en `null` + pendiente (Respuestas del issue). Tampoco «redondear» ni tomar otro punto que el valor alto de RN-15.
- Una versión nueva del pre-registro después de firmado (la Spec no define el flujo), un trigger que impida `UPDATE` del service role sobre una fila firmada, o editar `0002_backtest.sql`.
- Cambiar `package.json` raíz, `scripts/producto/gate-paso.mjs`, `supabase/seed.sql`, `.gitignore` o cualquier archivo de `.github/`.
- Dependencias nuevas fuera de `yaml` (§4); `@supabase/supabase-js` no entra: la escritura va por `fetch` a la API REST.
- Correr `pnpm backtest prereg` sin `--solo-archivo` desde la nube de la fábrica o desde un test (RT-08).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/package.json` | crear (modificar si RF-01 ya lo creó en el bloque) | `"name": "radar-core"`, `"type": "module"`, exporta `./src/mod.ts`, sin `dependencies`; scripts `test` (`vitest run`) y `typecheck` (`tsc --noEmit -p .`); devDependencies `vitest` 4.1.10 y `typescript` 5.7.3 (ya en el repo) |
| `packages/radar-core/tsconfig.json` | crear (modificar si RF-01 ya lo creó) | `extends: ../../tsconfig.base.json`, `include: ["src"]` |
| `packages/radar-core/src/mod.ts` | crear (modificar si RF-01 ya lo creó) | exporta `canonicalHash` |
| `packages/radar-core/src/hash/canonical.ts` | crear | `canonicalHash` |
| `packages/radar-core/src/hash/canonical.test.ts` | crear | C1–C3 |
| `packages/backtest/package.json` | crear | `"name": "backtest"`, `"type": "module"`, script `cli` que corre `src/cli.ts` con Node 22, `test`, `typecheck`; dependencia `yaml` exacta `2.8.1` (si el registro no la tiene: la 2.x más alta publicada, exacta, anotada en 03) y `radar-core` `workspace:*`; devDependencies `vitest` 4.1.10, `typescript` 5.7.3 y `@types/node` solo si `typecheck` lo exige (versión exacta, anotada en 03) |
| `packages/backtest/tsconfig.json` | crear | `extends: ../../tsconfig.base.json`, `include: ["src"]` |
| `packages/backtest/src/cli.ts` | crear | entrada de `pnpm backtest <orden>`; hoy solo la orden `prereg` |
| `packages/backtest/src/config.ts` | crear | lee y parsea los tres yaml y `prereg.md` de una carpeta (por defecto `config/` del paquete) |
| `packages/backtest/src/config.test.ts` | crear | C5–C10 |
| `packages/backtest/src/prereg.ts` | crear | hash del pre-registro, escritura de la línea `canonical_hash:`, registro de la fila por `fetch` |
| `packages/backtest/src/prereg.test.ts` | crear | C11–C17 |
| `packages/backtest/config/params.yaml` | crear | C5, C6, C9 |
| `packages/backtest/config/criteria.yaml` | crear | C7, C9 |
| `packages/backtest/config/instruments.yaml` | crear | C8, C9 |
| `packages/backtest/config/prereg.md` | crear | C9, C10, C11 |
| `supabase/migrations/0003_preregistros.sql` | crear | tabla `preregistros`, RLS, índice de un solo vigente, `firmar_preregistro()` |
| `supabase/tests/0003_preregistros.test.sql` | crear | C18–C21 |
| `pnpm-lock.yaml` | modificar | entradas de los dos paquetes y de `yaml` (`pnpm install --lockfile-only`) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta RF):

*`canonicalHash` (radar-core)*
- **C1** · Dado `a = { b: 1, a: { d: 2, c: [3, 4] } }` y `b = { a: { c: [3, 4], d: 2 }, b: 1 }` · Cuando se llama `await canonicalHash(a)` y `await canonicalHash(b)` · Entonces los dos resultados son el mismo texto de 64 caracteres `[0-9a-f]`
  · **Verifica:** `packages/radar-core/src/hash/canonical.test.ts` › «C1 · no cambia con el orden de claves»
- **C2** · Dado `base = { n: 2, s: "x", t: true, z: null, l: [1, 2], o: { k: 1 } }` · Cuando se calcula el hash de `base` y de cada copia con un solo cambio (`n: 2.0001`, `s: "y"`, `t: false`, `z: 0`, `l: [2, 1]`, `o: { k: 2 }`, y una clave nueva `w: 1`) · Entonces los 8 hashes son distintos entre sí
  · **Verifica:** `packages/radar-core/src/hash/canonical.test.ts` › «C2 · cambia si cambia cualquier valor»
- **C3** · Dado `{ b: 1, a: [2, 1] }` · Cuando se llama `await canonicalHash(...)` · Entonces devuelve el sha256 en hexadecimal minúsculo del texto UTF-8 exacto `{"a":[2,1],"b":1}` (el probador fija el literal calculándolo fuera de radar-core, p. ej. `printf '%s' '{"a":[2,1],"b":1}' | sha256sum`)
  · **Verifica:** `packages/radar-core/src/hash/canonical.test.ts` › «C3 · vector conocido de JSON canónico»
- **C4** · Dado la carpeta `packages/radar-core/src` · Cuando se busca en sus `*.ts` un import de `node:`, `npm:` o `jsr:` y se corre el chequeo de Deno · Entonces la búsqueda no devuelve nada, `packages/radar-core/package.json` no tiene `dependencies` y Deno sale con código 0 (RT-01)
  · **Verifica:** `grep -rnE --include='*.ts' --exclude-dir=.fabrica "from ['\"](node|npm|jsr):|import\(['\"](node|npm|jsr):" packages/radar-core/src` sin salida (código 1) · `grep -c '"dependencies"' packages/radar-core/package.json` da `0` · `pnpm deno:check` código 0

*Contenido de la configuración (cada valor con su cita; porcentajes como número, 1 = 1 %)*
- **C5** · Dado `packages/backtest/config/params.yaml` · Cuando se parsea con `yaml` · Entonces trae exactamente estos valores en estas rutas:
  `capital.base_usd` 5000 y `capital.minimo_usd` 3000 (RN-01) · `riesgo.por_operacion_pct` 1 (RN-02) · `riesgo.rango_ejecutable_pct` [0.7, 1.1] y `riesgo.margen_max_capital_libre_pct` 25 (RN-03) · `topes.entradas_por_dia` 2 y `topes.entradas_por_semana` 4 (RN-02) · `portafolio.max_posiciones` 3, `portafolio.max_por_cluster` 1, `portafolio.riesgo_abierto_max_pct` 3, `portafolio.riesgo_neto_usd_max_pct` 2, `portafolio.margen_usado_max_pct` 30, `portafolio.nocional_max_x` 3 y `portafolio.clusters.risk_on` [spx, ndx, btcusdt] (RN-04) · `entrada.offset_atr` 0.1 (RN-06) · `stop.atr_periodo` 14 y `stop.atr_mult` 1.5 (RN-07) · `objetivo.r` 2 y `objetivo.e3_min_r` 1 (RN-08) · `gestion.variantes` [sin_be, be_1r, be_1_5r, trailing_2atr_tras_1r] (RN-09) · `salidas.dia_sin_1r` 15 y `salidas.dia_max` 25 (RN-10) · `fin_de_semana.riesgo_max_pct` 2 (RN-12) · `veto_macro.horas_previas` 24, `veto_macro.eventos` [fomc, cpi, nfp] y `veto_macro.variantes` [true, false] (RN-13) · `e1.ema` [20, 50, 200], `e1.rsi_periodo` 14, `e1.rsi_largo` [40, 55], `e1.rsi_corto` [45, 60], `e1.tramo_max_velas` 5, `e1.extension_atr` 1 (RN-20) · `e2.ema_tendencia` 200, `e2.ruptura_velas.1d` 20, `e2.ruptura_velas.4h` 120, `e2.expansion_atr` 1.2, `e2.extension_atr` 2, `e2.sesion_4h_utc` ["07:00", "21:00"] (RN-21) · `e3.bollinger.periodo` 20, `e3.bollinger.desvios` 2, `e3.rsi_sobreventa` 30, `e3.rsi_sobrecompra` 70, `e3.sin_tendencia_atr` 1.0, `e3.pendiente_ema50_velas` 10, `e3.pendiente_ema50_atr` 0.5, `e3.salida_velas` 15 (RN-22) · `periodos.diseno` ["2005-01-01", "2018-12-31"], `periodos.diseno_btc` ["2017-01-01", "2021-12-31"], `periodos.prueba` ["2019-01-01", "2026-11-01"] (RN-24, como texto) · `estadistica.semilla` 20261113 y `estadistica.remuestreos` 1000 (RF-08)
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C5 · params.yaml trae los valores de la Spec»
- **C6** · Dado `params.yaml` parseado · Cuando se recorren todas sus claves en todos los niveles · Entonces ninguna clave es un id de activo (`spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt`, `dax`, `usdjpy`, `ethusdt`, `xagusd`) (RF-09: parámetros nunca por activo; los ids sí pueden aparecer como valores, p. ej. en `portafolio.clusters`)
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C6 · params.yaml sin parámetros por activo»
- **C7** · Dado `packages/backtest/config/criteria.yaml` · Cuando se parsea · Entonces trae:
  `diseno.operaciones_min` 300, `diseno.activos_pf_1_min` 3, `diseno.profit_factor_min` 1.3, `diseno.t_stat_min` 2, `diseno.expectativa_r_min` 0.2, `diseno.expectativa_r_min_larga` 0.35, `diseno.duracion_larga_dias` 10, `diseno.mc_dd_p95_max_pct` 25, `diseno.mc_pf_p5_min` 1.1, `diseno.peor_anio_min_pct` -8, `diseno.mayor_ganadora_max_pct` 25 (RN-28) · `robustez.variantes` 6, `robustez.pf_mayor_que` 1.15, `robustez.dd_menor_que_pct` 20 (RN-28), `robustez.pf_desplome` 1.0 (RN-31) · `no_vistos.pf_min` 1.1 (RN-28) · `prueba.operaciones_min` 50, `prueba.profit_factor_min` 1.2, `prueba.dd_max_pct` 18, `prueba.expectativa_r_min` 0.15, `prueba.expectativa_fraccion_diseno_min` 0.5, `prueba.neto_positivo` true (RN-29) · `decision.activo_pf_min` 1.0, `decision.puerta1_activos_min` 3, `decision.estados` [activa, descartada] (RN-30)
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C7 · criteria.yaml trae los umbrales de RN-28 a RN-31»
- **C8** · Dado `packages/backtest/config/instruments.yaml` · Cuando se parsea · Entonces:
  (a) `activos` tiene exactamente las 9 claves `spx, ndx, xauusd, eurusd, btcusdt, dax, usdjpy, ethusdt, xagusd` (§6.2) y `no_visto` es `true` solo en `dax, usdjpy, ethusdt, xagusd` (RN-24);
  (b) `btcusdt.permite_corto` es `false` y es `true` en `spx, ndx, xauusd, eurusd` (RN-14);
  (c) `costo_por_operacion` = `spx` {valor: 1, unidad: pt}, `ndx` {valor: 3, unidad: pt}, `xauusd` {valor: 0.5, unidad: usd}, `eurusd` {valor: 1.4, unidad: pips}, `btcusdt` {valor: 0.15, unidad: pct} (RN-15, valor alto; BTC = 0,1 % + 0,05 %);
  (d) `tasa_largo` / `tasa_corto` = `spx` y `ndx` 6.39 / -1.39, `xauusd` 6 / null, `eurusd` 2.9 / -0.9, `btcusdt` 0 / 0 (RN-16);
  (e) `stop_tope_pct` = 2.5 en `spx, ndx, xauusd` y 1.2 en `eurusd` (RN-07);
  (f) `paso` y `paso_unidad` = `spx` y `ndx` 0.01 «USD/pt», `xauusd` 0.1 «oz», `eurusd` 0.01 «lote» (RN-03 y D-02 mientras), y `eurusd.activo_v1` es `false` (D-02);
  (g) `session_close_utc` = {invierno: "22:00", verano: "21:00"} en `xauusd, eurusd, usdjpy, xagusd` (RN-19: 17:00 NY de OANDA; RF-04) y {invierno: "21:00", verano: "20:00"} en `spx, ndx` (D-03: el backtest usa la vela cash de 16:00 NY);
  (h) son `null` en los 9 activos `valor_por_paso`, `minimo_nocional`, `margen_pct` y `tasa_revisada_el`; en `dax, usdjpy, ethusdt, xagusd` además `costo_por_operacion`, `tasa_largo`, `tasa_corto`, `paso` y `stop_tope_pct`; en `btcusdt` además `paso` y `stop_tope_pct`; y `session_close_utc` es `null` en `dax, btcusdt, ethusdt` (la Spec no los da)
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C8 · instruments.yaml trae los valores de la Spec y null donde no los da»
- **C9** · Dado los tres yaml · Cuando el test los lee línea a línea y parseados · Entonces (a) cada línea cuyo valor es un número o una lista de números lleva en la misma línea un comentario con `RN-`, `RF-` o `D-` seguido de dos dígitos; (b) cada línea con valor `null` lleva `# pendiente`; (c) la ruta con puntos de cada hoja `null`, con el nombre del archivo sin extensión como prefijo y el índice para las listas (p. ej. `instruments.activos.dax.tasa_largo`, `params.riesgo.escalera.3.riesgo_pct`), aparece en la sección `## Pendientes` de `prereg.md`
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C9 · cada valor con su cita y cada null en Pendientes»
- **C10** · Dado `packages/backtest/config/prereg.md` · Cuando se lee · Entonces tiene los encabezados `## Reglas`, `## Variantes permitidas`, `## Criterios`, `## Expectativa a 6 meses` y `## Pendientes` (RN-25); la sección de expectativa contiene «−8 % a +5 %» y «30–60 operaciones» (§1.4); y hay exactamente una línea que calza con `^canonical_hash: [0-9a-f]{64}$`
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C10 · prereg.md con sus secciones y una sola línea de hash»

*Hash del pre-registro y comando `pnpm backtest prereg`*
- **C11** · Dado la carpeta `packages/backtest/config/` del repo · Cuando se calcula el hash del pre-registro (`canonicalHash` de `{ params, criteria, instruments, prereg }`, con los yaml como objetos y `prereg` = texto de `prereg.md` sin su línea `canonical_hash:`) · Entonces es igual al valor de la línea `canonical_hash:` de `prereg.md`; y `pnpm backtest prereg --solo-archivo` en el repo imprime ese hash, sale con código 0 y deja `prereg.md` sin cambios
  · **Verifica:** `packages/backtest/src/prereg.test.ts` › «C11 · el hash escrito coincide con los archivos» · y `pnpm backtest prereg --solo-archivo && git diff --exit-code -- packages/backtest/config/prereg.md ':(exclude).fabrica'` código 0
- **C12** · Dado una copia de `config/` en una carpeta temporal · Cuando (1) se cambia un valor de `params.yaml` (`riesgo.por_operacion_pct: 1` → `0.9`), (2) se reordenan dos claves hermanas de `criteria.yaml` sin cambiar valores, (3) se cambia una palabra de `prereg.md` fuera de la línea del hash, (4) se cambia solo la línea `canonical_hash:` · Entonces el hash cambia en (1) y (3) y no cambia en (2) ni (4); y tras (1), correr la orden `prereg` con `--solo-archivo` sobre la copia reescribe solo esa línea con el hash nuevo (el resto del archivo queda igual byte a byte)
  · **Verifica:** `packages/backtest/src/prereg.test.ts` › «C12 · el hash sigue a los valores y no al orden»
- **C13** · Dado un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` · Cuando se ejecuta la orden `prereg` sin `--solo-archivo` (con `fetch` simulado) · Entonces sale con código 1, el error nombra las variables que faltan por su nombre, `fetch` no se llama y `prereg.md` no cambia
  · **Verifica:** `packages/backtest/src/prereg.test.ts` › «C13 · sin variables de la base no escribe nada»
- **C14** · Dado `SUPABASE_URL = "https://ejemplo.invalid"`, `SUPABASE_SECRET_KEY = "clave-de-prueba-123"` y `fetch` simulado que responde `[]` a la consulta del vigente · Cuando se ejecuta la orden `prereg` · Entonces `fetch` recibe primero un GET a `https://ejemplo.invalid/rest/v1/preregistros` filtrando `vigente=eq.true` y después un solo POST a `https://ejemplo.invalid/rest/v1/preregistros` cuyo cuerpo JSON trae `canonical_hash` (= el de C11), `contenido_md` (= texto completo de `prereg.md`) y `vigente: true`, sin `firmado_en`, `firmado_por`, `tag_git` ni `oos_corrido`; ambas llamadas con la cabecera `apikey` y `Authorization: Bearer` con la clave; sale con código 0
  · **Verifica:** `packages/backtest/src/prereg.test.ts` › «C14 · registra la fila vigente en preregistros»
- **C15** · Dado el `fetch` simulado de C14 que responde al GET una fila vigente con el mismo `canonical_hash` · Cuando se ejecuta la orden `prereg` · Entonces no hay POST y sale con código 0 (RNF-03: correr dos veces no duplica)
  · **Verifica:** `packages/backtest/src/prereg.test.ts` › «C15 · misma fila vigente: no escribe»
- **C16** · Dado el `fetch` simulado de C14 que responde al GET una fila vigente con otro `canonical_hash` (fila de fixture, firmada o no) · Cuando se ejecuta la orden `prereg` · Entonces no hay POST, sale con código 1 y el error trae los dos hashes (el de los archivos y el de la fila) (RF-02: «un test falla si los yaml difieren de la fila `preregistros` vigente»)
  · **Verifica:** `packages/backtest/src/prereg.test.ts` › «C16 · los yaml difieren de la fila vigente»
- **C17** · Dado el `fetch` simulado de C14 que responde al GET con estado 500 y cuerpo `{"message":"detalle interno"}` · Cuando se ejecuta la orden `prereg` · Entonces sale con código 1, el error contiene «500» y ni el error ni la salida contienen `clave-de-prueba-123` ni `detalle interno`
  · **Verifica:** `packages/backtest/src/prereg.test.ts` › «C17 · error de la base sin secretos ni cuerpo»

*Tabla `preregistros` y `firmar_preregistro()` (pgTAP, base local)*
- **C18** · Dado la base local con las migraciones · Cuando corre el pgTAP · Entonces existe `public.preregistros` con las columnas `id` (uuid, por defecto aleatorio), `canonical_hash` (no nulo, solo `^[0-9a-f]{64}$`), `tag_git`, `contenido_md` (no nulo), `firmado_en` (timestamptz), `firmado_por`, `oos_corrido` (boolean, por defecto `false`), `vigente` (boolean) y `creado_en` (timestamptz, por defecto `now()`); RLS activa; políticas exactamente `[preregistros_leer]` (select para `authenticated` con `es_lector()`); `anon` sin `select` y `authenticated` sin `insert`, `update` ni `delete`
  · **Verifica:** `supabase/tests/0003_preregistros.test.sql` › «C18 · tabla, RLS y permisos» (`pnpm supabase test db`)
- **C19** · Dado una fila de `preregistros` sin firmar · Cuando el service role llama `firmar_preregistro(id, 'usuario-de-prueba', 'prereg-2026-11-27')` · Entonces la fila queda con `firmado_en` no nulo, `firmado_por = 'usuario-de-prueba'` y `tag_git = 'prereg-2026-11-27'`; la función es `security definer` con `search_path` vacío (`proconfig` contiene `search_path=""`)
  · **Verifica:** `supabase/tests/0003_preregistros.test.sql` › «C19 · firma una vez»
- **C20** · Dado la fila de C19 ya firmada · Cuando se llama otra vez `firmar_preregistro` con esa id, o con una id que no existe · Entonces ambas llamadas fallan con SQLSTATE `P0001` y la fila firmada conserva su `firmado_en` y `firmado_por` originales; y una llamada como `authenticated` o `anon` falla con `42501`
  · **Verifica:** `supabase/tests/0003_preregistros.test.sql` › «C20 · rechaza la segunda firma» (`throws_ok(..., 'P0001')`, `throws_ok(..., '42501')`)
- **C21** · Dado una fila con `vigente = true` · Cuando se inserta otra fila con `vigente = true` · Entonces falla con SQLSTATE `23505` (Spec §6.2: un solo vigente) y `select count(*) from preregistros where vigente` sigue en 1
  · **Verifica:** `supabase/tests/0003_preregistros.test.sql` › «C21 · un solo vigente» · y `node scripts/producto/supabase-validar.mjs` código 0 (numeración 0003 correlativa, RLS en la misma migración, sin secretos)

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** la migración `0003` se aplica en `iapro-dev` al llegar a `dev`, en `iapro-qa` al llegar a `qa` y en prd al llegar a `main`, solo por GitHub Actions (`supabase-deploy.yml`). La fila de `preregistros` la escribe `pnpm backtest prereg` solo cuando la corre el workflow con los secretos del environment (RF-18); los tests simulan `fetch` y nunca tocan una base. La firma es irreversible por diseño (C20): **lo que quede `null` + pendiente en los yaml al momento del merge queda firmado así**, y la Spec no define cómo hacer una versión nueva del pre-registro después de firmado (P1).
- **Riesgo de seguridad:** `SUPABASE_SECRET_KEY` solo se lee del entorno dentro de `prereg.ts` y nunca se imprime (C17); ninguna URL ni ref de proyecto fijos en el código (skill `plataforma-datos`).
- **Nivel esperado: alto.** Lo suben `packages/backtest/config/**` (pre-registro, `riesgo.reglas_proyecto`, Spec §16.1), `supabase/migrations/**` (`riesgo.reglas_proyecto`) y `pnpm-lock.yaml` (contrato de riesgo). Nunca auto-merge: el merge de Sergio es la firma (Respuestas del issue).
- **S1** · Los valores que la Spec no da quedan en `null` con `# pendiente` y en `prereg.md §Pendientes`, para que Sergio los vea antes de mergear · Fuente: issue #7 §Respuestas («el supuesto más conservador… en los pendientes del PR») y `supabase/seed.sql:2-4` (inventarlos sería decidir producto, Spec §16.6).
- **S2** · Gestión y veto macro se pre-registran como **variantes permitidas** (`gestion.variantes`, `veto_macro.variantes`), no como valor elegido; la elección queda en `combinaciones.variante_gestion` y `combinaciones.veto_macro` · Fuente: RN-09 («se elige… y queda fija»), RN-13, RN-25 («variantes permitidas»), Spec §6.2 `combinaciones`.
- **S3** · La firma técnica es `firmar_preregistro(p_id uuid, p_firmado_por text, p_tag_git text)`: §6.4 nombra solo `id`, pero RF-02 exige guardar `firmado_por` y RF-17 muestra el tag; solo la ejecuta el `service_role` (la llama el workflow, no una persona con sesión) · Fuente: Spec §3.3 RF-02 y RF-17, §6.4.
- **S4** · El hash del pre-registro incluye el texto de `prereg.md` (sin su línea de hash) además de los yaml, porque RN-25 congela también «reglas exactas… expectativa» de `prereg.md` · Fuente: RN-25; Spec §3.3 RF-02.
- **S5** · `gestion.variantes` usa el nombre de RN-09 `trailing_2atr_tras_1r`; RF-06 lo abrevia `trailing_2atr` · Fuente: Spec §5.1 RN-09 (regla normativa) frente a §3.3 RF-06 (P2).
- **S6** · Tramos de la escalera de RN-02: el constructor los escribe en `params.yaml` (lista `riesgo.escalera`) tal como la Spec los da (0–4 → 1, 4–6 → 0,75, 6–8 → 0,5 y sin entradas el resto del mes, ≥ 10 → 0) y el tramo 8–10 % queda con `riesgo_pct: null` + pendiente · Fuente: Spec §5.1 RN-02 (P3).
- **S7** · `pnpm backtest <orden>` llega a `pnpm --filter backtest run cli -- <orden>` · Fuente: `scripts/producto/gate-paso.mjs:36-40` (por eso el paquete se llama `backtest` y su script `cli`).
- **S8** · RF-01 (mismo bloque) también crea `packages/radar-core/{package.json,tsconfig.json,src/mod.ts}`; si ya existen al construir RF-02, se modifican sin rehacerlos · Fuente: recepción §Bloques (bloque 1 = RF-01 y RF-02).
- **S9** · El pgTAP necesita la base local (`pnpm supabase start`, Docker); si la nube no la tiene, C18–C21 quedan «NO VERIFICABLE» en el gate y el auditor revisa el SQL y corre `supabase-validar.mjs` · Fuente: skill `plataforma-datos` §Nunca en tests; referencia §Dónde se compila.
- **S10** · `ethusdt.permite_corto` = `false` (spot, como BTC), anotado en `## Pendientes` aunque no sea `null` · Fuente: RN-14 nombra solo BTC; `supabase/seed.sql:20` ya lo tiene en `false` (P4).

## 7. Preguntas abiertas
- P1 · Después de firmado el pre-registro, ¿cómo se completa un valor que quedó `null` + pendiente (p. ej. costos y tasas de DAX, USD/JPY, ETH y plata, que usa el bloque `no_vistos`)? La Spec no define una versión nueva del pre-registro; mientras, lo conservador es que Sergio los complete en el PR antes de mergear (el merge es la firma) · **Bloquea:** no · **Se resuelve con:** Spec §5.3 RN-25 y §6.2 `preregistros` (respuesta de Sergio en el issue)
- P2 · ¿La variante de gestión es `trailing_2atr_tras_1r` (RN-09) o `trailing_2atr` (RF-06), y el trailing empieza tras 1R o desde la entrada? Esta spec usa el nombre de RN-09 (S5) · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-09 y §3.3 RF-06
- P3 · RN-02 no dice qué riesgo aplica con drawdown entre 8 % y 10 %; queda `null` + pendiente (S6) · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-02
- P4 · `ethusdt.permite_corto`: RN-14 solo nombra BTC; lo conservador es `false` (S10) · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-14, §11 RT-11

## 8. Fuera de la Spec
- Nada: el issue pide RF-02 tal como está en la Spec §3.3; los huecos de valores van a §7 y a los pendientes del PR.
