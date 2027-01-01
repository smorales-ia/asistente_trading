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
