# Spec · bloque 2/7 · ingesta y detección (tarea 152)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-21 · C1». -->

- **Bloque:** 2/7 · **RF:** RF-21, RF-23 · **Base:** sí

---

<!-- 01-spec-RF-21.md -->
# Spec · tarea 152 · RF-21 · Edge Function `ingest`: diferencia con §4.6 (Tanda 3)

Estado: LISTA

- **Interfaz:** transversal (Supabase, Flujo B de IF-02; tanda con llave `radar-tanda3-20261229`) · **Tipo:** feat ·
  **Scope:** radar · **Issue:** #152 (tanda C, bloque 2 «ingesta y detección», con RF-23)

## 1. Objetivo
La Tanda 3 construye solo la diferencia entre el `ingest` que ya está en `dev` y las respuestas de la Spec §4.6. Medido
el código, `ingest` ya cumple las tres respuestas de RF-21 y la de RF-23 P5. El cambio se reduce a fijar en un test el
contrato del aviso de §4.6 (`sym` sin prefijo, `alert_name` = `s`, `t` en milisegundos UTC, `payload` sin `k`) y a
comprobar con criterios que no se abrió ninguna excepción de IP y que el gate sigue cubriendo las Edge Functions. El
código de la función no se toca.

## 2. Contexto (fuentes)
- **Spec §4.7** «Alcance»: de las demás RF, solo la diferencia entre `dev` y §4.6 y las secciones corregidas en la
  v1.2.12. Lo que ya cumple no se toca ni se reescribe, y sus pruebas siguen pasando. La guía, en la fila «RF-21, RF-23»:
  contrato del aviso (`t` en milisegundos UTC, `sym` sin prefijo, el nombre de la alerta no viaja y lo arma `detectar`).
- **Spec §4.6** «Para todas las RF» · Aviso de TradingView: 13 campos de RF-30, `sym` sin prefijo, `t` = cierre de la vela
  en milisegundos UTC, el nombre de la alerta no viaja.
- **Spec §4.6 Bloque 2** · RF-21 P1 (`ingest` guarda `alert_name` = `s` solo como llave anti-duplicados; el nombre
  `e5_xauusd_1d` lo arma `detectar`) · RF-21 P2 (tv-sim no pasa el filtro de IP en `dev` y no se abre ninguna excepción)
  · RF-21 P3 (`payload` sin `k`; `symbol` = `sym` tal cual) · RF-23 P5 (RF-21 amplía el gate con las pruebas y el
  `deno check` de todas las Edge Functions) · RF-38 P1 (`ingest` de `dev` no acepta IPs extra por ningún camino).
- **Spec §6.3** fila `eventos_webhook` (corregida en la v1.2.12): `alert_name` guarda `s`; `symbol` es `sym` tal cual;
  `bar_time` es `t`; `payload` va sin `k`. Fila `alertas_tv`: `alert_name` lo arma `detectar`.
- **Spec §4.3 RF-21** (definición, sin ⚠ en el mapa) · **§7.2** fila Webhook (las cuatro IPs) · **§4.6 RF-30 P5**.
- **ADR-017** §«Lo que cambia un supuesto»: en «Detección» lista `t` en milisegundos y `alert_name` armado por `detectar`
  (lado de RF-23). No lista ningún cambio en `ingest`.
- Issue #152, sección «Respuestas»: las de §4.6 valen una por una y no se vuelven a preguntar.
- Skills: `plataforma-datos` (mocks siempre, RT-08), `stack-app` (Vitest co-ubicado, sin dependencias nuevas).
- **Premisa medida (FA-48)** sobre el código actual:
  - `supabase/functions/ingest/ingest.ts:71-74`: `nombreAlerta` devuelve `s`. En `:110-116`, la fila lleva
    `symbol: datos['sym']` sin cambios, `bar_time: new Date(t).toISOString()` y `payload` sin `k` (`:107-108`).
  - Lista de IPs: fija y congelada (`:9-14`, `Object.freeze`), con un solo punto de decisión (`:84`).
    `index.ts` solo lee `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y `TV_SECRET` (`:13`, `:14`, `:29`). No hay variable ni
    opción para IPs extra.
  - `scripts/producto/gate-paso.mjs:78-93`: `deno:check` agrega `deno check --config <f>/deno.json <f>/index.ts` por cada
    Edge Function y `test` agrega `vitest run --dir supabase/functions`. Lo prueba `gate-paso.check.mjs` (C15, C16).
    `factory.config.json:90` tiene `test` y `deno:check` en `gate.completo`, y `package.json:13,15` los envía a
    `gate-paso.mjs`.
  - Pruebas actuales: `ingest.test.ts` (C1–C11 de la tarea 132) usa `sym: 'OANDA:XAUUSD'`, el formato anterior a §4.6.
    `supabase/functions/_integracion/flujo-senal.test.ts:18-21,152` ya usa `sym: 'XAUUSD'` y afirma `symbol`, pero no
    afirma `alert_name` = `s` con `s = 'largo'`. Ningún test de `ingest` fija el aviso de §4.6 completo.
- Specs hermanas: tarea 132, `01-spec-RF-21.md` (su S1, S5 y S7 y sus P1–P3 son las preguntas que §4.6 respondió, y las
  respuestas confirman los supuestos). En #152 no hay otra spec todavía (Glob `.fabrica/tareas/152/01-spec*`). Grep
  `→ #152` en `.fabrica/tareas/` no devuelve nada: ninguna spec deja algo a esta.
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- Un caso nuevo en `supabase/functions/ingest/ingest.test.ts` que fija el contrato del aviso de §4.6 con el aviso
  inventado de abajo: `alert_name` = `s` (nunca un nombre armado como `e5_xauusd_1d`), `symbol` = `XAUUSD` tal cual,
  `bar_time` sale de `t` en milisegundos UTC, `payload` trae las 12 claves sin `k` y ninguna clave agregada.
