# Spec · bloque 2/10 · ingesta y detección (tarea 132)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-21 · C1». -->

- **Bloque:** 2/10 · **RF:** RF-21, RF-22, RF-23, RF-38 · **Base:** sí

---

<!-- 01-spec-RF-21.md -->
# Spec · tarea 132 · RF-21 · Edge Function `ingest` (webhook de TradingView)

Estado: LISTA

- **Interfaz:** transversal (Supabase, Flujo B de IF-02) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 (tanda, bloque 2 «ingesta y detección», con RF-22, RF-23 y RF-38)

## 1. Objetivo
El aviso que TradingView manda al cierre de cada vela llega a una Edge Function `ingest` que solo revisa que venga de
TradingView (secreto `k` e IP de origen), lo guarda en `eventos_webhook` (sin duplicar si TradingView reintenta) y
responde enseguida. No procesa nada: `detectar` lo lanza el trigger de RF-22. Es la puerta de entrada del radar
(Spec §4.2 Flujo B, DE-05).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-21**: `verify_jwt=false`; valida `k` en tiempo constante; IP de origen en la lista de TradingView (§7.2;
  «cabecera verificada en local»); inserta el payload crudo en `eventos_webhook` con `UNIQUE(alert_name, symbol, bar_time)`;
  responde 200 en < 300 ms; nunca procesa. «Listo cuando»: un fixture y su duplicado dejan una sola fila; secreto malo →
  401; IP fuera de lista → 403; el log no imprime el secreto. Mapa: RF-21 sin ⚠.
- **Spec §2.3 DE-05** (valida secreto e IP, inserta en `eventos_webhook`, responde 200 en < 300 ms; TradingView cancela a
  los 3 s y reintenta solo ante 5xx) · **§4.2 Flujo B** · **§2.5** (`supabase/functions/{ingest,…}/`, Deno).
- **Spec §7.2** fila Webhook: POST, corte a los 3 s, reintento solo ante 5xx; IPs `52.89.214.238`, `34.212.75.30`,
  `54.218.53.128`, `52.32.178.7`; sin cabeceras personalizadas; el secreto va **dentro** del JSON (`k`); la URL lleva un
  segmento aleatorio · **§11 RT-05** (3 s, IPs fijas, sin firma, reintentos solo ante 5xx) · **RT-06** (`alert()` sin
  placeholders).
- **Spec §4.3 RF-30** (campos del JSON que manda el Pine: `v, s, sym, t, c, ema20, ema50, ema200, rsi14, atr14, hi, lo, k`).
- **Spec §6.3** fila `eventos_webhook` (`id`, `alert_name`, `symbol`, `bar_time`, `payload jsonb`, `ip_origen`,
  `recibido_en`, `procesado_en`; `UNIQUE (alert_name, symbol, bar_time)`) y fila `alertas_tv` (latido por `alert_name`).
- **Spec §10 RNF-03** (webhooks duplicados no duplican filas) · **RNF-04** (`ingest` valida secreto en tiempo constante e
  IP; secretos nunca en código, tests, logs ni informes; dependencias fijadas en `deno.json`) · **RNF-05** (`ingest` <
  300 ms) · **§11 RT-02** (Edge Functions con `deno.json`) · **RT-08** (tests con mocks del cliente de Supabase).
- **Spec §12** fila TradingView (línea 999): el `k` del JSON es la variable `TV_SECRET`, en Doppler y `supabase secrets`.
- Skills: `plataforma-datos` (escrituras de Edge Functions con service role; secretos nunca en una tabla; URL y claves
  desde variables de entorno, nunca fijas; mocks siempre), `stack-app` (Vitest co-ubicado, sin dependencias de testing
  nuevas, versión exacta), `reglas-proyecto` (nunca un código Postgres ni el cuerpo de un servicio hacia afuera).
