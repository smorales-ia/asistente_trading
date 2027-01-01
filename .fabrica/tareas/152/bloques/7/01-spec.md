# Spec · bloque 7/7 · integración (tarea 152)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «INT-1 · C1». -->

- **Bloque:** 7/7 · **RF:** INT-1 · **Base:** no

---

<!-- 01-spec-INT-1.md -->
# Spec · tarea 152 · INT-1 · Integración de la Tanda 3 (ajustes del radar)

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar) y lo transversal que lo alimenta (Edge Functions, Supabase, n8n) · **Tipo:**
  feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 7/7 «integración» · Tanda con llave `radar-tanda3-20261229`

## 1. Objetivo
Los bloques 1 a 6 ajustan por separado el radar que ya está en `dev`. INT-1 repite la punta a punta de la Tanda 2 con esos
ajustes dentro y arregla los choques entre specs que siguen vivos (Spec §4.7, último párrafo). Así queda probado que el
aviso llega a la señal, la señal pasa a `notificada`, se mueve el stop, se cierra (también como «No se llenó») y termina en
el journal, en las métricas del mes y en los avisos con los textos nuevos. Es para Sergio (`dueno`) y para un `lector`. La
base decide y la pantalla muestra.

## 2. Contexto (fuentes)
- **Spec §4.7**: tabla «Bloques», fila 7 (INT-1), y el párrafo final: «La integración (INT-1) repite la punta a punta de
  la Tanda 2 con los ajustes dentro y arregla los choques entre specs de INT-1 P6 que sigan vivos». Reglas: 0001–0022 no
  se editan; lo que ya cumple no se toca y sus pruebas siguen pasando.
- **Spec §4.6 bloque 10**: INT-1 · P1 (broker y símbolo; dos combinaciones activas no crean señal), P2, P3, P4 (paso a
  `notificada` dentro de `marcar_notificacion`), P5 (enlace del correo a `/radar` y enlace entre consolas), P6 (choques:
  migración 0021, `grafico-tradingview.tsx`, función repetida en `lib/formato.ts`), P7. **§4.6 bloque 9**: RF-39 · P2
  («RF-23, RF-24, RF-27 y `semana` fijan su sección en `supabase/config.toml` con `verify_jwt = false` […]; INT-1 lo prueba
  en vivo»). **§4.6 «Para todas las RF»** (Activos, Lector). **§4.6 bloques 1, 3–5 y 8** en lo que unen abajo.
- **Spec §5.7 RN-46** · **§6.3** (`senales.estado` con `notificada` y `cancelada`; `motivo_cierre` con `no_llenada`;
  `metricas_mensuales`) · **§6.4** (RPC) · **§8.3** (formatos 🟢 y 🟠; pantallas) · **§8.1** (mensaje canónico, Regla D) ·
  **§1.5** reglas 7, 8 y 10 · **RT-08**.
- **Base de la punta a punta:** `.fabrica/tareas/132/01-spec-INT-1.md` (Tanda 2) y sus pruebas, que siguen en `dev`:
  `supabase/functions/_integracion/flujo-senal.test.ts`, `supabase/tests/integracion_radar.test.sql`,
  `apps/dashboard/app/radar/integracion.test.tsx` y `apps/dashboard/app/backtest/integracion.test.tsx`.
- **Specs de la tanda (las 15, leídas):** `01-spec-RF-20.md`, `-RF-26`, `-RF-21`, `-RF-23`, `-RF-24`, `-RF-29`, `-RF-31`,
  `-RF-37`, `-RF-28`, `-RF-30`, `-RF-27`, `-RF-32`, `-RF-33`, `-RF-34`, `-RF-36` de esta carpeta. Ninguna está bloqueada.
  Grep `→ #152 · INT-1`: ninguna línea; lo que dejan a INT-1 sale de Grep `INT-1` en ellas:
  - `01-spec-RF-29.md` S3 y P1 · `01-spec-RF-24.md` P3: la clave del precio que propone el guardián.
  - `01-spec-RF-20.md` §6 y P1 · `01-spec-RF-23.md` §6 «Orden de despliegue»: columnas espejo de `activos` que lee `detectar`.
  - `01-spec-RF-29.md` S2 · `01-spec-RF-32.md` S1 · `01-spec-RF-34.md` S1 · `01-spec-RF-37.md` S3: columnas que crea un
    bloque y lee otro.
  - `01-spec-RF-26.md` P2 · `01-spec-RF-24.md` S1 · `01-spec-RF-29.md` S1 · `01-spec-RF-28.md` S1 · `01-spec-RF-36.md` S1:
    números de migración (RF-24 y RF-29 se anotan los dos `0025`).
  - `01-spec-RF-32.md` P2 y §6: el literal «ORO» que RF-29 cambia en `tarjeta-senal.test.tsx`.
  - `01-spec-RF-27.md` §6 y S1: `verify_jwt = false` en vivo.
- **Premisa medida (FA-48), código de `dev`:**
  - `supabase/config.toml:402-408` solo trae `[functions.ingest]` e `[functions.ingest-pushover]`. Hay cinco Edge Functions
    con `index.ts` (`detectar`, `guardian`, `ingest`, `ingest-pushover`, `redactar`) y RF-31 suma `semana`. `detectar`
    valida la clave ella misma (`supabase/functions/detectar/index.ts:91`, `compararSecreto`).
  - **Choque vivo · `[functions.detectar]`:** RF-39 · P2 lo da a RF-23, pero `01-spec-RF-23.md` §3 NO excluye
    `supabase/config.toml` y `01-spec-RF-27.md` §3 NO lo deja a RF-23. Nadie lo construye.
  - **Choque vivo · clave del precio del 🟠:** `01-spec-RF-24.md` guarda `datos.stop_propuesto` (C7, C14) y
    `01-spec-RF-29.md` hace que la plantilla lea `stop_nuevo` (S3, C9). Hoy `plantillaCerrar` no lee ninguna de las dos
    (`scripts/n8n/plantillas.ts:180-191`).
  - **Choque vivo · migraciones:** las specs piden `0023` (RF-20), `0024` (RF-26), `0025` (RF-24 y RF-29), `0029` (RF-28) y
    `0030` (RF-36). `scripts/producto/supabase-validar.mjs` exige números correlativos; hoy la última es `0022`.
  - INT-1 P6 de la Tanda 2: la migración 0021 ya no choca (`0020_radar_riesgo_abierto.sql`, `0021_radar_sistema.sql`);
    `horaDeNuevaYork` está una sola vez (`apps/dashboard/lib/formato.ts:62`); el gráfico lo unifica RF-32 (C7).
  - Las 9 entradas de `packages/backtest/config/instruments.yaml` traen `clase` en {`indice`, `oro`, `forex`, `cripto`,
    `plata`} y `stop_tope_pct` nulo solo en `btcusdt` y `ethusdt` (cripto), que es lo que `detectar` acepta según
    `01-spec-RF-23.md` §3.
