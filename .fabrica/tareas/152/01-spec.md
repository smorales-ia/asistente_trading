# Spec · bloque 6/7 · redactor y pantallas (tarea 152)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-27 · C1». -->

- **Bloque:** 6/7 · **RF:** RF-27, RF-32, RF-33, RF-34, RF-36 · **Base:** no

---

<!-- 01-spec-RF-27.md -->
# Spec · tarea 152 · RF-27 · Edge Function `redactar`: diferencia con §4.6 (Tanda 3)

Estado: LISTA

- **Interfaz:** transversal (radar-core y Edge Function `redactar`; Flujo B de IF-02; tanda con llave
  `radar-tanda3-20261229`) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 (tanda C, bloque 6 «redactor y
  pantallas», con RF-32, RF-33, RF-34 y RF-36)

## 1. Objetivo
La Tanda 3 construye solo la diferencia entre el `redactar` que ya está en `dev` y las respuestas de la Spec §4.6.
Medido el código, `redactar` ya cumple RF-27 P1 a P7 y RF-37 P4. Falta una cosa: su sección en `supabase/config.toml`
con `verify_jwt = false` (RF-39 P2). Así la plataforma no rechaza el pedido de `lanzar_redactar()` antes de que la
función valide la clave. Además, dos tests nuevos fijan lo que §4.6 respondió: qué dicen las 5 líneas, que no hay
fechas, que no hay caché y que las incoherencias se guardan sin avisar. Sergio sigue viendo la explicación de Claude
en Señales, y nunca un número cambiado (RN-40).

## 2. Contexto (fuentes)
- **Spec §4.7** «Alcance»: de las demás RF, solo la diferencia entre `dev` y §4.6 y las secciones corregidas en la
  v1.2.12. Lo que ya cumple no se toca ni se reescribe, y sus pruebas siguen pasando. La guía, en la fila «RF-27, RF-32»,
  dice: «incoherencias del redactor en ámbar bajo la explicación; gráfico según `activos.broker`; un solo formato de
  precios».
- **Spec §4.6 Bloque 7 · redactor (RF-27):**
  - P1: las 5 líneas son 1) compra o venta y precio de entrada con su tipo de orden, 2) stop y objetivo, 3) tamaño en
    pasos, 4) riesgo real en % del capital y 5) margen usado en %. Sin vencimiento ni fechas.
  - P2: basta con la explicación vacía y la marca de rechazada; la pantalla arma la plantilla.
  - P3: las incoherencias no avisan por correo ni Pushover. Se muestran en Señales, bajo la explicación, en ámbar y con
    texto, y **«RF-32 lo suma»**.
  - P4: la versión del SDK se revisa al construir; si no existe la serie 1.8.x, se fija la última 1.x exacta.
  - P5: sin caché (el texto fijo mide menos de 512 tokens).
  - P6: 60 casos con error plantado, 20 de cada tipo, y aprueba con 57 de 60.
  - P7: si la API falla, basta con la señal sin explicación y el `error` en `jobs_runs`.
- **Spec §4.6**, respuestas de otras RF que tocan a `redactar`:
  - RF-37 P4: `redactar` usa el envoltorio común y el Sentry de RF-37, sin registrar dos veces.
  - RF-39 P2: «RF-23, RF-24, RF-27 y `semana` fijan su sección en `supabase/config.toml` con `verify_jwt = false`, porque
    validan la clave ellas mismas; INT-1 lo prueba en vivo».
  - RF-20 P1: la explicación se escribe solo por RPC.
  - INT-1 P4: el paso a `notificada` va dentro de `marcar_notificacion` (RF-29).
- **Spec §4.3 RF-27** (definición, sin ⚠ en el mapa) · **§7.8** (sin `temperature`, `effort: "low"`, `json_schema`,
  `timeout: 20_000, maxRetries: 1`, prompts versionados; §4.7 no la lista entre las corregidas) · **§6.3** fila `senales`
  (`explicacion jsonb`, `prompt_id`, `llm_rechazado`) y fila `prompts` (nunca `UPDATE`) · **§8.3** Señales («explicación
  (plantilla o Claude)») · **RN-40** (Claude nunca decide ni cambia un número).
- **ADR-017**: lista «incoherencias del redactor en ámbar» bajo «Pantallas», del lado de RF-32. No lista ningún cambio en
  `redactar`.
- Issue #152, «Respuestas»: las de §4.6 valen una por una y no se vuelven a preguntar.
- Skills: `plataforma-datos` (sin `UPDATE` directo a `senales`, mocks siempre, RT-08), `stack-app` (Vitest co-ubicado,
  sin dependencias nuevas, radar-core puro), `reglas-proyecto` (Claude redacta después y no cambia ningún número).
- **Premisa medida (FA-48)** sobre el código de `dev`:
  - P1: `packages/radar-core/src/redactor/explicacion.ts:48-52` define `linea_1` («si es una señal de compra o de venta y
    el precio de entrada (orden stop)»), `linea_2` («el stop y el objetivo»), `linea_3` («el tamaño en pasos»), `linea_4`
    («el riesgo real en porcentaje del capital») y `linea_5` («el margen usado en porcentaje del capital»). El `:53`
    prohíbe «ni fechas, ni horas». Ya cumple.
  - P2: `supabase/functions/redactar/redactar.ts:96-98` guarda `explicacion = null` con `llm_rechazado = true` cuando
    rechaza. La pantalla ya arma la plantilla (`apps/dashboard/components/radar/tarjeta-senal.tsx:43`). Ya cumple.
  - P3: `redactar.ts:93` guarda la salida válida entera, con `incoherencias`. Con Grep (`-i`),
    `notificaciones|pushover|resend` no aparece en `redactar.ts`, `base.ts` ni `index.ts`, así que no avisa. Ya cumple.
    Hoy la pantalla no muestra `incoherencias`, porque `tarjeta-senal.tsx:43` solo arma las 5 líneas. Eso le toca a RF-32.
  - P4: `supabase/functions/redactar/deno.json:3` fija `npm:@anthropic-ai/sdk@1.8.0`. La auditoría de la Tanda 2 corrió
    `deno check redactar/index.ts` con código 0 (`.fabrica/tareas/132/08-auditoria.md:104`), así que la versión existe.
    Ya cumple.
  - P5: Grep `cache_control` en el repo (sin `.fabrica/`) no da resultados. Ya cumple.
  - P6: `packages/backtest/src/redactor/evaluar.ts:47-48` arma 20 casos por tipo con tres tipos, y `:266` exige
    `detectadas × 100 ≥ 95 × incoherentes`. Con 60 casos, eso es 57 de 60. Ya cumple, y lo prueba C24 de la tarea 132.
  - P7: `redactar.ts:85-87` devuelve `claude_fallo` sin tocar `senales`. Ya cumple.
  - RF-37 P4: `index.ts:34` usa `conObservabilidad(manejar, { funcion: 'redactar', capturar, esperarFondo })` sin
    `registrar`, y `jobs_runs` lo escribe `redactarSenal`. Ya cumple.
  - RF-39 P2: **falta.** `supabase/config.toml:400-408` solo tiene `[functions.ingest]` y `[functions.ingest-pushover]`.
    `supabase-deploy.yml:116` despliega con `pnpm supabase functions deploy --yes`, que lee `config.toml`. `redactar` ya
    valida la clave del service role en tiempo constante (`redactar.ts:141-142`).
  - INT-1 P4: la spec de RF-29 de esta tanda cambia `marcar_notificacion` con `create or replace` y deja intacto el
    trigger `notificaciones_lanzar_redactar` (`0019_radar_redactar.sql:166`). Así, `redactar` sigue corriendo tras el
    primer aviso enviado, ahora con la señal en `notificada`. No pide cambios aquí.
- **Specs hermanas:**
  - Tarea 132, `01-spec-RF-27.md`: sus P1–P7 son las preguntas que §4.6 respondió, y las respuestas confirman sus
    supuestos S3, S5 y S9.
  - En #152 ya existen las specs de RF-20, RF-21, RF-23, RF-24, RF-26 y RF-29. RF-32 todavía no tiene spec
    (Glob `.fabrica/tareas/152/01-spec*`).
  - Grep `→ #152 · RF-27` en `.fabrica/tareas/` no da resultados: ninguna spec le deja algo a esta.
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- `supabase/config.toml`: una sección `[functions.redactar]` con `verify_jwt = false` (RF-39 P2), con un comentario
  corto como el de las secciones vecinas: la llama `lanzar_redactar()` por `pg_net` y la función valida ella misma la
  clave del service role.
- Un test nuevo de radar-core que fija RF-27 P1 y P5 sobre lo que ya existe:
  - el `system` de `PROMPT_EXPLICACION_V1` describe las 5 líneas de P1, en orden, y prohíbe fechas y horas;
  - una fecha o una hora citadas se rechazan;
  - el mensaje a Claude no lleva `cache_control`.
- Un test nuevo de `redactar` que fija RF-27 P3 del lado del redactor: una salida válida con incoherencias se guarda
  con su lista tal cual y `llm_rechazado = false`, por la misma RPC y sin ninguna otra escritura.
- Comprobar, sin cambiar código, que P2, P4, P6, P7 y RF-37 P4 siguen como están. Las pruebas de la tarea 132 (C1–C9 de
  radar-core, C10–C17 de la función y C23–C24 de la evaluación) siguen pasando sin cambios.

**NO**
- Cambiar `explicacion.ts`, `redactar.ts`, `base.ts`, `index.ts`, `deno.json`, `evaluar.ts` o sus tests de la tarea 132:
  ya cumplen §4.6 (Spec §4.7: lo que ya cumple no se toca ni se reescribe).
- Una versión 2 del prompt o una migración nueva: P1 ya se cumple con la versión 1 (`prompts` es solo-agregar, skill
  `plataforma-datos`). Tampoco se edita `0019_radar_redactar.sql` ni su pgTAP (Spec §4.7, migraciones 0001–0022).
- Subir `@anthropic-ai/sdk` a otra versión o corregir §2.2: P4 pide cambiar la versión solo si no existe la serie 1.8.x,
  y `1.8.0` existe (§2).
