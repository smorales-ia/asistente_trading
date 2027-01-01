# Spec · tarea 132 · RF-35 · IF-02 · Sistema (`/radar/sistema`)

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 8/10 (IF-02: señales, posiciones, journal, sistema, parámetros; con RF-32, RF-33, RF-34 y RF-36)

## 1. Objetivo
Sergio (dueño) y el lector ven en `/radar/sistema` si la infraestructura del radar está viva: el semáforo de cada alerta de
TradingView (último latido y vencimiento), las ejecuciones de `jobs_runs` del día, las notificaciones fallidas, el calendario
macro de 7 días y los parámetros vigentes con su versión. El dueño puede reintentar una notificación fallida. Un activo sin
latido hoy sale en rojo con texto. La base decide el estado de cada alerta; la pantalla solo lo muestra (Spec §1.5 regla 10).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-35:** semáforo de alertas de TradingView (`alertas_tv`: último latido, vence el), `jobs_runs` del día,
  notificaciones fallidas, calendario de 7 días, parámetros vigentes con versión. Listo cuando: «Un activo sin latido hoy sale
  en rojo con texto, no solo color». El mapa no marca ⚠ en RF-35.
- **Spec §8.3** fila Sistema: zonas (semáforo por activo con latido y vence · `jobs_runs` del día · notificaciones fallidas ·
  calendario macro 7 días · parámetros vigentes), datos (`alertas_tv`, `jobs_runs`, `notificaciones`, `eventos_macro`,
  `parametros`) y la acción «Reintentar notificación». **Spec §4.4:** ruta base `/radar`, entrada con magic link (`/entrar`).
- **Spec §6.3:** columnas de `alertas_tv` (`activo_id`, `alert_name`, `ultimo_latido`, `vence_el`, `estado {sana, sin_latido,
  por_expirar, expirada}`), `jobs_runs` (`job`, `inicio`, `fin`, `estado {ok, error, omitido}`, `detalle`), `notificaciones`
  (`tipo`, `prioridad`, `canal`, `estado {…, fallida, …}`, `intentos`, `proximo_intento`, `error`), `eventos_macro`
  (`fecha_utc`, `pais`, `evento`, `impacto`) y `parametros` (`version`, `contenido`, `motivo`, `vigente`, `creado_en`).
  **Spec §6.2** `activos.session_close_utc` (por temporada) y `horario_mercado`. **Spec §6.1:** `authenticated` lee si
  `es_dueno()` o `es_lector()`; escribe solo una RPC o el service role.
- **Spec §4.2:** Flujo B (detección al «cierre de sesión del símbolo (17:00 NY)») y Flujo E («sin latido de un activo tras el
  cierre», «alerta de TradingView por expirar en < 7 días»). **Spec §7.2** Expiración: `alertas_tv.vence_el` y aviso a 7 días
  (RF-35, Flujo E). **Spec §14** Latido: alerta con señal «ninguna» que prueba que la alerta sigue viva.
- **RN-19** (cierre de la vela diaria por temporada, `instruments.yaml` `session_close_utc`) · **RNF-06** (semáforo en IF-02)
  · **RNF-07** (UTC en la base; la UI muestra hora de Chile y hora del símbolo, NY; un dato que es solo fecha no inventa hora)
  · **RNF-10** (semáforo con texto o icono) · **RNF-04** (RLS; escrituras solo por RPC).
- **Spec §8.1:** Regla D, mensaje canónico, paleta y semáforo con texto, nunca Radix ni `asChild`.
- Skills: `reglas-proyecto` (cero lógica de negocio en la UI; Regla D; mensaje canónico), `plataforma-datos` (RPC
  `security definer` con `set search_path = ''` y `es_dueno()`; pgTAP por RPC con el caso que rechaza; nunca `UPDATE` directo
  desde el cliente), `stack-app` (Server Component por defecto, `"use client"` solo con eventos; tokens del semáforo).
- **Specs hermanas leídas:** `01-spec-RF-20.md` (crea las 12 tablas con RLS `select` por `es_lector()`, sin políticas de
  escritura; `0012`), `01-spec-RF-29.md` (crea `avisar_n8n(uuid)`, que suma 1 a `intentos`, fija `proximo_intento` y encola el
  `POST` firmado con su fila `jobs_runs`; `marcar_notificacion` deja `fallida` tras 3 intentos; su NO deja aquí «el botón
  «Reintentar notificación» de `/radar/sistema` y su RPC (RF-35, bloque 8 · Spec §8.3; ver P5)», y está en el SÍ),
  `01-spec-RF-23.md` (C16: `detectar` hace upsert en `alertas_tv` con `ultimo_latido` = instante de cierre de la vela `t` y
  `estado = 'sana'`; P9: una señal no deja latido), `01-spec-RF-24.md` (S4: formato de `horario_mercado` `{"dias":[1..7],
  "feriados":["AAAA-MM-DD"]}`, `null` = lunes a viernes), `01-spec-RF-31.md` (S5 y P1: `estado_sistema()` sin dueño en la
  tanda), `01-spec-RF-27.md` (S10: migración `0020`). Grep de «RF-35» en las demás specs: solo la línea de RF-29 le deja algo
  a esta RF, y está en el SÍ. RF-32, RF-33, RF-34 y RF-36 aún no tienen spec.
