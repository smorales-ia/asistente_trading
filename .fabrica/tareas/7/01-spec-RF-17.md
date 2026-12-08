# Spec · tarea 7 · RF-17 · IF-01 · Pre-registro y Datos

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 7 «IF-01», junto con RF-15 y RF-16)

## 1. Objetivo
Dos pantallas de solo lectura de la Consola de Backtest para Sergio (rol `dueno`) y un `lector`: **Pre-registro**
(`/backtest/preregistro`), que muestra la fila vigente de `preregistros` (texto, hash, tag, fecha de firma, quién mergeó
y si el fuera de muestra ya se corrió), y **Datos** (`/backtest/datos`), que muestra el manifiesto de los datos
descargados. Así se ve qué quedó firmado y con qué datos se corrió, sin ningún botón que escriba (Spec §3.2: IF-01 es solo lectura).

## 2. Contexto (fuentes)
- Spec §3.3 RF-17 («Listo cuando»: hash vigente igual al de `prereg.md`, la fecha, el tag y quién mergeó; sin botón de firma) · §3.2 filas «Pre-registro» y «Datos» (ruta, qué muestra, acciones «—») y «Solo lectura» · §8.2 filas «Pre-registro» (datos de `preregistros`) y «Datos» (`data/manifest.json` subido a Storage).
- Spec §3.3 RF-02 (`firmado_por` = quien mergeó; tag `prereg-AAAA-MM-DD`; la firma es el merge) · §6.2 fila `preregistros` (`canonical_hash`, `tag_git`, `contenido_md`, `firmado_en`, `firmado_por`, `oos_corrido`, `vigente`; un solo vigente) · §6.1 (`authenticated` lee si `es_lector()`) · §7.1 (los datos de Actions viven en el bucket `datos-mercado/` «con el mismo manifiesto») · §3.3 RF-03 (campos del manifiesto: `path, source_url, downloaded_at_utc, rows, first_ts, last_ts, sha256`).
- Spec §8.1 (Server Components; nunca Radix ni `asChild`; tokens sin hex suelto; mensaje canónico; español con tildes, segunda persona) · §10 RNF-04 (RLS) y RNF-07 (UTC en la base, hora de Chile en la UI; un dato que es solo fecha no inventa hora) · DE-07 (IF-01 sin v0, desde §8) · DE-08 (sesión con magic link).
- Issue #7 §Respuestas «Interfaz (RF-15 a RF-17)» (con §8.1 y §8.2, sin v0) y «Pre-registro (RF-02)» (la firma es el merge, la hace `backtest-corrida.yml`); y «si algo de la Spec no alcanza… el supuesto más conservador… en los pendientes del PR» (rótulos de S4).
- Specs hermanas de esta tanda (todas escritas; leídas el 27-nov-2026):
  - `01-spec-RF-15.md` (mismo bloque 7): crea la base de `apps/dashboard` (paquete, `vitest.config.ts` con entorno `node` y JSX, `app/layout.tsx`, `app/globals.css`), `lib/supabase/servidor.ts` con `crearClienteServidor()` y `exigirSesion()`, y `components/ui/alert.tsx` (`role="alert"`, variante `destructive`) y `components/ui/table.tsx`; sus páginas se prueban con `renderToStaticMarkup(await Page(props))`; su §3 NO deja aquí «las pantallas Pre-registro y Datos».
  - `01-spec-RF-16.md` (mismo bloque 7): crea `apps/dashboard/lib/formato.ts` (número es-CL, «—» para nulo, fecha y hora de Chile: su S13 y C21, «01-12-2026» y «12:30»); su C22 prohíbe `use client`, `.rpc(`, `<form` y `onClick` en `apps/dashboard/lib/backtest`; su §3 NO deja aquí «las pantallas Pre-registro y Datos».
  - `01-spec-RF-02.md` (tabla `preregistros` C18; `prereg.md` con su línea `canonical_hash:`, C10 y C11; su §3 NO deja aquí «La pantalla Pre-registro de IF-01»).
  - `01-spec-RF-03.md` (forma del manifiesto C9; su §3 NO deja aquí «La pantalla "Datos" que muestra el manifiesto»).
  - `01-spec-RF-18.md` §3 SÍ (bucket privado `datos-mercado` con una política `select` para `authenticated`, `name = 'data/manifest.json'` y `es_lector()`; sube `data/manifest.json`) y C27.
  - `01-spec-INT-1.md`: §3 SÍ el layout de `/backtest` que llama `exigirSesion()` y pinta el menú (su S1: así se cubren las páginas de RF-16 y RF-17); C1 usa las rutas de C16; C4 y C6 pintan estas páginas dentro del layout; C12 y C13 usan `cargarManifiesto` y `DatosVista`.
