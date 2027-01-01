# Spec · tarea 132 · RF-36 · IF-02 Parámetros (`/radar/parametros`) y RPC `nueva_version_parametros`

Estado: LISTA

- **Interfaz:** IF-02 (pantalla Parámetros + su RPC) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 8/10 (IF-02: señales, posiciones, journal, sistema, parámetros)

## 1. Objetivo
Sergio (rol `dueno`) publica una versión nueva de los parámetros del radar desde `/radar/parametros`: ve la vigente,
edita un borrador, ve el diff frente a la vigente y pulsa «Publicar versión». Postgres guarda la versión como fila nueva
(nunca `UPDATE` del contenido) y rechaza un segundo cambio en el mismo mes salvo emergencia con motivo (Spec §1.5 regla 9).

## 2. Contexto (fuentes)
- RF-36 (Spec §4.3): pantalla `/radar/parametros`, fila nueva en `parametros` por RPC `nueva_version_parametros()` (nunca
  `UPDATE`), con diff frente a la vigente. Listo cuando: dos cambios en el mismo mes → error `una_vez_al_mes` salvo bandera
  de emergencia con motivo.
- Spec §4.4 (ruta base `/radar`, pantalla Parámetros = RF-36, entrada con magic link en `/entrar`).
- Spec §8.3 fila «Parámetros»: zonas «Vigente vs borrador con diff; motivo» · datos `parametros` · acción «Publicar versión» (RPC).
- Spec §6.3 `parametros`: `version serial`, `contenido jsonb`, `motivo`, `vigente bool`, `creado_en`, `creado_por`; «Nunca
  `UPDATE`: fila nueva con `nueva_version_parametros()`; una por mes salvo `emergencia` con motivo (RN-43)».
- Spec §6.4: firma `nueva_version_parametros(contenido, motivo, emergencia)` → `parametros`, «Una por mes salvo emergencia».
  Precedente de «deja el anterior no vigente» en la misma tabla de §6.4: `refirmar_preregistro`
  (`supabase/migrations/0011_prueba_agrupada_y_rejuicio.sql:169`, `update … set vigente = false`).
- Spec §1.5 regla 9 (parámetros: tabla versionada, se cambian una vez al mes con el informe) y regla 10 (la base decide; la
  UI solo muestra y captura) · Spec §4.2 Flujo C («Sergio aplica cambios como fila nueva en `parametros`»).
- **RN-43 tiene ⚠ en el mapa** (dos definiciones: E5 en §5.2 y pausa mensual en §5.7). La cita «(RN-43)» de §6.3 para la
  regla mensual corresponde a la de §5.7 («la aplica Sergio como versión nueva de parámetros»); la de E5 no toca esta RF.
- Spec §8.1: Server Components, Regla D, mensaje canónico, paleta, español con tildes · RNF-07 (UTC en la base, hora de
  Chile en pantalla).
- Skills: `reglas-proyecto` (Regla D, mensaje canónico, cero lógica de negocio en la UI), `plataforma-datos` (RPC
  `security definer` con `set search_path = ''` y `es_dueno()`; `parametros` solo-agregar; pgTAP por RPC con el caso que
  rechaza; mocks del cliente), `stack-app` (sin Radix ni `asChild`; importaciones nombradas de `components/ui/`; tests
  co-ubicados).
- Specs hermanas de la tanda: `01-spec-RF-20.md` deja a esta RF «la RPC `nueva_version_parametros()` y la regla “una por
  mes”» (su NO, línea 56) y la columna de emergencia (su §8, líneas 192–193); `01-spec-RF-25.md` también le deja
  `nueva_version_parametros()` (su NO, línea 71). Las dos están en el SÍ de abajo. La tabla `parametros` y su RLS (solo
  `SELECT` para `es_lector()`; ni `authenticated` ni `service_role` hacen `UPDATE`/`DELETE`) son de RF-20 (C8, C9, C12).
- Bloques: `00-recepcion.md` pone RF-36 entero (RPC y pantalla) en el bloque 8 (su Duda 9), frente a Spec §4.5 que parte
  la RPC al bloque 1.
