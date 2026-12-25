# Spec · bloque 10/10 · integración (tarea 132)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «INT-1 · C1». -->

- **Bloque:** 10/10 · **RF:** INT-1 · **Base:** no

---

<!-- 01-spec-INT-1.md -->
# Spec · tarea 132 · INT-1 · Integración de la Tanda 2 (radar en vivo e IF-02)

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar) y lo transversal que lo alimenta (Edge Functions, Supabase, n8n) · **Tipo:** feat
  · **Scope:** radar · **Issue:** #132 · **Bloque:** 10/10 «integración»

## 1. Objetivo
Probar juntas las piezas que los bloques 1 a 9 construyen por separado y agregar solo lo mínimo para que calcen. El aviso
del Pine tiene que pasar por `ingest`, `detectar`, la cola de avisos, la redacción y la pantalla. La señal recorre sus
estados por las RPC hasta el journal, y las seis pantallas de `/radar` se alcanzan desde el menú con los permisos de cada
rol. Es para Sergio (`dueno`), que decide en la ventana, y para un `lector`, que solo mira. El servidor decide y la pantalla
muestra.

## 2. Contexto (fuentes)
- **Spec §4.5** fila 10 («integración», INT-1) · **§4.2** Flujos B, C y D (camino de una señal y del guardián) · **§4.3**
  «Listo cuando» de RF-20 a RF-39 · **§4.4** (ruta base `/radar`, las cinco pantallas, entrada con magic link) · **§6.1**
  (`es_dueno()`, `es_lector()`; escribe solo el service role o una RPC) · **§6.2** (`combinaciones` «es la única tabla que
  el radar consulta») · **§6.3** (`eventos_webhook`, `senales`, `posiciones`, `notificaciones`, `jobs_runs`, `alertas_tv`,
  vistas `journal` y `riesgo_abierto`) · **§6.4** (RPC y crons) · **§7.2** (webhook de TradingView: «una alerta de estrategia
  por activo aprobado», secreto `k` dentro del JSON, sin cabeceras propias) · **§8.1** (mensaje canónico, Regla D, semáforo
  con texto) · **§8.3** (pantallas IF-02 y formato literal de los mensajes) · §1.5 regla 7 (toda señal en el journal con
  motivo) · §10 RNF-03 (idempotencia), RNF-04 · §11 RT-08 (nunca prd ni red en tests).
- **Specs de la tanda** (las 20, leídas el 25-dic-2026). `01-spec-RF-28.md` y `01-spec-RF-39.md` están **BLOQUEADAS**
  (decisión de producto y candado de `.github/`): INT-1 no depende de lo que construyen (§3 NO).
- **Lo que las specs hermanas dejan a INT-1** (Grep `INT-1` en `01-spec-RF-*.md`), cada cosa en §3 SÍ o en §3 NO con su causa:
  - `01-spec-RF-21.md` §3 NO, S8, P1, P2 · `01-spec-RF-38.md` §3 NO y P3 · `01-spec-RF-30.md` §3 NO y P5 · `01-spec-RF-23.md`
    S1, S2 y S8: la punta a punta del aviso (tv-sim → `ingest` → `detectar`), su duplicado y el contrato del aviso
    (`alert_name`, `t`, `sym`, `hi`/`lo`).
  - `01-spec-RF-24.md` S2: que `symbol` e `instrumento_vivo` calcen con lo que escriben `ingest` y `detectar`; P5: el gate
    de `supabase/functions/**` (ya lo amplía RF-21 C15 y C16).
  - `01-spec-RF-27.md` S1 y S3: que `marcar_notificacion` de RF-29 dispare el trigger de `redactar`, y que la pantalla
    muestre «plantilla o Claude».
  - `01-spec-RF-29.md` P2 y P6 · `01-spec-RF-39.md` P1: la financiación en R del 🟠 y que el gate corra `scripts/n8n`.
  - `01-spec-RF-32.md` S10, P2, P3 · `01-spec-RF-33.md` P1, P3 y el riesgo «doble fórmula» · `01-spec-RF-34.md` riesgo
    «dependencia» · `01-spec-RF-35.md` P3, P4 · `01-spec-RF-36.md` §3 NO: navegación entre pantallas, qué ve el lector, el
    formato de precios compartido y `metricas_mensuales` sin RF-28.
  - `01-spec-RF-37.md` P3 y P4: `refrescar_metricas` (RF-28) y `conObservabilidad` en `redactar`.
  - `01-spec-RF-31.md` P1: `estado_sistema()`, la Edge Function `semana`, el bucket del informe y el CSV de eventos macro,
    sin dueño en la tanda.
- **Premisa medida (FA-48, 25-dic-2026):** en la rama no existe nada de la Tanda 2. No están `apps/dashboard/app/radar/`,
  `components/radar/`, `lib/radar/`, `supabase/functions/` ni `pine/`, y las migraciones llegan a `0011`. Sí existen
  `apps/dashboard/lib/supabase/servidor.ts` (`exigirSesion`, `RUTA_ENTRAR = '/entrar'`), `apps/dashboard/app/auth/confirmar/route.ts`
  (después del magic link lleva siempre a `/backtest`), `scripts/producto/gate-paso.mjs` (sin `scripts/n8n` ni
  `supabase/functions`), `scripts/producto/supabase-validar.mjs` y el precedente de integración de la Tanda 1
  (`supabase/tests/integracion_backtest.test.sql`, `apps/dashboard/app/backtest/integracion.test.tsx`). Ninguna fila de
  `activos` ni `packages/backtest/config/instruments.yaml` trae `instrumento_vivo` (columna de `0002_backtest.sql:22`).
- Skills de proyecto: `spec-factory` §Tanda (cuatro clases), `plataforma-datos` (RLS, RPC, pgTAP en base local, mocks),
  `plataforma-automatizacion` (n8n solo transporta y avisa, firma HMAC, mocks), `stack-app` (§Tests, tests co-ubicados) y
  `reglas-proyecto` (cero lógica de negocio en la UI, mensaje canónico, Regla D).
- Mapa: RN-43 trae ⚠ (§5.2 y §5.7); toca solo RF-28, que está bloqueada, y no a INT-1. Sin adjuntos. Sin «Respuestas» en el
  issue (la sección está vacía).

## 3. Alcance
**SÍ**
- **Contrato del aviso de punta a punta.** Un aviso con los 13 campos de RF-30 pasa por `crearIngest` (RF-21) y la fila que
  guarda llega a `procesarEvento` (RF-23). De ahí sale la misma señal que RF-23 C14 calcula con su aviso base. Los cambios
  mínimos para unir, solo en `supabase/functions/detectar/procesar.ts` y sin tocar sus tests, son dos:
  - leer `t` en milisegundos, como lo exige RF-21 C5 (S1);
  - resolver la combinación por el activo del aviso (S2).