- Comprobar, sin cambiar código, que `ingest` no acepta IPs fuera de las cuatro de §7.2 por ningún camino: ni variable de
  entorno ni opción de `crearIngest`.
- Comprobar, sin cambiar código, que el gate sigue corriendo las pruebas y el `deno check` de `ingest` (RF-23 P5).
- Los casos C1–C11 actuales de `ingest.test.ts` y el test de integración siguen pasando sin cambios.

**NO**
- Cambiar `supabase/functions/ingest/ingest.ts`, `index.ts`, `deno.json` o `supabase/config.toml`: ya cumplen §4.6
  (Spec §4.7: lo que ya cumple no se toca). Tampoco se actualizan sus comentarios que citan los supuestos S1, S2 y S5 de
  la tarea 132.
- Reescribir los casos C1–C11 actuales de `ingest.test.ts` (por ejemplo, cambiar su `sym: 'OANDA:XAUUSD'`). Siguen
  siendo válidos porque `ingest` guarda `sym` tal cual llegue.
- Armar `alert_name` = `e5_xauusd_1d`, el latido en `alertas_tv`, traducir `sym` a `activos.id`, la vigencia de BTC 4h,
  la rechazada sin aviso y el veto macro: son de `detectar` (RF-23, bloque 2 de esta tanda · Spec §4.6 RF-23 P1–P10,
  §6.3 `alertas_tv`). Su spec todavía no existe en #152, pero la guía de §4.7 se lo asigna y el issue #152 lo nombra en
  «Requisitos».
- `scripts/tv-sim.ts` y sus fixtures (RF-38, fuera de la Tanda 3 · Spec §4.7 «Fuera»). Si aparece una diferencia, va a
  pendientes del PR.
- Validar el segmento aleatorio de la URL, poner un límite de tamaño o medir `x-forwarded-for` en el gateway (S2 de la
  tarea 132): la Spec no lo pide (§8).
- Tocar `scripts/producto/gate-paso.mjs`, `gate-paso.check.mjs`, `package.json`, `factory.config.json` o `.github/**`.
  El gate ya cumple RF-23 P5. `factory.config.json` y `.github/**` son además núcleo cerrado para la llave.