- Código medido (FA-48): no existe `apps/dashboard/app/radar/` ni `components/radar/` ni `lib/radar/`; no hay ninguna
  mutación desde la UI todavía. Patrones a reutilizar: `app/entrar/acciones.ts` (Server Action con `MENSAJE_ERROR`),
  `app/entrar/formulario-entrar.tsx` (Regla D con `useActionState`, toast y `Alert`), `lib/backtest/preregistro.ts` (lector
  `vigente` con `maybeSingle`), `lib/supabase/servidor.ts` (`crearClienteServidor`, `exigirSesion`), `lib/formato.ts`
  (`horaDeChile`, `SIN_DATO`). `components/ui/` no tiene `textarea`; `@base-ui/react` no está en
  `apps/dashboard/package.json` (los primitivos actuales son nativos, como `components/ui/input.tsx`).
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- Migración nueva (número: S1) que agrega `parametros.emergencia boolean not null default false` (S2) y un índice único
  parcial que admite a lo sumo una fila con `vigente = true` en `parametros`.
- Función `public.nueva_version_parametros(contenido jsonb, motivo text, emergencia boolean)` que devuelve la fila
  `public.parametros` creada; `security definer`, `set search_path = ''`; `execute` solo para `authenticated` (nunca `anon`
  ni `public`); rechaza a quien no sea `es_dueno()`.
- La RPC exige `contenido` objeto JSON (S3); con `emergencia = true` exige `motivo` no vacío (sin solo espacios).
- Regla mensual en la RPC: si ya existe en `parametros` una fila con `creado_en` dentro del mes calendario UTC en curso
  (S4) y `emergencia` no es `true`, lanza un error cuyo mensaje contiene `una_vez_al_mes` y no escribe nada.
- Al aceptar, en una transacción: la fila vigente anterior (si hay) pasa a `vigente = false` sin tocar ninguna otra columna
  (precedente `refirmar_preregistro`), y se inserta la fila nueva con `contenido`, `motivo`, `emergencia`, `vigente = true`,
  `creado_por` = id del que llama (`auth.uid()`) y `creado_en = now()`. La primera versión (sin vigente) también se acepta.
- pgTAP de la migración en `supabase/tests/`.
- Pantalla `/radar/parametros` (Server Component): exige sesión (sin sesión → `/entrar`, `exigirSesion`), lee la fila
  `vigente` de `parametros` con el cliente de la sesión (RLS) y muestra versión, fecha en hora de Chile, motivo y contenido.
- Formulario (cliente): borrador en un `textarea` que parte del contenido vigente (o `{}` si no hay), tabla de diff
  «Cambios frente a la vigente» calculada en vivo, campo «Motivo», casilla «Emergencia» y botón «Publicar versión».
- Diff de presentación (función pura en `lib/radar/`): rutas con punto de las hojas que cambian, se agregan o se quitan; los
  arreglos y escalares son hojas.
- Server Action que llama la RPC con `contenido`, `motivo` y `emergencia` y, al aceptar, revalida `/radar/parametros`.
- Regla D en «Publicar versión» («Publicando…», `Loader2`, borrador, motivo y casilla deshabilitados en vuelo); resultado por
  toast sonner y, si falla, `Alert` destructive con el mensaje canónico (también para `una_vez_al_mes`, S5).
- Componente `components/ui/textarea.tsx` (nativo, como `input.tsx`).

**NO**
- Crear la tabla `parametros`, su RLS, su política de lectura y sus permisos (→ RF-20 de esta tanda, bloque 1 · Spec §6.3);
  esta migración no edita `0012_radar_esquema.sql` ni ninguna anterior.
- Mostrar los parámetros vigentes con su versión en `/radar/sistema` (→ RF-35 de esta tanda, bloque 8 · Spec §4.3, §8.3).
- Layout, menú o navegación común de `/radar` y los enlaces entre pantallas de IF-02 (RF-36 no los pide; la navegación de la
  tanda la prueba INT-1, skill `spec-factory` §Tanda).