- **tv-sim con `ingest`:** el aviso y su duplicado (RF-38 `--duplicado`) dan 200 y 200 y una sola fila (Listo cuando de
  RF-21).
- **Latido:** un aviso `ninguna` que pasa por `ingest` deja el latido de RF-23 C16 en `alertas_tv`, con el `alert_name`
  que lee la pantalla Sistema (RF-35).
- **Avisos 🟢 y 🟠 hasta su texto.** La fila que encolan `detectar` (RF-23) y el guardián (RF-24), leída con la forma de
  `tomar_notificacion` (RF-29 C4), se convierte en texto con `renderizar` (RF-29 C17). El texto sigue el formato de §8.3.
- **La cadena de la base:** un pgTAP que recorre el estado de la señal y de la posición por las RPC reales, con la fila de
  `jobs_runs` de cada paso del sistema:
  - evento → señal → avisos → enviada → redactar → explicación;
  - ejecutada → posición → riesgo abierto → velas del guardián → 🟠 → cerrada → journal;
  - además, vencida, ignorada y rechazada en el journal.
- **Permisos de la base para los tres roles y `anon`:** lectura de las tablas y vistas del radar y rechazo de las cuatro
  RPC que escriben desde la pantalla.
- **Pantallas:**
  - navegación por el menú de RF-32 a las seis pantallas, que existen y se pintan dentro del layout;
  - sin sesión, todas van a `/entrar`;
  - el lector recibe el mensaje canónico en cada mutación;
  - el precio se escribe igual en la tarjeta y en la plantilla;
  - la explicación de Claude, con la forma que guarda `redactar`, se muestra en la tarjeta.
- **Lo compartido entre bloques existe una sola vez y compila:** `horaDeNuevaYork` en `lib/formato.ts`, el gráfico de
  TradingView, las migraciones con número único y correlativo, y `pnpm --filter dashboard build` con las rutas de `/radar`.
- **El gate corre todo:** `scripts/producto/gate-paso.mjs` suma `vitest run --dir scripts/n8n` al paso `test` cuando hay
  pruebas en `scripts/n8n` (RF-29 P6, RF-39 P1). Toda Edge Function lleva `conObservabilidad` (RF-37 C9), también
  `redactar` (RF-37 P4).

**NO**
- Rehacer un bloque, cambiar un criterio de otra spec o tocar los tests de los bloques 1 a 9 (skill `spec-factory` §Tanda;
  referencia §Tanda). Si un cambio de §4 no se puede hacer sin romper un test de un bloque, el constructor lo deja como
  pendiente con `BLOQUEADO: …` en su informe, como en la Tanda 1.
- Cualquier migración nueva o el cambio de una existente: INT-1 no cambia el esquema ni las RPC.
- Cargar `activos.instrumento_vivo` en una migración, en `supabase/seed.sql` o en `packages/backtest/config/instruments.yaml`
  (pre-registro, riesgo alto): los símbolos reales de TradingView los da Sergio (P1).
- Fijar qué son `hi` y `lo` en una vela con señal para el guardián (choque de `01-spec-RF-30.md` S1 con `01-spec-RF-24.md`
  S2): falta una regla en la Spec (P3).
- «Mover stop» y `mover_stop()`: la Spec se contradice y es una decisión de producto abierta (`01-spec-RF-33.md` §3 NO y P1).
- El paso de una señal a `notificada`: ninguna spec lo construye y la Spec no dice quién lo hace (P4). El recorrido de C10 va
  de `nueva` a `ejecutada`, que `decidir_senal` acepta (RF-25 C2).
- `metricas_mensuales`, la regla de pausa, el informe mensual, `RD-informe` y el check `refrescar_metricas` (→ #132 · RF-28,
  bloque 5, BLOQUEADA · Spec §4.3). La pantalla Métricas se prueba solo con la vista simulada (RF-34).
- El despliegue (`supabase-deploy.yml`, `supabase db lint`) (→ #132 · RF-39, bloque 9, BLOQUEADA por el candado de
  `.github/`).
- `estado_sistema()`, la Edge Function `semana`, el email «RADAR · Semana NN» de punta a punta y el 🔴 «sin latido» que
  encola `RD-watchdog`. No tienen dueño en la tanda (`01-spec-RF-31.md` P1) y agregarlos es comportamiento nuevo (P7).
- Ocultar botones o formularios según el rol, o cualquier `if` por rol en la pantalla (`01-spec-RF-32.md` S4 y P2,
  `01-spec-RF-33.md` S10, `01-spec-RF-36.md` P4).
- Cambiar el destino de `/auth/confirmar` (hoy `/backtest`, RF-15 de la Tanda 1, con sus tests) o agregar un enlace entre
  `/backtest` y `/radar` (P5).
- Calcular la financiación acumulada en R (`01-spec-RF-29.md` P2, `01-spec-RF-33.md` S7): falta la clase del instrumento en
  `activos`.
- Enviar un aviso real (Resend, Pushover, n8n), llamar a Claude, servir funciones o escribir en `iapro-dev`, el viejo
  `iapro-qa` o prd desde un test o una sesión (RT-08).
- Los fixtures reales de E5 (`packages/radar-core/fixtures/e5/`, RT-12) y la paridad del Pine con datos de TradingView: se
  hacen fuera de la nube (`01-spec-RF-23.md` C13, `01-spec-RF-30.md` §6).
- Dependencias nuevas, `package.json`, `pnpm-lock.yaml`, `.github/**`, `docs/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/functions/_integracion/flujo-senal.test.ts` | crear | Vitest de C1–C5: tv-sim → `ingest` → `detectar` → `renderizar`, con base, `fetch` y servicios simulados |
| `supabase/functions/detectar/procesar.ts` | modificar | solo si hace falta para C1 y C3: `t` en milisegundos y la combinación por activo (S1, S2); sus tests no se tocan |
| `supabase/functions/redactar/index.ts` | modificar | solo si hace falta para C16: envolver con `conObservabilidad` e `iniciarSentry('redactar')` (RF-37) |
| `supabase/tests/integracion_radar.test.sql` | crear | pgTAP de C9, C10 y C11 (base local, `begin … rollback`) |
| `apps/dashboard/app/radar/integracion.test.tsx` | crear | Vitest de C6, C8, C12 y C13 |
| `scripts/producto/gate-paso.mjs` | modificar | el paso `test` suma `['pnpm','exec','vitest','run','--dir','scripts/n8n']` si hay pruebas en `scripts/n8n` |
| `scripts/producto/gate-paso-n8n.check.mjs` | crear | `node --test` de C14 con carpetas temporales |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Convenciones:
- **Mensaje canónico:** «No pudimos completar la acción. Intenta nuevamente en unos segundos.».
- **Datos:** todos son inventados. `globalThis.fetch` lanza «red prohibida en tests» (RT-08) y ningún criterio envía un aviso
  real. Las fechas se comparan como instantes (`new Date(x).getTime()`), no como texto.