- Escalar la vara por la raíz de las operaciones (issue #152 «Respuestas»: pendiente, no se construye).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/functions/ingest/ingest.test.ts` | modificar | agrega solo el caso «RF-21 · C1» (contrato del aviso de §4.6); los casos C1–C11 actuales quedan intactos |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas de producción).

**Del cambio.** Datos inventados: `secreto = 'k-prueba-123'`, IP `52.89.214.238`. El aviso de §4.6 tiene 13 campos:
`{"v":1,"s":"largo","sym":"XAUUSD","t":1772575200000,"c":1995,"ema20":1980,"ema50":1960,"ema200":1900,"rsi14":55,"atr14":20,"hi":2000,"lo":1990,"k":"k-prueba-123"}`.
`insertar` es un `vi.fn()` que resuelve `{ error: null }`. No hay pantalla ni botón, así que no aplican la Regla D ni el
mensaje canónico de la UI. El camino de error es el código HTTP con cuerpo `{"ok":false}` (C1–C10 de la tarea 132,
vigentes por C4).
- **C1** · Dado `crearIngest({ secreto: 'k-prueba-123', insertar })` · Cuando recibe un `POST` desde
  `x-forwarded-for: 52.89.214.238` con el aviso de §4.6, y después el mismo aviso con `"s":"corto"` · Entonces cada
  pedido responde 200 con cuerpo `{"ok":true}`. `insertar` se llamó dos veces. La primera fila es exactamente
  `{ alert_name: 'largo', symbol: 'XAUUSD', bar_time: '2026-03-03T22:00:00.000Z', payload: <el aviso sin k>, ip_origen:
  '52.89.214.238' }`, y la segunda difiere solo en `alert_name: 'corto'` y `payload.s: 'corto'`. En ninguna de las dos
  `alert_name` es `e5_xauusd_1d`. El `payload` tiene 12 claves, todas del aviso: ninguna se agrega ni se quita salvo `k`
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «RF-21 · C1 · contrato del aviso de §4.6 (sym sin
  prefijo, alert_name = s)»
- **C2** · Dado el código de `ingest` en la rama · Cuando se buscan las IPs, las variables de entorno y un nombre de
  alerta armado · Entonces se cumplen las cuatro salidas:
  - `grep -cE "'(52\.89\.214\.238|34\.212\.75\.30|54\.218\.53\.128|52\.32\.178\.7)'," supabase/functions/ingest/ingest.ts` imprime `4`.
  - `grep -c "IPS_TRADINGVIEW.includes" supabase/functions/ingest/ingest.ts` imprime `1`.
  - `grep -oE "Deno\.env\.get\(['\"][A-Z_]+['\"]\)" supabase/functions/ingest/index.ts | sort -u` imprime exactamente
    tres líneas, con `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL` y `TV_SECRET`.
  - `grep -nE "e5_|toLowerCase|combinacion" supabase/functions/ingest/ingest.ts supabase/functions/ingest/index.ts` no
    imprime nada.

  El caso C1 actual de `ingest.test.ts` (IP `203.0.113.5` o sin cabecera → 403) sigue pasando.
  · **Verifica:** los cuatro comandos, con esa salida, y `pnpm exec vitest run supabase/functions/ingest` con código 0
- **C3** · Dado la rama con esta RF · Cuando se corre `node --test scripts/producto/gate-paso.check.mjs` y luego
  `node --input-type=module -e "import('./scripts/producto/gate-paso.mjs').then(m => console.log(JSON.stringify([m.decidir('deno:check'), m.decidir('test')])))"`
  desde la raíz · Entonces el primero termina con código 0, y la salida del segundo contiene
  `["deno","check","--config","supabase/functions/ingest/deno.json","supabase/functions/ingest/index.ts"]` y
  `["pnpm","exec","vitest","run","--dir","supabase/functions"]`
  · **Verifica:** los dos comandos, con esa salida
- **C4** · Dado la rama con esta RF · Cuando se corren
  `git diff --name-only origin/dev...HEAD -- . ':(exclude).fabrica'`
  y `pnpm exec vitest run supabase/functions/ingest supabase/functions/_integracion` · Entonces la lista del primero no
  incluye `supabase/functions/ingest/ingest.ts`, `supabase/functions/ingest/index.ts`,
  `supabase/functions/ingest/deno.json` ni `supabase/config.toml`, y vitest termina con código 0, con los casos C1–C11
  de `ingest.test.ts` y los de `flujo-senal.test.ts` en verde
  · **Verifica:** los dos comandos, con esa salida. Si RF-23 u otro bloque de la tanda llegara a tocar `index.ts` o
  `config.toml`, el auditor compara contra el commit del bloque 2 en vez de `origin/dev`

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo sube `supabase/functions/ingest/**` (`factory.config.json:78`,
  `riesgo.reglas_proyecto`: «entrada del webhook de TradingView», con `excepto_tests: false`, así que el test también
  cuenta). La tanda con llave es alta de todos modos (referencia §Tanda «Con llave»). Esta RF no agrega nada que suba
  el nivel por otro lado.
- **Escrituras irreversibles:** ninguna. No hay migración ni cambio en la función desplegada. El test usa `insertar`
  simulado, sin red ni base (RT-08). Ningún test ni sesión llama a `ingest` de `iapro-dev`.
- **Seguridad:** ninguna superficie nueva. C2 deja medido que no existe un camino para IPs extra (RF-21 P2, RF-38 P1).
- **Pruebas que nacen en verde:** C1 fija un comportamiento que el código ya tiene, así que el probador-rojo no verá un
  rojo. Lo anota como «verde de entrada: premisa medida en spec §2» y no fuerza un rojo cambiando el código. C2–C4 son
  comandos.
- **No corrido por el redactor:** esta sesión no tiene `Bash`. Revisé las salidas de C2 con Grep sobre los mismos
  archivos: 4 IPs en `ingest.ts:10-13`, una sola decisión en `:84`, tres `Deno.env.get` distintos en `index.ts` y nada
  con `e5_|toLowerCase|combinacion` en la carpeta. La de C3 la deduje leyendo `gate-paso.mjs:39-47,78-93`. El auditor
  los corre tal cual.
- **S1** · `alert_name` = `s` es solo la llave anti-duplicados. Que dos avisos de estrategias distintas para el mismo
  `sym` y vela choquen no ocurre, porque cada activo tiene una única combinación activa · Fuente: Spec §4.6 «Aviso de
  TradingView» y RF-21 P1; §6.3 `eventos_webhook`.
- **S2** · Los casos de la tarea 132 con `sym: 'OANDA:XAUUSD'` siguen siendo válidos: prueban que `ingest` guarda `sym`
  tal cual, que es justo lo que pide RF-21 P3. No se reescriben (Spec §4.7) · Fuente: Spec §4.6 RF-21 P3; §4.7.
- **S3** · RF-23 P5 («RF-21 amplía el gate») ya lo cumplió la Tanda 2 en `gate-paso.mjs`. Esta RF solo lo comprueba
  (C3) · Fuente: `scripts/producto/gate-paso.mjs:10-13,78-93`; `factory.config.json:90`.

## 7. Preguntas abiertas
Ninguna. §4.6 responde las tres preguntas de RF-21 de la tarea 132 y RF-23 P5, y el código ya las cumple.

## 8. Fuera de la Spec
- Validar en `ingest` el segmento aleatorio de la URL (Spec §7.2 lo pone en la URL, pero RF-21 no pide revisarlo).
- Medir qué cabecera de IP entrega el gateway de Supabase en `dev` (S2 de la tarea 132). §4.6 RF-21 P2 solo pide que
  contra `dev` el filtro rechace (403), y eso se comprueba con una alerta real, fuera de la nube. Va como pendiente del
  PR, no como criterio.
- Un límite de tamaño del cuerpo o de pedidos por minuto: la Spec no lo pide.

---

<!-- 01-spec-RF-23.md -->
# Spec · tarea 152 · RF-23 · Edge Function `detectar`: diferencia con §4.6 (Tanda 3)

Estado: LISTA

- **Interfaz:** transversal (núcleo `radar-core` y Edge Function del Flujo B de IF-02; tanda con llave
  `radar-tanda3-20261229`) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 (tanda C, bloque 2 «ingesta y
  detección», con RF-21)

## 1. Objetivo
La Tanda 3 construye solo lo que le falta a `detectar` en `dev` para cumplir las respuestas de la Spec §4.6. Medido el
código, faltan tres cosas: 1) una señal (largo o corto) también deja el latido en `alertas_tv`; 2) la señal de BTC 4h
vale hasta las 21:40 de Chile de la próxima ventana, no 4 horas; 3) la clase y el tope de stop de cada activo se leen de
las columnas espejo de `activos`, no de una tabla fija en el código. Así el semáforo de Sistema no marca en rojo un
activo que dio señal, y Sergio tiene la ventana completa para la señal de BTC en papel.

## 2. Contexto (fuentes)
- **Spec §4.7**, «Alcance»: de las demás RF, solo la diferencia entre `dev` y §4.6 y las secciones corregidas en la
  v1.2.12. Lo que ya cumple no se toca ni se reescribe, y sus pruebas siguen pasando. La guía de §4.7, fila «RF-21,
  RF-23», pide revisar: contrato del aviso; latido con todo aviso; vigencia de la señal de BTC 4h; la rechazada no
  avisa; veto macro de RN-34.