- Mostrar las incoherencias en ámbar bajo la explicación en `/radar` (`tarjeta-senal.tsx` y lo que la pantalla lea)
  (→ #152 · RF-32 · Spec §4.6 RF-27 P3, «RF-32 lo suma», y §4.7, fila «RF-27, RF-32»). La spec de RF-32 aún no existe
  en #152, pero §4.6 nombra al dueño con esas palabras y el issue #152 trae RF-32 en «Requisitos».
- El gráfico según `activos.broker` y el formato único de precios de esa misma fila de §4.7: son de la pantalla Señales
  (→ #152 · RF-32 · Spec §4.6 RF-32 P3 e INT-1 P1).
- Avisar por correo o Pushover cuando hay incoherencias (§4.6 RF-27 P3: no avisa).
- Las secciones `[functions.detectar]`, `[functions.guardian]` y `[functions.semana]` de `config.toml`, que RF-39 P2 deja
  a RF-23, RF-24 y RF-31. Esta RF suma solo la suya.
- El paso a `notificada` y el trigger de `notificaciones` (→ #152 · RF-29 · Spec §4.6 INT-1 P4; la spec de RF-29 de esta
  tanda lo trae en su SÍ).
- Correr el set de evaluación real (C25 de la tarea 132): necesita `ANTHROPIC_API_KEY` y la red (RT-08 · RT-12). Sigue
  como pendiente de Sergio (§6).
- Tocar `supabase-deploy.yml` o cualquier archivo de `.github/` (núcleo cerrado para la llave), `package.json` o
  `pnpm-lock.yaml`.
- Escalar la vara por la raíz de las operaciones (issue #152, «Respuestas»: pendiente, no se construye).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/config.toml` | modificar | agrega solo `[functions.redactar]` con `verify_jwt = false` y su comentario |
| `packages/radar-core/src/redactor/explicacion-ajustes.test.ts` | crear | tests de C1 y C2 |
| `supabase/functions/redactar/redactar-ajustes.test.ts` | crear | test de C3 (base y Claude simulados) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** No hay pantalla ni botón, así que no aplican la Regla D ni el mensaje canónico de la UI. El camino de
error ya lo cubren los casos C12 a C14 de la tarea 132, que siguen vigentes por C6: `llm_rechazado` con plantilla, 500
`{"error":"redactar_fallo"}` sin texto interno y `jobs_runs` en `error`. Ningún test sale a la red; Claude y la base
son mocks (RT-08). Todos los datos son inventados.

Datos de prueba (los mismos de la tarea 132):
- **Entrada base:** `{ entrada: 2002, stop: 1972, objetivo: 2062, pasos: 16, riesgo_real_pct: 0.96, margen_pct: 3.2032, direccion: 1 }`.
- **Salida válida:**
  - `linea_1` «Señal de compra con entrada en 2.002 (orden buy-stop).»;
  - `linea_2` «Stop en 1.972 y objetivo en 2.062.»;
  - `linea_3` «Tamaño de 16 pasos.»;
  - `linea_4` «Riesgo real de 0,96 % del capital.»;
  - `linea_5` «Margen usado de 3,2 % del capital.»;
  - `incoherencias` `[]`.
- **Señal base:** `id` `22222222-2222-2222-2222-222222222222`, `estado` `notificada`, `lado` `largo`, los números de la
  entrada base, `prompt_id` `null` y `explicacion` `null`.
- **Prompt activo:** `id` `33333333-3333-3333-3333-333333333333`, más los campos de `PROMPT_EXPLICACION_V1`.
- **Clave:** `clave-de-prueba-no-real`.

- **C1** · Dado `PROMPT_EXPLICACION_V1` · Cuando se lee su `system` · Entonces se cumple todo esto:
  - `version` es `1`;
  - el `system` contiene las líneas que empiezan con `linea_1:`, `linea_2:`, `linea_3:`, `linea_4:` y `linea_5:`, en ese
    orden (cada `indexOf` mayor que el anterior);
  - la de `linea_1:` contiene `compra`, `venta`, `precio de entrada` y `orden stop`;
  - la de `linea_2:` contiene `stop` y `objetivo`;
  - la de `linea_3:` contiene `pasos`;
  - la de `linea_4:` contiene `riesgo real` y `porcentaje del capital`;
  - la de `linea_5:` contiene `margen usado` y `porcentaje del capital`;
  - el `system` contiene `ni fechas, ni horas`.

  · **Respuesta:** issue.md §Respuestas · Spec §4.6 RF-27 P1
  · **Verifica:** `packages/radar-core/src/redactor/explicacion-ajustes.test.ts` › «RF-27 · C1 · el prompt v1 dice las 5 líneas de §4.6 P1, sin fechas»
- **C2** · Dado la entrada base y la salida válida · Cuando se llama `validarExplicacion` con un solo cambio · Entonces:
  - con `linea_5` = «Vence el 04-03-2026.» devuelve `{ ok: false, motivo: 'cifra_fuera_del_input', cifra: 4 }`;
  - con `linea_5` = «Vence a las 21:40.» devuelve `{ ok: false, motivo: 'cifra_fuera_del_input', cifra: 21 }`.

  Además, `peticionClaude(PROMPT_EXPLICACION_V1, <entrada base>)` no tiene la clave `cache_control` en ningún nivel
  (búsqueda recursiva de claves) y su `system` es de tipo `string`.
  · **Respuesta:** issue.md §Respuestas · Spec §4.6 RF-27 P1 («sin vencimiento ni fechas») y P5 («queda sin caché»)
  · **Verifica:** `packages/radar-core/src/redactor/explicacion-ajustes.test.ts` › «RF-27 · C2 · una fecha o una hora citadas se rechazan; sin caché»
- **C3** · Dado la señal base, el prompt activo y un Claude simulado que devuelve la salida válida con
  `incoherencias: ['El stop queda sobre la entrada en una compra.']` · Cuando `manejarPeticion` recibe
  `{"senal_id": "22222222-2222-2222-2222-222222222222"}` con `Authorization: Bearer clave-de-prueba-no-real` · Entonces:
  - `guardarExplicacion` se llama una vez, con (`22222222-…`, la salida con esa incoherencia, `33333333-…`, `false`);
  - el segundo argumento tiene exactamente las 6 claves de `explicacion_v1` y `incoherencias` vale
    `['El stop queda sobre la entrada en una compra.']`;
  - `terminarJob` recibe `estado` `ok` y `detalle` `{ senal_id: '22222222-…', resultado: 'explicada' }`;
  - responde `200` con `{"resultado":"explicada"}`;
  - de la base simulada solo se llaman `iniciarJob`, `leerSenal`, `promptActivo`, `guardarExplicacion` y `terminarJob`.

  · **Respuesta:** issue.md §Respuestas · Spec §4.6 RF-27 P3 (no avisa; la pantalla la muestra con RF-32)
  · **Verifica:** `supabase/functions/redactar/redactar-ajustes.test.ts` › «RF-27 · C3 · las incoherencias se guardan con la explicación y no avisan»
- **C4** · Dado `supabase/config.toml` · Cuando se corren `grep -c '^\[functions\.redactar\]' supabase/config.toml` y
  `grep -n -A1 '^\[functions\.redactar\]' supabase/config.toml` · Entonces el primero imprime `1`, y el segundo imprime
  2 líneas: `[functions.redactar]` y `verify_jwt = false`. `[functions.ingest]` y `[functions.ingest-pushover]` siguen
  con `verify_jwt = false`: `grep -A1 -E '^\[functions\.ingest(-pushover)?\]' supabase/config.toml | grep -c 'verify_jwt = false'`
  imprime `2`.
  · **Respuesta:** Spec §4.6 RF-39 P2
  · **Verifica:** esos tres comandos, con esa salida
- **C5** · Dado el código de `redactar` en la rama · Cuando se corren estas búsquedas · Entonces dan la salida indicada:
  - `grep -cE '"npm:@anthropic-ai/sdk@1\.[0-9]+\.[0-9]+"' supabase/functions/redactar/deno.json` imprime `1` (P4: versión
    1.x exacta);
  - `grep -c "conObservabilidad(manejar" supabase/functions/redactar/index.ts` imprime `1` y
    `grep -c "registrar" supabase/functions/redactar/index.ts` imprime `0` (RF-37 P4: sin `jobs_runs` doble);
  - `grep -niE "notificaciones|pushover|resend" supabase/functions/redactar/redactar.ts supabase/functions/redactar/base.ts supabase/functions/redactar/index.ts`
    no imprime nada (P3: no avisa);
  - `grep -rn "cache_control" packages/radar-core/src supabase/functions/redactar packages/backtest/src/redactor` no
    imprime nada (P5).

  · **Verifica:** esos comandos, con esa salida
- **C6** · Dado la rama con esta RF · Cuando se corre
  `git diff origin/dev...HEAD --stat -- packages/radar-core/src/redactor/explicacion.ts packages/radar-core/src/redactor/explicacion.test.ts supabase/functions/redactar/redactar.ts supabase/functions/redactar/base.ts supabase/functions/redactar/index.ts supabase/functions/redactar/deno.json supabase/functions/redactar/redactar.test.ts packages/backtest/src/redactor/evaluar.ts packages/backtest/src/redactor/evaluar.test.ts supabase/migrations/0019_radar_redactar.sql supabase/tests/0019_radar_redactar.test.sql ':(exclude).fabrica'`
  · Entonces la salida es vacía. Además, terminan con código 0:
  - `pnpm --filter radar-core test` (incluye C1–C9 de la tarea 132 y C1–C2 de esta spec);
  - `pnpm exec vitest run supabase/functions/redactar` (C10–C17 de la tarea 132 y C3);
  - `pnpm --filter backtest exec vitest run src/redactor/evaluar.test.ts` (C23–C24 de la tarea 132: P6, 57 de 60 aprueba
    y 56 de 60 no);
  - `pnpm deno:check`.

  · **Verifica:** ese `git diff` (salida vacía) y esos cuatro comandos con código 0

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: bajo por esta RF.** `supabase/config.toml` no está en la tabla de `scripts/fabrica/riesgo.mjs`
  ni en `riesgo.reglas_proyecto`. Los tests de `supabase/functions/**` no cuentan (`excepto_tests: true`,
  `factory.config.json:85`) y el de radar-core es bajo. El revisor-riesgo puede subirlo a medio por juicio, porque
  `verify_jwt = false` quita una capa de la plataforma delante de una función. La tanda con llave sale alta de todos
  modos y nunca entra con auto-merge (referencia §Tanda «Con llave»).
- **Escritura irreversible:** no hay migración ni cambio de código desplegado. Cuando Sergio mergee la tanda a `dev`,
  `supabase-deploy.yml` (`functions deploy --yes`) publica `redactar` en `iapro-dev` con `verify_jwt = false`. Desde ese
  momento, la plataforma deja pasar el pedido y la única barrera es la comparación en tiempo constante del
  `Authorization` con `SUPABASE_SERVICE_ROLE_KEY` (`redactar.ts:141-142`). Ningún test ni sesión llama a `redactar` de
  `iapro-dev` ni a Claude (RT-08).
- **Seguridad:** sin superficie nueva de datos. C3 y C5 dejan medido que `redactar` no encola avisos y C2 que no usa
  caché. La clave de Claude y la del service role siguen sin salir del entorno (C13 y C16 de la tarea 132, vigentes por C6).
- **Pruebas que nacen en verde:** C1, C2 y C3 fijan comportamientos que el código ya tiene, así que el probador-rojo no
  verá un rojo. Lo anota como «verde de entrada: premisa medida en spec §2» y no fuerza un rojo cambiando el código. El
  único cambio que parte en rojo es C4 (hoy `grep -c '^\[functions\.redactar\]'` imprime `0`).
- **No corrido por el redactor:** esta sesión no tiene `Bash`. Revisé con Grep las salidas de C4 y C5 sobre los mismos
  archivos:
  - `config.toml` tiene las dos secciones de `ingest` (`:402-403`, `:407-408`) y ninguna de `redactar`;
  - `deno.json:3` trae `1.8.0`;
  - `index.ts:34` trae `conObservabilidad(manejar` y no trae `registrar`;
  - `notificaciones|pushover|resend` y `cache_control` no aparecen.

  Las cifras de C2 salen del patrón `CIFRA` de `explicacion.ts:172`: «04-03-2026» da primero `04` (= 4) y «21:40» da
  primero `21`. Ninguna de las dos queda a 0,5 % de un valor de la entrada base. El auditor corre los comandos tal cual.
- **Pendientes del PR (no se construyen):**
  - Correr el set de evaluación real (C25 de la tarea 132, Listo cuando de RF-27) en el PC de Sergio o en Actions:
    `packages/backtest/results/evaluacion_redactor.json` no existe en el repo (Glob).
  - Probar en vivo `redactar` con `verify_jwt = false` contra `iapro-dev` (RF-39 P2: «INT-1 lo prueba en vivo»).
- **S1** · `lanzar_redactar()` manda en `Authorization` la `service_role_key` de Vault, y `redactar` la compara con
  `SUPABASE_SERVICE_ROLE_KEY`, que inyecta el runtime. Si las dos no son la misma clave (por ejemplo, Vault con una clave
  `sb_secret_…` y el runtime con la clave anterior), `redactar` responde 401 aun con `verify_jwt = false`. Es el mismo
  contrato de `detectar` y `guardian`, y lo prueba INT-1 en vivo · Fuente: Spec §4.6 RF-39 P2;
  `supabase/functions/redactar/index.ts:14`; `.fabrica/tareas/132/01-spec-RF-27.md` §6 «Seguridad».
- **S2** · «Con su tipo de orden» (P1) se cumple con «(orden stop)» en el `system`. E5 entra con una orden stop
  (buy-stop o sell-stop, Spec §8.3 «Entrada 4.088,5 (buy-stop)»), y la dirección ya distingue compra de venta. No se
  agrega un campo de tipo de orden a la entrada numérica, porque §7.8 y RN-40 dejan solo números · Fuente: Spec §4.6
  RF-27 P1; §8.3; `explicacion.ts:48`.
- **S3** · Que `linea_5` caiga a un recordatorio sin cifras cuando no viene `margen_pct` (`explicacion.ts:52`) no choca
  con P1: `detectar` exige `margen_pct` del activo para crear la señal (`supabase/functions/detectar/procesar.ts:116`), y
  `redactar` no redacta las rechazadas (`redactar.ts:67`) · Fuente: Spec §4.6 RF-27 P1; código citado.

## 7. Preguntas abiertas
Ninguna. §4.6 responde las siete preguntas de RF-27 de la tarea 132, y RF-39 P2 y RF-37 P4 cubren lo demás.

## 8. Fuera de la Spec
- Reintentar la redacción de una señal que quedó sin explicación por una falla de la API: §4.6 RF-27 P7 dice que basta
  con el `error` en `jobs_runs`. Sigue sin RF.
- Que la pantalla Sistema muestre las señales con `llm_rechazado` o sin explicación: la Spec no lo pide.
- Escalar la vara de RN-46 por la raíz de las operaciones: el issue lo deja pendiente y esta RF no lo necesita.

---

<!-- 01-spec-RF-32.md -->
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

---

<!-- 01-spec-RF-33.md -->
# Spec · tarea 152 · RF-33 · Posiciones: «Mover stop», «No se llenó», textos de P4 y financiación estimada

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar, `/radar/posiciones`) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 6/7 (redactor y pantallas; con RF-27, RF-32, RF-34 y RF-36)

## 1. Objetivo
RF-33 ya está en `dev` (Tanda 2). Aquí entra solo lo que las respuestas de Spec §4.6 cambian en la pantalla Posiciones.
Sergio va a ver:
- un botón «Mover stop» por posición, que llama a la RPC `mover_stop()` de RF-26 y avisa si el stop no se movió porque
  iba en contra;
- el motivo «No se llenó» en «Cerré», sin pedir precio ni swap;
- la regla BE del guardián con el texto «Mover el stop a breakeven (BE)»;
- la financiación estimada que guarda el guardián.

La pantalla solo muestra y captura: la base decide si el stop se mueve (Spec §1.5 reglas 8 y 10).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-33** (fila de la definición): abiertas con riesgo abierto, apalancamiento efectivo, margen, días y
  última evaluación del guardián; «Cerré» y «Mover stop» por RPC. Listo cuando: el riesgo abierto suma con el stop
  actual (BE aporta 0). El mapa marca ⚠ por dos definiciones (§4.3 línea 385 y §4.7 línea 681). Leídas las dos, no
  chocan: §4.7 solo dice qué revisar contra §4.6, y §4.6 manda (encabezado de §4.6 y ADR-017).
- **Spec §4.7**, fila RF-33: «botón «Mover stop»; «Cerré» con «No se llenó»; textos de RF-33 P4; financiación
  estimada». Reglas de la tanda: se construye solo la diferencia con `dev`; lo que ya cumple no se toca y sus pruebas
  siguen pasando; las migraciones 0001–0022 no se editan.
- **Spec §4.6** (manda):
  - RF-33 · P1: «Mover stop» se construye; la RPC `mover_stop()` va en RF-26 y el botón en RF-33. Solo a favor: en
    compra el stop solo sube y en venta solo baja. En contra se rechaza y queda la marca de desviación con su motivo.
  - RF-33 · P2: la pantalla muestra la financiación estimada que guarda el guardián (RF-24 P3), con la palabra
    «estimada». Si no hay dato, «—». El swap real se ingresa al cerrar.
  - RF-33 · P4: los textos de la spec de la Tanda 2 quedan, con un cambio: «BE según la variante aprobada» pasa a «Mover
    el stop a breakeven (BE)». Se suma el motivo de cierre «No se llenó».
  - RF-26 · «no estaba preguntado»: si la orden no se llenó antes de vencer, se cierra con el motivo `no_llenada` («No se
    llenó»). La señal queda `cancelada` y la posición, sin resultado. «RF-33 lo ofrece en «Cerré»».
  - RF-26 · P4: el swap va positivo si se pagó; la pantalla lo explica al lado del campo.
  - «Lector» (vale para RF-33 P3): ninguna pantalla distingue rol. Los botones se muestran y la base rechaza al lector con
    el mensaje canónico.
  - INT-1 · P6: RF-32 y RF-33 crearon `grafico-tradingview.tsx` con firmas distintas. Lo arregla RF-32 (ver NO).
- **Spec §8.3**, fila Posiciones: columnas con «financiación acumulada en R» y «última regla del guardián»; datos
  `posiciones`, `riesgo_abierto` y `evaluaciones_guardian`; acciones «Cerré» (precio, motivo, swap, captura; con el
  motivo «No se llenó» para la orden que nunca se activó) y «Mover stop» (solo a favor).
- **Spec §6.3** (`posiciones.motivo_cierre` con `no_llenada`; `desviacion` y `motivo_desviacion`) y **§6.4**
  (`mover_stop(posicion_id, nuevo_stop)` → `posiciones`; `cerrar_posicion(…)` con el sexto dato opcional).
- **Spec §8.1** y skill `reglas-proyecto`: Regla D, mensaje canónico, cero lógica de negocio en la UI. Skill
  `stack-app`: Server Component por defecto, `"use client"` solo con estado, sin Radix ni `asChild`, Vitest co-ubicado.
  Skill `plataforma-datos`: lectura con la clave `publishable` bajo RLS y escrituras solo por RPC.
- **ADR-017**: las respuestas de §4.6 entran en la Tanda 3. Ninguna RO de `docs/brain/reglas/` aplica.
- **Premisa medida (FA-48)**, código de `dev`:
  - **Ya cumple, no se toca:**
    - el riesgo abierto con el stop actual, la barra, el apalancamiento y el margen (vistas de
      `supabase/migrations/0020_radar_riesgo_abierto.sql`, pgTAP `0020_radar_riesgo_abierto.test.sql`);
    - «Cerré» con Regla D, toast y mensaje canónico (`components/radar/formulario-cierre.tsx`,
      `app/radar/posiciones/acciones.ts`, tests C14–C18 de la Tanda 2);
    - la ayuda del swap «Positivo si pagaste el swap; negativo si te lo abonaron.» (`formulario-cierre.tsx:87`, RF-26 P4);
    - los demás textos de la Tanda 2 que P4 confirma: reglas del guardián salvo `be`, motivos de cierre, «No tienes
      posiciones abiertas.», «Registrar cierre» y «Registramos el cierre de la posición.»;
    - ninguna pantalla distingue rol: `page.tsx` no lee `usuarios.rol` («Lector»).
  - **Diferencias con §4.6:**
    - «Mover stop» no existe: ni botón, ni Server Action, ni `rpc('mover_stop'` en `apps/dashboard` (Grep).
    - `MOTIVOS_CIERRE` (`formulario-cierre.tsx:20-30`) tiene 9 motivos, sin `no_llenada`. Los campos `precio` y
      `swap_usd` son `required` (`formulario-cierre.tsx:62,86`), y `cerrarPosicion` devuelve el canónico sin precio o sin
      swap (`acciones.ts:37`), así que hoy «No se llenó» no se podría enviar sin inventar un precio.
    - `TEXTO_REGLA.be` dice «BE según la variante aprobada» (`lib/radar/posiciones.ts:60`).
    - La columna «Financiación (R)» siempre muestra «—» (`tabla-posiciones.tsx:20,98`). La vista `riesgo_abierto` no
      trae la financiación (`0020…:44-47` solo saca `r_flotante` de `datos`). `evaluaciones_guardian` se puede leer con
      `es_lector()` (`0012_radar_esquema.sql:226`, UNIQUE `(posicion_id, dia)` en la línea 161).
- **Specs hermanas** (esta tanda):
  - `01-spec-RF-26.md` deja a RF-33 «Botón «Mover stop», opción «No se llenó» en «Cerré», texto del swap junto al campo,
    Regla D y mensaje canónico» (su NO, línea 99). Su contrato: `mover_stop(posicion_id uuid, nuevo_stop numeric)`
    devuelve la fila de la posición; en contra no lanza error y devuelve `stop_actual` distinto de `nuevo_stop` (sus S3,
    C6 y C7); dato inválido `22023`, posición cerrada `P0001`, lector `42501` (C8 y C9).
    `cerrar_posicion(<id>, null, 'no_llenada', null, null, null)` cierra sin resultado (C10) e ignora precio, swap y
    dólar si vienen (C11).
  - `01-spec-RF-24.md` deja a RF-33 «La financiación estimada y el texto «Mover el stop a breakeven (BE)» en
    `/radar/posiciones`» (su NO, líneas 113-114). Guarda `financiacion_r` en `evaluaciones_guardian.datos` en toda
    evaluación, `null` sin costos (sus C7 y C9). Con trailing deja `regla = 'be'` y `accion = 'mover_stop_trail'` (su S3).
  - `01-spec-RF-32.md` (mismo bloque) cambia `tabla-posiciones.tsx` y `lib/radar/posiciones.ts` para pasar `broker` al
    gráfico, y deja a RF-33 «Mover stop», «No se llenó» y la financiación estimada (su NO, líneas 129-130).
  - Grep `→ #152` en las demás specs: solo las líneas de RF-24 y RF-26 de arriba nombran a RF-33. Todo eso está en §3 SÍ.
- Pedido: sin adjuntos. El issue trae «Respuestas», que remiten a §4.6 (aplicada arriba). Para RF-33 no trae nada propio.

## 3. Alcance
**SÍ**
- **«Mover stop» por fila (RF-33 P1):**
  - en la fila de acciones de cada posición, un `<details>` con `<summary>` «Mover stop», antes del de «Cerré»;
  - adentro, un formulario con el id de la posición (oculto), el campo «Nuevo stop» y la ayuda «Solo a favor: en una
    compra el stop solo sube y en una venta solo baja.» (S2);
  - lo envía una Server Action `moverStop` que llama `rpc('mover_stop', { posicion_id, nuevo_stop })`;
  - si la fila devuelta trae `stop_actual` igual a `nuevo_stop`: revalida `/radar/posiciones` y avisa por toast «Movimos
    el stop.» (S2);
  - si trae otro `stop_actual` (en contra, RF-26 S3): revalida, y avisa por toast y por un `Alert` destructivo con «El
    stop solo se mueve a favor. No lo movimos y quedó registrada la desviación.» (S2, S3);
  - ante un error de la RPC, una excepción o un dato que no es número, el mensaje canónico, sin llamar a la RPC si el
    dato es malo;
  - Regla D: en vuelo, botón y campo deshabilitados, `Loader2` y «Guardando…».
- **«No se llenó» en «Cerré» (RF-33 P4, RF-26 «no estaba preguntado»):**
  - `MOTIVOS_CIERRE` suma `{ valor: 'no_llenada', rotulo: 'No se llenó' }` al final;
  - con ese motivo elegido, los campos «Precio de cierre» y «Swap (USD)» quedan deshabilitados y sin `required` (S4);
  - `cerrarPosicion` con `motivo = 'no_llenada'` acepta precio y swap vacíos o ausentes y los manda como `null`. Un texto
    que no es número sigue rechazado sin llamar a la RPC;
  - con los otros nueve motivos, «Cerré» se comporta como hoy.
- **Texto de la regla BE (RF-33 P4):** `TEXTO_REGLA.be` = «Mover el stop a breakeven (BE)».
- **Financiación estimada (RF-33 P2):**
  - `leerPosiciones()` lee también `evaluaciones_guardian` de las posiciones abiertas y pone en cada fila
    `financiacion_r`, que es `datos.financiacion_r` de la evaluación con `dia = ultimo_dia`, la misma que la vista usa
    para «Última regla del guardián» (S1);
  - si no hay evaluación o el dato no es un número finito, `financiacion_r` es `null`;
  - sin posiciones, no consulta `evaluaciones_guardian`;
  - un error en esa lectura da `{ ok: false }`, como las otras dos;
  - la columna se titula «Financiación estimada (R)» y muestra «<n>R» (p. ej. «0,17R») o «—» (S5).
- Los tests de la Tanda 2 que fijan lo que cambia se ajustan solo en esos literales (ver §4):
  - el encabezado «Financiación (R)»;
  - la lista de los `<summary>` (C21);
  - la lista de motivos (C17);
  - el doble del cliente de `leerPosiciones` (C7).

**NO**
- Reescribir lo que ya cumple (§2, «Ya cumple»): las vistas, la barra, «Cerré» con los otros motivos, la ayuda del swap y
  los toasts (§4.7).
- Crear o cambiar migraciones, vistas o RPC. Tampoco agregar `financiacion_r` a `riesgo_abierto`: §8.3 ya nombra
  `evaluaciones_guardian` como dato de la pantalla.
- La RPC `mover_stop()`, la rama `no_llenada` de `cerrar_posicion()` y el `check` de `motivo_cierre` (→ #152 · RF-26,
  bloque 1 · Spec §4.6 RF-33 P1 y RF-26 «no estaba preguntado»).
- Calcular o guardar la financiación estimada en `evaluaciones_guardian` (→ #152 · RF-24, bloque 3 · Spec §4.6 RF-24 P3).
- El gráfico según `activos.broker` en Posiciones y la firma nueva de `GraficoTradingView` (→ #152 · RF-32, bloque 6 ·
  Spec §4.6 INT-1 P1 y P6).
- Mostrar `desviacion` o `motivo_desviacion` en la tabla, mostrar el stop propuesto del guardián o precargar el campo
  «Nuevo stop» con él: §4.6 no lo pide.
- Un texto propio para la propuesta de trailing (`accion = 'mover_stop_trail'`): §4.6 no lo trae (P2).
- Distinguir el rol `lector` en pantalla (§4.6 «Lector»).
- Cambiar el formato de precios de la tabla (`precioLibre`): la respuesta de «un solo formato» es de RF-32 P3, para
  Señales y el correo.
- Dejar `no_llenada` fuera de métricas o del CSV (RF-28 y RF-34 de #152), `page.tsx`, `components/ui/`, dependencias
  nuevas, `package.json`, `.github/**` y `docs/_md/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/lib/radar/posiciones.ts` | modificar | `TEXTO_REGLA.be`; lectura de `evaluaciones_guardian` y `financiacion_r` por fila |
| `apps/dashboard/lib/radar/posiciones.test.ts` | modificar | C1, C2; el doble de la Tanda 2 (C7) responde `evaluaciones_guardian` |
| `apps/dashboard/components/radar/tabla-posiciones.tsx` | modificar | encabezado y celda de la financiación estimada; `<details>` «Mover stop» por fila |
| `apps/dashboard/app/radar/posiciones/page.test.tsx` | modificar | C3, C4, C5; literales de C9 y C21 de la Tanda 2 |
| `apps/dashboard/components/radar/formulario-mover-stop.tsx` | crear | `"use client"`: `VistaFormularioMoverStop` (sin estado) y `FormularioMoverStop` (`useActionState`, toast) |
| `apps/dashboard/components/radar/formulario-mover-stop.test.tsx` | crear | C6, C7 |
| `apps/dashboard/app/radar/posiciones/acciones.ts` | modificar | Server Action `moverStop`; `cerrarPosicion` acepta `no_llenada` sin precio ni swap |
| `apps/dashboard/app/radar/posiciones/acciones.test.ts` | modificar | C8, C9, C10, C13 |
| `apps/dashboard/components/radar/formulario-cierre.tsx` | modificar | motivo `no_llenada`; precio y swap deshabilitados con ese motivo |
| `apps/dashboard/components/radar/formulario-cierre.test.tsx` | modificar | C11, C12; lista de motivos de C17 de la Tanda 2 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/152/` · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Datos inventados:
- Las filas A (`posicion_id = '11111111-1111-4111-8111-111111111111'`, largo, `ultima_regla = 't15'`,
  `ultimo_dia = '2026-03-17'`), B (`'22222222-2222-4222-8222-222222222222'`, corto, sin evaluación) y C
  (`'33333333-3333-4333-8333-333333333333'`, largo, `reducida`) son las de `app/radar/posiciones/page.test.tsx` de la
  Tanda 2, con `financiacion_r` agregado donde se dice.
- Sin red (`fetch` falla). El cliente de Supabase, `next/cache`, `next/headers` y `next/navigation` van simulados (RT-08).
- `<texto>` es el HTML sin etiquetas y con los espacios juntados (la función `dec` de los tests actuales).
- Los casos nuevos se nombran «Tanda 3 · RF-33 · Cn · …», para no confundirlos con los C1–C21 de la Tanda 2.

*Lectura* (`apps/dashboard/lib/radar/posiciones.test.ts`)
- **C1** · Dado el doble del cliente con estas respuestas:
  - `riesgo_abierto`: `[{ posicion_id: 'a', ultimo_dia: '2026-03-17' }, { posicion_id: 'b', ultimo_dia: null }, { posicion_id: 'c', ultimo_dia: '2026-03-17' }]`;
  - `riesgo_abierto_total`: la fila de la Tanda 2;
  - `evaluaciones_guardian`: `[{ posicion_id: 'a', dia: '2026-03-16', datos: { financiacion_r: 0.1 } }, { posicion_id: 'a', dia: '2026-03-17', datos: { financiacion_r: 0.17 } }, { posicion_id: 'c', dia: '2026-03-17', datos: { financiacion_r: '0.2' } }]`.

  · Cuando corre `leerPosiciones()` · Entonces:
  - devuelve `ok: true`, y las filas traen `financiacion_r` `0.17` (a), `null` (b) y `null` (c, porque el dato no es un
    número), además de lo que traían;
  - hubo un `from('evaluaciones_guardian')` con un `select` cuyo texto contiene `posicion_id`, `dia` y `datos`, filtrado
    con `.in('posicion_id', ['a', 'b', 'c'])`;
  - el cliente no recibió `rpc`, `insert`, `update`, `upsert` ni `delete`.
  · **Verifica:** `lib/radar/posiciones.test.ts` › «Tanda 3 · RF-33 · C1 · cada fila trae la financiación estimada de su última evaluación»
- **C2** · Dado el doble de C1 · Cuando `riesgo_abierto` responde `[]`, y aparte cuando la lectura de
  `evaluaciones_guardian` devuelve `{ data: null, error: { message: 'relation "x" does not exist' } }` · Entonces:
  - con `[]`, devuelve `ok: true` con `posiciones: []` y no hubo ningún `from('evaluaciones_guardian')`;
  - con el error, devuelve exactamente `{ ok: false }`.

  El caso de la Tanda 2 «C7 · lee las dos vistas y no escribe» sigue pasando, con su doble respondiendo también
  `evaluaciones_guardian` y con cada fila esperada con `financiacion_r: null`. «C8 · un error de lectura da ok false sin
  detalle» pasa sin cambios.
  · **Verifica:** `lib/radar/posiciones.test.ts` › «Tanda 3 · RF-33 · C2 · sin posiciones no lee evaluaciones; un error da ok false»

*Tabla* (`apps/dashboard/app/radar/posiciones/page.test.tsx`, página pintada con `leerPosiciones` simulado)
- **C3** · Dado `leerPosiciones()` con A (`financiacion_r: 0.17`), B (`financiacion_r: null`) y C (`financiacion_r: -0.05`)
  y el total de la Tanda 2 · Cuando se pinta la página · Entonces:
  - los encabezados son, en orden, «Activo», «Lado», «Entrada», «Stop actual», «Objetivo», «Pasos», «Días», «R
    flotante», «Financiación estimada (R)» y «Última regla del guardián»;
  - ningún `<th>` dice «Financiación (R)»;
  - la celda «Financiación estimada (R)» dice `0,17R` en A, `—` en B y `-0,05R` en C.

  El caso «C9 · barra de riesgo, apalancamiento, margen y encabezados» de la Tanda 2 pasa con su constante
  `ENCABEZADOS` cambiada solo en ese texto.
  · **Verifica:** `page.test.tsx` › «Tanda 3 · RF-33 · C3 · financiación estimada en R, o — sin dato»
- **C4** · Dado A con `ultima_regla = 'be'`, `ultima_accion = 'mover_stop_be'` y `ultimo_dia = '2026-03-17'` · Cuando se
  pinta la página · Entonces:
  - la celda «Última regla del guardián» de A dice `Mover el stop a breakeven (BE) · 17-03-2026`;
  - `TEXTO_REGLA.be` es `'Mover el stop a breakeven (BE)'`;
  - `grep -rn "BE según la variante aprobada" apps/dashboard/lib apps/dashboard/components apps/dashboard/app` no
    imprime nada.

  El texto de `t15` sigue siendo `15 días sin tocar +1R` (caso C10 de la Tanda 2, sin cambios).
  · **Verifica:** `page.test.tsx` › «Tanda 3 · RF-33 · C4 · la regla BE dice Mover el stop a breakeven (BE)» y ese `grep`
- **C5** · Dado A, B y C · Cuando se pinta la página · Entonces:
  - los `<summary>` son, en orden, `Mover stop`, `Cerré`, `Mover stop`, `Cerré`, `Mover stop`, `Cerré`;
  - cada `<details>` de «Mover stop» trae un `input type="hidden" name="posicion_id"` con el id de su fila, y un
    `input name="nuevo_stop"`;
  - sin posiciones (C11 de la Tanda 2) no hay ningún `<summary`.

  El caso «C21 · un Cerré y un gráfico por fila; sin escrituras ni Radix» de la Tanda 2 pasa con estos dos cambios:
  - espera esa lista de seis `<summary>`;
  - su lista de archivos suma `components/radar/formulario-mover-stop.tsx`, con las mismas reglas: sin `@radix-ui`,
    `asChild`, color hex, `.from('posiciones')`, `.update(` y similares, ni `es_dueno`. `.rpc(` sigue solo en
    `acciones.ts`.
  · **Verifica:** `page.test.tsx` › «Tanda 3 · RF-33 · C5 · Mover stop y Cerré en cada fila»

*Formulario «Mover stop»* (`apps/dashboard/components/radar/formulario-mover-stop.test.tsx`)
- **C6** · Dado `VistaFormularioMoverStop({ posicionId: A, pendiente, estado })` pintado con `renderToStaticMarkup` ·
  Cuando `pendiente = true` · Entonces:
  - el botón de envío tiene `disabled`, un `<svg` con `data-icon="inline-start"` y `animate-spin`, y el texto
    `Guardando…`;
  - el `input name="nuevo_stop"` tiene `disabled`.

  Cuando `pendiente = false` y `estado = { estado: 'inicial' }` · Entonces:
  - el botón dice `Mover stop` y no tiene `disabled`;
  - hay un `input type="hidden" name="posicion_id"` con `value` = el id de A;
  - el `input name="nuevo_stop"` tiene `type="number"`, `step="any"` y `required`, con el rótulo `Nuevo stop`;
  - `<texto>` contiene `Solo a favor: en una compra el stop solo sube y en una venta solo baja.`;
  - no hay `role="alert"`.

  Con `estado = { estado: 'error', mensaje: 'No pudimos completar la acción. Intenta nuevamente en unos segundos.' }`
  hay un `role="alert"` con ese texto. Con `estado = { estado: 'rechazado', mensaje: 'El stop solo se mueve a favor. No
  lo movimos y quedó registrada la desviación.' }` hay un `role="alert"` con ese texto.
  · **Verifica:** `formulario-mover-stop.test.tsx` › «Tanda 3 · RF-33 · C6 · Regla D, campo y avisos de Mover stop»
- **C7** · Dado el archivo `formulario-mover-stop.tsx` · Cuando se lee su texto · Entonces:
  - empieza con `'use client'`;
  - contiene `useActionState`, `toast.success(`, `Movimos el stop.` y `toast.error(`;
  - importa `moverStop` de `app/radar/posiciones/acciones`;
  - no contiene `.rpc(`, `stop_actual >` ni `stop_actual <`, porque la pantalla no decide si el stop va a favor.
  · **Verifica:** `formulario-mover-stop.test.tsx` › «Tanda 3 · RF-33 · C7 · useActionState, toast y sin regla de negocio»

*Server Actions* (`apps/dashboard/app/radar/posiciones/acciones.test.ts`, con el doble de la Tanda 2)
- **C8** · Dado `rpc` → `{ data: { id: A, stop_actual: 1985, desviacion: false }, error: null }` y un `FormData` con
  `posicion_id = A` y `nuevo_stop = '1985'` · Cuando se llama `moverStop({ estado: 'inicial' }, formData)` · Entonces:
  - `rpc` se llamó una vez, con `'mover_stop'` y `{ posicion_id: A, nuevo_stop: 1985 }`;
  - `revalidatePath` se llamó con `'/radar/posiciones'`;
  - devuelve `{ estado: 'ok' }`.

  Con `nuevo_stop = '1,5'` y `rpc` → `{ data: { stop_actual: 1.5 }, error: null }`, el argumento es `nuevo_stop: 1.5` y
  devuelve `{ estado: 'ok' }`.
  · **Verifica:** `acciones.test.ts` › «Tanda 3 · RF-33 · C8 · Mover stop a favor llama a mover_stop»
- **C9** · Dado `rpc` → `{ data: { id: A, stop_actual: 1970, desviacion: true, motivo_desviacion: 'stop_en_contra' },
  error: null }` y `nuevo_stop = '1960'` · Cuando se llama `moverStop` · Entonces:
  - devuelve `{ estado: 'rechazado', mensaje: 'El stop solo se mueve a favor. No lo movimos y quedó registrada la
    desviación.' }`;
  - `revalidatePath` se llamó con `'/radar/posiciones'`;
  - la respuesta no contiene `stop_en_contra`.
  · **Verifica:** `acciones.test.ts` › «Tanda 3 · RF-33 · C9 · en contra avisa que no se movió»
- **C10** · Dado el `FormData` de C8 · Cuando pasa cada uno de estos casos:
  - `rpc` devuelve `{ data: null, error: { message: 'permission denied: no_es_dueno' } }` (lector);
  - `rpc` devuelve `{ data: null, error: { code: '22023', message: 'nuevo_stop inválido' } }`;
  - `rpc` devuelve `{ data: null, error: null }`;
  - `rpc` lanza;
  - `crearClienteServidor` lanza;

  · Entonces devuelve `{ estado: 'error', mensaje: 'No pudimos completar la acción. Intenta nuevamente en unos
  segundos.' }`, sin `permission`, `no_es_dueno` ni `22023`, y `revalidatePath` no se llamó. Con `nuevo_stop` `''` o
  `'abc'`, o `posicion_id = 'no-es-uuid'`, devuelve lo mismo y `rpc` no se llamó.
  · **Verifica:** `acciones.test.ts` › «Tanda 3 · RF-33 · C10 · Mover stop con error da el mensaje canónico»

*«Cerré» con «No se llenó»*
- **C11** · Dado `VistaFormularioCierre` con `pendiente = false` · Cuando se pinta · Entonces el `<select name="motivo">`
  trae, en este orden, los diez valores `stop`, `tp`, `be`, `trail`, `t15`, `t25`, `ema50`, `gap`, `manual` y
  `no_llenada`, con los rótulos de la Tanda 2 y `No se llenó` para el último. El caso «C17 · Regla D y campos de Cerré» de
  la Tanda 2 pasa con su lista de motivos cambiada solo en esa opción nueva.
  · **Verifica:** `components/radar/formulario-cierre.test.tsx` › «Tanda 3 · RF-33 · C11 · Cerré ofrece No se llenó»
- **C12** · Dado `VistaFormularioCierre({ posicionId: A, pendiente: false, estado: { estado: 'inicial' }, motivo: 'no_llenada' })`
  · Cuando se pinta · Entonces:
  - los `input` `precio` y `swap_usd` tienen `disabled` y no tienen `required`;
  - `captura_url`, `dolar_observado` y el botón «Registrar cierre» no tienen `disabled`.

  Con `motivo: 'gap'`, y también sin la prop `motivo`, `precio` y `swap_usd` tienen `required` y no tienen `disabled`.
  Además, `formulario-cierre.tsx` contiene `useState` y pasa `motivo={` a `VistaFormularioCierre`: el motivo elegido en el
  `<select>` llega a la vista.
  · **Verifica:** `components/radar/formulario-cierre.test.tsx` › «Tanda 3 · RF-33 · C12 · con No se llenó no pide precio ni swap»
- **C13** · Dado `rpc` → `{ data: null, error: null }` · Cuando se llama `cerrarPosicion` con estos `FormData`:
  - `posicion_id = A`, `motivo = 'no_llenada'`, `precio = ''`, `swap_usd = ''`, `captura_url = ''` y
    `dolar_observado = ''`;
  - `posicion_id = A` y `motivo = 'no_llenada'`, sin `precio` ni `swap_usd` (campos deshabilitados que no viajan);

  · Entonces las dos llaman `rpc('cerrar_posicion', { posicion_id: A, precio: null, motivo: 'no_llenada', swap_usd: null,
  captura_url: null, dolar_observado: null })`, revalidan `/radar/posiciones` y devuelven `{ estado: 'ok' }`. Además:
  - con `motivo = 'no_llenada'` y `precio = 'abc'`, devuelve el mensaje canónico y `rpc` no se llamó;
  - con `motivo = 'gap'` y `precio = ''`, también, como hoy;
  - los casos «C14», «C15» y «C16» de la Tanda 2 pasan sin cambios.
  · **Verifica:** `acciones.test.ts` › «Tanda 3 · RF-33 · C13 · No se llenó cierra sin precio ni swap»

*Lo que ya cumplía sigue igual*
- **C14** · Dado el cambio completo · Cuando se corren estos comandos (antes, `test -d node_modules || pnpm install
  --frozen-lockfile`) · Entonces terminan con código 0:
  - `pnpm --filter dashboard exec vitest run app/radar components/radar lib/radar`;
  - `pnpm --filter dashboard typecheck`.

  La primera incluye los casos de la Tanda 2 de Posiciones, con solo los ajustes de literal que dicen C2, C3, C5 y C11,
  y los de `app/radar/integracion.test.tsx`, que este bloque no cambia.
  · **Verifica:** esos dos comandos, con código de salida 0.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado de RF-33 sola: bajo por el script.** Son archivos de pantalla, lib de lectura, una Server
  Action y tests, y ninguno está en la tabla alta o media de `scripts/fabrica/riesgo.mjs`.
  - El revisor-riesgo puede subirlo a **medio** por juicio: «Mover stop» y «No se llenó» llaman RPC que cambian
    `posiciones` y, con `no_llenada`, el estado de la señal (skill `plataforma-datos`).
  - Lo subiría a alto tocar una migración, `package.json` o `proxy.ts`, y nada de eso está en §4.
  - La tanda completa sale **alta** por las migraciones y `n8n/workflows/prd/**` de otros bloques, y nunca entra con
    auto-merge.
- **Escrituras irreversibles:** ninguna desde los tests (Vitest con mocks, RT-08).
  - En uso real, «Mover stop» llama `mover_stop()`: a favor mueve el stop, y en contra deja `desviacion = true`, que no
    tiene RPC para borrarse.
  - «No se llenó» cierra la posición y pasa la señal a `cancelada`, sin RPC para reabrir (`01-spec-RF-26.md` §6). Por
    eso cada acción vive en un `<details>` que hay que abrir, con su propio botón.
  - Sin escrituras a n8n.
- **Seguridad:** la Server Action nunca devuelve el texto de Postgres (C10). El rechazo en contra se detecta por el dato
  que devuelve la base, no por una regla de la pantalla (C7).
- **Riesgo de integración (mismo bloque):**
  - RF-32 cambia los mismos `tabla-posiciones.tsx`, `lib/radar/posiciones.ts` y `lib/radar/posiciones.test.ts` (lectura
    de `activos` y `broker`). Los dos cambios conviven: cada fila trae `broker` y `financiacion_r`. El doble del cliente
    responde `riesgo_abierto`, `riesgo_abierto_total`, `activos` y `evaluaciones_guardian`.
  - El caso C7 de la Tanda 2 lo ajustan las dos specs. Quien construya segundo suma su campo sin quitar el del otro.
  - «Mover stop» y «No se llenó» necesitan la `0024` de RF-26 (bloque 1) en la base. Los tests usan un doble y no lo
    notan. Si la migración faltara, la RPC fallaría y la pantalla mostraría el canónico.
- **S1** · La financiación que se muestra es la de la evaluación con `dia = ultimo_dia`, la misma de la que salen «Última
  regla del guardián» y «R flotante» en la vista (`0020…:58-64`: la de mayor `dia`). Hay a lo más una por día (UNIQUE
  `(posicion_id, dia)`). La lectura no suma ni calcula: solo empareja por `posicion_id` y `dia`. Fuente: Spec §8.3
  (datos `evaluaciones_guardian`), §4.6 RF-33 P2; `01-spec-RF-24.md` C7.
- **S2** · Textos que §4.6 no trae literales:
  - la ayuda «Solo a favor: en una compra el stop solo sube y en una venta solo baja.» (de §4.6 RF-33 P1);
  - el toast «Movimos el stop.», con la forma de «Registramos el cierre de la posición.»;
  - el aviso en contra «El stop solo se mueve a favor. No lo movimos y quedó registrada la desviación.»;
  - el rótulo «Nuevo stop».

  Cada uno se cambia en una línea. Fuente: Spec §4.6 RF-33 P1, Spec §8.1 (tuteo, sin exclamaciones). Ver P1.
- **S3** · El rechazo en contra se reconoce porque `stop_actual` vuelve distinto de `nuevo_stop`: es el contrato de
  `01-spec-RF-26.md` S3, porque un `raise` borraría la marca de desviación. Se muestra con `Alert` destructivo y toast de
  error: el stop no se movió y Sergio debe notarlo (Regla D: «Alert destructive»). Si la base devuelve `null` sin
  error, es el mensaje canónico.
- **S4** · Con «No se llenó» no hay precio ni swap reales: RF-26 los deja en `null` y los ignora si llegan (su C11). Por
  eso la pantalla deshabilita esos dos campos y la Server Action no los exige. Es validación de formulario y no una
  regla de negocio: si la orden se llenó o no, lo decide Sergio, y el cierre lo hace la RPC. Fuente: Spec §4.6 RF-26 «no
  estaba preguntado»; `01-spec-RF-26.md` S5.
- **S5** · La palabra «estimada» va en el encabezado de la columna, «Financiación estimada (R)», y la celda se escribe
  como el R flotante pero sin «+»: `numero()` de `lib/formato.ts` (hasta 2 decimales) más «R». Fuente: Spec §4.6 RF-33
  P2 («con la palabra «estimada»»), §8.3 («financiación acumulada en R», ejemplo «financiación 0,17R»). Ver P1.
- **S6** · «Mover stop» se muestra en toda posición de la tabla (`abierta`, `breakeven` y `reducida`), porque
  `mover_stop()` acepta las tres (`01-spec-RF-26.md` §3 SÍ). También al lector, como pide §4.6 «Lector». La base lo
  rechaza y él ve el canónico (C10).

## 7. Preguntas abiertas
- P1 · ¿Confirmas los textos de S2 (ayuda, toast, aviso en contra y rótulo «Nuevo stop») y el encabezado «Financiación
  estimada (R)» de S5? Cada uno se cambia en una línea · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio en el
  issue.
- P2 · Con la variante trailing, RF-24 guarda `regla = 'be'` y `accion = 'mover_stop_trail'` (`01-spec-RF-24.md` S3 y
  P1). La tabla mostrará entonces «Mover el stop a breakeven (BE)» para una propuesta de trailing. ¿Basta así, o la
  propuesta de trailing lleva su propio texto? · **Bloquea:** no (solo importa si una combinación activa opera con
  trailing, y la P1 de RF-24 sigue abierta) · **Se resuelve con:** Spec §4.6 RF-24 P4 y RF-33 P4, `01-spec-RF-24.md` P1,
  INT-1.

## 8. Fuera de la Spec
- Mostrar en la tabla la marca de desviación de una posición o el stop propuesto por el guardián: §4.6 RF-33 P1 guarda
  la marca en la posición, pero §8.3 no la pone entre las columnas.
- Pendiente del PR (Spec §4.7 «Fuera», sin construir): al medir RF-33 no apareció ninguna diferencia con §4.6 en RF-22,
  RF-25, RF-35, RF-38 ni RF-39 que toque esta pantalla.

---

<!-- 01-spec-RF-34.md -->
# Spec · tarea 152 · RF-34 · Ajustes de Journal y métricas tras §4.6

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar, `/radar/journal` y `/radar/metricas`) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 6/7 (redactor y pantallas; con RF-27, RF-32, RF-33 y RF-36)

## 1. Objetivo
RF-34 ya está en `dev` (Tanda 2). Aquí entra solo lo que cambian §4.6 y RF-28 (bloque 4). Sergio va a ver:
- en Métricas, una fila por combinación y mes con su propia propuesta de pausa, y los estados de la caída («sin datos»,
  «insuficiente») en vez de una cifra;
- en el CSV del contador, el activo y el resultado en CLP, la columna del swap con su título nuevo y sin las órdenes que
  no se llenaron.

Las dos pantallas siguen siendo solo de lectura: muestran lo que la base calculó y no deciden nada (Spec §1.5 regla 10).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-34** (⚠ del mapa: fila de §4.3 y fila de la guía §4.7; no chocan y manda §4.6): vista `journal`
  filtrable; `metricas_mensuales`; propuestas de pausa; CSV para el contador «(fecha, activo, USD, dólar observado, CLP,
  swap)». Listo cuando: el CSV abre en Excel con separador `;` y decimales con coma (Chile).
- **Spec §4.7**: fila RF-34, «una fila por combinación y mes con su propuesta de pausa; columnas del CSV». Reglas de la
  tanda: solo la diferencia con `dev`; lo que ya cumple no se toca y sus pruebas siguen pasando.
- **Spec §4.6** (manda):
  - RF-34 · P1: una fila por combinación y mes, cada una con su propuesta de pausa (RF-28 P3).
  - RF-34 · P2: las cuatro columnas de la Spec más el activo y el resultado en CLP. La del swap se titula «Swap pagado
    USD (ya descontado del resultado)».
  - RF-34 · P3: todas las operaciones cerradas en un solo archivo.
  - RF-26 · «no estaba preguntado»: la posición `no_llenada` queda sin resultado y fuera de las métricas.
  - RF-26 · P4: el swap se guarda positivo cuando se pagó.
  - RF-28 · P4 al construir: las dos cifras contrafactuales son cotas inferiores («al menos N») y los empates sin
    resolver se publican aparte.
  - RF-29 · P1: «caída» en vez de «drawdown».
  - «Para todas las RF»: las specs que citan RN-43 pasan a RN-46.
- **Spec §5.7 RN-46**: caída acumulada por combinación; con 0 cerradas `sin_datos`, con 1–4 `insuficiente`, nunca
  «0,0 %»; en esos dos estados y sin la fila de diseño no hay propuesta, «y el informe lo dice».
- **Spec §8.3** fila «Journal y métricas» (tabla filtrable ejecutada / ignorada / rechazada / vencida; métricas del mes
  por combinación; propuestas de pausa; exportar CSV). **Spec §7.7** y **RT-10** (fecha, resultado USD, dólar observado y
  swap por operación). **Spec §6.3** (`posiciones.motivo_cierre` con `no_llenada`; vista `journal`). **Spec §8.1**
  (mensaje canónico; semáforo ámbar siempre con texto o icono).
- **ADR-017** («Pantallas: … columnas del CSV»).
- Skills de proyecto: `reglas-proyecto` (cero lógica de negocio en la UI, mensaje canónico, semáforo con texto),
  `stack-app` (Server Component, tokens `semaforo-*`, lucide, Vitest co-ubicado), `plataforma-datos` (lectura con la
  clave `publishable` bajo RLS).
- **Premisa medida (FA-48)**, código de `dev`:
  - **Ya cumple, no se toca:**
    - Journal: filtro por los cuatro estados de §8.3, tabla, notas y enlace al CSV (`app/radar/journal/page.tsx`).
    - CSV para Excel en Chile: BOM UTF-8, `;`, coma decimal con 2 decimales, `\r\n`, fecha en día de Chile
      (`lib/radar/journal.ts:67-99`).
    - Un solo archivo con todas las cerradas, sin filtro de fechas (`contador.csv/route.ts:24-28`).
    - Sin sesión → `/entrar`; error → canónico, en el CSV y en las dos pantallas.
    - Selector de mes y sección «Propuestas de pausa» en Métricas (`app/radar/metricas/page.tsx:96-164`).
  - **Diferencias con §4.6 y RF-28:**
    - CSV: encabezado `Fecha;Resultado USD;Dólar observado;Swap USD` y `COLUMNAS_CSV_CONTADOR` con 4 columnas
      (`lib/radar/journal.ts:22,94`): faltan activo y CLP, y el título del swap es otro. La vista `journal` ya trae
      `activo_id`, `resultado_clp` y `motivo_cierre` (`supabase/migrations/0014_radar_cerrar_posicion.sql:142,155,164`).
    - CSV: la ruta lee toda cerrada (`not cerrada_en is null`), así que una `no_llenada` (con `cerrada_en`, spec RF-26
      C10) sale como línea vacía de resultado.
    - Métricas: la tabla no trae la propuesta por fila; la columna «DD máx.» pinta `drawdown_max_pct` con `porcentaje()`
      sin mirar `estado_caida`, y las contrafactuales como conteo (`page.tsx:46-55,131-141`).
    - `COLUMNAS_METRICAS` lee 11 columnas (`lib/radar/metricas.ts:5-17`), sin las nuevas de RF-28.
    - Los comentarios de `page.tsx:1` y `lib/radar/metricas.ts:3` citan RN-43.
- **Specs hermanas** (esta tanda; Grep `RF-34` en `.fabrica/tareas/152/`):
  - `01-spec-RF-28.md` (bloque 4) crea en `metricas_mensuales` las columnas `operaciones_cerradas_total`,
    `estado_caida`, `drawdown_diseno_pct`, `umbral_caida_pct` y `empates_sin_resolver`, y deja a RF-34 «Mostrar en
    `/radar/metricas` las columnas nuevas o los estados» (su NO, línea 103). Fija los textos del informe que esta spec
    reutiliza en pantalla (su C6 y C23).
  - `01-spec-RF-26.md` (bloque 1) deja a RF-34 dejar `no_llenada` fuera del CSV del contador (su NO, líneas 100-101).
  - RF-33 y RF-36 aún no tienen spec. RF-32 (mismo bloque) toca `lib/formato.ts`; esta spec no lo toca.
- Pedido: sin adjuntos. El issue trae «Respuestas», que remiten a §4.6 y a RN-46 (aplicadas arriba). Para RF-34 no trae
  nada propio.

## 3. Alcance
**SÍ**
- **CSV con seis columnas (RF-34 P2, §4.3):** en este orden, con estos títulos:
  `Fecha;Activo;Resultado USD;Dólar observado;Resultado CLP;Swap pagado USD (ya descontado del resultado)`.
  - `Activo` es `activo_id` de la vista `journal`, tal cual (S2).
  - `Resultado CLP` es `resultado_clp`, con el mismo formato de 2 decimales con coma que las demás cifras (S3).
  - El swap es `swap_usd` tal como se guarda: positivo si se pagó (RF-26 P4).
  - Un dato que falta queda como campo vacío, como hoy.
- **CSV sin órdenes no llenadas:** la ruta pide a `journal` las cerradas con `motivo_cierre` distinto de `no_llenada`
  (§6.3, RF-26 «no estaba preguntado»; lo deja `01-spec-RF-26.md`). Sigue siendo un solo archivo con todas las demás
  cerradas, sin filtro de fechas (RF-34 P3).
- **Métricas, una fila con su propuesta (RF-34 P1, RN-46):** la tabla de Métricas suma la columna «Propuesta de pausa».
  Por fila dice, según lo que trae la base:
  - con `propuesta_pausa = true`: `Pausa propuesta: <motivo_pausa>`, o `Pausa propuesta` sin motivo, con un icono
    lucide y la clase `text-semaforo-ambar`;
  - con `estado_caida = 'sin_datos'`: `Sin propuesta de pausa: caída sin datos`;
  - con `estado_caida = 'insuficiente'`: `Sin propuesta de pausa: caída insuficiente (<N> operaciones cerradas)`, con
    `N = operaciones_cerradas_total` y `1 operación cerrada` en singular;
  - con `estado_caida = 'medida'` y `drawdown_diseno_pct` nulo: `Sin propuesta de pausa: falta la corrida de diseño de
    referencia`;
  - en otro caso: `Sin propuesta de pausa`.
- **Métricas, la caída con su estado (RN-46, RF-29 P1):** la columna «DD máx.» pasa a «Caída acumulada»:
  - `sin datos` con `sin_datos`, `insuficiente` con `insuficiente` (nunca una cifra, aunque venga una);
  - el `porcentaje()` de hoy de `drawdown_max_pct` con `medida` o sin `estado_caida`.
- **Métricas, columnas nuevas de RF-28:** «Umbral de caída» (`porcentaje(umbral_caida_pct)`) después de «Caída
  acumulada», y «Empates sin resolver» (`numero(empates_sin_resolver)`) después de «Salidas por regla dura…».
- **Métricas, cotas inferiores (§4.6 RF-28 P4):** «Ignoradas que ganaron» y «Salidas por regla dura que habrían llegado
  al objetivo» dicen `al menos <N>`; sin dato, `—`.
- `COLUMNAS_METRICAS` suma, al final y en este orden, `operaciones_cerradas_total`, `estado_caida`,
  `drawdown_diseno_pct`, `umbral_caida_pct` y `empates_sin_resolver`; `FilaMetricas` las trae.
- Los textos por fila salen de dos funciones puras de `lib/radar/metricas.ts`, `textoCaida(fila)` y
  `textoPropuesta(fila)`. Solo eligen el texto del estado que dejó la base; no calculan caída, umbral ni propuesta.
- Los comentarios de `app/radar/metricas/page.tsx` y `lib/radar/metricas.ts` citan RN-46 en vez de RN-43 (§4.6 «Para
  todas las RF»).
- Los tests de la Tanda 2 que fijan lo viejo pasan a lo nuevo: el encabezado del CSV (`lib/radar/journal.test.ts` C7),
  la lista de columnas y la de encabezados de Métricas (`app/radar/metricas/page.test.tsx` C12), y el doble del cliente de
  `contador.csv/route.test.ts`, que acepta `neq`.

**NO**
- Reescribir lo que ya cumple: filtro y tabla del Journal, BOM, `;`, `\r\n`, fecha de Chile, `decimalChile`, selector de
  mes, sección «Propuestas de pausa», estados vacíos y de error (§4.7).
- Calcular en la pantalla la caída, el umbral, el PF o la propuesta, o leer `backtests` para la vara (RN-46 vive en la
  base · §1.5 regla 10; skill `reglas-proyecto` §Cero lógica).
- Crear o cambiar `metricas_mensuales`, `refrescar_metricas` o los textos del informe por correo (→ RF-28 de #152,
  bloque 4 · Spec §4.7 fila RF-28).
- Cambiar la vista `journal`, `cerrar_posicion` o cualquier migración (→ RF-26 de #152, bloque 1 · Spec §4.7 fila
  RF-26).
- Agregar «Cancelada» al filtro del Journal: §8.3 sigue con los cuatro estados (§8).
- Filtrar el CSV por año tributario (RF-34 P3: todas en un solo archivo).
- Cambiar `lib/formato.ts` (lo toca RF-32 en este bloque), la página del Journal, dependencias, `package.json`,
  `.github/**` o `docs/_md/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/lib/radar/journal.ts` | modificar | `COLUMNAS_CSV_CONTADOR` y `FilaContador` con `activo_id` y `resultado_clp`; encabezado y líneas de `csvContador` con seis columnas |
| `apps/dashboard/lib/radar/journal.test.ts` | modificar | C1; C7 de la Tanda 2 con el encabezado nuevo |
| `apps/dashboard/app/radar/journal/contador.csv/route.ts` | modificar | `neq('motivo_cierre', 'no_llenada')` en la lectura |
| `apps/dashboard/app/radar/journal/contador.csv/route.test.ts` | modificar | C2; el doble acepta `neq`; C9 de la Tanda 2 con las seis columnas |
| `apps/dashboard/lib/radar/metricas.ts` | modificar | `COLUMNAS_METRICAS` y `FilaMetricas` con las 5 columnas de RF-28; `textoCaida`, `textoPropuesta`; comentario RN-46 |
| `apps/dashboard/lib/radar/metricas.test.ts` | modificar | C3 y C4 |
| `apps/dashboard/app/radar/metricas/page.tsx` | modificar | encabezados nuevos, celdas de caída, umbral, «al menos», empates y propuesta por fila; comentario RN-46 |
| `apps/dashboard/app/radar/metricas/page.test.tsx` | modificar | C5 y C6; C12 de la Tanda 2 con columnas y encabezados nuevos |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/152/` · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca una plantilla copia de producción).

**Del cambio.** Datos inventados; sin red (`fetch` falla), con el cliente de Supabase simulado (RT-08). `<texto>` es el
HTML sin etiquetas y con los espacios juntados (la función `dec` de los tests actuales).

*CSV del contador*
- **C1** · Dado las filas
  `{ cerrada_en: '2026-03-09T02:00:00Z', activo_id: 'xauusd', resultado_usd: -43.5, dolar_observado: 950, resultado_clp: -41325, swap_usd: 2.5 }`
  y `{ cerrada_en: '2026-07-15T21:30:00Z', activo_id: 'eurusd', resultado_usd: 1234.5, dolar_observado: null, resultado_clp: null, swap_usd: -1.2 }`
  · Cuando se llama `csvContador(filas)` · Entonces devuelve exactamente
  `"\uFEFFFecha;Activo;Resultado USD;Dólar observado;Resultado CLP;Swap pagado USD (ya descontado del resultado)\r\n08-03-2026;xauusd;-43,50;950,00;-41325,00;2,50\r\n15-07-2026;eurusd;1234,50;;;-1,20\r\n"`.
  Además:
  - `csvContador([])` devuelve exactamente el BOM, ese encabezado y `\r\n`;
  - una fila con `activo_id: null` deja vacío el segundo campo;
  - cada línea, encabezado incluido, tiene exactamente 5 `;`;
  - `COLUMNAS_CSV_CONTADOR` es `['cerrada_en', 'activo_id', 'resultado_usd', 'dolar_observado', 'resultado_clp', 'swap_usd']`.
  · **Verifica:** `apps/dashboard/lib/radar/journal.test.ts` › «RF-34 · C1 · CSV con activo, CLP y el swap pagado»
- **C2** · Dado el doble del cliente de `route.test.ts`, que registra cada llamada, con sesión y las dos filas de C1 ·
  Cuando llega `GET https://ejemplo.invalid/radar/journal/contador.csv` · Entonces:
  - la consulta es `from('journal')` con `select` igual a `cerrada_en,activo_id,resultado_usd,dolar_observado,resultado_clp,swap_usd`
    (sin espacios);
  - trae `['not', 'cerrada_en', 'is', null]`, `['neq', 'motivo_cierre', 'no_llenada']` y
    `['order', 'cerrada_en', { ascending: true }]`;
  - no hay ninguna otra llamada fuera de `from`, `select`, `not`, `neq` y `order` (ni filtro de fechas, ni `limit`,
    ni escrituras);
  - responde 200, `text/csv; charset=utf-8`, `attachment; filename="journal-contador.csv"`, `no-store`, y el cuerpo
    (leído con `ignoreBOM: true`) es igual a `csvContador` de esas filas.
  Siguen igual los casos de la Tanda 2 «C10 · CSV sin sesión o con error»: sin sesión, 307 a `/entrar` y ninguna
  consulta; con error, 500 y el cuerpo `No pudimos completar la acción. Intenta nuevamente en unos segundos.`, sin
  `detalle interno` ni el código.
  · **Verifica:** `apps/dashboard/app/radar/journal/contador.csv/route.test.ts` › «RF-34 · C2 · el CSV deja fuera las órdenes no llenadas»

*Métricas: textos por fila* (`apps/dashboard/lib/radar/metricas.test.ts`)
- **C3** · Dado filas de `FilaMetricas` · Cuando se llama `textoCaida(fila)` · Entonces devuelve:

  | `estado_caida` | `drawdown_max_pct` | Resultado |
  |---|---|---|
  | `'sin_datos'` | `null` | `sin datos` |
  | `'sin_datos'` | `0` | `sin datos` |
  | `'insuficiente'` | `0` | `insuficiente` |
  | `'insuficiente'` | `4.2` | `insuficiente` |
  | `'medida'` | `7` | igual a `porcentaje(7)` de `lib/formato.ts` |
  | `null` | `2.4` | igual a `porcentaje(2.4)` |
  | `'medida'` | `null` | `—` |

  Y `COLUMNAS_METRICAS` es la lista de 11 de hoy seguida de `operaciones_cerradas_total`, `estado_caida`,
  `drawdown_diseno_pct`, `umbral_caida_pct` y `empates_sin_resolver`.
  · **Verifica:** `metricas.test.ts` › «RF-34 · C3 · la caída muestra su estado, nunca 0,0 %»
- **C4** · Dado filas de `FilaMetricas` · Cuando se llama `textoPropuesta(fila)` · Entonces devuelve:

  | Fila | Resultado |
  |---|---|
  | `propuesta_pausa: true`, `motivo_pausa: 'Caída 7,0 % sobre el umbral de 6,8 %'`, `estado_caida: 'medida'` | `Pausa propuesta: Caída 7,0 % sobre el umbral de 6,8 %` |
  | `propuesta_pausa: true`, `motivo_pausa: null` | `Pausa propuesta` |
  | `propuesta_pausa: false`, `estado_caida: 'sin_datos'` | `Sin propuesta de pausa: caída sin datos` |
  | `propuesta_pausa: false`, `estado_caida: 'insuficiente'`, `operaciones_cerradas_total: 3` | `Sin propuesta de pausa: caída insuficiente (3 operaciones cerradas)` |
  | `propuesta_pausa: false`, `estado_caida: 'insuficiente'`, `operaciones_cerradas_total: 1` | `Sin propuesta de pausa: caída insuficiente (1 operación cerrada)` |
  | `propuesta_pausa: false`, `estado_caida: 'medida'`, `drawdown_diseno_pct: null` | `Sin propuesta de pausa: falta la corrida de diseño de referencia` |
  | `propuesta_pausa: false`, `estado_caida: 'medida'`, `drawdown_diseno_pct: 6` | `Sin propuesta de pausa` |
  | `propuesta_pausa: null`, `estado_caida: null` | `Sin propuesta de pausa` |

  Ningún resultado contiene `undefined`, `null` ni `NaN`.
  · **Verifica:** `metricas.test.ts` › «RF-34 · C4 · propuesta de pausa por fila con su estado»

*Métricas: pantalla* (`apps/dashboard/app/radar/metricas/page.test.tsx`)
- Datos de C5 y C6: combinaciones `…c1` E5 · xauusd · 1d, `…c2` E5 · btcusdt · 4h, `…c3` E5 · eurusd · 1d, `…c4` E5 ·
  xauusd · 4h y `…c5` E5 · eurusd · 4h. Filas de `2026-11-01`, con las columnas que no se nombran en `null`:
  - F1 (`…c1`): `operaciones` 5, `operaciones_cerradas_total` 5, `estado_caida` `medida`, `drawdown_max_pct` 7,
    `drawdown_diseno_pct` 4.5, `umbral_caida_pct` 6.75, `ignoradas_ganadoras` 1, `salidas_regla_dura_al_objetivo` 0,
    `empates_sin_resolver` 2, `propuesta_pausa` true, `motivo_pausa` `Caída 7,0 % sobre el umbral de 6,8 %`;
  - F2 (`…c2`): `operaciones` 0, `operaciones_cerradas_total` 0, `estado_caida` `sin_datos`, `propuesta_pausa` false;
  - F3 (`…c3`): `operaciones` 3, `operaciones_cerradas_total` 3, `estado_caida` `insuficiente`, `drawdown_max_pct` 0,
    `drawdown_diseno_pct` 4, `umbral_caida_pct` 6, `propuesta_pausa` false;
  - F4 (`…c4`): `operaciones_cerradas_total` 5, `estado_caida` `medida`, `drawdown_max_pct` 20, `drawdown_diseno_pct`
    null, `umbral_caida_pct` null, `propuesta_pausa` false;
  - F5 (`…c5`): `operaciones_cerradas_total` 6, `estado_caida` `medida`, `drawdown_max_pct` 2.4, `drawdown_diseno_pct` 6,
    `umbral_caida_pct` 8, `propuesta_pausa` false.
  - `<fila X>` es el `<texto>` del `<tr>` que contiene la etiqueta de su combinación.
- **C5** · Dado F1 a F5 · Cuando se pinta `/radar/metricas` sin `mes` · Entonces:
  - los encabezados de la tabla son, en este orden: `Combinación`, `Operaciones`, `PF`, `Caída acumulada`,
    `Umbral de caída`, `Expectativa (R)`, `Acierto`, `Ignoradas que ganaron`,
    `Salidas por regla dura que habrían llegado al objetivo`, `Empates sin resolver`, `Propuesta de pausa`;
  - `<texto>` no contiene `DD máx.`;
  - la consulta a `metricas_mensuales` pide exactamente `COLUMNAS_METRICAS` (las 16 de C3);
  - hay 5 `<tr>` de datos, uno por combinación.

  Y por fila:
  - `<fila F1>` contiene `porcentaje(7)`, `porcentaje(6.75)`, `al menos 1`, `al menos 0`, `2` y
    `Pausa propuesta: Caída 7,0 % sobre el umbral de 6,8 %`; su celda de propuesta trae un `<svg` con
    `aria-hidden="true"` y la clase `text-semaforo-ambar`;
  - `<fila F2>` contiene `sin datos` y `Sin propuesta de pausa: caída sin datos`, y no contiene `%`;
  - `<fila F3>` contiene `insuficiente` y `Sin propuesta de pausa: caída insuficiente (3 operaciones cerradas)`, y no
    contiene `0 %` ni `0,0 %`;
  - `<fila F4>` contiene `porcentaje(20)` y `Sin propuesta de pausa: falta la corrida de diseño de referencia`;
  - `<fila F5>` contiene `porcentaje(2.4)` y `porcentaje(8)`, su celda de propuesta es exactamente
    `Sin propuesta de pausa` y no trae `<svg`.

  · **Verifica:** `page.test.tsx` › «RF-34 · C5 · una fila por combinación con su propuesta y el estado de la caída»
- **C6** · Dado F1 a F5 · Cuando se pinta la pantalla · Entonces la sección `aria-label="Propuestas de pausa"` sigue como
  hoy: contiene `Propuesta de pausa · E5 · xauusd · 1d · Caída 7,0 % sobre el umbral de 6,8 %` y no contiene
  `E5 · btcusdt · 4h`, `E5 · eurusd · 1d`, `E5 · xauusd · 4h` ni `E5 · eurusd · 4h`. Y la pantalla no hace ninguna
  llamada a `insert`, `update`, `upsert`, `delete` ni `rpc`, ni lee `backtests`.
  · **Verifica:** `page.test.tsx` › «RF-34 · C6 · la sección de propuestas sigue y la pantalla no calcula ni escribe»

*Lo que ya cumplía sigue igual*
- **C7** · Dado el cambio completo · Cuando se corren estos comandos (antes, `test -d node_modules || pnpm install
  --frozen-lockfile`) · Entonces:
  - `pnpm --filter dashboard exec vitest run app/radar/journal app/radar/metricas lib/radar app/radar/integracion.test.tsx`
    termina con código 0;
  - `pnpm --filter dashboard typecheck` termina con código 0;
  - `grep -n "RN-43" apps/dashboard/app/radar/metricas/page.tsx apps/dashboard/lib/radar/metricas.ts` no imprime nada;
  - `grep -c "DD máx" apps/dashboard/app/radar/metricas/page.tsx` imprime `0`.

  El primer comando incluye, sin cambios de aserción, estos casos de la Tanda 2: «C13 · selector de mes», «C14 ·
  propuestas de pausa tal como las deja la base», «C15 · sin métricas todavía», «C16 · sin sesión a /entrar y error con
  el mensaje canónico», «C8 · decimales con coma y fecha de Chile» y los de `app/radar/journal/page.test.tsx`.
  · **Verifica:** esos cuatro comandos, con esa salida.

No aplica Regla D: RF-34 no tiene mutaciones (la descarga del CSV es un `GET`).

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado de RF-34 sola: medio.**
  - Lo sube `apps/dashboard/app/radar/journal/contador.csv/route.ts` (patrón `app/**/route.*` de
    `scripts/fabrica/riesgo.mjs:140`, Route Handler: «medio»). Su test no lo sube (#410).
  - Lo demás es pantalla y lib pura (bajo).
  - La tanda completa sale **alta** por las migraciones y `n8n/workflows/prd/**` de otros bloques, y nunca entra con
    auto-merge.
  - Lo subiría a alto tocar una migración, `proxy.ts` o `package.json`, y nada de eso está en §4.
- **Escrituras irreversibles: ninguna.** RF-34 solo lee `journal`, `metricas_mensuales` y `combinaciones` con la clave
  `publishable` bajo RLS. No escribe en la base ni en n8n. Ningún test usa la red ni un proyecto remoto (RT-08).
- **Seguridad:** el CSV sigue exigiendo sesión y sin caché (`no-store`). Lleva datos de dinero de Sergio: solo los ve
  quien pasa RLS. El error sigue sin exponer el detalle del servicio.
- **S1** · Las columnas `operaciones_cerradas_total`, `estado_caida`, `drawdown_diseno_pct`, `umbral_caida_pct` y
  `empates_sin_resolver` existen en `metricas_mensuales` al construir el bloque 6: las crea RF-28 en el bloque 4. Fuente:
  `01-spec-RF-28.md` §3 SÍ. Los tests usan un doble y no lo notan. Si faltaran en la base, la lectura fallaría y la
  pantalla mostraría el canónico. Por eso el constructor revisa que la migración de RF-28 esté en la rama y, si no está,
  lo avisa como choque para INT-1.
- **S2** · `Activo` del CSV = `activo_id` tal cual (`xauusd`), el mismo identificador que muestra la tabla del Journal
  (`journal/page.tsx:110`). §4.6 RF-34 P2 dice «el activo», sin formato; el nombre corto («ORO») de RF-29 P1 es para los
  mensajes. Ver P1.
- **S3** · `Resultado CLP` con 2 decimales con coma, como las demás cifras del CSV (`decimalChile`), para que Excel en
  Chile lo lea igual. Fuente: Listo cuando de RF-34. Ver P1.
- **S4** · Los textos de la caída y de la propuesta por fila son los del informe de RF-28 (`01-spec-RF-28.md` C6 y C23:
  «caída sin datos», «caída insuficiente (N operaciones cerradas)», «falta la corrida de diseño de referencia», «Sin
  propuesta de pausa»). Así, la pantalla y el correo dicen lo mismo. «Pausa propuesta: <motivo>» es la línea del informe
  de RF-28 C22. RF-28 P1 todavía pide a Sergio que confirme esos textos: si cambian allá, cambian aquí.
- **S5** · «Caída acumulada» reemplaza a «DD máx.» porque RF-28 redefine `drawdown_max_pct` como la caída acumulada
  desde la primera operación cerrada de la combinación (RN-46), no la del mes, y §4.6 RF-29 P1 dice «caída» en vez de
  «drawdown». «Umbral de caída» y «Empates sin resolver» usan las palabras de RN-46 y de §4.6 RF-28 P4. Ver P1.
- **S6** · `textoCaida` y `textoPropuesta` no son lógica de negocio: la propuesta, el estado y el umbral los decide la
  base (RF-28). Las funciones solo eligen qué texto mostrar para el estado que llega, como `etiquetaEstado` del Journal.
  Fuente: skill `reglas-proyecto` §Cero lógica de negocio en la UI.
- **S7** · El filtro de `no_llenada` va en la consulta (`neq`), no en `csvContador`: así el CSV es exactamente lo que
  la vista devuelve. Una cerrada siempre trae `motivo_cierre` (`cerrar_posicion` lo exige), así que `neq` no deja fuera
  filas con motivo nulo. Fuente: `0014_radar_cerrar_posicion.sql`, `01-spec-RF-26.md` C10.

## 7. Preguntas abiertas
- P1 · ¿Confirmas los títulos «Caída acumulada», «Umbral de caída», «Empates sin resolver» y «Propuesta de pausa» de la
  tabla de Métricas (S5), el activo como `xauusd` en el CSV (S2) y el CLP con 2 decimales (S3)? Cada uno se cambia en
  una línea · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio en el issue (precedente: §4.6 RF-29 P1 aceptó
  los textos propuestos).

## 8. Fuera de la Spec
- Filtrar el Journal por «Cancelada», el estado nuevo de una señal cuya orden no se llenó (§6.3): §8.3 sigue con
  ejecutada / ignorada / rechazada / vencida. Con «Todas» la fila ya aparece. Va a los pendientes del PR.
- Separar el CSV por año tributario (DJ 1929, F22): §4.6 RF-34 P3 pide un solo archivo.
- Mostrar en Métricas la caída de diseño (`drawdown_diseno_pct`) como columna propia: RF-28 la deja disponible, y aquí
  solo se usa para el texto «falta la corrida de diseño de referencia».

---

<!-- 01-spec-RF-36.md -->
# Spec · tarea 152 · RF-36 · Parámetros: mes en hora de Chile, motivo obligatorio y textos propios (Tanda 3, bloque 6)

Estado: LISTA

- **Interfaz:** IF-02 (pantalla `/radar/parametros` y su RPC) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 6/7 (redactor y pantallas; con RF-27, RF-32, RF-33 y RF-34) · Tanda con llave `radar-tanda3-20261229`

## 1. Objetivo
Llevar la publicación de parámetros que ya está en `dev` a lo que fijan las respuestas de §4.6 para RF-36: la regla de
«una versión por mes» se cuenta en hora de Chile y no en UTC, el motivo se exige siempre (no solo en emergencia), y
Sergio (rol `dueno`) ve dos textos propios: uno cuando ya publicó este mes y otro cuando el borrador tiene un error de
formato. La base sigue decidiendo; la pantalla solo muestra y captura.

## 2. Contexto (fuentes)
- Spec §4.7 (Tanda 3): «de las demás RF, solo la diferencia» con §4.6; «migraciones 0001 a 0022 no se editan: desde la
  0023, con su pgTAP»; fila de RF-36 en la guía («"el mismo mes" en hora de Chile; versión de emergencia con su motivo;
  textos de RF-36 P3; motivo obligatorio»). **RF-36 tiene ⚠ en el mapa** (dos definiciones: §4.3 y §4.7): no chocan; §4.3
  es el requisito (ya con «contado en hora de Chile» y «el motivo es obligatorio siempre») y §4.7 la lista de ajustes. Manda §4.6.
- Spec §4.6 Bloque 8 › RF-36 · P1 («el mismo mes» en hora de Chile) · P2 (se guarda si fue de emergencia, con su motivo) ·
  P3 (textos propios: «Ya publicaste una versión este mes. Si es una emergencia, marca Emergencia y escribe el motivo.» y
  «El borrador tiene un error de formato. Revisa comas, comillas y llaves.») · P5 (editar el texto con la comparación
  contra la vigente sirve; el formulario por campo es otro pedido) · P6 (motivo obligatorio siempre, una línea) ·
  «Para todas las RF» › Lector (la pantalla no distingue rol; la base rechaza al lector con el mensaje canónico; vale
  para RF-36 P4).
- Spec §4.3 RF-36 · Spec §6.3 `parametros` («una por mes (hora de Chile) salvo `emergencia`; el motivo es obligatorio
  siempre (RN-46)») · Spec §6.4 `nueva_version_parametros(contenido, motivo, emergencia)` · Spec §8.3 fila «Parámetros» ·
  Spec §8.1 (Regla D, mensaje canónico) · RNF-07 (UTC en la base, hora de Chile al mostrar).
- ADR-017 «Lo que cambia un supuesto» › Pantallas («textos de … RF-36 P3; … "el mismo mes" en hora de Chile; motivo
  obligatorio siempre»).
- Código medido (FA-48):
  - `supabase/migrations/0022_radar_parametros.sql:23` cuenta el mes en UTC
    (`date_trunc('month', now() at time zone 'UTC') at time zone 'UTC'`) → **no cumple P1**.
  - `0022_radar_parametros.sql:33-35` exige motivo solo con `emergencia` → **no cumple P6**.
  - `0022_radar_parametros.sql:9` (`emergencia boolean not null default false`) y `:49-53` (la guarda con su motivo) →
    **P2 ya se cumple**; no se toca.
  - `apps/dashboard/app/radar/parametros/acciones.ts:21,29` devuelve el mensaje canónico para el borrador inválido y para
    todo error de la RPC, también `una_vez_al_mes` → **no cumple P3**.
  - `apps/dashboard/components/radar/formulario-parametros.tsx:70` dice «El borrador no es un JSON válido.» → **no cumple
    P3**; `:97-104` el motivo es un `<input type="text">` (una línea, P6) sin `required`.
  - `formulario-parametros.tsx` (borrador como texto JSON con diff contra la vigente) → **P5 ya se cumple**; el botón se
    muestra a todos y la RPC rechaza al lector (`0022:27-29`) → **P4 ya se cumple**.
  - Pruebas que hoy afirman lo que cambia: `supabase/tests/0022_radar_parametros.test.sql:17-19` (`pg_temp.inicio_mes()`
    en UTC, que usan C4–C7), `apps/dashboard/app/radar/parametros/acciones.test.ts:54-55` (`una_vez_al_mes` → canónico,
    caso a de C20) y `:62` (borrador inválido → canónico, caso d de C20),
    `apps/dashboard/components/radar/formulario-parametros.test.tsx:41` («El borrador no es un JSON válido.»).
  - `apps/dashboard/app/radar/integracion.test.tsx:155-156` llama `publicarVersion` con motivo y espera el canónico ante un
    rechazo de permiso: no cambia.
  - Nadie más llama a la RPC con motivo nulo: `supabase/tests/integracion_radar.test.sql:49-51, 364, 385, 408` pasan motivo.
- Specs hermanas (DF-063): `01-spec-RF-20.md` (esta tanda) deja a esta RF «"El mismo mes" en hora de Chile en
  `nueva_version_parametros` (→ RF-36, bloque 6 de #152 · Spec §4.6 RF-36 · P1)» (su NO, línea 79): está en el SÍ. La misma
  spec deja la columna `emergencia` sin tocar porque ya existe (su NO, línea 69) y carga la versión 1 de `parametros` por
  la migración `0023`. `01-spec-RF-28.md` quita `insert` en `parametros` a `service_role` (su línea 88) y no toca la RPC.
  Grep de `parametros` en `01-spec-RF-27.md`, `01-spec-RF-32.md`, `01-spec-RF-33.md`, `01-spec-RF-34.md`: sin resultados
  (RF-33 y RF-34 aún no tienen spec). Spec de la Tanda 2: `.fabrica/tareas/132/01-spec-RF-36.md` (sus S4, S5, S7 y S8 son
  los supuestos que §4.6 P1, P3 y P6 corrigen).
- Skills: `plataforma-datos` (RPC `security definer`, `set search_path = ''`, `es_dueno()`, migración nueva y numerada, pgTAP
  por RPC con el caso que rechaza, nunca un proyecto remoto desde un test) · `reglas-proyecto` (mensaje canónico, Regla D,
  cero lógica de negocio en la UI) · `stack-app` (tests co-ubicados, Vitest, sin dependencias nuevas).
- Pedido: sin adjuntos. Respuestas: las de la Spec §4.6, una por una (el issue lo dice en su sección «Respuestas»).

## 3. Alcance
**SÍ**
- Una migración nueva (número: S1) con `create or replace function public.nueva_version_parametros(contenido jsonb,
  motivo text, emergencia boolean)` que conserva la firma, el retorno `public.parametros`, `security definer`,
  `set search_path = ''`, la comprobación `es_dueno()`, la del objeto JSON, el candado `pg_advisory_xact_lock`, el paso de la
  vigente anterior a `vigente = false` y la inserción de la fila nueva, y cambia solo dos cosas:
  - el mes se cuenta en hora de Chile: una versión choca si su `creado_en` cae en el mismo mes calendario de
    `America/Santiago` que `now()` (§4.6 RF-36 · P1);
  - el motivo es obligatorio siempre: `motivo` nulo, vacío o de solo espacios se rechaza con `22023`, con o sin
    emergencia (§4.6 RF-36 · P6).
  El mensaje del rechazo mensual sigue empezando con `una_vez_al_mes`; la misma migración repite `revoke`/`grant` (solo
  `authenticated` ejecuta) y actualiza el `comment on function`.
- Su pgTAP nuevo, y el ajuste de `supabase/tests/0022_radar_parametros.test.sql` para que su «inicio del mes» sea el de
  hora de Chile (sus 34 afirmaciones siguen; §4.7 «sus pruebas siguen pasando»).
- La Server Action `publicarVersion` devuelve el texto propio «Ya publicaste una versión este mes. Si es una emergencia,
  marca Emergencia y escribe el motivo.» cuando la RPC responde con un error cuyo `message` contiene `una_vez_al_mes`; todo
  otro error sigue con el mensaje canónico (§4.6 RF-36 · P3).
- El texto «El borrador tiene un error de formato. Revisa comas, comillas y llaves.» reemplaza a «El borrador no es un
  JSON válido.» en el formulario, y la Server Action lo devuelve (sin llamar a la RPC) cuando el borrador no es un objeto
  JSON (§4.6 RF-36 · P3, S3).
- El campo «Motivo» sigue siendo una sola línea (`<input type="text">`) y pasa a ser obligatorio en el formulario
  (`required`) (§4.6 RF-36 · P6, S2).
- Los dos textos de P3 se escriben una sola vez en el código de la app (no en tests), en `lib/radar/parametros.ts`, y la
  Server Action y el formulario los reutilizan.
- Ajustar los casos existentes que afirman lo anterior: C20 (a) y (d) de `acciones.test.ts` y C17 de
  `formulario-parametros.test.tsx`; sus demás afirmaciones no cambian.

**NO**
- Editar o borrar las migraciones 0001 a 0022 (§4.7 «Reglas de esta tanda»).
- La columna `emergencia` y guardarla con su motivo: ya existe y cumple §4.6 RF-36 · P2 (`0022:9, 49-53`).
- Ocultar o deshabilitar el botón según el rol (§4.6 «Lector»: ya se cumple) y el formulario por campo (§4.6 RF-36 · P5:
  «es un pedido aparte»; el texto JSON con diff ya se cumple).
- Decidir en la UI el mes, la emergencia o el motivo: la pantalla no calcula fechas ni compara meses; la regla vive en la RPC
  (`required` en el campo solo evita mandar un motivo vacío, la base sigue rechazándolo).
- Deshabilitar «Publicar versión» con el motivo vacío (rompería C18 (b) de la Tanda 2, que pinta el formulario con motivo
  vacío y el botón activo) o un texto nuevo para el motivo vacío (P1).
- Mostrar en la vista si la versión vigente fue de emergencia (§8.3 no lo pide) o la lista de versiones anteriores.
- La versión 1 de `parametros` por migración (→ #152 · RF-20 · Spec §4.6 RF-25 · P3; en el SÍ de `01-spec-RF-20.md`) y quitar
  `insert` en `parametros` a `service_role` (→ #152 · RF-28 · Spec §4.6 bloque 5; en el SÍ de `01-spec-RF-28.md`).
- Mostrar los parámetros vigentes en `/radar/sistema` (RF-35, fuera de esta tanda, §4.7 «Fuera»).
- Cambiar en `lib/radar/parametros.ts` las funciones `leerBorrador`, `diffParametros` o `cargarParametrosVigentes`; tocar
  `page.tsx`, `parametros-vista.tsx`, `components/ui/**`, `integracion.test.tsx`, `supabase/tests/integracion_radar.test.sql`,
  tipos generados, `docs/` o cualquier dependencia.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0030_radar_parametros_mes_chile.sql` | crear | `create or replace` de `nueva_version_parametros` (mes en `America/Santiago`, motivo obligatorio), `revoke`/`grant`, `comment` (número: S1) |
| `supabase/tests/0030_radar_parametros_mes_chile.test.sql` | crear | pgTAP de C1–C5 (número: S1) |
| `supabase/tests/0022_radar_parametros.test.sql` | modificar | `pg_temp.inicio_mes()` en hora de Chile y los textos que dicen «UTC» (C6) |
| `apps/dashboard/lib/radar/parametros.ts` | modificar | solo agrega las dos constantes de texto de P3 (C15) |
| `apps/dashboard/app/radar/parametros/acciones.ts` | modificar | texto propio para `una_vez_al_mes` y para el error de formato |
| `apps/dashboard/app/radar/parametros/acciones.test.ts` | modificar | C20 (a) y (d) existentes y casos de C8–C10 |
| `apps/dashboard/components/radar/formulario-parametros.tsx` | modificar | texto de formato y `required` en «Motivo» |
| `apps/dashboard/components/radar/formulario-parametros.test.tsx` | modificar | C17 existente y casos de C11–C13 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Los pgTAP corren con `pnpm supabase test db` contra la base local (migraciones + semilla), dentro de
`begin … rollback`; en la nube de la fábrica no hay Docker y quedan NO VERIFICABLE en la sesión: los mide el job `pgtap` de
`.github/workflows/supabase-test.yml` en el PR. Datos inventados insertados como `postgres`: un usuario `dueno` y uno
`lector` (correos `@ejemplo.invalid`), con la sesión del dueño en `request.jwt.claims` salvo que el «Dado» diga otra cosa.
Cada criterio pgTAP parte de `delete from public.parametros` (la `0023` de RF-20 deja una versión 1). Notación:
`INICIO_MES_CL` = `date_trunc('month', now() at time zone 'America/Santiago') at time zone 'America/Santiago'` (primer
instante del mes en curso en hora de Chile). Los Vitest simulan Supabase y `next/*` con `vi.mock`, como los de hoy.
`TEXTO_MES` = «Ya publicaste una versión este mes. Si es una emergencia, marca Emergencia y escribe el motivo.» ·
`TEXTO_FORMATO` = «El borrador tiene un error de formato. Revisa comas, comillas y llaves.» · `CANONICO` = «No pudimos
completar la acción. Intenta nuevamente en unos segundos.»

- **C1** · Dado la base con la migración nueva aplicada · Cuando se consulta el catálogo · Entonces existe
  `public.nueva_version_parametros(jsonb, text, boolean)` con `prosecdef = true` y `proconfig` que contiene
  `search_path=""`; `has_function_privilege` da `execute` a `authenticated` y no a `anon` ni a `service_role`; y
  `pg_get_functiondef('public.nueva_version_parametros(jsonb,text,boolean)'::regprocedure)` contiene `America/Santiago` y
  no contiene `'UTC'`
  · **Verifica:** `supabase/tests/0030_radar_parametros_mes_chile.test.sql` › «C1 · RPC con mes de Chile, security definer y permisos»
- **C2** · Dado una fila vigente A con `motivo = 'Versión de prueba'` y `creado_en = INICIO_MES_CL - interval '1 second'`
  (último segundo del mes anterior en hora de Chile, que en UTC ya es el mes en curso) · Cuando el dueño llama
  `nueva_version_parametros('{"riesgo": {"base_pct": 0.75}}', 'Ajuste del informe mensual', false)` · Entonces no lanza
  error (`lives_ok`), `parametros` tiene 2 filas, la nueva con `vigente = true` y `emergencia = false`, y A con
  `vigente = false` · **Respuesta:** Spec §4.6 RF-36 · P1
  · **Verifica:** `supabase/tests/0030_radar_parametros_mes_chile.test.sql` › «C2 · el mes anterior de Chile no cuenta»
- **C3** · Dado una fila vigente A con `creado_en = INICIO_MES_CL` · Cuando el dueño llama
  `nueva_version_parametros('{"riesgo": {"base_pct": 0.75}}', 'Segundo cambio', false)` · Entonces lanza un error cuyo
  mensaje empieza con `una_vez_al_mes` (`throws_like … 'una_vez_al_mes%'`), `parametros` sigue con 1 fila y A sigue
  `vigente = true` · **Respuesta:** Spec §4.6 RF-36 · P1
  · **Verifica:** `supabase/tests/0030_radar_parametros_mes_chile.test.sql` › «C3 · dos cambios en el mismo mes de Chile → una_vez_al_mes»
- **C4** · Dado la misma A de C3 · Cuando el dueño llama `nueva_version_parametros('{"riesgo": {"base_pct": 0.5}}',
  'Cambio de horario del broker', true)` y después `nueva_version_parametros('{"riesgo": {"base_pct": 0.6}}', 'Tercer
  cambio', false)` · Entonces la primera crea la fila B con `emergencia = true`, `motivo = 'Cambio de horario del broker'` y
  `vigente = true` (A queda `vigente = false`); la segunda lanza un error que empieza con `una_vez_al_mes` y `parametros`
  queda con 2 filas · **Respuesta:** Spec §4.6 RF-36 · P2
  · **Verifica:** `supabase/tests/0030_radar_parametros_mes_chile.test.sql` › «C4 · la emergencia se guarda con su motivo»
- **C5** · Dado `parametros` vacía · Cuando el dueño llama `nueva_version_parametros('{"riesgo": {"base_pct": 1}}', m, e)`
  con (`m`, `e`) = (`null`, `false`), (`''`, `false`), (`'   '`, `false`) y (`null`, `true`) · Entonces las cuatro llamadas
  fallan con `22023` (`throws_ok`) y `parametros` sigue vacía; y con (`'Primera versión'`, `false`) entra (`lives_ok`)
  · **Respuesta:** Spec §4.6 RF-36 · P6
  · **Verifica:** `supabase/tests/0030_radar_parametros_mes_chile.test.sql` › «C5 · el motivo es obligatorio siempre»
- **C6** · Dado la rama construida · Cuando se corren
  `grep -c "America/Santiago" supabase/tests/0022_radar_parametros.test.sql`,
  `grep -c "at time zone 'UTC'" supabase/tests/0022_radar_parametros.test.sql` y
  `grep -c "select plan(34);" supabase/tests/0022_radar_parametros.test.sql` · Entonces dan `1` o más, `0` y `1`; y el job
  `pgtap` del PR termina sin fallos en `0022_radar_parametros.test.sql` (sus 34 afirmaciones, con C4–C7 sobre el inicio del
  mes de Chile)
  · **Verifica:** esos tres comandos y el job `pgtap`, tras construir (es texto SQL y pgTAP no corre en la nube de la fábrica).
- **C7** · Dado la rama de la tanda · Cuando se corren
  `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'`,
  `node scripts/producto/supabase-validar.mjs` y, sobre la migración nueva (ruta real según S1),
  `grep -ciE "create (or replace )?function" <migración>`, `grep -ci "security definer" <migración>` y
  `grep -c "set search_path = ''" <migración>` · Entonces el primero no imprime nada, el segundo termina con código 0 y una
  línea que empieza con `OK · supabase/:`, y los tres últimos dan `1`
  · **Verifica:** esos comandos, tras construir.
- **C8** · Dado un doble del cliente cuyo `rpc` devuelve `{ data: null, error: { message: 'una_vez_al_mes: ya hay una
  versión de parámetros este mes', code: 'P0001' } }` y un `FormData` con borrador `'{"riesgo": {"base_pct": 0.75}}'` y
  motivo `'Ajuste mensual'` · Cuando se llama `publicarVersion({ estado: 'inicial' }, formData)` · Entonces devuelve
  `{ estado: 'error', mensaje: TEXTO_MES }`, `rpc` se llamó 1 vez y `revalidatePath` no se llamó
  · **Respuesta:** Spec §4.6 RF-36 · P3
  · **Verifica:** `apps/dashboard/app/radar/parametros/acciones.test.ts` › «RF-36 · C8 · ya publicaste este mes»
- **C9** · Dado (a) `rpc` que devuelve `{ data: null, error: { message: 'otra cosa', code: 'P0001' } }`, (b) `rpc` que devuelve
  `{ data: null, error: { message: 'permission denied for function nueva_version_parametros', code: '42501' } }`, (c) `rpc`
  que devuelve `{ data: null, error: { message: 'nueva_version_parametros: el motivo es obligatorio', code: '22023' } }`,
  (d) `rpc` que lanza `new Error('una_vez_al_mes')` y (e) `crearClienteServidor` que lanza · Cuando se llama `publicarVersion`
  con el borrador y el motivo de C8 · Entonces los cinco devuelven `{ estado: 'error', mensaje: CANONICO }`, ninguno contiene
  `una_vez_al_mes`, `42501` ni `22023`, y `revalidatePath` no se llama
  · **Verifica:** `apps/dashboard/app/radar/parametros/acciones.test.ts` › «C20 · camino de error con el mensaje canónico»
- **C10** · Dado un `FormData` con motivo `'Ajuste mensual'` y borrador (a) `'{riesgo'`, (b) `'[]'` y (c) `''` · Cuando se
  llama `publicarVersion` con cada uno · Entonces los tres devuelven `{ estado: 'error', mensaje: TEXTO_FORMATO }`, `rpc` no
  se llama y `revalidatePath` no se llama · **Respuesta:** Spec §4.6 RF-36 · P3
  · **Verifica:** `apps/dashboard/app/radar/parametros/acciones.test.ts` › «RF-36 · C10 · error de formato del borrador»
- **C11** · Dado `VistaFormularioParametros` con `vigente = { riesgo: { base_pct: 1 } }` y borrador `'{riesgo'` · Cuando se
  pinta (`renderToStaticMarkup`) · Entonces el texto contiene TEXTO_FORMATO, no contiene «El borrador no es un JSON
  válido.» y el botón «Publicar versión» tiene `disabled`; con borrador `'{"riesgo": {"base_pct": 0.75}}'` no aparece
  TEXTO_FORMATO · **Respuesta:** Spec §4.6 RF-36 · P3
  · **Verifica:** `apps/dashboard/components/radar/formulario-parametros.test.tsx` › «C17 · diff en vivo del borrador»
- **C12** · Dado la misma vista con borrador válido y `estado = { estado: 'error', mensaje: TEXTO_MES }` · Cuando se pinta ·
  Entonces hay un `role="alert"` cuyo texto es TEXTO_MES y el botón dice «Publicar versión» sin `disabled`
  · **Respuesta:** Spec §4.6 RF-36 · P3
  · **Verifica:** `apps/dashboard/components/radar/formulario-parametros.test.tsx` › «RF-36 · C12 · aviso de una versión por mes»
- **C13** · Dado la misma vista con `motivo = ''` y `pendiente = false` · Cuando se pinta · Entonces el campo `name="motivo"`
  es un `<input>` con `type="text"` y con el atributo `required`, no hay ningún `<textarea name="motivo">`, la etiqueta dice
  «Motivo», y con `pendiente = true` ese `<input>` tiene `disabled` (Regla D sin cambios)
  · **Respuesta:** Spec §4.6 RF-36 · P6
  · **Verifica:** `apps/dashboard/components/radar/formulario-parametros.test.tsx` › «RF-36 · C13 · motivo obligatorio en una línea»
- **C14** · Dado la rama construida · Cuando se corren
  `grep -nE "getUTCMonth|getMonth|America/Santiago|emergencia *&&|\.(update|insert|upsert|delete)\(" apps/dashboard/lib/radar/parametros.ts apps/dashboard/app/radar/parametros/page.tsx apps/dashboard/app/radar/parametros/acciones.ts apps/dashboard/components/radar/parametros-vista.tsx apps/dashboard/components/radar/formulario-parametros.tsx`
  y `grep -rl --exclude-dir=node_modules --exclude-dir=.next --include=*.ts --include=*.tsx "una_vez_al_mes" apps/dashboard`
  · Entonces el primero no imprime nada (la UI no cuenta meses ni escribe en tablas; skill `reglas-proyecto` §Cero lógica de
  negocio en la UI) y el segundo imprime solo `apps/dashboard/app/radar/parametros/acciones.ts` y archivos que terminan en
  `.test.ts` o `.test.tsx`
  · **Verifica:** esos dos comandos, tras construir.
- **C15** · Dado la rama construida · Cuando se corren
  `grep -rlF --exclude-dir=node_modules --exclude-dir=.next --include=*.ts --include=*.tsx "Ya publicaste una versión este mes." apps/dashboard`,
  `grep -rlF --exclude-dir=node_modules --exclude-dir=.next --include=*.ts --include=*.tsx "El borrador tiene un error de formato." apps/dashboard`
  y `grep -rnF --exclude-dir=node_modules --exclude-dir=.next --include=*.ts --include=*.tsx "El borrador no es un JSON válido." apps/dashboard`
  · Entonces cada uno de los dos primeros imprime `apps/dashboard/lib/radar/parametros.ts` y, aparte de ese, solo archivos
  `.test.ts` o `.test.tsx`; y el tercero no imprime nada · **Verifica:** esos tres comandos, tras construir.
- **C16** · Dado la rama construida · Cuando corre Vitest en `apps/dashboard` · Entonces pasan sin cambios en sus
  afirmaciones C19 de `acciones.test.ts` (publica por la RPC con `motivo` y `emergencia`), C18 de
  `formulario-parametros.test.tsx` (Regla D: «Publicando…», `Loader2`, campos deshabilitados), C10–C13 de
  `apps/dashboard/lib/radar/parametros.test.ts`, C14–C16 de `apps/dashboard/app/radar/parametros/page.test.tsx` y el caso
  `nueva_version_parametros` de `apps/dashboard/app/radar/integracion.test.tsx`; y
  `git diff -U0 origin/dev...HEAD -- apps/dashboard/components/radar/formulario-parametros.test.tsx ':(exclude).fabrica' | grep -c "^-.*Publicando…"`
  da `0` · **Verifica:** `pnpm --filter dashboard test` y ese comando, tras construir.

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** la migración nueva se aplica en `iapro-dev` cuando el PR llega a `dev` (job
  `desplegar` de `supabase-deploy.yml`) y en prd al llegar a `main` (prd aún no existe, ADR-004). No escribe filas: solo
  reemplaza la función. Desde ese momento, en `iapro-dev` (a) publicar sin motivo se rechaza y (b) la frontera del mes se
  corre 3 o 4 horas (medianoche de Chile, no de UTC): una versión publicada entre las 21:00 y las 23:59 del último día del
  mes en Chile cuenta para ese mes. La versión 1 que carga la `0023` de RF-20 queda con `creado_en` del despliegue: ese
  mes de Chile Sergio solo publica otra marcando Emergencia (lo mismo que avisa `01-spec-RF-20.md` §6). Una vez en `dev`
  no se edita: un error se arregla con otra migración. Ningún test toca un proyecto remoto (RT-08).
- **Riesgo de seguridad:** un `create or replace` que pierda `security definer`, `search_path = ''` o `es_dueno()` dejaría
  a un lector cambiar el riesgo del radar: lo cubren C1 y C7 (y C8 de `0022_radar_parametros.test.sql`, que sigue).
- **Nivel esperado: alto** — `supabase/migrations/**` (skill `plataforma-datos` §revisor-riesgo y `riesgo.reglas_proyecto`).
  La pantalla, `lib/` y los tests son bajos; nada lo baja. Lo subiría a bloqueante editar `0022_radar_parametros.sql` o
  cualquier migración 0001–0022.
- **Choque con una skill, sin bloqueo:** la skill `reglas-proyecto` §Mensajes pide el canónico ante un error de Supabase;
  §4.6 RF-36 · P3 fija un texto propio para el rechazo `una_vez_al_mes`. No es un error de red ni de configuración sino un
  rechazo de una regla con texto fijado por la Spec, y la Spec manda sobre la skill: todo otro error sigue con el canónico
  (C9) y el texto nunca expone el código ni el texto de Postgres.
- **S1 · Número `0030`:** RF-20 toma `0023`, RF-26 `0024`, RF-24 y RF-29 se anotaron los dos `0025` y RF-28 supone `0029`
  (`01-spec-RF-28.md` S1). `scripts/producto/supabase-validar.mjs` exige numeración correlativa sin huecos: si al construir
  el bloque 6 el siguiente libre es otro, el constructor usa ese número en la migración y en su pgTAP, y lo anota en su
  informe y en los pendientes del PR (mismo precedente que `01-spec-RF-24.md` S1 y `01-spec-RF-28.md` S1).
- **S2 · `required` en «Motivo»:** §4.6 P6 exige el motivo siempre y lo describe como «una línea»; el campo ya es un
  `<input type="text">`. `required` hace que el navegador no envíe el formulario con el motivo vacío y muestre su propio
  aviso, sin texto nuevo; la base igual rechaza (C5) y, si llega vacío, la acción muestra el canónico (C9 c).
- **S3 · Qué es «error de formato»:** todo borrador que `leerBorrador` rechaza (texto que no es JSON, arreglo, escalar,
  `null` o vacío), porque la RPC solo acepta un objeto JSON (`0022:30-31`); es el mismo caso en que hoy el formulario decía
  «El borrador no es un JSON válido.».
- **S4 · Detección del rechazo mensual:** la acción mira el `message` del error que devuelve la RPC (contiene
  `una_vez_al_mes`), no el código `P0001`, que es el genérico de `raise exception`. Un `Error` lanzado (red caída) va al
  canónico aunque su texto diga `una_vez_al_mes` (C9 d).
- **S5 · El 0022 de pgTAP se ajusta y no se borra:** con el mes de Chile, su `pg_temp.inicio_mes()` en UTC deja a A de C5–C7
  en el mes anterior de Chile y C5 dejaría de rechazar; basta cambiar esa función (y los textos «UTC») para que sus 34
  afirmaciones digan lo mismo con la regla nueva.
- **S6 · El pgTAP lo escribe el constructor:** el candado del probador no abre `supabase/tests/` (precedente
  `01-spec-RF-20.md` S7). El probador escribe los Vitest de C8–C13.
- **S7 · Los textos viven en `lib/radar/parametros.ts`:** `acciones.ts` lleva `'use server'` y solo puede exportar funciones
  asíncronas; el formulario (`'use client'`) y la acción ya importan de `lib/radar/parametros.ts`.

## 7. Preguntas abiertas
- P1 · ¿Quieres un texto propio cuando falta el motivo (por ejemplo «Escribe el motivo de esta versión.») en vez del aviso
  del navegador que da `required`? · **Bloquea:** no · **Se resuelve con:** Spec §4.6 RF-36 · P3 y P6 (fijan dos textos y
  que el motivo es obligatorio, no un texto para el motivo vacío); mientras, S2.

## 8. Fuera de la Spec
- Cuántas emergencias caben en un mes: la Spec no pone tope; la RPC acepta toda emergencia con motivo.
- Publicar una versión idéntica a la vigente: la Spec no lo prohíbe; el diff muestra «Sin cambios frente a la vigente.» y
  la RPC la acepta (gasta el cambio del mes).
- «Nunca después de una pérdida» (Spec §1.5 regla 9) sigue sin regla ejecutable: la RPC no lo comprueba.
- Que la base rechace un motivo con saltos de línea: §4.6 P6 dice «una línea» para el campo, no una regla de la base; el
  `<input type="text">` no admite saltos.
