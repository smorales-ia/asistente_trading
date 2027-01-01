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