- **Premisa medida (FA-48):** no existen `apps/dashboard/app/radar/`, `components/radar/` ni `lib/radar/`. Lo reutilizable:
  `lib/supabase/servidor.ts` (`crearClienteServidor`, `exigirSesion` → `/entrar`), `lib/utils.ts` (`MENSAJE_ERROR`, `cn`),
  `lib/formato.ts` (`horaDeChile`, `SIN_DATO`), `components/ui/{badge,button,alert,table,card}.tsx`, el patrón de Regla D de
  `app/entrar/formulario-entrar.tsx` y los tokens `semaforo-verde|ambar|rojo` de `app/globals.css`. Las migraciones llegan a
  `0011`; la tanda reserva `0012`–`0017` y `0020` (RF-28, bloqueada, tendrá las suyas). `packages/backtest/src/velas/horario.ts`
  define el cierre de sesión de una fecha (verano de NY → hora `verano`, si no `invierno`), que la función SQL replica.
- Pedido: sin adjuntos. Issue #132 sin «Respuestas».

## 3. Alcance
**SÍ**
- Migración nueva con:
  - La función de lectura `public.semaforo_alertas_tv(p_ahora timestamptz default now())`, `stable`, `security invoker` (RLS
    de `alertas_tv` y `activos` aplica: un ajeno no ve filas), `set search_path = ''`. Devuelve una fila por fila de
    `alertas_tv`, ordenada por `activo_id` y `alert_name`, con `activo_id`, `activo_nombre` (`activos.nombre`), `alert_name`,
    `ultimo_latido`, `vence_el` (fecha) y `estado` calculado con la regla de S2. No lee `alertas_tv.estado`.
  - La RPC `public.reintentar_notificacion(p_notificacion_id uuid)` → `text`, `security definer`, `set search_path = ''`. Si
    quien llama no es el dueño (`es_dueno()` falso) lanza `no_autorizado`. Si la fila no existe o no está `fallida` lanza
    `notificacion_no_fallida`. Si no, deja la fila `pendiente` con `intentos = 0` y `error` nulo, llama a
    `public.avisar_n8n(p_notificacion_id)` (RF-29) y devuelve `'pendiente'` (S3).
  - Permisos: `revoke` de `public` y `anon` en las dos; `execute` a `authenticated` en las dos.
- La página `/radar/sistema` (Server Component): exige sesión (`exigirSesion()`; sin sesión, a `/entrar`), lee los cinco
  bloques en el servidor con el cliente de la sesión y los pinta en cinco secciones (textos en S5):
  - **Alertas de TradingView:** por fila de `semaforo_alertas_tv()`, activo, alerta, estado (semáforo con icono y texto),
    último latido en hora de Chile y de NY, y «vence el» como fecha sola.
  - **Ejecuciones de hoy:** `jobs_runs` con `inicio` dentro del día de hoy en hora de Chile, del más reciente al más antiguo
    (máximo 200): job, inicio y fin en hora de Chile, estado con texto.
  - **Notificaciones fallidas:** `notificaciones` con `estado = 'fallida'` (máximo 50): tipo, canal, prioridad, intentos y el
    botón «Reintentar notificación».
  - **Calendario macro · 7 días:** `eventos_macro` con `fecha_utc` desde las 00:00 de hoy (Chile) hasta antes de las 00:00 del
    séptimo día siguiente, en orden ascendente: fecha y hora de Chile con la hora de NY, país, evento e impacto.
  - **Parámetros vigentes:** la fila de `parametros` con `vigente = true` y mayor `version`: versión, desde cuándo (hora de
    Chile), motivo y `contenido` como JSON con sangría de 2.
- El botón «Reintentar notificación» con Regla D (en vuelo: `disabled`, `Loader2` y «Reintentando…»; éxito: toast y la fila
  sale de la lista al revalidar; error: toast y Alert destructive con el mensaje canónico y el botón vuelve a habilitarse). La
  llamada va por una Server Action a `rpc('reintentar_notificacion', { p_notificacion_id })`.
- Camino de error: si cualquier lectura falla, falta la configuración o el cliente no se crea, la página muestra solo el Alert
  destructive con el mensaje canónico.
- En `lib/formato.ts`, dos formatos nuevos: hora de NY (`HH:MM` en `America/New_York`) y fecha sola (`AAAA-MM-DD` →
  `DD-MM-AAAA`, sin pasar por zona horaria, RNF-07).
- El pgTAP de la migración y los tests Vitest co-ubicados de lo demás.

**NO**
- La RPC `estado_sistema()` de `RD-watchdog` y encolar 🔴 por latidos faltantes (Spec §9.2; RF-35 no la nombra y RF-31 P1 la
  deja como pregunta sin dueño). `semaforo_alertas_tv()` queda disponible para que la use quien la construya (P3).
