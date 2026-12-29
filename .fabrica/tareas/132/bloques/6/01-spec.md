# Spec · bloque 6/10 · Pine v6 y paridad (tarea 132)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-30 · C1». -->

- **Bloque:** 6/10 · **RF:** RF-30 · **Base:** no

---

<!-- 01-spec-RF-30.md -->
# Spec · tarea 132 · RF-30 · Pine v6 de E5 y paridad (bloque 6 de la Tanda 2)

Estado: LISTA

- **Interfaz:** IF-02 (transversal: TradingView y CLI del producto) · **Tipo:** feat · **Scope:** radar · **Issue:** #132

## 1. Objetivo
El Pine de la estrategia aprobada, E5, corre en TradingView sobre cada activo y, al cierre confirmado de cada vela,
manda el aviso JSON que recibe `ingest` (Flujo B). No decide nada que no esté en radar-core: solo repite la regla de E5
(RN-43) y entrega los datos con que `detectar` calcula la señal. Además, `pnpm radar paridad --pine <csv>` compara lo
que el Pine calculó en TradingView con los fixtures del backtest, para que Sergio pruebe que en vivo corre lo mismo que
se backtesteó (Spec §1.5 regla 2, RNF-01).

## 2. Contexto (fuentes)
- **RF-30** (Spec §4.3): `pine/<estrategia>_radar.pine`; `strategy()` con `calc_on_every_tick=false`; señal al cierre
  confirmado; JSON con `str.format()` y los campos `v, s, sym, t, c, ema20, ema50, ema200, rsi14, atr14, hi, lo, k`;
  `alert(msg, alert.freq_once_per_bar_close)`; sin `request.security` con lookahead; sin `percent_of_equity`. «Listo
  cuando»: paridad contra los fixtures (export de TradingView o Pine Logs), indicadores ≤ 1e-6 relativo y señal exacta
  ≥ 90 % (`pnpm radar paridad --pine <csv>`). Mapa: RF-30 sin ⚠.
- Spec §7.2 (Pine v6, `barstate.isconfirmed`, los placeholders `{{plot()}}` no funcionan en `alert()`; el secreto va
  dentro del JSON como `k`; una alerta por activo con largo, corto y «cerrar» en el mismo mensaje) · **RT-06** (sin
  `request.security` con lookahead sin `[1]`, `calc_on_every_tick=false`, sin `percent_of_equity`, `alert()` sin
  placeholders) · **RT-05**.
- **RN-43 ⚠** (el mapa le da dos definiciones): la de Spec §5.2 es la regla de E5 que usa esta RF (cierre sobre el
  máximo, o bajo el mínimo, de las 252 velas anteriores; 1.512 en 4h). La de §5.7 es la pausa mensual (RF-28) y esta RF
  no la usa. Aquí no chocan.
- **RN-18** (indicadores con la semilla de Pine, tolerancia 1e-6 tras el warmup) · **RN-23** (sin parámetros por
  activo) · **RN-06**, **RN-07** (tramo de la entrada y del stop) · Spec §5 (entradilla: el Pine copia las reglas y se
  verifica con fixtures).
- **RNF-01** (Spec §10: `detectar` y el Pine dan la misma señal que el backtest sobre los 20 fixtures; ≥ 90 % de
  coincidencia exacta en la señal del Pine; `pnpm radar paridad`) · **RNF-02** (determinismo) · DE-12 (tests sin red).
- Spec §7.5 (columnas de `{activo}_{tf}_indicadores` y `{estrategia}_{activo}_{tf}_trades`; espejo JSON en
  `packages/radar-core/fixtures/`; export de Pine con `plot()` de los intermedios y «Export chart data…» o `log.info()`
  por vela) · RF-14 (Spec §3.3, los fixtures) · **RT-12** (no se generan en la nube) · Spec §12.4 (el Pine se pega a
  mano en TradingView) · Spec §2.5 (`pine/`, una por estrategia aprobada).
- Spec §3.6 y §15 **D-02** y **D-13**: combinaciones activas de E5 (oro 1d, EUR/USD 1d, BTC 4h). El Pine es el mismo
  para las tres (RN-23); qué alertas se crean y con qué capital es de Sergio.
