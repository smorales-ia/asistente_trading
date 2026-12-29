# Spec · tarea 132 · RF-38 · Simulador `scripts/tv-sim.ts` (webhook de TradingView)

Estado: LISTA

- **Interfaz:** transversal (Flujo B de IF-02: lo que llega a `ingest`) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 (tanda, bloque 2 «ingesta y detección», con RF-21, RF-22 y RF-23)

## 1. Objetivo
Un script de línea de comandos que hace de TradingView: lee un archivo con uno o varios avisos (el JSON que manda el
Pine), les agrega el secreto `k` y los envía por POST a la Edge Function `ingest` local o de `dev`. Puede repetir cada
aviso (el reintento duplicado), mandarlo como señal «ninguna», mandar un secreto malo o una IP elegida, y dice con su
código de salida si cada respuesta fue la esperada. Es la herramienta con que se prueba de punta a punta RF-21 y RF-23
(Spec §4.3 RF-38), sin TradingView y sin tocar prd.

## 2. Contexto (fuentes)
- **Spec §4.3 RF-38**: «envía fixtures al webhook (local o `dev`) con el secreto, simula reintentos duplicados y señales
  «ninguna»» · «Listo cuando»: «Es la herramienta del gate para RF-21 y RF-23». Mapa: RF-38 sin ⚠.
- **Spec §4.3 RF-21** («Listo cuando»: un fixture y su duplicado dejan una sola fila; secreto malo → 401; IP fuera de
  lista → 403) y **RF-23** (señal «ninguna» → latido) · **§4.2 Flujo B** · **§2.5** (árbol: `scripts/tv-sim.ts`).
- **Spec §7.2** fila Webhook: POST, corte a los 3 s, IPs `52.89.214.238`, `34.212.75.30`, `54.218.53.128`, `52.32.178.7`,
  sin cabeceras personalizadas, el secreto va **dentro** del JSON (`k`) · **§11 RT-05**.
- **Spec §4.3 RF-30**: campos del aviso (`v, s, sym, t, c, ema20, ema50, ema200, rsi14, atr14, hi, lo, k`).
- **Spec §12** (línea 999): el `k` es la variable `TV_SECRET` (Doppler y `supabase secrets`) · **§12.3** (instalación
  local: `pnpm tsx scripts/tv-sim.ts <fixture>` después de `functions serve`; ver S1) · **§12.6 regla 6** (la prueba
  de portabilidad de la integración de la Tanda 2: «`tv-sim` produce una señal, IF-02 la muestra»).
- **§11 RT-08** (nunca se escribe a prd desde scripts; tests con mocks) · **RNF-04** (secretos nunca en código, tests,
  logs ni informes) · **RNF-03** (duplicados no duplican filas: lo asegura `ingest`, aquí solo se provoca).
- `docs/brain/ambientes.md` (`SUPABASE_URL` de `dev`; las sesiones y los tests solo ven `dev`; Node 22.23.5 en el PC) ·
  `supabase/config.toml:12-15` (`[api]` `port = 54321`: la URL local).
- Skills: `plataforma-datos` (nunca prd ni `iapro-qa`; URL y claves desde el entorno, nunca un ref ni una URL de proyecto
  fijos en el código; mocks siempre), `stack-app` (sin dependencias nuevas; `node --test` para los `*.check.mjs` del
  producto; tests sin red), `plataforma-automatizacion` (ninguna llamada real desde un test).