- Skills: `spec-factory` §Tanda (cuatro clases), `plataforma-datos` (RPC, RLS, pgTAP en base local, mocks),
  `plataforma-automatizacion` (n8n solo transporta; `prd/` derivado), `stack-app` (tests co-ubicados) y `reglas-proyecto`
  (cero lógica de negocio en la UI, mensaje canónico, Regla D).
- Pedido: sin adjuntos. Respuestas del issue: las de la Spec §4.6, una por una (issue.md §Respuestas).

## 3. Alcance
**SÍ**
- **Contrato de datos `instruments.yaml` → `activos` → `detectar`:** lo que `pnpm backtest subir` copia (RF-20) es lo que
  `detectar` acepta sin fallar en cerrado (RF-23).
- **Aviso de punta a punta con los ajustes:** aviso del Pine → `ingest` → `detectar` deja la señal **y** el latido; la cola
  arma el 🟢 con el activo corto y la unidad del paso. También para BTC 4h (vence a las 21:40 de Chile).
- **🟠 del guardián hasta su texto:** lo que `guardian` guarda (RF-24) se lee en la plantilla (RF-29): «MOVER STOP», el
  precio de BE y «financiación estimada». Si al llegar a este bloque la plantilla no lee `stop_propuesto`, INT-1 cambia
  solo esa clave en `plantillaCerrar`, su test y la copia de `RD-notificar` (S2).
- **Correo semanal de punta a punta:** la respuesta de la Edge Function `semana` (RF-31) pasa por el armado de `RD-semana` y
  la plantilla con «caída» (RF-29).
- **La cadena de la base (pgTAP)** con las RPC reales y su fila de `jobs_runs` donde la hay: señal `nueva` → aviso enviado →
  `notificada` → `ejecutada` → `mover_stop` a favor y en contra → 🟠 de BE → cerrada → journal; otra señal cerrada con
  `no_llenada` → `cancelada`, fuera del CSV y de las métricas; `refrescar_metricas()` con el capital de la versión 1 de
  `parametros` que carga la `0023`.
- **Permisos** de las RPC y la vista nuevas para dueño, lector, usuario sin fila y `anon`, y de las Server Actions nuevas.
- **Pantallas:** del enlace del correo a `/radar`, enlace entre consolas, Posiciones con `broker` y financiación estimada a
  la vez, y la tarjeta, el 🟢, Métricas y el informe mensual diciendo lo mismo.
- **Choques que se arreglan aquí:** `[functions.detectar]` con `verify_jwt = false` en `supabase/config.toml` (RF-39 · P2,
  sin dueño en la tanda); la clave `stop_propuesto` (arriba); las migraciones de la tanda con número único y correlativo.
- **Lo que ya cumplía sigue:** las cuatro pruebas de integración de la Tanda 2 y la suite completa pasan con todo junto.

**NO**
- Rehacer un bloque, cambiar un criterio de otra spec o reescribir sus tests, salvo el dato `stop_nuevo` de RF-29 C9 si el
  choque sigue vivo (S2). Lo que no se pueda unir sin romper un test de bloque queda `BLOQUEADO: …` en el informe del
  constructor.
- Renombrar migraciones o pgTAP que construyó un bloque: los renumera el constructor de ese bloque según su S1 (C15 solo
  verifica).
- Cualquier migración nueva, RPC o vista: INT-1 no cambia el esquema.
- El texto propio del 🟠 y de la pantalla para la propuesta de trailing (`accion = 'mover_stop_trail'`): falta en la Spec (P1).
- `estado_sistema()` y «un problema una sola vez al día» (RF-35, fuera de la tanda · Spec §4.7 «Fuera»; `01-spec-RF-31.md`
  P1): va a los pendientes del PR.
- Probar en vivo `verify_jwt = false`, el filtro de IP o `RD-notificar` contra `iapro-dev` o n8n-pruebas, llamar a Claude,
  Resend o Pushover, o escribir en un proyecto remoto (RT-08): van a los pendientes del PR (§6).
- Escalar la vara de RN-46 por la raíz de las operaciones, frenar `detectar` con una pausa propuesta (issue §Respuestas;
  §4.6 RF-28).