- Hacer cumplir «nunca después de una pérdida» (Spec §1.5 regla 9): RF-36 no lo pide y no hay dato que lo defina (§8).
- Cargar una primera versión desde `packages/backtest/config/params.yaml` o en `supabase/seed.sql` (§8).
- Ocultar o deshabilitar el botón según el rol: la RPC rechaza al lector (C8); ver P4.
- Un `if` de negocio en la UI: la regla mensual, el mes y la emergencia los decide solo la RPC (C21).
- Formulario por campo para `contenido` (se edita como texto JSON, S6); dependencias nuevas (`@base-ui/react`, editores JSON,
  librerías de diff); tipos TS generados.
- Tocar `packages/`, otras pantallas, `components/backtest/**` o `lib/backtest/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0022_radar_parametros.sql` | crear | columna `emergencia`, índice único parcial de `vigente`, `nueva_version_parametros()` y sus permisos (número: S1) |
| `supabase/tests/0022_radar_parametros.test.sql` | crear | pgTAP de C1..C9 |
| `apps/dashboard/lib/radar/parametros.ts` | crear | `cargarParametrosVigentes()`, `leerBorrador()`, `diffParametros()` |
| `apps/dashboard/lib/radar/parametros.test.ts` | crear | tests de C10..C13 |
| `apps/dashboard/app/radar/parametros/page.tsx` | crear | Server Component: sesión, lectura de la vigente, vista |
| `apps/dashboard/app/radar/parametros/page.test.tsx` | crear | tests de C14..C16 |
| `apps/dashboard/app/radar/parametros/acciones.ts` | crear | Server Action `publicarVersion()` que llama la RPC |
| `apps/dashboard/app/radar/parametros/acciones.test.ts` | crear | tests de C19 y C20 |
| `apps/dashboard/components/radar/parametros-vista.tsx` | crear | vista de la vigente + formulario |
| `apps/dashboard/components/radar/formulario-parametros.tsx` | crear | `'use client'`: borrador, diff, motivo, emergencia, Regla D |
| `apps/dashboard/components/radar/formulario-parametros.test.tsx` | crear | tests de C17 y C18 |
| `apps/dashboard/components/ui/textarea.tsx` | crear | `Textarea` nativo con el estilo de `input.tsx` (si otra RF del bloque 8 ya lo creó, se reutiliza sin cambios y esta fila no se toca) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Los pgTAP (C1..C9) corren con `pnpm supabase test db` contra la base local (migraciones + semilla), dentro
de `begin … rollback`; en la nube de la fábrica no hay Docker y quedan NO VERIFICABLE en la sesión: los mide el job `pgtap`
de `.github/workflows/supabase-test.yml` en el PR (`docs/brain/supabase.md`). Datos inventados insertados como `postgres`:
un usuario `dueno`, uno `lector` y uno sin fila en `usuarios` (correos `@ejemplo.invalid`). Notación: `INICIO_MES` =
`date_trunc('month', now() at time zone 'UTC') at time zone 'UTC'` (primer instante del mes UTC en curso). Cada criterio
parte con `parametros` vacía salvo lo que nombra su «Dado». Los tests de vitest simulan Supabase y `next/*` con `vi.mock` y
prohíben la red (`fetch` que lanza), como `app/entrar/acciones.test.ts`.