- Código medido (FA-48): no existe `pine/` ni ningún `.pine`; no hay script `radar` en `package.json` (solo `backtest`,
  que corre `node src/cli.ts` en `packages/backtest`); no hay fixtures de E5 en `packages/radar-core/fixtures/` (solo
  `indicadores/`, `casos/`, `estadistica/`, `clasificacion/`). La regla de E5 vive en
  `packages/radar-core/src/estrategias/e5.ts` (`maximoPrevio`/`minimoPrevio` de `comun.ts`: máximo de los `high` y
  mínimo de los `low` de las N velas anteriores, sin la actual; hoy no se exportan en `mod.ts`). Los fixtures los
  escribe `packages/backtest/src/equivalencia/fixtures.ts` (warmup = 1 en las primeras 2.000 velas; `signal_ts` = cierre
  de la vela de la señal, `matriz/salida.ts:60`; `ts_utc` = apertura, `datos/csv.ts:2`). `params.yaml` trae
  `e5.ventana_velas` `{1d: 252, 4h: 1512}` y `stop.atr_periodo` 14.
- Specs hermanas de esta tanda leídas: **RF-21** (`ingest` exige `t` número finito en milisegundos UTC, `s` y `sym`
  texto no vacío; guarda el payload sin `k`; su S1 usa `alert_name` = `s`), **RF-23** (su S1 fija qué son `hi` y `lo`
  en E5 y pide que «la spec de RF-30 mande lo mismo»; su S2 lee `sym` = `activos.instrumento_vivo`, p. ej. `XAUUSD`),
  **RF-24** (su S2 toma `hi` y `lo` como máximo y mínimo de la vela). Grep de `RF-30` en las specs de la tanda: ninguna
  línea `→ #132 · RF-30` le deja trabajo a esta RF.
- Pedido: sin adjuntos. Issue #132 sin «Respuestas».

## 3. Alcance
**SÍ**
- `pine/e5_radar.pine`, Pine v6 con `strategy()`, `calc_on_every_tick=false`, sin `percent_of_equity`, sin
  `request.security`, sin placeholders `{{…}}`.
- Indicadores con las funciones de Pine (RN-18): `ta.ema(close, 20)`, `ta.ema(close, 50)`, `ta.ema(close, 200)`,
  `ta.rsi(close, 14)`, `ta.atr(14)`.
- Regla de E5 (RN-43 de §5.2): `ventana` = 252 en diario y 1.512 en 4h (iguales a `params.yaml` → `e5.ventana_velas`);
  en otro timeframe, `runtime.error`. `techo` = máximo de los `high` de las `ventana` velas anteriores y `piso` = mínimo
  de los `low`, sin la vela actual. `s` = `largo` si el cierre supera `techo`, `corto` si cae bajo `piso`, `ninguna` en
  otro caso.
- `hi` y `lo` del aviso (S1): en `largo`, `hi` = máximo de la vela y `lo` = `techo`; en `corto`, `lo` = mínimo de la vela
  y `hi` = `piso`; en `ninguna`, el máximo y el mínimo de la vela.
- Un aviso por vela confirmada, también con `s` = `ninguna` (es el latido de Flujo B), con `alert(msg,
  alert.freq_once_per_bar_close)` dentro de `barstate.isconfirmed`. El JSON se arma con `str.format()`, con los 13 campos
  en el orden de RF-30: `v` = 1, `sym` = `syminfo.ticker`, `t` = `time_close` en milisegundos, `c` = cierre y los números
  sin separador de miles (S2, S3).
- `k` sale de un `input.string` con valor por defecto vacío (Sergio pega el suyo en TradingView, Spec §12.4); el archivo
  no trae ningún secreto.
- Export para la paridad (Spec §7.5): `plot()` de `time_close` (título `t`), de los cinco indicadores, de la señal como
  número (título `senal`: 1 largo, −1 corto, 0 ninguna), de `hi` y de `lo`, y un `log.info()` por vela confirmada con esos
  mismos valores en una fila separada por comas, sin `k`.
