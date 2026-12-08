# Spec · bloque 1/9 · cimientos: monorepo, radar-core, indicadores, config (tarea 7)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-01 · C1». -->

- **Bloque:** 1/9 · **RF:** RF-01, RF-02 · **Base:** sí

---

<!-- 01-spec-RF-01.md -->
# Spec · tarea 7 · RF-01 · Indicadores con semilla Pine (bloque 1 · cimientos)

Estado: LISTA

- **Interfaz:** IF-01 (núcleo `radar-core`) · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 · **Tanda:** con llave `radar-tanda1-20261125`, bloque 1

## 1. Objetivo
Nace el paquete `packages/radar-core` con sus seis indicadores (`sma`, `ema`, `rma`, `rsi`, `atr`, `bollinger`) como
funciones puras sobre arreglos, con la misma semilla que usa Pine v6. Los usan el backtest (RF-05 a RF-11) y, en la
Tanda 2, el radar: es la base de «lo que se opera es lo que se probó» (Spec §1.5 regla 2).

## 2. Contexto (fuentes)
- Spec §3.3 RF-01 (requisito y «Listo cuando») · RN-18 (Spec §5.1: EMA con α = 2/(n+1) sembrada con la SMA de las primeras
  n velas; RSI y ATR con RMA de Wilder α = 1/n sembrada con SMA; `tr[0] = high − low`; Bollinger con desviación
  poblacional; tolerancia relativa 1e-6). Sin ⚠ en el mapa para RF-01 ni RN-18.
- Spec §5.2 RN-20, RN-21, RN-22: largos de los parámetros base (EMA 20/50/200, RSI 14, ATR 14, Bollinger 20/2), que
  fijan qué series lleva el fixture.
- Spec §2.5 (estructura: `packages/radar-core/src/mod.ts`, `src/**/*.test.ts`, `fixtures/`) · §3.4 bloque 1 · Spec §1
  (los 5 activos: S&P 500, Nasdaq 100, oro, EUR/USD, BTC).
- RT-01 (`radar-core` no importa `node:*`, `npm:*` ni `jsr:*`; imports relativos con extensión `.ts`; el CI corre
  `deno check packages/radar-core/src/mod.ts`) · RNF-02 (determinismo, sin `Date.now()`) · RT-12 y DE-12 (la nube no
  baja datos de mercado; tests sin red, fixtures congelados de 300 velas).
- ADR-002 (TypeScript, una sola implementación, `radar-core` sin dependencias, fixtures verificados a mano).
- `issue.md` §Respuestas «Indicadores (RF-01)»: referencia independiente con las fórmulas del manual de Pine v6; la
  comparación con TradingView real es de RF-30 (Tanda 2); no hace falta ningún export de TradingView. Y la última
  respuesta: si la Spec no alcanza, el supuesto más conservador, anotado en los pendientes del PR.