- **C1** · Dado la base con la migración aplicada · Cuando se consulta el catálogo · Entonces existe
  `public.nueva_version_parametros(jsonb, text, boolean)` con `prosecdef = true` y `proconfig` que contiene
  `search_path=""`; `has_function_privilege('authenticated', 'public.nueva_version_parametros(jsonb,text,boolean)',
  'execute')` es `true` y para `anon` es `false`; `parametros.emergencia` es `boolean`, `not null` y con valor por defecto
  `false` (`col_type_is`, `col_not_null`, `col_default_is`)
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C1 · RPC security definer, permisos y columna emergencia»
- **C2** · Dado una fila de `parametros` con `vigente = true` · Cuando `postgres` inserta otra con `vigente = true` · Entonces
  falla con `23505` y la tabla sigue con 1 fila; una segunda fila con `vigente = false` sí entra (`lives_ok`)
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C2 · a lo sumo una versión vigente»
- **C3** · Dado `parametros` vacía · Cuando el dueño (rol `authenticated`, `sub` = su id) llama
  `nueva_version_parametros('{"riesgo": {"base_pct": 1}}', 'Primera versión', false)` · Entonces devuelve una fila y
  `parametros` tiene exactamente 1 fila, con esa `version`, `vigente = true`, `contenido = '{"riesgo": {"base_pct": 1}}'`,
  `motivo = 'Primera versión'`, `emergencia = false`, `creado_por` igual al id del dueño (como texto si la columna es texto)
  y `creado_en` no nulo
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C3 · primera versión»
- **C4** · Dado una fila vigente A con `contenido = '{"riesgo": {"base_pct": 1}}'`, `motivo = 'Versión de prueba'` y
  `creado_en = INICIO_MES - interval '1 second'` (último segundo del mes anterior) · Cuando el dueño llama
  `nueva_version_parametros('{"riesgo": {"base_pct": 0.75}}', 'Ajuste del informe mensual', false)` · Entonces se crea la
  fila B con `version` mayor que la de A, `vigente = true` y ese contenido y motivo; A queda con `vigente = false` y con
  `contenido`, `motivo`, `creado_en` y `creado_por` iguales a los de antes; hay exactamente 1 fila con `vigente = true`
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C4 · nuevo mes UTC: versión nueva y la anterior deja de ser vigente»
- **C5** · Dado una fila vigente A con `creado_en = INICIO_MES` · Cuando el dueño llama
  `nueva_version_parametros('{"riesgo": {"base_pct": 0.75}}', 'Segundo cambio', false)` · Entonces lanza un error cuyo
  mensaje contiene `una_vez_al_mes` (`throws_like … '%una_vez_al_mes%'`), `parametros` sigue con 1 fila y A sigue
  `vigente = true`
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C5 · dos cambios en el mismo mes → una_vez_al_mes»
- **C6** · Dado la misma fila A de C5 · Cuando el dueño llama
  `nueva_version_parametros('{"riesgo": {"base_pct": 0.5}}', 'Cambio de horario del broker', true)` · Entonces se crea la
  fila B con `emergencia = true`, `motivo = 'Cambio de horario del broker'` y `vigente = true`, y A queda `vigente = false`
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C6 · emergencia con motivo permite el segundo cambio»
- **C7** · Dado la misma fila A de C5 · Cuando el dueño llama `nueva_version_parametros('{"riesgo": {"base_pct": 0.5}}',
  null, true)` y luego con motivo `'   '` · Entonces ambas llamadas lanzan error (`throws_ok`), `parametros` sigue con 1
  fila y A sigue `vigente = true`
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C7 · emergencia sin motivo se rechaza»
- **C8** · Dado `parametros` vacía · Cuando llaman `nueva_version_parametros('{"riesgo": {"base_pct": 1}}', 'Prueba', false)`
  el usuario `lector` (rol `authenticated`) y el usuario sin fila en `usuarios` (rol `authenticated`) · Entonces ambas
  llamadas lanzan error y `parametros` sigue vacía; con rol `anon` la llamada falla con `42501`
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C8 · solo el dueño publica»
- **C9** · Dado `parametros` vacía · Cuando el dueño llama la RPC con `contenido` `null`, luego `'[]'::jsonb` y luego
  `'"texto"'::jsonb` (motivo `'Prueba'`, `emergencia` `false`) · Entonces las tres lanzan error y `parametros` sigue vacía
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C9 · contenido que no es objeto se rechaza»
- **C10** · Dado `vigente = { riesgo: { base_pct: 1 }, portafolio: { max: 3, clusters: ['a', 'b'] }, viejo: true }` y
  `borrador = { riesgo: { base_pct: 0.75 }, portafolio: { max: 3, clusters: ['a', 'c'] }, nuevo: 'si' }` · Cuando se llama
  `diffParametros(vigente, borrador)` · Entonces devuelve, en este orden, `[{ ruta: 'nuevo', tipo: 'agrega', antes:
  undefined, despues: 'si' }, { ruta: 'portafolio.clusters', tipo: 'cambia', antes: ['a', 'b'], despues: ['a', 'c'] },
  { ruta: 'riesgo.base_pct', tipo: 'cambia', antes: 1, despues: 0.75 }, { ruta: 'viejo', tipo: 'quita', antes: true,
  despues: undefined }]` (orden alfabético de `ruta`; `portafolio.max` no aparece)
  · **Verifica:** `apps/dashboard/lib/radar/parametros.test.ts` › «C10 · diff por ruta: agrega, cambia y quita»