- **Tests de `supabase/functions/_integracion/`:** corren con `pnpm exec vitest run --dir supabase/functions`, el paso
  `test` del gate desde RF-21 C16. El nombre empieza con `_`, así que RF-37 C9 no la trata como función.
  - La base simulada de `procesarEvento` es la de `01-spec-RF-23.md` §5 (C14): combinación E5 · `xauusd` · `1d` `activa`,
    `params_hash` `hash-prueba`, versión vigente de `parametros` 3 y sin posiciones.
  - Se agrega `activos.xauusd` con `nombre = 'Oro (XAU/USD)'`, `paso = 0.1` e `instrumento_vivo = 'XAUUSD'`.
- **Tests del dashboard:** usan las convenciones de `01-spec-RF-32.md` §5 (`vi.mock` de `lib/supabase/servidor.ts`,
  `@supabase/ssr`, `next/cache`, `next/headers` y `next/navigation`; `redirect(r)` lanza `NEXT_REDIRECT:<r>`), con
  `SUPABASE_URL = 'https://ejemplo.invalid'` y `SUPABASE_PUBLISHABLE_KEY = 'clave-publica-de-prueba'`. Corren con
  `pnpm --filter dashboard test`.
- **pgTAP:** corre con `pnpm supabase test db`, en la base local con todas las migraciones de la tanda, dentro de
  `begin … rollback`. En la nube no hay Docker, así que queda NO VERIFICABLE en la sesión y lo mide el job `pgtap` de
  `supabase-test.yml` en el PR.
  - Vault lleva los valores de prueba de `01-spec-RF-22.md` C2 y `01-spec-RF-29.md` C2.
  - Hay tres usuarios en `auth.users` con correos `@ejemplo.invalid`: uno con `usuarios.rol = 'dueno'`, otro con `'lector'`
    y otro sin fila.
  - Se insertan como `postgres` el activo `pruebaa` (`valor_por_paso 0.1`, `margen_pct 5`, `instrumento_vivo 'XAUUSD'`,
    fuera de todo clúster, como en `01-spec-RF-33.md` §5) y su combinación E5 · `pruebaa` · `1d` `activa`.
- **Aviso Pine («aviso P»):** el JSON con los 13 campos de RF-30 C4. Los valores son los del «aviso base» de
  `01-spec-RF-23.md` §5 (`s` `largo`, `c` 1995, `hi` 2000, `lo` 1990, `atr14` 20; `ema20`, `ema50`, `ema200` y `rsi14` los
  de ese aviso en sus tests). Cambian estos:
  - `v` = 1, `sym` = `'XAUUSD'` (`syminfo.ticker`, `01-spec-RF-30.md` S3) y `k` = `'k-prueba-123'`;
  - `t` = `1772575200000` (2026-03-03T22:00:00Z en milisegundos).
- **Búsquedas con `grep -r`:** todas parten de carpetas de `apps/dashboard/` y llevan `--exclude-dir=.fabrica`, para que
  nunca abarquen los informes de la fábrica (FA-137).

*Estados: el aviso de punta a punta (Edge Functions)*
- **C1** · Dado `crearIngest({ secreto: 'k-prueba-123', insertar })` con un `insertar` que guarda la fila en una lista, y la
  base simulada de `procesarEvento` · Cuando se envía el aviso P por `POST` con `x-forwarded-for: 52.89.214.238`, y la fila
  que recibió `insertar` se entrega a `procesarEvento` como el evento `11111111-1111-1111-1111-111111111111` · Entonces:
  - `ingest` responde 200 con `{"ok":true}`; la fila trae `symbol = 'XAUUSD'` y un `bar_time` igual a
    2026-03-03T22:00:00Z, y su `payload` no tiene `k`;
  - `procesarEvento` hace un solo insert en `senales`, con:
    - `evento_id` = el del evento y el `combinacion_id` de E5 · `xauusd` · `1d`;
    - `estado = 'nueva'`, `lado = 'largo'`, `entrada` 2002, `stop` 1972, `objetivo` 2062 y `pasos` 16 (tolerancia 1e-9);
    - `vence_en` igual a 2026-03-04T22:00:00Z;
  - hay dos inserts en `notificaciones` (`email` y `pushover`, `tipo = 'senal'`, `estado = 'pendiente'`,
    `payload.senal_id` = el de la señal);
  - el evento queda con `procesado_en` no nulo;
  - `jobs_runs` del job `detectar` abre al empezar y cierra con `estado = 'ok'`;
  - `JSON.stringify` de todos los argumentos que recibió la base simulada no contiene `k-prueba-123`.

  Une RF-30 C4 con RF-21 C1 y S5 y con RF-23 C14, C15 y C21 · **Integración:** estados
  · **Verifica:** `supabase/functions/_integracion/flujo-senal.test.ts` › «C1 · el aviso del Pine llega a senales»
- **C2** · Dado `simular` de `scripts/tv-sim.ts` (RF-38) con `env = { TV_SECRET: 'k-prueba-123' }` y `leer` que devuelve el
  aviso P sin `k`. Su `fetch` entrega cada pedido a `crearIngest`, cuyo `insertar` responde `{ error: null }` la primera vez
  y `{ error: { code: '23505' } }` si la terna (`alert_name`, `symbol`, `bar_time`) ya está guardada · Cuando se corre con
  `argv = ['aviso.json', '--duplicado']` (destino `local`) · Entonces:
  - `simular` devuelve 0;
  - las dos respuestas son 200;
  - `insertar` se llamó dos veces con la misma terna y la lista guarda una sola fila;
  - con `argv = ['aviso.json', '--secreto-malo', '--esperar', '401']` devuelve 0 e `insertar` no se llama;
  - ninguna línea que escribe `simular` contiene `k-prueba-123`.

  Es el Listo cuando de RF-21 («tv-sim envía un fixture y su duplicado: una sola fila; secreto malo → 401»). Une RF-38 con
  RF-21 C1, C6 y C9 · **Integración:** estados
  · **Verifica:** `flujo-senal.test.ts` › «C2 · tv-sim y su duplicado dejan una fila»
