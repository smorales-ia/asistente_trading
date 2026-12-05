# Spec · bloque 9/9 · integración (tarea 7)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «INT-1 · C1». -->

- **Bloque:** 9/9 · **RF:** INT-1 · **Base:** no

---

<!-- 01-spec-INT-1.md -->
# Spec · tarea 7 · INT-1 · Integración de la Tanda 1 (backtest y consola IF-01)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 9 «integración»)

## Qué la destrabó (27-nov-2026, al desbloquear #7; no fue decisión de producto)
Esta spec estuvo bloqueada por alcance sin dueño: que la pantalla Datos lea `data/manifest.json` del bucket `datos-mercado`
con la sesión de un `dueno` o `lector` lo excluían RF-17 (§3 NO, «→ RF-18») y RF-18 (§3 SÍ «sin políticas para
`authenticated` ni `anon`» y su C27), y además RF-17 bajaba `manifest.json` mientras RF-18 subía `data/manifest.json`.
La Spec ya decide: la pantalla Datos muestra el manifiesto «subido a Storage» (§8.2) y `authenticated` lee si es `dueno` o
`lector` (§6.1). INT-1 no lo podía arreglar sin tocar los tests de los bloques 7 y 8 (referencia §Tanda: los tests de
bloques anteriores no se tocan). Se destrabó en la fase specs, reescribiendo dos specs hermanas:
1. `01-spec-RF-18.md`: la migración del bucket `datos-mercado` agrega **una** política `select` en `storage.objects` para
   `authenticated`, con `bucket_id = 'datos-mercado'`, `name = 'data/manifest.json'` y `es_lector()` (el patrón del bucket
   `backtests` de RF-12 C17). Sin políticas de escritura. C27 queda así: como `dueno`, la cuenta del objeto
   `data/manifest.json` da 1; un objeto `data/raw/x.csv` da 0; un usuario sin fila y `anon` dan 0.
2. `01-spec-RF-17.md`: `RUTA_MANIFIESTO = 'data/manifest.json'`; C10 y C19 bajan ese objeto.
Con eso esta spec quedó `Estado: LISTA` (C5 (c) y C12 ya lo suponían).

## 1. Objetivo
Probar juntas las piezas que los bloques 1 a 8 construyeron por separado y agregar solo lo mínimo para que calcen: en la
consola IF-01, un menú entre las pantallas y la exigencia de sesión en todo `/backtest`; en la CLI, que el despachador
conozca todas las órdenes que invoca la corrida. Después se recorre el dato principal de punta a punta: pre-registro
firmado → corridas clasificadas → combinación decidida → resumen «Puerta 1». Es para Sergio (`dueno`) y un `lector`, que
leen la consola, y para la corrida automática de Actions, que escribe en `iapro-dev`.

## 2. Contexto (fuentes)
- Spec §3.4 fila 9 («integración», INT-1) · §3.2 (las cinco pantallas, sus rutas, ruta base `/backtest`, «Solo lectura»:
  la firma y la decisión las escribe `backtest-corrida.yml` por RPC) · §8.2 (filas Corridas, Detalle, Estrategias y
  combinaciones, Pre-registro, Datos) · §8.1 (Server Components, mensaje canónico, sin Radix) · §8.3 fila «Entrar».
- Spec §3.3 RF-02, RF-03, RF-04, RF-10, RF-11, RF-12, RF-13, RF-15, RF-16, RF-17, RF-18 («Listo cuando» de cada una) ·
  §5.5 RN-30 (Puerta 1) · §6.1 (`es_dueno()`, `es_lector()`; escribe solo el service role o una RPC) · §6.2
  (`preregistros`, `criterios`, `backtests`, `combinaciones`) · §6.4 (`firmar_preregistro`, `decidir_combinacion`) · §7.1
  (bucket `datos-mercado/` «con el mismo manifiesto») · §10 RNF-03, RNF-04 · §11 RT-08.
- Issue #7 §Respuestas (issue.md:23-28): la firma es el merge y la hace `backtest-corrida.yml`; la decisión por
  combinación la aplica el workflow y la pantalla es de solo lectura; la corrida abre el issue «Puerta 1»; «el supuesto
  más conservador… en los pendientes del PR».