- **Spec §4.6**, «Para todas las RF»: contrato del aviso (13 campos, `sym` sin prefijo, `t` = cierre de la vela en
  milisegundos UTC, el nombre de la alerta no viaja; estrategia y timeframe salen de la única combinación activa del
  activo). «Activos»: RF-20 suma a `activos` las columnas espejo `clase` y `stop_tope_pct`.
- **Spec §4.6, bloque 2**: RF-21 P1 (el nombre `e5_xauusd_1d` lo arma `detectar` y lo escribe en `alertas_tv`) ·
  RF-23 P1 a P10 · RF-38 P3 (ceden los supuestos S1 y S2 de la spec de RF-23 de la tarea 132).
- **Spec §4.6, bloque 10**: INT-1 P1 (b): con dos combinaciones activas en un activo, `detectar` no elige, deja el
  error y no crea señal. INT-1 P2: estrategia y timeframe salen de la única combinación activa.
- **Spec §4.6, bloque 8**: RF-35 P2 (una señal también cuenta como latido).
- **Spec §4.3 RF-23** (definición; el mapa no le pone ⚠): «`vence_en` (próximo cierre; en BTC 4h, el fin de la próxima
  ventana de RN-41, D-13)».
- **Spec §6.2** `activos` (`clase`, `stop_tope_pct`; `instrumento_vivo` es el ticker sin prefijo) · **§6.3**
  `alertas_tv` («la actualiza `detectar` con todo aviso procesado (ninguna, largo o corto)»; `alert_name` =
  `<estrategia>_<activo>_<timeframe>` en minúsculas, armado desde la combinación activa) y `eventos_webhook`.
- **Spec §5.7**: RN-34 (todo evento de alto impacto veta todos los activos; solo FOMC, CPI y NFP se cargan como «alto»)
  · RN-37 · RN-41 (ventana única 21:05–21:40 de Chile). **Spec §15 D-13** ✅ (BTC 4h solo en papel; la señal de 4h vale
  hasta el fin de la próxima ventana, 21:40 de Chile). **Spec §7.6** (el calendario lo carga `RD-semana`).
- **ADR-017** §«Lo que cambia un supuesto», «Detección»: `t` en milisegundos, `alert_name` armado por `detectar`,
  latido con todo aviso, vigencia de la señal de BTC 4h. **ADR-002** (un solo motor: `radar-core`).
- Issue #152, «Respuestas»: valen las de §4.6, una por una; no se vuelven a preguntar.
- Skills: `plataforma-datos` (mocks siempre, RT-08; la base decide), `stack-app` (`radar-core` sin dependencias, sin
  `Date.now`; Vitest co-ubicado; `deno check`), `reglas-proyecto` (Spec §1.5 regla 2: lo que se opera es lo que se
  backtesteó).
- **Spec hermana:** `.fabrica/tareas/152/01-spec-RF-21.md` (mismo bloque 2). Su §3 NO deja a RF-23 el armado de
  `alert_name`, el latido en `alertas_tv`, traducir `sym` a `activos.id`, la vigencia de BTC 4h, la rechazada sin aviso
  y el veto macro: todo eso está abajo, en «SÍ» (lo que falta) o en «Ya cumple» (lo que ya está). Su C4 exige que
  `supabase/functions/_integracion/flujo-senal.test.ts` siga en verde; esta RF lo ajusta (§4).
- **Premisa medida (FA-48)** sobre el código de `dev`:
  - Latido: `supabase/functions/detectar/procesar.ts:187-195` hace el upsert a `alertas_tv` **solo** si `s` es
    `ninguna`. Una señal (`nueva`, `rechazada` o `sin_senal_core`) no deja latido → **falta** (RF-23 P9, RF-35 P2).
  - Vigencia: `packages/radar-core/src/radar/detectar.ts:117-122` (`venceEn`) da `t + 4 h` en 4h →
    **falta** (RF-23 P4, D-13). En 1d da `t + 24 h` y `t + 72 h` el viernes fuera de cripto → ya cumple (P6).
  - Clase y tope: `procesar.ts:58-70` fija `CLASE_POR_ACTIVO` por id y `TOPE_STOP_PCT` por clase; `:114-115` y `:285`
    los usan → **falta** leer `activos.clase` y `activos.stop_tope_pct` (RF-23 P8). Las columnas las crea RF-20 en el
    bloque 1 de esta tanda.
  - Ya cumplen (se listan en §3 «Ya cumple» con el test que lo prueba): orden fijo de validaciones
    (`detectar.ts:105`), escalera reconstruida (`:154-162`), solo `nueva` encola avisos (`procesar.ts:336`), dos
    combinaciones activas → `combinacion_ambigua` con error (`:179`), `alert_name` armado desde la combinación
    (`:181`), activo por `instrumento_vivo` = `sym` (`:166`), `t` número en milisegundos aceptado (`:84-87`), eventos
    `alto` de cualquier país (`:276`), clústeres y dirección USD desde `parametros` (`:119-133`).
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- **Latido con todo aviso** (RF-23 P9 · RF-35 P2 · §6.3 `alertas_tv`): todo aviso con payload válido y con una
  única combinación activa del activo deja un upsert en `alertas_tv` con `activo_id`, `alert_name` (armado desde la
  combinación), `ultimo_latido` = `t` y `estado` `sana`, con claves `['activo_id', 'alert_name']`. Vale para `ninguna`
  (ya está), para una señal `nueva`, una `rechazada` y un resultado `sin_senal_core` de radar-core. Una sola vez por
  aviso.
- **Sin latido** cuando el aviso no se procesa: payload inválido (`payload_invalido`), combinación no activa
  (`combinacion_inactiva`), dos combinaciones activas (`combinacion_ambigua`) o evento ya procesado (`ya_procesado`).
- **Vigencia de la señal de 4h** (RF-23 P4 · D-13 · RN-41): en `venceEn` de radar-core, con timeframe `4h`, `vence_en`
  = el primer instante con hora de Chile (zona `America/Santiago`) 21:40:00 **estrictamente posterior** a `t`,
  expresado en UTC. Sin cambio para `1d`.