- Escribir `alertas_tv.estado` o `alertas_tv.vence_el`, o editar una alerta desde la pantalla (la Spec no da esa acción).
- Mostrar `notificaciones.error`, `notificaciones.payload` o `jobs_runs.detalle`: pueden traer el cuerpo de un servicio
  (skill `reglas-proyecto` §Mensajes, RNF-06).
- Publicar una versión de parámetros, el diff y la RPC `nueva_version_parametros()` (→ #132 · RF-36, bloque 8 · Spec §4.3
  RF-36; su spec aún no existe y la fila de RF-36 en la Spec lo nombra).
- Las pantallas Señales, Posiciones, Journal y Métricas (→ #132 · RF-32, RF-33, RF-34 · Spec §4.3; sus specs aún no existen y
  sus filas de la Spec las nombran), el widget de TradingView (Spec §4.4: solo en Señales y Posiciones) y la vista a 375 px
  (Spec §8.1: solo Señales).
- Un `app/radar/layout.tsx`, un menú de navegación del radar o una redirección desde `/radar`: esta página exige sesión por sí
  misma (P4).
- Realtime en esta pantalla (Spec §8.3 lo pide solo en Señales).
- Cambiar migraciones ya escritas (`0001`–`0020`), `supabase/seed.sql`, `components/ui/**`, `app/globals.css`, `proxy.ts`,
  `lib/supabase/servidor.ts`, `package.json` o `pnpm-lock.yaml`, o agregar dependencias.