- Lo que las specs de la tanda dejan a INT-1 (Grep `INT-1` en las specs de la tanda, 27-nov-2026), todo en §3 SÍ:
  - `01-spec-RF-15.md` §3 NO: el menú entre las pantallas (clase «navegación») y `exigirSesion()` para las páginas de
    RF-16 y RF-17 con `apps/dashboard/app/backtest/layout.tsx`.
  - `01-spec-RF-16.md` §3 NO: la redirección sin sesión en `/backtest/combinaciones` y el menú; P4: que
    `decision.json` y el resumen «Puerta 1» digan lo mismo.
  - `01-spec-RF-17.md` §3 NO y S1: la redirección sin sesión de Pre-registro y Datos y las pruebas de navegación y
    permisos por rol; P3: que el manifiesto de RF-03 se lea en la pantalla.
  - `01-spec-RF-04.md` S3: «INT-1 prueba que calzan» `session_close_utc` de RF-02 y el horario de RF-04; su línea 257:
    el despachador con todas las órdenes.
  - `01-spec-RF-13.md` §2 y C19: la prueba de punta a punta del informe con las funciones reales y el despachador.
  - `01-spec-RF-03.md` §2: INT-1 C11 (`descargar`, `verificar-datos`) y C13 (escritor del manifiesto).
  - `01-spec-RF-02.md` P6: probar que `fuente_datos` de `instruments.yaml` coincide con el catálogo de RF-03.
  - `01-spec-RF-11.md` §3 NO: traducir `agrupado` a `null` al subir. Ya lo trae `01-spec-RF-12.md` C9, y RF-12 C2 (c)
    y C8 aceptan la curva `equity.svg` de la matriz: INT-1 no cambia `subir.ts`, lo prueba con la salida real (C8, S3).
- Premisa medida (FA-48, 27-nov-2026): `apps/`, `packages/` y `.github/workflows/backtest-corrida.yml` no existen en la
  rama (Glob de `{apps,packages}/**/package.json` vacío); `supabase/migrations/` trae `0001_base.sql` y `0002_backtest.sql`
  y `supabase/tests/` sus dos pgTAP. `es_lector()` de `0001_base.sql:38-49` es verdadero para `rol in ('dueno','lector')`.
  Ninguna spec de la tanda crea `apps/dashboard/app/backtest/layout.tsx`. Nada de INT-1 está hecho.
- Skills `spec-factory` §Tanda (cuatro clases), `stack-app` (§Pantalla y servidor, §Tests), `plataforma-datos` (RLS,
  RPC, pgTAP en base local, mocks), `reglas-proyecto` (cero lógica de negocio en la UI, mensaje canónico).
- Mapa: RF-01…RF-18 sin ⚠. Sin adjuntos.

## 3. Alcance
**SÍ**
- Layout de `/backtest` (Server Component): llama `exigirSesion()` de RF-15 antes de pintar y pinta un menú con las cuatro
  pantallas de nivel superior de Spec §3.2: Corridas, Estrategias y combinaciones, Pre-registro y Datos. El Detalle se abre
  desde sus enlaces.
- Que el error de orden desconocida de la CLI de `packages/backtest` nombre todas las órdenes (C11), si al llegar al
  bloque 9 no lo hace.
- Tests de integración de las cuatro clases (§5): pantallas con el cliente de Supabase simulado; la cadena de la CLI con
  `fetch` simulado (matriz → `subir`; `decidir` → resumen «Puerta 1»; salida → `informe`; config → horario y catálogo de
  fuentes); un pgTAP que recorre los permisos y los estados en la base local.

**NO**
- Rehacer un bloque o cambiar un criterio de otra spec; tocar los tests de los bloques 1 a 8.
- Cambiar `packages/backtest/src/subir.ts`: la curva `equity.svg` y `agrupado` → `null` ya están en RF-12 (C2, C8, C9).
- La política de lectura del bucket `datos-mercado` y la ruta del manifiesto (ya van en las specs de RF-18 y RF-17,
  §Qué la destrabó).
- Cualquier migración nueva: INT-1 no cambia el esquema.
- Escrituras desde `apps/dashboard` (Spec §3.2 «Solo lectura»), cerrar sesión, una página `/` o un menú de IF-02.
- Poner `exigirSesion()` dentro de las páginas de RF-16 y RF-17 (la exige el layout, S1).
- `.github/workflows/backtest-corrida.yml`: está bajo candado y la llave no lo abre (`01-spec-RF-18.md` §3 NO y S1). Va
  como pendiente del PR.
- Correr la matriz, `subir`, `decidir`, `informe` o `corrida` con variables reales desde la nube o desde un test (RT-08,
  RT-12, DE-12).
- Los fixtures reales de RF-01 y RF-14 y quién corre `pnpm backtest fixtures` (`01-spec-RF-14.md` P1; P3 aquí).
- Probar que la corrida `veto` con y sin veto difiere (`01-spec-RF-07.md` P7): exige correr la matriz con velas y
  eventos, no es unión de contratos.
