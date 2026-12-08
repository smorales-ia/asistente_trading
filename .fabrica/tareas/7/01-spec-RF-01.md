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