- Mostrar `alertas_tv.pine_hash` (Spec §12.4; no es columna de §6.3, ver §8).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0021_radar_sistema.sql` | crear | `semaforo_alertas_tv()`, `reintentar_notificacion()`, `revoke`/`grant` (número: S1) |
| `supabase/tests/0021_radar_sistema.test.sql` | crear | pgTAP de C1–C5 |
| `apps/dashboard/lib/radar/sistema.ts` | crear | `leerSistema(ahora?)`: las cinco lecturas y los rangos del día en hora de Chile |
| `apps/dashboard/lib/radar/sistema.test.ts` | crear | Vitest de C6–C7 |
| `apps/dashboard/lib/formato.ts` | modificar | `horaDeNuevaYork()` y `fechaSola()` |
| `apps/dashboard/lib/formato.test.ts` | modificar | casos de C8 |
| `apps/dashboard/components/radar/semaforo-alerta.tsx` | crear | badge del estado de una alerta: icono + texto + color del token |
| `apps/dashboard/components/radar/vista-sistema.tsx` | crear | las cinco secciones, sin estado |
| `apps/dashboard/components/radar/vista-sistema.test.tsx` | crear | Vitest de C9–C11 |
| `apps/dashboard/components/radar/boton-reintentar.tsx` | crear | `"use client"`: `VistaBotonReintentar` (sin estado) y `BotonReintentar` (Regla D, toast) |
| `apps/dashboard/components/radar/boton-reintentar.test.tsx` | crear | Vitest de C12 |
| `apps/dashboard/app/radar/sistema/acciones.ts` | crear | `"use server"`: `reintentarNotificacion(id)` |
| `apps/dashboard/app/radar/sistema/acciones.test.ts` | crear | Vitest de C13 |
| `apps/dashboard/app/radar/sistema/page.tsx` | crear | página: sesión, `leerSistema()`, vista o Alert |
| `apps/dashboard/app/radar/sistema/page.test.tsx` | crear | Vitest de C14–C15 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Datos inventados: dueño `11111111-1111-1111-1111-111111111111`, lector
`22222222-2222-2222-2222-222222222222`, ajeno `44444444-4444-4444-4444-444444444444` (sin fila en `usuarios`), correos
`@ejemplo.invalid`; notificación `33333333-3333-3333-3333-333333333333`; alerta `e5_xauusd_1d` del activo `xauusd`
(`nombre = 'Oro (XAU/USD)'` de la semilla). El pgTAP corre con `pnpm supabase test db` en la base local, dentro de
`begin … rollback` (pg_net no envía nada). En la nube de la fábrica no hay Docker: C1–C5 quedan NO VERIFICABLE en la sesión y
los mide el job `pgtap` del CI en el PR (`docs/brain/supabase.md`, mismo precedente que `01-spec-RF-29.md`).

*Base de datos (pgTAP · `supabase/tests/0021_radar_sistema.test.sql`)*
- **C1** · Dado la base local con las migraciones aplicadas · Cuando se consulta el catálogo · Entonces:
  - existen `public.semaforo_alertas_tv(timestamptz)` con `prosecdef = false`, `provolatile = 's'` y `proconfig` que contiene
    `search_path=""`, y `public.reintentar_notificacion(uuid)` con `prosecdef = true` y `proconfig` que contiene `search_path=""`;
  - `has_function_privilege` da `true` para `authenticated` y `false` para `anon` en las dos.
  · **Verifica:** `supabase/tests/0021_radar_sistema.test.sql` › «C1 · funciones, seguridad y permisos»
- **C2** · Dado, como `postgres`, `activos.xauusd` con `session_close_utc = {"invierno":"22:00","verano":"21:00"}` y
  `horario_mercado = null`, y una fila de `alertas_tv` (`xauusd`, `e5_xauusd_1d`, `vence_el = '2026-04-30'`) · Cuando el dueño
  (`role authenticated` con sus `request.jwt.claims`) llama `semaforo_alertas_tv(p_ahora)` con cada caso, cambiando
  `ultimo_latido` antes de cada llamada · Entonces la columna `estado` de la única fila es:

  | Caso | `p_ahora` | `ultimo_latido` | `estado` |
  |---|---|---|---|
  | a · martes, tras el cierre | `2026-03-03 23:00:00+00` | `2026-03-02 22:00:00+00` | `sin_latido` |
  | b · martes, latido de hoy | `2026-03-03 23:00:00+00` | `2026-03-03 22:00:00+00` | `sana` |
  | c · martes, antes del cierre | `2026-03-03 21:00:00+00` | `2026-03-02 22:00:00+00` | `sana` |
  | d · domingo | `2026-03-08 15:00:00+00` | `2026-03-06 22:00:00+00` | `sana` |
  | e · lunes con horario de verano de NY | `2026-03-09 21:30:00+00` | `2026-03-06 22:00:00+00` | `sin_latido` |
  | f · ídem, latido del lunes | `2026-03-09 21:30:00+00` | `2026-03-09 21:00:00+00` | `sana` |
  | g · sin latido nunca | `2026-03-03 23:00:00+00` | `null` | `sin_latido` |

  Y la fila trae `activo_nombre = 'Oro (XAU/USD)'`, `alert_name = 'e5_xauusd_1d'` y `vence_el = '2026-04-30'`.
  · **Verifica:** `supabase/tests/0021_radar_sistema.test.sql` › «C2 · sin latido tras el cierre de sesión del activo»
- **C3** · Dado lo de C2 con `p_ahora = '2026-03-03 23:00:00+00'` y `ultimo_latido = '2026-03-03 22:00:00+00'` salvo donde se
  dice · Cuando se llama `semaforo_alertas_tv(p_ahora)` · Entonces:
  - `vence_el = '2026-03-09'` da `por_expirar`; `'2026-03-10'` da `sana`; `'2026-03-03'` da `por_expirar`; `'2026-03-02'` da
    `expirada`; `null` da `sana`;
  - con `vence_el = '2026-03-02'` y `ultimo_latido = '2026-03-02 22:00:00+00'` da `expirada`; con `vence_el = '2026-03-05'` y
    ese mismo latido da `sin_latido` (orden de S2);
  - con `horario_mercado = {"dias":[1,2,3,4,5],"feriados":["2026-03-03"]}` y `ultimo_latido = '2026-03-02 22:00:00+00'` da
    `sana` (el martes feriado no tiene cierre: rige el del lunes);
  - con `session_close_utc = null`, `p_ahora = '2026-03-03 22:30:00+00'` y `ultimo_latido = '2026-03-02 22:00:00+00'` da
    `sin_latido` (cierre de respaldo 17:00 America/New_York = 22:00 UTC ese día).
  · **Verifica:** `supabase/tests/0021_radar_sistema.test.sql` › «C3 · por expirar, expirada, feriado y cierre de respaldo»
- **C4** · Dado la alerta de C2 · Cuando cada usuario, con `role authenticated` y sus claims, cuenta las filas de
  `semaforo_alertas_tv()` · Entonces el dueño ve 1, el lector ve 1 y el ajeno ve 0.
  · **Verifica:** `supabase/tests/0021_radar_sistema.test.sql` › «C4 · el ajeno no ve alertas»
- **C5** · Dado Vault con `n8n_notificar_url` y `n8n_webhook_secret` de prueba (como en `01-spec-RF-29.md` C2) y, como
  `postgres`, la notificación de ejemplo `tipo = 'senal'`, `canal = 'email'`, `estado = 'fallida'`, `intentos = 3`,
  `error = 'resend 500'` · Cuando:
  - el dueño llama `reintentar_notificacion('33333333-…')` · Entonces devuelve `'pendiente'`; la fila queda `estado =
    'pendiente'`, `intentos = 1`, `error` nulo y `proximo_intento = now() + interval '1 minute'`; `net.http_request_queue` gana
    1 fila; y `jobs_runs` gana 1 fila `job = 'avisar_notificacion'`, `estado = 'ok'`;
  - el lector o el ajeno la llaman con la fila `fallida` · Entonces falla (`throws_ok`) con `no_autorizado` y la fila no cambia;
  - el dueño la llama con la fila en `pendiente`, en `enviada` o con un `uuid` que no existe · Entonces falla con
    `notificacion_no_fallida` y la fila (si existe) no cambia;
  - el dueño hace `update public.notificaciones set estado = 'pendiente'` directo · Entonces falla con `42501`.
  · **Verifica:** `supabase/tests/0021_radar_sistema.test.sql` › «C5 · reintentar solo una fallida y solo el dueño»

*Lectura (Vitest · `apps/dashboard/lib/radar/sistema.test.ts`, cliente de Supabase simulado con `vi.mock` de `../supabase/servidor.ts`)*
- **C6** · Dado `ahora = new Date('2026-12-23T15:00:00Z')` (12:00 en Chile, UTC−3) y un cliente simulado que responde sin
  error · Cuando se llama `leerSistema(ahora)` · Entonces:
  - `rpc` se llama una vez con `'semaforo_alertas_tv'` y sin argumentos;
  - `from('jobs_runs')` selecciona `job, inicio, fin, estado`, con `gte('inicio', '2026-12-23T03:00:00.000Z')`,
    `lt('inicio', '2026-12-24T03:00:00.000Z')`, `order('inicio', { ascending: false })` y `limit(200)`;
  - `from('notificaciones')` selecciona `id, tipo, prioridad, canal, intentos`, con `eq('estado', 'fallida')`,
    `order('proximo_intento', { ascending: false })` y `limit(50)`;
  - `from('eventos_macro')` selecciona `fecha_utc, pais, evento, impacto`, con `gte('fecha_utc', '2026-12-23T03:00:00.000Z')`,
    `lt('fecha_utc', '2026-12-30T03:00:00.000Z')` y `order('fecha_utc', { ascending: true })`;
  - `from('parametros')` selecciona `version, contenido, motivo, creado_en`, con `eq('vigente', true)`,
    `order('version', { ascending: false })` y `limit(1)`;
  - ninguna llamada usa `insert`, `update`, `upsert` ni `delete`;
  - devuelve `{ ok: true, datos }` con `alertas`, `jobs`, `fallidas`, `eventos` y `parametros` (la fila o `null` si no hay).
  · **Verifica:** `apps/dashboard/lib/radar/sistema.test.ts` › «C6 · cinco lecturas con los rangos del día en hora de Chile»
- **C7** · Dado el cliente simulado · Cuando una de las cinco lecturas (cada una por turno) responde `{ error: { message:
  'detalle-interno' } }`, o lanza, o `crearClienteServidor` lanza · Entonces `leerSistema` devuelve exactamente `{ ok: false }`
  y no lanza.
  · **Verifica:** `apps/dashboard/lib/radar/sistema.test.ts` › «C7 · cualquier falla de lectura da { ok: false }»

*Formato (Vitest · `apps/dashboard/lib/formato.test.ts`)*
- **C8** · Dado los formatos nuevos · Cuando se llaman · Entonces `horaDeNuevaYork('2026-03-02T22:00:00Z')` da `'17:00'`,
  `horaDeNuevaYork('2026-03-09T21:00:00Z')` da `'17:00'` (horario de verano de NY) y con `null`, `''` o `'x'` da `'—'`;
  `fechaSola('2026-12-28')` da `'28-12-2026'` y con `null` o `'28/12/2026'` da `'—'`. Los casos que ya existen en
  `formato.test.ts` siguen pasando.
  · **Verifica:** `apps/dashboard/lib/formato.test.ts` › «C8 · hora de NY y fecha sola»

*Pantalla (Vitest · `renderToStaticMarkup`)*
- **C9** · Dado `VistaSistema` con dos alertas: `xauusd` `estado = 'sin_latido'`, `ultimo_latido = '2026-03-02T22:00:00Z'`,
  `vence_el = '2026-04-30'`, y `eurusd` `estado = 'sana'` · Cuando se pinta · Entonces:
  - la fila de `xauusd` contiene el texto «Sin latido», un `<svg` con `aria-hidden="true"` dentro del badge y la clase
    `text-semaforo-rojo`; contiene «02-03-2026 19:00», «NY 17:00» y «30-04-2026»;
  - la fila de `eurusd` contiene «Sana» y `text-semaforo-verde`;
  - con `estado = 'por_expirar'` el badge dice «Por expirar» con `text-semaforo-ambar`, y con `'expirada'` dice «Expirada» con
    `text-semaforo-rojo`; los cuatro estados llevan un `<svg`;
  - sin alertas, la sección dice «Sin alertas registradas.».
  · **Verifica:** `apps/dashboard/components/radar/vista-sistema.test.tsx` › «C9 · semáforo con texto e icono, no solo color»
- **C10** · Dado `VistaSistema` con un job `{ job: 'detectar', inicio: '2026-12-23T22:10:05Z', fin: null, estado: 'error' }`,
  una fallida `{ id: '33333333-…', tipo: 'senal', prioridad: 'normal', canal: 'email', intentos: 3 }`, un evento
  `{ fecha_utc: '2026-12-23T13:30:00Z', pais: 'US', evento: 'IPC', impacto: 'alto' }` y parámetros `{ version: 3, contenido:
  { riesgo_pct: 1 }, motivo: 'Revisión mensual', creado_en: '2026-12-01T12:00:00Z' }` · Cuando se pinta · Entonces el texto
  contiene, en este orden, los títulos «Alertas de TradingView», «Ejecuciones de hoy», «Notificaciones fallidas», «Calendario
  macro · 7 días» y «Parámetros vigentes»; y contiene:
  - «detectar», «23-12-2026 19:10», «Error» con `text-semaforo-rojo` y «—» en la columna fin (un job `ok` dice «OK» con
    `text-semaforo-verde` y uno `omitido` dice «Omitido»);
  - «Señal», «Email», «Normal», «3» y un botón «Reintentar notificación»;
  - «23-12-2026 10:30 (NY 08:30)», «US», «IPC» y «alto»;
  - «Versión 3 · desde 01-12-2026 09:00», «Revisión mensual» y `"riesgo_pct": 1` dentro de un `<pre>`.
  · **Verifica:** `apps/dashboard/components/radar/vista-sistema.test.tsx` › «C10 · jobs del día, fallidas, calendario y parámetros»
- **C11** · Dado `VistaSistema` con las cuatro listas vacías y `parametros = null` · Cuando se pinta · Entonces muestra
  «Sin alertas registradas.», «Sin ejecuciones hoy.», «Sin notificaciones fallidas.», «Sin eventos en los próximos 7 días.» y
  «Sin parámetros vigentes.», y ningún `<button`. Además, en los archivos de §4 bajo `apps/dashboard/components/radar/`,
  `apps/dashboard/app/radar/sistema/` y `apps/dashboard/lib/radar/` que no son `*.test.*`, `grep -nE "@radix-ui|asChild|#[0-9A-Fa-f]{6}"`
  no imprime nada; y `grep -c "use client" apps/dashboard/components/radar/vista-sistema.tsx apps/dashboard/app/radar/sistema/page.tsx`
  imprime `0` en los dos.
  · **Verifica:** `apps/dashboard/components/radar/vista-sistema.test.tsx` › «C11 · vacíos, sin Radix ni hex ni cliente» (el
  test lee los archivos con `readFileSync` y arma los patrones por partes, como `app/backtest/combinaciones/page.test.tsx`).
- **C12** · Dado `VistaBotonReintentar` · Cuando se pinta con `pendiente = true` · Entonces el `<button` tiene `disabled`, un
  `<svg` con `data-icon="inline-start"` y `animate-spin`, y el texto «Reintentando…» (U+2026). Con `pendiente = false` y sin
  error, el botón dice «Reintentar notificación» y no tiene `disabled`. Con `error = 'No pudimos completar la acción. Intenta
  nuevamente en unos segundos.'` hay un `role="alert"` con ese texto literal y el botón no tiene `disabled`. Además
  `boton-reintentar.tsx` empieza con `'use client'` y contiene `toast.success(` y `toast.error(` (el test lo lee).
  · **Verifica:** `apps/dashboard/components/radar/boton-reintentar.test.tsx` › «C12 · Regla D en Reintentar notificación»
