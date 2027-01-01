# Spec · tarea 152 · RF-32 · Ajustes de la pantalla Señales tras §4.6

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar, `/radar`) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 6/7 (redactor y pantallas; con RF-27, RF-33, RF-34 y RF-36)

## 1. Objetivo
RF-32 ya está en `dev` (Tanda 2). Aquí entra solo lo que las respuestas de Spec §4.6 cambian en la pantalla Señales.
Sergio va a ver:
- la tarjeta con el activo corto («ORO»), la unidad del paso, el mismo formato de precios del correo y las validaciones
  con nombre legible;
- las incoherencias del redactor en ámbar bajo la explicación;
- el gráfico del broker de cada activo (`OANDA:XAUUSD`, `BINANCE:BTCUSDT`), no siempre OANDA.

Además, el enlace del correo lleva a `/radar` y cada consola trae un enlace a la otra. La pantalla solo muestra y
captura (Spec §1.5 regla 10).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-32** (fila de la definición): señal activa con entrada, stop, objetivo, pasos, riesgo real, validaciones
  desglosadas, vence en y explicación; «Ejecuté» y «Ignoré» por RPC; Realtime. Listo cuando: la fila aparece sin recargar,
  los botones quedan deshabilitados en vuelo con «Guardando…» y una señal vencida no muestra botones.
- **Spec §4.7**: la fila «RF-27, RF-32» de la guía dice «incoherencias del redactor en ámbar bajo la explicación;
  gráfico según `activos.broker`; un solo formato de precios». Reglas de la tanda: se construye solo la diferencia con
  `dev`, y lo que ya cumple no se toca ni se reescribe.
- **Spec §4.6** (manda):
  - RF-32 · P1: los textos quedan como vienen.
  - RF-32 · P3: un solo formato de precios, el del correo, que la pantalla reutiliza. Si no se puede compartir, dos copias
    con una prueba que exige el mismo resultado.
  - RF-32 · P4: los nombres de las validaciones son «Sin posición abierta en el activo», «Fin de semana», «Veto macro»,
    «Dirección permitida», «Escalón de riesgo y topes», «Tamaño ejecutable» y «Clúster y riesgo abierto».
  - «Lector» (vale para RF-32 P2): ninguna pantalla distingue rol. Los botones se muestran y la base rechaza al lector con
    el mensaje canónico.
  - RF-27 · P2: la pantalla arma la plantilla cuando la explicación viene vacía o rechazada.
  - RF-27 · P3: las incoherencias se muestran en Señales, bajo la explicación, en ámbar y con texto. «RF-32 lo suma».
  - RF-29 · P1: el activo va corto («ORO»), sin paréntesis. RF-29 · P3: `paso_unidad` va en `activos` y el 🟢 muestra la
    unidad.
  - RF-23 · P2: el orden fijo de las validaciones es mismo activo, viernes, veto macro, dirección, escalera, tamaño y
    portafolio.
  - INT-1 · P1: oro y EUR/USD en OANDA; BTC 4h en el gráfico `BINANCE:BTCUSDT`. El gráfico de la pantalla usa
    `activos.broker`, no «OANDA» fijo.
  - INT-1 · P5: al entrar con el enlace del correo se llega a `/radar`, y cada consola trae un enlace a la otra. «Lo hace
    RF-32».
  - INT-1 · P6: RF-32 y RF-33 crearon `grafico-tradingview.tsx` con firmas distintas. Es un choque que se arregla.
- **Spec §8.3** (fila Señales y formato 🟢): «🟢 SEÑAL · ORO · largo», «pasos (y unidades)», «Validaciones: 8 de 8 ✓».
  **Spec §8.1**: paleta (ámbar `#D97706` = atención, siempre con texto o icono), Regla D y mensaje canónico. **Spec §4.4**:
  widget «Advanced Chart» en Señales y Posiciones. **Spec §6.2**: `activos.instrumento_vivo` y `activos.broker`.
- **ADR-017**: las respuestas de §4.6 entran en la Tanda 3.
- Skills de proyecto:
  - `stack-app`: Server Component por defecto, tokens `semaforo-*` de `globals.css`, iconos lucide, sin Radix, Vitest
    co-ubicado;
  - `reglas-proyecto`: cero lógica de negocio en la UI, Regla D, mensaje canónico, semáforo con texto;
  - `plataforma-datos`: lectura con la clave `publishable` bajo RLS.