- Dependencias nuevas, `package.json`, `pnpm-lock.yaml`, `.github/**`, `docs/**`, `packages/backtest/config/**`, `pine/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/functions/_integracion/flujo-ajustes.test.ts` | crear | Vitest de C1–C5 (base, `fetch` y servicios simulados) |
| `supabase/tests/integracion_radar_ajustes.test.sql` | crear | pgTAP de C6–C9 (base local, `begin … rollback`) |
| `apps/dashboard/app/radar/integracion-ajustes.test.tsx` | crear | Vitest de C10–C13 |
| `supabase/config.toml` | modificar | solo agrega `[functions.detectar]` con `verify_jwt = false` y su comentario (C14) |
| `scripts/n8n/plantillas.ts` | modificar | solo si el choque sigue vivo: `plantillaCerrar` lee `evaluacion.stop_propuesto` en vez de `stop_nuevo` (C4) |
| `scripts/n8n/plantillas.test.ts` | modificar | solo si cambia `plantillas.ts`: el dato `stop_nuevo` del caso de RF-29 C9 pasa a `stop_propuesto` |
| `n8n/workflows/pruebas/RD-notificar.json` | modificar | solo si cambia `plantillas.ts`: tramo `<rd-plantillas>` = transpilación nueva |
| `n8n/workflows/prd/RD-notificar.json` | modificar | solo si cambia `plantillas.ts`: regenerado con `node scripts/n8n/derivar-prd.mjs`, parte de la vigente en `origin/dev` |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 si se toca `n8n/workflows/prd/RD-notificar.json`, parte de la vigente en `dev` y solo
cambia el tramo `<rd-plantillas>`.

**Del cambio.** Convenciones:
- **Mensaje canónico:** «No pudimos completar la acción. Intenta nuevamente en unos segundos.» (`CANONICO`).
- **Datos inventados.** `globalThis.fetch` lanza «red prohibida en tests» (RT-08); ningún criterio envía un aviso real.
  Fechas comparadas como instantes. Los casos se llaman «INT-1 T3 · Cn · …», para no confundirlos con los de la Tanda 2.
- **Vitest de `supabase/functions/_integracion/`:** corre con `pnpm exec vitest run --dir supabase/functions`. La base
  simulada de `procesarEvento` es la de `flujo-senal.test.ts` (Tanda 2 INT-1 C1: combinación E5 · `xauusd` · `1d`
  `activa`, sin posiciones), con la fila `activos.xauusd` = `{ nombre: 'Oro (XAU/USD)', paso: 0.1, instrumento_vivo:
  'XAUUSD', clase: 'oro', stop_tope_pct: 2.5, paso_unidad: 'oz' }` más los campos que ya trae. «Aviso P» = el de ese
  archivo (13 campos, `sym` `XAUUSD`, `t` `1772575200000`, `k` `k-prueba-123`).
- **pgTAP:** `pnpm supabase test db` en la base local con todas las migraciones (incluida la versión 1 de `parametros` de
  la `0023`, que este archivo **no** borra), dentro de `begin … rollback`. En la nube no hay Docker: queda NO VERIFICABLE
  en la sesión y lo mide el job `pgtap` de `supabase-test.yml` en el PR. Vault y usuarios como en
  `integracion_radar.test.sql`: dueño, lector y un usuario sin fila (correos `@ejemplo.invalid`). Como `postgres` se
  insertan el activo `pruebaa` (`valor_por_paso 0.1`, `margen_pct 5`, `instrumento_vivo 'PRUEBAA'`, `clase 'oro'`,
  `stop_tope_pct 2.5`, `paso_unidad 'oz'`, `spread_costo 0.3`, unidad del costo `'usd'`, `tasa_largo` y `tasa_corto`
  3.65, fuera de todo clúster) y su combinación E5 · `pruebaa` · `1d` `activa` con `decidido_en` = inicio del mes de hace
  dos meses, sin fila de diseño en `backtests_ids`.
- **Vitest del dashboard:** convenciones de `apps/dashboard/app/radar/integracion.test.tsx` (`vi.mock` de
  `lib/supabase/servidor.ts`, `@supabase/ssr`, `next/cache`, `next/headers`, `next/navigation`; `redirect(r)` lanza
  `NEXT_REDIRECT:<r>`). Corre con `pnpm --filter dashboard test`.

*Estados y documentos de punta a punta (Edge Functions · `supabase/functions/_integracion/flujo-ajustes.test.ts`)*
- **C1** · Dado las 9 entradas de `packages/backtest/config/instruments.yaml` leídas con `leerConfiguracion()`
  (`packages/backtest/src/config.ts`) · Cuando el test recorre cada una · Entonces su `clase` está en {`indice`, `oro`,
  `plata`, `forex`, `cripto`}, su `stop_tope_pct` es un número > 0 o es nulo solo si la clase es `cripto`, y su
  `paso_unidad` es un texto no vacío; y `xauusd` trae (`oro`, 2.5, `oz`) y `btcusdt` (`cripto`, nulo, `BTC`), los valores de
  la fila simulada de C2 y C3. Une RF-20 C8 (lo que copia `subir`) con RF-23 C9 y C10 (lo que acepta `detectar`)
  · **Integración:** estados
  · **Verifica:** `flujo-ajustes.test.ts` › «INT-1 T3 · C1 · lo que subir copia es lo que detectar acepta»
- **C2** · Dado `crearIngest({ secreto: 'k-prueba-123', insertar })` y la base simulada · Cuando se envía el aviso P desde
  `x-forwarded-for: 52.89.214.238` y la fila guardada se entrega a `procesarEvento` · Entonces `ingest` responde 200 con
  `alert_name = 'largo'` y `symbol = 'XAUUSD'`; `procesarEvento` hace un insert en `senales` (`estado 'nueva'`, `entrada`
  2002, `stop` 1972, `objetivo` 2062, `pasos` 16, `vence_en` 2026-03-04T22:00:00Z), dos en `notificaciones` y
  **exactamente un** upsert en `alertas_tv` con `activo_id 'xauusd'`, `alert_name 'e5_xauusd_1d'` y `ultimo_latido`
  2026-03-03T22:00:00Z; `jobs_runs` cierra `ok`; nada de lo que recibió la base contiene `k-prueba-123`. Une RF-21 C1 con
  RF-23 C4 y C8 · **Integración:** estados
  · **Verifica:** `flujo-ajustes.test.ts` › «INT-1 T3 · C2 · el aviso deja la señal y el latido»