- `pnpm radar paridad --pine <csv>`: lee el CSV exportado y los fixtures JSON de `packages/radar-core/fixtures/`
  (`series/<activo>_<tf>_indicadores.json` y `e5/e5_<activo>_<tf>_trades.json`) y compara:
  - indicadores: las filas del CSV desde la 2.001 cuya `time` es el `ts_utc` de una fila de la serie con `warmup` = 0,
    con error relativo ≤ 1e-6 en `ema20`, `ema50`, `ema200`, `rsi14` y `atr14`;
  - señal: de las operaciones del fixture, la fracción cuya fila del CSV (por `t` = `signal_ts`) trae la misma dirección
    debe ser ≥ 90 %;
  - `hi` y `lo` de esas operaciones con señal exacta, contra los valores que salen de la serie con `maximoPrevio` y
    `minimoPrevio` de radar-core y la ventana de `params.yaml` (S1, RNF-01).

  Imprime el resultado, sale con código 0 si todo pasa y 1 si algo falla; 2 si la orden está mal dada. Solo lee.
- Exportar `maximoPrevio` y `minimoPrevio` desde `packages/radar-core/src/mod.ts` (código que ya existe, sin cambios).
- Script `radar` en el `package.json` raíz que corre la CLI `packages/backtest/src/radar.ts`.

**NO**
- Leer el JSON en `ingest`, guardar `eventos_webhook`, derivar `alert_name` o traducir `sym` a `activos.id` (RF-21 y
  RF-23, bloque 2 · Spec §4.3). Esta RF no toca `supabase/**`.
- Calcular entrada, stop, objetivo o pasos en el Pine: los calcula `detectar` con radar-core (RF-23, bloque 2 · Spec
  §4.2 Flujo B). Tampoco el tope de RN-07 ni RN-14 (BTC solo largos): el Pine manda la ruptura tal cual y `detectar` la
  rechaza o la descarta.
- Una señal «cerrar» en `s`: las reglas de cierre las evalúa `guardian` con `c` y `ema50` (RF-24, bloque 3 · Spec §4.2
  Flujo D). Ver P1.
- Órdenes en el Pine (`strategy.entry`, `strategy.order`, `strategy.exit`, `strategy.close`): RF-30 no las pide y el
  sistema nunca ejecuta (Spec §1.5 regla 4). Ver P2.
- Generar o subir los fixtures de E5 (`pnpm backtest fixtures`, RF-14): corren en Actions o en el PC, nunca en la nube
  (RT-12). Ningún archivo de `packages/radar-core/fixtures/e5/` ni de `fixtures/series/` entra en este diff.
- Correr la paridad con datos reales de TradingView, pegar el Pine, crear las alertas o comprar el plan: los hace
  Sergio (Spec §7.2, §12.4). Queda como pendiente del PR (§6).
- Escribir `alertas_tv.pine_hash` (Spec §12.4; ninguna RF de §4.3 lo asigna, ver P4).
- La prueba de punta a punta Pine → `ingest` → `detectar` con datos inventados (INT-1, bloque 10 de esta tanda #132 ·
  skill `spec-factory` §Tanda).
- Pine de otras estrategias (E1 a E4 no aprobaron, Spec §3.6) y cambios en `estrategias/comun.ts`, en los indicadores o
  en `packages/backtest/config/**` (pre-registro).
- Dependencias nuevas; cambios en `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `tsconfig*`, `vitest.config.*`,
  `factory.config.json` o `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `pine/e5_radar.pine` | crear | Pine v6 de E5: indicadores, regla, `hi`/`lo`, aviso JSON, `plot()` y `log.info()` |
| `packages/backtest/src/paridad/pine-archivo.test.ts` | crear | C1–C5: lee `pine/e5_radar.pine` como texto y `params.yaml` con `leerConfiguracion` |
| `packages/backtest/src/paridad/pine.ts` | crear | `ejecutarParidad({ argv, raizRadarCore })` → `Resultado` (`codigo`, `stdout`, `stderr`): lee el CSV y los fixtures y compara |
| `packages/backtest/src/paridad/pine.test.ts` | crear | C6–C12, con fixtures y CSV inventados en una carpeta temporal |
| `packages/backtest/src/radar.ts` | crear | entrada de `pnpm radar <orden>`; orden `paridad` |
| `package.json` | modificar | script `"radar": "node packages/backtest/src/radar.ts"` |
| `packages/radar-core/src/mod.ts` | modificar | exportar `maximoPrevio` y `minimoPrevio` de `estrategias/comun.ts` |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto ·
CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