- **C11** · Dado dos objetos iguales con claves en distinto orden (`{ a: 1, b: { c: [1, 2] } }` y `{ b: { c: [1, 2] }, a: 1 }`)
  y, aparte, `vigente = null` con `borrador = { a: 1 }` · Cuando se llama `diffParametros` con cada par · Entonces el primero
  devuelve `[]` y el segundo `[{ ruta: 'a', tipo: 'agrega', antes: undefined, despues: 1 }]`
  · **Verifica:** `apps/dashboard/lib/radar/parametros.test.ts` › «C11 · sin cambios y sin vigente»
- **C12** · Dado los textos `'{"a": 1}'`, `'{a: 1}'`, `'[]'`, `'null'`, `'3'` y `''` · Cuando se llama `leerBorrador(texto)`
  con cada uno · Entonces el primero devuelve `{ ok: true, contenido: { a: 1 } }` y los otros cinco `{ ok: false }`
  · **Verifica:** `apps/dashboard/lib/radar/parametros.test.ts` › «C12 · el borrador debe ser un objeto JSON»
- **C13** · Dado un doble del cliente cuya consulta devuelve (a) `{ data: FILA, error: null }` con `FILA = { version: 4,
  contenido: { riesgo: { base_pct: 1 } }, motivo: 'Versión de prueba', emergencia: false, creado_en: '2026-11-27T15:30:00Z' }`,
  (b) `{ data: null, error: null }`, (c) `{ data: null, error: { message: 'x' } }` y (d) lanza · Cuando se llama
  `cargarParametrosVigentes(cliente)` · Entonces consulta `from('parametros')` con `.eq('vigente', true)` y
  `.maybeSingle()`, y devuelve (a) `{ estado: 'ok', vigente: FILA }`, (b) `{ estado: 'vacio' }`, (c) y (d)
  `{ estado: 'error' }`
  · **Verifica:** `apps/dashboard/lib/radar/parametros.test.ts` › «C13 · lectura de la versión vigente»
- **C14** · Dado `exigirSesion` simulado que lanza `NEXT_REDIRECT:/entrar` (sin sesión) · Cuando se renderiza la página de
  `app/radar/parametros/page.tsx` · Entonces la promesa se rechaza con `NEXT_REDIRECT:/entrar` y el doble no recibe ninguna
  llamada a `from('parametros')`
  · **Verifica:** `apps/dashboard/app/radar/parametros/page.test.tsx` › «C14 · sin sesión va a /entrar»
- **C15** · Dado sesión y la lectura (a) de C13 · Cuando se renderiza la página (`renderToStaticMarkup`) · Entonces el texto
  contiene «Parámetros», «Versión 4», «27-11-2026 12:30 (hora de Chile)» y «Versión de prueba»; hay un `<textarea
  name="contenido">` cuyo texto es `JSON.stringify(FILA.contenido, null, 2)` (escapado por React); hay un
  `<input name="motivo">`, un `<input type="checkbox" name="emergencia">` y un botón con el texto «Publicar versión»
  · **Verifica:** `apps/dashboard/app/radar/parametros/page.test.tsx` › «C15 · muestra la vigente y el formulario»
- **C16** · Dado sesión y (b) la lectura vacía; aparte (c) la lectura con error; aparte (d) `crearClienteServidor` que lanza
  · Cuando se renderiza la página en cada caso · Entonces (b) muestra «Todavía no hay parámetros vigentes.» y el
  `<textarea name="contenido">` con el texto `{}`; (c) y (d) muestran un `role="alert"` con «No pudimos completar la acción.
  Intenta nuevamente en unos segundos.» y ningún botón «Publicar versión»
  · **Verifica:** `apps/dashboard/app/radar/parametros/page.test.tsx` › «C16 · sin vigente y camino de error»
