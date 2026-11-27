# Spec · tarea 7 · RF-14 · Fixtures de equivalencia (`pnpm backtest fixtures`)

Estado: LISTA

- **Interfaz:** IF-01 (CLI `packages/backtest`) · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 6 «Supabase», junto con RF-12 y RF-13)

## 1. Objetivo
La CLI del backtest gana la orden `pnpm backtest fixtures`, que deja en el repo, para cada estrategia aprobada, las
operaciones y la serie completa de indicadores con las que la Tanda 2 comprobará que el Pine (RF-30) y `detectar`
(RF-23) operan exactamente lo que se probó (Spec §1.5 regla 2, RNF-01). Salen en CSV canónico, que manda, y en un espejo
JSON; un test falla si los dos difieren.

## 2. Contexto (fuentes)
- **Spec §3.3 RF-14** (requisito: 20 operaciones por estrategia aprobada y la serie completa de indicadores por activo
  y timeframe, CSV en `packages/backtest/fixtures/`, espejo JSON en `packages/radar-core/fixtures/`, columnas de §7.5;
  «Listo cuando»: si CSV y JSON difieren manda el CSV y el test falla; `warmup=1` en las primeras 2.000 velas, excluidas
  de la comparación). Mapa: RF-14 sin ⚠.
- Plan de la llave `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` §Requisitos de la tanda (fila RF-14, «Fixtures de
  equivalencia para la Tanda 2», bloque 6) y su línea «Norma»: el texto normativo es la Spec §3.3; si algo choca, manda la Spec.
- **Spec §7.5** (CSV canónico UTF-8, coma, punto decimal, ISO-8601 UTC; columnas de `{activo}_{tf}_indicadores.csv` y de
  `{estrategia}_{activo}_{tf}_trades.csv`, «20 operaciones»; espejo JSON en `packages/radar-core/fixtures/`).
- **Spec §3.5** (la Tanda 2 verifica contra estos fixtures el Pine y `detectar`; `combinaciones` es «la única tabla que el
  radar consulta para saber qué vigilar») · **§6.2** fila `combinaciones` (`estrategia_id`, `activo_id`, `timeframe`,
  `decision {activa, descartada}`, `params_hash`, `variante_gestion`, `veto_macro`) · **§5.5 RN-30** (estrategia `activa`
  = aprobó diseño, robustez, no vistos y fuera de muestra; por activo se opera donde PF ≥ 1,0).
- **Spec §16.4** (plantilla del issue de la Tanda 2: «los fixtures están en `packages/radar-core/fixtures/<estrategia>/`»)
  · **§2.5** (estructura: `packages/radar-core/fixtures/` en JSON; `packages/backtest` con la orden `fixtures`).
- **Spec §5.1 RN-18** (semilla Pine de los indicadores) · **§5.2** (Bollinger 20 / 2, RSI 14, ATR 14; EMA 20/50/200 de las
  columnas de §7.5) · **§10 RNF-01** (equivalencia sobre los 20 fixtures por estrategia) y **RNF-02** (determinismo) ·
  **§11 RT-01**, **RT-08** y **RT-12** (sin red ni base remota en tests; la nube de la fábrica no baja datos) · **DE-12**.
- **Spec §3.3 RF-18** (secuencia de la corrida automática: firma, datos, bloques, subida, informe, decisión por
  combinación e issue «Puerta 1»; no nombra `fixtures`).
- Issue #7 §Respuestas, última línea: «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el
  que no cambia ninguna regla de trading) y déjalo en los pendientes del PR» (base de S1–S8 y de P1–P4).