Sin pantalla ni botón: no aplica Regla D ni el mensaje canónico de la UI. El camino de error es el código de salida y
el texto de la CLI.

**El archivo Pine** (C1–C5). No hay intérprete de Pine en la nube ni en el CI: se verifica el texto. Para buscar,
el test quita los espacios y cambia `'` por `"` («texto normalizado»). Lo que el Pine hace con datos reales lo mide la
paridad (C6–C12) fuera de la nube.

- **C1** · Dado `pine/e5_radar.pine` · Cuando el test lo lee · Entonces:
  - la primera línea que no está vacía es `//@version=6`;
  - hay una sola llamada `strategy(`, y el texto normalizado contiene `calc_on_every_tick=false`;
  - el archivo no contiene `percent_of_equity`, `request.security`, `{{`, `strategy.entry`, `strategy.order`,
    `strategy.exit` ni `strategy.close`.
  · **Verifica:** `packages/backtest/src/paridad/pine-archivo.test.ts` › «C1 · Pine v6, strategy sin cálculo por tick y prohibiciones de RT-06»

- **C2** · Dado el texto normalizado y `leerConfiguracion().params` · Cuando el test los compara · Entonces:
  - contiene `ta.ema(close,20)`, `ta.ema(close,50)`, `ta.ema(close,200)`, `ta.rsi(close,14)` y `ta.atr(14)`;
  - la línea que define `ventana` nombra `timeframe.isdaily`, `timeframe.period=="240"`, el número de
    `e5.ventana_velas['1d']` (252) y el de `e5.ventana_velas['4h']` (1512), y el archivo contiene `runtime.error(`;
  - contiene `techo=ta.highest(high,ventana)[1]`, `piso=ta.lowest(low,ventana)[1]`, `close>techo` y `close<piso`.
  · **Verifica:** `pine-archivo.test.ts` › «C2 · indicadores de Pine y regla de E5 con la ventana de params.yaml»

- **C3** · Dado el texto normalizado · Cuando el test busca `hi` y `lo` · Entonces contiene `hi=s=="corto"?piso:high` y
  `lo=s=="largo"?techo:low` (S1: largo → `hi` = máximo de la vela y `lo` = `techo`; corto → `hi` = `piso` y `lo` = mínimo
  de la vela; ninguna → máximo y mínimo de la vela).
  · **Verifica:** `pine-archivo.test.ts` › «C3 · hi y lo según la señal (contrato con RF-23 S1)»

- **C4** · Dado el archivo · Cuando el test busca el aviso · Entonces:
  - contiene `barstate.isconfirmed`, una llamada `alert(` cuyo segundo argumento es `alert.freq_once_per_bar_close` y
    una llamada `str.format(`;
  - el primer argumento de ese `str.format(` trae las 13 claves en este orden, cada una como `"<clave>":` o
    `\"<clave>\":`: `v`, `s`, `sym`, `t`, `c`, `ema20`, `ema50`, `ema200`, `rsi14`, `atr14`, `hi`, `lo`, `k`;
  - esa plantilla trae al menos 9 veces `,number,#` (los números de `t` a `lo`, sin separador de miles, S2);
  - contiene `syminfo.ticker` y `time_close`, y no contiene `syminfo.tickerid`.
  · **Verifica:** `pine-archivo.test.ts` › «C4 · aviso JSON al cierre confirmado con los 13 campos de RF-30»

- **C5** · Dado el archivo · Cuando el test busca el secreto y el export · Entonces:
  - el texto normalizado contiene `clave=input.string("",`, la variable `clave` es uno de los argumentos del
    `str.format(` del aviso y el archivo no contiene `TV_SECRET`;
  - hay `plot(` con los títulos `"t"`, `"ema20"`, `"ema50"`, `"ema200"`, `"rsi14"`, `"atr14"`, `"senal"`, `"hi"` y `"lo"`;
  - hay al menos una llamada `log.info(` y ninguna línea con `log.info(` nombra `clave`.
  · **Verifica:** `pine-archivo.test.ts` › «C5 · el secreto es un input vacío y el export no lo imprime»