- Plan de la llave `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` (fila RF-01: «contra una referencia independiente»; norma = la Spec).
- Spec hermana del mismo bloque: RF-02 (`canonicalHash`, también modifica `packages/radar-core/{package.json,tsconfig.json,src/mod.ts}`;
  su S8 dice que si RF-01 ya los creó, los modifica sin rehacerlos). Ninguna otra spec deja algo a RF-01 (Grep `→ #7` en
  las specs de la tanda: solo RF-09 cita «→ #7 RF-01» para importar estos indicadores, que están en el SÍ).
- Código medido (FA-48): no existen `packages/` ni `apps/` (Glob vacío); `pnpm-workspace.yaml` ya declara `packages/*` y
  `apps/*`; `tsconfig.base.json` ya trae `allowImportingTsExtensions`, `noEmit`, `lib: ["ES2022"]` y `resolveJsonModule`;
  la raíz fija `typescript` 5.7.3 y `vitest` 4.1.10; `scripts/producto/gate-paso.mjs:42-45` corre
  `deno check packages/radar-core/src/mod.ts` apenas ese archivo exista, y `.github/workflows/gate.yml:122-130` solo
  prepara Node y pnpm (no instala Deno).

## 3. Alcance
**SÍ**
- Paquete `packages/radar-core` (nombre de paquete `radar-core`) con `package.json` sin `dependencies`, `tsconfig.json`
  que extiende `../../tsconfig.base.json` y scripts `typecheck` y `test`, para que los pasos del gate lo recorran.
- `src/mod.ts` como punto de entrada que reexporta los seis indicadores.
- `sma(valores, n)`, `ema(valores, n)`, `rma(valores, n)`, `rsi(cierres, n)`, `atr(altos, bajos, cierres, n)` y
  `bollinger(cierres, n, mult)` → `{ media, superior, inferior }`: reciben `readonly number[]`, devuelven arreglos del
  mismo largo, `NaN` en las posiciones sin valor (antes de la semilla) y no modifican la entrada.
- Semilla Pine según RN-18: primer valor de `sma`, `ema`, `rma`, `bollinger` y `atr` en el índice `n − 1`; de `rsi`, en
  el índice `n` (la primera diferencia existe desde el índice 1).
- Fixtures de referencia en `packages/radar-core/fixtures/indicadores/`, uno por cada uno de los 5 activos de la Tanda 1,
  con 300 velas y los valores esperados de `sma20`, `ema20`, `ema50`, `ema200`, `rma14`, `rsi14`, `atr14` y `bb20_2`.
- Generador de esos valores esperados, independiente de `packages/radar-core/src/` (fórmulas del manual de Pine v6
  escritas aparte, con la semilla de RN-18), con un modo `--verificar` que comprueba que los fixtures de una carpeta son
  los que él produce.
- Test que compara cada indicador con su fixture (tolerancia relativa 1e-6 desde el primer valor no nulo) y test de
  que la variante «pandas» (semilla = primer valor) **no** pasa contra el mismo fixture.
- `deno` como dependencia de desarrollo de la raíz, con versión exacta, para que `pnpm deno:check` corra de verdad en el
  gate (S2).

**NO**
- `canonicalHash()`, `packages/backtest/**`, `config/*.yaml`, `prereg.md` y el script `backtest prereg` (RF-02, bloque 1
  de esta misma tanda #7 · Spec §3.3 RF-02).
- La comparación con velas exportadas de TradingView: la Spec la pasa a RF-30 (Tanda 2, sin issue aún · Spec §3.3 RF-01
  y §4.3); ningún archivo `pine/**`.
- La serie completa de indicadores por activo y timeframe y su espejo CSV/JSON (RF-14 de esta tanda #7 · Spec §3.3,
  bloque 6; su spec lo tiene en el SÍ y no toca `fixtures/indicadores/`).
- Descargar velas reales desde la nube (RT-12): ni Yahoo, ni Dukascopy, ni Binance, ni Bitstamp, ni FRED. Los
  fixtures llevan velas sintéticas marcadas como tales (S1).
- Otros indicadores (máximo o mínimo de N velas, rango) o lecturas de volumen: entran con las estrategias (RF-09 de esta
  tanda #7 · Spec §3.3).
- Tocar `scripts/producto/gate-paso.mjs`, `.github/**`, `factory.config.json` o cualquier archivo de la fábrica: si
  `deno check` no corre, no se rebaja el paso a «aviso» (queda como pendiente, §6).
- Dependencias de runtime en `radar-core`, configuración de Vitest propia (`vitest.config.*`) o carpetas `tests/`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/package.json` | crear | paquete `radar-core`, `private`, `type: module`, scripts `typecheck` (`tsc --noEmit -p .`) y `test` (`vitest run`); sin `dependencies` |
| `packages/radar-core/tsconfig.json` | crear | `extends: ../../tsconfig.base.json`, `include` de `src` (y los JSON de `fixtures` que importan los tests) |
| `packages/radar-core/src/mod.ts` | crear | reexporta `sma`, `ema`, `rma`, `rsi`, `atr`, `bollinger` con imports relativos `.ts` |
| `packages/radar-core/src/indicadores/indicadores.ts` | crear | los seis indicadores (RN-18) |
| `packages/radar-core/src/indicadores/indicadores.test.ts` | crear | tests de C1..C8 |
| `packages/radar-core/fixtures/indicadores/spx.json` | crear | 300 velas sintéticas a escala del S&P 500 + valores esperados |
| `packages/radar-core/fixtures/indicadores/ndx.json` | crear | ídem, escala del Nasdaq 100 |
| `packages/radar-core/fixtures/indicadores/xauusd.json` | crear | ídem, escala del oro |
| `packages/radar-core/fixtures/indicadores/eurusd.json` | crear | ídem, escala del EUR/USD |
| `packages/radar-core/fixtures/indicadores/btcusd.json` | crear | ídem, escala del BTC |
| `scripts/producto/referencia-indicadores.mjs` | crear | generador independiente de los fixtures (Node, sin dependencias, semilla fija); `--verificar [--dir <carpeta>]` |
| `package.json` | modificar | `devDependencies.deno` con versión exacta (S2); nada más |
| `pnpm-lock.yaml` | modificar | importador `packages/radar-core` y la entrada de `deno` (`pnpm install --lockfile-only`) |

Formato de cada fixture (lo usan C6 a C8): `{ "activo", "origen": "sintetica", "generador":
"scripts/producto/referencia-indicadores.mjs", "semilla", "velas": [{ "t", "open", "high", "low", "close" }] ×300,
"esperado": { "sma20", "ema20", "ema50", "ema200", "rma14", "rsi14", "atr14", "bb20_2": { "media", "superior", "inferior" } } }`;
`t` en ISO 8601 UTC; cada serie esperada tiene 300 posiciones con `null` donde el indicador aún no tiene valor; `sma20`,
`ema*`, `rma14`, `rsi14` y `bb20_2` se calculan sobre los cierres.

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto ·
CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas de producción).

**Del cambio.** Serie de mano para C1 a C4 (valores calculados a mano en esta spec y recalculados al redactarla,
referencia independiente del código): cierres `[10, 11, 13, 12, 15, 14]`; altos `[11, 12, 14, 13.5, 16, 15.5]`; bajos
`[9, 10, 11, 11.5, 12.5, 13]`. «≈» y «coincide» = diferencia relativa `|calculado − esperado| / |esperado|` ≤ 1e-6 (si
`esperado` es 0, `|calculado|` ≤ 1e-12).

- **C1** · Dado los cierres de la serie de mano · Cuando se llama `sma(cierres, 3)` y `ema(cierres, 3)` · Entonces
  `sma` devuelve `[NaN, NaN, 34/3, 12, 40/3, 41/3]` y `ema` devuelve `[NaN, NaN, 34/3, 35/3, 40/3, 41/3]` (≈ 11,333333 ·
  11,666667 · 13,333333 · 13,666667): la EMA parte de la SMA de las 3 primeras, no del primer cierre (con semilla en el
  primer cierre el índice 2 daría 11,75)
  · **Verifica:** `packages/radar-core/src/indicadores/indicadores.test.ts` › «C1 · sma y ema con semilla SMA (serie de mano)»
- **C2** · Dado los cierres de la serie de mano · Cuando se llama `rma(cierres, 3)` y `rsi(cierres, 3)` · Entonces `rma`
  devuelve `[NaN, NaN, 34/3, 104/9, 343/27, 1064/81]` (≈ 11,333333 · 11,555556 · 12,703704 · 13,135802) y `rsi`
  devuelve `[NaN, NaN, NaN, 75, 1500/17, 3000/43]` (≈ 88,235294 · 69,767442)
  · **Verifica:** `packages/radar-core/src/indicadores/indicadores.test.ts` › «C2 · rma de Wilder y rsi (serie de mano)»
- **C3** · Dado altos, bajos y cierres de la serie de mano · Cuando se llama `atr(altos, bajos, cierres, 3)` ·
  Entonces devuelve `[NaN, NaN, 7/3, 20/9, 76/27, 439/162]` (≈ 2,333333 · 2,222222 · 2,814815 · 2,709877): el rango
  verdadero del índice 0 es `high − low` = 2 y el del índice 4 es 4 (usa el cierre anterior, 12), no `high − low` = 3,5
  · **Verifica:** `packages/radar-core/src/indicadores/indicadores.test.ts` › «C3 · atr con tr[0] = high − low y cierre anterior (serie de mano)»
- **C4** · Dado los cierres de la serie de mano · Cuando se llama `bollinger(cierres, 3, 2)` · Entonces `media` en los
  índices 2 y 3 vale `34/3` y `12`, `superior` ≈ `13,827772` y `13,632993`, e `inferior` ≈ `8,838895` y `10,367007`
  (desviación poblacional; con la muestral, `superior[2]` daría 14,388384), y los índices 0 y 1 de las tres series son `NaN`
  · **Verifica:** `packages/radar-core/src/indicadores/indicadores.test.ts` › «C4 · bollinger con desviación poblacional (serie de mano)»
- **C5** · Dado un arreglo de 300 cierres congelado con `Object.freeze` (y altos y bajos congelados para `atr`) · Cuando
  se llama cada uno de los seis indicadores con largo 14 · Entonces ninguno lanza error, cada serie devuelta tiene largo
  300 y los arreglos de entrada siguen iguales elemento por elemento
  · **Verifica:** `packages/radar-core/src/indicadores/indicadores.test.ts` › «C5 · funciones puras: no mutan la entrada y conservan el largo»
- **C6** · Dado cada uno de los 5 fixtures de `packages/radar-core/fixtures/indicadores/` · Cuando el test calcula con
  `radar-core` las 8 series de `esperado` sobre sus 300 velas · Entonces cada posición no nula de `esperado` coincide
  con la calculada y cada posición nula corresponde a un `NaN` calculado
  · **Verifica:** `packages/radar-core/src/indicadores/indicadores.test.ts` › «C6 · <activo> coincide con la referencia Pine v6» (un caso por activo)
- **C7** · Dado cada fixture · Cuando el test calcula `ema` de largo 20 y `rsi` de largo 14 con la variante «pandas»
  (escrita dentro del test: EMA sembrada con el primer cierre; RSI con RMA sembrada con la primera diferencia) ·
  Entonces al menos una posición no nula de `esperado.ema20` y al menos una de `esperado.rsi14` no coinciden con la
  variante «pandas», o sea, esa variante no pasa la comparación de C6
  · **Verifica:** `packages/radar-core/src/indicadores/indicadores.test.ts` › «C7 · la semilla pandas no pasa contra <activo>»
- **C8** · Dado cada fixture · Cuando el test lo lee · Entonces trae `origen` igual a `"sintetica"`, exactamente 300
  velas, en cada vela `high ≥ max(open, close)` y `low ≤ min(open, close)`, al menos una vela con `open` distinto del
  `close` anterior (un gap, que ejercita el rango verdadero de C3), y las 8 series de `esperado` con 300 posiciones
  · **Verifica:** `packages/radar-core/src/indicadores/indicadores.test.ts` › «C8 · forma del fixture <activo>»
- **C9** · Dado los 5 fixtures del repo · Cuando se corre `node scripts/producto/referencia-indicadores.mjs --verificar`
  · Entonces sale con código 0 (regenerar con la semilla guardada da los mismos archivos byte a byte); y con una copia de
  la carpeta en un temporal donde se cambió un número de `esperado`, `node scripts/producto/referencia-indicadores.mjs
  --verificar --dir <temporal>` sale con código 1 y nombra el archivo alterado
  · **Verifica:** los dos comandos (no es un test de Vitest porque el generador vive fuera de `radar-core`)
- **C10** · Dado el generador · Cuando se busca qué importa · Entonces no toma nada de `packages/radar-core` (la
  referencia es independiente del código que prueba):
  `grep -nE "^\s*(import|export).*from|require\(" scripts/producto/referencia-indicadores.mjs | grep -E "radar-core|indicadores"`
  no devuelve nada
  · **Verifica:** ese comando, salida vacía
- **C11** · Dado `packages/radar-core/src` · Cuando se buscan imports prohibidos y no determinismo · Entonces
  `grep -rnE --include=*.ts --exclude-dir=.fabrica "from ['\"](node:|npm:|jsr:)|Date\.now|Math\.random" packages/radar-core/src`
  no devuelve nada y
  `grep -rnE --include=*.ts --exclude-dir=.fabrica "^import .* from ['\"][^.]" packages/radar-core/src | grep -v '\.test\.ts:'`
  no devuelve nada (fuera de los tests solo hay imports relativos) (RT-01 · RNF-02)
  · **Verifica:** esos dos comandos, salida vacía
- **C12** · Dado `packages/radar-core/package.json` · Cuando se lee · Entonces no tiene `dependencies` (o está vacío) y,
  si trae `devDependencies`, son solo `typescript` 5.7.3 y `vitest` 4.1.10, las mismas versiones exactas de la raíz
  · **Verifica:** `node -e "const p=require('./packages/radar-core/package.json');const d=Object.keys(p.dependencies||{});const v=Object.keys(p.devDependencies||{}).filter(k=>!['typescript','vitest'].includes(k));process.exit(d.length||v.length?1:0)"` sale con código 0
- **C13** · Dado el repo con `pnpm install --frozen-lockfile` hecho · Cuando se corre `pnpm deno:check` · Entonces
  imprime `gate-paso deno:check: deno check packages/radar-core/src/mod.ts`, no imprime `AVISO` y sale con código 0
  · **Verifica:** el comando y su salida (RT-01)
- **C14** · Dado el mismo repo · Cuando se corren `pnpm typecheck` y `pnpm test` · Entonces ambos salen con código 0 y
  su salida nombra `packages/radar-core` (ya no el aviso «aún no hay paquetes en packages/* ni apps/*»), y `pnpm test`
  informa los casos C1 a C8 en verde
  · **Verifica:** los dos comandos y su salida

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. No hay escrituras a Supabase (ni `iapro-dev`, ni `iapro-qa`, ni prd) ni a n8n; no se
  baja nada de la red en los tests (DE-12).
- **Riesgo de seguridad:** bajo. Una dependencia nueva (`deno`, binario) en la raíz: versión exacta y lockfile.
- **Nivel esperado: alto**, por `package.json` y `pnpm-lock.yaml` (contrato de riesgo de `referencia.md`); además la
  tanda entera es alta por la llave. `packages/radar-core/src/indicadores/**` sola sería bajo (no está en
  `riesgo.reglas_proyecto`); lo subiría a medio tocar `src/motor/**` o `src/estrategias/**`, que esta RF no toca.
- **S1 · Velas sintéticas en vez de reales.** La Spec pide «300 velas reales por activo», pero la nube no puede bajarlas
  (RT-12, DE-12) y el issue manda tomar el supuesto más conservador y anotarlo en los pendientes del PR (`issue.md`
  §Respuestas, última línea). Supuesto: velas sintéticas deterministas a la escala de cada activo, con `"origen":
  "sintetica"` en el fixture (C8). No cambia ninguna regla de trading: la semilla y las fórmulas se prueban igual, y la
  serie de mano de C1 a C4 es la referencia calculada fuera del código. **Pendiente del PR para Sergio:** reemplazar las
  velas por 300 reales por activo bajadas en Actions o en el PC (el mismo generador recalcula `esperado`), lo que deja el
  «Listo cuando» de RF-01 completo.
- **S2 · Deno en el gate.** RT-01 exige `deno check` y `gate-paso.mjs` lo corre apenas exista `src/mod.ts`, pero
  `gate.yml` no instala Deno y es del núcleo de la fábrica (no se toca). Supuesto: el paquete npm `deno` como
  `devDependency` exacta de la raíz deja el binario en `node_modules/.bin`, que `pnpm run` pone en el PATH (fuente:
  skill `stack-app` §Base, «Deno para `deno check`»). Si la instalación no deja el binario en el runner, C13 queda en
  rojo y el bloque lo informa como pendiente; no se rebaja el paso a aviso.
- **S3 · Largos del fixture.** Salen de los parámetros base de RN-20 a RN-22 (Spec §5.2); `params.yaml` llega con RF-02
  en el mismo bloque y no cambia estas pruebas.
- **S4 · `NaN` como «sin valor».** Equivale al `na` de Pine; en JSON se escribe `null`. Decisión técnica, no de producto.
- **S5 · Semilla de la EMA.** El ejemplo «en Pine» que el manual publica junto a `ta.ema` puede sembrar con el primer
  valor; RN-18 fija la semilla SMA y el «Listo cuando» de RF-01 exige que la semilla «pandas» no pase. Manda la Spec
  (RN-18): el generador siembra la EMA con la SMA de las primeras n velas. La comparación con TradingView real (RF-30)
  confirmará el valor en la Tanda 2.
- Los comandos de C9 a C14 no los corrí: esta etapa no tiene terminal y los archivos aún no existen. El auditor los
  corre tal cual. Los valores de C1 a C4 sí los recalculé a mano al redactar.

## 7. Preguntas abiertas
- P1 · ¿Quién baja las 300 velas reales por activo para los fixtures de RF-01, y cuándo (una corrida a mano de
  Actions o el PC de Sergio)? · **Bloquea:** no · **Se resuelve con:** RT-12, DE-12 y `issue.md` §Respuestas (última
  línea: supuesto conservador + pendiente del PR); va a los pendientes del PR.
- P2 · Con `rma(d) = 0` (14 velas seguidas solo al alza) la fórmula del manual de Pine v6 divide por cero; la Spec no
  fija el valor. · **Bloquea:** no · **Se resuelve con:** el manual de Pine v6 (`ta.rsi`); el generador evita esas
  ventanas en las velas sintéticas y esta RF no tiene criterio para ese caso.

## 8. Fuera de la Spec
- Nada: el issue pide RF-01 tal como la Spec §3.3 la escribe.

---

<!-- 01-spec-RF-02.md -->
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
- Spec §6 (convenciones) · §6.2 filas `activos` («espejo de `instruments.yaml`»: `fuente_datos`, `permite_corto`, `cluster`, `session_close_utc`, `tasa_fuente`…) y `preregistros` · §6.4 `firmar_preregistro(id)` · §10 RNF-02 (determinismo), RNF-03 (idempotencia), RNF-04 (RLS).
- Contenido de los yaml, cada valor con su cita: Spec §5.1 RN-01…RN-17 y RN-19 · §5.2 RN-20, RN-21, RN-22 · §5.5 RN-28…RN-31 · §7.1 (fuente, símbolo y timeframe de cada activo) · §3.3 RF-03 (catálogo de fuentes), RF-04 (cierre de XAUUSD), RF-08 (semilla y remuestreos), RF-09 («nunca por activo») · §15 D-02 (lo que vale mientras) y D-03 (el backtest usa la vela cash) · §1.4 (expectativa a 6 meses) · §11 RT-11 (cripto nunca en CFD).
- Spec §11 RT-01 (radar-core sin `node:*`, `npm:*` ni `jsr:*`), RT-08 y RT-12 (sin red ni base remota en tests) · §2.5 (estructura del repo) · §16.4 (tanda).
- Issue #7 §Respuestas «Pre-registro (RF-02)»: la firma es el merge a `dev` y la hace `backtest-corrida.yml` antes de cualquier bloque; «Fuentes de datos (RF-03…)»: Yahoo para índices diarios, Dukascopy para oro, forex, plata y DAX 1h, Binance y Bitstamp para cripto; y «si algo de la Spec no alcanza, el supuesto más conservador… en los pendientes del PR».
- ADR-001 (ambientes; la migración llega a `iapro-dev` solo por GitHub Actions) · ADR-002 (backtest en TypeScript).
- Skills `plataforma-datos` (RLS, RPC `security definer` con `search_path = ''`, pgTAP, mocks), `stack-app` (paquetes, Vitest co-ubicado, dependencias exactas), `reglas-proyecto` (`packages/backtest/config/**` es pre-registro).
- Mapa: RF-02 sin ⚠. Matiz de la Spec (no es ⚠): §6.4 da la firma `firmar_preregistro(id)` y RF-02 dice que se llama «con `firmado_por` = quien mergeó»; esta spec fija la firma técnica en C19 (S3).
- Specs hermanas leídas (fase specs, misma tanda): lo que dejan a RF-02 con «→ RF-02» y está en el SÍ de abajo:
  `01-spec-RF-03.md` §3 NO (paquete `backtest`, `package.json`, `tsconfig`, CLI base) · `01-spec-RF-04.md` §3 NO y S3 (`instruments.yaml` con `session_close_utc` y la fuente de datos, y su lector) · `01-spec-RF-05.md` §3 NO, S9 y P7 (lectura de los yaml y `canonicalHash`; representar los clústeres de RN-04 por dirección) · `01-spec-RF-06.md` §3 NO (declarar la variante de gestión en `params.yaml`) · `01-spec-RF-07.md` §3 NO y P5 (`clase` por activo en `instruments.yaml`) · `01-spec-RF-08.md` §3 NO (semilla y remuestreos en `params.yaml`) · `01-spec-RF-09.md` §3 NO (lector `config.ts`) · `01-spec-RF-18.md` §3 NO (hash y fila de `preregistros`). Y lo que leen de aquí sin cambiarlo: `01-spec-RF-12.md` C5 (sincroniza `activos` desde `instruments.yaml` y `cluster` desde `params.yaml` `portafolio.clusters.<nombre>`), `01-spec-RF-11.md`, `RF-13`, `RF-16` (claves de `criteria.yaml`), `RF-17` (hash de `prereg.md`).
- Código medido (FA-48): `packages/` no existe en la rama (Glob vacío); `supabase/migrations/` tiene `0001_base.sql` y `0002_backtest.sql` (con `activos.cluster text`, línea 30); `supabase/seed.sql:12-21` fija `permite_corto` de los 9 activos; `scripts/producto/gate-paso.mjs:36-40` corre `pnpm --filter backtest run cli -- <orden>`; la raíz ya tiene `typescript` 5.7.3 y `vitest` 4.1.10. Nada de RF-02 está hecho.
- Nota de lectura: el comentario de `supabase/migrations/0002_backtest.sql:4-5` dice que `preregistros` llega con el bloque 6 (RF-12); la Spec pone la tabla y la RPC en el «Listo cuando» de RF-02, así que entran aquí. 0002 no se edita (ya aplicada en `dev`).

## 3. Alcance
**SÍ**
- `canonicalHash(valor)` en `packages/radar-core`: JSON canónico (claves ordenadas en todos los niveles, sin espacios) y sha256 en hexadecimal; no cambia con el orden de claves y cambia si cambia cualquier valor; sin dependencias ni imports `node:*`/`npm:*`/`jsr:*`.
- `packages/backtest/config/params.yaml`, `criteria.yaml` e `instruments.yaml` con los valores que fija la Spec (C5, C7 y C8), cada valor numérico con su cita en un comentario; lo que la Spec no da va en `null` con `# pendiente` y se lista en `prereg.md`.
- En `instruments.yaml`, por activo, además de lo de §6.2: `clase` (lo pide RF-07) y `fuente_datos` con los mismos nombres de fuente, símbolo y timeframe del catálogo de RF-03 (lo pide RF-04).
- En `params.yaml`, los clústeres de RN-04 por dirección: `portafolio.clusters.risk_on` (ambas direcciones; es lo que sincroniza RF-12 C5) y `portafolio.anti_usd_largos` (solo largos), para que RF-05 arme el clúster del instrumento.
- `packages/backtest/config/prereg.md` con reglas, variantes permitidas, criterios, expectativa a 6 meses, pendientes y una línea `canonical_hash:`.
- El hash del pre-registro = `canonicalHash` de los tres yaml (como objetos) y del texto de `prereg.md` sin su línea `canonical_hash:`; el hash escrito en `prereg.md` coincide con el de los archivos del repo.
- El lector `packages/backtest/src/config.ts` (lo usan RF-04, RF-05, RF-09, RF-10, RF-11, RF-12, RF-13 y RF-16).
- `pnpm backtest prereg`: calcula el hash, lo escribe en `prereg.md` y registra la fila en `preregistros` (solo con las variables de entorno del workflow); `--solo-archivo` escribe solo el archivo. Idempotente: con la misma fila vigente no escribe nada; con una vigente distinta falla.
- Migración `0003_preregistros.sql`: tabla `preregistros` (§6.2) con RLS, un solo `vigente`, y la RPC `firmar_preregistro()` que firma una vez y rechaza la segunda; con su pgTAP.
- Los paquetes mínimos para que lo anterior compile y se pruebe: `packages/radar-core` (si RF-01 no lo creó ya en este bloque) y `packages/backtest` (nombre `backtest`, script `cli`, que es lo que llama `scripts/producto/gate-paso.mjs`).

**NO**
- Llamar `firmar_preregistro()` desde el workflow, crear el tag `prereg-AAAA-MM-DD` y que ningún bloque corra sin pre-registro firmado (→ RF-18 de esta tanda #7 · Spec §3.3 RF-18): aquí solo existen la RPC y el comando que deja la fila.
- `--bloque prueba` que se niega con `oos_corrido = true` y quien pone `oos_corrido` (→ RF-10 de esta tanda #7 · Spec §3.3 RF-10, §6.2).
- La pantalla Pre-registro de IF-01 (→ RF-17 de esta tanda #7 · Spec §3.3 RF-17).
- La tabla `criterios` y `clasificar_backtest()` (→ RF-11 de esta tanda #7 · Spec §3.3 RF-11), `backtests` (→ RF-12 · §3.3), `combinaciones` y `decidir_combinacion()` (→ RF-16 · §3.3); sincronizar `activos` y `estrategias` desde los yaml (→ RF-12 de esta tanda #7, `pnpm backtest subir` · Spec §6.2).
- Las claves `e2.ema_extension`, `e3.ema` y `e3.rsi_periodo` de `params.yaml` (→ RF-09 de esta tanda #7 · Spec §5.2 RN-21, RN-22; están en su §3 SÍ y regenera el hash).
- `params_hash` de cada corrida y el uso de los yaml por el motor, los vetos o las estrategias (→ RF-05, RF-07, RF-09, RF-10 de esta tanda #7 · Spec §3.3).
- El catálogo de descarga `packages/backtest/src/datos/fuentes.ts` (→ RF-03 de esta tanda #7 · Spec §3.3 RF-03): `fuente_datos` lo copia, no lo reemplaza.
- Indicadores y fixtures de velas (→ RF-01, mismo bloque 1 · Spec §3.3 RF-01).
- Inventar un valor de trading que la Spec no da (costos, tasas, pasos, márgenes, horarios de los activos no vistos, el tramo de drawdown 8–10 %, las 6 variantes de robustez): va en `null` + pendiente (Respuestas del issue). Tampoco «redondear» ni tomar otro punto que el valor alto de RN-15.
- Una versión nueva del pre-registro después de firmado (la Spec no define el flujo), un trigger que impida `UPDATE` del service role sobre una fila firmada, o editar `0002_backtest.sql`.
- Cambiar `package.json` raíz, `scripts/producto/gate-paso.mjs`, `supabase/seed.sql`, `.gitignore` o cualquier archivo de `.github/`.
- Dependencias nuevas fuera de `yaml` (§4); `@supabase/supabase-js` no entra: la escritura va por `fetch` a la API REST.
- Correr `pnpm backtest prereg` sin `--solo-archivo` desde la nube de la fábrica o desde un test (RT-08).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/package.json` | crear (modificar si RF-01 ya lo creó en el bloque) | `"name": "radar-core"`, `"type": "module"`, exporta `./src/mod.ts`, sin `dependencies`; scripts `test` (`vitest run`) y `typecheck` (`tsc --noEmit -p .`); devDependencies `vitest` 4.1.10 y `typescript` 5.7.3 (ya en la raíz) |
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
  `capital.base_usd` 5000 y `capital.minimo_usd` 3000 (RN-01) · `riesgo.por_operacion_pct` 1 (RN-02) · `riesgo.escalera` = lista de 5 tramos en este orden: {`dd_desde_pct` 0, `dd_hasta_pct` 4, `riesgo_pct` 1}, {4, 6, 0.75}, {6, 8, 0.5, `sin_entradas_resto_mes` true}, {8, 10, `riesgo_pct` null}, {`dd_desde_pct` 10, `riesgo_pct` 0, `revision` true, sin clave `dd_hasta_pct`} · `riesgo.subir_escalon_operaciones_min` 5 · `riesgo.racha.perdidas_reduccion` 3, `riesgo.racha.riesgo_reducido_pct` 0.5, `riesgo.racha.ganancias_para_volver` 2, `riesgo.racha.perdidas_pausa` 5, `riesgo.racha.pausa_dias` 7 · `topes.entradas_por_dia` 2, `topes.entradas_por_semana` 4 y `topes.semana_perdida_max_pct` -3 (todo RN-02) · `riesgo.rango_ejecutable_pct` [0.7, 1.1] y `riesgo.margen_max_capital_libre_pct` 25 (RN-03) · `portafolio.max_posiciones` 3, `portafolio.max_por_cluster` 1, `portafolio.riesgo_abierto_max_pct` 3, `portafolio.riesgo_neto_usd_max_pct` 2, `portafolio.margen_usado_max_pct` 30, `portafolio.nocional_max_x` 3, `portafolio.clusters.risk_on` [spx, ndx, btcusdt] y `portafolio.anti_usd_largos` [eurusd, xauusd, spx, ndx, btcusdt] (RN-04) · `entrada.offset_atr` 0.1 (RN-06) · `stop.atr_periodo` 14 y `stop.atr_mult` 1.5 (RN-07) · `objetivo.r` 2 y `objetivo.e3_min_r` 1 (RN-08) · `gestion.variantes` [sin_be, be_1r, be_1_5r, trailing_2atr_tras_1r] (RN-09) · `salidas.dia_sin_1r` 15 y `salidas.dia_max` 25 (RN-10) · `fin_de_semana.riesgo_max_pct` 2 (RN-12) · `veto_macro.horas_previas` 24, `veto_macro.eventos` [fomc, cpi, nfp] y `veto_macro.variantes` [true, false] (RN-13) · `e1.ema` [20, 50, 200], `e1.rsi_periodo` 14, `e1.rsi_largo` [40, 55], `e1.rsi_corto` [45, 60], `e1.tramo_max_velas` 5, `e1.extension_atr` 1 (RN-20) · `e2.ema_tendencia` 200, `e2.ruptura_velas.1d` 20, `e2.ruptura_velas.4h` 120, `e2.expansion_atr` 1.2, `e2.extension_atr` 2, `e2.sesion_4h_utc` ["07:00", "21:00"] (RN-21) · `e3.bollinger.periodo` 20, `e3.bollinger.desvios` 2, `e3.rsi_sobreventa` 30, `e3.rsi_sobrecompra` 70, `e3.sin_tendencia_atr` 1.0, `e3.pendiente_ema50_velas` 10, `e3.pendiente_ema50_atr` 0.5, `e3.salida_velas` 15 (RN-22) · `periodos.diseno` ["2005-01-01", "2018-12-31"], `periodos.diseno_btc` ["2017-01-01", "2021-12-31"], `periodos.prueba` ["2019-01-01", "2026-11-01"] (RN-24, como texto) · `estadistica.semilla` 20261113 y `estadistica.remuestreos` 1000 (RF-08)
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C5 · params.yaml trae los valores de la Spec»
- **C6** · Dado `params.yaml` parseado · Cuando se recorren todas sus claves en todos los niveles · Entonces ninguna clave es un id de activo (`spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt`, `dax`, `usdjpy`, `ethusdt`, `xagusd`) (RF-09: parámetros nunca por activo; los ids sí pueden aparecer como valores, p. ej. en `portafolio.clusters.risk_on` y `portafolio.anti_usd_largos`)
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C6 · params.yaml sin parámetros por activo»
- **C7** · Dado `packages/backtest/config/criteria.yaml` · Cuando se parsea · Entonces trae:
  `diseno.operaciones_min` 300, `diseno.activos_pf_1_min` 3, `diseno.profit_factor_min` 1.3, `diseno.t_stat_min` 2, `diseno.expectativa_r_min` 0.2, `diseno.expectativa_r_min_larga` 0.35, `diseno.duracion_larga_dias` 10, `diseno.mc_dd_p95_max_pct` 25, `diseno.mc_pf_p5_min` 1.1, `diseno.peor_anio_min_pct` -8, `diseno.mayor_ganadora_max_pct` 25 (RN-28) · `robustez.variantes` 6, `robustez.pf_mayor_que` 1.15, `robustez.dd_menor_que_pct` 20 (RN-28), `robustez.pf_desplome` 1.0 (RN-31) · `no_vistos.pf_min` 1.1 (RN-28) · `prueba.operaciones_min` 50, `prueba.profit_factor_min` 1.2, `prueba.dd_max_pct` 18, `prueba.expectativa_r_min` 0.15, `prueba.expectativa_fraccion_diseno_min` 0.5, `prueba.neto_positivo` true (RN-29) · `decision.activo_pf_min` 1.0, `decision.puerta1_activos_min` 3, `decision.estados` [activa, descartada] (RN-30) · `timeframe.principal` "1d", `timeframe.score_4h_factor_min` 1.5, `timeframe.pf_min` 1.3, `timeframe.mc_dd_p95_max_pct` 25, `timeframe.ventanas_dia_max` 2 (RN-05)
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C7 · criteria.yaml trae los umbrales de RN-05 y RN-28 a RN-31»
- **C8** · Dado `packages/backtest/config/instruments.yaml` · Cuando se parsea · Entonces:
  (a) `activos` tiene exactamente las 9 claves `spx, ndx, xauusd, eurusd, btcusdt, dax, usdjpy, ethusdt, xagusd` (§6.2) y `no_visto` es `true` solo en `dax, usdjpy, ethusdt, xagusd` (RN-24);
  (b) `permite_corto` es `true` en `spx, ndx, xauusd, eurusd, dax, usdjpy, xagusd` y `false` en `btcusdt, ethusdt` (RN-14; los no vistos, igual que `supabase/seed.sql:18-21`, S10);
  (c) `costo_por_operacion` = `spx` {valor: 1, unidad: pt}, `ndx` {valor: 3, unidad: pt}, `xauusd` {valor: 0.5, unidad: usd}, `eurusd` {valor: 1.4, unidad: pips}, `btcusdt` {valor: 0.15, unidad: pct} (RN-15, valor alto; BTC = 0,1 % + 0,05 %);
  (d) `tasa_largo` / `tasa_corto` = `spx` y `ndx` 6.39 / -1.39, `xauusd` 6 / null, `eurusd` 2.9 / -0.9, `btcusdt` 0 / 0 (RN-16);
  (e) `stop_tope_pct` = 2.5 en `spx, ndx, xauusd` y 1.2 en `eurusd` (RN-07);
  (f) `paso` y `paso_unidad` = `spx` y `ndx` 0.01 «USD/pt», `xauusd` 0.1 «oz», `eurusd` 0.01 «lote» (RN-03 y D-02 mientras), y `eurusd.activo_v1` es `false` (D-02);
  (g) `session_close_utc` = {invierno: "22:00", verano: "21:00"} en `xauusd, eurusd, usdjpy, xagusd` (RN-19: 17:00 NY de OANDA; RF-04) y {invierno: "21:00", verano: "20:00"} en `spx, ndx` (D-03: el backtest usa la vela cash de 16:00 NY);
  (h) `clase` = `indice` en `spx, ndx, dax`, `oro` en `xauusd`, `plata` en `xagusd`, `forex` en `eurusd, usdjpy` y `cripto` en `btcusdt, ethusdt` (§6.2 y §7.1 nombran los activos; RN-12 «índices y oro»; RT-11);
  (i) `fuente_datos` es una lista de `{fuente, simbolo, timeframe}` con los nombres del catálogo de RF-03: `spx` [{yahoo, "^GSPC", 1d}], `ndx` [{yahoo, "^NDX", 1d}], `dax` [{yahoo, "^GDAXI", 1d}, {dukascopy, DAX, 1h}], `xauusd` [{dukascopy, XAUUSD, 1h}], `eurusd` [{dukascopy, EURUSD, 1h}], `usdjpy` [{dukascopy, USDJPY, 1h}], `xagusd` [{dukascopy, XAGUSD, 1h}], `btcusdt` [{binance, BTCUSDT, 4h}, {binance, BTCUSDT, 1d}, {bitstamp, BTCUSD, 4h}], `ethusdt` [{binance, ETHUSDT, 4h}, {binance, ETHUSDT, 1d}] (Spec §7.1, RF-03; issue #7 §Respuestas «Fuentes de datos»);
  (j) son `null` en los 9 activos `valor_por_paso`, `minimo_nocional`, `margen_pct`, `tasa_revisada_el` y `tasa_fuente` (RN-17); en `dax, usdjpy, ethusdt, xagusd` además `costo_por_operacion`, `tasa_largo`, `tasa_corto`, `paso` y `stop_tope_pct`; en `btcusdt` además `paso` y `stop_tope_pct`; y `session_close_utc` es `null` en `dax, btcusdt, ethusdt` (la Spec no los da)
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C8 · instruments.yaml trae los valores de la Spec y null donde no los da»
- **C9** · Dado los tres yaml · Cuando el test los lee línea a línea y parseados · Entonces (a) cada línea que tiene al menos un número como valor (escalar, lista o mapa en línea) lleva en la misma línea un comentario con `RN-`, `RF-` o `D-` seguido de dos dígitos; (b) cada línea con un valor `null` lleva `# pendiente`; (c) la ruta con puntos de cada hoja `null`, con el nombre del archivo sin extensión como prefijo y el índice para las listas (p. ej. `instruments.activos.dax.tasa_largo`, `params.riesgo.escalera.3.riesgo_pct`), aparece en la sección `## Pendientes` de `prereg.md`
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C9 · cada valor con su cita y cada null en Pendientes»
- **C10** · Dado `packages/backtest/config/prereg.md` · Cuando se lee · Entonces tiene los encabezados `## Reglas`, `## Variantes permitidas`, `## Criterios`, `## Expectativa a 6 meses` y `## Pendientes` (RN-25); la sección de expectativa contiene «−8 % a +5 %» y «30–60 operaciones» (§1.4); `## Pendientes` nombra además, por su ruta, los valores que son supuesto y no `null`: `instruments.activos.usdjpy.permite_corto`, `instruments.activos.xagusd.permite_corto`, `instruments.activos.ethusdt.permite_corto` y `params.gestion.variantes` (S5, S10); y hay exactamente una línea que calza con `^canonical_hash: [0-9a-f]{64}$`
  · **Verifica:** `packages/backtest/src/config.test.ts` › «C10 · prereg.md con sus secciones, sus pendientes y una sola línea de hash»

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
- **Riesgo de datos (irreversible):** la migración `0003` se aplica en `iapro-dev` al llegar a `dev`, en `iapro-qa` al llegar a `qa` y en prd al llegar a `main`, solo por GitHub Actions (`supabase-deploy.yml`). La fila de `preregistros` la escribe `pnpm backtest prereg` solo cuando la corre el workflow con los secretos del environment (RF-18); los tests simulan `fetch` y nunca tocan una base. La firma es irreversible por diseño (C20): **lo que quede `null` + pendiente o como supuesto en los yaml al momento del merge queda firmado así**, y la Spec no define cómo hacer una versión nueva del pre-registro después de firmado (P1). Ninguna escritura al orquestador (n8n no existe en la Tanda 1).
- **Riesgo de seguridad:** `SUPABASE_SECRET_KEY` solo se lee del entorno dentro de `prereg.ts` y nunca se imprime (C17); ninguna URL ni ref de proyecto fijos en el código (skill `plataforma-datos`).
- **Riesgo de coordinación (tanda):** varias specs hermanas leen formatos que fija esta: RF-12 C5 sincroniza `cluster` desde `portafolio.clusters.<nombre>` (por eso `anti_usd_largos` va en otra clave, S11); RF-04 lee `session_close_utc` y `fuente_datos`; RF-07 lee `clase`; RF-09 agrega tres claves a `params.yaml` en el bloque 4 y regenera el hash. Un cambio de nombre aquí rompe sus criterios.
- **Nivel esperado: alto.** Lo suben `packages/backtest/config/**` (pre-registro, `riesgo.reglas_proyecto`, Spec §16.1), `supabase/migrations/**` (`riesgo.reglas_proyecto`) y `pnpm-lock.yaml` (contrato de riesgo). Nunca auto-merge: el merge de Sergio es la firma (Respuestas del issue).
- **S1** · Los valores que la Spec no da quedan en `null` con `# pendiente` y en `prereg.md §Pendientes`, para que Sergio los vea antes de mergear · Fuente: issue #7 §Respuestas («el supuesto más conservador… en los pendientes del PR») y `supabase/seed.sql:2-4` (inventarlos sería decidir producto, Spec §16.6).
- **S2** · Gestión y veto macro se pre-registran como **variantes permitidas** (`gestion.variantes`, `veto_macro.variantes`), no como valor elegido; la elección queda en `combinaciones.variante_gestion` y `combinaciones.veto_macro` · Fuente: RN-09 («se elige… y queda fija»), RN-13, RN-25 («variantes permitidas»), Spec §6.2 `combinaciones`.
- **S3** · La firma técnica es `firmar_preregistro(p_id uuid, p_firmado_por text, p_tag_git text)`: §6.4 nombra solo `id`, pero RF-02 exige guardar `firmado_por` y RF-17 muestra el tag; solo la ejecuta el `service_role` (la llama el workflow, no una persona con sesión) · Fuente: Spec §3.3 RF-02 y RF-17, §6.4.
- **S4** · El hash del pre-registro incluye el texto de `prereg.md` (sin su línea de hash) además de los yaml, porque RN-25 congela también «reglas exactas… expectativa» de `prereg.md` · Fuente: RN-25; Spec §3.3 RF-02.
- **S5** · `gestion.variantes` usa el nombre de RN-09 `trailing_2atr_tras_1r`; RF-06 lo abrevia `trailing_2atr` (la spec hermana RF-06 usa también el de RN-09) · Fuente: Spec §5.1 RN-09 (regla normativa) frente a §3.3 RF-06 (P2).
- **S6** · Tramos de la escalera de RN-02 tal como la Spec los da; el tramo 8–10 % queda con `riesgo_pct: null` + pendiente (RF-05 S8 lo trata como 6–8 % en el motor) y el último tramo (≥ 10 %) no lleva `dd_hasta_pct` · Fuente: Spec §5.1 RN-02 (P3).
- **S7** · `pnpm backtest <orden>` llega a `pnpm --filter backtest run cli -- <orden>` · Fuente: `scripts/producto/gate-paso.mjs:36-40` (por eso el paquete se llama `backtest` y su script `cli`).
- **S8** · RF-01 (mismo bloque) también crea `packages/radar-core/{package.json,tsconfig.json,src/mod.ts}`; si ya existen al construir RF-02, se modifican sin rehacerlos · Fuente: recepción §Bloques (bloque 1 = RF-01 y RF-02); `01-spec-RF-01.md` §4.
- **S9** · El pgTAP necesita la base local (`pnpm supabase start`, Docker); si la nube no la tiene, C18–C21 quedan «NO VERIFICABLE» en el gate y el auditor revisa el SQL y corre `supabase-validar.mjs` · Fuente: skill `plataforma-datos` §Nunca en tests; referencia §Dónde se compila.
- **S10** · `permite_corto` de los no vistos: `dax` `true` (índice, RN-14), `usdjpy` y `xagusd` `true` (CFD de OANDA como EUR/USD y oro) y `ethusdt` `false` (spot, como BTC; RT-11), los cuatro iguales a `supabase/seed.sql:18-21`; los tres que la RN no nombra van además en `## Pendientes` · Fuente: RN-14, RT-11, `supabase/seed.sql` (P4).
- **S11** · Clústeres de RN-04: `risk_on` = {spx, ndx, btcusdt} en ambas direcciones; `anti_usd` = los largos de {eurusd, xauusd, spx, ndx, btcusdt}; los cortos de EUR/USD y oro no están en ningún clúster. `anti_usd` va en `portafolio.anti_usd_largos` y no en `portafolio.clusters` porque RF-12 C5 pone `activos.cluster` (una sola columna, §6.2) desde `portafolio.clusters.<nombre>` y spx, ndx y btcusdt quedarían en dos · Fuente: Spec §5.1 RN-04, §6.2 `activos.cluster`; `01-spec-RF-05.md` S9 y P7; `01-spec-RF-12.md` C5.
- **S12** · `clase` y `fuente_datos` en `instruments.yaml`: la Spec pone `fuente_datos` en `activos` («espejo de `instruments.yaml`», §6.2) y RF-04 S3 la espera; `clase` la pide RF-07 (§3 NO y P5) y sale de los nombres de los activos (§6.2, §7.1). Los nombres de fuente y símbolo son los del catálogo de RF-03 C1 para que calcen · Fuente: Spec §6.2, §7.1, §3.3 RF-03; `01-spec-RF-03.md` C1; `01-spec-RF-04.md` S3; `01-spec-RF-07.md` P5.

## 7. Preguntas abiertas
- P1 · Después de firmado el pre-registro, ¿cómo se completa un valor que quedó `null` + pendiente (p. ej. costos y tasas de DAX, USD/JPY, ETH y plata, que usa el bloque `no_vistos`)? La Spec no define una versión nueva del pre-registro; mientras, lo conservador es que Sergio los complete en el PR antes de mergear (el merge es la firma) · **Bloquea:** no · **Se resuelve con:** Spec §5.3 RN-25 y §6.2 `preregistros` (respuesta de Sergio en el issue)
- P2 · ¿La variante de gestión es `trailing_2atr_tras_1r` (RN-09) o `trailing_2atr` (RF-06), y el trailing empieza tras 1R o desde la entrada? Esta spec usa el nombre de RN-09 (S5) · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-09 y §3.3 RF-06
- P3 · RN-02 no dice qué riesgo aplica con drawdown entre 8 % y 10 %; queda `null` + pendiente (S6) · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-02
- P4 · `permite_corto` de USD/JPY, plata y ETH: RN-14 solo nombra índices, oro, EUR/USD y BTC; se toma lo de `supabase/seed.sql` (S10) · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-14, §11 RT-11
- P5 (para RF-04 e INT-1) · DAX tiene fuente Dukascopy 1h (Spec §7.1) y la Spec no da su `session_close_utc`, que queda `null`; RF-04 hace fallar la orden `velas` con un activo de fuente 1h sin cierre de sesión (`01-spec-RF-04.md` §3 SÍ), así que la corrida real se detiene en `dax` hasta que Sergio dé el horario (o se use solo `^GDAXI` diario de Yahoo) · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-19, §7.1, §15 D-03
- P6 (para INT-1) · `fuente_datos` de `instruments.yaml` copia el catálogo de `fuentes.ts` de RF-03: ¿se prueba en INT-1 que coinciden, o RF-03 debería leerlo de `instruments.yaml`? · **Bloquea:** no · **Se resuelve con:** Spec §6.2 `activos.fuente_datos`, §3.3 RF-03; `01-spec-RF-03.md` C1

## 8. Fuera de la Spec
- Nada: el issue pide RF-02 tal como está en la Spec §3.3; los huecos de valores van a §7 y a los pendientes del PR. `clase` y la clave `portafolio.anti_usd_largos` no son columnas ni nombres de la Spec: son la forma de escribir en los yaml lo que RN-04, RN-12 y §6.2 ya dicen (S11, S12).