- **C3** · Dado lo de C1 con el aviso P y `s = 'ninguna'` · Cuando pasa por `crearIngest` y su fila por `procesarEvento` ·
  Entonces:
  - hay un upsert en `alertas_tv` con `activo_id = 'xauusd'`, `alert_name = 'e5_xauusd_1d'` y un `ultimo_latido` igual a
    2026-03-03T22:00:00Z;
  - no hay inserts en `senales` ni en `notificaciones`;
  - `jobs_runs` cierra con `ok`.

  Con la combinación E5 · `xauusd` · `1d` en `descartada`, el aviso `largo` no crea señal y `jobs_runs` cierra `omitido`
  con `detalle.motivo = 'combinacion_inactiva'`. Une RF-21 C1 con RF-23 C16 y C17 y con el `alert_name` que muestra
  RF-35 C2 · **Integración:** estados
  · **Verifica:** `flujo-senal.test.ts` › «C3 · ninguna deja el latido que lee Sistema»

*Documentos: avisos 🟢 y 🟠 hasta su texto (con n8n, Resend y Pushover fuera: solo se arma el texto)*
- **C4** · Dado la señal que insertó `procesarEvento` en C1 y `activos.xauusd` · Cuando se arma la salida de
  `tomar_notificacion` con la forma de RF-29 C4 y se llama `renderizar` de `scripts/n8n/plantillas.ts`. Esa salida es
  `tipo = 'senal'`, `payload` = el de la fila de `notificaciones` de C1, `datos.senal` = `lado`, `entrada`, `stop`,
  `objetivo`, `pasos`, `riesgo_real_pct`, `vence_en` y `validaciones` de esa señal, y `datos.activo` =
  `{ nombre: 'Oro (XAU/USD)', paso: 0.1 }` · Entonces:
  - la primera línea de `texto` es «🟢 SEÑAL · ORO (XAU/USD) · largo»;
  - la segunda es «Entrada 2.002,0 (buy-stop) · Stop 1.972,0 · Objetivo 2.062,0»;
  - la tercera empieza con «Tamaño 16 pasos (1,6)»;
  - la cuarta empieza con «Validaciones: »;
  - `asunto` es la primera línea.

  Une RF-23 C14 con RF-29 C4, C13 y C17 · **Integración:** documentos
  · **Verifica:** `flujo-senal.test.ts` › «C4 · la señal de detectar arma el 🟢 de §8.3»
- **C5** · Dado la salida de `tomar_notificacion` para una fila `tipo = 'cerrar'` con el `payload` que deja
  `registrar_evaluacion_guardian` (RF-24 C15: `posicion_id`, `regla = 't15'`, `accion = 'cerrar'`, `dia = '2026-03-17'`,
  `dias = 15`). Sus `datos` son `posicion = { lado: 'largo', abierta_en: '2026-03-02T23:10:00Z' }`,
  `activo = { nombre: 'Oro (XAU/USD)' }` y `evaluacion` = el `datos` que escribe el guardián (RF-24 C9: `dias` 15 y
  `r_flotante` 0.2) · Cuando se llama `renderizar` · Entonces el `texto` tiene 3 líneas:
  - «🟠 CERRAR · ORO (XAU/USD) · día 15»;
  - «Posición largo del 2 mar · Regla: 15 días sin tocar +1R»;
  - «Flotante +0,2R · Acción: cerrar a mercado en tu ventana» (sin financiación, P2 de RF-29).

  Une RF-24 C9 y C15 con RF-29 C4, C14 y C17 · **Integración:** documentos
  · **Verifica:** `flujo-senal.test.ts` › «C5 · el 🟠 del guardián arma el texto de §8.3»

*Navegación (dashboard, `apps/dashboard/app/radar/integracion.test.tsx`)*
- **C6** · Dado un usuario con sesión (`id = 00000000-0000-4000-8000-0000000000aa`) y un cliente doble cuyas lecturas
  responden listas vacías (`[]`, y `null` para las filas únicas) · Cuando, por cada uno de los seis `href` del
  `<nav aria-label="Dashboard del Radar">` de RF-32 C2, se importa la página de esa ruta y se pinta como
  `renderToStaticMarkup(await Layout({ children: await Page(props) }))`, con `searchParams: Promise.resolve({})` donde la
  página lo pide · Entonces cada HTML trae el `<nav>` con sus 6 enlaces y el texto propio de la página:
  - `/radar` «No hay señales activas.» (RF-32 C13);
  - `/radar/posiciones` «No tienes posiciones abiertas.» (RF-33);
  - `/radar/journal` «No hay registros en el journal con ese filtro.» (RF-34 C4);
  - `/radar/metricas` «Todavía no hay métricas mensuales.» (RF-34 C15);
  - `/radar/sistema` «Alertas de TradingView» (RF-35 C14);
  - `/radar/parametros` «Todavía no hay parámetros vigentes.» (RF-36 C16).

  Además, en `/radar/journal` el enlace «Ver métricas del mes» lleva a `/radar/metricas` y en `/radar/metricas` el enlace
  «Ver journal» lleva a `/radar/journal` (RF-34 C6 y C12), y las dos rutas están en el menú. Une RF-32 C1 y C2 con las
  páginas de RF-33 a RF-36 (`01-spec-RF-35.md` P4, `01-spec-RF-36.md` §3 NO) · **Integración:** navegación
  · **Verifica:** `apps/dashboard/app/radar/integracion.test.tsx` › «C6 · el menú lleva a las seis pantallas del radar»
- **C7** · Dado el repo con dependencias (`test -d node_modules || pnpm install --frozen-lockfile`) y sin variables de
  Supabase · Cuando se corren los comandos · Entonces:
  - `pnpm --filter dashboard build` sale con código 0 y su salida nombra `/radar`, `/radar/posiciones`, `/radar/journal`,
    `/radar/journal/contador.csv`, `/radar/metricas`, `/radar/sistema` y `/radar/parametros`, además de las rutas de
    `/backtest`, `/entrar` y `/auth/confirmar` de la Tanda 1;
  - `grep -cE "export (async )?(function|const) horaDeNuevaYork\b" apps/dashboard/lib/formato.ts` imprime `1` (RF-32 y
    RF-35 la piden a la vez);
  - `test -f apps/dashboard/components/radar/grafico-tradingview.tsx` termina con código 0;
  - `grep -rlE "grafico-tradingview" apps/dashboard/app/radar apps/dashboard/components/radar --exclude-dir=.fabrica --include='*.tsx' --exclude='*.test.tsx'`
    lista al menos dos archivos: uno de Señales y uno de Posiciones (RF-32 C12, RF-33 C19).

  **Integración:** navegación
  · **Verifica:** esos comandos (el build corre en la nube o en el CI)