**La paridad** (C6–C12). Datos inventados que el test escribe en una carpeta temporal `raiz` (que se pasa como
`raizRadarCore`). En el texto los decimales van con coma y en el código con punto. Con `i` de 0 a 2.299:
- **Serie** `raiz/fixtures/series/xauusd_1d_indicadores.json` (2.300 filas): `ts_utc` = `2016-01-04T22:00:00.000Z` +
  `i` días; `open` 95 + `i`, `high` 100 + `i`, `low` 90 + `i`, `close` 95 + `i`, `volume` 0; `ema20` 1.000 + `i`,
  `ema50` 2.000 + `i`, `ema200` 3.000 + `i`, `rsi14` 50, `atr14` 5; `bb_mid`, `bb_up` y `bb_lo` 0; `warmup` 1 si `i` <
  2.000 y 0 si no.
- **Operaciones** `raiz/fixtures/e5/e5_xauusd_1d_trades.json` (20 filas): `trade_id` 1 a 20 en las velas `i` = 2.279 +
  `trade_id`; `signal_ts` = `ts_utc` de esa vela + 24 h; `side` `largo` si `trade_id` es impar y `corto` si es par; las
  demás columnas de §7.5 con cualquier valor.
- **CSV base** `raiz/e5_xauusd_1d_pine.csv`: cabecera `time,t,ema20,ema50,ema200,rsi14,atr14,senal,hi,lo` y 2.300 filas
  en el orden de la serie. `time` = `ts_utc` en milisegundos; `t` = `time` + 86.400.000; los cinco indicadores iguales a
  la serie. `senal` = 1 en las velas de operaciones `largo`, −1 en las `corto` y 0 en las demás. `hi`/`lo`: en `largo`,
  `high` y 99 + `i` (el máximo de los 252 `high` anteriores); en `corto`, `i` − 162 (el mínimo de los 252 `low`
  anteriores) y `low`; en las demás, `high` y `low`.
- La ventana sale de `params.yaml` (252) con `leerConfiguracion()`.

- **C6** · Dado la serie, las operaciones y el CSV base · Cuando se llama a `ejecutarParidad({ argv: ['--pine',
  '<raiz>/e5_xauusd_1d_pine.csv'], raizRadarCore: raiz })` · Entonces:
  - `codigo` es 0;
  - `stdout` contiene `300 velas comparadas`, `20/20` y `20 operaciones con hi/lo`;
  - la última línea de `stdout` es `paridad E5 xauusd 1d: PASA`.
  · **Verifica:** `packages/backtest/src/paridad/pine.test.ts` › «C6 · el CSV del Pine calza con los fixtures → PASA»

- **C7** · Dado el CSV base con `ema50` de la fila `i` = 2.150 multiplicado por 1,000002 · Cuando se llama igual que en
  C6 · Entonces `codigo` es 1, la salida nombra `ema50` y el `ts_utc` de esa vela (`2021-11-23T22:00:00.000Z`) y la
  última línea de `stdout` es `paridad E5 xauusd 1d: FALLA`. Con el factor 1,0000005 da `codigo` 0. Con el CSV base y
  `ema200` = 0 en la fila `i` = 10 (antes de la fila 2.001) da `codigo` 0.
  · **Verifica:** `pine.test.ts` › «C7 · indicador fuera de 1e-6 tras el warmup → FALLA»

- **C8** · Dado el CSV base con `senal` = 0 en las velas de `trade_id` 1 y 2 · Cuando se llama igual que en C6 ·
  Entonces `codigo` es 0 y `stdout` contiene `18/20`. Con `senal` = 0 también en la de `trade_id` 3 da `codigo` 1 y
  `stdout` contiene `17/20`. Con el CSV base sin las filas de `trade_id` 1, 2 y 3 (y sin cambiar las demás), también da
  `codigo` 1 y `17/20`.
  · **Verifica:** `pine.test.ts` › «C8 · señal exacta ≥ 90 % de las operaciones (RNF-01)»