- Specs hermanas de esta tanda leídas: **RF-20** (crea `eventos_webhook` con su `UNIQUE`, `bar_time timestamptz`, `payload
  jsonb`, y da a `service_role` permiso de `insert`: su §3 SÍ, C3, C6 y C13) · **RF-22** (trigger `after insert` que lanza
  `detectar`; su §3 NO deja aquí «la Edge Function `ingest`, su validación de secreto e IP y el `on conflict` de la inserción
  (→ #132 · RF-21)»; su C usa `on conflict (alert_name, symbol, bar_time) do nothing`; su S3 manda a `detectar` solo
  `evento_id`). RF-23 y RF-38 aún no tienen spec. Grep `→ #132 · RF-21` en las specs de la tanda: solo esa línea de RF-22,
  y está en el SÍ de esta.
- Premisa medida (FA-48): no existe `supabase/functions/` (Glob `supabase/**`: solo `config.toml`, `migrations/`, `tests/`,
  `seed.sql`); `supabase/config.toml` no tiene sección `[functions.ingest]`; ningún `deno.json` en el repo;
  `scripts/producto/gate-paso.mjs:42-46` hace `deno check` solo de `packages/radar-core/src/mod.ts` y `:47-50` corre
  `pnpm -r --if-present run test`, que solo ve `packages/*` y `apps/*` (`pnpm-workspace.yaml`): un test en
  `supabase/functions/` hoy no lo corre el gate. `.github/workflows/supabase-deploy.yml:114-115` ya despliega
  `supabase/functions` a `iapro-dev` al llegar a `dev`. Nada de RF-21 está hecho.
- Pedido: sin adjuntos. Issue #132 sin «Respuestas».

## 3. Alcance
**SÍ**
- Edge Function `ingest` en `supabase/functions/ingest/`: un módulo con la lógica (`ingest.ts`, solo APIs web estándar:
  `Request`, `Response`, `crypto.subtle`, `TextEncoder`; sin `Deno.*` ni imports `npm:`) y una entrada `index.ts`
  (`Deno.serve`) que lee las variables de entorno, crea el cliente de Supabase con el service role y le pasa a la lógica
  la función que inserta.
- Solo acepta `POST` (Spec §7.2); otro método → 405.
- IP de origen: el primer valor de la cabecera `x-forwarded-for` (S2) debe ser una de las cuatro IPs de §7.2; si no
  calza o falta → 403, sin leer el cuerpo.
- `TV_SECRET` vacío o sin definir → 500, sin comparar nada.
- Secreto: el campo `k` del JSON se compara con `TV_SECRET` en tiempo constante (función exportada `compararSecreto`, S4);
  `k` distinto, ausente, que no es texto, o cuerpo que no es JSON → 401.
- Campos mínimos para la clave única: `s` texto no vacío, `sym` texto no vacío y `t` número finito (milisegundos UTC); si
  falta o no calza uno → 400 (S3).
- Inserta una fila en `eventos_webhook` con `alert_name` = `s` (S1), `symbol` = `sym` tal como llega (S7), `bar_time` = `t`
  en ISO-8601 UTC, `payload` = el JSON recibido **sin la propiedad `k`** (S5) e `ip_origen` = la IP validada; `id`,
  `recibido_en` y `procesado_en` quedan a la base (RF-20).
- Duplicado (misma `alert_name`, `symbol`, `bar_time`): `index.ts` inserta con `on conflict … do nothing` y la lógica trata
  además el error `23505` como duplicado → 200 en ambos casos, sin segunda fila (RNF-03; TradingView reintenta solo ante 5xx).
- Error de la base distinto de `23505` → 500 (TradingView reintenta), con un cuerpo que no trae el código ni el mensaje de
  Postgres.
- Respuestas con cuerpo JSON fijo: `{"ok":true}` en 200 y `{"ok":false}` en todo error; nada más.
- Ningún log (`console.*`) ni cuerpo de respuesta contiene el valor de `TV_SECRET` ni el `k` recibido, en ningún camino.
- `ingest` nunca procesa: no importa `radar-core`, no llama RPC ni otra Edge Function, no hace `fetch` y solo escribe en
  `eventos_webhook`.
- `supabase/config.toml` con `[functions.ingest]` y `verify_jwt = false`; `supabase/functions/ingest/deno.json` con el
  cliente de Supabase fijado en versión exacta (la misma del dashboard, `2.119.2`).
- El gate del producto corre las pruebas y el `deno check` de las Edge Functions: `scripts/producto/gate-paso.mjs` agrega,
  cuando existen, `deno check` de cada `supabase/functions/<f>/index.ts` con su `deno.json`, y `vitest run` de
  `supabase/functions` en el paso `test` (sirve también a `detectar`, RF-23, S9). Su prueba co-ubicada en `scripts/producto/`.

**NO**
- Crear `eventos_webhook`, su `UNIQUE` o sus permisos (→ #132 · RF-20, bloque 1 · Spec §6.3).
- El trigger que lanza `detectar` y los secretos de Vault (→ #132 · RF-22, bloque 2 · Spec §4.3).
- La Edge Function `detectar`, el latido en `alertas_tv`, traducir `sym` (`OANDA:XAUUSD`) a un `activos.id` y
  `procesado_en` (RF-23, bloque 2 · Spec §4.3; su spec aún no existe: queda en P1 y P3 para que la tome).
- `scripts/tv-sim.ts` y la prueba de punta a punta «un fixture y su duplicado: una sola fila» contra la función servida
  (RF-38, bloque 2 · Spec §4.3, «la herramienta del gate para RF-21»; su spec aún no existe: queda en P2 y en INT-1).
- `jobs_runs`, healthchecks.io y Sentry en `ingest` (RF-37, bloque 4 · Spec §4.3: «`jobs_runs` en cada cron y Edge
  Function»; su spec aún no existe: queda para INT-1).
- El callback de Pushover `ingest-pushover` (Spec §7.4; es otra función, de RF-29).
- Validar el segmento aleatorio de la URL (Spec §7.2 lo nombra; RF-21 no pide validarlo: §8).
- Cambiar el JSON del Pine (RF-30, `pine/**`), `.github/**`, `package.json`, `pnpm-workspace.yaml`, `tsconfig*` o un
  `vitest.config.*`; agregar dependencias de testing; tocar migraciones o `supabase/seed.sql`.
- Actualizar `docs/brain/supabase.md` u otro archivo de `docs/`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/functions/ingest/ingest.ts` | crear | lógica pura: `crearIngest({ secreto, insertar })` → `(req: Request) => Promise<Response>`, `compararSecreto`, `IPS_TRADINGVIEW`; solo APIs web |
| `supabase/functions/ingest/ingest.test.ts` | crear | Vitest de C1–C11 con `insertar` simulado (sin red ni base) |
| `supabase/functions/ingest/index.ts` | crear | `Deno.serve`; lee `TV_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`; cliente con service role; `upsert` con `ignoreDuplicates` en `eventos_webhook` |
| `supabase/functions/ingest/deno.json` | crear | `imports`: `@supabase/supabase-js` → `npm:@supabase/supabase-js@2.119.2` |
| `supabase/config.toml` | modificar | sección `[functions.ingest]` con `verify_jwt = false` |
| `scripts/producto/gate-paso.mjs` | modificar | `decidir()` devuelve `{ comandos }` o `{ aviso }`; `correr(comandos)` exportada; `deno:check` y `test` suman las Edge Functions |
| `scripts/producto/gate-paso.check.mjs` | crear | `node --test` de C15 y C16 con carpetas temporales |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca `n8n/workflows/prd/**`).

**Del cambio** (solo lo propio de esta tarea). Datos inventados de todos los casos: `secreto = 'k-prueba-123'`; cuerpo
válido `{"v":1,"s":"ninguna","sym":"OANDA:XAUUSD","t":1798063200000,"c":2650.5,"ema20":2640.1,"ema50":2620.3,"ema200":2500.7,"rsi14":55.2,"atr14":30.4,"hi":2700,"lo":2600,"k":"k-prueba-123"}`;
`insertar` simulado con `vi.fn()` que resuelve `{ error: null }` salvo que el caso diga otra cosa. Sin pantalla ni botón:
no aplica Regla D ni el mensaje canónico de la UI; el camino de error es el código HTTP y el cuerpo `{"ok":false}`.
- **C1** · Dado `crearIngest({ secreto, insertar })` · Cuando recibe un `POST` con el cuerpo válido y `x-forwarded-for:
  203.0.113.5`, y otro sin la cabecera `x-forwarded-for` · Entonces ambos responden 403 con cuerpo `{"ok":false}` e
  `insertar` no se llamó
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C1 · IP fuera de la lista o sin cabecera → 403»
- **C2** · Dado lo mismo · Cuando recibe el cuerpo válido desde cada una de las cuatro IPs `52.89.214.238`,
  `34.212.75.30`, `54.218.53.128`, `52.32.178.7` (y una vez con `x-forwarded-for: 52.89.214.238, 10.0.0.1`) · Entonces cada
  pedido responde 200 con cuerpo `{"ok":true}` e `insertar` se llamó una vez por pedido con exactamente `{ alert_name:
  'ninguna', symbol: 'OANDA:XAUUSD', bar_time: '2026-12-23T22:00:00.000Z', payload: <el cuerpo sin la propiedad k>,
  ip_origen: <la primera IP de la cabecera> }`, donde `payload` no tiene la clave `k` y sus otras 12 claves son iguales a
  las enviadas
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C2 · IP de TradingView y secreto bueno → 200 y una fila»
- **C3** · Dado una IP de la lista · Cuando el cuerpo trae `"k":"k-prueba-124"`, o no trae `k`, o trae `"k":123`, o el
  cuerpo es el texto `no es json` · Entonces los cuatro responden 401 con cuerpo `{"ok":false}` e `insertar` no se llamó
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C3 · secreto malo, ausente o cuerpo inválido → 401»
- **C4** · Dado `compararSecreto(a, b)` exportada de `ingest.ts` · Cuando se llama con (`'k-prueba-123'`,
  `'k-prueba-123'`), (`'k-prueba-123'`, `'k-prueba-12'`), (`'k-prueba-123'`, `'k-prueba-1234'`), (`'k-prueba-123'`, `''`) ·
  Entonces resuelve `true` solo en el primero; y no sale antes según el contenido: compara los resúmenes SHA-256 de ambos
  textos (`crypto.subtle.digest`) byte a byte acumulando las diferencias, sin `return` ni `break` dentro del ciclo
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C4 · compararSecreto» y `grep -c "crypto.subtle.digest"
  supabase/functions/ingest/ingest.ts` imprime 1 o más (el ciclo, a la vista en el revisor de código)
- **C5** · Dado una IP de la lista y `k` correcto · Cuando el cuerpo no trae `sym`, o trae `"sym":""`, o no trae `s`, o
  trae `"t":"ayer"` · Entonces los cuatro responden 400 con cuerpo `{"ok":false}` e `insertar` no se llamó
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C5 · faltan campos de la clave única → 400»
- **C6** · Dado `insertar` que la primera vez resuelve `{ error: null }` y la segunda `{ error: { code: '23505', message:
  'duplicate key value violates unique constraint' } }` · Cuando llega dos veces el mismo cuerpo válido desde
  `52.89.214.238` · Entonces las dos respuestas son 200 con cuerpo `{"ok":true}` e `insertar` se llamó dos veces con la
  misma fila
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C6 · duplicado → 200 sin error»
- **C7** · Dado `insertar` que resuelve `{ error: { code: 'XX000', message: 'detalle-interno-db' } }` (y, en otro caso, que
  rechaza la promesa con `new Error('detalle-interno-db')`) · Cuando llega el cuerpo válido desde una IP de la lista ·
  Entonces responde 500 y el texto del cuerpo es exactamente `{"ok":false}` (no contiene `XX000` ni `detalle-interno-db`)
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C7 · error de la base → 500 sin detalle»
- **C8** · Dado `crearIngest({ secreto: '', insertar })` y otro con `secreto: undefined` · Cuando llega el cuerpo válido
  desde una IP de la lista · Entonces responden 500 con cuerpo `{"ok":false}` (que no contiene `TV_SECRET`) e `insertar` no
  se llamó
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C8 · sin TV_SECRET configurado → 500»
- **C9** · Dado espías en `console.log`, `console.info`, `console.warn`, `console.error` y `console.debug` · Cuando se
  repiten los pedidos de C1, C2, C3, C5, C6, C7, C8 y C10 · Entonces ningún argumento de ninguna llamada a esos espías,
  pasado por `String()` y por `JSON.stringify()`, contiene `k-prueba-123` ni `k-prueba-124`, y ningún cuerpo de respuesta
  los contiene
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C9 · el log no imprime el secreto»
- **C10** · Dado lo mismo · Cuando llega un `GET` y un `PUT` desde `52.89.214.238` · Entonces responden 405 con cuerpo
  `{"ok":false}` e `insertar` no se llamó
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C10 · solo POST»
- **C11** · Dado `insertar` que resuelve de inmediato · Cuando llega el cuerpo válido desde una IP de la lista · Entonces la
  respuesta 200 está lista en menos de 300 ms medidos con `performance.now()` (la latencia real en `iapro-dev` la mide RF-37
  con `jobs_runs`, RNF-05)
  · **Verifica:** `supabase/functions/ingest/ingest.test.ts` › «C11 · responde en menos de 300 ms»
- **C12** · Dado `ingest.ts` e `index.ts` · Cuando se buscan llamadas que procesen · Entonces `grep -nE
  "radar-core|@radar/core|\.rpc\(|functions\.invoke|fetch\(" supabase/functions/ingest/ingest.ts
  supabase/functions/ingest/index.ts` no imprime nada; `grep -oE "\.from\(['\"][a-z_]+['\"]\)"
  supabase/functions/ingest/index.ts | sort -u` imprime una sola línea y esa línea nombra `eventos_webhook`; y `grep -c
  "Deno\." supabase/functions/ingest/ingest.ts` imprime 0
  · **Verifica:** los tres comandos, con esa salida.
- **C13** · Dado `index.ts` · Cuando se leen sus variables y su inserción · Entonces `grep -oE
  "Deno\.env\.get\(['\"][A-Z_]+['\"]\)" supabase/functions/ingest/index.ts | sort -u` imprime exactamente tres líneas, con
  `TV_SECRET`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`; `grep -c "ignoreDuplicates: true"
  supabase/functions/ingest/index.ts` y `grep -cE "onConflict: ['\"]alert_name,symbol,bar_time['\"]"
  supabase/functions/ingest/index.ts` imprimen 1 o más; y `grep -nE "vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co"
  supabase/functions/ingest/index.ts supabase/functions/ingest/ingest.ts supabase/functions/ingest/deno.json` no imprime nada
  · **Verifica:** los comandos, con esa salida.
- **C14** · Dado `supabase/config.toml` y `supabase/functions/ingest/deno.json` · Cuando se leen · Entonces `grep -A3 -F
  "[functions.ingest]" supabase/config.toml` muestra la línea `verify_jwt = false`; `grep -F
  '"npm:@supabase/supabase-js@2.119.2"' supabase/functions/ingest/deno.json` imprime una línea; y `node
  scripts/producto/supabase-validar.mjs` sigue terminando con código 0
  · **Verifica:** los tres comandos, con esa salida.
- **C15** · Dado una carpeta temporal con `packages/radar-core/src/mod.ts` y `supabase/functions/ingest/{index.ts,deno.json}`
  (y otra con solo la función) · Cuando se llama `decidir('deno:check', { raiz })` · Entonces devuelve `{ comandos }` con
  `['deno','check','packages/radar-core/src/mod.ts']` seguido de `['deno','check','--config',
  'supabase/functions/ingest/deno.json','supabase/functions/ingest/index.ts']` (en la segunda carpeta, solo el de la función);
  una carpeta sin ninguno de los dos sigue devolviendo `{ aviso }`; y una función con `index.ts` sin `deno.json` da
  `['deno','check','supabase/functions/<f>/index.ts']`, sin `--config`
  · **Verifica:** `scripts/producto/gate-paso.check.mjs` › «C15 · deno:check suma las Edge Functions»
- **C16** · Dado una carpeta temporal con `packages/x/package.json` y `supabase/functions/ingest/ingest.test.ts` (y otra con
  solo el test de la función, y otra con solo el paquete) · Cuando se llama `decidir('test', { raiz })` · Entonces devuelve
  `{ comandos: [['pnpm','-r','--if-present','run','test'], ['pnpm','exec','vitest','run','--dir','supabase/functions']] }`
  (en la segunda, solo el de vitest; en la tercera, solo el de pnpm); `typecheck`, `lint` y `build` devuelven
  `{ comandos: [['pnpm','-r','--if-present','run',<paso>]] }`; y `correr([['node','-e','process.exit(0)'],
  ['node','-e','process.exit(3)'],['node','-e','process.exit(5)']])` devuelve 3 (corre en orden y para en el primero que
  falla), y con solo el primero devuelve 0
  · **Verifica:** `scripts/producto/gate-paso.check.mjs` › «C16 · test suma las pruebas de las Edge Functions»
- **C17** · Dado la rama con esta RF · Cuando se corren `pnpm deno:check` y `pnpm exec vitest run --dir supabase/functions`
  · Entonces los dos terminan con código 0 y la salida del primero nombra `supabase/functions/ingest/index.ts`
  · **Verifica:** los dos comandos (si en la nube `deno` no alcanza el registro npm para `@supabase/supabase-js`, el primero
  queda NO VERIFICABLE en la sesión y lo mide el gate del CI).

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo sube `supabase/functions/ingest/**` (`riesgo.reglas_proyecto`: «entrada del webhook
  de TradingView», también sus tests: `excepto_tests: false`). Además la tanda es alta siempre (`riesgo.mjs`). Nunca entra con
  auto-merge. `scripts/producto/gate-paso.mjs` y `supabase/config.toml` no están en la tabla alta; no lo cambian.
- **Escritura irreversible / exposición:** al mergear la tanda a `dev`, `supabase-deploy.yml:114-115` despliega `ingest` en
  `iapro-dev` con `verify_jwt = false`: queda una URL pública que escribe en `eventos_webhook` de `iapro-dev` con el service
  role. Sin `TV_SECRET` en `supabase secrets` de `iapro-dev` responde 500 a todo (C8) y no escribe; con él, solo acepta
  las cuatro IPs y el `k` correcto. Cargar `TV_SECRET` (Doppler `dev` → `supabase secrets`) es un pendiente del PR para
  Sergio. Ningún test ni sesión llama a la función desplegada ni escribe en un proyecto remoto (RT-08).
- **Seguridad:** el `k` no se guarda en `payload` (S5) ni se imprime (C9). La IP es una segunda capa: el filtro real es el
  secreto. Si el gateway de Supabase **agrega** la IP real al final de `x-forwarded-for` en vez de reemplazar la cabecera,
  el primer valor lo puede inventar quien llama y el filtro de IP no protege (S2): hay que medirlo antes de darlo por bueno.
- **S1** · `alert_name` = el campo `s` del JSON. El JSON de RF-30 no trae un nombre de alerta y TradingView no lo manda en
  el cuerpo (Spec §7.2: «sin cabeceras personalizadas»; RT-06: `alert()` sin placeholders). Para la idempotencia (RNF-03)
  basta un valor que se repita igual en cada reintento, y `s` lo cumple. La derivación vive en una sola función de
  `ingest.ts`, para cambiarla si P1 se resuelve de otra forma · Fuente: Spec §4.3 RF-30, §6.3, §7.2.
- **S2** · La IP de origen es el primer valor de `x-forwarded-for`, sin espacios · Fuente: Spec §4.3 RF-21 («cabecera
  verificada en local»), que deja la cabecera por medir; `docs/_fuentes/stack-radar.md:193` (historia, no norma: «leer
  `x-forwarded-for`, verificar en local qué cabecera entrega el gateway»). En la nube de la fábrica no hay Docker
  (`docs/brain/supabase.md`), así que la medición en local (`pnpm supabase start` + `functions serve`) y en `iapro-dev`
  (un pedido desde una IP ajena con `x-forwarded-for: 52.89.214.238` inventado debe dar 403) queda como pendiente del PR;
  si da 200, la regla pasa a la cabecera o posición que entregue el gateway, en un cambio aparte.
- **S3** · El orden de revisión es método (405) → IP (403) → `TV_SECRET` configurado (500) → JSON y `k` (401) → campos
  (400) → inserción (200/500). Los 4xx no hacen reintentar a TradingView y el 500 sí (Spec §7.2, RT-05). La Spec fija 401 y
  403; 400, 405 y 500 son técnicos.
- **S4** · «Tiempo constante» sin `node:crypto` (la lógica corre en Deno y en Node con Vitest): se comparan los SHA-256 de
  los dos textos, que siempre miden 32 bytes, con un ciclo que acumula diferencias sin salir antes · Fuente: RNF-04; skill
  `stack-app` (Vitest co-ubicado); skill `plataforma-automatizacion` (mismo principio que `timingSafeEqual`).
- **S5** · «Payload crudo» se guarda sin la propiedad `k`; las demás claves van tal cual llegan. La skill `plataforma-datos`
  dice que un secreto nunca vive en una tabla, y RNF-04 lo prohíbe en logs e informes; `eventos_webhook` la leen el dueño y
  el lector (RF-20 C10). **Choque con la letra de RF-21** («inserta el payload crudo»): gana la skill y se reporta.
  `detectar` no necesita `k` (RF-22 S3 le manda solo `evento_id`) · Fuente: skill `plataforma-datos` §La base es el cerebro;
  RNF-04.
- **S6** · `index.ts` usa `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`, que el runtime de Edge Functions inyecta solo, y
  `TV_SECRET` de `supabase secrets` (Spec §12, línea 999). La skill `plataforma-datos` nombra `SUPABASE_SECRET_KEY` para la
  app y Actions; aquí no hace falta cargar otra variable · Fuente: skill `plataforma-datos` (escrituras de Edge Functions
  con service role; URL y claves desde el entorno).
- **S7** · `symbol` se guarda como llega (`OANDA:XAUUSD`, el `syminfo.tickerid` del Pine); traducirlo a `activos.id` es de
  `detectar` (RF-23) · Fuente: Spec §4.3 RF-21 («nunca procesa»).
- **S8** · El bloque 1 (RF-20) se construye antes: `eventos_webhook` existe con su `UNIQUE` y `service_role` puede
  insertar. Los tests de esta RF no dependen de eso (usan `insertar` simulado); el `on conflict` real lo prueba RF-22 en
  pgTAP y la punta a punta, RF-38 / INT-1 · Fuente: tabla de bloques de la tanda (Spec §4.5); spec RF-20 C6 y C13.
- **S9** · El gate se amplía aquí y no en RF-39 (bloque 9, que depende de `.github/` y puede quedar bloqueado): sin esto,
  los tests de `supabase/functions/` no corren en ningún paso del gate. RF-23 usa lo mismo y no lo repite · Fuente:
  `scripts/producto/gate-paso.mjs:42-50`, `pnpm-workspace.yaml`, `factory.config.json` → `gate.completo`.

## 7. Preguntas abiertas
- P1 · ¿De dónde sale `eventos_webhook.alert_name`? El JSON de RF-30 (`v, s, sym, t, …, k`) no trae el nombre de la alerta
  ni la estrategia, y `alertas_tv` guarda el latido por `alert_name` (§6.3). Esta spec usa `s` (S1). Si la respuesta es
  «un campo nuevo en el JSON del Pine», cambian RF-30 y la Spec · **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-30 y
  §6.3; la spec de RF-23 (latido por alerta) e INT-1.
- P2 · ¿Cómo pasa `scripts/tv-sim.ts` (RF-38, «local o `dev`») el filtro de IP de RF-21? Desde un PC o desde Actions la IP
  no es de TradingView y la función responde 403. En local se puede mandar `x-forwarded-for` a mano (S2); en `dev`, solo si
  el gateway deja pasar esa cabecera, y eso es justo el hueco de seguridad de §6. Esta spec no abre ninguna excepción de IP
  · **Bloquea:** no · **Se resuelve con:** la spec de RF-38 e INT-1 (Spec §4.3 RF-38).
- P3 · RF-23 debe saber que `payload` llega sin `k` (S5) y que `symbol` viene como `sym` sin traducir (S7) · **Bloquea:** no
  · **Se resuelve con:** la spec de RF-23.

## 8. Fuera de la Spec
- Validar en `ingest` el segmento aleatorio de la URL (Spec §7.2 lo pone en la URL, pero RF-21 no dice que la función lo
  revise ni dónde vive su valor). Si Sergio quiere que se valide, es un cambio en RF-21 de la Spec.
- Un límite de tamaño del cuerpo o de pedidos por minuto: la Spec no lo pide.
- No aplica en esta RF: Regla D y mensaje canónico de la UI (no hay pantalla ni botón).

---

<!-- 01-spec-RF-22.md -->
# Spec · tarea 132 · RF-22 · Trigger que lanza `detectar` al llegar un webhook

Estado: LISTA

- **Interfaz:** transversal (Supabase, Flujo B de IF-02) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 (tanda, bloque 2 «ingesta y detección»)

## 1. Objetivo
Cuando la Edge Function `ingest` guarda un aviso de TradingView en `eventos_webhook`, la base lanza sola la Edge Function
`detectar` por `pg_net`. La URL y la clave salen de Vault y cada lanzamiento deja una fila en `jobs_runs`. Así el
camino webhook → señal queda entero dentro de Supabase, sin n8n y sin que `ingest` procese nada (DE-04, DE-05).

## 2. Contexto (fuentes)
- Spec §4.3 **RF-22**: trigger `after insert` en `eventos_webhook` que llama a `detectar` por `pg_net` con URL y clave
  desde Vault (`security definer`). Listo cuando: en local el trigger llama a `host.docker.internal` y `jobs_runs`
  registra la invocación. El mapa no marca ⚠ en RF-22.
- Spec §4.2 Flujo B: `ingest` → `eventos_webhook` → trigger → `detectar`.
- Spec §2.3 **DE-05**: `ingest` responde 200 en < 300 ms y un trigger SQL con pg_net lanza `detectar`; `UNIQUE(alert_name,
  symbol, bar_time)` absorbe los duplicados · **DE-04**: n8n nunca corre `detectar`.
- Spec §6.1: Vault guarda `supabase_url` y `service_role_key`, y los leen las funciones SQL que llaman a `pg_net`.
- Spec §6.3 `eventos_webhook` (`UNIQUE (alert_name, symbol, bar_time)`; trigger → `detectar`) y `jobs_runs` (`job`,
  `inicio`, `fin`, `estado {ok, error, omitido}`, `detalle jsonb`; «cada cron, Edge Function y workflow escribe»).
- Spec §6.4 `lanzar_guardian()`: el mismo patrón para `guardian` («pg_net a `guardian` · secreto desde Vault»).
- RNF-03 (idempotencia: un webhook duplicado no duplica filas) · RNF-04 (secretos en Vault, nunca en código, tests ni
  logs) · RNF-06 (`jobs_runs` en toda función) · RT-08 (tests sin proyecto remoto).
- Skill `plataforma-datos`: `security definer` con `set search_path = ''`, secretos de las funciones SQL en Vault,
  migración numerada con su pgTAP, nunca un ref o URL de proyecto fijos en el código.
- `docs/brain/supabase.md` §Qué vive dónde (Vault, Tanda 2) y §Cómo llega una migración (pgTAP en `supabase-test.yml`;
  en la nube no hay Docker).
- Código medido (FA-48): `supabase/migrations/` llega hasta `0011`. Ninguna migración usa hoy `pg_net` ni Vault, y
  `eventos_webhook` y `jobs_runs` aún no existen (los crea RF-20, bloque 1). Nada de RF-22 está hecho.

## 3. Alcance
**SÍ**
- Extensión `pg_net` disponible (`create extension if not exists`).
- Función `public.lanzar_detectar()` que devuelve `trigger`: `security definer`, `set search_path = ''`, lee
  `supabase_url` y `service_role_key` de Vault.
- Trigger `eventos_webhook_lanzar_detectar`: `after insert`, `for each row`, en `public.eventos_webhook`, que ejecuta esa función.
- Por cada fila insertada, un pedido `POST` por `pg_net` a `<supabase_url>/functions/v1/detectar` con las cabeceras
  `Authorization: Bearer <service_role_key>` y `Content-Type: application/json`, y un cuerpo `{"evento_id": <id de la fila>}`.
- Por cada fila insertada, una fila en `jobs_runs` con `job = 'lanzar_detectar'`: `estado = 'ok'` y
  `detalle = {evento_id, request_id}` si el pedido quedó en cola, o `estado = 'error'` y
  `detalle = {evento_id, motivo: 'vault_incompleto'}` si falta un secreto en Vault (S5).
- Un aviso duplicado (misma `alert_name`, `symbol` y `bar_time`) que no inserta fila no lanza un segundo pedido.
- Si no se puede encolar, la inserción en `eventos_webhook` se conserva (no se revierte) (S5).
- Ni `anon` ni `authenticated` pueden ejecutar `lanzar_detectar()`.
- La migración no trae URL, ref de proyecto ni valor secreto: todo sale de Vault.
- pgTAP de todo lo anterior.

**NO**
- Crear `eventos_webhook`, `jobs_runs` o sus políticas RLS (→ #132 · RF-20, bloque 1 · Spec §6.3).
- La Edge Function `detectar`: leer el evento, el latido en `alertas_tv`, `procesado_en` y `senales` (→ #132 · RF-23, bloque 2 · Spec §4.3).
- La Edge Function `ingest`, su validación de secreto e IP y el `on conflict` de la inserción (→ #132 · RF-21, bloque 2 · Spec §4.3).
- El simulador `scripts/tv-sim.ts` (→ #132 · RF-38, bloque 2 · Spec §4.3).
- `lanzar_guardian()` y su pg_cron (→ #132 · RF-24, bloque 3 · Spec §6.4).
- El trigger de `notificaciones` hacia n8n `RD-notificar` (→ #132 · RF-29, bloque 4 · Spec §4.3).
- Ping a healthchecks.io y Sentry (→ #132 · RF-37, bloque 4 · Spec §4.3).
- Cargar valores en Vault, ya sea en `supabase/seed.sql`, en una migración o en `iapro-dev`. Los valores los carga
  quien prueba en local y Sergio en `iapro-dev` (S6). `supabase/seed.sql` y `supabase/config.toml` no cambian.
- Reintentar el pedido HTTP o reprocesar eventos que quedaron con `procesado_en` nulo (§8).
- Editar migraciones `0001`…`0011`, que ya están aplicadas en `dev` (skill `plataforma-datos`).
- Copiar `payload` o `ip_origen` del evento al cuerpo del pedido o a `jobs_runs.detalle`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0015_radar_lanzar_detectar.sql` | crear | `pg_net`, `lanzar_detectar()` (Vault, `pg_net`, `jobs_runs`), trigger `after insert`, `revoke` de ejecución (número: S1) |
| `supabase/tests/0015_radar_lanzar_detectar.test.sql` | crear | pgTAP de C1–C7 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/132/` · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no hay plantilla copia de producción).

**Del cambio.** El pgTAP corre en la base local (`pnpm supabase test db`) y en el PR lo corre `supabase-test.yml`. En la
nube de la fábrica no hay Docker, así que ahí queda NO VERIFICABLE (`docs/brain/supabase.md`). El test arma los
secretos de Vault dentro de su transacción con `vault.create_secret(...)` y valores inventados
(`http://host.docker.internal:54321` y `clave-de-prueba-no-real`), y todo se deshace con el `rollback` final. pg_net
manda los pedidos solo después del `commit`, así que el test no hace ninguna llamada real.

- **C1** · Dado la base local con las migraciones aplicadas · Cuando se consulta el catálogo · Entonces existen la
  extensión `pg_net` y la función `public.lanzar_detectar()` que devuelve `trigger`, con `prosecdef = true` y
  `proconfig` que contiene `search_path=""`; y en `public.eventos_webhook` existe el trigger
  `eventos_webhook_lanzar_detectar`, que ejecuta `public.lanzar_detectar` con `action_timing = 'AFTER'`,
  `event_manipulation = 'INSERT'` y `action_orientation = 'ROW'` (`information_schema.triggers`)
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C1 · función security definer y trigger after insert por fila»
- **C2** · Dado Vault con `supabase_url = 'http://host.docker.internal:54321'` y `service_role_key = 'clave-de-prueba-no-real'`
  · Cuando `service_role` inserta en `eventos_webhook` una fila (`alert_name = 'E5-xauusd-1d'`, `symbol = 'XAUUSD'`,
  `bar_time = '2026-12-23 22:00:00+00'`, `payload = '{"v":1,"s":"ninguna"}'`) · Entonces `net.http_request_queue`
  queda con exactamente 1 fila más, con `method = 'POST'`,
  `url = 'http://host.docker.internal:54321/functions/v1/detectar'`,
  `headers ->> 'Authorization' = 'Bearer clave-de-prueba-no-real'`,
  `headers ->> 'Content-Type' = 'application/json'` y un cuerpo (`convert_from(body, 'utf8')::jsonb`) igual a
  `{"evento_id": "<id de la fila insertada>"}`, sin ninguna otra clave
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C2 · en local llama a host.docker.internal con la clave de Vault»
- **C3** · Dado el estado de C2 · Cuando se lee `jobs_runs` · Entonces hay exactamente 1 fila con
  `job = 'lanzar_detectar'` y `estado = 'ok'`, `inicio` y `fin` no nulos. Las claves de su `detalle`
  (`jsonb_object_keys`, en orden) son exactamente `{evento_id, request_id}`, con `evento_id` = id de la fila insertada y
  `request_id` = `id` de la fila nueva de `net.http_request_queue`
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C3 · jobs_runs registra la invocación»
- **C4** · Dado el estado de C2 · Cuando `service_role` inserta otra vez la misma terna (`'E5-xauusd-1d'`,
  `'XAUUSD'`, `'2026-12-23 22:00:00+00'`) con `on conflict (alert_name, symbol, bar_time) do nothing` · Entonces
  `eventos_webhook` sigue con 1 fila de esa terna, y `net.http_request_queue` y las filas de `jobs_runs` con
  `job = 'lanzar_detectar'` no crecen. Después, con `bar_time = '2026-12-24 22:00:00+00'`, cada una crece en
  exactamente 1
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C4 · un duplicado no lanza un segundo detectar»
- **C5** · Dado Vault con `supabase_url` y **sin** `service_role_key` · Cuando `service_role` inserta una fila en
  `eventos_webhook` · Entonces la inserción no falla (`lives_ok`), la fila queda en `eventos_webhook`,
  `net.http_request_queue` no crece, y `jobs_runs` gana 1 fila con `job = 'lanzar_detectar'`, `estado = 'error'` y
  `detalle = {"evento_id": "<id>", "motivo": "vault_incompleto"}`
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C5 · sin la clave en Vault guarda el evento y deja error en jobs_runs»
- **C6** · Dado la base local con las migraciones aplicadas · Cuando se consulta
  `has_function_privilege('<rol>', 'public.lanzar_detectar()', 'execute')` para `anon` y para `authenticated` ·
  Entonces las dos dan `false`
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C6 · anon y authenticated no ejecutan lanzar_detectar»
- **C7** · Dado el estado de C2 · Cuando se lee la fila insertada en `eventos_webhook` · Entonces `procesado_en` sigue
  nulo y `payload` es igual al insertado: el trigger no procesa ni modifica el evento
  · **Verifica:** `supabase/tests/0015_radar_lanzar_detectar.test.sql` › «C7 · el trigger no toca la fila del evento»
- **C8** · Dado la migración creada · Cuando se corre
  `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|host\.docker\.internal" supabase/migrations/0015_radar_lanzar_detectar.sql`
  · Entonces la salida es `0`, y `node scripts/producto/supabase-validar.mjs` termina con código 0 (numeración
  correlativa, sin secretos con forma conocida)
  · **Verifica:** los dos comandos, con esa salida.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo sube `supabase/migrations/0015_radar_lanzar_detectar.sql`
  (`riesgo.reglas_proyecto`, skill `plataforma-datos`). La tanda ya sale alta por otros bloques (migraciones de RF-20,
  `ingest`, `pine/`). Nunca entra con auto-merge.
- **Escritura irreversible:** cuando Sergio mergee la tanda a `dev`, `supabase-deploy.yml` aplica la migración en
  `iapro-dev`. Desde ese momento, cada fila de `eventos_webhook` lanza un pedido HTTP a `detectar` de `iapro-dev`. Si
  faltan los secretos de Vault, cada inserción deja `jobs_runs` en `error` (C5), sin perder el evento. Ningún test ni
  sesión escribe en un proyecto remoto (RT-08).
- **Seguridad:** la clave viaja solo en la cabecera del pedido. pg_net la guarda en `net.http_request_queue` hasta
  enviarla, y esa tabla solo la ve `postgres`. Ni `jobs_runs.detalle` ni un `raise` la muestran (C3 limita las claves
  del `detalle`). Si la clave de `iapro-dev` es del formato nuevo (`sb_secret_…`, no es un JWT), `detectar` no puede
  validarla con `verify_jwt` de la plataforma. Eso lo resuelve la configuración de `detectar` (RF-23), no este trigger.
- **Latencia:** pg_net no espera la respuesta dentro de la transacción, así que el trigger no frena a `ingest`
  (RNF-05, < 300 ms). Su `timeout_milliseconds` solo limita cuánto espera pg_net la respuesta de `detectar`. El
  constructor deja explícito el valor que use y lo anota en su informe; la Spec no fija ninguno.
- **S1** · Numeración: el bloque 1 se construye antes y se espera que ocupe `0012`–`0014` (RF-20, RF-25, RF-26). Si al
  construir el bloque 2 el siguiente número libre es otro, el constructor usa el correlativo en la migración y en el
  pgTAP, y lo anota en su informe y en los pendientes del PR · Fuente: `scripts/producto/supabase-validar.mjs:42`
  (correlativa desde 0001); precedente en la tanda #7 (RF-18 S6).
- **S2** · `eventos_webhook` y `jobs_runs` existen con las columnas de Spec §6.3: `id` de `eventos_webhook` es la clave
  y `jobs_runs.estado` acepta `ok`, `error` y `omitido`. Si RF-20 les da otro tipo, el test se ajusta sin cambiar los Cn
  · Fuente: Spec §6.3; skill `plataforma-datos` (`uuid` como clave).
- **S3** · El cuerpo del pedido es solo `{"evento_id": …}`: `detectar` lee la fila con el service role. Así el `payload`
  crudo (que trae el campo `k`, RF-30) no se copia a ninguna parte. Es el contrato con RF-23, cuya spec debe leer ese
  campo · Fuente: Spec §6.3 (`eventos_webhook` guarda el `payload`), RNF-04.
- **S4** · `job = 'lanzar_detectar'` (sigue el nombre de `lanzar_guardian()` de Spec §6.4). No es `detectar`, el job
  que escribe la propia Edge Function (RF-23, RF-37) y que mira `RD-watchdog` («`jobs_runs` sin `ok` de `detectar`»,
  Flujo E). Así un lanzamiento no se cuenta como una detección hecha · Fuente: Spec §4.2 Flujo E, §6.4.
- **S5** · Un fallo al encolar (falta un secreto en Vault, o un error de `net.http_post`) no revierte la inserción:
  queda `jobs_runs` con `error` y el evento queda guardado con `procesado_en` nulo. Si se revirtiera, `ingest`
  respondería 5xx y TradingView reintentaría sin arreglar la configuración. Además se perdería el evento, que es la
  entrada del journal · Fuente: DE-05 (`ingest` guarda y responde 200; nunca procesa), RT-05 (reintentos solo ante
  5xx), RNF-06 y Flujo E (el watchdog avisa cuando falta el `ok` de `detectar`).
- **S6** · Los valores de Vault no van al repositorio. En local los carga quien prueba (`supabase_url =
  http://host.docker.internal:54321` y la clave de la base local); en `iapro-dev` los carga Sergio. Es un pendiente del
  PR, que le marca el botón exacto · Fuente: Spec §6.1; skill `plataforma-datos` («secretos de las funciones SQL en
  Vault, nunca en una tabla ni en el código SQL»); `supabase/seed.sql:1` (la semilla corre también fuera de la base local).

## 7. Preguntas abiertas
Ninguna. Lo que la Spec no fija es técnico y queda como supuesto con su fuente (S1–S6).

## 8. Fuera de la Spec
- Reintentar el pedido a `detectar` o reprocesar los eventos con `procesado_en` nulo. La Spec solo pide que el
  watchdog avise (Flujo E). Si Sergio quiere reprocesarlos, es una RF nueva.
- No aplica en esta RF: Regla D y mensaje canónico (no hay pantalla ni botón).

---

<!-- 01-spec-RF-23.md -->
# Spec · tarea 132 · RF-23 · Edge Function `detectar` (bloque 2 de la Tanda 2)

Estado: LISTA

- **Interfaz:** IF-02 (transversal: núcleo `radar-core` y Edge Function) · **Tipo:** feat · **Scope:** radar · **Issue:** #132

## 1. Objetivo
Cuando llega el aviso de cierre de vela de TradingView, `detectar` decide con `radar-core` (el mismo código del
backtest) si hay una señal de E5. Si la hay, calcula entrada, stop, objetivo y tamaño, la valida y la guarda en
`senales` como `nueva` o `rechazada`, con su motivo. Si no la hay, deja el latido de la alerta. Es el paso que pone
en vivo lo que aprobó la Puerta 1, sin volver a decidir nada (Spec §1.5 reglas 2, 3 y 7).

## 2. Contexto (fuentes)
- **RF-23** (Spec §4.3): qué hace y «Listo cuando». **Flujo B** (Spec §4.2): ingest → `eventos_webhook` → trigger →
  `detectar` → `senales` → `notificaciones`, sin esperar a Claude.
- **RN-34 a RN-39** (Spec §5.7): las validaciones antes de emitir. Las reglas de fondo: **RN-02** (escalera y topes de
  entradas), **RN-03** (tamaño), **RN-04** (posiciones, clústeres, riesgo abierto), **RN-06**, **RN-07** y **RN-08**
  (entrada, stop y objetivo), **RN-12** y **RN-13** (viernes y veto macro), **RN-14** (BTC solo largos), **RN-23** (Spec §5.1–§5.2).
- **RN-43 ⚠** (el mapa lo marca con dos definiciones): la de Spec §5.2 es la regla de E5 y es la que usa esta RF. La
  de Spec §5.7 es la pausa mensual: es de RF-28 y esta RF no la usa. No chocan en esta RF (ver §8).
- Spec §3.5 (radar-core se importa y no se reescribe; `combinaciones` es la única tabla que dice qué vigilar; 20
  fixtures por estrategia aprobada) · Spec §3.6 (combinaciones `activa` de E5: oro 1d, EUR/USD 1d, BTC 4h).
- Spec §6.3 (columnas de `senales`, `alertas_tv`, `eventos_webhook`, `notificaciones`, `jobs_runs`, `posiciones`,
  `parametros`, `eventos_macro`) · Spec §6.2 (`combinaciones`, `activos`) · Spec §7.5 (fixtures) · RF-30 (campos del
  JSON del Pine: `v, s, sym, t, c, ema20, ema50, ema200, rsi14, atr14, hi, lo, k`).
- **RNF-01** (equivalencia con el backtest, tolerancia 1e-6) · **RNF-02** (determinismo) · **RNF-03** (idempotencia:
  `evento_id` único en `senales`) · **RNF-04** (escribe solo el service role; secretos fuera del código) · **RNF-05**
  (Claude fuera del camino de la notificación) · **RNF-06** (`jobs_runs` en toda función) · **RNF-07** (UTC en la base).
- **RT-01** (`radar-core` sin `node:*`, `npm:*` ni `jsr:*`) · **RT-02** (las Edge Functions importan `radar-core` por la
  ruta relativa de `deno.json`) · **RT-03** · **RT-08** (tests con mocks) · **RT-12** (los fixtures no se generan en la nube).
- ADR-002 (una sola implementación en TypeScript) · ADR-004 (dev y prd, sin qa).
- Spec §15 **D-02** (EUR/USD con `activo_v1 = false`) y **D-13** (BTC 4h solo en papel).
- Bloques de la tanda #132: el bloque 2, «ingesta y detección», junta RF-21, RF-22, RF-23 y RF-38. Spec §4.5 trae el
  mismo reparto.

## 3. Alcance
**SÍ**
- Una función pura en `radar-core` (`detectarSenal`) que recibe el aviso del Pine ya leído y el estado del radar
  (combinación, instrumento, parámetros, posiciones, señales pendientes, cierres, eventos macro) y devuelve una de
  estas respuestas: «ninguna», «sin señal de radar-core» o una señal con estado `nueva` o `rechazada`.
- Niveles de E5 con el código de E5 que ya existe. Se saca de `senalEn` de `e5.ts` una función `nivelesE5` que
  calcula entrada, stop y objetivo, o `null` si R no es positivo o el stop pasa el tope de RN-07. `senalEn` la usa, de
  modo que el backtest y el radar corren el mismo código y los tests de E5 que ya existen siguen en verde.
- Validaciones en un orden fijo, el mismo de la simulación del backtest (`simular`, `decidir`; S3):
  1. `mismo_activo` (RN-04): `posicion_abierta`.
  2. `viernes` (RN-37 · RN-12): `viernes`.
  3. `veto_macro` (RN-34): `veto_macro`.
  4. `direccion` (RN-14): `sin_corto`.
  5. `escalera` (RN-39 · RN-02): el motivo de la escalera de radar-core.
  6. `tamano` (RN-38 · RN-03): `no_ejecutable`.
  7. `portafolio` (RN-35 · RN-36 · RN-37): `cluster_lleno` o el motivo de `evaluarPortafolio`.
  La primera que falla deja la señal `rechazada` con su motivo. Las que siguen quedan `no_evaluada`.
- Tamaño con `calcularTamano`, escalera con `crearEscalera` (política `detener`) y portafolio con `evaluarPortafolio`
  de radar-core. Ninguna fórmula nueva.
- `vence_en` = cierre de la vela siguiente (S5).
- Edge Function `supabase/functions/detectar/`. Recibe la llamada del trigger, lee el evento y el estado de la base, llama
  a `detectarSenal` y escribe:
  - el latido en `alertas_tv` (señal «ninguna»);
  - la fila en `senales` (`nueva` o `rechazada`);
  - dos filas `pendiente` en `notificaciones` (solo para `nueva`);
  - `eventos_webhook.procesado_en`;
  - `jobs_runs` al empezar y al terminar.
- Combinación que no está `activa` para la estrategia, el activo y el timeframe del aviso: no crea la señal y deja en
  `jobs_runs` el motivo `combinacion_inactiva`.
- Idempotencia: un evento que ya tiene su señal no crea otra ni vuelve a encolar avisos (RNF-03).
- Camino de error: aviso mal formado o falla de la base → `jobs_runs` con `estado = error`, respuesta HTTP 500 y
  ninguna señal a medias. El detalle nunca trae el payload ni el secreto `k`.
- `input_snapshot` sin el campo `k`.
- Equivalencia con los 20 fixtures de E5 (Listo cuando de RF-23): un test que recorre los archivos reales cuando
  existen y un caso hecho a mano que corre siempre.

**NO**
- Crear o cambiar tablas, columnas, `UNIQUE`, RLS, Realtime o RPC. Es RF-20, bloque 1 de esta misma tanda #132 (Spec
  §4.3 RF-20 · §6.3). Esta RF lee y escribe las columnas de §6.3 con los nombres que fije ese bloque. Ningún archivo de
  `supabase/migrations/**` ni de `supabase/tests/**` entra en este diff.
- La Edge Function `ingest`, el trigger que llama a `detectar` y el simulador `scripts/tv-sim.ts`. Son RF-21, RF-22 y
  RF-38 de este mismo bloque 2 (Spec §4.3).
- Enviar el email o el push (RF-29, bloque 4), redactar la explicación con Claude (RF-27, bloque 7), pasar una señal a
  `notificada`, `ejecutada`, `ignorada` o `vencida` (RF-25, bloque 1), el guardián (RF-24) y el Pine (RF-30, bloque 6).
- Sentry y healthchecks.io (RF-37, bloque 4). Aquí solo `jobs_runs`.
- `supabase-deploy.yml` y cualquier archivo de `.github/` (RF-39, bloque 9; el candado no deja escribirlos).
- Generar los fixtures de E5 (`packages/radar-core/fixtures/e5/` y `fixtures/series/`). Salen de `pnpm backtest
  fixtures` (RF-14) en Actions o en el PC, nunca en la nube de la fábrica (RT-12). Ningún archivo de datos de fixtures
  entra en este diff.
- Cambiar las reglas o los parámetros de E5, los indicadores, el motor o la escalera, y tocar
  `packages/backtest/config/**` (pre-registro firmado).
- Leer `activo_v1` de EUR/USD o aplicar D-13 (BTC 4h solo en papel) dentro de `detectar` (ver P4).
- Sesgo macro RN-42 (`sesgo_entrada`), pausa mensual RN-43 de §5.7 y protocolo humano RN-41.
- Dependencias nuevas (ni `@supabase/supabase-js`: la función habla con PostgREST por `fetch`) y cambios en
  `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` o `supabase/config.toml`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/radar/detectar.ts` | crear | `detectarSenal`: lectura de los campos del aviso, niveles con `nivelesE5`, `vence_en`, escalera reconstruida, tamaño, portafolio, validaciones en orden fijo y resultado |
| `packages/radar-core/src/radar/detectar.test.ts` | crear | C1–C11 |
| `packages/radar-core/src/estrategias/e5.ts` | modificar | sacar `nivelesE5` de `senalEn` (mismo resultado) |
| `packages/radar-core/src/estrategias/e5.test.ts` | modificar | C12 |
| `packages/radar-core/src/mod.ts` | modificar | exportar `detectarSenal`, `nivelesE5` y sus tipos |
| `packages/backtest/src/equivalencia/detectar.test.ts` | crear | C13 (los 20 fixtures reales de E5) |
| `supabase/functions/detectar/procesar.ts` | crear | `procesarEvento(eventoId, db)`: lecturas, llamada a `detectarSenal` y escrituras, con el cliente de la base inyectado |
| `supabase/functions/detectar/procesar.test.ts` | crear | C14–C21 |
| `supabase/functions/detectar/index.ts` | crear | `Deno.serve`: lee `evento_id` del cuerpo, arma el cliente PostgREST con `fetch` y la clave del entorno, y llama a `procesarEvento` |
| `supabase/functions/detectar/deno.json` | crear | mapa `"@radar/core": "../../../packages/radar-core/src/mod.ts"` (RT-02) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto ·
CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Datos de prueba de C1–C11** (inventados y verificados a mano). En el texto los decimales van con coma; en el código,
con punto. Las fechas van en UTC.
- **Instrumento «oro de prueba»:** `id` `xauusd`, clase `oro`, `permiteCorto` true, `valorPorPaso` 0,1,
  `margenPct` 5, `stopTopePct` 2,5, clústeres largo `['anti_usd']` y corto `[]`, USD largo `contra` y corto `favor`.
- **Parámetros:** `entrada.offset_atr` 0,1, `stop.atr_mult` 1,5, `objetivo.r` 2 y `e5.ventana_velas` `{1d: 252, 4h: 1512}`.
- **Estado del radar:**
  - capital base 5.000 USD, sin cierres ni llenados, sin posiciones abiertas ni señales pendientes;
  - sin eventos macro y veto macro de la combinación `false`;
  - `horasPreviasVeto` 24 y `riesgoMaxFinDeSemanaPct` 2;
  - timeframe `1d`.
- **«Aviso base»:** `s` `largo`, `t` `2026-03-03T22:00:00Z` (martes), `c` 1.995, `hi` 2.000, `lo` 1.990 y `atr14` 20.

**Del cambio** (solo lo propio de esta tarea):

- **C1** · Dado el aviso base y el estado de partida · Cuando se llama a `detectarSenal` · Entonces devuelve:
  - una señal `nueva`, `lado` `largo`;
  - `entrada` 2.002, `stop` 1.972, `objetivo` 2.062;
  - `pasos` 16, `riesgo_real_pct` 0,96 y `margen_pct` 3,2032 (tolerancia 1e-9);
  - `vence_en` `2026-03-04T22:00:00Z`;
  - `motivo_rechazo` `null`;
  - `validaciones`: 7 elementos en el orden `mismo_activo`, `viernes`, `veto_macro`, `direccion`, `escalera`, `tamano`,
    `portafolio`, todos con `resultado` `ok`, salvo `veto_macro`, que queda `no_aplica`.
  · **Verifica:** `packages/radar-core/src/radar/detectar.test.ts` › «C1 · señal nueva con los niveles de E5 y el tamaño de RN-03»

- **C2** · Dado el estado de partida y el aviso base con `s` `ninguna` · Cuando se llama a `detectarSenal` · Entonces
  devuelve `{ tipo: 'ninguna' }`, sin niveles ni validaciones.
  · **Verifica:** `detectar.test.ts` › «C2 · señal ninguna»

- **C3** · Dado el estado de partida más una posición abierta con estos datos:
  - instrumento `eurusd`, clase `forex`, clústeres largo `['anti_usd']`, `valorPorPaso` 1.000, `margenPct` 3,33;
  - lado `largo`, entrada 1,1000, stop actual 1,0950, `pasos` 1, llenada el `2026-03-02T22:30:00Z`.

  · Cuando se llama a `detectarSenal` con el aviso base (oro largo) · Entonces la señal queda `rechazada`, con
  `motivo_rechazo` `cluster_lleno`. La validación `portafolio` trae `resultado` `falla` y en su detalle el motivo de
  radar-core `cluster_anti_usd`. Las seis validaciones anteriores quedan `ok` (`veto_macro` queda `no_aplica`).
  · **Verifica:** `detectar.test.ts` › «C3 · clúster lleno → rechazada con cluster_lleno»

- **C4** · Dado el estado de partida con veto macro de la combinación `true` y un evento `{ fechaUtc: '2026-03-04',
  impacto: 'alto' }` · Cuando se llama con el aviso base · Entonces queda `rechazada` con `motivo_rechazo`
  `veto_macro`. Las validaciones `direccion`, `escalera`, `tamano` y `portafolio` quedan `no_evaluada`.
  · **Verifica:** `detectar.test.ts` › «C4 · veto macro RN-34»

- **C5** · Dado el estado de partida · Cuando se llama con el aviso base y `t` `2026-03-05T22:00:00Z` (jueves) ·
  Entonces `vence_en` es `2026-03-06T22:00:00Z` y la señal queda `rechazada` con `motivo_rechazo` `viernes` (RN-37: la
  señal del jueves no se coloca en oro).
  · **Verifica:** `detectar.test.ts` › «C5 · jueves en oro → viernes»

- **C6** · Dado el estado de partida · Cuando se llama con el aviso base y `t` `2026-03-06T22:00:00Z` (viernes) ·
  Entonces `vence_en` es `2026-03-09T22:00:00Z` (lunes) y la señal queda `nueva`.
  · **Verifica:** `detectar.test.ts` › «C6 · viernes → vence al cierre del lunes»

- **C7** · Dado el estado de partida con un instrumento `btcusdt`: clase `cripto`, `permiteCorto` false, `stopTopePct`
  `null`, `valorPorPaso` 0,00001 · Cuando se llama con `s` `corto`, `hi` 60.000, `lo` 59.000, `c` 59.500, `atr14` 1.000,
  `t` `2026-03-03T20:00:00Z` y timeframe `4h` · Entonces:
  - la señal queda `rechazada` con `motivo_rechazo` `sin_corto`;
  - `vence_en` es `2026-03-04T00:00:00Z`.
  · **Verifica:** `detectar.test.ts` › «C7 · BTC corto → sin_corto; 4h vence a las 4 horas»

- **C8** · Dado el estado de partida con un instrumento igual al oro de prueba pero con `valorPorPaso` 1 · Cuando se
  llama con el aviso base · Entonces:
  - `pasos` es 1 y `riesgo_real_pct` es 0,6 (bajo 0,7);
  - la señal queda `rechazada` con `motivo_rechazo` `no_ejecutable`;
  - la validación `tamano` trae en su detalle `riesgo_fuera_de_rango`.
  · **Verifica:** `detectar.test.ts` › «C8 · tamaño no ejecutable RN-38»

- **C9** · Dado el estado de partida con dos llenados el `2026-03-03` (a las 01:00 y a las 02:00 UTC) y sin posiciones
  abiertas · Cuando se llama con el aviso base · Entonces la señal queda `rechazada` con `motivo_rechazo`
  `tope_diario` (RN-02 · RN-39: máximo 2 entradas por día).
  · **Verifica:** `detectar.test.ts` › «C9 · tope de 2 entradas por día»

- **C10** · Dado el estado de partida · Cuando se llama con el aviso base y `atr14` 60 · Entonces devuelve
  `{ tipo: 'sin_senal_core' }`, sin fila que guardar. Con esos datos, nivel 2.006, stop 1.916 y R = 90, que es 4,49 %
  del nivel, sobre el tope de 2,5 % (RN-07: si supera el tope, no se opera). Con el aviso base sin cambios (R = 30,
  1,4985 %), la misma llamada devuelve la señal de C1.
  · **Verifica:** `detectar.test.ts` › «C10 · stop sobre el tope → sin señal»

- **C11** · Dado el aviso base · Cuando se llama a `detectarSenal` dos veces con la misma entrada · Entonces los dos
  resultados son iguales con `toStrictEqual`. Además, `packages/radar-core/src/radar/detectar.ts` no contiene
  `Date.now`, `new Date()` sin argumento, `Math.random`, `import … from 'node:`, `npm:` ni `jsr:` (RNF-02 · RT-01).
  · **Verifica:** `detectar.test.ts` › «C11 · determinista», y `grep -nE "Date\.now|new Date\(\)|Math\.random|from 'node:|npm:|jsr:" packages/radar-core/src/radar/detectar.ts`
  sin salida.

- **C12** · Dado `nivelesE5` exportado desde `mod.ts`, los parámetros de prueba de `e5.test.ts` (ventana de 3 velas)
  y el fixture `packages/radar-core/fixtures/indicadores/xauusd.json` · Cuando se compara, en cada señal que `e5()` saca
  de ese fixture (al menos una), el resultado de `nivelesE5` con el `nivel`, el `stop` y el `objetivo` de esa señal.
  `nivelesE5` recibe `hi` y `lo` armados como en S1 · Entonces los tres valores son iguales (`toBe`). Además,
  `pnpm --filter radar-core test` pasa completo, con los tests de E5 que ya existían sin cambios en sus expectativas.
  · **Verifica:** `packages/radar-core/src/estrategias/e5.test.ts` › «C12 · nivelesE5 da lo mismo que la señal de E5»
  · `pnpm --filter radar-core test` termina con código 0.

- **C13** · Dado cada par de fixtures `packages/radar-core/fixtures/e5/e5_<activo>_<tf>_trades.json` y su serie
  `packages/radar-core/fixtures/series/<activo>_<tf>_indicadores.json` · Cuando el test arma, por cada operación, el
  aviso que mandaría el Pine (S1) y llama a `detectarSenal` · Entonces:
  - `entrada`, `stop` y `objetivo` coinciden con `entry_level`, `stop_level` y `tp_level` con error relativo ≤ 1e-6;
  - el capital se deriva de la operación: `steps` × |`entry_level` − `stop_level`| × `valor_por_paso` × 100 ÷ `risk_pct`,
    con `valor_por_paso` de `instruments.yaml` leído con `leerConfiguracion`;
  - con ese capital existe un escalón de `ESCALONES_PCT` (1; 0,75; 0,5) con el que `pasos` = `steps`;
  - `riesgo_real_pct` difiere de `risk_pct` en ≤ 1e-6 relativo (P1).

  Cuando `fixtures/e5/` no tiene archivos, el caso queda **omitido** (`it.skip`), con el nombre «C13 · sin fixtures de
  E5 en el repo (RT-12: se generan en Actions o en el PC)». Se cierra cuando llegan los fixtures, fuera de la nube.
  · **Verifica:** `packages/backtest/src/equivalencia/detectar.test.ts` › «C13 · los 20 fixtures de E5: misma entrada, stop, objetivo y tamaño»
  · en la nube, `pnpm --filter backtest exec vitest run src/equivalencia/detectar.test.ts` informa el caso como skipped.

**Edge Function** (C14–C21). El cliente de la base es un mock de `db` en `procesar.test.ts`. El evento es
`11111111-1111-1111-1111-111111111111`; su payload es el aviso base más `sym` `XAUUSD`, `v` 1 y `k`
`clave-de-prueba`; `alert_name` es `e5_xauusd_1d`. La combinación es E5 · `xauusd` · `1d`, `activa`, con
`params_hash` `hash-prueba`. La versión vigente de `parametros` es la 3.

- **C14** · Dado el evento con el aviso base, la combinación activa y la base sin posiciones · Cuando se llama a
  `procesarEvento` · Entonces:
  - se hace un solo insert en `senales`, con:
    - `evento_id` = el del evento, `combinacion_id` = el de la combinación;
    - `activo_id` `xauusd`, `estrategia_id` `E5`, `lado` `largo`, `estado` `nueva`;
    - `entrada` 2.002, `stop` 1.972, `objetivo` 2.062, `pasos` 16;
    - `parametros_version` 3, `params_hash` `hash-prueba`, `vence_en` `2026-03-04T22:00:00Z`;
    - `validaciones` con 7 elementos y un `input_snapshot`;
  - se hacen dos inserts en `notificaciones`, uno con `canal` `email` y otro con `canal` `pushover`, los dos con
    `tipo` `senal`, `prioridad` `normal`, `estado` `pendiente` y `payload.senal_id` = el id de la señal;
  - se actualiza `eventos_webhook` con `procesado_en` no nulo para ese evento.
  · **Verifica:** `supabase/functions/detectar/procesar.test.ts` › «C14 · señal nueva: senales, dos notificaciones y procesado_en»

- **C15** · Dado el mismo caso de C14 · Cuando se lee el `input_snapshot` del insert a `senales` · Entonces no tiene la
  clave `k` en ningún nivel. `JSON.stringify` de todos los argumentos pasados al mock no contiene `clave-de-prueba`.
  · **Verifica:** `procesar.test.ts` › «C15 · el secreto k no se guarda ni se registra»

- **C16** · Dado el evento con `s` `ninguna` · Cuando se llama a `procesarEvento` · Entonces:
  - se hace un upsert en `alertas_tv` con `activo_id` `xauusd`, `alert_name` `e5_xauusd_1d`, `ultimo_latido`
    `2026-03-03T22:00:00Z` y `estado` `sana`;
  - no hay ningún insert en `senales` ni en `notificaciones`;
  - `jobs_runs` termina con `estado` `ok`.
  · **Verifica:** `procesar.test.ts` › «C16 · ninguna → latido en alertas_tv»

- **C17** · Dado el evento de C14 y la combinación E5 · `xauusd` · `1d` con `decision` `descartada` (y aparte el caso
  sin fila de combinación) · Cuando se llama a `procesarEvento` · Entonces, en los dos casos:
  - no hay insert en `senales` ni en `notificaciones`;
  - la fila de `jobs_runs` del job `detectar` termina con `estado` `omitido` y `detalle.motivo` `combinacion_inactiva`.
  · **Verifica:** `procesar.test.ts` › «C17 · combinación descartada → no se crea, combinacion_inactiva en jobs_runs»

- **C18** · Dado el evento de C14 y una posición abierta de `eurusd` largo (datos de C3) que el mock devuelve · Cuando
  se llama a `procesarEvento` · Entonces:
  - hay un insert en `senales` con `estado` `rechazada` y `motivo_rechazo` `cluster_lleno`;
  - no hay ningún insert en `notificaciones` (S7).
  · **Verifica:** `procesar.test.ts` › «C18 · rechazada por clúster: se guarda y no se avisa»

- **C19** · Dado que el mock ya tiene una fila de `senales` con `evento_id` = el evento de C14 · Cuando se llama a
  `procesarEvento` · Entonces:
  - no hay insert nuevo en `senales` ni en `notificaciones`;
  - `jobs_runs` termina con `estado` `omitido` y `detalle.motivo` `ya_procesado` (RNF-03).
  · **Verifica:** `procesar.test.ts` › «C19 · evento repetido no duplica»

- **C20** · Dado que la lectura de `posiciones` en el mock falla (rechaza con `Error('fallo de red')`) · Cuando se llama
  a `procesarEvento` · Entonces:
  - devuelve `{ status: 500 }`;
  - no hay insert en `senales` ni en `notificaciones`;
  - `jobs_runs` termina con `estado` `error` y un `detalle` que no contiene `clave-de-prueba` ni el payload.

  Con un payload sin `t`, el resultado es el mismo y `detalle.motivo` vale `payload_invalido`.
  · **Verifica:** `procesar.test.ts` › «C20 · falla de la base o payload inválido → error en jobs_runs y 500»

- **C21** · Dado cualquier llamada de C14 a C20 · Cuando se mira el orden de las llamadas al mock · Entonces:
  - la primera escritura es un insert en `jobs_runs` con `job` `detectar` e `inicio` no nulo;
  - la última es su cierre, con `fin` no nulo y el `estado` del caso;
  - `procesar.ts` no llama a `UPDATE` sobre `senales` ni sobre `posiciones`.
  · **Verifica:** `procesar.test.ts` › «C21 · jobs_runs al empezar y al terminar» ·
  `pnpm exec vitest run supabase/functions/detectar/procesar.test.ts` termina con código 0 ·
  `pnpm exec deno check supabase/functions/detectar/index.ts` termina con código 0 ·
  `git diff origin/dev...HEAD -- 'supabase/functions/detectar/*.ts' ':(exclude).fabrica'` no muestra una URL de
  proyecto ni un ref fijos (ni `supabase.co` ni `vhqszrayahmkgaeofhvr`).

## 6. Riesgos y supuestos
- **Riesgo de datos:** `detectar` escribe con el service role en `senales`, `notificaciones`, `alertas_tv`, `jobs_runs`
  y `eventos_webhook` de `iapro-dev` cuando se despliegue (RF-39). Una señal insertada no se borra (las rechazadas
  también quedan, §1.5 regla 7). En este PR no se escribe en ninguna base: todo es mock (RT-08). Ninguna llamada al
  orquestador: la fila en `notificaciones` la toma RF-29.
- **Riesgo de seguridad:** el payload trae el secreto `k` (RF-21 ya lo validó). Si llegara a `input_snapshot`, a
  `jobs_runs` o a un log, quedaría a la vista del dashboard. C15 y C20 lo cierran. La clave secreta sale de `Deno.env`
  y nunca va fija en el código. Los nombres están en `docs/brain/ambientes.md`.
- **Nivel esperado:** **medio** por esta RF. Lo dan `packages/radar-core/src/estrategias/**` y `supabase/functions/**`
  en `riesgo.reglas_proyecto`. La tanda entera sale **alto** por `supabase/migrations/**` (bloque 1) y `pine/**` (bloque
  6). Esta RF lo subiría a alto si tocara `supabase/functions/ingest/**`, `supabase/migrations/**`, `package.json` o
  `packages/backtest/config/**`.
- **Gate:** `pnpm test` corre `vitest` por paquete de `pnpm-workspace.yaml`, así que no corre
  `supabase/functions/detectar/procesar.test.ts`, y `pnpm deno:check` solo revisa `radar-core`. C21 da los dos comandos
  exactos. Que el gate los corra es de RF-39 (P5).
- **S1 · Campos del aviso** (RF-30 los nombra, no dice qué significa cada uno):
  - `s` ∈ {`largo`, `corto`, `ninguna`} es la señal y `t` es el cierre de la vela en ISO-8601 UTC;
  - `hi` y `lo` son los extremos del tramo, como `tramo_high` y `tramo_low` de Spec §7.5. En E5, el tramo va del nivel
    roto al extremo de la vela de ruptura: en un largo, `hi` = máximo de la vela y `lo` = máximo de las 252 velas
    anteriores (1.512 en 4h); en un corto, `lo` = mínimo de la vela y `hi` = mínimo de las 252 anteriores.

  Así RN-06 («máximo del tramo + 0,1 ATR») y RN-07 («mínimo del tramo o 1,5 ATR, el más amplio») dan exactamente la
  entrada y el stop de E5 (RN-43, Spec §5.2) con los campos de RF-30, sin agregar uno. La spec de RF-30 (bloque 6)
  tiene que mandar lo mismo. INT-1 lo prueba de punta a punta.
- **S2 · Estrategia y timeframe** salen de `eventos_webhook.alert_name` con la forma `<estrategia>_<activo>_<tf>` (p. ej.
  `e5_xauusd_1d`). El activo sale de `activos.instrumento_vivo` = `sym`. Contrato con RF-21 y RF-30. Fuente: Spec §7.2
  (una alerta por activo aprobado).
- **S3 · Orden fijo** = el de `simular` (`decidir`) del backtest, porque lo que se opera es lo que se backtesteó (§1.5
  regla 2, RNF-01) y `evaluarPortafolio` junta RN-35, RN-36 y el 2 % de RN-37 en una sola comprobación que no se
  reescribe. RF-23 dice «RN-34..RN-39 en orden fijo», sin decir cuál (P2).
- **S4 · Escalera, capital y topes:** se reconstruyen con `crearEscalera(capitalBase, 'detener')`.
  - Cada posición aporta su `abierta_en` como llenado y, si está cerrada, su `cerrada_en`, `resultado_usd` y `r_real`
    como cierre, en orden de tiempo.
  - El capital base es `parametros` vigente → `contenido.capital.base_usd` (forma de `params.yaml`). Es el «capital
    cerrado» que usa el backtest. RN-39 nombra `parametros_semana` como fuente (P3).
  - `horasPreviasVeto` y `riesgoMaxFinDeSemanaPct` salen del mismo `contenido` (`veto_macro.horas_previas` y
    `fin_de_semana.riesgo_max_pct`). Los parámetros de E5 salen de `combinaciones.params` y el veto macro, de
    `combinaciones.veto_macro`.
- **S5 · `vence_en`:**
  - 1d: `t` + 24 h, salvo que la vela sea de viernes y el activo no sea `cripto`, en cuyo caso es `t` + 72 h (lunes,
    RN-37);
  - 4h: `t` + 4 h.

  No se ajustan feriados ni el cambio de horario de verano. RF-25 vence las señales «en velas de mercado abierto» (P6).
- **S6 · Portafolio:**
  - riesgo de cada posición abierta (`abierta`, `breakeven`, `reducida`) = máx(0, signo × (`entrada_real` −
    `stop_actual`)) × `pasos` × `valor_por_paso`, en % del capital (RN-04: BE aporta 0);
  - las señales `nueva` o `notificada` aún no vencidas cuentan como órdenes colocadas, con su riesgo planificado. Así lo
    hace el backtest (portafolio.ts, S10);
  - `margen_pct` de la señal = margen en USD ÷ capital × 100.
- **S7 · Avisos:** solo una señal `nueva` encola `notificaciones` (email y Pushover, prioridad normal, Flujo B). Una
  `rechazada` queda en `senales` y en el journal, sin aviso. El 🟢 de Flujo B es una señal que se puede colocar (P7).
- **S8 · Mapeo de `activos` a `Instrumento`:** `procesar.ts` arma el `Instrumento` y el `InstrumentoEstrategia` de
  radar-core con las columnas de `activos` que deje RF-20. Las que hoy no existen (clase, clústeres por dirección,
  dirección USD, tope de stop, costo) las agrega RF-20 o salen de `parametros`. INT-1 comprueba que calcen (P8).
- **S9 · Latido:** solo una señal «ninguna» actualiza `alertas_tv`, como dicen RF-23 y §6.3 (P9).
- **S10 · Veto macro:** cuentan los eventos de `eventos_macro` con `impacto` = `alto`, de cualquier país, como el veto
  del backtest con FOMC, CPI y NFP (RN-13). Su fecha se pasa como `AAAA-MM-DD` (P10).

## 7. Preguntas abiertas
- P1 · Los fixtures de RF-14 (Spec §7.5) no traen el capital ni el escalón con que se dimensionó cada operación. C13
  deriva el capital y acepta cualquiera de los tres escalones. ¿Se agrega una columna `capital_usd` a §7.5 para
  comparar el tamaño sin ambigüedad? · **Bloquea:** no · **Se resuelve con:** Spec §7.5 · RNF-01
- P2 · ¿El «orden fijo» de RN-34..RN-39 es el del backtest (S3) o el de la numeración? Si es el de la numeración, el
  motivo guardado cambia cuando fallan dos reglas a la vez, pero no cambia qué señal queda rechazada · **Bloquea:** no ·
  **Se resuelve con:** Spec §4.3 RF-23 · §1.5 regla 2
- P3 · RN-39 nombra `parametros_semana` como fuente del escalón. La spec usa la escalera de radar-core reconstruida con
  las posiciones (S4), que el lunes da el mismo escalón y además aplica a mitad de semana las rachas y los topes, como el
  backtest. ¿Vale así, o el escalón queda fijo toda la semana? · **Bloquea:** no · **Se resuelve con:** Spec §5.7
  RN-39 · §4.2 Flujo A
- P4 · EUR/USD está `activa` con `activo_v1 = false` (D-02) y BTC 4h es solo papel (D-13). La spec no le pide a
  `detectar` nada distinto para esas dos: crea la señal como para el oro y Sergio decide «Ignoré». ¿Así, o una señal de
  EUR/USD debe quedar `rechazada` mientras D-02 siga abierta? · **Bloquea:** no · **Se resuelve con:** Spec §3.6 · §15 D-02 y D-13
- P5 · El gate no corre los tests de `supabase/functions/**` ni hace `deno check` de las funciones. ¿Lo agrega RF-39
  (`supabase db lint`, `deno check`) a `gate.completo`? · **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-39
- P6 · `vence_en` no contempla feriados ni el cambio de hora de Nueva York (S5). ¿Se toma `activos.horario_mercado` y
  `session_close_utc` cuando RF-20 los deje? · **Bloquea:** no · **Se resuelve con:** Spec §6.2 `activos` · RN-19
- P7 · ¿Una señal `rechazada` avisa a Sergio (email o push) o solo queda en el journal (S7)? · **Bloquea:** no ·
  **Se resuelve con:** Spec §4.2 Flujo B · §8.3
- P8 · ¿Qué columnas de `activos` trae RF-20 para clase, clústeres por dirección, dirección USD, tope de stop y costo
  (S8)? · **Bloquea:** no · **Se resuelve con:** spec de RF-20 de esta tanda · Spec §6.2
- P9 · Si solo «ninguna» deja latido, un activo que dio señal hoy saldría «sin latido» en Sistema (RF-35, rojo). ¿Una
  señal también cuenta como latido? · **Bloquea:** no · **Se resuelve con:** Spec §6.3 `alertas_tv` · RF-35
- P10 · RN-34 dice «para el activo»; `eventos_macro.pais` no se cruza hoy con ningún activo. ¿Todo evento de alto
  impacto veta todos los activos, como en el backtest (S10)? · **Bloquea:** no · **Se resuelve con:** Spec §5.7 RN-34 · RN-13

## 8. Fuera de la Spec
- Cómo llegan a `detectar` el máximo y el mínimo de las 252 velas de E5: RF-30 no define qué son `hi` y `lo`. La spec
  usa el supuesto S1, que encaja con RN-06 y RN-07 sin agregar campos.
- La pausa mensual de RN-43 (§5.7) no entra en `detectar`. El ⚠ de RN-43 es un mismo ID con dos reglas distintas (E5 en
  §5.2 y la pausa en §5.7); en esta RF no chocan. Cuando se toque la Spec, conviene renumerar una de las dos.

---

<!-- 01-spec-RF-38.md -->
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