*Permisos*
- **C8** · Dado `auth.getUser()` que responde `{ data: { user: null } }` · Cuando se pinta el layout de `/radar` con cada
  una de las seis páginas de C6 como hijo · Entonces cada intento se rechaza con `NEXT_REDIRECT:/entrar` y no devuelve HTML.
  Si la página misma lanza el `NEXT_REDIRECT`, cuenta igual.

  Y por cada Server Action que escribe:
  - acciones: `decidirSenal` (RF-32), `cerrarPosicion` (RF-33), `reintentarNotificacion` (RF-35) y `publicarVersion` (RF-36);
  - datos válidos de su spec, con un `rpc` que responde `{ data: null, error: { message: 'permission denied for function', code: '42501' } }`
    (lo que recibe el lector, C9);
  - el resultado trae el mensaje canónico literal y no trae `42501` ni `permission`;
  - `revalidatePath` no se llama.

  Además, `grep -rnE "es_dueno|es_lector|rol ?===|['\"]dueno['\"]|['\"]lector['\"]" apps/dashboard/app/radar apps/dashboard/components/radar apps/dashboard/lib/radar --exclude-dir=.fabrica --include='*.ts' --include='*.tsx' --exclude='*.test.ts' --exclude='*.test.tsx'`
  no imprime nada: la pantalla no decide por rol, decide la base. Une RF-32 C1 y C18, RF-33 C13 y C15, RF-34 C5, RF-35 C14,
  RF-36 C14 y C20 · **Integración:** permisos
  · **Verifica:** `integracion.test.tsx` › «C8 · sin sesión a /entrar y el lector recibe el canónico» y el `grep` citado
- **C9** · Dado la base del pgTAP, una fila en cada tabla del radar (como en `01-spec-RF-20.md` C10), una señal `nueva` y una
  posición `abierta` de `pruebaa`, una notificación `fallida` y una fila de `alertas_tv` de `pruebaa` · Cuando el pgTAP
  consulta como dueño, como lector, como el usuario sin fila (cada uno con `set local role authenticated` y su `sub` en
  `request.jwt.claims`) y como `anon` · Entonces:
  - **(a)** dueño y lector cuentan las mismas filas (≥ 1) en `senales`, `posiciones`, `notificaciones`, `jobs_runs`,
    `alertas_tv`, `parametros`, `journal`, `riesgo_abierto` y `riesgo_abierto_total`, y en `semaforo_alertas_tv(now())`;
  - **(b)** el usuario sin fila cuenta 0 en todas ellas, salvo `riesgo_abierto_total`, que le da su única fila con
    `posiciones_abiertas = 0`;
  - **(c)** `anon` recibe `42501` al leer `senales`, `posiciones`, `journal` y `riesgo_abierto`;
  - **(d)** lector y usuario sin fila reciben error y nada cambia en estas cuatro llamadas:
    `decidir_senal(<señal>, 'ejecutada', 2001.5, null)`,
    `cerrar_posicion(<posición>, 1990, 'manual', 0, 'https://ejemplo.invalid/c.png', null)`,
    `reintentar_notificacion(<la fallida>)` y `nueva_version_parametros('{"capital":{"base_usd":5000}}', 'Prueba', false)`;
    `anon` recibe `42501` en las cuatro;
  - **(e)** el dueño, con `role authenticated`, recibe `42501` en `update public.senales set estado = 'ejecutada'`, en
    `select public.tomar_notificacion(<id>)` y en `select public.guardar_explicacion(<señal>, '{}', null, false)`.

  Une RF-20 C9, C10 y C11, RF-25 C10, RF-26 C12 y C16, RF-27 C18, RF-29 C11, RF-33 C1, RF-35 C4 y C5, y RF-36 C8. Spec §6.1:
  los dos roles leen lo mismo y solo el dueño escribe, por RPC · **Integración:** permisos
  · **Verifica:** `supabase/tests/integracion_radar.test.sql` › «C9 · dueño y lector leen; sin fila y anon no; solo el dueño escribe por RPC»

*Estados: la cadena de la base (pgTAP)*
- **C10** · Dado la base del pgTAP · Cuando, en orden:
  1. el dueño llama `nueva_version_parametros('{"capital":{"base_usd":5000},"portafolio":{"riesgo_abierto_max_pct":3}}', 'Primera versión de prueba', false)`;
  2. `service_role` inserta en `eventos_webhook` la fila que deja `ingest` con el aviso P: `symbol = 'XAUUSD'`, `bar_time`
     y `payload` sin `k`;
  3. `service_role` inserta, como lo hace `detectar`, una señal `nueva` de `pruebaa` `largo` con ese `evento_id`,
     `entrada = 2000`, `stop = 1970`, `objetivo = 2060`, `pasos = 10`, `vence_en = now() + interval '1 day'` e
     `input_snapshot` = el aviso P sin `k`, y sus dos notificaciones `pendiente` `senal` (`email`, `pushover`) con
     `payload = {"senal_id": <señal>}`;
  4. `service_role` llama `marcar_notificacion(<email>, 'enviada', null)`;
  5. `service_role` llama `guardar_explicacion(<señal>, '{"linea_1":"a","linea_2":"b","linea_3":"c","linea_4":"d","linea_5":"e","incoherencias":[]}', <prompt 1>, false)`;
  6. el dueño llama `decidir_senal(<señal>, 'ejecutada', 2001.5, null)`;
  7. `service_role` inserta en `eventos_webhook` una vela posterior de `XAUUSD`, con `payload` = el aviso P con `s = 'ninguna'`,
     `c = 2010`, `hi = 2020`, `lo = 2005`, `ema50 = 1980` y otro `bar_time`;
  8. `service_role` llama `registrar_evaluacion_guardian(<posición>, current_date, 't15', 'cerrar', '{"dias":15,"r_flotante":0.2}')`;
  9. el dueño llama `cerrar_posicion(<posición>, 1990, 'manual', 1.5, 'https://ejemplo.invalid/c.png', null)`;
  10. el dueño llama otra vez `decidir_senal(<señal>, 'ejecutada', 2001.5, null)`.

  Entonces:
  - tras (1), `parametros` tiene 1 fila `vigente` y `riesgo_abierto_total` da `capital_usd = 5000` y `limite_pct = 3`;
  - tras (2), `jobs_runs` gana 1 fila `lanzar_detectar` `ok` y la cola de `pg_net` 1 pedido a `/functions/v1/detectar`;
  - tras (3), `jobs_runs` gana 2 filas `avisar_notificacion` `ok`, y la cola gana 2 pedidos con cabecera `X-Radar-Signature`;
  - tras (4), la `email` queda `enviada`, la cola gana 1 pedido a `/functions/v1/redactar` con cuerpo `{"senal_id": <señal>}`
    y `jobs_runs` gana 1 `lanzar_redactar` `ok`;
  - tras (5), la señal sigue `nueva`, con esa `explicacion`, `llm_rechazado = false` y sus `entrada`, `stop`, `objetivo` y
    `pasos` sin cambio;
  - tras (6), la señal queda `ejecutada` y hay 1 posición `abierta` con `entrada_real = 2001.5`, `stop_actual = 1970`,
    `objetivo = 2060` y `atr_entrada = 20`. `riesgo_abierto` tiene 1 fila con su `posicion_id` y `riesgo_usd` =
    (2001.5 − 1970) × 10 × 0.1 = 31.5, y `riesgo_abierto_total.posiciones_abiertas = 1`;
  - tras (7), `posiciones_guardian()` devuelve esa posición con `estrategia_id = 'E5'`, `timeframe = '1d'` y en `velas` un
    elemento con `close = 2010`, `high = 2020`, `low = 2005` y `ema50 = 1980`;
  - tras (8), `notificaciones` gana 2 filas `cerrar` `alta` `pendiente`. `tomar_notificacion` de una de ellas devuelve
    `datos -> 'evaluacion' ->> 'r_flotante' = '0.2'` y `datos -> 'activo' ->> 'nombre'` = el nombre de `pruebaa`;
  - tras (9), la posición queda `cerrada`, con `r_real` no nulo y `motivo_cierre = 'manual'`. `riesgo_abierto` no tiene
    filas, y `journal` trae para la señal `estado = 'ejecutada'`, su `posicion_id` y `r_real`, `resultado_usd`, `swap_usd`
    y `cerrada_en` iguales a los de `posiciones`;
  - (10) lanza error y sigue habiendo 1 sola posición de esa señal.

  Une RF-36 C4 con RF-33 C2, RF-21 con RF-22 C2 y C3, RF-23 C14 con RF-29 C2, RF-29 C5 con RF-27 C20, RF-27 C19, RF-23 con
  RF-25 C2 (S2) y C9, RF-21 y RF-30 con RF-24 C17, RF-24 C15 con RF-29 C4, y RF-26 C8 y C15 · **Integración:** estados
  · **Verifica:** `supabase/tests/integracion_radar.test.sql` › «C10 · del aviso al journal por las RPC reales»
