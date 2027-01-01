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