- **C3** · Dado la señal que insertó `procesarEvento` en C2 · Cuando se arma la salida de `tomar_notificacion` con la forma
  de RF-29 C4 (`tipo 'senal'`, `datos.activo = { nombre: 'Oro (XAU/USD)', paso: 0.1, unidad: 'oz' }`) y se llama
  `renderizar` · Entonces las líneas del `texto` son «🟢 SEÑAL · ORO · largo», «Entrada 2.002,0 (buy-stop) · Stop 1.972,0 ·
  Objetivo 2.062,0», una que empieza con «Tamaño 16 pasos (1,6 oz)» y una que empieza con «Validaciones: ». Además, con la
  base de RF-23 C11 (activo `btcusdt`, combinación E5 · `btcusdt` · `4h`, aviso `sym 'BTCUSDT'`, `t` 1768435200000), la señal
  trae `vence_en` 2026-01-15T00:40:00Z y su 🟢, con `datos.activo = { nombre: 'Bitcoin (spot, solo largos)', paso: 0.001,
  unidad: 'BTC' }`, empieza con «🟢 SEÑAL · BITCOIN · largo». Une RF-23 C4 y C11 con RF-29 C4 y C7
  · **Integración:** documentos
  · **Verifica:** `flujo-ajustes.test.ts` › «INT-1 T3 · C3 · la señal arma el 🟢 con el activo corto y la unidad»
- **C4** · Dado `correrGuardian` (`supabase/functions/guardian/guardian.ts`) con la fila de `01-spec-RF-24.md` C7 (`be_1r`,
  costos de oro) y la hora `2026-03-04T22:10:00Z` · Cuando el test toma lo que recibió `registrarEvaluacion` (`regla`,
  `accion`, `datos`), arma la salida de `tomar_notificacion` de una fila `tipo 'cerrar'` con ese `payload` (`accion`,
  `regla`, `dias` = `datos.dias`) y `datos = { posicion: { lado: 'largo', abierta_en: '2026-03-02T21:30:00Z' }, activo: {
  nombre: 'Oro (XAU/USD)' }, evaluacion: <ese datos> }`, y llama `renderizar` · Entonces la línea 1 empieza con «🟠 MOVER
  STOP · ORO · día », la línea 3 contiene «financiación estimada » y termina con «Acción: mover el stop a BE (100,62) en tu
  ventana», y ninguna línea contiene «CERRAR». Además `grep -c "stop_nuevo" scripts/n8n/plantillas.ts` imprime `0` y
  `grep -c "stop_propuesto" scripts/n8n/plantillas.ts` imprime `1` o más. Une RF-24 C7 y C14 con RF-29 C8 y C9 (S2)
  · **Integración:** documentos
  · **Verifica:** `flujo-ajustes.test.ts` › «INT-1 T3 · C4 · el BE que guarda el guardián llega al 🟠» y esos dos `grep`
- **C5** · Dado `manejarPeticion` de `supabase/functions/semana/semana.ts` con el doble y los datos de `01-spec-RF-31.md`
  C4 (`ahora` 2026-12-27T22:30:00Z) · Cuando su respuesta JSON se pasa como `parametrosSemana` a `armarNotificacionSemana({
  ahora, eventos: [], parametrosSemana, posicionesAbiertas: [], alertas: [] })` de `scripts/n8n/semana.mjs`, y su
  `payload` a `plantillaSemana` · Entonces `payload.lunes` es `'2026-12-28'`, igual a `semana` de la respuesta y de la fila
  que recibió `guardarSemana`; la línea 2 del `texto` es exactamente «Escalón de riesgo 0,50 % · caída 8,7 %» y el `texto`
  no contiene `drawdown`. Une RF-31 C4 con RF-29 C11 y el armado de `RD-semana` · **Integración:** documentos
  · **Verifica:** `flujo-ajustes.test.ts` › «INT-1 T3 · C5 · la foto de semana llega al correo con la caída»

*Estados y permisos de la base (pgTAP · `supabase/tests/integracion_radar_ajustes.test.sql`)*
- **C6** · Dado la base del pgTAP · Cuando, en orden: (1) `service_role` inserta en `eventos_webhook` el aviso P con
  `symbol 'PRUEBAA'`; (2) inserta, como `detectar`, la señal S1 `nueva` `largo` de `pruebaa` (`entrada` 2000, `stop` 1970,
  `objetivo` 2060, `pasos` 10, `vence_en` = `now() + interval '1 day'`) con sus dos notificaciones `senal` `pendiente`;
  (3) llama `tomar_notificacion(<email de S1>)`; (4) llama `marcar_notificacion(<email>, 'enviada', null)` y luego la de
  `pushover`; (5) el dueño llama `decidir_senal(S1, 'ejecutada', 2001.5, null)`; (6) el dueño llama `mover_stop(<P1>,
  1985)`; (7) `mover_stop(<P1>, 1975)`; (8) `service_role` llama `registrar_evaluacion_guardian(<P1>, current_date, 'be',
  'mover_stop_be', '{"dias":3,"r_flotante":1,"stop_propuesto":2002.1,"financiacion_usd":0.4,"financiacion_r":0.13}')`; (9)
  el dueño llama `cerrar_posicion(<P1>, 2010, 'manual', 1.5, 'https://ejemplo.invalid/c.png', null)` · Entonces:
  - tras (1), `jobs_runs` gana 1 fila `lanzar_detectar` `ok`; tras (2), 2 filas `avisar_notificacion` `ok`;
  - tras (3), `datos -> 'activo' ->> 'unidad'` es `oz`;
  - tras (4), S1 queda `notificada` (sigue así tras la segunda marca), la cola de `pg_net` gana 1 pedido a
    `/functions/v1/redactar` y `jobs_runs` 1 fila `lanzar_redactar` `ok`;
  - tras (5), S1 queda `ejecutada` y hay 1 posición P1 `abierta` con `stop_actual = 1970`;
  - tras (6), P1 tiene `stop_actual = 1985` y `desviacion = false`, y `riesgo_abierto.riesgo_usd` de P1 es 16.5
    ((2001,5 − 1985) × 10 × 0,1);
  - tras (7), no hay error, P1 sigue con `stop_actual = 1985` y queda `desviacion = true`, `motivo_desviacion =
    'stop_en_contra'`; `riesgo_usd` sigue 16.5;
  - tras (8), `notificaciones` gana 2 filas `cerrar` `alta` `pendiente`, y `tomar_notificacion` de una trae
    `datos -> 'evaluacion' ->> 'stop_propuesto' = '2002.1'` y `->> 'financiacion_r' = '0.13'`;
  - tras (9), P1 queda `cerrada` con `motivo_cierre 'manual'`, `riesgo_abierto` no tiene filas de P1, y `journal` trae S1
    con `estado 'ejecutada'`, su `posicion_id` y `r_real` no nulo.

  Une RF-29 C1 y C4 con RF-27 (trigger de `redactar`) y RF-25 (`decidir_senal` acepta `notificada`), RF-26 C4 y C6 con
  RF-33 (riesgo con el stop actual), RF-24 C13 y C14 con RF-29 C4, y RF-26 con la vista `journal` · **Integración:** estados
  · **Verifica:** `integracion_radar_ajustes.test.sql` › «INT-1 T3 · C6 · de nueva a notificada, mover stop y cierre»