- **C11** · Dado la base del pgTAP y tres señales de `pruebaa`, insertadas como `service_role`, cada una con su propio
  evento:
  - V: `nueva`, `vence_en = now() - interval '1 minute'`;
  - I: `nueva`, no vencida;
  - R: `rechazada` con `motivo_rechazo = 'cluster_lleno'`.

  Cuando `postgres` llama `vencer_senales()`, el dueño llama `decidir_senal(V, 'ejecutada', 2001.5, null)` y después
  `decidir_senal(I, 'ignorada', null, 'Llegué tarde a la ventana')` · Entonces:
  - V queda `vencida` y la decisión sobre V lanza un error que contiene `senal_vencida`;
  - I queda `ignorada`;
  - `journal` trae las tres con `estado` `vencida`, `ignorada` (`motivo = 'Llegué tarde a la ventana'`) y `rechazada`
    (`motivo = 'cluster_lleno'`), las tres con `posicion_id` nulo;
  - el dueño lee sin error las columnas que pide la pantalla:
    `select senal_id, senal_creada_en, activo_id, lado, estado, motivo, r_real, costo_total_usd, notas from public.journal`
    (`COLUMNAS_JOURNAL`, RF-34 C1) y `select cerrada_en, resultado_usd, dolar_observado, swap_usd from public.journal`
    (RF-34 C9).

  Spec §1.5 regla 7: toda señal queda en el journal con motivo. Une RF-25 C4, C7 y C14 con RF-26 C14 y C15 y RF-34 C1 y C9
  · **Integración:** estados
  · **Verifica:** `supabase/tests/integracion_radar.test.sql` › «C11 · vencida, ignorada y rechazada quedan en el journal con motivo»

*Documentos en la pantalla*
- **C12** · Dado una señal `nueva` de `eurusd` (`nombre = 'EUR/USD'`, `paso = 1`) `largo` con `entrada = 1.105`,
  `stop = 1.09`, `objetivo = 1.135`, `pasos = 1000` y 7 validaciones `ok` · Cuando se pinta `VistaTarjetaSenal` (RF-32) y se
  llama `plantillaSenal` de `scripts/n8n/plantillas.ts` (RF-29) con los mismos datos · Entonces:
  - la tarjeta trae «Entrada 1,105 (buy-stop)», «Stop 1,090» y «Objetivo 1,135»;
  - la segunda línea del `texto` de la plantilla es «Entrada 1,105 (buy-stop) · Stop 1,090 · Objetivo 1,135»;
  - con la Señal A de `01-spec-RF-32.md` §5, la tarjeta trae «Entrada 4.088,5 (buy-stop)», «Stop 4.021,0» y
    «Objetivo 4.223,5», y la plantilla, «Entrada 4.088,5 (buy-stop) · Stop 4.021,0 · Objetivo 4.223,5».

  Así, la pantalla y el aviso escriben los precios igual (`01-spec-RF-32.md` P3). Une RF-32 C5 y C19 con RF-29 C13
  · **Integración:** documentos
  · **Verifica:** `integracion.test.tsx` › «C12 · la tarjeta y el 🟢 escriben los precios igual»
- **C13** · Dado la Señal A de `01-spec-RF-32.md` §5 con `explicacion` = el objeto que `guardar_explicacion` recibe en C10
  (5) (`linea_1` «a» … `linea_5` «e», `incoherencias` `[]`) y `llm_rechazado = false` · Cuando se pinta
  `VistaTarjetaSenal` · Entonces:
  - la `<section aria-label="Explicación">` trae «a», «b», «c», «d» y «e» en ese orden y no trae «(buy-stop) ·»;
  - con `explicacion = null` y `llm_rechazado = true` (el rechazo de RF-27 C19), la sección trae las 4 líneas de
    `plantillaSenal` para la Señal A.

  Une RF-27 C19 y S3 con RF-32 C6 · **Integración:** documentos
  · **Verifica:** `integracion.test.tsx` › «C13 · la explicación que guarda redactar se ve en la tarjeta»