- **C9** · Dado el CSV base con `lo` de la vela de `trade_id` 1 (`largo`) aumentado en 0,01 · Cuando se llama igual que
  en C6 · Entonces `codigo` es 1 y la salida nombra `trade_id 1` y `lo`. Si además esa vela tiene `senal` = 0, la
  operación ya no se compara en `hi`/`lo`, `stdout` contiene `19 operaciones con hi/lo` y `codigo` es 0.
  · **Verifica:** `pine.test.ts` › «C9 · hi/lo del Pine contra el tramo de E5 de la serie»

- **C10** · Dado la misma `raiz` · Cuando se llama a `ejecutarParidad` con cada uno de estos `argv` · Entonces:
  - `[]` → `codigo` 2 y `stderr` contiene `paridad: falta --pine <csv>`;
  - una ruta que no existe → `codigo` 2 y `stderr` contiene `no existe`;
  - un CSV llamado `pine.csv` → `codigo` 2 y `stderr` contiene `<estrategia>_<activo>_<tf>`;
  - un CSV llamado `e1_xauusd_1d_pine.csv` → `codigo` 2 y `stderr` contiene `solo E5`;
  - el CSV base sin la columna `senal` → `codigo` 2 y `stderr` contiene `senal`;
  - el CSV base con `raizRadarCore` = una carpeta vacía → `codigo` 1 y `stderr` contiene `faltan los fixtures` y `RT-12`.

  En ninguno de los seis, `stderr` contiene `    at ` (una traza de pila).
  · **Verifica:** `pine.test.ts` › «C10 · orden mal dada o sin fixtures»

- **C11** · Dado el CSV base con `time` en segundos Unix (`time` ÷ 1.000) y, en otro caso, en ISO-8601 (el `ts_utc` de la
  serie) · Cuando se llama igual que en C6 · Entonces los dos dan `codigo` 0 y el mismo `stdout` que C6 (S4: un entero
  menor que 100.000.000.000 son segundos, uno mayor son milisegundos y lo demás es ISO-8601).
  · **Verifica:** `pine.test.ts` › «C11 · time en milisegundos, segundos o ISO»

- **C12** · Dado el caso de C6 · Cuando se llama dos veces · Entonces los dos resultados son iguales con
  `toStrictEqual`. Además, `grep -nE "fetch\(|writeFile|mkdirSync|appendFile|rmSync" packages/backtest/src/paridad/pine.ts
  packages/backtest/src/radar.ts` no imprime nada (solo lee, sin red, DE-12).
  · **Verifica:** `pine.test.ts` › «C12 · determinista y solo lectura», y el `grep` sin salida.

**La orden y el núcleo** (C13–C14).

- **C13** · Dado el `package.json` raíz · Cuando se leen sus scripts y se corre la orden · Entonces:
  - `scripts.radar` es exactamente `node packages/backtest/src/radar.ts`;
  - `pnpm radar paridad` (sin `--pine`) termina con código 2 e imprime `paridad: falta --pine <csv>`;
  - `pnpm radar otra` termina con código 1 e imprime `radar: orden desconocida «otra»; válidas: paridad`.
  · **Verifica:** los dos comandos (desde la raíz del repo), con esa salida y ese código.

- **C14** · Dado `packages/radar-core/src/mod.ts` · Cuando se busca el export · Entonces `grep -nE
  "maximoPrevio|minimoPrevio" packages/radar-core/src/mod.ts` imprime la línea que los exporta desde
  `./estrategias/comun.ts`, y `grep -c "maximoPrevio" packages/backtest/src/paridad/pine.ts` imprime 1 o más.
  `pnpm deno:check`, `pnpm --filter radar-core test`, `pnpm --filter backtest test` y `pnpm --filter backtest typecheck`
  terminan con código 0. `git diff origin/dev...HEAD -- 'packages/radar-core/src/estrategias/comun.ts' ':(exclude).fabrica'`
  no muestra cambios.
  · **Verifica:** los comandos, con esa salida.

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno en este PR. No escribe en la base ni en n8n y la paridad solo lee archivos locales. El
  Pine llega a producción solo cuando Sergio lo pega en TradingView y crea las alertas hacia la URL de `ingest`. Desde ahí
  cada vela escribe una fila en `eventos_webhook` del proyecto al que apunte esa URL.