- Skills `stack-app` (§Innegociables, §Pantalla y servidor, §Tests y gate), `reglas-proyecto` (§Mensajes, §Cero lógica de negocio en la UI) y `plataforma-datos` (lectura con la clave `publishable` bajo RLS; mocks del cliente).
- Mapa: RF-17 sin ⚠. Premisa medida (FA-48, 27-nov-2026): `apps/` no existe en la rama (Glob `apps/**/*` vacío); `pnpm-workspace.yaml` ya incluye `apps/*`; ninguna migración crea el bucket `datos-mercado`. Nada de RF-17 está hecho. Sin adjuntos.

## 3. Alcance
**SÍ**
- Lector `cargarPreregistro(cliente)`: lee de `preregistros` la fila con `vigente = true` (solo las columnas que la pantalla muestra) con el cliente que recibe por parámetro y devuelve uno de tres estados: con fila, sin fila o error.
- Pantalla `/backtest/preregistro` (Server Component): crea el cliente con `crearClienteServidor()` de RF-15 (clave `publishable`, sesión, bajo RLS); título «Pre-registro»; hash canónico, tag de git, fecha de firma en hora de Chile, quién firmó (= quien mergeó), estado del fuera de muestra y el texto de `prereg.md` (`contenido_md`) como texto preformateado; estado «sin firmar»; estado sin pre-registro; error con el mensaje canónico, también si no se puede crear el cliente.
- Lector `cargarManifiesto(cliente)`: baja `data/manifest.json` del bucket `datos-mercado` con el cliente que recibe y devuelve sus entradas, «vacío» si el objeto no existe o no trae entradas, o error si la descarga falla o el archivo no tiene la forma de RF-03.
- Pantalla `/backtest/datos` (Server Component): crea el cliente igual que Pre-registro; título «Datos»; una tabla con una fila por archivo (archivo, fuente, filas, primer y último timestamp, sha256, descargado el); estado vacío; error con el mensaje canónico, también si no se puede crear el cliente.
- `horaDeChile(iso)` en `apps/dashboard/lib/formato.ts` (el archivo de formato que crea RF-16 en este bloque) para las fechas con hora (RNF-07); una sola implementación de la hora de Chile en la app.
- Ninguna escritura: ni botón, ni formulario, ni RPC, ni `insert`/`update`/`upsert`/`delete`, ni subida a Storage desde estas pantallas (RF-17 «no tiene botón de firma»; §3.2 «Solo lectura»).