- **Premisa medida (FA-48)**, código de `dev`:
  - **Ya cumple, no se toca:**
    - Realtime: `lib/radar/senales.ts` › `suscribirSenales`, `aplicarCambio`.
    - Regla D en «Ejecuté» e «Ignoré»: `tarjeta-senal.tsx:154-187`; test «C8 · Regla D en Ejecuté e Ignoré».
    - La señal `vencida` no muestra botones: `tarjeta-senal.tsx:76,130`.
    - El lector ve los botones y cualquier error de la RPC da el canónico: `app/radar/acciones.ts:51`.
    - La plantilla 🟢 cuando la explicación falta o fue rechazada: `tarjeta-senal.tsx:41-46`.
    - El menú común: `app/radar/layout.tsx` y `components/radar/navegacion-radar.tsx`.
  - **Diferencias con §4.6:**
    - Cabecera: `tarjeta-senal.tsx:63` pone `activo.nombre` en mayúsculas («ORO (XAU/USD)»). No usa la plantilla.
    - Tamaño: `tarjeta-senal.tsx:68-71` escribe «6 pasos (0,6)», sin unidad. `cargarSenales` lee `activos` con
      `'id, nombre, paso, instrumento_vivo'` (`lib/radar/senales.ts:116`), sin `paso_unidad` ni `broker`.
      `lineasExplicacion` llama a `plantillaSenal` sin `unidad` (`tarjeta-senal.tsx:45`).
    - Precios: la tarjeta usa `precio()` de `lib/formato.ts:92-95`, que formatea con `Intl.NumberFormat('es-CL')`. El
      correo usa `numero()` de `scripts/n8n/plantillas.ts:95-101`, que es otra implementación. `decimalesPrecio` y
      `decimalesDe` de `lib/formato.ts` son copia de la regla de `plantillas.ts:87-92,150`, que no se exporta.
    - Validaciones: se muestra la clave cruda (`mismo_activo`), en `tarjeta-senal.tsx:103`. Las claves son las 7 de
      `ReglaValidacion` (`packages/radar-core/src/radar/detectar.ts:75`), en el orden de RF-23 P2.
    - Incoherencias: `ExplicacionSenal.incoherencias` existe (`lib/radar/senales.ts:20`) pero no se pinta.
    - Gráfico: `configGrafico` arma `OANDA:${simbolo}` fijo (`grafico-tradingview.tsx:30`). Señales lo usa en
      `tarjeta-senal.tsx:128` y Posiciones en `tabla-posiciones.tsx:107`. Posiciones lee la vista `riesgo_abierto`, que no
      trae `broker` (`lib/radar/posiciones.ts:51`).
    - Enlace del correo: `app/auth/confirmar/route.ts:20` redirige a `/backtest`.
    - Enlaces entre consolas: `navegacion-radar.tsx` y `navegacion-backtest.tsx` no traen enlace a la otra consola.
- **Specs hermanas** (esta tanda):
  - `01-spec-RF-20.md` deja a RF-32 «el gráfico según `activos.broker`» (su NO, línea 75) y crea `activos.paso_unidad`.
  - `01-spec-RF-29.md` deja a RF-32 «la unidad en la tarjeta» (su P3). En el bloque 3 cambia a «ORO» los literales de
    `tarjeta-senal.test.tsx:46,61,143` sin tocar `tarjeta-senal.tsx` (ver §6, riesgo de integración).
  - Grep `→ #152` en las demás specs: solo esas dos líneas. RF-27, RF-33, RF-34 y RF-36 de esta tanda aún no tienen spec.
- Pedido: sin adjuntos. El issue trae «Respuestas», que remiten a §4.6 (aplicada arriba). Para RF-32 no trae nada propio.

## 3. Alcance
**SÍ**
- **Cabecera con el activo corto:** la tarjeta dice «🟢 SEÑAL · <ACTIVO> · <lado>», con la misma primera línea que
  `plantillaSenal` arma para esa señal y ese activo (§8.3, RF-29 P1).
- **Tamaño con unidad:** la tarjeta dice «<pasos> pasos (<unidades> <paso_unidad>)». Sin `paso_unidad` queda
  «(<unidades>)», y sin `paso` queda solo «<pasos> pasos». La plantilla de la explicación recibe la misma unidad (§8.3
  «pasos (y unidades)», RF-29 P3).
- `cargarSenales` lee también `paso_unidad` y `broker` de `activos`, y `ActivoSenal` los trae.
- **Un solo formato de precios (RF-32 P3):**
  - `precio()` de `lib/formato.ts` formatea con `numero()` de `scripts/n8n/plantillas.ts`, y `lib/formato.ts` no tiene
    otra fórmula de precios.
  - La regla de decimales, que `plantillas.ts` no exporta, queda en dos copias con una prueba que exige el mismo
    resultado que la línea 2 del 🟢.
- **Validaciones con nombre legible (RF-32 P4):** cada clave se muestra con su nombre de §4.6. Se mantienen el icono y el
  texto del resultado de hoy («ok», «falla», «no aplica», «no evaluada»). Una clave que no está en la tabla se muestra tal
  cual (S3).