- La reducción del 50 % del viernes (RN-12, Fase 3; `01-spec-RF-07.md` §6): nadie la construye en la Tanda 1.
- Dependencias nuevas.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/app/backtest/layout.tsx` | crear | `exigirSesion()` y `<NavegacionBacktest />` sobre `children` |
| `apps/dashboard/components/backtest/navegacion-backtest.tsx` | crear | menú de la consola (sin estado ni eventos) |
| `apps/dashboard/app/backtest/integracion.test.tsx` | crear | C1, C2, C4, C6, C9 |
| `apps/dashboard/lib/backtest/integracion-datos.test.ts` | crear | C12, C13 |
| `packages/backtest/src/cli.ts` | modificar | solo si hace falta para C11: el error de orden desconocida lista las órdenes |
| `packages/backtest/src/integracion.test.ts` | crear | C8, C10, C11, C14, C15, C16 |
| `supabase/tests/integracion_backtest.test.sql` | crear | C5, C7 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Convenciones de los tests de `apps/dashboard`: las de `01-spec-RF-15.md` §5. Están simulados
`@supabase/ssr`, `next/headers` y `next/navigation`: `redirect(r)` lanza `Error("NEXT_REDIRECT:" + r)`.
`globalThis.fetch` lanza «red prohibida en tests» y las variables de entorno son las de prueba. Las páginas se pintan
dentro del layout con `renderToStaticMarkup(await Layout({ children: await Page(props) }))`. Convenciones de los tests de
`packages/backtest`: las de `01-spec-RF-18.md` §5: `fetch` inyectado, `globalThis.fetch` que lanza «red prohibida en
tests», `SUPABASE_URL = "https://ejemplo.invalid"`, `SUPABASE_SECRET_KEY = "clave-de-prueba-123"` y la raíz del paquete
es una carpeta temporal con `config/` (copia de `packages/backtest/config/`), `data/` y `results/`. Todos los datos son
inventados. «Mensaje canónico» = «No pudimos completar la acción. Intenta nuevamente en unos segundos.»

*Navegación*
- **C1** · Dado un usuario con sesión (`auth.getUser()` responde `{ id: "00000000-0000-4000-8000-0000000000aa" }`) · Cuando se pinta el layout de `/backtest` con un hijo `<p>contenido</p>` · Entonces el HTML trae un `<nav aria-label="Consola de Backtest">` con exactamente 4 enlaces, en este orden: «Corridas» `href="/backtest"`, «Estrategias y combinaciones» `href="/backtest/combinaciones"`, «Pre-registro» `href="/backtest/preregistro"` y «Datos» `href="/backtest/datos"`; después trae `<p>contenido</p>`. Une la ruta de RF-15 (Corridas, C5) con las de RF-16 C20 y RF-17 C16 · **Integración:** navegación
  · **Verifica:** `apps/dashboard/app/backtest/integracion.test.tsx` › «C1 · menú con las cuatro pantallas de la consola»
- **C2** · Dado la página de combinaciones (RF-16) con los «datos de ejemplo» de `01-spec-RF-16.md` §5 · Cuando se toma el `href` de la corrida `prueba-e1-spx-1d-be_1r`, se saca el segmento que sigue a `/backtest/corridas/` con `decodeURIComponent` y se pinta la página de Detalle (RF-15) con ese `codigo` en `params`, con la consulta de `backtests` que responde esa corrida · Entonces el `<h1>` del Detalle dice `prueba-e1-spx-1d-be_1r` y el HTML trae el enlace «Volver a Corridas» con `href="/backtest"`. Une RF-16 C20 con RF-15 C14 · **Integración:** navegación
  · **Verifica:** `apps/dashboard/app/backtest/integracion.test.tsx` › «C2 · de combinaciones al detalle de una corrida»
- **C3** · Dado el repo con dependencias (`test -d node_modules || pnpm install --frozen-lockfile`) y sin variables de Supabase · Cuando se ejecuta `pnpm --filter dashboard build` · Entonces sale con código 0 y su salida nombra las rutas `/backtest`, `/backtest/corridas/[codigo]`, `/backtest/summary.csv`, `/backtest/combinaciones`, `/backtest/preregistro`, `/backtest/datos`, `/entrar` y `/auth/confirmar`. Así, los archivos compartidos de `apps/dashboard` que crean RF-15, RF-16 y RF-17 existen una sola vez y compilan juntos con el layout · **Integración:** navegación
  · **Verifica:** el comando citado (corre en la nube o en el CI)

*Permisos*
- **C4** · Dado `auth.getUser()` que responde `{ data: { user: null } }` · Cuando se pinta el layout con cada una de las páginas Estrategias y combinaciones (RF-16), Pre-registro y Datos (RF-17) como hijo · Entonces cada uno de los tres casos lanza `NEXT_REDIRECT:/entrar` y `renderToStaticMarkup` no devuelve HTML (ningún dato que la página haya leído llega a la respuesta). Spec RF-15: «sin sesión redirige a `/entrar`», para la ruta base `/backtest` de §3.2. Une RF-15 C1 con las páginas de RF-16 y RF-17 (S1) · **Integración:** permisos
  · **Verifica:** `apps/dashboard/app/backtest/integracion.test.tsx` › «C4 · sin sesión, toda la consola redirige a /entrar»
- **C5** · Dado la base local con todas las migraciones de la tanda y, dentro de una transacción con `rollback`: una fila vigente en `criterios`, un pre-registro vigente firmado, una corrida en `backtests` de `E1`-`spx`-`1d` con `periodo` `prueba`, una fila en `combinaciones` creada con `decidir_combinacion` como `service_role`, un objeto `backtests` / `<codigo>/trades.csv`, dos objetos `datos-mercado` (`data/manifest.json` y `data/raw/x.csv`) en `storage.objects`, y tres usuarios de prueba en `auth.users` (uno con fila `usuarios.rol = 'dueno'`, uno con `'lector'` y uno sin fila) · Cuando el pgTAP consulta como cada uno (`set local role authenticated` con su `sub` en `request.jwt.claims`) y como `anon` · Entonces:
  - (a) como `dueno` y como `lector`, `select count(*)` da 1 en `preregistros`, `criterios`, `backtests`, `combinaciones` y `combinaciones_historial`, da 1 en `storage.objects` con `bucket_id = 'backtests'`, da 1 con `bucket_id = 'datos-mercado' and name = 'data/manifest.json'` y da 0 con `name = 'data/raw/x.csv'`;
  - (b) como el usuario sin fila, todas esas cuentas dan 0;
  - (c) como `anon`, el `select` de `preregistros`, `criterios`, `backtests`, `combinaciones` y `combinaciones_historial` falla con `42501`, y las dos cuentas de `storage.objects` dan 0;
  - (d) como `lector` y como `dueno`, fallan con `42501`: `select public.decidir_combinacion('E1','spx','1d','activa','x')`, `select public.firmar_preregistro(<id del pre-registro>, 'x', 'prereg-2026-11-27')` y un `insert` en `backtests`.

  Une RF-02 C18 y C20, RF-11 C12 (d), RF-12 C17, RF-16 C14, C15 y C19, y RF-18 C27 (§Qué la destrabó). Spec §6.1: los dos roles leen lo mismo y ninguno escribe · **Integración:** permisos
  · **Verifica:** `supabase/tests/integracion_backtest.test.sql` › «C5 · dueno y lector leen; sin fila, anon y escrituras rechazadas» (`pnpm supabase test db`, base local)
- **C6** · Dado el código de IF-01 · Cuando se revisa · Entonces los dos `grep` salen sin salida (código 1). Primero, `grep -rnE --exclude-dir=.fabrica --exclude='*.test.*' "\.(rpc|insert|update|upsert|delete|upload|remove)\(|es_dueno|['\"]dueno['\"]" apps/dashboard/app apps/dashboard/components apps/dashboard/lib`: ninguna escritura y ninguna rama por rol, porque los dos roles ven lo mismo y RLS decide. Segundo, `grep -nE "\"use client\"|'use client'" apps/dashboard/app/backtest/layout.tsx apps/dashboard/components/backtest/navegacion-backtest.tsx`. Además, pintadas dentro del layout con los datos de ejemplo de sus specs (RF-16 §5, RF-17 C4 y C13), Combinaciones, Pre-registro y Datos no traen ningún `<button`, y Corridas trae exactamente uno, el «Filtrar» de RF-15 C26. Spec §3.2 «Solo lectura» · **Integración:** permisos
  · **Verifica:** los dos `grep` citados · y `apps/dashboard/app/backtest/integracion.test.tsx` › «C6 · la consola entera es de solo lectura»

*Estados*
- **C7** · Dado la base local con todas las migraciones y una transacción con `rollback`, como `service_role` · Cuando el pgTAP hace, en orden: (1) insertar `criterios` versión 1 vigente con `contenido` = `criteria.yaml` en JSON (el mismo que usa el pgTAP de RF-11 C13); (2) insertar un pre-registro vigente sin firmar; (3) `firmar_preregistro(id, 'usuario-de-prueba', 'prereg-2026-11-27')`; (4) llamarla otra vez; (5) insertar en `backtests` tres corridas de `E1`-`spx`-`1d` (`diseno`, `robustez`, `prueba`) con ese `preregistro_id` y sin `clasificacion`; (6) poner `oos_corrido = true`; (7) `decidir_combinacion('E1','spx','1d','activa','motivo de prueba')`; (8) `decidir_combinacion('E1','spx','1d','descartada','otro motivo')` · Entonces:
  - tras (3), la fila tiene `firmado_en` no nulo, `firmado_por = 'usuario-de-prueba'` y `tag_git = 'prereg-2026-11-27'`;
  - (4) falla con `P0001` y `firmado_en` y `firmado_por` no cambian;
  - tras (5), cada corrida tiene `clasificacion` en (`aprobada`, `descartada`), `motivo` no nulo y `criterios_version = 1`, puestos por el trigger;
  - tras (7), `combinaciones` tiene 1 fila `activa` con `decidido_por = 'criterios pre-registrados'` y `backtests_ids` con los 3 `id`;
  - tras (8), esa fila queda `descartada` con `motivo = 'otro motivo'` y `combinaciones_historial` tiene 2 filas, `activa` y luego `descartada`.

  Une RF-02 C19 y C20, RF-11 C13 y C14, y RF-16 C17 y C18. Es el recorrido del dato de su primer estado al último, con el historial como auditoría de cada decisión · **Integración:** estados
  · **Verifica:** `supabase/tests/integracion_backtest.test.sql` › «C7 · pre-registro → corridas clasificadas → combinación decidida con historial»
- **C8** · Dado `results/` escrito por la función de salida de RF-10 (`packages/backtest/src/matriz/salida.ts`, C15) para dos corridas inventadas, `base-e1-spx-1d-base` (`activo_id` `spx`, `timeframe` `1d`) y `gestion-e1-agrupado-agrupado-be_1r` (`activo_id` y `timeframe` `agrupado`), y el `fetch` doble con las respuestas por defecto de `01-spec-RF-12.md` §5 · Cuando se ejecuta `subir` (RF-12) con cada `run_id` · Entonces:
  - los dos salen con código 0;
  - cada uno hace un POST a `https://ejemplo.invalid/storage/v1/object/backtests/<run_id>/equity.svg` con `Content-Type: image/svg+xml` y otro a `…/backtests/<run_id>/trades.csv`;
  - el cuerpo del POST a `backtests` de la corrida agrupada trae `activo_id: null`, `timeframe: null`, `codigo: "gestion-e1-agrupado-agrupado-be_1r"` y `curva_url` que termina en `/backtests/gestion-e1-agrupado-agrupado-be_1r/equity.svg`;
  - el de la otra trae `activo_id: "spx"` y `timeframe: "1d"`.

  Une RF-10 C15 con RF-12 C2 (c), C8 y C9 (S3) · **Integración:** estados
  · **Verifica:** `packages/backtest/src/integracion.test.ts` › «C8 · subir acepta la salida real de la matriz»