**NO**
- La base de la app `apps/dashboard` (su `package.json`, configuración de Next.js y de Vitest con JSX, `app/layout.tsx`, `app/globals.css` con los tokens), el cliente de servidor `lib/supabase/servidor.ts` y los componentes de `components/ui/` como `Alert` y `Table` (→ RF-15 de esta tanda #7 · Spec §3.3 RF-15; `01-spec-RF-15.md` §3 SÍ y §4; ver S1).
- La redirección a `/entrar` sin sesión para estas dos páginas y el menú entre las pantallas de IF-01, con las pruebas de navegación y permisos por rol (→ INT-1 de esta tanda #7 · Spec §3.2 ruta base `/backtest`, §3.3 RF-15 «sin sesión redirige a `/entrar`», §3.4 fila 9; `01-spec-INT-1.md` §3 SÍ «Layout de `/backtest`… llama `exigirSesion()`» y S1).
- Crear el bucket `datos-mercado`, su política de lectura en `storage.objects` y subir ahí `data/manifest.json` (→ RF-18 de esta tanda #7 · Spec §3.3 RF-18, §7.1; `01-spec-RF-18.md` §3 SÍ y C27; ver S2).
- Firmar el pre-registro, crear el tag o poner `oos_corrido` (→ RF-02, RF-10 y RF-18 de esta tanda #7 · Spec §3.3).
- Cualquier migración, tabla, política o RPC: esta RF solo lee lo que dejan RF-02 (`preregistros`) y RF-18 (el manifiesto en Storage).
- Comparar en la pantalla el hash de la base con el `prereg.md` del repo o mostrar un aviso si difieren (la Spec no lo pide: ver §8).
- Mostrar el informe por estrategia de RF-13 (Spec §3.2 no lo nombra en Pre-registro ni en Datos; `01-spec-RF-13.md` §3 NO).
- Renderizar el Markdown de `contenido_md` con una librería, o cualquier dependencia nueva (Markdown, fechas, testing): el texto va preformateado y las fechas con `Intl` (skill `stack-app`: dependencias solo si la spec lo dice).
- Una segunda función de fecha y hora de Chile (p. ej. un `hora-chile.ts` propio): se usa `lib/formato.ts` (FA-125).
- Leer `data/manifest.json` del repo o del disco: la fuente de la pantalla es el manifiesto subido a Storage (Spec §8.2).
- Sentry, `loading.tsx`, `error.tsx` o metadatos de página propios de estas rutas.
- Tocar `packages/**`, `supabase/**`, `package.json` raíz, `pnpm-lock.yaml` o `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/lib/formato.ts` | modificar (lo crea RF-16 en este bloque; crear si aún no existe) | exporta `horaDeChile(iso)` con `Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago' })`; si RF-16 ya dejó ahí una función de fecha y hora de Chile con este comportamiento, `horaDeChile` es esa misma (exportada con este nombre), no una copia (S5) |
| `apps/dashboard/lib/formato.test.ts` | crear (o modificar si ya existe) | C15 |
| `apps/dashboard/lib/backtest/preregistro.ts` | crear | `cargarPreregistro(cliente)` y su tipo de resultado |
| `apps/dashboard/lib/backtest/preregistro.test.ts` | crear | C1–C3 |
| `apps/dashboard/lib/backtest/manifiesto.ts` | crear | `cargarManifiesto(cliente)`, constantes `BUCKET_DATOS = 'datos-mercado'` y `RUTA_MANIFIESTO = 'data/manifest.json'`, validación de la forma |
| `apps/dashboard/lib/backtest/manifiesto.test.ts` | crear | C10–C12 |
| `apps/dashboard/components/backtest/preregistro-vista.tsx` | crear | vista de la pantalla Pre-registro (recibe el resultado del lector; sin estado ni eventos) |
| `apps/dashboard/components/backtest/preregistro-vista.test.tsx` | crear | C4–C9 |
| `apps/dashboard/components/backtest/datos-vista.tsx` | crear | vista de la pantalla Datos (recibe el resultado del lector) |
| `apps/dashboard/components/backtest/datos-vista.test.tsx` | crear | C13, C14, C9 (sin botones) |
| `apps/dashboard/app/backtest/preregistro/page.tsx` | crear | Server Component: `crearClienteServidor()` → `cargarPreregistro` → `PreregistroVista` |
| `apps/dashboard/app/backtest/preregistro/page.test.tsx` | crear | C18 |
| `apps/dashboard/app/backtest/datos/page.tsx` | crear | Server Component: `crearClienteServidor()` → `cargarManifiesto` → `DatosVista` |
| `apps/dashboard/app/backtest/datos/page.test.tsx` | crear | C19 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de RF-17). En los tests el cliente de Supabase es un doble que anota cada llamada
(tabla o bucket, método y argumentos) y nunca sale a la red (RT-08); las vistas y las páginas se pintan con
`renderToStaticMarkup` de `react-dom/server` (sin dependencias de testing nuevas, S7) y se mira el HTML resultante.
En los tests de las páginas el módulo `apps/dashboard/lib/supabase/servidor.ts` de RF-15 está simulado con `vi.mock`
(por su ruta relativa o el alias `@/`): exporta `crearClienteServidor` (devuelve el doble del criterio) y `exigirSesion`
(resuelve un usuario `{ id: "00000000-0000-4000-8000-0000000000aa" }` sin redirigir). «Mensaje canónico» = **«No
pudimos completar la acción. Intenta nuevamente en unos segundos.»** Fila de prueba por defecto (datos inventados):
`canonical_hash` = el valor de la línea `canonical_hash:` de `packages/backtest/config/prereg.md` (lo crea RF-02),
`tag_git = "prereg-2026-11-27"`, `contenido_md = "Texto de prueba del pre-registro"`, `firmado_en = "2026-11-27T15:30:00Z"`,
`firmado_por = "usuario-de-prueba"`, `oos_corrido = false`.

*Lector del pre-registro*
- **C1** · Dado un doble cuyo `from('preregistros')…` devuelve `{ data: <fila de prueba>, error: null }` · Cuando se llama `await cargarPreregistro(doble)` · Entonces el resultado es `{ estado: 'ok', preregistro: <fila de prueba> }`; el doble recibió exactamente un `from` con `'preregistros'`, un `select` cuyo texto contiene `canonical_hash`, `tag_git`, `contenido_md`, `firmado_en`, `firmado_por` y `oos_corrido`, y un `eq('vigente', true)`; y no recibió `rpc`, `insert`, `update`, `upsert`, `delete` ni otro `from`
  · **Verifica:** `apps/dashboard/lib/backtest/preregistro.test.ts` › «C1 · lee la fila vigente de preregistros»
- **C2** · Dado un doble que devuelve `{ data: null, error: null }` · Cuando se llama `cargarPreregistro` · Entonces el resultado es `{ estado: 'vacio' }`
  · **Verifica:** `apps/dashboard/lib/backtest/preregistro.test.ts` › «C2 · sin pre-registro vigente»
- **C3** · Dado (a) un doble que devuelve `{ data: null, error: { message: "detalle interno", code: "PGRST301" } }` y (b) un doble cuya consulta lanza `new Error("detalle interno")` · Cuando se llama `cargarPreregistro` con cada uno · Entonces ambos resultados son `{ estado: 'error' }` (sin más claves: `JSON.stringify` del resultado no contiene `detalle interno` ni `PGRST301`) y la promesa no se rechaza
  · **Verifica:** `apps/dashboard/lib/backtest/preregistro.test.ts` › «C3 · error de la base sin detalles técnicos»

*Vista Pre-registro*
- **C4** · Dado `{ estado: 'ok', preregistro: <fila de prueba> }` · Cuando se renderiza `PreregistroVista` · Entonces el HTML contiene el título «Pre-registro», los rótulos «Hash canónico», «Tag de git», «Fecha de firma», «Firmado por» y «Fuera de muestra», el hash de la línea `canonical_hash:` de `packages/backtest/config/prereg.md` (64 caracteres, leído del archivo en el test), «prereg-2026-11-27», «usuario-de-prueba», «27-11-2026», «12:30», «hora de Chile», «Aún no se corre» y «Texto de prueba del pre-registro» (Spec RF-17: hash vigente igual al de `prereg.md`, la fecha, el tag y quién mergeó)
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C4 · muestra hash, tag, fecha, quién mergeó y el texto»
- **C5** · Dado la fila de prueba con `oos_corrido = true` · Cuando se renderiza `PreregistroVista` · Entonces el HTML contiene «Ya se corrió» y no contiene «Aún no se corre» (Spec §3.2: si el fuera de muestra ya se corrió)
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C5 · fuera de muestra ya corrido»
- **C6** · Dado la fila de prueba con `firmado_en = null`, `firmado_por = null` y `tag_git = null` · Cuando se renderiza `PreregistroVista` · Entonces el HTML contiene «Sin firmar», el hash y el texto; contiene «—» en el lugar del tag y de quién firmó; y no contiene «hora de Chile» ni «null» ni «undefined»
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C6 · pre-registro todavía sin firmar»
- **C7** · Dado la fila de prueba con `contenido_md = "## Reglas\n<script>alert(1)</script>"` · Cuando se renderiza `PreregistroVista` · Entonces el HTML contiene `## Reglas` y `&lt;script&gt;alert(1)&lt;/script&gt;`, no contiene `<script>` y el texto va dentro de un elemento `<pre` (texto preformateado, sin `dangerouslySetInnerHTML`: `grep -c dangerouslySetInnerHTML apps/dashboard/components/backtest/preregistro-vista.tsx` da `0`)
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C7 · el texto del pre-registro se muestra escapado» · y el grep citado
- **C8** · Dado (a) `{ estado: 'vacio' }` y (b) `{ estado: 'error' }` · Cuando se renderiza `PreregistroVista` con cada uno · Entonces (a) contiene «Todavía no hay un pre-registro vigente.» y no contiene «Hash canónico»; (b) contiene `role="alert"` y el texto literal «No pudimos completar la acción. Intenta nuevamente en unos segundos.» y no contiene «Hash canónico»
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C8 · sin pre-registro y error con el mensaje canónico»
- **C9** · Dado cada estado posible de las dos vistas (`PreregistroVista`: los de C4, C5, C6 y C8; `DatosVista`: los de C13 y C14) · Cuando se renderiza · Entonces ningún HTML contiene `<button`, `<form`, `<input` ni la palabra «Firmar» (Spec RF-17: «no tiene botón de firma»; §3.2 acciones «—»)
  · **Verifica:** `apps/dashboard/components/backtest/preregistro-vista.test.tsx` › «C9 · Pre-registro sin botones ni formularios» y `apps/dashboard/components/backtest/datos-vista.test.tsx` › «C9 · Datos sin botones ni formularios»

*Lector del manifiesto*
- **C10** · Dado un doble cuyo `storage.from('datos-mercado').download('data/manifest.json')` devuelve `{ data: new Blob([<JSON>]), error: null }` con `<JSON>` = un arreglo de 2 entradas inventadas, cada una con `path`, `source_url`, `downloaded_at_utc`, `rows`, `first_ts`, `last_ts` y `sha256` (p. ej. `path: "data/raw/yahoo/GSPC/1d/2024-01.json"`, `source_url: "https://ejemplo.invalid/a"`, `downloaded_at_utc: "2026-11-26T20:00:00Z"`, `rows: 21`, `first_ts: "2024-01-02T00:00:00Z"`, `last_ts: "2024-01-31T00:00:00Z"`, `sha256` = `"c"` × 64; la segunda con `rows: 1234`) · Cuando se llama `await cargarManifiesto(doble)` · Entonces el resultado es `{ estado: 'ok', entradas: [<las 2 entradas, en el mismo orden>] }`; el doble recibió exactamente un `storage.from` con `'datos-mercado'` y un `download` con `'data/manifest.json'`; y no recibió `upload`, `remove`, `update`, `from` de tablas ni `rpc`
  · **Verifica:** `apps/dashboard/lib/backtest/manifiesto.test.ts` › «C10 · baja data/manifest.json del bucket datos-mercado»
- **C11** · Dado (a) un doble cuyo `download` devuelve `{ data: null, error: { message: "Object not found", statusCode: "404" } }` y (b) uno que devuelve un `Blob` con `[]` · Cuando se llama `cargarManifiesto` con cada uno · Entonces ambos resultados son `{ estado: 'vacio' }`
  · **Verifica:** `apps/dashboard/lib/backtest/manifiesto.test.ts` › «C11 · sin manifiesto o sin entradas»
- **C12** · Dado, por separado: (a) `download` que devuelve `{ data: null, error: { message: "detalle interno", statusCode: "500" } }`; (b) `download` que lanza `new Error("detalle interno")`; (c) un `Blob` con el texto `{no es json`; (d) un `Blob` con `{"entradas":[]}` (raíz que no es arreglo); (e) un `Blob` con un arreglo cuya única entrada no trae `sha256` · Cuando se llama `cargarManifiesto` con cada uno · Entonces los cinco resultados son `{ estado: 'error' }` (`JSON.stringify` del resultado no contiene `detalle interno`) y la promesa no se rechaza
  · **Verifica:** `apps/dashboard/lib/backtest/manifiesto.test.ts` › «C12 · descarga fallida o manifiesto con otra forma»

*Vista Datos*
- **C13** · Dado `{ estado: 'ok', entradas: <las 2 entradas de C10> }` · Cuando se renderiza `DatosVista` · Entonces el HTML contiene el título «Datos», una `<table` con los encabezados «Archivo», «Fuente», «Filas», «Primer timestamp (UTC)», «Último timestamp (UTC)», «sha256» y «Descargado el (hora de Chile)», en ese orden; 2 filas de datos con `data/raw/yahoo/GSPC/1d/2024-01.json`, `https://ejemplo.invalid/a`, «21», «1.234», `2024-01-02T00:00:00Z`, `2024-01-31T00:00:00Z`, los 64 caracteres `c`, «26-11-2026» y «17:00» (Spec §3.2 «Datos»: por archivo, fuente, filas, primer y último timestamp, sha256, descargado el)
  · **Verifica:** `apps/dashboard/components/backtest/datos-vista.test.tsx` › «C13 · tabla del manifiesto»
- **C14** · Dado (a) `{ estado: 'vacio' }` y (b) `{ estado: 'error' }` · Cuando se renderiza `DatosVista` con cada uno · Entonces (a) contiene «Todavía no hay datos descargados.» y no contiene `<table`; (b) contiene `role="alert"` y el texto literal «No pudimos completar la acción. Intenta nuevamente en unos segundos.» y no contiene `<table`
  · **Verifica:** `apps/dashboard/components/backtest/datos-vista.test.tsx` › «C14 · sin datos y error con el mensaje canónico»

*Hora de Chile (RNF-07)*
- **C15** · Dado `"2026-11-27T15:30:00Z"` (verano de Chile, UTC−3), `"2026-07-15T15:30:00Z"` (invierno, UTC−4), `null` y `"no-es-fecha"` · Cuando se llama `horaDeChile` (importada de `apps/dashboard/lib/formato.ts`) con cada uno · Entonces el primero contiene «27-11-2026» y «12:30», el segundo contiene «15-07-2026» y «11:30», y los dos últimos devuelven exactamente «—»
  · **Verifica:** `apps/dashboard/lib/formato.test.ts` › «C15 · hora de Chile con cambio de horario»

*Páginas*
- **C16** · Dado las dos páginas · Cuando se buscan sus piezas · Entonces `apps/dashboard/app/backtest/preregistro/page.tsx` nombra `crearClienteServidor`, `cargarPreregistro` y `PreregistroVista`; `apps/dashboard/app/backtest/datos/page.tsx` nombra `crearClienteServidor`, `cargarManifiesto` y `DatosVista`; y ninguno de los archivos de §4 que no son test contiene `"use client"` ni `'use client'` (Server Components, Spec §8.1; rutas de Spec §3.2, las que enlaza el menú de INT-1 C1)
  · **Verifica:** `grep -c "crearClienteServidor" apps/dashboard/app/backtest/preregistro/page.tsx`, `grep -c "cargarPreregistro" apps/dashboard/app/backtest/preregistro/page.tsx` y `grep -c "PreregistroVista" apps/dashboard/app/backtest/preregistro/page.tsx` dan ≥ 1 cada uno · `grep -c "crearClienteServidor" apps/dashboard/app/backtest/datos/page.tsx`, `grep -c "cargarManifiesto" apps/dashboard/app/backtest/datos/page.tsx` y `grep -c "DatosVista" apps/dashboard/app/backtest/datos/page.tsx` dan ≥ 1 cada uno · `grep -lE "[\"']use client[\"']" apps/dashboard/app/backtest/preregistro/page.tsx apps/dashboard/app/backtest/datos/page.tsx apps/dashboard/components/backtest/preregistro-vista.tsx apps/dashboard/components/backtest/datos-vista.tsx apps/dashboard/lib/backtest/preregistro.ts apps/dashboard/lib/backtest/manifiesto.ts apps/dashboard/lib/formato.ts` (sin `-r`: solo esos siete archivos, ninguno en la carpeta de informes de la tarea) sin salida (código 1)
- **C17** · Dado los archivos de §4 que no son test · Cuando se buscan escrituras, secretos e infracciones de interfaz · Entonces no aparece ninguna llamada de escritura ni la clave secreta (`.rpc(`, `.insert(`, `.update(`, `.upsert(`, `.delete(`, `.upload(`, `.remove(`, `firmar_preregistro`, `SUPABASE_SECRET_KEY`, `service_role`) ni `@radix-ui`, `asChild` o un color hex suelto (Spec §8.1; skill `stack-app` §Innegociables; skill `plataforma-datos`: la UI lee con la `publishable` bajo RLS)
  · **Verifica:** `grep -nE "\.(rpc|insert|update|upsert|delete|upload|remove)\(|firmar_preregistro|SUPABASE_SECRET_KEY|service_role|@radix-ui|asChild|#[0-9A-Fa-f]{3,8}\b" apps/dashboard/app/backtest/preregistro/page.tsx apps/dashboard/app/backtest/datos/page.tsx apps/dashboard/components/backtest/preregistro-vista.tsx apps/dashboard/components/backtest/datos-vista.tsx apps/dashboard/lib/backtest/preregistro.ts apps/dashboard/lib/backtest/manifiesto.ts apps/dashboard/lib/formato.ts` (sin `-r`: solo esos siete archivos, ninguno en la carpeta de informes de la tarea) sin salida (código 1) · y `git diff origin/dev...HEAD --stat -- 'apps/dashboard/app/backtest/preregistro' 'apps/dashboard/app/backtest/datos' ':(exclude).fabrica'` muestra solo los dos `page.tsx` y los dos `page.test.tsx`
- **C18** · Dado `crearClienteServidor` simulado que devuelve el doble de C1 · Cuando se pinta `renderToStaticMarkup(await PreregistroPage())` (el `default` de `apps/dashboard/app/backtest/preregistro/page.tsx`) · Entonces el HTML contiene «Pre-registro», «prereg-2026-11-27» y «usuario-de-prueba» y el doble recibió `from('preregistros')`; y dado `crearClienteServidor` simulado para lanzar `new Error("SUPABASE_URL no definida")`, el HTML contiene `role="alert"` con el mensaje canónico, no contiene `SUPABASE` ni «Hash canónico» y la página no lanza (skill `reglas-proyecto` §Mensajes; mismo camino que RF-15 C4)
  · **Verifica:** `apps/dashboard/app/backtest/preregistro/page.test.tsx` › «C18 · la página Pre-registro lee con el cliente de la sesión»
- **C19** · Dado `crearClienteServidor` simulado que devuelve el doble de C10 · Cuando se pinta `renderToStaticMarkup(await DatosPage())` (el `default` de `apps/dashboard/app/backtest/datos/page.tsx`) · Entonces el HTML contiene «Datos», una `<table` con `data/raw/yahoo/GSPC/1d/2024-01.json` y el doble recibió `storage.from('datos-mercado')` y `download('data/manifest.json')`; y dado `crearClienteServidor` simulado para lanzar `new Error("SUPABASE_URL no definida")`, el HTML contiene `role="alert"` con el mensaje canónico, no contiene `SUPABASE` ni `<table` y la página no lanza
  · **Verifica:** `apps/dashboard/app/backtest/datos/page.test.tsx` › «C19 · la página Datos baja el manifiesto con el cliente de la sesión»

Regla D: **no aplica** (ninguna de las dos pantallas tiene una mutación; RF-17 y §3.2 «Solo lectura»).

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno irreversible. Las pantallas solo leen: `preregistros` por la API con la sesión del usuario (RLS, `es_lector()`, RF-02 C18) y un objeto de Storage. No escriben en la base, en Storage ni en el orquestador (n8n no existe en la Tanda 1). Los tests usan dobles del cliente; nunca `iapro-dev`, `iapro-qa` ni prd.
- **Riesgo de seguridad:** la lectura usa el cliente de servidor de RF-15 con la clave `publishable` y la sesión (skill `plataforma-datos`); nunca la `SUPABASE_SECRET_KEY` (C17). El texto del pre-registro se muestra escapado (C7). Los errores no exponen el cuerpo del servicio, códigos Postgres ni nombres de variables (C3, C8, C12, C14, C18, C19). Si el bucket `datos-mercado` quedara con una política `using (true)` o legible por `anon`, sería hallazgo bloqueante de RF-18, no de esta RF. Sin sesión, la redirección la pone el layout de INT-1 (C4 de INT-1); RLS sigue como segunda capa.
- **Nivel esperado: bajo** por los archivos de esta RF (componentes, `lib/` pura, páginas de `app/backtest/**` que no son `app/api/**`, y tests). Lo subiría a medio un Route Handler o un archivo de `app/api/**` (fuera de alcance) y a alto tocar `package.json`, `pnpm-lock.yaml`, `vitest.config.ts`, la configuración de Next.js o `supabase/migrations/**` (fuera de alcance). La tanda entera es **alta** igual (llave, `packages/backtest/config/**`, migraciones y dependencias de otras RF): nunca auto-merge.
- **S1** · RF-15 (mismo bloque 7, se construye antes) deja la base de `apps/dashboard`, Vitest con entorno `node` y JSX, `crearClienteServidor()` y `exigirSesion()` en `apps/dashboard/lib/supabase/servidor.ts`, y `Alert` (con `role="alert"`, variante `destructive`) y `Table` en `components/ui/`. Las páginas de esta RF usan ese cliente; los lectores lo reciben por parámetro, con un tipo estructural mínimo, para probarse con un doble. La sesión para `/backtest/preregistro` y `/backtest/datos` la exige el layout de INT-1, no estas páginas · Fuente: `01-spec-RF-15.md` §3 SÍ y §4; `01-spec-INT-1.md` §3 SÍ y S1; Spec §3.3 RF-15, §3.2.
- **S2** · El manifiesto que lee la pantalla es el objeto `data/manifest.json` del bucket `datos-mercado`; lo sube la corrida de Actions, y RF-18 crea el bucket privado y su única política de lectura en `storage.objects`, para `authenticated` con `es_lector()` y acotada a ese objeto · Fuente: Spec §8.2 «`data/manifest.json` (subido a Storage)», §7.1 «bucket `datos-mercado/`… con el mismo manifiesto», §3.3 RF-18; `01-spec-RF-18.md` §3 SÍ y C27; `01-spec-INT-1.md` §Qué la destrabó y C12.
- **S3** · La raíz de `manifest.json` es un arreglo de entradas con las 7 claves de RF-03 (`rows` número; el resto texto); otra forma es error (C12) · Fuente: Spec §3.3 RF-03; `01-spec-RF-03.md` §3 SÍ y C9 (P3).
- **S4** · Rótulos y textos de estado que la Spec no da literalmente (no cambian ninguna regla de trading): «Hash canónico», «Tag de git», «Fecha de firma», «Firmado por», «Fuera de muestra», «Ya se corrió», «Aún no se corre», «Sin firmar», «Todavía no hay un pre-registro vigente.», «Archivo», «Fuente», «Filas», «Primer timestamp (UTC)», «Último timestamp (UTC)», «sha256», «Descargado el (hora de Chile)», «Todavía no hay datos descargados.». Van a los pendientes del PR para que Sergio los vea · Fuente: Spec §3.2 y §8.2 (nombres de los datos), §8.1 (español, tuteo); issue #7 §Respuestas («el supuesto más conservador… en los pendientes del PR»).
- **S5** · Fechas: `firmado_en` y `downloaded_at_utc` se muestran en hora de Chile (`America/Santiago`, con su cambio de horario) con fecha `dd-mm-aaaa` y hora `HH:mm`, el mismo formato de RF-16 («01-12-2026» y «12:30»), con una sola implementación en `lib/formato.ts`; `first_ts` y `last_ts` se muestran tal como vienen en el manifiesto, rotulados «(UTC)», porque son instantes de velas cuya fecha cambiaría al convertirlos («un dato que es solo fecha no inventa hora») · Fuente: Spec §10 RNF-07; `01-spec-RF-16.md` S13 y C21; FA-125 (reutilizar lo que existe).
- **S6** · «Quién mergeó» es `firmado_por` y «la fecha» es `firmado_en` de la fila vigente; sin firma se muestra «Sin firmar» (no la fecha de creación de la fila) · Fuente: Spec §3.3 RF-02 («`firmado_por` = quien mergeó»), RF-17, §6.2 `preregistros`.
- **S7** · Las vistas y las páginas se prueban con `renderToStaticMarkup` de `react-dom/server` (viene con React; sin `@testing-library/*`), porque no tienen estado ni eventos; es la misma forma que usa RF-15 · Fuente: skill `stack-app` §Tests y gate («sin dependencias de testing nuevas»); `01-spec-RF-15.md` §5 y S9.
- **S8** · «No existe el objeto» se reconoce por un error de Storage con `statusCode` o `status` 404, o con un `message` que contiene «not found» (sin distinguir mayúsculas); cualquier otro error es error (C11, C12). Así, antes de la primera corrida de RF-18 la pantalla dice que no hay datos en vez de mostrar el mensaje de error · Fuente: Spec §8.1 (mensaje canónico solo para error de red o servidor); supuesto conservador del issue #7 §Respuestas.
- **S9** · Los tests de la vista Pre-registro leen `packages/backtest/config/prereg.md` (de RF-02, bloque 1) para el hash de C4; si el archivo no existiera al construir el bloque 7, C4 falla y es un pendiente de RF-02, no de esta RF · Fuente: `01-spec-RF-02.md` §4, C10 y C11.
- **S10** · Si al construir el bloque 7 RF-16 aún no dejó `lib/formato.ts`, esta RF lo crea con `horaDeChile` y RF-16 lo amplía después (un solo constructor en el bloque); nunca quedan dos archivos de formato · Fuente: `01-spec-RF-16.md` §4 («crear (o modificar si RF-15 lo crea en el bloque)»); referencia §Tanda (etapas 2–6 por bloque).

## 7. Preguntas abiertas
- P1 · ¿La spec de RF-15 deja en su SÍ la base de `apps/dashboard` y el cliente de servidor (S1)? Resuelto el 27-nov-2026: `01-spec-RF-15.md` §3 SÍ y §4 los traen; la redirección sin sesión de estas páginas la trae `01-spec-INT-1.md` §3 SÍ (layout) · **Bloquea:** no (resuelto) · **Se resuelve con:** `01-spec-RF-15.md` §3 y §4; `01-spec-INT-1.md` §3 SÍ, S1 y C4.
- P2 · ¿La spec de RF-18 deja en su SÍ el bucket privado `datos-mercado` con política de lectura para `authenticated` con `es_lector()` y la subida de `data/manifest.json` (S2)? Resuelto el 27-nov-2026 al desbloquear #7: `01-spec-RF-18.md` §3 SÍ y C27 lo traen · **Bloquea:** no (resuelto) · **Se resuelve con:** `01-spec-RF-18.md` (Spec §3.3 RF-18, §7.1) y `01-spec-INT-1.md` C12.
- P3 · ¿El constructor de RF-03 deja la raíz de `manifest.json` como arreglo (S3)? Si deja un objeto, el lector de esta RF lo trata como error y INT-1 C13 lo detecta · **Bloquea:** no · **Se resuelve con:** `01-spec-RF-03.md` §3 SÍ y C9, y el código de `packages/backtest/src/datos/manifiesto.ts` al construir.

## 8. Fuera de la Spec
- Un aviso en la pantalla Pre-registro cuando el hash de la base no coincide con el `prereg.md` del repo: la Spec pide mostrar el hash vigente (RF-17) y deja la igualdad a la orden `prereg` (RF-02 C16); no entra.