- **Riesgo de seguridad:** el `k` vive en el input del Pine dentro de TradingView, nunca en el archivo (C5), y el
  `log.info()` no lo imprime (C5). Quien vea el CSV exportado no ve el secreto.
- **Nivel esperado: alto.** Lo dan `pine/**` (`riesgo.reglas_proyecto`: «lo que dispara la alerta en vivo», también sus
  tests) y `package.json` (contrato de riesgo). `packages/radar-core/src/mod.ts` no está en una regla de proyecto. La
  tanda entera ya es alta por `supabase/migrations/**` (bloque 1). Lo subiría además tocar `packages/backtest/config/**`.
- **Pendiente del PR para Sergio (fuera de la nube):** con los fixtures de E5 ya generados (RF-14, en Actions o en el PC),
  agregar el Pine a un gráfico de OANDA XAUUSD 1D, de EURUSD 1D y del BTC en 4h, exportar con «Export chart data…» (plan
  pago) y correr `pnpm radar paridad --pine <archivo>.csv` por cada uno. Es el «Listo cuando» de RF-30 con datos reales.
  Ver P3: si los precios de TradingView no son los del backtest, la paridad de indicadores puede fallar aunque el Pine
  esté bien.
- **S1 · `hi` y `lo` en E5.** RF-30 nombra los campos y no dice qué son. Se usa el contrato de RF-23 S1: en una señal,
  `hi` y `lo` son los extremos del tramo de RN-06 y RN-07 (en largo, el máximo de la vela y el nivel roto). Así
  `detectar` calcula la entrada y el stop de E5 sin un campo nuevo. En `ninguna` van el máximo y el mínimo de la vela,
  que es lo que lee el guardián (RF-24 S2). **Choque con RF-24 S2:** en una vela con señal, el guardián lee `lo` (largo) o
  `hi` (corto) como extremo de la vela, y aquí es el nivel roto. Solo importa si hay una posición abierta del lado
  contrario en ese mismo activo. Lo resuelve INT-1 (P5). Fuente: RF-23 S1, RF-24 S2, Spec §5.1 RN-06 y RN-07, §5.2 RN-43.
- **S2 · Formato de los números.** Con `{0}` sin patrón, `str.format()` de Pine puede escribir el número con separador
  de miles y pocos decimales. Eso rompe el JSON y la precisión de 1e-6. Por eso cada número va con un patrón
  `number,#…` sin separador (C4); los decimales los fija el constructor, al menos 8. Fuente: RF-30 (JSON), RF-21 C5 (`t`
  número).
- **S3 · Campos que fijan las hermanas.** `t` = `time_close` en milisegundos, porque `ingest` rechaza un `t` que no es
  número (RF-21 C5). `sym` = `syminfo.ticker` (`XAUUSD`, sin el prefijo `OANDA:`), que es lo que leen RF-23 S2 y RF-24 S2
  como `activos.instrumento_vivo`. `v` = 1. RF-21 guarda `sym` tal cual (su S7). RF-23 usa en sus ejemplos un `t` en
  ISO-8601: tiene que leer los milisegundos o `eventos_webhook.bar_time` (P5).
- **S4 · CSV de la paridad.** Es el de «Export chart data…» de TradingView: la columna `time` es la apertura de la vela
  (como `ts_utc` de la serie) y las demás llevan el título de cada `plot()`. Las columnas que sobran (`open`, `close`…)
  se ignoran. Para usar Pine Logs, se copian las filas del `log.info()` (sin la hora que agrega TradingView) bajo la misma
  cabecera. La estrategia, el activo y el timeframe salen del nombre del archivo: `<estrategia>_<activo>_<tf>…csv`. Una
  ruta relativa se lee desde la raíz del repo (pnpm corre el script ahí).
- **S5 · Warmup del Pine.** El Pine siembra sus EMA y su RMA en la primera vela que carga TradingView, no en la de la
  serie del backtest. Por eso, igual que los fixtures (`fixtures.ts`: 2.000 velas), las primeras 2.000 filas del CSV no
  se comparan en indicadores (RN-18: «tras el warmup»). La señal y `hi`/`lo` sí se comparan en toda fila.