*El gate corre lo de todos los bloques*
- **C14** · Dado una carpeta temporal con `packages/x/package.json`, `supabase/functions/ingest/ingest.test.ts` y
  `scripts/n8n/notificar.test.mjs` (y otra igual sin `scripts/n8n`) · Cuando se llama `decidir('test', { raiz })` de
  `scripts/producto/gate-paso.mjs` · Entonces:
  - en la primera, `comandos` termina con `['pnpm','exec','vitest','run','--dir','scripts/n8n']`, después de los dos de
    RF-21 C16;
  - en la segunda, `comandos` es exactamente el de RF-21 C16;
  - una carpeta `scripts/n8n` con solo `plantillas.ts`, sin pruebas, no suma el comando;
  - `scripts/producto/gate-paso.check.mjs` (RF-21) sigue pasando sin cambios.

  Une RF-29 P6 y RF-31 con el gate de RF-21 S9 · **Integración:** estados
  · **Verifica:** `scripts/producto/gate-paso-n8n.check.mjs` › «C14 · el paso test suma scripts/n8n» (lo corre `pnpm test:hooks`)
- **C15** · Dado la rama con los bloques construidos · Cuando se corren los comandos · Entonces:
  - `node scripts/producto/supabase-validar.mjs` termina con código 0;
  - `ls supabase/migrations | cut -c1-4 | sort | uniq -d` no imprime nada. Ningún número de migración se repite: RF-33 y
    RF-35 traían los dos `0021` (`01-spec-RF-33.md` S11, `01-spec-RF-35.md` S1);
  - `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'` no imprime nada.

  **Integración:** estados
  · **Verifica:** esos tres comandos
- **C16** · Dado la rama con los bloques construidos · Cuando se corren los comandos · Entonces:
  - `pnpm exec vitest run --dir supabase/functions` termina con código 0, con `_shared/observabilidad.test.ts` (RF-37 C9)
    pasando sobre `ingest`, `ingest-pushover`, `detectar`, `guardian` y `redactar`;
  - `pnpm exec vitest run --dir scripts/n8n` termina con código 0;
  - `pnpm deno:check` termina con código 0 y su salida nombra `supabase/functions/redactar/index.ts` y los otros cuatro
    `index.ts`.

  Une RF-37 C9 y C10 con RF-27 (`01-spec-RF-37.md` P4) · **Integración:** estados
  · **Verifica:** esos tres comandos (si `deno` no alcanza el registro npm en la nube, el tercero queda NO VERIFICABLE y lo
  mide el CI)

Regla D: INT-1 no agrega mutaciones. La Regla D de «Ejecuté», «Ignoré», «Cerré», «Reintentar» y «Publicar versión» ya la
prueban RF-32 C8, RF-33 C17, RF-35 y RF-36. El mensaje canónico de cada pantalla ya lo prueban RF-32 C4, RF-33, RF-34 C5 y
C16, RF-35 C14 y RF-36 C16.

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):**
  - INT-1 no agrega migraciones ni cambia lo que la base escribe.
  - Al llegar a `dev`, las migraciones de la tanda y las Edge Functions se aplican en `iapro-dev` por `supabase-deploy.yml`.
    Eso lo hacen los bloques 1 a 7, no esta spec, y RF-39 sigue bloqueada.
  - Los tests usan la base y `fetch` simulados. El pgTAP corre solo en la base local, con `rollback`.
  - Ningún test toca `iapro-dev`, `iapro-qa`, prd, n8n, Resend, Pushover ni Claude (RT-08).
- **Riesgo de seguridad:**
  - C1 y C2 prueban que el `k` no llega a la base ni a la salida de tv-sim.
  - C9 prueba que solo el dueño escribe, por RPC, y que el usuario sin fila y `anon` no leen nada.
  - C8 prueba que la pantalla no decide por rol.
  - El filtro de IP de `ingest` detrás del gateway de Supabase solo se mide en vivo (`01-spec-RF-21.md` §6, S2): queda
    para los pendientes del PR.
- **Nivel esperado:**
  - **medio** para los archivos de INT-1. `supabase/functions/**` está en `riesgo.reglas_proyecto` (lo dice
    `01-spec-RF-23.md` §6), y `procesar.ts` y `redactar/index.ts` están en esa ruta.
  - Los tests, `supabase/tests/` y `scripts/producto/gate-paso.mjs` son bajo.
  - Lo subiría a **alto** tocar `supabase/migrations/**`, `supabase/functions/ingest/**`, `package.json` o
    `pnpm-lock.yaml` (fuera de alcance).
  - La tanda entera es **alta** (`supabase/migrations/**`, `supabase/functions/ingest/**`, `pine/**`, `package.json`): la
    mergea Sergio y nunca entra con auto-merge.
- **Riesgo · dos criterios de bloques que la tanda no puede cumplir.** Con todos los bloques en un mismo diff contra
  `origin/dev`, dos criterios de specs hermanas fallan aunque cada bloque esté bien (P6):
  - **RF-32 C21** pide que el diff no toque `apps/dashboard/package.json` ni `pnpm-lock.yaml`, y RF-37 (bloque 4) los
    modifica (Sentry);
  - **RF-34 C17** pide que el diff no toque `lib/formato.ts`, `lib/supabase/servidor.ts`, `components/ui` ni
    `apps/dashboard/package.json`, y los modifican RF-32, RF-35, RF-36 (`components/ui/textarea.tsx`) y RF-37.

  INT-1 no los puede cambiar (§3 NO). Si no se corrigen esas dos specs, el auditor ciego los marca FAIL.
- **S1 · `t` en milisegundos.** `ingest` exige `t` número en milisegundos UTC y lo guarda así en `payload` y como ISO en
  `bar_time` (RF-21 C5 y su §3 SÍ). El Pine lo manda así (`01-spec-RF-30.md` S3). Los ejemplos de RF-23 usan ISO-8601 (S1
  de esa spec). Para unir, `procesar.ts` acepta `t` número (milisegundos) además de texto ISO, y sus tests con ISO siguen
  pasando. Fuente: `01-spec-RF-21.md` §3 SÍ y C5; `01-spec-RF-30.md` S3 y C4.
- **S2 · La combinación sale del activo.**
  - El JSON del Pine tiene 13 campos fijos y ninguno dice la estrategia ni el timeframe (Spec §4.3 RF-30). TradingView no
    manda el nombre de la alerta (Spec §7.2: sin cabeceras propias). Por eso `ingest` guarda `alert_name = s`
    (`01-spec-RF-21.md` S1) y no `e5_xauusd_1d`, que es lo que espera `01-spec-RF-23.md` S2.
  - La Spec da la llave: «una alerta de estrategia por activo aprobado» (§7.2), y `combinaciones` «es la única tabla que el
    radar consulta» (§6.2). Para unir, `procesar.ts` busca el activo por `instrumento_vivo = sym` y toma la única
    combinación `activa` de ese activo.
  - De ella salen la estrategia, el timeframe y el `alert_name` del latido (`<estrategia>_<activo>_<tf>` en minúsculas,
    como RF-23 C16). Sin combinación activa, queda `combinacion_inactiva` (RF-23 C17).
  - Hoy hay a lo más una combinación activa por activo: oro 1d, EUR/USD 1d y BTC 4h (Spec §3.6). Qué hacer con dos activas
    del mismo activo es P1 (b).
  - Si el constructor no puede hacer este cambio sin romper un test de RF-23, lo deja `BLOQUEADO` en su informe (§3 NO).