- **C13** · Dado `reintentarNotificacion` con el cliente simulado y `revalidatePath` simulado (`vi.mock('next/cache')`) ·
  Cuando:
  - se llama con `'33333333-3333-3333-3333-333333333333'` y `rpc` responde `{ data: 'pendiente', error: null }` · Entonces
    `rpc` se llama una vez con `('reintentar_notificacion', { p_notificacion_id: '33333333-…' })`, `revalidatePath` con
    `'/radar/sistema'`, y devuelve `{ ok: true }`;
  - `rpc` responde `{ error: { message: 'no_autorizado' } }`, o lanza, o `crearClienteServidor` lanza · Entonces devuelve
    `{ ok: false, mensaje: 'No pudimos completar la acción. Intenta nuevamente en unos segundos.' }`, el resultado no contiene
    `no_autorizado` y `revalidatePath` no se llama;
  - se llama con `'no-es-uuid'` o `''` · Entonces devuelve ese mismo `{ ok: false, mensaje }` sin llamar a `rpc`;
  - ninguna llamada usa `from(…).update`, `insert` ni `delete`.
  · **Verifica:** `apps/dashboard/app/radar/sistema/acciones.test.ts` › «C13 · reintentar por RPC y mensaje canónico»
- **C14** · Dado `exigirSesion` simulado que lanza `NEXT_REDIRECT:/entrar` (sin sesión) · Cuando se pinta `Page()` · Entonces
  la promesa rechaza con `NEXT_REDIRECT:/entrar` y `leerSistema` no se llama. Con sesión y `leerSistema` que devuelve
  `{ ok: true, datos }` (los de C10), el HTML contiene el título «Sistema» y «Alertas de TradingView».
  · **Verifica:** `apps/dashboard/app/radar/sistema/page.test.tsx` › «C14 · sin sesión va a /entrar; con sesión pinta Sistema»
