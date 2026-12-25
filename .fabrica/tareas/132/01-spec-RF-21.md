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