- **C9** · Dado la URL que deja `subir` para una curva de la matriz, `https://ejemplo.invalid/storage/v1/object/authenticated/backtests/gestion-e1-agrupado-agrupado-be_1r/equity.svg`, y la página de Detalle (RF-15) con esa corrida (`activo_id` y `timeframe` `null`) · Cuando se pinta · Entonces se pide `createSignedUrl("gestion-e1-agrupado-agrupado-be_1r/equity.svg", 300)`; el HTML trae el `<img>` de la curva con la URL firmada; y Activo y Timeframe muestran «—». Une C8 con RF-15 C16 y C19 · **Integración:** estados
  · **Verifica:** `apps/dashboard/app/backtest/integracion.test.tsx` › «C9 · el detalle muestra la curva que sube subir»
- **C14** · Dado `packages/backtest/config/instruments.yaml` real, leído con el lector de RF-02 (`packages/backtest/src/config.ts`), y su entrada `xauusd` · Cuando se pide a `packages/backtest/src/velas/horario.ts` (RF-04) el cierre de sesión UTC de `xauusd` para 2026-01-15 y para 2026-07-15 · Entonces devuelve `2026-01-15T22:00:00Z` y `2026-07-15T21:00:00Z`. Spec RF-04 «Listo cuando». Une RF-02 C8 (g) con RF-04 C1 (`01-spec-RF-04.md` S3: «INT-1 prueba que calzan») · **Integración:** estados
  · **Verifica:** `packages/backtest/src/integracion.test.ts` › «C14 · instruments.yaml real y horario de velas calzan»