- **C15** · Dado sesión y `leerSistema` que devuelve `{ ok: false }` · Cuando se pinta `Page()` · Entonces el HTML tiene un
  `role="alert"` con el texto literal «No pudimos completar la acción. Intenta nuevamente en unos segundos.» y no contiene
  «Alertas de TradingView» ni ningún `<table`.
  · **Verifica:** `apps/dashboard/app/radar/sistema/page.test.tsx` › «C15 · error de lectura con el mensaje canónico»
- **C16** · Dado la migración creada · Cuando se corren
  `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|host\.docker\.internal" supabase/migrations/0021_radar_sistema.sql`,
  `node scripts/producto/supabase-validar.mjs` y
  `git diff --stat origin/dev...HEAD -- 'supabase/migrations/000*' 'supabase/migrations/0010_*' 'supabase/migrations/0011_*' ':(exclude).fabrica'`
  · Entonces el primero imprime `0`, el segundo termina con código 0 y el tercero no imprime nada (las migraciones que ya
  están en `dev` no cambian).
  · **Verifica:** los tres comandos, con esa salida (texto SQL y diff; no es pgTAP).
- **C17** · Dado el bloque construido · Cuando se corren
  `pnpm --filter dashboard exec vitest run lib/radar lib/formato.test.ts components/radar app/radar/sistema` y
  `pnpm typecheck` · Entonces los dos terminan con código 0.
  · **Verifica:** los dos comandos (antes, `test -d node_modules || pnpm install --frozen-lockfile`).

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo sube `supabase/migrations/0021_radar_sistema.sql` (`riesgo.reglas_proyecto` y skill
  `plataforma-datos`; además la RPC cambia una transición de `notificaciones`). `apps/dashboard/app/radar/sistema/**`,
  `components/radar/**` y `lib/**` son bajo (pantalla; la Server Action no está en `app/api/**`). La tanda ya sale alta y nunca
  entra con auto-merge. Lo subiría tocar `proxy.ts`, `next.config.ts`, `package.json` o `components/ui/**`, y no se tocan.