- **C7** · Dado la base del pgTAP y la señal S2 de `pruebaa` llevada como en C6 (1)–(5) hasta `ejecutada` con su posición
  P2 `abierta` · Cuando el dueño llama `cerrar_posicion(<P2>, null, 'no_llenada', null, null, null)` · Entonces P2 queda
  `cerrada` con `motivo_cierre 'no_llenada'` y `resultado_usd` nulo; S2 queda `cancelada`; `journal` trae S2 con `estado
  'cancelada'`; y la consulta del CSV del contador (RF-34 C2), `select cerrada_en, activo_id, resultado_usd,
  dolar_observado, resultado_clp, swap_usd from public.journal where cerrada_en is not null and motivo_cierre <>
  'no_llenada'`, leída como dueño, no trae ninguna fila de P2 y sí trae la de P1 de C6. Une RF-26 C10 y C12 con RF-34 C2
  · **Integración:** estados
  · **Verifica:** `integracion_radar_ajustes.test.sql` › «INT-1 T3 · C7 · la orden no llenada cancela la señal y no va al CSV»
- **C8** · Dado P1 y P2 de C6 y C7 y cuatro posiciones más de la misma combinación insertadas como `postgres` (cada una con
  su señal `ejecutada`, `cerrada`, `resultado_usd` −100, −100, −50 y −50), y `cerrada_en` de las seis movido por `postgres`
  a los días 10 a 15 del mes anterior (S4) · Cuando `postgres` llama `select public.refrescar_metricas()` · Entonces
  `metricas_mensuales` trae la fila (esa combinación, primer día del mes anterior) con `operaciones = 5`,
  `operaciones_cerradas_total = 5` (P2 no cuenta), `estado_caida = 'medida'`, `drawdown_max_pct` igual a
  `public.caida_maxima_pct(<los 5 resultado_usd ordenados por cerrada_en, id>, <capital>)`, donde `<capital>` es
  `(contenido #>> '{capital,base_usd}')::numeric` de `parametros` versión 1 y vale 5000, `drawdown_diseno_pct` nulo y
  `propuesta_pausa = false`; `jobs_runs` gana 1 fila `refrescar_metricas` `ok`; y el dueño lee sin error
  `select <las 16 columnas de COLUMNAS_METRICAS de 01-spec-RF-34.md C3> from public.metricas_mensuales`. Une RF-20 C4 con
  RF-28 C10 y C15, RF-26 con RF-28 C4 y RF-28 C3 con RF-34 C3 · **Integración:** estados
  · **Verifica:** `integracion_radar_ajustes.test.sql` › «INT-1 T3 · C8 · las métricas del mes usan la versión 1 y dejan fuera la no llenada»
- **C9** · Dado la base de C6 con una tercera señal S3 llevada a `ejecutada` y su posición P3 `abierta` (`stop_actual`
  1970), y la fila de C8 en `metricas_mensuales` · Cuando el lector, el usuario sin fila (cada uno con `set local role
  authenticated` y su `sub`) y `anon` llaman `mover_stop(<P3>, 1985)`, `cerrar_posicion(<P3>, null, 'no_llenada', null,
  null, null)`, `nueva_version_parametros('{"capital":{"base_usd":5000}}', 'Prueba', false)` y `refrescar_metricas()`, y
  cada uno lee `metricas_mensuales` · Entonces las cuatro llamadas fallan en los tres (`42501` en `anon`, error en los
  otros), P3 sigue `abierta` con `stop_actual 1970` y `desviacion false`, S3 sigue `ejecutada` y `parametros` no gana filas;
  el dueño también recibe `42501` en `refrescar_metricas()`, en `update public.posiciones set stop_actual = 1` y en
  `insert into public.parametros (…)`; dueño y lector cuentan las mismas filas (≥ 1) en `metricas_mensuales`, el usuario
  sin fila 0, y `anon` recibe `42501`. Une RF-26 C9 y C13, RF-28 C13, C14 y C16, RF-36 C1 y C5 con la Tanda 2 INT-1 C9
  · **Integración:** permisos
  · **Verifica:** `integracion_radar_ajustes.test.sql` › «INT-1 T3 · C9 · solo el dueño escribe; métricas para dueño y lector»

*Pantallas (`apps/dashboard/app/radar/integracion-ajustes.test.tsx`)*
- **C10** · Dado `exchangeCodeForSession` simulado sin error · Cuando llega `GET https://ejemplo.invalid/auth/confirmar?code=abc`
  y, con sesión y lecturas vacías, se pinta `renderToStaticMarkup(await Layout({ children: await Page() }))` de `/radar` y
  el de `/backtest` · Entonces la respuesta es 307 con `location` que termina en `/radar`; el HTML de `/radar` trae el
  `<nav aria-label="Dashboard del Radar">` con sus 6 enlaces y, fuera de él, `<a href="/backtest">` con «Consola de
  Backtest»; y el de `/backtest` trae, fuera de su `<nav aria-label="Consola de Backtest">`, `<a href="/radar">` con
  «Dashboard del Radar». Une RF-32 C11, C12 y C13 con la Tanda 2 INT-1 C6 · **Integración:** navegación
  · **Verifica:** `integracion-ajustes.test.tsx` › «INT-1 T3 · C10 · del correo a /radar y de una consola a la otra»