- **S3 · `sym` es `syminfo.ticker`** (`XAUUSD`, sin `OANDA:`). Lo fijan `01-spec-RF-30.md` S3, `01-spec-RF-23.md` S2 y
  `01-spec-RF-24.md` S2. `ingest` lo guarda tal cual (`01-spec-RF-21.md` S7), así que el `OANDA:XAUUSD` de los ejemplos de
  RF-21 es solo un dato de prueba.
- **S4 · Textos de las páginas en C6:** son los que fija cada spec hermana para su estado vacío o su título, citados ahí.
  Si una página los cambió al construirse, manda su spec y el test de C6 se alinea a ella.
- **S5 · Métricas sin RF-28:** `/radar/metricas` se prueba con `metricas_mensuales` simulada (C6). En la base real, mientras
  RF-28 siga bloqueada, la vista no existe y la página muestra el mensaje canónico (`01-spec-RF-34.md` §6). Queda en los
  pendientes del PR.
- **S6 · Lo que solo se mide en vivo:**
  - la alerta real de TradingView contra `ingest` en `iapro-dev`, con `TV_SECRET` cargado;
  - `RD-notificar` en n8n-pruebas con Vault cargado;
  - el widget de TradingView y la pantalla Señales a 375 px.

  Van a los pendientes del PR para Sergio.
- **S7 · El redactor no tuvo Bash:** los `grep`, `ls` y `test -f` de C7, C8, C15 y C16 no se corrieron al escribirlos (los
  archivos aún no existen). El auditor los confirma tras construir. Los dos `grep -r` de C7 y C8 llevan `--exclude-dir=.fabrica`
  y solo recorren carpetas de `apps/dashboard/` (FA-137).

## 7. Preguntas abiertas
- P1 · **(a)** ¿Qué símbolo de TradingView lleva cada activo vigilado en `activos.instrumento_vivo`? Hoy ninguna fila lo
  tiene y nadie lo carga. Sin ese dato, `detectar` no reconoce el aviso, el guardián no encuentra sus velas y la pantalla no
  pinta el gráfico. Para oro y EUR/USD en OANDA serían `XAUUSD` y `EURUSD`; para BTC 4h depende del exchange (D-13).
  **(b)** Si algún día un activo tiene dos combinaciones activas, ¿cuál toma la alerta (S2)? · **Bloquea:** no (los tests
  usan datos inventados), pero el Flujo B no funciona en vivo sin (a) · **Se resuelve con:** Spec §6.2 `activos`, §7.2 y §15
  D-13; respuesta de Sergio en el issue.
- P2 · ¿Confirmas que la estrategia y el timeframe de un aviso salen del activo, porque hay «una alerta de estrategia por
  activo aprobado» (S2)? La otra opción es agregar un campo al JSON del Pine, y eso cambia RF-30 y la Spec · **Bloquea:**
  no · **Se resuelve con:** Spec §4.3 RF-30, §7.2; `01-spec-RF-21.md` P1, `01-spec-RF-38.md` P3.
- P3 · En una vela con señal, `hi` y `lo` son el tramo de la ruptura (`01-spec-RF-30.md` S1), pero el guardián los lee como
  el máximo y el mínimo de la vela (`01-spec-RF-24.md` S2). Si hay una posición abierta en ese mismo activo, el guardián
  puede no ver un stop tocado ese día. ¿Debe el aviso traer también el máximo y el mínimo de la vela? · **Bloquea:** no ·
  **Se resuelve con:** Spec §4.3 RF-30, §5.6 RN-32, §7.2.
- P4 · ¿Quién pasa una señal a `notificada` y cuándo (Spec §6.3 la nombra; ninguna RF la asigna)? Hoy queda `nueva` hasta que
  Sergio decide, y `decidir_senal` acepta las dos · **Bloquea:** no · **Se resuelve con:** Spec §4.2 Flujo B, §6.3;
  `01-spec-RF-20.md` P1.
- P5 · Después del magic link llegas siempre a `/backtest` (Tanda 1) y no hay enlace entre `/backtest` y `/radar`. ¿Quieres
  llegar a `/radar` (la pantalla de la ventana) o tener un enlace entre las dos consolas? · **Bloquea:** no · **Se resuelve
  con:** Spec §4.4 («entrada con magic link») y §3.2.
- P6 · Hay que reescribir RF-32 C21 y RF-34 C17 para que excluyan los archivos que cambian los otros bloques de la tanda
  (§6). ¿Lo hace el director en la fase specs, como en la Tanda 1? · **Bloquea:** no para INT-1, pero sin el cambio la
  auditoría de la tanda sale FALLA · **Se resuelve con:** `01-spec-RF-32.md` C21, `01-spec-RF-34.md` C17,
  `01-spec-RF-37.md` §4.
- P7 · El paso a `notificada` (P4), `estado_sistema()` y la Edge Function `semana` no tienen dueño, y RD-watchdog y
  RD-semana los necesitan (`01-spec-RF-31.md` P1, `01-spec-RF-35.md` P3). Mientras tanto, los Flujos A y E no se pueden
  probar de punta a punta. ¿Van a una RF de esta tanda o a un pedido aparte? · **Bloquea:** no · **Se resuelve con:**
  Spec §9.2, §4.2 Flujos A y E.

## 8. Fuera de la Spec
- De dónde sale `eventos_webhook.alert_name`: la Spec lo pone en el `UNIQUE` (§6.3, DE-05) y no dice su origen. La unión de
  S2 no lo cambia.
- Qué significan `hi` y `lo` del aviso (P3) y quién carga `activos.instrumento_vivo` (P1).
- Cómo se navega entre `/backtest` y `/radar`, y adónde lleva el magic link para IF-02 (P5).
- La comparación de la fórmula del riesgo abierto en SQL (RF-33) con la de `detectar` (RF-23 S6): C10 la fija con un caso
  (31,5 USD), pero no compara las dos implementaciones. Eso exige llamar TypeScript desde la base o al revés, y no es unir
  contratos (`01-spec-RF-33.md` §6).