- **C15** · Dado `packages/backtest/config/instruments.yaml` real (lector de RF-02) y el catálogo que exporta `packages/backtest/src/datos/fuentes.ts` (RF-03) · Cuando se recorre cada entrada `{fuente, simbolo, timeframe}` de `fuente_datos` de los 9 activos · Entonces cada una existe en el catálogo con la misma fuente, el mismo símbolo y el mismo timeframe, y ninguna fuente es `stooq`. Une RF-02 C8 (i) con RF-03 C1 (`01-spec-RF-02.md` P6) · **Integración:** estados
  · **Verifica:** `packages/backtest/src/integracion.test.ts` › «C15 · fuente_datos de instruments.yaml existe en el catálogo de RF-03»

*Documentos (issue «Puerta 1», informe y manifiesto)*
- **C10** · Dado el «caso activa» de `01-spec-RF-16.md` §5 en el GET de `backtests`, el pre-registro vigente con `oos_corrido: true`, y un `fetch` doble que hace de base mínima: guarda el cuerpo de cada POST a `/rest/v1/rpc/decidir_combinacion` como fila de `combinaciones` (`estrategia` → `estrategia_id`, `activo` → `activo_id`, `timeframe`, `decision`, `motivo`) y la devuelve en el GET de `combinaciones` de RF-18 C18. Además hay `results/informe-e1.md` en disco y `GITHUB_SERVER_URL=https://github.example`, `GITHUB_REPOSITORY=org/repo` y `GITHUB_RUN_ID=123` · Cuando se ejecuta `decidir` (RF-16, `packages/backtest/src/decision/aplicar.ts`) y después el escritor del resumen «Puerta 1» (RF-18, `packages/backtest/src/corrida/puerta1.ts`) con la mención `usuario-de-prueba` · Entonces:
  - `results/decision.json` trae `puerta1: false` y `estrategias` = `[{ "estrategia_id": "E1", "activos_activos": ["spx"] }]`;
  - `results/puerta1.md` trae `@usuario-de-prueba`; bajo `### E1`, «Activos con al menos una combinación activa: 1 de 5», la misma cifra que el largo de `activos_activos` de E1; una fila `E1` · `spx` · `1d` · `activa` con el motivo de RF-16 C1; e `informe-e1.md`;
  - ni `puerta1.md` ni la salida contienen `clave-de-prueba-123` ni `https://ejemplo.invalid`;
  - no se llama ningún servicio real: el issue lo crea el workflow con `gh` (RF-18 C24), que aquí no corre.

  Une RF-16 C1 y C11 con RF-18 C18 y RF-13 (nombre `informe-e<n>.md`). El correo del magic link ya lo prueba RF-15 C21 con Auth simulado, y la tanda no envía correos por n8n (Spec §9; n8n llega con la Tanda 2) · **Integración:** documentos
  · **Verifica:** `packages/backtest/src/integracion.test.ts` › «C10 · decisión y resumen Puerta 1 dicen lo mismo»