- **C11** · Dado `leerPosiciones()` con un cliente doble que responde `riesgo_abierto` con una fila (`posicion_id 'a'`,
  `activo_id 'btcusdt'`, `instrumento_vivo 'BTCUSDT'`, `timeframe '4h'`, `ultima_regla 'be'`, `ultimo_dia '2026-03-17'`),
  `riesgo_abierto_total` con la fila de la Tanda 2, `activos` con `[{ id: 'btcusdt', broker: 'BINANCE' }]` y
  `evaluaciones_guardian` con `[{ posicion_id: 'a', dia: '2026-03-17', datos: { financiacion_r: 0.17 } }]`, y
  `./grafico-tradingview` simulado · Cuando se pinta `/radar/posiciones` · Entonces la fila trae `broker 'BINANCE'` y
  `financiacion_r 0.17` a la vez; el HTML trae el encabezado «Financiación estimada (R)», la celda «0,17R», «Mover el stop a
  breakeven (BE) · 17-03-2026», los `<summary>` «Mover stop» y «Cerré», y el gráfico se llamó con `simbolo 'BTCUSDT'`,
  `broker 'BINANCE'` y `timeframe '4h'`. Une RF-32 C10 con RF-33 C1, C3, C4 y C5 (los dos cambian los mismos archivos)
  · **Integración:** navegación
  · **Verifica:** `integracion-ajustes.test.tsx` › «INT-1 T3 · C11 · Posiciones con broker y financiación estimada»
- **C12** · Dado un `rpc` que responde `{ data: null, error: { message: 'permission denied for function', code: '42501' } }`
  (el lector) · Cuando se llaman `moverStop` con `posicion_id` válido y `nuevo_stop '1985'`, `cerrarPosicion` con `motivo
  'no_llenada'` sin precio ni swap, y `publicarVersion` con borrador y motivo válidos · Entonces los tres devuelven
  `{ estado: 'error', mensaje: CANONICO }`, sin `42501` ni `permission`, y `revalidatePath` no se llama; con `rpc` que
  responde `{ data: null, error: { message: 'una_vez_al_mes: ya hay una versión', code: 'P0001' } }`, `publicarVersion`
  devuelve «Ya publicaste una versión este mes. Si es una emergencia, marca Emergencia y escribe el motivo.». Además, el
  comando `grep -rnE "es_dueno|es_lector|rol ?===|['\"]dueno['\"]|['\"]lector['\"]|stop_actual *[<>]" apps/dashboard/app/radar apps/dashboard/components/radar apps/dashboard/lib/radar --include='*.ts' --include='*.tsx' --exclude='*.test.ts' --exclude='*.test.tsx'`
  no imprime nada. Une RF-33 C7, C10 y C13 y RF-36 C8 con §4.6 «Lector» y la Tanda 2 INT-1 C8 · **Integración:** permisos
  · **Verifica:** `integracion-ajustes.test.tsx` › «INT-1 T3 · C12 · el lector recibe el canónico; la pantalla no decide» y ese `grep`
- **C13** · Dado la Señal A de `01-spec-RF-32.md` §5 con el activo ORO (`paso_unidad 'oz'`, `broker 'OANDA'`), y las filas
  F1–F5 de `01-spec-RF-34.md` C5 · Cuando se pinta `VistaTarjetaSenal` y se llama `plantillaSenal` con los mismos datos, y
  para cada fila se llaman `textoPropuesta(fila)` (`lib/radar/metricas.ts`) y `plantillaInforme({ mes: '2026-11',
  narrativa: null, metricas: [fila] })` (`scripts/n8n/plantillas.ts`) · Entonces el `<h2>` de la tarjeta es igual a la
  línea 1 del 🟢 («🟢 SEÑAL · ORO · largo»), la tarjeta contiene «Tamaño 6 pasos (0,6 oz)» y la línea 3 del 🟢 empieza con
  eso, y los precios de la tarjeta son los de la línea 2; y para cada fila el `texto` del informe contiene «Sin narrativa
  este mes.» y contiene `textoPropuesta(fila)` (F1: «Pausa propuesta: Caída 7,0 % sobre el umbral de 6,8 %»; F2: «Sin
  propuesta de pausa: caída sin datos»; F3: «Sin propuesta de pausa: caída insuficiente (3 operaciones cerradas)»; F4:
  «Sin propuesta de pausa: falta la corrida de diseño de referencia»). Une RF-29 C7 con RF-32 C1–C3, y RF-28 C22 y C23 con
  RF-34 C4 · **Integración:** documentos
  · **Verifica:** `integracion-ajustes.test.tsx` › «INT-1 T3 · C13 · la pantalla y los correos dicen lo mismo»

*Choques que se arreglan y lo que ya cumplía (comandos)*
- **C14** · Dado `supabase/config.toml` · Cuando se corren `grep -c '^\[functions\.' supabase/config.toml` y, por cada `f`
  en `detectar guardian ingest ingest-pushover redactar semana`, `grep -A1 "^\[functions\.$f\]" supabase/config.toml | grep -c 'verify_jwt = false'`
  · Entonces el primero imprime `6` y cada uno de los otros seis imprime `1`; y
  `ls -d supabase/functions/*/index.ts | wc -l` imprime `6` (una sección por Edge Function). Une RF-24 C16, RF-27 C4 y
  RF-31 C7 con §4.6 RF-39 · P2 (`detectar`, sin dueño en la tanda, S3)
  · **Verifica:** esos comandos, con esa salida