- **C17** · Dado la vista sin estado del formulario (`VistaFormularioParametros`) con `vigente = { riesgo: { base_pct: 1 } }`
  · Cuando se pinta con (a) borrador `'{"riesgo": {"base_pct": 0.75}}'`, (b) borrador igual a la vigente y (c) borrador
  `'{riesgo'` · Entonces (a) bajo «Cambios frente a la vigente» hay una tabla con encabezados «Campo», «Vigente» y
  «Borrador» y una fila «riesgo.base_pct» · «1» · «0.75» (valor ausente: «—»); (b) muestra «Sin cambios frente a la
  vigente.»; (c) muestra «El borrador no es un JSON válido.» y el botón «Publicar versión» tiene `disabled`
  · **Verifica:** `apps/dashboard/components/radar/formulario-parametros.test.tsx` › «C17 · diff en vivo del borrador»
- **C18** · Dado la misma vista con borrador válido · Cuando se pinta con (a) `pendiente = true`, (b) `pendiente = false` y
  (c) `estado = { estado: 'error', mensaje: <canónico> }` · Entonces (a) el botón tiene `disabled`, un `<svg>` con
  `data-icon="inline-start"` y `animate-spin` y el texto «Publicando…» (U+2026), y el `textarea` `contenido`, el `input`
  `motivo` y la casilla `emergencia` tienen `disabled`; (b) el botón dice «Publicar versión» sin `disabled` y los tres campos
  sin `disabled`; (c) hay un `role="alert"` con «No pudimos completar la acción. Intenta nuevamente en unos segundos.»; y en
  `components/radar/formulario-parametros.tsx` hay `useActionState`, al menos un `toast.success(` y un `toast.error(`, y
  `Textarea` se importa de `../ui/textarea`
  · **Verifica:** `apps/dashboard/components/radar/formulario-parametros.test.tsx` › «C18 · Regla D en Publicar versión»
- **C19** · Dado un doble del cliente cuyo `rpc` devuelve `{ data: { version: 5 }, error: null }` y un `FormData` con
  `contenido = '{"riesgo": {"base_pct": 0.75}}'`, `motivo = 'Ajuste mensual'` y sin `emergencia`; aparte, el mismo con
  `emergencia = 'on'` · Cuando se llama `publicarVersion(estadoPrevio, formData)` · Entonces `rpc` se llama una vez con
  `('nueva_version_parametros', { contenido: { riesgo: { base_pct: 0.75 } }, motivo: 'Ajuste mensual', emergencia: false })`
  (en el segundo, `emergencia: true`), devuelve `{ estado: 'publicado', version: 5 }`, `revalidatePath` se llama con
  `'/radar/parametros'`, y el doble no recibe `from(...).update`, `insert`, `upsert` ni `delete`
  · **Verifica:** `apps/dashboard/app/radar/parametros/acciones.test.ts` › «C19 · publica por la RPC»
- **C20** · Dado (a) `rpc` que devuelve `{ data: null, error: { message: 'una_vez_al_mes' } }`, (b) `rpc` que lanza,
  (c) `crearClienteServidor` que lanza por falta de configuración y (d) `contenido = '{riesgo'` · Cuando se llama
  `publicarVersion` en cada caso · Entonces los cuatro devuelven `{ estado: 'error', mensaje: 'No pudimos completar la acción.
  Intenta nuevamente en unos segundos.' }`, el resultado no contiene `una_vez_al_mes`, en (d) `rpc` no se llama, y en ningún
  caso se llama `revalidatePath`
  · **Verifica:** `apps/dashboard/app/radar/parametros/acciones.test.ts` › «C20 · camino de error con el mensaje canónico»