- **Clase y tope de stop desde `activos`** (RF-23 P8 · §6.2): `procesar.ts` arma el `Instrumento` (también el de las
  posiciones y señales pendientes de otros activos) con `activos.clase` y el `InstrumentoEstrategia` con
  `activos.stop_tope_pct`. Se quitan la tabla fija por id de activo y la de tope por clase.
- **Falla en cerrado** con esas columnas: `clase` fuera de {`indice`, `oro`, `plata`, `forex`, `cripto`} →
  `activo_sin_clase`; `stop_tope_pct` nulo o no numérico en un activo que no es `cripto` → `activo_incompleto`. En
  `cripto`, `stop_tope_pct` nulo = sin tope (como `instruments.yaml`). En los dos casos de error: ninguna señal, ningún
  aviso, `jobs_runs` con `estado` `error` y respuesta 500 (como `activo_incompleto` de hoy).
- Ajustar los datos de prueba que ya existen para que sigan pasando con el esquema nuevo: las filas de `activos` del
  mock de `procesar.test.ts` y de `flujo-senal.test.ts` suman `clase` y `stop_tope_pct`; el caso C7 de
  `detectar.test.ts` (tarea 132) cambia solo su `vence_en` y su nombre.

**Ya cumple (no se toca; sus pruebas siguen pasando sin cambios en sus expectativas)**
- Orden fijo `mismo_activo`, `viernes`, `veto_macro`, `direccion`, `escalera`, `tamano`, `portafolio` (P2):
  `detectar.test.ts` › C1. Escalera reconstruida con las posiciones; `parametros_semana` no se lee (P3): C9.
- Señal rechazada sin aviso (P7): `procesar.test.ts` › C18. EUR/USD y BTC 4h no se rechazan por ser papel (P4): ningún
  código lo hace; C1 y C11 de esta spec lo prueban en BTC.
- 1d: `+24 h` y `+72 h` el viernes (P6): `detectar.test.ts` › C1, C5, C6.
- Veto macro con todo evento `alto`, de cualquier país, en todos los activos (P10 · RN-34): `detectar.test.ts` › C4.
  Que solo FOMC, CPI y NFP se carguen como `alto` es de la carga (`RD-semana`, §7.6), no de `detectar`.
- Contrato del aviso: `t` en milisegundos (`flujo-senal.test.ts` › C1), `sym` contra `instrumento_vivo`, `alert_name`
  armado desde la combinación (`procesar.test.ts` › C16), dos combinaciones activas sin señal (INT-1 P1 b).
- Clústeres y dirección USD desde `parametros` (P8). Capital despejado de cada operación del fixture, sin columna nueva
  (P1): `packages/backtest/src/equivalencia/detectar.test.ts` › C13.