- **C15** · Dado la rama con los seis bloques construidos · Cuando se corren `node scripts/producto/supabase-validar.mjs`,
  `ls supabase/migrations | cut -c1-4 | sort | uniq -d`,
  `ls supabase/migrations | grep -cE '^00(2[3-9]|[3-9][0-9])_'`,
  `ls supabase/migrations | grep -cE '^002[3-8]_radar_(esquema_ajustes|mover_stop_no_llenada|guardian_ajustes|notificaciones_ajustes|metricas_mensuales|parametros_mes_chile)\.sql$'`
  y `git diff --name-only --diff-filter=MDR origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'` · Entonces
  el primero termina con código 0 y una línea que empieza con `OK · supabase/:`, el segundo no imprime nada, el tercero y el
  cuarto imprimen `6`, y el último no imprime nada; además, por cada migración `00NN_<sufijo>.sql` de esas seis existe
  `supabase/tests/00NN_<sufijo>.test.sql` con el mismo número (S6) · **Verifica:** esos comandos y
  `for m in $(ls supabase/migrations | grep -E '^002[3-8]_'); do test -f "supabase/tests/${m%.sql}.test.sql" && echo ok; done | grep -c ok` = `6`
- **C16** · Dado la rama construida · Cuando se corren
  `grep -cE "export (async )?(function|const) horaDeNuevaYork\b" apps/dashboard/lib/formato.ts`,
  `grep -c "OANDA" apps/dashboard/components/radar/grafico-tradingview.tsx`,
  `grep -rlE "grafico-tradingview" apps/dashboard/app/radar apps/dashboard/components/radar --include='*.tsx' --exclude='*.test.tsx'`,
  `grep -rn "function reconstruirEscalera" packages/radar-core/src` y
  `grep -rnE "(const|let) ATR_TRAILING" packages/radar-core/src` · Entonces imprimen `1`, `0`, al menos dos archivos (uno de
  Señales y uno de Posiciones), una sola línea y una sola línea. Lo compartido entre bloques existe una vez (Spec §4.6 INT-1
  · P6; RF-31 y RF-23 en `detectar.ts`; RF-24 en `gestion.ts`) · **Verifica:** esos comandos, con esa salida
- **C17** · Dado la rama con todo construido (antes, `test -d node_modules || pnpm install --frozen-lockfile`) · Cuando se
  corren `pnpm test`, `pnpm typecheck`, `pnpm deno:check`, `pnpm test:hooks`, `node scripts/n8n/derivar-prd.mjs --check` y
  `pnpm --filter dashboard build` · Entonces los seis terminan con código 0; `pnpm test` incluye sin fallos los casos de la
  Tanda 2 de `supabase/functions/_integracion/flujo-senal.test.ts`, `apps/dashboard/app/radar/integracion.test.tsx` y
  `apps/dashboard/app/backtest/integracion.test.tsx`; `pnpm test:hooks` incluye `scripts/producto/healthchecks.check.mjs`
  con el cron `refrescar_metricas` de RF-28; el job `pgtap` del PR pasa con todos los archivos de `supabase/tests/`,
  incluido `integracion_radar.test.sql`; y
  `grep -rlF "ORO (XAU/USD)" apps/dashboard/app apps/dashboard/components supabase/functions --include='*.test.ts' --include='*.test.tsx'`
  no imprime nada (choque RF-29 / RF-32 cerrado). **Verifica:** esos comandos y el job `pgtap` (los que compilan o usan
  Docker corren en el CI si la nube no alcanza)

Regla D: INT-1 no agrega mutaciones. La de «Mover stop», «Cerré» con «No se llenó» y «Publicar versión» la prueban RF-33
C6 y C12 y RF-36 C13; la de «Ejecuté» e «Ignoré», RF-32 C14. El mensaje canónico de cada acción nueva lo une C12.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto** (la tanda con llave nunca entra sola; además `supabase/migrations/**`,
  `supabase/functions/ingest/**`, `pine/**` y `n8n/workflows/prd/**` de otros bloques). Lo propio de INT-1: los tests y
  `supabase/config.toml` son bajos (no están en la tabla de `scripts/fabrica/riesgo.mjs` ni en `riesgo.reglas_proyecto`);
  si el choque de C4 sigue vivo, `n8n/workflows/pruebas/RD-notificar.json` es medio (cambia un nodo Code) y
  `n8n/workflows/prd/RD-notificar.json` alto.
- **Escrituras irreversibles:** ninguna desde los tests (mocks y base local con `rollback`; RT-08). Al llegar a `dev`,
  `supabase-deploy.yml` publica `detectar` con `verify_jwt = false`: la plataforma deja pasar el pedido y la única barrera es
  `compararSecreto` (`detectar/index.ts:91`). Si la clave de Vault no es la misma que `SUPABASE_SERVICE_ROLE_KEY` del
  runtime, `detectar` responde 401 (`01-spec-RF-27.md` S1). El `prd/RD-notificar.json` llega a n8n-prd solo por Actions al
  llegar a `main` y con `N8N_PRD_APLICAR_HABILITADO=true`; la copia del repo puede estar atrasada respecto de producción.
- **Pendientes del PR para Sergio (fuera de la nube):**
  1. Correr `pnpm backtest subir` contra `iapro-dev` justo después del despliegue: hasta entonces `clase`, `stop_tope_pct`,
     `paso_unidad` y la unidad del costo quedan nulos, `detectar` falla en cerrado (`activo_sin_clase`) y el guardián cuenta
     error en BE (`01-spec-RF-20.md` §6, `01-spec-RF-23.md` §6, `01-spec-RF-24.md` §6).
  2. Probar en vivo `verify_jwt = false` de `detectar`, `guardian`, `redactar` y `semana` (§4.6 RF-39 · P2).
  3. `estado_sistema()` sigue sin construir (RF-35 fuera): `RD-watchdog` queda sin su RPC (`01-spec-RF-31.md` P1).
  4. Los demás que anotan las specs: checks de healthchecks.io (`01-spec-RF-37.md` §6), paridad con datos reales
     (`01-spec-RF-30.md` §6), set de evaluación del redactor (`01-spec-RF-27.md` §6), vara por la raíz (issue §Respuestas).