- **Incoherencias (RF-27 P3):** bajo la sección «Explicación», si la explicación es de Claude (`llm_rechazado = false`)
  y `incoherencias` trae al menos un texto, aparece una sección «Incoherencias» en ámbar (`text-semaforo-ambar`), con un
  icono lucide y cada texto en su línea (S4).
- **Gráfico según `activos.broker` (INT-1 P1 y P6):**
  - Un solo componente, con firma `GraficoTradingView({ simbolo, broker, timeframe? })`.
  - `configGrafico(simbolo, broker, timeframe?)` arma `symbol = "<broker>:<simbolo>"`.
  - `configuracionGrafico(simbolo, broker)` es el diario de Señales.
  - Sin `broker` o sin `instrumento_vivo`, la pantalla no pinta el gráfico.
  - Se aplica en Señales y en Posiciones: `leerPosiciones` lee `activos` (`id, broker`) y cada fila trae el `broker` de
    su `activo_id`, sin tocar la vista `riesgo_abierto`.
- **El enlace del correo lleva a `/radar` (INT-1 P5):** `/auth/confirmar` con un `code` válido redirige a `/radar` y
  sigue ignorando `next`. Con un enlace malo sigue yendo a `/entrar?error=1`.
- **Enlace entre consolas (INT-1 P5):**
  - El Dashboard del Radar trae un enlace «Consola de Backtest» a `/backtest`, y la Consola de Backtest trae un enlace
    «Dashboard del Radar» a `/radar`.
  - Los dos van fuera del `<nav>` del menú, que sigue con sus mismas pantallas (S5).
- Los literales de tests existentes que fijan «ORO (XAU/USD)» en la tarjeta (`app/radar/page.test.tsx:71`,
  `components/radar/senales-en-vivo.test.tsx:56,59`), y los de `OANDA` fijo en `grafico-tradingview.test.tsx`, pasan a lo
  nuevo.

**NO**
- Reescribir lo que ya cumple: Realtime, Regla D, botones de la señal `vencida`, `decidirSenal`, la checklist, los toasts
  y los estados vacíos (§4.7; RF-32 P1).