- **C11** · Dado la CLI de `packages/backtest`, un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` y la raíz temporal sin `data/` ni `results/` · Cuando se llama su despachador con `["orden-inexistente"]` y, una a una, con `["prereg"]`, `["descargar"]`, `["verificar-datos"]`, `["velas"]`, `["correr"]`, `["subir"]`, `["informe"]`, `["decidir"]` y `["corrida"]` · Entonces `["orden-inexistente"]` sale con código 1 y su error contiene «orden desconocida» y cada una de esas nueve órdenes; y en ninguna de las otras nueve llamadas la salida o el error contienen «orden desconocida» (cada una responde con su propia validación, sin red: `globalThis.fetch` nunca se llama). Une RF-18 C10 y S5 con las órdenes de RF-02, RF-03, RF-04, RF-10, RF-12, RF-13, RF-16 y RF-18 C21 · **Integración:** documentos
  · **Verifica:** `packages/backtest/src/integracion.test.ts` › «C11 · la CLI conoce todas las órdenes de la corrida»
- **C12** · Dado el lector de RF-17 y el paso de datos de RF-18 · Cuando se buscan las rutas del manifiesto · Entonces `grep -c "data/manifest.json" apps/dashboard/lib/backtest/manifiesto.ts` da ≥ 1 y `grep -c "data/manifest.json" packages/backtest/src/corrida/datos-mercado.ts` da ≥ 1; y `cargarManifiesto` con un doble anota exactamente `storage.from('datos-mercado')` y `download('data/manifest.json')`, el mismo objeto al que RF-18 C15 sube el manifiesto (`…/storage/v1/object/datos-mercado/data/manifest.json`). Une RF-17 C10 con RF-18 C14 y C15 (§Qué la destrabó) · **Integración:** documentos
  · **Verifica:** los dos `grep` citados · y `apps/dashboard/lib/backtest/integracion-datos.test.ts` › «C12 · la pantalla Datos baja el manifiesto que sube la corrida»
- **C13** · Dado un manifiesto de 2 entradas inventadas escrito con `escribirManifiesto` de RF-03 (`packages/backtest/src/datos/manifiesto.ts`, C9) en una carpeta temporal · Cuando su texto se entrega como `Blob` a `cargarManifiesto` (RF-17) y se pinta `DatosVista` con el resultado · Entonces el resultado es `{ estado: 'ok' }` con las 2 entradas en el orden del archivo, y la tabla trae 2 filas con sus `path` y `sha256`. Une RF-03 C9 con RF-17 C10 y C13 (`01-spec-RF-17.md` P3) · **Integración:** documentos
  · **Verifica:** `apps/dashboard/lib/backtest/integracion-datos.test.ts` › «C13 · el manifiesto de RF-03 se lee en la pantalla Datos»
- **C16** · Dado `results/` escrito por la función de salida de RF-10 (`packages/backtest/src/matriz/salida.ts`) con una corrida `diseno` inventada de cada estrategia (`base-e1-spx-1d-base`, `base-e2-spx-1d-base`, `base-e3-spx-1d-base`) · Cuando se llama el despachador de la CLI con `["informe","--solo-archivo"]`, sin dobles de `agrupar` ni de `pfPorCombinacion` · Entonces sale con código 0, existen `results/informe-e1.md`, `results/informe-e2.md` y `results/informe-e3.md`, cada uno no vacío, y `globalThis.fetch` no se llamó. Une RF-10 C15 con RF-13 C14 y C19 (`01-spec-RF-13.md`: «la prueba de punta a punta con las funciones reales y el despachador es de INT-1») · **Integración:** documentos
  · **Verifica:** `packages/backtest/src/integracion.test.ts` › «C16 · el informe se arma con la salida real de la matriz»

Regla D: no aplica (INT-1 no agrega mutaciones; la única de la consola es Entrar, RF-15 C23). El mensaje canónico de cada
pantalla ya lo prueban RF-15 C4 y C10, RF-16 C23 y RF-17 C8 y C14.

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** INT-1 no agrega migraciones ni cambia lo que se escribe: `subir.ts`, `decidir`,
  `informe` y `corrida` quedan como los dejan sus bloques. Lo que escribe en `iapro-dev` (`preregistros` por RPC,
  `criterios`, `backtests`, `combinaciones` por RPC, Storage `backtests` y `datos-mercado`) y en GitHub (tag e issue «Puerta
  1») lo hace `backtest-corrida.yml` tras el merge, no esta spec. Los tests usan `fetch` y el cliente de Supabase
  simulados; el pgTAP corre solo en la base local, dentro de una transacción con `rollback`. Ningún test toca `iapro-dev`,
  `iapro-qa`, prd ni n8n.
- **Riesgo de seguridad:** el layout exige sesión antes de pintar (C4); ninguna pantalla escribe (C6); dueno y lector leen
  y ninguno ejecuta las RPC ni escribe tablas (C5). La lectura de `datos-mercado` queda limitada a `data/manifest.json` y
  nunca a los datos crudos (C5 (a)). En Next.js el layout y la página se pintan en paralelo y, al navegar entre pantallas
  de `/backtest` sin recargar, el layout no se vuelve a pintar: una página puede leer con una sesión vencida. Por eso RLS
  sigue como segunda capa: sin sesión válida ninguna lectura devuelve filas (C5 (b) y (c)).
- **Nivel esperado:** bajo para los archivos de INT-1 (layout fuera de `app/api/**`, componente, `cli.ts`, tests y
  `supabase/tests/`, que no es `supabase/migrations/**`). Lo subiría a medio un Route Handler nuevo o más de 400 líneas de
  código (`frenos.limite_lineas_riesgo`), y a alto tocar `supabase/migrations/**`, `package.json` o `pnpm-lock.yaml`
  (fuera de alcance). La tanda entera es **alta** (llave, `packages/backtest/config/**`, `supabase/migrations/**`,
  `package.json`, `pnpm-lock.yaml`): nunca auto-merge.
- **S1** · La sesión se exige en `app/backtest/layout.tsx` y no en cada página. Así se cubren las tres páginas que no la
  exigen (RF-16 y RF-17) sin tocar sus archivos ni sus tests; RLS sigue como segunda capa (riesgo de seguridad) · Fuente:
  Spec §3.2 (ruta base), RF-15 «sin sesión redirige a `/entrar`»; `01-spec-RF-15.md` §3 NO; `01-spec-RF-17.md` S1;
  skill `stack-app` §Pantalla y servidor.
- **S2** · La curva de la matriz es `equity.svg` (RF-10 C15) y `subir` ya la acepta (RF-12 C2 (c) y C8): C8 lo prueba
  con la salida real, sin cambiar `subir.ts` · Fuente: `01-spec-RF-10.md` C15; `01-spec-RF-12.md` C2, C8 y C10.
- **S3** · `agrupado` de `metrics.json` se envía como `null` en `activo_id` y `timeframe`: lo fijan el esquema (RF-11 C12,
  `timeframe` admite `null`; RF-12 C16, `nulls not distinct`), `subir` (RF-12 C9) y quienes lo leen (RF-15 R3, RF-16 S10)
  · Fuente: `01-spec-RF-10.md` S3 y P7; `01-spec-RF-11.md` S8; `01-spec-RF-12.md` S3 y C9.
- **S4** · Los rótulos del menú son los nombres de pantalla de Spec §3.2 («Corridas», «Estrategias y combinaciones»,
  «Pre-registro», «Datos»). El `aria-label` «Consola de Backtest» sale del nombre de IF-01 (§3.2). Va a los pendientes
  del PR · Fuente: Spec §3.2, §8.1; issue.md:28.
- **S5** · El pgTAP (C5, C7) necesita la base local con Docker. Si la nube no la tiene, el gate lo marca «NO VERIFICABLE»
  y el auditor revisa el SQL · Fuente: skill `plataforma-datos`; referencia §Dónde se compila.
- **S6** · C5 y C12 suponen las specs de RF-18 y RF-17 ya corregidas (§Qué la destrabó) · Fuente: Spec §8.2, §6.1.
- **S7** · El texto del error de orden desconocida contiene «orden desconocida» (C11). Si `cli.ts` de RF-02 ya usa otra
  frase y lista las órdenes, el constructor ajusta solo esa frase en `cli.ts` y lo anota en su informe · Fuente:
  `01-spec-RF-04.md` línea 282 (`cli.ts` de RF-02 como despachador); `01-spec-RF-18.md` S5.
- **Lo que solo se mide en vivo:** la corrida automática en `iapro-dev` y la consola desplegada en Vercel con una sesión
  real (`01-spec-RF-15.md` S11). Lo prueba la primera corrida tras el merge y va a los pendientes del PR.

## 7. Preguntas abiertas
- P1 · ¿Se reescriben las specs de RF-18 (política `select` sobre `datos-mercado/data/manifest.json` con `es_lector()`, y su C27) y de RF-17 (ruta `data/manifest.json`) como dice «Qué la destrabó»? Resuelto el 27-nov-2026 al desbloquear #7: sí, las dos quedaron reescritas · **Bloquea:** no (resuelto) · **Se resuelve con:** Spec §8.2 fila «Datos», §6.1, §7.1; `01-spec-RF-17.md` §3 NO y C10; `01-spec-RF-18.md` §3 SÍ y C27
- P2 · RF-13 exporta `evaluarEstrategia` y RF-16 decide con su propio `decidirCombinaciones`: ¿el informe y `combinaciones` deben salir de la misma evaluación? INT-1 no lo une (sería cambiar un bloque) · **Bloquea:** no · **Se resuelve con:** Spec §3.3 RF-13 y RF-16, §5.5 RN-30; `01-spec-RF-13.md` P1
- P3 · ¿Quién corre `pnpm backtest fixtures` con datos reales y los commitea antes de la Tanda 2? Ninguna spec de la tanda lo pone en la corrida · **Bloquea:** no · **Se resuelve con:** Spec §3.3 RF-14 y RF-18, §3.5; `01-spec-RF-14.md` P1

## 8. Fuera de la Spec
- El menú de la consola: la Spec lista las pantallas (§3.2) y no dibuja un menú. Entra porque la clase «navegación» del
  bloque de integración lo pide (skill `spec-factory` §Tanda) y porque RF-15 y RF-17 lo dejaron aquí. Sus textos son los
  de §3.2.