**NO**
- Crear las columnas `clase`, `stop_tope_pct`, `paso_unidad` o la unidad del costo en `activos`, ni cargar
  `instrumento_vivo` y `broker`: es RF-20 (bloque 1 de esta tanda #152 · Spec §4.6 «Activos» · §4.7 guía RF-20 · §6.2).
  Ningún archivo de `supabase/migrations/**` ni `supabase/tests/**` entra por esta RF.
- Leer la unidad del costo desde `activos`: `detectarSenal` no usa el costo (ni `calcularTamano`, ni
  `evaluarPortafolio`, ni los vetos), y §4.6 RF-23 P8 nombra solo `clase` y `stop_tope_pct`. `UNIDAD_COSTO` por clase
  queda como está.
- Aplicar en `detectar` la regla anti-persecución de RN-41 (precio > 0,3 ATR sobre la entrada →
  `perdida_por_reapertura`): es protocolo humano en la ventana y se registra en el journal (Spec §5.7 RN-41, fuente
  «journal»). Ver S3.
- Frenar las señales de una combinación con propuesta de pausa (Spec §4.6 RF-28, «no estaba preguntado»: pedido aparte).
- Feriados y cambio de hora de Nueva York en `vence_en` de 1d (P6: se acepta el error de 1 hora).
- Cambiar `supabase/functions/detectar/index.ts`, `deno.json`, `supabase/config.toml`, la Edge Function `ingest`, el
  trigger de RF-22 o `scripts/tv-sim.ts` (RF-21 de este bloque; RF-22 y RF-38 fuera de la Tanda 3, Spec §4.7 «Fuera»).
- Cambiar reglas de trading, `nivelesE5`, el motor, la escalera, `packages/backtest/config/**` o `pine/**` (Spec §4.7
  «Reglas de esta tanda»).
- Dependencias nuevas (ni una librería de zonas horarias) ni cambios en `package.json` o `pnpm-lock.yaml`.
- Escalar la vara por la raíz de las operaciones (issue #152, «Respuestas»: pendiente, no se construye).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/radar/detectar.ts` | modificar | `venceEn` en 4h: próximo 21:40 de Chile estrictamente posterior a `t`; 1d sin cambio |
| `packages/radar-core/src/radar/detectar.test.ts` | modificar | casos «Tanda 3 · C1» y «Tanda 3 · C2»; el C7 de la tarea 132 pasa a ser «Tanda 3 · C2» y cambia solo su `vence_en` |
| `supabase/functions/detectar/procesar.ts` | modificar | latido con todo aviso procesado; `clase` y `stop_tope_pct` desde `activos`, con falla en cerrado; quitar `CLASE_POR_ACTIVO` y `TOPE_STOP_PCT` |
| `supabase/functions/detectar/procesar.test.ts` | modificar | `clase` y `stop_tope_pct` en las filas de `activos` del mock; casos «Tanda 3 · C4» a «Tanda 3 · C11» |
| `supabase/functions/_integracion/flujo-senal.test.ts` | modificar | solo suma `clase: 'oro'` y `stop_tope_pct: 2.5` a la fila `XAUUSD` del mock; ninguna expectativa cambia |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** No hay pantalla ni botón: no aplican la Regla D ni el mensaje canónico de la UI. El camino de error es
`jobs_runs` con `estado` `error`, sin payload ni secreto, y la respuesta 500 (C7 c, C10). Datos inventados. Fechas en
UTC; en el texto, decimales con coma.

*radar-core* (`detectarSenal` con el «estado de partida» de `detectar.test.ts`: capital base 5.000, sin cierres,
llenados, posiciones ni señales pendientes, veto macro `false`, `horasPreviasVeto` 24, `riesgoMaxFinDeSemanaPct` 2).
«BTC de prueba»: `id` `btcusdt`, clase `cripto`, `permiteCorto` false, `valorPorPaso` 0,00001, `margenPct` 5, costo
`{ valor: 0,15, unidad: 'pct' }`, clústeres largo `['risk_on', 'anti_usd']` y corto `[]`, USD largo `contra` y corto
`favor`; `instrumentoEstrategia` `{ id: 'btcusdt', stopTopePct: null }`; timeframe `4h`; aviso `s` `largo`, `hi`
60.000, `lo` 59.000, `c` 59.900, `atr14` 1.000.

- **C1** · Dado el estado de partida con el BTC de prueba · Cuando se llama a `detectarSenal` con cada uno de estos `t`
  · Entonces `vence_en` (normalizado con `new Date(x).toISOString()`) es:

  | `t` | hora de Chile de `t` | `vence_en` |
  |---|---|---|
  | `2026-01-15T00:00:00Z` | 14-01 21:00 (UTC−3) | `2026-01-15T00:40:00.000Z` |
  | `2026-01-15T04:00:00Z` | 15-01 01:00 (UTC−3) | `2026-01-16T00:40:00.000Z` |
  | `2026-07-15T00:00:00Z` | 14-07 20:00 (UTC−4) | `2026-07-15T01:40:00.000Z` |
  | `2026-07-15T04:00:00Z` | 15-07 00:00 (UTC−4) | `2026-07-16T01:40:00.000Z` |
  | `2026-01-15T00:40:00Z` | 14-01 21:40 (UTC−3) | `2026-01-16T00:40:00.000Z` (estrictamente posterior) |

  Con el primer `t`, además, `estado` es `nueva` y `motivo_rechazo` es `null` (RF-23 P4: BTC 4h no se rechaza por ser
  papel).
  · **Verifica:** `packages/radar-core/src/radar/detectar.test.ts` › «Tanda 3 · C1 · 4h vence a las 21:40 de Chile de la próxima ventana»
- **C2** · Dado el caso C7 de la tarea 132 en `detectar.test.ts` (BTC `corto`, `t` `2026-03-03T20:00:00Z`, timeframe
  `4h`) y los casos de 1d C1, C5 y C6 · Cuando se corren · Entonces el de 4h queda `rechazada` con `motivo_rechazo`
  `sin_corto` y `vence_en` `2026-03-04T00:40:00.000Z` (17:00 de Chile → 21:40 del mismo día). Los de 1d siguen con
  `2026-03-04T22:00:00.000Z`, `2026-03-06T22:00:00.000Z` y `2026-03-09T22:00:00.000Z`. Ningún otro caso de la tarea
  132 cambia su expectativa.
  · **Verifica:** `detectar.test.ts` › «Tanda 3 · C2 · BTC corto → sin_corto; 4h vence a las 21:40 de Chile» (el
  C7 renombrado) · `pnpm --filter radar-core test` termina con código 0 ·
  `git diff origin/dev...HEAD -- packages/radar-core/src/radar/detectar.test.ts ':(exclude).fabrica'` no muestra
  ninguna línea `-` con `toBe(` salvo la de `2026-03-04T00:00:00.000Z` del C7
- **C3** · Dado `packages/radar-core/src/radar/detectar.ts` en la rama · Cuando se corre
  `grep -nE "Date\.now|new Date\(\)|Math\.random|from 'node:|npm:|jsr:|process\.env" packages/radar-core/src/radar/detectar.ts`
  y `pnpm deno:check` · Entonces el grep no imprime nada y `pnpm deno:check` termina con código 0 (RNF-02 · RT-01:
  sin reloj, sin azar y sin dependencias)
  · **Verifica:** los dos comandos, con esa salida

*Edge Function* (`procesarEvento` con el mock de `procesar.test.ts`). Las filas de `activos` del mock llevan `xauusd`
con `clase` `oro` y `stop_tope_pct` 2,5, y `eurusd` con `clase` `forex` y `stop_tope_pct` 1,2, salvo que el caso diga
otra cosa. El aviso de C4 a C10 es el `PAYLOAD` actual del archivo con `t` = `1772575200000` (milisegundos UTC de
`2026-03-03T22:00:00Z`, contrato de §4.6) y `sym` `XAUUSD`. La combinación es E5 · `xauusd` · `1d`, `activa`, con
`veto_macro` `false` (la `COMBO` actual del archivo).

- **C4** · Dado el aviso largo y la base sin posiciones · Cuando se llama a `procesarEvento` · Entonces:
  - hay exactamente un upsert en `alertas_tv`, con fila `{ activo_id: 'xauusd', alert_name: 'e5_xauusd_1d', estado:
    'sana' }`, `ultimo_latido` = el instante `2026-03-03T22:00:00.000Z` y claves `['activo_id', 'alert_name']`;
  - hay un insert en `senales` con `estado` `nueva` y `vence_en` = el instante `2026-03-04T22:00:00.000Z`, y dos en
    `notificaciones`;
  - devuelve `{ status: 200 }`.
  · **Verifica:** `supabase/functions/detectar/procesar.test.ts` › «Tanda 3 · C4 · señal nueva → también deja latido»
- **C5** · Dado el aviso largo y la posición abierta de `eurusd` largo que ya usa C18 · Cuando se llama a
  `procesarEvento` · Entonces hay exactamente un upsert en `alertas_tv` con la fila de C4, un insert en `senales` con
  `estado` `rechazada` y `motivo_rechazo` `cluster_lleno`, y ningún insert en `notificaciones`.
  · **Verifica:** `procesar.test.ts` › «Tanda 3 · C5 · señal rechazada → latido y sin aviso»
- **C6** · Dado el aviso largo con `atr14` 60 (R = 90, 4,49 % del nivel, sobre el tope de 2,5 %) · Cuando se llama a
  `procesarEvento` · Entonces hay exactamente un upsert en `alertas_tv` con la fila de C4, ningún insert en `senales`
  ni en `notificaciones`, y `jobs_runs` termina con `estado` `ok` y `detalle.resultado` `sin_senal_core`.
  · **Verifica:** `procesar.test.ts` › «Tanda 3 · C6 · sin señal de radar-core → latido»
- **C7** · Dado cada uno de estos casos: (a) la combinación con `decision` `descartada`; (b) el aviso sin `t`; (c) dos
  combinaciones `activa` de `xauusd` (E5 · `1d` y E5 · `4h`) · Cuando se llama a `procesarEvento` · Entonces en los
  tres no hay ningún upsert en `alertas_tv` ni insert en `senales` o `notificaciones`, y `jobs_runs` termina con
  `detalle.motivo` (a) `combinacion_inactiva` y `estado` `omitido`, (b) `payload_invalido` y `estado` `error`, (c)
  `combinacion_ambigua` y `estado` `error`; en (c) devuelve `{ status: 500 }` (INT-1 P1 b).
  · **Verifica:** `procesar.test.ts` › «Tanda 3 · C7 · aviso no procesado → sin latido»
- **C8** · Dado el aviso largo y la fila `xauusd` con `stop_tope_pct` 1 (y `clase` `oro`) · Cuando se llama a
  `procesarEvento` · Entonces no hay insert en `senales` y `jobs_runs` termina con `estado` `ok` y `detalle.resultado`
  `sin_senal_core` (R = 30 es 1,4985 % del nivel, sobre el tope de 1 % leído de la fila). Con `stop_tope_pct` 2,5, la
  misma llamada crea la señal `nueva` de C4.
  · **Verifica:** `procesar.test.ts` › «Tanda 3 · C8 · el tope de stop sale de activos.stop_tope_pct»
- **C9** · Dado el aviso largo con `t` = `1772748000000` (`2026-03-05T22:00:00Z`, jueves) · Cuando se llama a
  `procesarEvento` con la fila `xauusd` con `clase` `oro`, y después con la misma fila con `clase` `forex` ·
  Entonces con `oro` hay un insert en `senales` con `estado` `rechazada` y `motivo_rechazo` `viernes` (RN-37), y con
  `forex` el insert trae `estado` `nueva` y `motivo_rechazo` `null` (la clase sale de la fila, no del id del activo).
  · **Verifica:** `procesar.test.ts` › «Tanda 3 · C9 · la clase sale de activos.clase»
- **C10** · Dado el aviso largo y la fila `xauusd` (a) con `clase` `null`, o (b) con `clase` `oro` y `stop_tope_pct`
  `null` · Cuando se llama a `procesarEvento` · Entonces en los dos casos devuelve `{ status: 500 }`, no hay insert en
  `senales` ni en `notificaciones`, y `jobs_runs` termina con `estado` `error` y `detalle.motivo` (a) `activo_sin_clase`
  o (b) `activo_incompleto`. `JSON.stringify` de todas las llamadas al mock no contiene `clave-de-prueba`.
  · **Verifica:** `procesar.test.ts` › «Tanda 3 · C10 · clase o tope ausentes → falla en cerrado»
- **C11** · Dado una fila `btcusdt` en `activos` (`instrumento_vivo` `BTCUSDT`, `clase` `cripto`, `stop_tope_pct`
  `null`, `valor_por_paso` 0,00001, `margen_pct` 5, `permite_corto` false), la combinación E5 · `btcusdt` · `4h`
  `activa` como única de ese activo (con `params` y `veto_macro` `false` como la combinación de C4), la base sin
  posiciones ni eventos macro, y el aviso `{ s: 'largo', sym: 'BTCUSDT', t: 1768435200000, hi: 60000, lo: 59000,
  c: 59900, atr14: 1000, v: 1 }` (`t` = `2026-01-15T00:00:00Z`) · Cuando se llama a `procesarEvento` · Entonces hay un
  insert en `senales` con `activo_id` `btcusdt`, `estado` `nueva` y `vence_en` = el instante
  `2026-01-15T00:40:00.000Z`, dos inserts en `notificaciones`, y un upsert en `alertas_tv` con `alert_name`
  `e5_btcusdt_4h`.
  · **Verifica:** `procesar.test.ts` › «Tanda 3 · C11 · BTC 4h: señal en papel, vence a las 21:40 de Chile»
- **C12** · Dado la rama con esta RF · Cuando se corren
  `grep -nE "CLASE_POR_ACTIVO|TOPE_STOP_PCT|xauusd: '|indice: 2\.5" supabase/functions/detectar/procesar.ts`,
  `pnpm exec vitest run supabase/functions/detectar supabase/functions/_integracion` y
  `pnpm exec deno check --config supabase/functions/detectar/deno.json supabase/functions/detectar/index.ts` ·
  Entonces el grep no imprime nada (hoy imprime las líneas 58, 62, 69, 114 y 285), vitest termina con código 0 con los
  casos C14–C21 de la tarea 132 y los de `flujo-senal.test.ts` en verde, y `deno check` termina con código 0. Además,
  `git diff origin/dev...HEAD -- supabase/functions/_integracion/flujo-senal.test.ts ':(exclude).fabrica'` solo agrega
  `clase` y `stop_tope_pct` a la fila `XAUUSD` (ninguna línea `-` con `expect(`).
  · **Verifica:** los cuatro comandos, con esa salida

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado de esta RF: medio.** Lo da `supabase/functions/**` («lógica del radar en vivo»,
  `factory.config.json` `riesgo.reglas_proyecto`, `excepto_tests: true`). `packages/radar-core/src/radar/**` no está
  en la lista (bajo). La tanda con llave sale **alta** de todos modos (referencia §Tanda «Con llave»; además
  `supabase/migrations/**` de RF-20 y `supabase/functions/ingest/**` de RF-21). Esta RF lo subiría a alto si tocara
  `supabase/functions/ingest/**`, `supabase/migrations/**`, `pine/**`, `packages/backtest/config/**` o `package.json`.
- **Escrituras irreversibles:** ninguna en este PR: todo con mocks (RT-08). Al desplegarse en `iapro-dev` (RF-39),
  `detectar` escribe con el service role un upsert más por aviso en `alertas_tv` (sin borrar nada) y señales de BTC 4h
  con un `vence_en` más largo. Ninguna escritura al orquestador: `notificaciones` la toma RF-29.
- **Orden de despliegue:** `procesar.ts` lee `activos.clase` y `activos.stop_tope_pct`. Si la Edge Function llegara a
  `iapro-dev` antes que la migración de RF-20 (bloque 1) y `pnpm backtest subir`, toda señal saldría `activo_sin_clase`
  o `activo_incompleto` (error en `jobs_runs`, sin señal). Es falla en cerrado, a propósito: un tope nulo en el oro
  dejaría pasar señales que el backtest no habría tomado (§1.5 regla 2). Va como pendiente del PR; INT-1 lo prueba de
  punta a punta.
- **Zona horaria en radar-core:** el cálculo de las 21:40 de Chile necesita la regla de horario de verano de Chile. Se
  espera `Intl.DateTimeFormat` con `timeZone: 'America/Santiago'` (estándar de ECMAScript, sin importar nada; Node 22
  y Deno traen los datos de zonas), pero el cómo es del constructor. C1 fija enero (UTC−3) y julio (UTC−4), lejos de
  los días de cambio de hora.
- **S1** · La regla de vigencia se aplica por timeframe `4h`, no por id de activo: la única combinación activa en 4h es
  BTC (Spec §3.6; §16.4: «activas oro 1d, EUR/USD 1d y BTC 4h») y RF-23 la nombra «en BTC 4h». La ventana se cuenta
  todos los días (BTC opera también el fin de semana) · Fuente: Spec §4.3 RF-23 · §4.6 RF-23 P4 · §15 D-13.
- **S2** · «Fin de la próxima ventana» = el primer 21:40:00 de Chile estrictamente posterior a `t`. Los cierres de 4h
  (00, 04, 08, 12, 16 y 20 UTC) caen a las 21:00, 01:00, 05:00, 09:00, 13:00 o 17:00 de Chile en verano y una hora
  antes en invierno: ninguno cae dentro de 21:05–21:40, así que no hay ventana «en curso» que decidir · Fuente: Spec
  §5.7 RN-41 · §15 D-13.
- **S3** · La «regla anti-persecución de RN-41» que nombra RF-23 P4 la aplica Sergio al colocar la orden en la ventana
  (precio > 0,3 ATR sobre la entrada → `perdida_por_reapertura`, en el journal). `detectar` ya deja `atr14` y la
  entrada en la señal para que se pueda aplicar · Fuente: Spec §5.7 RN-41 (fuente «journal») · `procesar.ts:311,320`.
- **S4** · El latido usa `t` (cierre de la vela) como `ultimo_latido`, igual que el de `ninguna` de hoy. Solo cuenta un
  aviso con payload válido y combinación única, porque sin ella no hay `alert_name` (§6.3) · Fuente: Spec §6.3
  `alertas_tv` · §4.6 RF-23 P9.
- **S5** · En `cripto`, `stop_tope_pct` nulo significa «sin tope», como `instruments.yaml:106` y la tabla fija de hoy;
  en las demás clases, nulo es dato faltante y falla en cerrado, igual que `valor_por_paso` hoy (`procesar.ts:116`) ·
  Fuente: Spec §5.1 RN-07 · `packages/backtest/config/instruments.yaml`.
- **Pruebas que nacen en verde:** C1, C2, C4, C5, C6, C8, C9, C10 y C11 piden comportamiento nuevo (rojo esperado).
  C7 ya cumple hoy en sus tres casos (protege que el latido nuevo no se escriba de más); el probador-rojo lo anota como
  «verde de entrada: premisa medida en spec §2» y no fuerza un rojo. C3 y C12 son comandos.
- **No corrido por el redactor:** esta sesión no tiene `Bash`. El grep de C12 lo corrí con Grep sobre `procesar.ts`
  (salen las líneas 58, 62, 69, 114 y 285). El de C3 lo revisé leyendo `detectar.ts` (solo usa `new Date(ms + …)`, con
  argumento). Las cifras de C1, C6, C8, C9 y C11 las calculé a mano con las fórmulas de C1, C10 y C14 de la tarea 132.
  El auditor corre los comandos tal cual.

## 7. Preguntas abiertas
Ninguna. §4.6 responde RF-23 P1 a P10, RF-21 P1, RF-35 P2 e INT-1 P1 b, y la Spec §15 D-13 fija la hora (21:40 de
Chile).

## 8. Fuera de la Spec
- Mostrar en la tarjeta de la señal de BTC el precio límite de la regla anti-persecución (entrada + 0,3 ATR): la Spec
  no lo pide en RF-32 ni en §8.3. Va como pendiente del PR, no se construye.
- El «sin latido» falso del 25 de diciembre y del 1 de enero (RF-24 P2: se acepta) y el vencimiento de 1d en feriados
  (RF-23 P6: se acepta).