- **C21** · Dado la rama construida · Cuando se corre
  `grep -nE "una_vez_al_mes|emergencia *&&|getUTCMonth|getMonth|\.(update|insert|upsert|delete)\(" apps/dashboard/lib/radar/parametros.ts apps/dashboard/app/radar/parametros/page.tsx apps/dashboard/app/radar/parametros/acciones.ts apps/dashboard/components/radar/parametros-vista.tsx apps/dashboard/components/radar/formulario-parametros.tsx`
  · Entonces la salida es vacía (la UI no decide la regla mensual ni escribe directo en tablas; skill `reglas-proyecto`
  §Cero lógica de negocio en la UI)
  · **Verifica:** ese comando, tras construir (no es vitest: es texto; los archivos aún no existen).
- **C22** · Dado la migración nueva · Cuando se corren
  `grep -ciE "create (or replace )?function" supabase/migrations/0022_radar_parametros.sql`,
  `grep -ci "security definer" supabase/migrations/0022_radar_parametros.sql` y
  `grep -c "set search_path = ''" supabase/migrations/0022_radar_parametros.sql` · Entonces los tres dan el mismo número
  (al menos `1`); y `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'`
  no lista ningún archivo
  · **Verifica:** esos comandos, tras construir (si el número cambió por S1, con la ruta real).

## 6. Riesgos y supuestos
- **Riesgo · datos:** la migración se aplica en `iapro-dev` al llegar el PR a `dev` (`supabase-deploy.yml`) y en prd al
  llegar a `main` (prd no existe aún, ADR-004). Agrega una columna con valor por defecto y un índice único parcial: si al
  aplicarse ya hubiera dos filas `vigente = true`, el índice falla y la migración no entra (hoy RF-20 no siembra
  `parametros`). Una vez en `dev` no se edita: un error se corrige con otra migración. Publicar una versión desde la pantalla
  es una escritura irreversible en `iapro-dev` (no hay RPC que devuelva una versión anterior a vigente; se publica otra).
  Ningún test toca un proyecto remoto (RT-08): pgTAP en la base local o el CI, vitest con mocks.
- **Riesgo · seguridad:** una RPC sin `search_path = ''` o sin `es_dueno()` dejaría a un lector cambiar el riesgo del radar
  (C1, C8). La UI solo usa la clave `publishable` y la sesión (`crearClienteServidor`); nada de service role en
  `apps/dashboard`.
- **Nivel esperado: alto** — `supabase/migrations/**` (contrato de riesgo vía `riesgo.reglas_proyecto` y skill
  `plataforma-datos` §revisor-riesgo). Lo demás (pantalla, `lib/`, tests) es bajo; nada lo baja. La tanda ya es alta por
  el bloque 1. Lo mergea Sergio.
- **S1 · Número `0022`:** `0012`–`0017` son de RF-20, RF-25, RF-26, RF-22, RF-24 y RF-29; RF-28 espera migración en el
  bloque 5, RF-27 toma `0020` y RF-33 (vista `riesgo_abierto`, que `01-spec-RF-20.md` le deja) se construye antes en el
  bloque 8. `scripts/producto/supabase-validar.mjs` exige numeración correlativa sin huecos: si al construir el siguiente
  libre es otro, el constructor usa ese correlativo en la migración y en el pgTAP y lo anota en su informe y en los
  pendientes del PR (mismo precedente que `01-spec-RF-27.md` S10).
- **S2 · Columna `emergencia`:** §6.3 no la lista, pero nombra `emergencia` como condición de la fila y §6.4 la trae como
  argumento; `01-spec-RF-20.md` (§8) deja a esta RF resolverlo. Se guarda para que el journal de parámetros muestre qué
  versión fue de emergencia (Spec §1.5 regla 9). Ver P2.
- **S3 · `contenido` objeto:** las demás RF leen claves de la vigente (`01-spec-RF-25.md` S5: `contenido.portafolio…`;
  `01-spec-RF-23.md`: `contenido.capital.base_usd`), con la forma de `params.yaml` (un objeto). Un arreglo, un escalar o
  `null` no son parámetros.
- **S4 · «Mismo mes» = mes calendario en UTC** y cuenta toda versión del mes (normal o de emergencia): la base guarda en
  UTC (Spec §6, RNF-07) y el informe mensual se calcula por mes UTC (`refrescar_metricas()` `0 6 1 * *`, Spec §6.4). Ver P1.