- **Escritura irreversible:** al mergear a `dev`, Actions aplica la migración en `iapro-dev`. Desde ahí, cada clic del dueño
  en «Reintentar notificación» cambia una fila de `notificaciones` y, por `avisar_n8n` (RF-29), encola un `POST` firmado a
  n8n-pruebas, que puede mandar un email o un push real a Sergio. No borra nada: la fila sigue en la base. Los tests simulan el
  cliente y el pgTAP corre en la base local dentro de `rollback` (RT-08).
- **Seguridad:** `reintentar_notificacion` valida `es_dueno()` y el estado; `authenticated` sigue sin `UPDATE` directo (C5).
  `semaforo_alertas_tv` es `security invoker`: no salta RLS. La pantalla no muestra `error`, `payload` ni `detalle` (§3 NO). La
  Server Action no devuelve el mensaje de Postgres (C13).
- **Dependencia de bloques:** C5 usa `avisar_n8n` y Vault de RF-29 (bloque 4) y las tablas de RF-20 (bloque 1). Si el bloque 4
  queda PARCIAL, C5 no pasa y este criterio lo dice en el informe del bloque.
- **S1 · Número `0021`:** `0012`–`0017` y `0020` ya están tomados por las specs de los bloques 1, 2, 3, 4 y 7; RF-28 (bloque 5)
  está bloqueada y puede tomar `0018`–`0019`. Si al construir el bloque 8 el siguiente libre es otro, el constructor usa el
  correlativo en la migración y en el pgTAP y lo anota en su informe y en los pendientes del PR (`supabase-validar.mjs` exige
  correlativos; precedente de `01-spec-RF-22.md` S1 y `01-spec-RF-27.md` S10).
- **S2 · Regla del semáforo** (la decide la base; en este orden, gana la primera que se cumple):
  1. `expirada` si `vence_el` < la fecha de hoy en `America/Santiago` (de `p_ahora`);
  2. `sin_latido` si `ultimo_latido` es nulo o anterior al **cierre de referencia**: el último cierre de sesión del activo que
     ya pasó (≤ `p_ahora`). El cierre de una fecha d (calendario de NY) es d + la hora de `session_close_utc` (`verano` si rige el
     horario de verano de NY esa tarde, si no `invierno`), como `cierreSesionUtc` de `packages/backtest/src/velas/horario.ts`.
     Con `session_close_utc` nulo, 17:00 `America/New_York` de d (Flujo B). Solo cuentan las fechas que son día de mercado según
     `horario_mercado` (formato de `01-spec-RF-24.md` S4; `null` = lunes a viernes); se buscan hacia atrás hasta 10 días;
  3. `por_expirar` si `vence_el` − hoy < 7 días (incluye hoy);
  4. `sana` en otro caso (también con `vence_el` nulo).
  · Fuente: RF-35 («sin latido hoy … en rojo»), Flujo E («sin latido tras el cierre», «por expirar en < 7 días»), Flujo B
  (cierre 17:00 NY), §7.2, §6.3 (conjunto de `estado`), RN-19. Hoy nadie escribe `sin_latido`, `por_expirar` ni `expirada` en
  la columna `alertas_tv.estado` (`detectar` escribe `sana`, RF-23 C16), por eso la función calcula y no lee la columna.
- **S3 · Reintento manual:** vuelve la fila a `pendiente` con `intentos = 0` y la avisa con `avisar_n8n` (que la deja en 1):
  tiene otra ronda de hasta 3 intentos con la espera de RF-29 y, si vuelve a fallar, queda `fallida` y nace otro 🔴 como en
  `01-spec-RF-29.md` C7. El trigger de RF-29 es `after insert`, por eso la RPC llama a `avisar_n8n` directo · Fuente: Spec §8.3
  («Reintentar notificación»), RF-29 (≤ 3 intentos), `01-spec-RF-29.md` S4 y P5.