- Specs hermanas leídas: **RF-21** (su §3 NO deja aquí «`scripts/tv-sim.ts` y la prueba de punta a punta "un fixture y
  su duplicado: una sola fila" contra la función servida» y su P2 «¿cómo pasa tv-sim el filtro de IP?»; IP = primer valor
  de `x-forwarded-for`, S2; sin cabecera → 403, C1; duplicado → 200, C6; solo POST, C10); **RF-22** (su NO: «El simulador
  `scripts/tv-sim.ts` (→ #132 · RF-38)», está en el SÍ de esta); **RF-23** (su NO nombra el simulador como de RF-38). Grep
  `→ #132 · RF-38` en las specs de la tanda: solo la línea de RF-22. Ninguna otra spec deja trabajo aquí.
- Premisa medida (FA-48): `scripts/tv-sim.ts` no existe (Glob `scripts/*`: sin archivos sueltos); `package.json` no tiene
  `tsx` (devDependencies: `deno`, `typescript`, `vitest`); `packages/backtest/package.json` corre TypeScript con `node
  src/cli.ts` (tipos borrados por Node 22) y `scripts/producto/montecarlo-paridad.ts` con `pnpm exec deno run`;
  `scripts/producto/test-hooks.mjs:13,45` corre con `node --test` todo `scripts/producto/*.check.mjs` (paso `test:hooks`
  del gate); `packages/radar-core/fixtures/` no tiene `e1/` ni `e5/` (solo `casos/`, `estadistica/`, `indicadores/`,
  `clasificacion/`). Nada de RF-38 está hecho.
- Pedido: sin adjuntos. Issue #132 sin «Respuestas».

## 3. Alcance
**SÍ**
- `scripts/tv-sim.ts`, que corre con `node scripts/tv-sim.ts <archivo> [opciones]` (S1), solo con módulos `node:*` (sin
  `node_modules`), y exporta `simular(entrada)` con lo que necesita inyectado (`argv`, `env`, `fetch`, `leer`, `escribir`)
  para probarlo sin red. Al cargarse como módulo no envía nada: solo corre si `process.argv[1]` termina en `tv-sim.ts`.
  Sin argumentos escribe una ayuda que empieza con `uso:` y sale con código 2.
- Archivo de entrada: JSON con un aviso (objeto) o una lista no vacía de avisos (objetos). Cada aviso se manda **tal cual**
  (mismas claves y valores, mismo orden de la lista), salvo `k` (y `s` con `--ninguna`): tv-sim no traduce `t`, `sym` ni
  ningún otro campo (S3).
- `k` = `TV_SECRET` del entorno, siempre; si el aviso del archivo trae `k`, se reemplaza. `TV_SECRET` vacío o sin definir
  → código 2, sin enviar nada.
- Destino `--destino local` (por defecto): `http://127.0.0.1:54321/functions/v1/ingest` (S2). `--destino dev`:
  `<SUPABASE_URL>/functions/v1/ingest`, con `SUPABASE_URL` del entorno sin la barra final; sin `SUPABASE_URL` → código 2.
  Cualquier otro valor de `--destino` → código 2. No existe una opción para dar una URL a mano.
- Freno de prd (RT-08): si `DOPPLER_CONFIG` o `DOPPLER_ENVIRONMENT` del entorno valen `prd`, código 2 sin enviar nada, con
  cualquier destino (S4).
- Cada envío: `POST`, cabecera `content-type: application/json`, cuerpo = el aviso con `k` serializado con
  `JSON.stringify`, y corte a los 3 s como TradingView (`signal` de `AbortSignal.timeout(3000)`, Spec §7.2).
- IP: `--ip <ip>` agrega `x-forwarded-for: <ip>`. Sin `--ip`, en `local` va `x-forwarded-for: 52.89.214.238` (primera IP de
  §7.2, para que `ingest` local no responda 403, RF-21 C1) y en `dev` no va la cabecera (P1). `--ip` sin valor → código 2.
- `--duplicado`: cada aviso se envía dos veces seguidas con el mismo cuerpo, byte a byte (el reintento de TradingView).
- `--ninguna`: cada aviso se envía con `s` = `ninguna` (RF-23: la señal «ninguna» deja el latido).
- `--secreto-malo`: `k` = un texto no vacío distinto de `TV_SECRET` (para el 401 de RF-21).
- `--esperar <código>`: código HTTP esperado en todas las respuestas (por defecto 200); valor que no es un entero de 100
  a 599, o sin valor → código 2.
- Envía todos los avisos aunque uno falle. Por cada envío escribe una línea `[i/N] <s> <sym> <t> → <código> en <ms> ms`, o
  `[i/N] <s> <sym> <t> → sin respuesta (<motivo>)` si `fetch` rechaza (`corte a los 3 s` si el error se llama
  `TimeoutError` o `AbortError`; si no, `error de red`); al final, `tv-sim: <aciertos>/<N> con el código esperado
  <esperado>`. `N` cuenta los envíos (con `--duplicado`, el doble de avisos).
- Código de salida: 0 si todas las respuestas traen el código esperado; 1 si alguna no o si alguna no tuvo respuesta; 2
  por un error de uso o de entrada (sin archivo, archivo que no se lee, JSON inválido, lista vacía, elemento que no es
  objeto, opción desconocida, destino o entorno no válidos), antes de enviar nada.
- Ninguna línea escrita (ni de error) contiene el valor de `TV_SECRET`, el `k` del archivo ni el `k` del secreto malo; los
  mensajes de error nombran la variable (`TV_SECRET`, `SUPABASE_URL`), nunca su valor. No escribe el cuerpo enviado ni el
  de la respuesta.
- Prueba `scripts/producto/tv-sim.check.mjs` (`node --test`; la corre `pnpm test:hooks` del gate sin tocar
  `gate-paso.mjs`, S5), con `fetch` simulado y datos inventados.

**NO**
- La Edge Function `ingest`, su filtro de IP, su validación de `k` y su `on conflict` (→ #132 · RF-21 · Spec §4.3; está en
  el SÍ de `01-spec-RF-21.md`). Tampoco abrir en `ingest` una excepción de IP para el simulador (P1).
- La Edge Function `detectar` y el latido en `alertas_tv` (→ #132 · RF-23 · Spec §4.3; en el SÍ de `01-spec-RF-23.md`) y el
  trigger que la lanza (→ #132 · RF-22 · Spec §4.3; en el SÍ de `01-spec-RF-22.md`).
- Correr tv-sim contra la función servida (`pnpm supabase start` + `functions serve`, necesita Docker, que la nube de la
  fábrica no tiene) o contra `iapro-dev` dentro de esta tarea: ningún test ni sesión del constructor envía un pedido real.
  La prueba de punta a punta («un fixture y su duplicado: una sola fila», «tv-sim produce una señal») es de la integración
  de la tanda (Spec §12.6 regla 6; INT-1 se escribe al final y lee esta spec) y un pendiente del PR para Sergio (§6).
- Crear archivos de avisos de ejemplo o fixtures (`packages/radar-core/fixtures/**`): el formato del aviso que esperan
  `ingest` y `detectar` aún no calza entre sus specs (P3) y los fixtures de E5 se generan fuera de la nube (RT-12).
- Leer los fixtures de operaciones de §7.5 (`*_trades.json`) y armar el aviso desde una operación (P2).
- Reintentar solo ante 5xx como TradingView: el duplicado se pide con `--duplicado`, no se infiere.
- Agregar `tsx` u otra dependencia, o tocar `package.json`, `pnpm-lock.yaml`, `scripts/producto/gate-paso.mjs`,
  `scripts/producto/test-hooks.mjs`, `.github/**`, `supabase/**` o `docs/**` (la Spec §12.3 queda como está: P4).
- Leer archivos de variables de entorno del disco: tv-sim solo mira el `env` que recibe (`process.env` al correr).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `scripts/tv-sim.ts` | crear | CLI: `simular({ argv, env, fetch, leer, escribir })` → `Promise<number>` exportada; destinos `local`/`dev`, freno de prd, opciones, envíos y líneas de salida; arranque solo si `process.argv[1]` termina en `tv-sim.ts` |
| `scripts/producto/tv-sim.check.mjs` | crear | `node --test` de C1–C15 con `fetch`, `leer` y `escribir` simulados y un proceso real sin red (C14) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto ·
CE3 `brain:check` sin errores · CE4 no aplica (no toca `n8n/workflows/prd/**`).

**Del cambio** (solo lo propio de esta tarea). Datos inventados de todos los casos:
- `env = { TV_SECRET: 'k-prueba-123' }` salvo que el caso diga otra cosa;
- «aviso A» = `{"v":1,"s":"largo","sym":"OANDA:XAUUSD","t":1798063200000,"c":2650.5,"ema20":2640.1,"ema50":2620.3,"ema200":2500.7,"rsi14":55.2,"atr14":30.4,"hi":2700,"lo":2600}`;
  «aviso B» = el aviso A con `"t":1798149600000`;
- `leer` simulado devuelve el texto del archivo del caso; `escribir` simulado junta las líneas en orden;
- `fetch` simulado registra cada llamada (URL y opciones) y resuelve `new Response('{"ok":true}', { status: 200 })` salvo
  que el caso diga otra cosa; las cabeceras de una llamada se leen con `new Headers(opciones.headers)`.

Sin pantalla ni botón: no aplica Regla D ni el mensaje canónico de la UI; el camino de error es el código de salida y la
línea escrita.
- **C1** · Dado un archivo con el aviso A y `argv = ['a.json']` · Cuando se llama `simular` · Entonces devuelve 0; `fetch`
  se llamó una vez, con la URL `http://127.0.0.1:54321/functions/v1/ingest`, `method` `POST`, cabeceras `content-type:
  application/json` y `x-forwarded-for: 52.89.214.238`, y un `signal` que es instancia de `AbortSignal`; `JSON.parse` del
  cuerpo es igual (`deepStrictEqual`) al aviso A más `k: 'k-prueba-123'`; y se escribieron exactamente dos líneas: la
  primera calza con `/^\[1\/1\] largo OANDA:XAUUSD 1798063200000 → 200 en \d+ ms$/` y la segunda es
  `tv-sim: 1/1 con el código esperado 200`
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C1 · un aviso a local con el secreto y la IP de TradingView»
- **C2** · Dado un archivo con la lista `[aviso A, aviso B]` · Cuando se llama `simular` con `argv = ['a.json']` · Entonces
  devuelve 0, `fetch` se llamó dos veces, la primera con el `t` del aviso A y la segunda con el del aviso B, y las dos
  primeras líneas empiezan con `[1/2]` y `[2/2]`
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C2 · una lista se envía entera y en orden»
- **C3** · Dado el archivo `[aviso A, aviso B]` · Cuando se llama con `argv = ['a.json', '--duplicado']` · Entonces `fetch`
  se llamó 4 veces en el orden A, A, B, B; el cuerpo (texto) de la 1.ª es idéntico (`===`) al de la 2.ª y el de la 3.ª al de
  la 4.ª; devuelve 0 y la última línea es `tv-sim: 4/4 con el código esperado 200`
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C3 · --duplicado repite cada aviso con el mismo cuerpo»
- **C4** · Dado el archivo con el aviso A · Cuando se llama con `argv = ['a.json', '--ninguna']` · Entonces el cuerpo
  enviado tiene `s: 'ninguna'`, `k: 'k-prueba-123'` y las otras 12 claves del aviso A con sus mismos valores
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C4 · --ninguna manda la señal ninguna»
- **C5** · Dado `env = { TV_SECRET: 'k-prueba-123', SUPABASE_URL: 'https://proyecto-prueba.example.test/' }` · Cuando se
  llama con `argv = ['a.json', '--destino', 'dev']` y, aparte, con `argv = ['a.json', '--destino', 'dev', '--ip',
  '52.32.178.7']` · Entonces en los dos `fetch` recibe la URL `https://proyecto-prueba.example.test/functions/v1/ingest`;
  en el primero las cabeceras no traen `x-forwarded-for` y en el segundo traen `x-forwarded-for: 52.32.178.7`; y con
  `argv = ['a.json', '--ip', '203.0.113.5']` (destino local) la cabecera es `x-forwarded-for: 203.0.113.5`
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C5 · destino dev desde SUPABASE_URL e IP elegida»
- **C6** · Dado el archivo con el aviso A · Cuando se llama con `--destino dev` y un `env` sin `SUPABASE_URL`, y aparte con
  `--destino prd`, `--destino qa` y `--destino https://otro.example.test` · Entonces los cuatro devuelven 2, `fetch` no se
  llamó, y una línea del primero nombra `SUPABASE_URL`
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C6 · destino sin URL o desconocido → 2 sin enviar»
- **C7** · Dado el archivo con el aviso A y `env` con `DOPPLER_CONFIG: 'prd'` (y aparte con `DOPPLER_ENVIRONMENT: 'prd'`),
  más `TV_SECRET` y el `SUPABASE_URL` del C5 · Cuando se llama con `argv = ['a.json']` y con `argv = ['a.json', '--destino',
  'dev']` · Entonces los cuatro devuelven 2 y `fetch` no se llamó
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C7 · con el entorno de prd no envía nada»
- **C8** · Dado el archivo con el aviso A y `env = {}` (y aparte `env = { TV_SECRET: '' }`) · Cuando se llama con
  `argv = ['a.json']` · Entonces los dos devuelven 2, `fetch` no se llamó y una línea nombra `TV_SECRET`
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C8 · sin TV_SECRET → 2 sin enviar»
- **C9** · Dado `leer` que rechaza con `Error('ENOENT')`, y aparte archivos con el texto `no es json`, con `[]`, con `[1]`,
  con `"texto"` y con `[aviso A, null]`, y aparte `argv = []`, `argv = ['a.json', '--opcion-rara']` y `argv = ['a.json',
  '--ip']` · Cuando se llama `simular` en cada caso · Entonces todos devuelven 2 y `fetch` no se llamó en ninguno; con
  `argv = []` la primera línea empieza con `uso:`
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C9 · entrada inválida → 2 sin enviar»
- **C10** · Dado el archivo con el aviso A y `fetch` que responde 401 · Cuando se llama con `argv = ['a.json',
  '--secreto-malo', '--esperar', '401']` · Entonces devuelve 0, el `k` del cuerpo enviado es un texto no vacío distinto de
  `k-prueba-123`, y la última línea es `tv-sim: 1/1 con el código esperado 401`
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C10 · --secreto-malo con el 401 esperado»
- **C11** · Dado el archivo `[aviso A, aviso B]` y `fetch` que responde 200 al primero y 500 al segundo · Cuando se llama
  con `argv = ['a.json']` · Entonces devuelve 1, `fetch` se llamó 2 veces, la segunda línea calza con `/→ 500 en \d+ ms$/` y
  la última es `tv-sim: 1/2 con el código esperado 200`; con `fetch` que responde 403 y `argv = ['a.json', '--esperar',
  '403']` devuelve 0; y con `--esperar abc`, `--esperar 99` o `--esperar` sin valor devuelve 2 sin llamar a `fetch`
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C11 · código esperado y código de salida»
- **C12** · Dado el archivo `[aviso A, aviso B]` y `fetch` que rechaza el primero con un error de `name` `TimeoutError` y el
  segundo con `new TypeError('fetch failed')` · Cuando se llama con `argv = ['a.json']` · Entonces devuelve 1, `fetch` se
  llamó 2 veces, la primera línea termina en `→ sin respuesta (corte a los 3 s)` y la segunda en `→ sin respuesta (error de
  red)`
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C12 · sin respuesta: corte a los 3 s o error de red»
- **C13** · Dado un archivo con el aviso A más `"k":"k-del-archivo"` · Cuando se llama con `argv = ['a.json']` y luego se
  repiten los casos de C1 a C12 · Entonces el `k` enviado en el primero es `k-prueba-123` (el del archivo se reemplaza), y
  ninguna línea escrita en ningún caso contiene `k-prueba-123`, `k-del-archivo` ni el `k` que mandó `--secreto-malo` en C10
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C13 · el secreto nunca se escribe»
- **C14** · Dado el proceso real `node scripts/tv-sim.ts` lanzado desde la raíz del repo con un entorno sin `TV_SECRET` ·
  Cuando se corre sin argumentos, y aparte con `/no/existe/aviso.json` · Entonces los dos terminan con código 2 sin salir a
  la red, y la salida del primero contiene `uso:`; además, importar `scripts/tv-sim.ts` desde la prueba no escribe nada en
  la consola ni llama al `fetch` global
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C14 · corre con node y al importarse no envía nada»
- **C15** · Dado `scripts/tv-sim.ts` · Cuando se leen sus importaciones (cada `import` en una sola línea) y sus textos fijos
  · Entonces `grep -E "^import " scripts/tv-sim.ts | grep -vE "from 'node:[a-z/_]+'"` no imprime nada; `grep -nE
  "vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co" scripts/tv-sim.ts` no imprime nada; y `grep -c
  "process.argv\[1\]" scripts/tv-sim.ts` imprime 1 o más
  · **Verifica:** `scripts/producto/tv-sim.check.mjs` › «C15 · solo node:* y sin URL de proyecto» y los tres comandos, con
  esa salida.
- **C16** · Dado la rama con esta RF · Cuando se corren `node --test scripts/producto/tv-sim.check.mjs`, `node
  scripts/producto/test-hooks.mjs --lista` y `pnpm exec deno check scripts/tv-sim.ts` · Entonces el primero y el tercero
  terminan con código 0 y la salida del segundo trae la línea `  corre · scripts/producto/tv-sim.check.mjs`
  · **Verifica:** los tres comandos (si en la nube `deno` no alcanza sus tipos de Node, el tercero queda NO VERIFICABLE en
  la sesión y lo mide el auditor o el CI).

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: bajo** por esta RF: `scripts/tv-sim.ts` y `scripts/producto/tv-sim.check.mjs` no están en la
  tabla alta de `scripts/fabrica/riesgo.mjs` ni en `riesgo.reglas_proyecto` de `factory.config.json`. La tanda sale **alto**
  igual (`supabase/migrations/**`, `supabase/functions/ingest/**`, `pine/**`). Esta RF lo subiría si tocara `package.json`
  (agregar `tsx`), `supabase/functions/ingest/**` o `.github/**`.
- **Escritura en la base (irreversible en `dev`):** `--destino dev` inserta filas reales en `eventos_webhook` de `iapro-dev`
  a través de `ingest`; el trigger de RF-22 lanza `detectar`, que puede crear una fila en `senales` y encolar
  `notificaciones`, y RF-29 las manda por n8n-pruebas (email y Pushover reales a Sergio). Esas filas no se borran (Spec §1.5
  regla 7). Por eso: ningún test ni el constructor corre tv-sim contra un destino real (todo con `fetch` simulado, RT-08), no
  hay opción de URL a mano y el freno de prd (C7) corta antes de enviar. Correrlo contra `dev` es un pendiente del PR para
  Sergio, con un aviso inventado y sabiendo que puede sonar el teléfono. Sin escrituras al orquestador desde esta RF.
- **Seguridad:** el secreto sale solo de `TV_SECRET` del entorno, viaja solo dentro del cuerpo y nunca se escribe (C13).
  Mandar `x-forwarded-for` falso a `dev` (`--ip`) es justo la medición que RF-21 dejó pendiente (su S2): si `dev` responde
  200 a un pedido desde fuera de TradingView con `--ip 52.89.214.238`, el filtro de IP de `ingest` no protege y hay que
  cambiarlo (lo anota el PR).
- **Pendiente del PR (fuera de la nube, necesita Docker):** `pnpm supabase start`, `pnpm supabase functions serve` con
  `TV_SECRET`, y `node scripts/tv-sim.ts <aviso.json> --duplicado` → dos líneas `→ 200` y una sola fila en
  `eventos_webhook`; `--secreto-malo --esperar 401` → código 0; `--ip 203.0.113.5 --esperar 403` → código 0. Es la punta a
  punta que RF-21 dejó aquí y que cierra la integración (Spec §12.6 regla 6).
- **S1 · Cómo se corre:** `node scripts/tv-sim.ts`, no `pnpm tsx` (Spec §12.3): `tsx` no está en `package.json` y una
  dependencia nueva solo entra si la spec la pide (skill `stack-app`); Node 22 corre TypeScript borrando los tipos, como
  ya hace `packages/backtest/package.json` (`"cli": "node src/cli.ts"`), y el PC tiene Node 22.23.5
  (`docs/brain/ambientes.md`). Por eso `tv-sim.ts` usa solo sintaxis que se borra (sin `enum`, `namespace` ni propiedades
  en el constructor) y `import type` para los tipos. **Choque con la letra de §12.3**: gana la skill y se reporta (P4).
- **S2 · URL local** `http://127.0.0.1:54321/functions/v1/ingest`: puerto de `[api]` en `supabase/config.toml:15` y ruta
  estándar de las Edge Functions servidas. La de `dev` se arma con `SUPABASE_URL` (`docs/brain/ambientes.md`), sin el
  segmento aleatorio de §7.2, porque RF-21 no lo valida (`01-spec-RF-21.md` §3 NO) · Fuente: Spec §7.2, `01-spec-RF-21.md`.
- **S3 · El aviso se manda tal cual:** las specs de RF-21 y RF-23 no esperan hoy el mismo aviso (P3). tv-sim no elige: el
  archivo decide `t`, `sym` y lo demás, y solo se le pone `k` · Fuente: Spec §4.3 RF-30 y RF-38.
- **S4 · Freno de prd:** `doppler run` deja `DOPPLER_CONFIG` y `DOPPLER_ENVIRONMENT` en el entorno; si alguno es `prd`,
  `SUPABASE_URL` sería la de prd y tv-sim no envía. No se compara contra un ref fijo porque un ref o una URL de proyecto en
  el código es bloqueante (skill `plataforma-datos` §Qué mira cada agente) · Fuente: RT-08; `docs/brain/ambientes.md`
  (Doppler configs `dev` y `prd`). Es una segunda capa: la primera es que las sesiones y los tests solo ven `dev`.
- **S5 · La prueba va en `scripts/producto/`** y no junto al script: `test-hooks.mjs` (paso `test:hooks` de
  `gate.completo`) corre solo `.claude/hooks`, `scripts/fabrica` y `scripts/producto`, y el paso `test` (`pnpm -r`) no ve
  `scripts/`. Así el gate la corre sin tocar `gate-paso.mjs`, que ya cambia RF-21 en este mismo bloque. Precedente:
  `scripts/producto/bajar-eventos.check.mjs` · Fuente: `scripts/producto/test-hooks.mjs:13,45`.

## 7. Preguntas abiertas
- P1 · ¿Cómo pasa tv-sim el filtro de IP de `ingest` en `dev` (P2 de `01-spec-RF-21.md`)? Desde el PC o desde Actions la IP
  no es de TradingView: si el gateway reemplaza `x-forwarded-for`, `dev` responde 403 siempre y tv-sim solo sirve en local;
  si no la reemplaza, `--ip` pasa y el filtro no protege. Esta spec no abre ninguna excepción de IP; ¿Sergio quiere que
  `ingest` de `dev` acepte una lista extra de IPs por variable de entorno, o basta con probar en local? · **Bloquea:** no ·
  **Se resuelve con:** Spec §4.3 RF-21 y RF-38 · `01-spec-RF-21.md` S2.
- P2 · ¿«Envía fixtures» quiere decir los 20 de operaciones de §7.5 (`*_trades.json`) o archivos de aviso? La Spec §12.3
  usa `packages/radar-core/fixtures/e1/oro_largo_01.json`, que no existe (y E1 no aprobó). Un fixture de operaciones no trae
  `c` ni `sym`, y armar el aviso desde una operación es el supuesto S1 de `01-spec-RF-23.md`. Esta spec lee archivos de
  aviso · **Bloquea:** no · **Se resuelve con:** Spec §7.5 · §12.3 · RF-23 «Listo cuando».
- P3 · El aviso no calza entre las specs hermanas: RF-21 exige `t` número en milisegundos (su C5: `"t":"ayer"` → 400) y usa
  `sym` `OANDA:XAUUSD` y `alert_name` = `s` (su S1), mientras RF-23 lee `t` en ISO-8601, `sym` `XAUUSD` y `alert_name`
  `e5_xauusd_1d` (su S1 y S2). Con eso, un aviso que `ingest` acepta, `detectar` no lo entiende. tv-sim no decide (S3); lo
  debe fijar RF-30 o INT-1 antes de la punta a punta · **Bloquea:** no (para esta RF) · **Se resuelve con:** Spec §4.3
  RF-30 y §6.3 `eventos_webhook`; `01-spec-RF-21.md` y `01-spec-RF-23.md`.
- P4 · La Spec §12.3 dice `pnpm tsx scripts/tv-sim.ts …`; esta spec usa `node scripts/tv-sim.ts …` (S1). ¿Se corrige la
  Spec en su próximo cambio? · **Bloquea:** no · **Se resuelve con:** Spec §12.3 · skill `stack-app`.

## 8. Fuera de la Spec
- `--secreto-malo`, `--ip`, `--esperar` y el corte a los 3 s no los nombra RF-38 con esas palabras: salen de su «Listo
  cuando» («la herramienta del gate para RF-21», cuyo «Listo cuando» pide 401 y 403) y de Spec §7.2 (corte a los 3 s).
- Reintentar solo ante 5xx como TradingView, medir que `ingest` responda en < 300 ms (lo mide RF-37 con `jobs_runs`,
  RNF-05) y un límite de pedidos por segundo: la Spec no se lo pide al simulador.
- No aplica en esta RF: Regla D y mensaje canónico de la UI (no hay pantalla ni botón).