- **S5 · Texto del rechazo:** la Spec fija el código `una_vez_al_mes`, no un texto para Sergio; la pantalla muestra el
  mensaje canónico (skill `reglas-proyecto` §Mensajes: error de Supabase) y nunca el código. Ver P3.
- **S6 · Borrador como texto JSON:** §8.3 dice «Vigente vs borrador con diff» sin fijar cómo se edita, y la Spec no fija las
  claves de `contenido`; un `textarea` con el JSON es lo único que no inventa un esquema. Ver P5.
- **S7 · Motivo sin emergencia:** opcional (`null` o vacío se guarda tal cual); la Spec lo exige solo con emergencia
  (RF-36, §6.3). Ver P6.
- **S8 · Textos nuevos de la pantalla** (no están en la Spec; los propone esta spec y Sergio puede cambiarlos): «Parámetros»,
  «Versión <n>», «(hora de Chile)», «Todavía no hay parámetros vigentes.», «Cambios frente a la vigente», «Campo»,
  «Vigente», «Borrador», «Sin cambios frente a la vigente.», «El borrador no es un JSON válido.», «Motivo», «Emergencia»,
  «Publicando…» y el toast de éxito «Publicaste la versión <n>.». «Publicar versión» es literal de §8.3. Ver P3.
- **S9 · Dependencia de RF-20:** la tabla `parametros` con las columnas de §6.3, `version` con secuencia y `creado_en` con
  `now()` llega en `0012_radar_esquema.sql` (bloque 1); `creado_por` es del tipo que elija ese constructor
  (`01-spec-RF-20.md` S6), y C3 lo compara como texto si hace falta.

## 7. Preguntas abiertas
- P1 · ¿«El mismo mes» se cuenta en UTC (S4) o en hora de Chile? La diferencia son 3–4 horas en el cambio de mes. ·
  **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-36 («mismo mes», sin zona) · RNF-07; mientras, S4.
- P2 · ¿Se guarda en `parametros` que una versión fue de emergencia (columna `emergencia`, S2)? · **Bloquea:** no ·
  **Se resuelve con:** Spec §6.3 (no la lista) · §6.4 (argumento `emergencia`); mientras, S2.
- P3 · ¿Quieres un texto propio cuando ya publicaste este mes (propuesta: «Ya publicaste una versión este mes. Para publicar
  otra, marca Emergencia y escribe el motivo.») en vez del mensaje canónico? ¿Te sirven los textos de S8? · **Bloquea:** no
  · **Se resuelve con:** Spec §8.1 (mensaje canónico) · §8.3 (solo fija «Publicar versión»); mientras, S5 y S8.
- P4 · ¿El lector ve el botón «Publicar versión» (la base igual lo rechaza) o se le oculta? · **Bloquea:** no · **Se resuelve
  con:** Spec §8.3 (no distingue rol) · Spec §6.1 (`es_lector()` solo lee); mientras, el botón se muestra a todos.
- P5 · ¿Editar el borrador como texto JSON (S6) te sirve, o prefieres un formulario por campo (exige fijar en la Spec las
  claves de `contenido`)? · **Bloquea:** no · **Se resuelve con:** Spec §8.3; mientras, S6.
- P6 · ¿El motivo es obligatorio también sin emergencia? · **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-36 y §6.3
  (lo piden solo con emergencia); mientras, S7.

## 8. Fuera de la Spec
- «Nunca después de una pérdida» (Spec §1.5 regla 9) no tiene regla ejecutable (¿qué pérdida, en qué plazo?) ni está en el
  «Listo cuando» de RF-36: la RPC no lo comprueba.
- La Spec no dice de dónde sale la primera versión de `parametros` (¿copia de `packages/backtest/config/params.yaml`?), y
  RF-23 y RF-25 la necesitan vigente para operar. Esta RF permite publicarla desde la pantalla; sembrarla queda fuera.
- Cuántas emergencias caben en un mes: la Spec no pone tope; la RPC acepta toda emergencia con motivo.
- Publicar una versión idéntica a la vigente: la Spec no lo prohíbe; el diff muestra «Sin cambios frente a la vigente.» y la
  RPC la acepta (gasta el cambio del mes).