- **S4 · Quién reintenta:** solo el dueño; el lector ve el botón y, si lo pulsa, recibe el mensaje canónico (la RPC rechaza con
  `no_autorizado`) · Fuente: Spec §6.1 (`es_dueno()`), skill `plataforma-datos` (RPC que valida al que llama).
- **S5 · Textos de la pantalla** (Spec §8.3 da las zonas, no los rótulos; salen de sus palabras): título «Sistema»; secciones
  «Alertas de TradingView», «Ejecuciones de hoy», «Notificaciones fallidas», «Calendario macro · 7 días», «Parámetros
  vigentes»; estados «Sana», «Sin latido», «Por expirar», «Expirada»; jobs «OK», «Error», «Omitido»; tipos «Señal»,
  «Cerrar», «Sistema», «Semana», «Informe»; canales «Email», «Pushover», «Telegram»; prioridades «Normal», «Alta»,
  «Emergencia»; vacíos de C11; botón «Reintentar notificación» / «Reintentando…»; éxito «La notificación volvió a la cola de
  envío.»; error, el mensaje canónico. Un valor fuera de esos conjuntos se muestra «—» · Fuente: Spec §8.3, §6.3, §14; skill
  `reglas-proyecto` §Mensajes.
- **S6 · Colores:** `sana` verde, `por_expirar` ámbar, `sin_latido` y `expirada` rojo (rojo = sistema), siempre con icono lucide
  (`CircleCheck`, `TriangleAlert`, `CircleX`) y texto, como `components/backtest/semaforo-clasificacion.tsx` · Fuente: Spec
  §8.1 (paleta), RNF-10.
- **S7 · Fechas:** horas en Chile con `horaDeChile()` (`DD-MM-AAAA HH:MM`); la hora del símbolo como «NY HH:MM» en el latido y
  entre paréntesis en el calendario; `vence_el` como fecha sola, sin hora (RNF-07). «Hoy» y los 7 días se cuentan en hora de
  Chile, de 00:00 a 00:00 · Fuente: RNF-07, Spec §8.3 («`jobs_runs` del día», «calendario macro 7 días»).
- **S8 · Alertas de 4h** (BTC 4h, D-13): usan la misma regla diaria; un latido de cualquier vela de 4h posterior al cierre de
  referencia la deja `sana` · Fuente: S2, Spec §15 D-13.

## 7. Preguntas abiertas
- P1 · ¿Confirmas los textos de S5 y la regla de S2 (qué es «sin latido hoy», «por expirar» con menos de 7 días contando hoy,
  «expirada» desde el día siguiente a `vence_el`)? Se construyen así y cada uno cambia en una línea · **Bloquea:** no ·
  **Se resuelve con:** Spec §8.3 y §4.2 Flujo E (agregar los literales), respuesta de Sergio en el issue.
- P2 · Un día con señal, `detectar` no deja latido (`01-spec-RF-23.md` S9 y P9): ese activo sale «Sin latido» en rojo aunque la
  alerta funcionó. Si la respuesta a RF-23 P9 es que una señal también cuenta como latido, el semáforo lo toma solo (lee
  `ultimo_latido`) · **Bloquea:** no · **Se resuelve con:** Spec §6.3 `alertas_tv`, RF-23 P9.
- P3 · `RD-watchdog` necesita `estado_sistema()` (RF-31 P1, sin dueño). ¿La construye RF-37 o INT-1 reutilizando
  `semaforo_alertas_tv()` para los latidos y los vencimientos? Así la pantalla y el aviso usan la misma regla · **Bloquea:**
  no · **Se resuelve con:** Spec §9.2, §4.2 Flujo E, `01-spec-RF-31.md` P1.
- P4 · No hay `app/radar/layout.tsx` ni menú del radar; esta página exige sesión por sí misma. ¿Los pone RF-32 (la pantalla
  `/radar`) o INT-1? · **Bloquea:** no · **Se resuelve con:** Spec §4.4, la spec de RF-32 o la de INT-1.
- P5 · Nadie escribe `alertas_tv.vence_el` (RF-23 solo deja el latido; §7.2 dice que las alertas Essential expiran a los 2
  meses). Hasta que alguien lo cargue, el semáforo no muestra «Por expirar» ni «Expirada» · **Bloquea:** no · **Se resuelve
  con:** Spec §7.2, §6.3 (quién carga `vence_el`).
- P6 · ¿El lector debe ver el botón «Reintentar notificación» (S4) o solo el dueño? · **Bloquea:** no · **Se resuelve con:**
  Spec §6.1, §8.3.

## 8. Fuera de la Spec
- Mostrar `alertas_tv.pine_hash` (Spec §12.4 lo nombra, pero §6.3 no tiene esa columna).
- Mostrar el texto de `notificaciones.error` para diagnosticar una fallida: puede traer el cuerpo de un servicio.
- Telegram (`canal = 'telegram'`, v2): solo se rotula, no se prueba aparte.