- **S1 · Archivos de integración nuevos.** Las pruebas de integración de la Tanda 2 ya las ajustan RF-20, RF-23 y RF-29;
  INT-1 no las toca y escribe las suyas aparte, para no pisar esos cambios. Fuente: Spec §4.7 («sus pruebas siguen
  pasando»); skill `spec-factory` §Tanda.
- **S2 · La clave es `stop_propuesto`.** La fija `01-spec-RF-24.md` (C7, C14, en `datos` de `evaluaciones_guardian`), que es
  quien escribe el dato (FA-51); `01-spec-RF-29.md` S3 y P1 dicen que, si RF-24 elige otra clave, la plantilla se ajusta
  «en el mismo bloque o en INT-1». Si el bloque 3 ya lo hizo, C4 pasa sin tocar las cuatro filas condicionales de §4.
- **S3 · `[functions.detectar]` es de INT-1.** §4.6 RF-39 · P2 lo pide y nombra a INT-1 para probarlo; `01-spec-RF-23.md`
  excluye `supabase/config.toml` y `01-spec-RF-27.md` lo deja a RF-23. Sin INT-1 nadie lo construye (DF-063).
- **S4 · `cerrada_en` movido en el pgTAP.** `cerrar_posicion` guarda `now()` y `metricas_mensuales` cubre hasta el mes
  anterior al del refresco (`01-spec-RF-28.md` §3), así que C8 corre las fechas como `postgres` dentro de la transacción.
  Es preparación del dato, no una escritura de la app.
- **S5 · El pgTAP lo escribe el constructor:** el candado del probador no abre `supabase/tests/` (`01-spec-RF-20.md` S7).
  El probador escribe los Vitest de C1–C5 y C10–C13.
- **S6 · Numeración esperada:** `0023_radar_esquema_ajustes` (RF-20), `0024_radar_mover_stop_no_llenada` (RF-26),
  `0025` y `0026` para `_radar_guardian_ajustes` (RF-24) y `_radar_notificaciones_ajustes` (RF-29) en el orden en que el
  bloque 3 los construya, `0027_radar_metricas_mensuales` (RF-28) y `0028_radar_parametros_mes_chile` (RF-36). Las rutas
  `0025`, `0029` y `0030` que citan las specs de RF-29, RF-28 y RF-36 se leen con su número real (sus S1).
- **S7 · El redactor no tuvo Bash:** los comandos de C1, C4 y C14–C17 no se corrieron (los archivos aún no existen); los
  revisé contra el código con Grep. El auditor los corre tal cual.

## 7. Preguntas abiertas
- P1 · Con la variante trailing, el guardián guarda `regla = 'be'` y `accion = 'mover_stop_trail'` (`01-spec-RF-24.md` S3).
  Hoy la plantilla le pondría «🟠 CERRAR» y «Acción: mover_stop_trail en tu ventana» (`plantillas.ts:186-188`), y la
  pantalla «Mover el stop a breakeven (BE)». ¿Qué título y acción lleva ese aviso (por ejemplo «🟠 MOVER STOP … Acción:
  mover el stop a <precio> en tu ventana»)? Junta `01-spec-RF-24.md` P1, `01-spec-RF-29.md` P2 y `01-spec-RF-33.md` P2 ·
  **Bloquea:** no (solo pasa si una combinación activa opera con trailing) · **Se resuelve con:** Spec §4.6 RF-24 · P4,
  RF-29 · P1 y respuesta de Sergio.
- P2 · Con todos los bloques en un mismo diff contra `origin/dev`, estos criterios de las specs hermanas fallan aunque cada
  bloque esté bien, porque otro bloque toca lo que ellos piden intacto: RF-21 C4 (`supabase/config.toml`, lo tocan RF-24,
  RF-27, RF-31 e INT-1), RF-23 C12 (`flujo-senal.test.ts`, RF-29 cambia dos `expect`), RF-24 C15 (`pine`, RF-30; y el pgTAP
  `0016`, RF-20), RF-26 C14 y RF-30 C12 (`packages/radar-core`, RF-23, RF-24, RF-28 y RF-31), RF-29 C6 (una sola migración
  nueva), RF-31 C9 (`infra/`, RF-37) y RF-31 C10 (`informe.mjs` y `RD-informe.json`, RF-28). Además RF-29 cambia el literal
  de `tarjeta-senal.test.tsx` en el bloque 3 y la tarjeta cambia recién en el bloque 6 (`01-spec-RF-32.md` P2). ¿Los mide el
  auditor contra el commit de su bloque, como ya dice RF-21 C4, o el director los reescribe antes de construir? ·
  **Bloquea:** no para INT-1, pero sin eso la auditoría de la tanda sale FALLA · **Se resuelve con:** esas specs y Spec §4.7.
- P3 · El informe mensual (RF-28) no fija el singular «1 operación cerrada» que sí usa Métricas (`01-spec-RF-34.md` C4).
  C13 compara solo con 3 operaciones. ¿Se usa el singular también en el correo? · **Bloquea:** no · **Se resuelve con:**
  respuesta de Sergio (P1 de `01-spec-RF-28.md` y de `01-spec-RF-34.md`).

## 8. Fuera de la Spec
- El texto del aviso de trailing (P1) y cualquier `if` por rol en la pantalla (§4.6 «Lector»).
- Un orden fijo de despliegue (migración → `subir` → Edge Functions): la Spec no lo pide; va como pendiente 1 del PR.
- Escalar la vara por la raíz de las operaciones y frenar `detectar` con una pausa propuesta (issue §Respuestas; §4.6
  RF-28 «no estaba preguntado»).