- Distinguir el rol `lector` en pantalla (§4.6 «Lector»).
- Cambiar `scripts/n8n/plantillas.ts`. Cualquier cambio cambia su copia transpilada en
  `n8n/workflows/pruebas/RD-notificar.json` y `prd/` (riesgo alto). Los textos del 🟢 y el activo corto
  (→ RF-29, bloque 3 de #152 · Spec §4.6 RF-29 · P1 y P3).
- Crear o cargar `activos.paso_unidad`, `instrumento_vivo` o `broker` (→ RF-20, bloque 1 de #152 · Spec §4.6
  «Activos»).
- Cambiar la vista `riesgo_abierto` o cualquier migración. Lo demás de Posiciones: «Mover stop», «No se llenó» y la
  financiación estimada (§4.7 fila RF-33).
- Cambiar `redactar`, `explicacion_v1` o qué se guarda como incoherencia (RF-27, mismo bloque · §4.7 fila «RF-27,
  RF-32»).
- El nombre del activo en las líneas del «Historial de hoy» (`senales-en-vivo.tsx:25`): §4.6 no lo pide.
- El intervalo del gráfico de Señales: sigue diario. Mostrar el precio límite de la anti-persecución de BTC (pendiente
  del PR, ya anotado por RF-23 en su §8).
- Dependencias nuevas, `package.json`, `.github/**`, `docs/_md/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/components/radar/tarjeta-senal.tsx` | modificar | cabecera corta, unidad del paso, nombres de validaciones, sección «Incoherencias», `broker` al gráfico |
| `apps/dashboard/components/radar/tarjeta-senal.test.tsx` | modificar | C1, C2, C4, C5, C6 y C8; literales de C5/C9 de la Tanda 2 |
| `apps/dashboard/lib/formato.ts` | modificar | `precio()` con `numero()` de `scripts/n8n/plantillas.ts` |
| `apps/dashboard/lib/formato.test.ts` | modificar | C3 |
| `apps/dashboard/lib/radar/senales.ts` | modificar | `ActivoSenal` con `paso_unidad` y `broker`; `select` de `activos` |
| `apps/dashboard/lib/radar/senales.test.ts` | modificar | C9 |
| `apps/dashboard/components/radar/grafico-tradingview.tsx` | modificar | firma con `broker`; `symbol = "<broker>:<simbolo>"` |
| `apps/dashboard/components/radar/grafico-tradingview.test.tsx` | modificar | C7; los casos de la Tanda 2 con la firma nueva |
| `apps/dashboard/lib/radar/posiciones.ts` | modificar | lectura de `activos` (`id, broker`) y `broker` en cada fila |
| `apps/dashboard/lib/radar/posiciones.test.ts` | modificar | C10 (lectura); el doble del cliente responde `activos` |
| `apps/dashboard/components/radar/tabla-posiciones.tsx` | modificar | pasa `broker` al gráfico |
| `apps/dashboard/components/radar/tabla-posiciones.test.tsx` | crear | C10 (gráfico en Posiciones) |
| `apps/dashboard/app/auth/confirmar/route.ts` | modificar | redirige a `/radar` |
| `apps/dashboard/app/auth/confirmar/route.test.ts` | modificar | C11 |
| `apps/dashboard/components/radar/navegacion-radar.tsx` | modificar | enlace «Consola de Backtest» fuera del `<nav>` |
| `apps/dashboard/components/radar/navegacion-radar.test.tsx` | crear | C12 |
| `apps/dashboard/components/backtest/navegacion-backtest.tsx` | modificar | enlace «Dashboard del Radar» fuera del `<nav>` |
| `apps/dashboard/components/backtest/navegacion-backtest.test.tsx` | crear | C13 |
| `apps/dashboard/app/radar/page.test.tsx` | modificar | línea 71: «ORO (XAU/USD)» → «ORO» |
| `apps/dashboard/components/radar/senales-en-vivo.test.tsx` | modificar | líneas 56 y 59: «ORO (XAU/USD)» → «ORO» |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
- CE1: el diff solo trae archivos de §4 y de la carpeta de la tarea.
- CE2: ninguna línea agregada trae un secreto.
- CE3: `brain:check` sin errores.
- CE4: no aplica, porque no se toca una plantilla de producción.

**Del cambio.** Datos inventados:
- Señal A: `id = 00000000-0000-4000-8000-000000000001`, `estado = 'nueva'`, `lado = 'largo'`, `entrada = 4088.5`,
  `stop = 4021`, `objetivo = 4223.5`, `pasos = 6`, `riesgo_real_pct = 0.95`.
  - `validaciones`: las 7 claves de `ReglaValidacion` en orden, `ok` salvo `veto_macro = 'no_aplica'`.
  - `explicacion = null` y `llm_rechazado = false`.
- Activo ORO: `{ id: 'xauusd', nombre: 'Oro (XAU/USD)', paso: 0.1, paso_unidad: 'oz', instrumento_vivo: 'XAUUSD',
  broker: 'OANDA' }`.
- Los tests pintan `VistaTarjetaSenal` con `renderToStaticMarkup`, sin red (`fetch` falla) y con el cliente de Supabase
  simulado (RT-08).
- `<texto>` es el HTML sin etiquetas y con los espacios juntados (la función `dec` de los tests actuales).

*Tarjeta de la señal* (`apps/dashboard/components/radar/tarjeta-senal.test.tsx`)
- **C1** · Dado la señal A y el activo ORO con cada `nombre` de la tabla · Cuando se pinta la tarjeta · Entonces su `<h2>`
  dice:

  | `nombre` | `lado` | Cabecera |
  |---|---|---|
  | `'Oro (XAU/USD)'` | largo | `🟢 SEÑAL · ORO · largo` |
  | `'Oro (XAU/USD)'` | corto | `🟢 SEÑAL · ORO · corto` |
  | `'Bitcoin (spot, solo largos)'` | largo | `🟢 SEÑAL · BITCOIN · largo` |
  | `'EUR/USD'` | largo | `🟢 SEÑAL · EUR/USD · largo` |
  | `'Nasdaq 100'` | largo | `🟢 SEÑAL · NASDAQ 100 · largo` |

  En cada fila, la cabecera es igual a la primera línea de `plantillaSenal({ senal, activo: { nombre, paso, unidad } }).texto`
  para la misma señal. En ninguna aparece «(XAU/USD)» ni «(SPOT». Con la señal en `estado = 'vencida'` la cabecera sigue
  `🟢 SEÑAL · ORO · largo` y no hay botones (test de la Tanda 2 «C9 · una señal vencida no muestra botones», con el
  literal nuevo).
  · **Verifica:** `tarjeta-senal.test.tsx` › «RF-32 · C1 · cabecera con el activo corto, igual a la plantilla»
- **C2** · Dado la señal A · Cuando se pinta con el activo ORO, después con `paso_unidad: null` y después con
  `paso: null` · Entonces `<texto>` contiene, en ese orden de casos:
  - `Tamaño 6 pasos (0,6 oz)`;
  - `Tamaño 6 pasos (0,6)`;
  - `Tamaño 6 pasos`, sin un paréntesis después.

  En el primer caso, la sección `aria-label="Explicación"` (plantilla, porque `explicacion = null`) contiene
  `Tamaño 6 pasos (0,6 oz) · riesgo 0,95 % · Vence: próximo cierre`.
  · **Verifica:** `tarjeta-senal.test.tsx` › «RF-32 · C2 · tamaño con la unidad del paso»
- **C3** · Dado cada trío de precios de la tabla (`lado = 'largo'`) · Cuando se pinta la tarjeta con el activo ORO ·
  Entonces `<texto>` contiene `Entrada <e> (buy-stop)`, `Stop <s>` y `Objetivo <o>` con estos valores. Cada valor es igual
  al que trae la línea 2 de `plantillaSenal` para la misma señal (`Entrada <e> (buy-stop) · Stop <s> · Objetivo <o>`).

  | `entrada` · `stop` · `objetivo` | `<e>` · `<s>` · `<o>` |
  |---|---|
  | 4088.5 · 4021 · 4223.5 | `4.088,5` · `4.021,0` · `4.223,5` |
  | 1.08512 · 1.0791 · 1.0973 | `1,08512` · `1,07910` · `1,09730` |
  | 64250 · 62000.25 · 68750 | `64.250,00` · `62.000,25` · `68.750,00` |

  Además:
  - en `apps/dashboard/lib/formato.test.ts`, `precio(n, d)` es igual a `numero(n, d)` de `scripts/n8n/plantillas.ts`
    para `n` en `[4021, 1.09, 0.95, 64250, -1.5, 0]` y `d` en `[0, 1, 2, 3, 5]`, y `precio(null, 2)` es `'—'`;
  - `grep -n "minimumFractionDigits: decimales" apps/dashboard/lib/formato.ts` no imprime nada;
  - `grep -c "scripts/n8n/plantillas" apps/dashboard/lib/formato.ts` imprime `1` o más.
  · **Verifica:** `tarjeta-senal.test.tsx` › «RF-32 · C3 · precios con el formato del correo», `lib/formato.test.ts` ›
  «RF-32 · C3 · precio es numero de las plantillas» y esos dos `grep`.
- **C4** · Dado la señal A · Cuando se pinta la tarjeta · Entonces la sección `aria-label="Validaciones"` contiene, en
  este orden, `✓ Sin posición abierta en el activo ok`, `✓ Fin de semana ok`, `— Veto macro no aplica`,
  `✓ Dirección permitida ok`, `✓ Escalón de riesgo y topes ok`, `✓ Tamaño ejecutable ok` y
  `✓ Clúster y riesgo abierto ok`. El encabezado dice `Validaciones: 7 de 7 ✓`.
  - Ninguna de las 7 claves (`mismo_activo`, `viernes`, `veto_macro`, `direccion`, `escalera`, `tamano`, `portafolio`)
    aparece como texto en la sección.
  - Con `portafolio = 'falla'`: contiene `✗ Clúster y riesgo abierto falla` y `Validaciones: 6 de 7`.
  - Con una octava validación `{ regla: 'regla_de_prueba', resultado: 'ok' }`: contiene `✓ regla_de_prueba ok`.
  · **Verifica:** `tarjeta-senal.test.tsx` › «RF-32 · C4 · validaciones con su nombre de §4.6»
- **C5** · Dado la señal A con `llm_rechazado = false` y `explicacion` de Claude (`linea_1`…`linea_5` = «Línea uno de
  prueba»… «Línea cinco de prueba», `incoherencias = ['El stop queda sobre la entrada en una compra', 'El riesgo pasa
  de 1,1 %']`) · Cuando se pinta la tarjeta · Entonces hay un `<section aria-label="Incoherencias">` con estas
  propiedades:
  - en el HTML va después del cierre de la sección `aria-label="Explicación"` y antes de la sección
    `aria-label="Checklist"`;
  - su `<texto>` empieza con `Incoherencias` y contiene los dos textos, cada uno en su propio `<li>`;
  - la sección o su lista lleva la clase `text-semaforo-ambar` y trae un `<svg` (icono lucide) con `aria-hidden="true"`.

  Con `incoherencias = ['Texto de prueba', 7, null]`, la lista tiene un solo `<li>` (`Texto de prueba`).
  · **Verifica:** `tarjeta-senal.test.tsx` › «RF-32 · C5 · incoherencias en ámbar bajo la explicación»
- **C6** · Dado la señal A · Cuando se pinta la tarjeta en cada uno de estos casos · Entonces el HTML no contiene
  `aria-label="Incoherencias"` ni `text-semaforo-ambar`:
  - (a) `explicacion = null`;
  - (b) la explicación de C5 con `incoherencias = []`;
  - (c) la explicación de C5 sin la clave `incoherencias`;
  - (d) la explicación de C5 con `llm_rechazado = true` (se muestra la plantilla).
  · **Verifica:** `tarjeta-senal.test.tsx` › «RF-32 · C6 · sin incoherencias no hay sección ámbar»

*Gráfico según el broker* (`apps/dashboard/components/radar/grafico-tradingview.test.tsx`)
- **C7** · Dado el módulo `grafico-tradingview.tsx` · Cuando se llaman sus funciones · Entonces:
  - `configGrafico('XAUUSD', 'OANDA', '1d')` trae `symbol: 'OANDA:XAUUSD'`, `interval: 'D'`,
    `timezone: 'America/Santiago'` y `locale: 'es'`;
  - `configGrafico('BTCUSDT', 'BINANCE', '4h')` trae `symbol: 'BINANCE:BTCUSDT'` e `interval: '240'`;
  - `configuracionGrafico('EURUSD', 'OANDA')` trae `symbol: 'OANDA:EURUSD'` e `interval: 'D'`;
  - `GraficoTradingView({ simbolo: 'XAUUSD', broker: 'OANDA', timeframe: '1d' })` pinta `tradingview-widget-container` y
    el enlace de atribución a `https://www.tradingview.com/` con «Gráfico de TradingView» y `rel` con `noopener`, como
    hoy;
  - `grep -c "OANDA" apps/dashboard/components/radar/grafico-tradingview.tsx` imprime `0`.
  · **Verifica:** `grafico-tradingview.test.tsx` › «RF-32 · C7 · el símbolo sale de activos.broker» y ese `grep`.
- **C8** · Dado `./grafico-tradingview` simulado con `vi.mock`, que registra sus props, y la señal A · Cuando se pinta la
  tarjeta con cada activo de la tabla · Entonces:

  | Activo | Gráfico |
  |---|---|
  | ORO | una llamada con `simbolo: 'XAUUSD'` y `broker: 'OANDA'` |
  | `{ id: 'btcusdt', nombre: 'Bitcoin (spot, solo largos)', paso: 0.001, paso_unidad: 'BTC', instrumento_vivo: 'BTCUSDT', broker: 'BINANCE' }` | una llamada con `simbolo: 'BTCUSDT'` y `broker: 'BINANCE'` |
  | ORO con `broker: null` | ninguna llamada |
  | ORO con `instrumento_vivo: null` | ninguna llamada |

  · **Verifica:** `tarjeta-senal.test.tsx` › «RF-32 · C8 · la tarjeta pasa el broker del activo al gráfico»
- **C9** · Dado el cliente de Supabase simulado (el doble de `lib/radar/senales.test.ts`) · Cuando corre
  `cargarSenales(cliente, ahora)` · Entonces:
  - la única consulta a `activos` llama `select` con un texto que contiene `paso_unidad` y `broker`;
  - el resultado `activos.xauusd` trae `paso_unidad: 'oz'` y `broker: 'OANDA'`, tal como vienen del doble;
  - no hay ninguna llamada a `insert`, `update`, `upsert`, `delete` ni `rpc`.
  · **Verifica:** `lib/radar/senales.test.ts` › «RF-32 · C9 · los activos traen unidad del paso y broker»
- **C10** · Dado el doble del cliente con dos filas de `riesgo_abierto` (`activo_id` `xauusd` y `btcusdt`) y `activos`
  con `[{ id: 'xauusd', broker: 'OANDA' }, { id: 'btcusdt', broker: 'BINANCE' }]` · Cuando corre `leerPosiciones()` ·
  Entonces:
  - devuelve `ok: true`, y las filas traen `broker: 'OANDA'` y `broker: 'BINANCE'`;
  - la lectura de `activos` llama `select('id, broker')`;
  - con error en la lectura de `activos`, devuelve `{ ok: false }`;
  - siguen sin escrituras (caso de la Tanda 2 «C7 · lee las dos vistas y no escribe», que ahora acepta también
    `['from', 'activos']`).

  Y en `tabla-posiciones.test.tsx`, con `./grafico-tradingview` simulado, `TablaPosiciones` con:
  - una fila `instrumento_vivo: 'BTCUSDT'`, `broker: 'BINANCE'`, `timeframe: '4h'`: llama al gráfico con esas tres
    props;
  - una fila con `broker: null`: no lo llama.
  · **Verifica:** `lib/radar/posiciones.test.ts` › «RF-32 · C10 · cada posición trae el broker de su activo» y
  `components/radar/tabla-posiciones.test.tsx` › «RF-32 · C10 · Posiciones pasa el broker al gráfico»

*Entrada y enlaces entre consolas*
- **C11** · Dado `exchangeCodeForSession` simulado sin error · Cuando llega
  `GET https://ejemplo.invalid/auth/confirmar?code=abc` y después `…?code=abc&next=https://otro.invalid` · Entonces las
  dos responden 307 con `location` que termina en `/radar` y no contiene `otro.invalid`. Siguen igual:
  - con error del canje: `location` termina en `/entrar?error=1`;
  - sin `code`: `location` termina en `/entrar?error=1`;
  - en ningún caso termina en `/backtest`.
  · **Verifica:** `app/auth/confirmar/route.test.ts` › «RF-32 · C11 · el enlace del correo lleva a /radar» (los casos
  de RF-15 que esperaban `/backtest` pasan a `/radar`)
- **C12** · Dado `NavegacionRadar()` · Cuando se pinta con `renderToStaticMarkup` · Entonces:
  - hay un `<a href="/backtest">` cuyo texto es `Consola de Backtest`, fuera del elemento
    `<nav aria-label="Dashboard del Radar">`;
  - los enlaces dentro de ese `<nav>` siguen siendo exactamente los seis de hoy, en el mismo orden;
  - el enlace tiene la clase `min-h-11`, para un toque de 44 px (RNF-10).

  Los tests «C2 · menú con las seis pantallas del radar» (`app/radar/layout.test.tsx`) e «INT-1 · C6 · el menú lleva a
  las seis pantallas del radar» (`app/radar/integracion.test.tsx`) pasan sin cambios.
  · **Verifica:** `components/radar/navegacion-radar.test.tsx` › «RF-32 · C12 · el radar enlaza a la Consola de
  Backtest»
- **C13** · Dado `NavegacionBacktest()` · Cuando se pinta · Entonces:
  - hay un `<a href="/radar">` cuyo texto es `Dashboard del Radar`, fuera del elemento
    `<nav aria-label="Consola de Backtest">`;
  - los cuatro enlaces del menú siguen iguales.

  El test «INT-1 · C1 · menú con las cuatro pantallas de la consola» (`app/backtest/integracion.test.tsx`), que cuenta un
  solo `<nav`, pasa sin cambios.
  · **Verifica:** `components/backtest/navegacion-backtest.test.tsx` › «RF-32 · C13 · el backtest enlaza al Dashboard
  del Radar»

*Lo que ya cumplía sigue igual*
- **C14** · Dado el cambio completo · Cuando se corren estos comandos (antes, `test -d node_modules || pnpm install
  --frozen-lockfile`) · Entonces terminan con código 0:
  - `pnpm --filter dashboard exec vitest run components/radar components/backtest app/radar app/backtest app/auth lib`;
  - `pnpm --filter dashboard typecheck`.

  La primera incluye sin cambios estos casos de la Tanda 2, que cubren el Listo cuando de RF-32 y el rol lector:
  - «C8 · Regla D en Ejecuté e Ignoré»: botones `disabled`, `Loader2` y «Guardando…» en vuelo;
  - `senales-en-vivo.test.tsx`: la fila aparece sin recargar por Realtime;
  - `app/radar/acciones.test.ts`: cualquier error de `decidir_senal` da «No pudimos completar la acción. Intenta
    nuevamente en unos segundos.».
  · **Verifica:** esos dos comandos, con código de salida 0.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado de RF-32 sola: medio.**
  - Lo sube `apps/dashboard/app/auth/confirmar/route.ts` (patrón `app/**/route.*` de `scripts/fabrica/riesgo.mjs`,
    Route Handler: «medio»).
  - Lo demás es pantalla y lib de lectura (bajo).
  - La tanda completa sale **alta** por las migraciones y `n8n/workflows/prd/**` de otros bloques, y nunca entra con
    auto-merge.
  - Lo subiría a alto tocar `proxy.ts`, `package.json` o una migración, y nada de eso está en §4.
- **Escrituras irreversibles: ninguna.** RF-32 solo lee `senales`, `activos` y `riesgo_abierto` con la clave
  `publishable` bajo RLS. No escribe en la base ni en n8n. «Ejecuté» e «Ignoré» siguen por `decidir_senal` sin cambios.
  Ningún test usa la red ni un proyecto remoto (RT-08).
- **Seguridad:** `/auth/confirmar` sigue sin redirección abierta: el destino es fijo e ignora `next` (C11). El enlace
  entre consolas es una ruta interna fija.
- **Riesgo de integración (choque entre specs, para INT-1 · §4.7):**
  - `01-spec-RF-29.md` (bloque 3) cambia a «ORO» los literales de `tarjeta-senal.test.tsx:46,61,143`, pero no toca
    `tarjeta-senal.tsx`, que arma la cabecera por su cuenta (línea 63). En el bloque 3 esos casos quedarían en rojo.
  - Si el bloque 3 ya resolvió la cabecera, C1 ya cumple y no se rehace. Si no, la arregla este bloque.
  - Además, RF-29 no lista `app/radar/page.test.tsx:71` ni `senales-en-vivo.test.tsx:56,59`, que fijan el mismo
    literal: van en §4 de esta spec.
- **Riesgo de integración con RF-33 (mismo bloque):**
  - Esta spec cambia la firma de `GraficoTradingView` y pasa `broker` en Posiciones (INT-1 P6).
  - Si la spec de RF-33 también lo pide, es el mismo cambio, no otro.
  - Si RF-33 cambia `tabla-posiciones.tsx` o `lib/radar/posiciones.ts` por otras razones (financiación estimada, «Mover
    stop»), los dos cambios conviven en el mismo archivo.
- **S1** · `activos.paso_unidad` y `activos.broker` existen al construir el bloque 6:
  - `broker` ya está en `dev` (Spec §6.2; RF-20 dice «`instrumento_vivo` y `broker` vacíos» en `0005`);
  - `paso_unidad` lo crea RF-20 en el bloque 1.

  Fuente: `01-spec-RF-20.md` §3 SÍ. Los tests usan un doble y no lo notan. Si la columna faltara en la base, la lectura
  de `/radar` fallaría y la pantalla mostraría el canónico. Por eso el constructor revisa que la migración de RF-20 esté
  en la rama y, si no está, lo avisa como choque para INT-1.
- **S2** · Activo corto = el texto de `activos.nombre` antes del primer « (», sin espacios en los bordes y en
  mayúsculas. Es la regla de `01-spec-RF-29.md` S5. El criterio la mide contra `plantillaSenal`, no contra una copia.
  Fuente: Spec §4.6 RF-29 · P1, §8.3.
- **S3** · La tabla clave → nombre empareja RF-23 P2 (orden de las claves) con RF-32 P4 (orden de los nombres), uno a
  uno: `mismo_activo` → «Sin posición abierta en el activo», `viernes` → «Fin de semana», `veto_macro` → «Veto macro»,
  `direccion` → «Dirección permitida», `escalera` → «Escalón de riesgo y topes», `tamano` → «Tamaño ejecutable» y
  `portafolio` → «Clúster y riesgo abierto».
  - El resultado conserva el texto de hoy («ok», «falla», «no aplica»), porque RF-32 P1 dice que los textos quedan como
    vienen.
  - Una clave desconocida se muestra tal cual, para no esconder un dato.

  Fuente: Spec §4.6 RF-23 · P2 y RF-32 · P4; `packages/radar-core/src/radar/detectar.ts:75`.
- **S4** · Título «Incoherencias» y forma de la sección. §4.6 RF-27 P3 fija dónde (bajo la explicación), el color (ámbar)
  y «con texto», pero no el título. Se usa la palabra de RF-27 y de §4.3 («incoherencias»), como los títulos vecinos
  «Explicación» y «Validaciones». `incoherencias` es `string[]` (esquema `explicacion_v1`, Spec §4.3 RF-27). Solo se
  muestran sus textos, no cifras nuevas (RN-40). Ver P1.
- **S5** · Texto y lugar del enlace entre consolas. Los rótulos son los nombres de las interfaces en la Spec: «Consola
  de Backtest» (IF-01) y «Dashboard del Radar» (IF-02). Van fuera del `<nav>` del menú, para que los tests de menú de
  las dos tandas pasen sin cambios (§4.7: «sus pruebas siguen pasando»). Fuente: Spec §4.6 INT-1 · P5. Ver P1.
- **S6** · Sin `broker` no se pinta el gráfico, igual que hoy sin `instrumento_vivo`. Sin broker no hay símbolo válido,
  e INT-1 P1 prohíbe usar «OANDA» fijo. Hoy solo los 3 activos vivos (RF-20) traen broker. Fuente: Spec §4.6 INT-1 · P1;
  `tarjeta-senal.tsx:128`.
- **S7** · `precio()` sigue con la firma de hoy y devuelve «—» sin número. Solo cambia la fórmula, que ahora es `numero()`
  de `plantillas.ts`. La regla de decimales (`decimalesPrecio`) queda como segunda copia, con la prueba de C3 que exige el
  mismo resultado que la línea 2 del 🟢. Es el camino que §4.6 RF-32 P3 permite cuando no se comparte: exportarla
  exigiría cambiar `plantillas.ts` (ver NO).

## 7. Preguntas abiertas
- P1 · ¿Confirmas el título «Incoherencias» de la sección ámbar (S4) y los rótulos «Consola de Backtest» y «Dashboard del
  Radar» del enlace entre consolas (S5)? Cada uno se cambia en una línea · **Bloquea:** no · **Se resuelve con:**
  respuesta de Sergio en el issue.
- P2 · Choque con RF-29 (§6, riesgo de integración): el bloque 3 cambia a «ORO» el literal del test de la tarjeta sin
  cambiar la tarjeta. ¿Lo arregla el bloque 3 o lo deja a este bloque? · **Bloquea:** no · **Se resuelve con:** el
  director al componer el bloque 3, o la spec INT-1 de #152 (§4.7 «arregla los choques entre specs»).

## 8. Fuera de la Spec
- Mostrar en Señales el gráfico de 4 horas para una señal de BTC 4h: §4.6 INT-1 P1 fija el símbolo, no el intervalo.
  Queda diario, como hoy.
- El nombre corto del activo en las líneas del «Historial de hoy»: §4.6 lo pide para los mensajes (RF-29 P1) y §8.3
  para la tarjeta, no para el historial.
- El precio límite de la anti-persecución de BTC en la tarjeta: ya es pendiente del PR por RF-23 (su §8).