- **S6 · «Señal exacta ≥ 90 %»** se mide sobre las operaciones del fixture (las 20 de RF-14): una operación es exacta si
  la fila del CSV con `t` = `signal_ts` trae la misma dirección; si falta la fila, no es exacta (RNF-01). No se miden las
  velas donde el Pine da señal y el backtest no operó: el backtest descarta señales por portafolio, escalera o tope, y el
  Pine no.
- **S7 · La ventana** en el Pine es una copia de `params.yaml` (Spec §5: «el Pine las copia y se verifica con fixtures»).
  C2 compara los números con `params.yaml`: si el pre-registro cambia, el test falla.
- **S8 · Dónde vive la CLI.** `pnpm radar` corre `packages/backtest/src/radar.ts`, igual que `pnpm backtest` corre
  `node src/cli.ts` en ese paquete. Ahí ya están el lector de `params.yaml` (`leerConfiguracion`) y radar-core como
  dependencia, y el gate corre sus tests (`pnpm -r run test`). Así no se crea un paquete ni se agrega una dependencia.
- **S9 · Orden de los bloques.** El bloque 2 (RF-23) también modifica `packages/radar-core/src/mod.ts`. Este bloque va
  después y solo agrega una línea de export; no toca lo que dejó RF-23.

## 7. Preguntas abiertas
- P1 · Spec §7.2 dice que la alerta lleva «largo, corto y "cerrar" en el mismo mensaje». Esta spec no manda `s` =
  `cerrar`, porque el cierre lo decide `guardian` con `c` y `ema50` (RF-24, RN-11). ¿Basta así, o el Pine debe mandar
  también una señal de cierre? · **Bloquea:** no · **Se resuelve con:** Spec §7.2 · §4.2 Flujo D · RF-24
- P2 · RF-30 pide `strategy()` y no dice si el Pine pone órdenes simuladas (`strategy.entry`) para el Probador de
  Estrategias de TradingView. Esta spec no las pone (§3 NO). ¿Las quieres para mirar el Pine en el gráfico? Son solo de
  TradingView y no llegan al broker · **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-30 · §1.5 regla 4
- P3 · La paridad compara indicadores con 1e-6 contra la serie del backtest, que sale de Yahoo, Dukascopy o Binance
  (Spec §7.1). El gráfico de TradingView usa los precios de OANDA. Si los precios no son idénticos, los indicadores no
  van a calzar a 1e-6 aunque el Pine esté bien. ¿Se exporta el Pine sobre los mismos datos del backtest, o la
  tolerancia de RF-30 vale solo para la señal? · **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-30 · RNF-01 ·
  RN-19 · D-03
- P4 · ¿Quién guarda la versión y el hash del Pine en `alertas_tv.pine_hash` (Spec §12.4)? Ninguna RF de §4.3 lo dice ·
  **Bloquea:** no · **Se resuelve con:** Spec §12.4 · §6.3 `alertas_tv` · RF-35
- P5 · Para INT-1: las hermanas leen el aviso de formas distintas. Son cuatro cosas:
  - `alert_name`: RF-21 S1 usa `s` y RF-23 S2 espera `e5_xauusd_1d`. El JSON de RF-30 no trae estrategia ni timeframe.
  - `t`: en milisegundos aquí y en RF-21, en ISO-8601 en los ejemplos de RF-23.
  - `sym`: `XAUUSD` aquí, en RF-23 y en RF-24; `OANDA:XAUUSD` en el ejemplo de RF-21. Además, nadie llena
    `activos.instrumento_vivo`.
  - `hi`/`lo` en una vela con señal: el choque de S1 con RF-24 S2.

  ¿Se fijan en INT-1 o en la Spec? · **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-21, RF-23 y RF-30 · §6.3
  `eventos_webhook` y `alertas_tv`

## 8. Fuera de la Spec
- Qué significan `hi` y `lo` en E5: RF-30 los nombra y no los define. La spec usa el contrato de RF-23 S1 (S1).
- El patrón numérico de `str.format()` (S2) y el formato del CSV que lee la paridad (S4): la Spec nombra el export
  («Export chart data…» o `log.info()`), pero no sus columnas.