- ADR-002 (backtest en TypeScript, una sola implementación en `radar-core`).
- Specs hermanas leídas (todas de esta tanda #7):
  - **RF-01**: indicadores `ema`, `rsi`, `atr`, `bollinger` → `{ media, superior, inferior }` en `radar-core`, `NaN` sin
    valor; su §3 NO deja aquí «la serie completa de indicadores por activo y timeframe y su espejo CSV/JSON (RF-14)»; sus
    fixtures viven en `packages/radar-core/fixtures/indicadores/`.
  - **RF-02**: paquete `backtest`, `src/cli.ts`, dependencia `radar-core` `workspace:*`, `tsconfig` con `include: ["src"]`.
  - **RF-04**: velas en `packages/backtest/data/velas/<activo>_<tf>.csv` con encabezado `ts_utc,open,high,low,close,volume`.
  - **RF-10**: corridas en `results/<run_id>/`; `trades.csv` con `activo,timeframe,` + las columnas de §7.5; `metrics.json`
    con `estrategia_id`, `periodo`, `variante_gestion`, `veto_macro`, `params_hash`; corridas
    `veto-<e>-agrupado-agrupado-<con|sin>` con la variante de gestión elegida y las 10 combinaciones de la estrategia; su S12:
    `params_hash` es el mismo en todas las corridas de una versión de parámetros; su §3 NO deja aquí los fixtures (→ RF-14).
  - **RF-12**: su §3 NO deja aquí los fixtures; mismo patrón de `fetch` a la API REST con `SUPABASE_URL` y `SUPABASE_SECRET_KEY`.
  - **RF-16**: su §3 SÍ crea `combinaciones` (C14: `estrategia_id` y `activo_id` text, `params_hash`, `variante_gestion`
    y `veto_macro` admiten nulo) y `decidir_combinacion()`, que llena `params_hash` desde la fila `prueba` de la combinación y
    `variante_gestion` y `veto_macro` desde su `metrics` (su C17 y su S7).
  - **RF-18**: su §3 SÍ, orden `corrida automatica`, corre en orden firma, datos, bloques, `subir`, `informe` y `decidir`, y
    escribe `results/puerta1.md`; no trae el paso `fixtures` y ninguna línea suya lo deja a otra RF (P1).
  - **RF-06** P6 (motivos de `exit_reason` de RF-05 frente a §7.5) e **INT-1** P3 (quién corre `fixtures` con datos reales)
    citan esta spec; Grep `→ #7 RF-14` en las specs de la tanda: ninguna línea le deja otra cosa a RF-14.
- Skills `stack-app` (CLI Node, Vitest co-ubicado, sin dependencias nuevas, `radar-core` sin `node:*`), `plataforma-datos`
  (mocks del cliente, nunca qa ni prd, secretos solo del entorno), `reglas-proyecto` (§1.5 reglas 2 y 3).
- Premisa medida (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `.gitignore` ignora
  `packages/backtest/data/*` y `packages/backtest/results/`, no `packages/backtest/fixtures/`;
  `scripts/producto/gate-paso.mjs:36-40` lleva `pnpm backtest <orden>` a `pnpm --filter backtest run cli -- <orden>`. Nada
  de RF-14 está hecho.

## 3. Alcance
**SÍ**
- Orden `fixtures` en la CLI de `packages/backtest` (`pnpm backtest fixtures`), sin argumentos obligatorios.
- Lectura de las combinaciones aprobadas: un solo GET a `<SUPABASE_URL>/rest/v1/combinaciones` con `decision=eq.activa`,
  con `SUPABASE_URL` y `SUPABASE_SECRET_KEY` del entorno. «Estrategia aprobada» = estrategia con al menos una combinación
  `activa` (S1). La orden no escribe nada en la base.
- Por cada combinación activa, el archivo de operaciones `<e>_<activo>_<tf>_trades.csv` (`e` = `estrategia_id` en
  minúsculas): las 20 operaciones de esa combinación con `signal_ts` más reciente, tomadas de la corrida `veto` de
  `results/` cuyo `metrics.json` trae la misma estrategia, `variante_gestion` y `veto_macro` que la combinación (S2, S3),
  con las columnas de §7.5 (de `trade_id` a `params_hash`, sin `activo` ni `timeframe`) y cada valor copiado tal cual.
- Por cada par activo × timeframe distinto de las combinaciones activas, la serie completa `<activo>_<tf>_indicadores.csv`
  desde `data/velas/<activo>_<tf>.csv`: una fila por vela, columnas de §7.5, indicadores calculados con las funciones de
  `radar-core` (RF-01) y `warmup` = 1 en las primeras 2.000 filas y 0 en las demás (S4).
- Espejo JSON de cada CSV en `packages/radar-core/fixtures/`: operaciones en `<e>/<e>_<activo>_<tf>_trades.json`, series en
  `series/<activo>_<tf>_indicadores.json` (S5).
- Validación completa antes de escribir: variables, respuesta de la base, columnas de la combinación, corrida, hash,
  cantidad de operaciones y archivos de velas; si algo falla, la orden termina con código 1 sin escribir ningún archivo.
- Comparador CSV ↔ JSON (CSV manda) y un test sobre las carpetas reales del repo que falla si algún par difiere, si a un
  CSV le falta su JSON o si un JSON no tiene CSV; las filas con `warmup=1` quedan fuera de la comparación.
- Misma entrada → mismos bytes en todos los archivos escritos (RNF-02).
- Errores sin secretos ni cuerpo de la respuesta del servicio.

**NO**
- Decidir qué combinación o estrategia queda activa (RN-28 a RN-30), la tabla `combinaciones` y `decidir_combinacion()`
  (→ #7 RF-16 · Spec §3.3 RF-16; `01-spec-RF-16.md` §3 SÍ, tabla y RPC): aquí solo se lee `decision = activa`.
- Correr la matriz o escribir `results/` (→ #7 RF-10 · Spec §3.3 RF-10); calcular indicadores con otras fórmulas que las
  de `radar-core` o copiarlas (→ #7 RF-01 · Spec §3.3 RF-01).
- Llamar `pnpm backtest fixtures` desde `backtest-corrida.yml` o commitear los fixtures desde un workflow: la secuencia de
  la Spec §3.3 RF-18 no lo trae y `01-spec-RF-18.md` §3 SÍ tampoco, así que no tiene dueño en la Spec; queda en §8 «Fuera
  de la Spec» y en P1 para Sergio.
- Generar en este PR los fixtures reales: requieren velas reales y estrategias aprobadas, que solo existen después de la
  corrida de RF-18 en `iapro-dev` (DE-12, RT-12). Ningún archivo de datos en `packages/backtest/fixtures/` ni en
  `packages/radar-core/fixtures/{series,e1,e2,e3}/` entra en el diff.
- Subir los fixtures a Storage (RF-12 sube solo CSV y curva de una corrida) o al bucket `datos-mercado/`.
- La paridad con el Pine (`pnpm radar paridad`, RF-30), el simulador `scripts/tv-sim.ts` y su JSON por operación (RF-38),
  y comparar `detectar` contra los fixtures (RF-23): Tanda 2 (Spec §4.3), sin número de issue aún.
- Validar o traducir los valores de `exit_reason`, `side` u otras columnas de las operaciones (se copian tal cual; la
  diferencia de nombres de `exit_reason` es `01-spec-RF-06.md` P6).
- Borrar fixtures que ya estén en las carpetas y no correspondan a una combinación activa.
- Tocar `packages/radar-core/fixtures/indicadores/`, `casos/` ni `clasificacion/` (de RF-01, RF-05 y RF-11),
  `packages/backtest/src/__fixtures__/` (de RF-16), `packages/backtest/config/**` (pre-registro), `package.json`,
  `pnpm-lock.yaml`, `supabase/**` o `.github/**`.
- Dependencias nuevas (CSV y JSON se leen y escriben como texto con `node:fs`).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/equivalencia/fixtures.ts` | crear | orden `fixtures`: GET de combinaciones activas por `fetch` inyectable, búsqueda de la corrida `veto`, selección de las 20 operaciones, series con `radar-core`, validación completa y escritura de CSV y JSON (raíces de `packages/backtest` y `packages/radar-core` inyectables) |
| `packages/backtest/src/equivalencia/fixtures.test.ts` | crear | C1–C10 |
| `packages/backtest/src/equivalencia/comparar.ts` | crear | lectura de CSV canónico, conversión al espejo JSON, emparejado de archivos y comparador CSV ↔ JSON con exclusión de `warmup=1` |
| `packages/backtest/src/equivalencia/comparar.test.ts` | crear | C11, C12 |
| `packages/backtest/src/cli.ts` | modificar | registrar la orden `fixtures` (el archivo lo crea RF-02, bloque 1) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto ·
CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** En C1–C10 la raíz de `packages/backtest` y la de `packages/radar-core` son carpetas temporales del test
(con `data/velas/` y `results/` de prueba: velas sintéticas y corridas inventadas), `fetch` es un doble inyectado y
`globalThis.fetch` está reemplazado (`vi.stubGlobal`) por una función que lanza «red prohibida en tests» y que nunca se
llama. Salvo que el criterio diga otra cosa: `SUPABASE_URL = "https://ejemplo.invalid"`, `SUPABASE_SECRET_KEY =
"clave-de-prueba-123"`; el doble responde al GET de combinaciones con estado 200 y
`[{ "estrategia_id": "E1", "activo_id": "xauusd", "timeframe": "1d", "params_hash": "<h>", "variante_gestion": "be_1r", "veto_macro": true }]`
(`<h>` = 64 caracteres `c`); `results/` tiene `veto-e1-agrupado-agrupado-con/` (`metrics.json` con `periodo: "veto"`,
`estrategia_id: "E1"`, `variante_gestion: "be_1r"`, `veto_macro: true`, `params_hash: <h>`; `trades.csv` con encabezado
`activo,timeframe,` + las columnas de operaciones de Spec §7.5, 25 filas `xauusd,1d` con `signal_ts` en 25 días distintos y
10 filas `spx,1d`) y `veto-e1-agrupado-agrupado-sin/` (igual, con `veto_macro: false` y otras 25 filas `xauusd,1d`); y
`data/velas/xauusd_1d.csv` trae 2.100 velas diarias sintéticas con encabezado `ts_utc,open,high,low,close,volume`.
«Escribe» = crea o sobrescribe archivos bajo `<raíz backtest>/fixtures/` o `<raíz radar-core>/fixtures/`.

*Entrada y base de datos (solo lectura)*
- **C1** · Dado un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` · Cuando se ejecuta `fixtures` · Entonces termina
  con código 1, el error nombra las dos variables, `fetch` no se llama y no escribe ningún archivo
  · **Verifica:** `packages/backtest/src/equivalencia/fixtures.test.ts` › «C1 · sin variables de la base no hace nada»
- **C2** · Dado el doble por defecto · Cuando se ejecuta `fixtures` · Entonces `fetch` recibe exactamente una llamada: un
  GET a `https://ejemplo.invalid/rest/v1/combinaciones` con el filtro `decision=eq.activa` y las cabeceras `apikey` y
  `Authorization: Bearer` con la clave; ninguna URL contiene `/rpc/` y no hay ningún POST, PATCH, PUT ni DELETE; y
  `grep -nE "method: *['\"](POST|PATCH|PUT|DELETE)|/rpc/" packages/backtest/src/equivalencia/fixtures.ts` no devuelve nada
  (código 1)
  · **Verifica:** `fixtures.test.ts` › «C2 · solo lee combinaciones activas» · y el grep citado
- **C3** · Dado el doble que responde al GET con estado 500 y cuerpo `{"message":"detalle interno"}` · Cuando se ejecuta
  `fixtures` · Entonces termina con código 1, el error contiene «500» y «combinaciones», ni el error ni la salida contienen
  `clave-de-prueba-123` ni `detalle interno`, y no escribe ningún archivo
  · **Verifica:** `fixtures.test.ts` › «C3 · error de la base sin secretos ni cuerpo»
- **C4** · Dado el doble que responde al GET `[]` · Cuando se ejecuta `fixtures` · Entonces termina con código 0, la salida
  contiene «ninguna estrategia aprobada», no escribe ningún archivo y no lee `results/` ni `data/velas/` (sin estrategia
  `activa` no hay fixtures: RN-30, Spec §3.3 RF-14 «por estrategia aprobada»)
  · **Verifica:** `fixtures.test.ts` › «C4 · sin estrategia aprobada no escribe nada»

*Operaciones (20 por combinación activa)*
- **C5** · Dado el estado por defecto y un archivo previo `<raíz backtest>/fixtures/e3_spx_1d_trades.csv` con contenido
  `x` · Cuando se ejecuta `fixtures` · Entonces termina con código 0 y `<raíz backtest>/fixtures/e1_xauusd_1d_trades.csv`
  tiene: primera línea exactamente `trade_id,side,signal_ts,tramo_len,tramo_high,tramo_low,ema20,ema50,ema200,rsi14,atr14,entry_level,stop_level,tp_level,fill_ts,fill_price,gap_fill,exit_ts,exit_price,exit_reason,days_held,steps,risk_pct,cost_spread_r,cost_funding_r,r_gross,r_net,params_hash`;
  exactamente 20 filas de datos, que son las 20 filas `xauusd,1d` de `veto-e1-agrupado-agrupado-con/trades.csv` con
  `signal_ts` más reciente, en orden ascendente de `signal_ts`, cada celda con el mismo texto que en el origen; ninguna fila
  `spx` ni ninguna de la corrida `-sin`; líneas separadas por `\n` y el archivo termina en `\n`; y
  `e3_spx_1d_trades.csv` sigue con contenido `x` (Spec §7.5 «20 operaciones»)
  · **Verifica:** `fixtures.test.ts` › «C5 · las 20 operaciones más recientes de la combinación, columnas de §7.5»
- **C6** · Dado la ejecución de C5 · Cuando se lee `<raíz radar-core>/fixtures/e1/e1_xauusd_1d_trades.json` · Entonces es
  un arreglo JSON de 20 objetos, en el mismo orden que las filas del CSV, cada uno con exactamente las 28 claves del
  encabezado de C5; cada valor es el número de la celda si la celda es un número decimal (`-?\d+(\.\d+)?([eE][+-]?\d+)?`),
  `null` si la celda está vacía y el texto de la celda en otro caso; y el comparador de C11 no encuentra diferencias entre
  ese CSV y ese JSON
  · **Verifica:** `fixtures.test.ts` › «C6 · espejo JSON de las operaciones»
- **C7** · Dado, en cada caso por separado: (a) `results/` sin ninguna corrida `veto` de E1 con `variante_gestion: "be_1r"`
  y `veto_macro: true`; (b) dos carpetas con esa misma identidad; (c) el `metrics.json` de la corrida `-con` con
  `params_hash` = 64 caracteres `d`; (d) solo 19 filas `xauusd,1d` en su `trades.csv`; (e) la combinación con
  `variante_gestion: null` (y, en otro caso, sin `params_hash`) · Cuando se ejecuta `fixtures` · Entonces cada caso termina
  con código 1 sin escribir ningún archivo (tampoco la serie de indicadores), y el error contiene: (a) y (b) `E1` y `veto`;
  (c) los dos hashes; (d) `E1`, `xauusd`, `1d` y `19`; (e) el nombre de la columna vacía (S2, S3, S6)
  · **Verifica:** `fixtures.test.ts` › «C7 · corrida, hash, cantidad o combinación incompleta: no escribe nada»

*Serie de indicadores por activo y timeframe*
- **C8** · Dado el estado por defecto · Cuando se ejecuta `fixtures` · Entonces `<raíz backtest>/fixtures/xauusd_1d_indicadores.csv`
  tiene primera línea exactamente `ts_utc,open,high,low,close,volume,ema20,ema50,ema200,rsi14,atr14,bb_mid,bb_up,bb_lo,warmup`
  y 2.100 filas de datos en el orden de `data/velas/xauusd_1d.csv`; en cada fila `ts_utc` es el texto de la vela y `open`,
  `high`, `low`, `close` y `volume` valen lo mismo que en la vela; `ema20`, `ema50`, `ema200`, `rsi14`, `atr14`, `bb_mid`,
  `bb_up` y `bb_lo` son, al leerlos como número, iguales (`===`) a `ema(cierres, 20)`, `ema(cierres, 50)`,
  `ema(cierres, 200)`, `rsi(cierres, 14)`, `atr(altos, bajos, cierres, 14)` y `bollinger(cierres, 20, 2)` (`media`,
  `superior`, `inferior`) de `radar-core` en esa posición, y la celda está vacía donde la función devuelve `NaN`; `warmup` es
  `1` en las filas 1 a 2.000 y `0` en las filas 2.001 a 2.100; y `<raíz radar-core>/fixtures/series/xauusd_1d_indicadores.json`
  es su espejo con las reglas de C6. Y Dado un `data/velas/xauusd_1d.csv` de 300 velas · Cuando se ejecuta · Entonces las
  300 filas llevan `warmup` `1` (Spec §3.3 RF-14, §7.5, RN-18, §5.2)
  · **Verifica:** `fixtures.test.ts` › «C8 · serie completa con radar-core y warmup en las primeras 2.000 velas»
- **C9** · Dado el doble que responde al GET con tres combinaciones activas: `E1 xauusd 1d`, `E2 xauusd 1d` y `E1 spx 4h`
  (con sus corridas `veto` y operaciones suficientes en `results/`) y `data/velas/` con `xauusd_1d.csv` y `spx_4h.csv` ·
  Cuando se ejecuta `fixtures` · Entonces escribe exactamente dos series, `xauusd_1d_indicadores.csv` y
  `spx_4h_indicadores.csv` (y sus dos espejos en `series/`), y tres archivos de operaciones, `e1_xauusd_1d_trades.csv`,
  `e2_xauusd_1d_trades.csv` y `e1_spx_4h_trades.csv` (y sus espejos en `e1/` y `e2/`); y Dado lo mismo sin
  `data/velas/spx_4h.csv` · Cuando se ejecuta · Entonces termina con código 1, el error contiene `spx_4h.csv` y no escribe
  ningún archivo
  · **Verifica:** `fixtures.test.ts` › «C9 · una serie por activo y timeframe de las combinaciones activas»
- **C10** · Dado el estado de C9 completo · Cuando se ejecuta `fixtures` dos veces, borrando las carpetas de fixtures entre
  una y otra · Entonces el sha256 de cada archivo escrito es igual en las dos ejecuciones (RNF-02)
  · **Verifica:** `fixtures.test.ts` › «C10 · misma entrada, mismos bytes»

*Equivalencia CSV ↔ JSON (el CSV manda)*
- **C11** · Dado, en una carpeta temporal, un par `xauusd_1d_indicadores.csv` de 2.010 filas (filas 1–2.000 con `warmup`
  `1`) y su espejo JSON generado con las reglas de C6, y un par de operaciones `e1_xauusd_1d_trades.csv` / `e1/e1_xauusd_1d_trades.json`
  · Cuando se comparan · Entonces (a) sin cambios, el comparador devuelve cero diferencias; (b) con el `ema20` de la fila
  2.005 cambiado en el JSON, devuelve una diferencia que nombra el archivo, el `ts_utc` de la fila, la columna `ema20`, el
  valor del CSV y el del JSON, y su texto contiene «manda el CSV»; (c) con el `ema20` de la fila 10 (`warmup` `1`) cambiado
  en el JSON, devuelve cero diferencias; (d) con el `r_net` de una operación cambiado en el JSON, devuelve una diferencia
  que nombra el `trade_id`; (e) con una fila menos en el JSON, con un CSV sin su JSON y con un JSON sin su CSV, devuelve
  una diferencia que nombra el archivo que falta o que no calza (Spec §3.3 RF-14 «Listo cuando»)
  · **Verifica:** `packages/backtest/src/equivalencia/comparar.test.ts` › «C11 · el comparador detecta diferencias y excluye el warmup»
- **C12** · Dado el repo · Cuando corre el test sobre las carpetas reales (`packages/backtest/fixtures/*.csv` frente a
  `packages/radar-core/fixtures/series/*.json` y `packages/radar-core/fixtures/{e1,e2,e3}/*.json`) · Entonces pasa solo si
  el comparador de C11 devuelve cero diferencias, y si devuelve alguna el test falla mostrándolas; sin ningún CSV ni JSON en
  esas carpetas (estado de este PR, S7) pasa e informa 0 pares
  · **Verifica:** `comparar.test.ts` › «C12 · los fixtures del repo: CSV y JSON iguales»

*Composición y CLI*
- **C13** · Dado `packages/backtest/src/equivalencia/fixtures.ts` y `packages/backtest/src/cli.ts` · Cuando se buscan
  imports y registro · Entonces `grep -n "radar-core" packages/backtest/src/equivalencia/fixtures.ts` devuelve al menos una
  línea de import (los indicadores no se reimplementan: RF-01, ADR-002); y `grep -n "fixtures" packages/backtest/src/cli.ts`
  devuelve al menos una línea que registra la orden y otra que importa desde `./equivalencia/fixtures` (registrar la orden no
  tiene comportamiento propio aparte de C1–C10)
  · **Verifica:** los dos greps (no es un test de Vitest: mide la estructura; el comportamiento lo cubren C1–C10)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguna escritura en Supabase (ni `iapro-dev`, ni `iapro-qa`, ni prd) ni en n8n: la orden hace un
  solo GET de lectura (C2). Escribe archivos solo en las dos carpetas de fixtures del repo y nunca borra. Los tests simulan
  `fetch` y usan carpetas temporales (RT-08).
- **Riesgo de seguridad:** `SUPABASE_SECRET_KEY` se lee solo del entorno dentro de `fixtures.ts` y nunca se imprime (C3);
  ninguna URL ni ref de proyecto fijos en el código (skill `plataforma-datos`). La orden la corre el workflow o el PC con
  los secretos del environment, nunca la nube de la fábrica con variables reales.
- **Nivel esperado: bajo** para esta RF por el script (`packages/backtest/src/**` no está en la tabla de alto ni en
  `riesgo.reglas_proyecto`). La tanda completa queda **alta** por otros bloques (`packages/backtest/config/**`,
  `supabase/migrations/**`, `package.json`, `pnpm-lock.yaml`, `.github/**`) y por la llave. Lo subiría en esta RF tocar
  `packages/backtest/config/**` o `package.json` (los excluye §3 NO).
- **S1** · «Estrategia aprobada» = estrategia con al menos una fila de `combinaciones` con `decision = activa`, y las
  combinaciones que reciben fixture son esas filas: la decisión ya la tomó RF-16 con RN-28 a RN-30 y `combinaciones` es lo
  único que el radar consulta, así que la orden no reimplementa ningún criterio · Fuente: Spec §5.5 RN-30, §3.5, §6.2;
  `01-spec-RF-16.md` §3 SÍ.
- **S2** · Las operaciones salen de la corrida `veto` cuya configuración es la que se opera (`variante_gestion` y
  `veto_macro` de la combinación): es la única corrida de RF-10 con la configuración elegida, el período de diseño completo
  y cada combinación simulada por separado; `prueba` (2019–2026) puede no llegar a 20 operaciones por combinación y
  `portafolio` filtra por el límite de posiciones. RF-16 toma `variante_gestion` y `veto_macro` de la fila `prueba`
  (su C17 y su S7), que corre con esa misma configuración, y el `params_hash` es el mismo en todas las corridas de una
  versión (RF-10 S12), así que el hash de la corrida `veto` calza con el de la combinación · Fuente: spec RF-10 C3, C15,
  S3 y S12; spec RF-16 C17 y S7; Spec §1.5 regla 2; issue §Respuestas. Ver P2.
- **S3** · Se toman las 20 con `signal_ts` más reciente (desempate: `trade_id`), que son las que el historial del gráfico de
  TradingView alcanza para la paridad del Pine; con menos de 20 la orden falla en vez de escribir un fixture incompleto ·
  Fuente: Spec §7.5 «20 operaciones», §3.3 RF-30; issue §Respuestas. Ver P2.
- **S4** · `warmup` = 1 en las filas 1 a 2.000 de la serie (contadas desde la primera vela del archivo) y 0 en las demás;
  una serie de 2.000 velas o menos queda entera con `warmup` 1. «Excluidas de la comparación» se aplica al comparador CSV ↔
  JSON de este RF y queda escrito en la columna para la paridad de la Tanda 2 · Fuente: Spec §3.3 RF-14 «Listo cuando». Ver P3.
- **S5** · Nombres: CSV planos en `packages/backtest/fixtures/` con los nombres de §7.5 y `estrategia` en minúsculas (`e1`,
  como los `run_id` de RF-10); espejo de operaciones en `packages/radar-core/fixtures/<e>/` (Spec §16.4) y de series en
  `packages/radar-core/fixtures/series/`, para no mezclarse con los 5 fixtures de 300 velas de RF-01 en
  `fixtures/indicadores/`. Números escritos con la representación decimal más corta de JavaScript (`String(n)`, punto
  decimal), celda vacía para «sin valor» · Fuente: Spec §7.5, §16.4, spec RF-01 §4.
- **S6** · La orden exige `params_hash`, `variante_gestion` y `veto_macro` no nulos en cada combinación activa y que el
  `params_hash` de la corrida sea el de la combinación; si una fila llega con una de esas columnas vacía, la orden falla
  nombrando la columna (C7 e). RF-16 las llena en `decidir_combinacion()` desde la fila `prueba` (su C17 y su S7), pero su
  C14 las deja admitir nulo, así que el chequeo sigue siendo necesario · Fuente: Spec §6.2 `combinaciones`; spec RF-16 C14,
  C17 y S7.
- **S7** · Este PR no trae fixtures reales: la nube de la fábrica no tiene velas reales ni estrategias aprobadas (DE-12,
  RT-12; RF-16 decide recién en la corrida de RF-18). C12 pasa con 0 pares hasta que alguien corra la orden con datos
  reales y commitee los archivos. **Pendiente del PR para Sergio** · Fuente: Spec §3.3 RF-18, DE-12. Ver P1.
- **S8** · `pnpm backtest fixtures` lee `combinaciones` con `SUPABASE_SECRET_KEY`, como las demás órdenes de la CLI que
  hablan con la base (RF-10, RF-12, RF-16 `decidir`) · Fuente: specs RF-10, RF-12 y RF-16; skill `plataforma-datos`
  (service role solo en scripts y Actions).
- Sin interfaz ni mutación desde una pantalla: no aplican la Regla D ni el mensaje canónico al usuario (los errores son de
  una CLI que se lee en el log).
- Los greps de C2 y C13 no los corrí: esta etapa no tiene terminal y los archivos aún no existen; son literales simples
  sobre un archivo (sin `-r`) y los corre el probador o el auditor.

## 7. Preguntas abiertas
Todas con supuesto y sin bloquear (issue #7 §Respuestas: «toma el supuesto más conservador… y déjalo en los pendientes
del PR»). Van a los pendientes del PR para Sergio.
- P1 · ¿Quién corre `pnpm backtest fixtures` con los datos reales y commitea los archivos al repo, y cuándo? La secuencia de
  RF-18 en la Spec no lo trae, la spec de RF-18 tampoco (su orden `corrida automatica` termina en `decidir` y
  `puerta1.md`) y INT-1 lo deja abierto (su P3); los fixtures deben estar en git antes de la Tanda 2 (Spec §3.5, §16.4) ·
  **Bloquea:** no (S7) · **Se resuelve con:** Spec §3.3 RF-18, §3.5, §16.4; `01-spec-RF-18.md` §3 SÍ; `01-spec-INT-1.md` P3
- P2 · ¿De qué corrida y período salen las 20 operaciones (diseño con la configuración elegida, fuera de muestra o todo el
  histórico) y cuáles 20 (las más recientes, las primeras, una muestra que cubra gap, stop y objetivo en la misma vela)? ·
  **Bloquea:** no (S2, S3) · **Se resuelve con:** Spec §3.3 RF-14, §7.5, RNF-01
- P3 · «`warmup=1` en las primeras 2.000 velas excluidas de la comparación»: ¿la exclusión vale para el test CSV ↔ JSON de
  RF-14 o solo para la paridad con el Pine (RF-30), que es donde la historia previa difiere? · **Bloquea:** no (S4) ·
  **Se resuelve con:** Spec §3.3 RF-14 y RF-30, RN-18
- P4 · «La serie completa de indicadores por activo y timeframe»: ¿de todos los activos y timeframes o solo de los de las
  combinaciones activas? Esta spec deja solo los de las activas (lo que la Tanda 2 verifica) para no cargar el repo con
  series que nadie compara · **Bloquea:** no · **Se resuelve con:** Spec §3.3 RF-14, §3.5

## 8. Fuera de la Spec
- Correr `pnpm backtest fixtures` dentro de `backtest-corrida.yml` y commitear los archivos que deja: la Spec §3.3 RF-14
  pide la orden y RF-18 no la pone en la corrida; ninguna spec de la tanda lo toma (P1). No entra al alcance.
- Los nombres de carpeta del espejo (`series/`, `<e>/`), la regla de selección de las 20 operaciones y el formato de
  número del CSV se fijan para que la salida sea determinista (S2–S5); no son reglas de trading nuevas.
