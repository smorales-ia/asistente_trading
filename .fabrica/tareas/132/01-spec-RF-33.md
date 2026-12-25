# Spec · tarea 132 · RF-33 · IF-02 · Posiciones (`/radar/posiciones`)

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 8/10 (IF-02: señales, posiciones, journal, sistema, parámetros)

## 1. Objetivo
Sergio (rol `dueno`) y el lector ven en `/radar/posiciones` sus posiciones abiertas: precios, días, R flotante y la
última regla del guardián, más una barra de riesgo abierto contra el 3 %, el apalancamiento efectivo y el margen libre.
El riesgo abierto, el nocional y el margen los calcula Postgres en la vista `riesgo_abierto`, con el stop actual (BE aporta
0). La pantalla solo los muestra. Al cerrar en el broker, Sergio registra el cierre con «Cerré», que llama a la RPC
`cerrar_posicion` (RF-26).

## 2. Contexto (fuentes)
- **RF-33** (Spec §4.3): Posiciones (`/radar/posiciones`). Abiertas con riesgo abierto, apalancamiento efectivo, margen,
  días y última evaluación del guardián; «Cerré» por RPC. Listo cuando: «El riesgo abierto suma con el stop actual (BE
  aporta 0)». El mapa no marca ⚠ en RF-33.
- **Spec §8.3**, fila Posiciones:
  - tabla con activo, lado, entrada, stop actual, objetivo, pasos, días, R flotante, financiación acumulada en R y última
    regla del guardián;
  - barra de riesgo abierto / 3 %, apalancamiento efectivo y margen libre;
  - datos: `posiciones`, `riesgo_abierto`, `evaluaciones_guardian`;
  - acciones: «Cerré» (precio, motivo, swap, captura) · «Mover stop» (solo a favor). «Mover stop» no entra (§3 NO, P1).
- **Spec §8.3**, ejemplo 🟠: «Regla: 15 días sin tocar +1R» (texto de la regla `t15`).
- **Spec §4.4**: el widget gratuito «Advanced Chart» de TradingView con el símbolo `OANDA:<símbolo>` va en Señales y en
  Posiciones, con su atribución.
- **RN-04** (Spec §5.1): riesgo abierto con el stop actual, BE aporta 0; riesgo abierto + 1 % ≤ 3 %; margen usado ≤ 30 %
  del capital; nocional total ≤ 3×.
- **Spec §6.3**:
  - `posiciones`: estados `abierta, breakeven, reducida, cerrada`; columnas `entrada_real`, `stop_actual`, `objetivo`,
    `pasos`, `abierta_en`, `resultado_usd`; motivos `{stop, tp, be, trail, t15, t25, ema50, gap, manual}`;
  - `evaluaciones_guardian`: `posicion_id`, `dia`, `datos jsonb`, `regla`, `accion`;
  - fila «Vistas»: `riesgo_abierto` (con el stop actual).
- **Spec §6.2**: `activos` con `valor_por_paso`, `margen_pct` e `instrumento_vivo` (`supabase/migrations/0002_backtest.sql`,
  líneas 22, 26 y 28).
- **Spec §8.1**: Regla D, mensaje canónico, paleta, español con tildes, Server Component por defecto, sin Radix ni `asChild`.
  **RNF-07**: la base en UTC. **RNF-10**: el semáforo con texto.
- **Spec §1.5** reglas 4 y 10: el sistema avisa y nunca opera; la UI solo muestra y captura. **D-06** (Spec §15): mientras
  no se decida la fuente, el dólar observado se ingresa a mano al cerrar.
- **Specs hermanas de esta tanda.** Lo que dejan a RF-33 entra aquí, en §3 SÍ:
  - `01-spec-RF-20.md` §3 NO: la vista `riesgo_abierto` (→ RF-33). RF-20 crea las tablas en `0012`. Las tablas dan solo
    `SELECT` a `authenticated`, con `es_lector()`.
  - `01-spec-RF-24.md` §3 NO: la lectura de `evaluaciones_guardian` en `/radar/posiciones` (→ RF-33). Su C9 fija que
    `datos` trae `dias` y `r_flotante`.
  - `01-spec-RF-26.md` §3 NO: el botón «Cerré», el formulario, la Regla D y el mensaje canónico (→ RF-33). Su firma es
    `cerrar_posicion(posicion_id uuid, precio numeric, motivo text, swap_usd numeric, captura_url text, dolar_observado
    numeric default null)`. Solo cierra el dueño (su C12). El swap es positivo cuando se pagó (su S9 y su P4).
  - `01-spec-RF-29.md` P2: la financiación acumulada en R «se resuelve con la spec de RF-33 o INT-1» (ver S7 y P2).
  - `01-spec-RF-23.md` S4 y S6: capital = `parametros` vigente → `contenido.capital.base_usd` (capital cerrado, como
    `crearEscalera`). Riesgo de cada posición abierta = máx(0, signo × (`entrada_real` − `stop_actual`)) × `pasos` ×
    `valor_por_paso`, en % del capital.
- **Código medido (FA-48):**
  - No existe `apps/dashboard/app/radar/` ni ningún componente o lib del radar. Ninguna migración crea vistas.
  - `apps/dashboard/components/ui/` tiene `alert`, `badge`, `button`, `card`, `input`, `sonner` y `table`. No hay diálogo
    ni `select`, y `@base-ui/react` no está en `apps/dashboard/package.json`.
  - Patrones a reutilizar:
    - `lib/supabase/servidor.ts` (`crearClienteServidor`, `exigirSesion`, `RUTA_ENTRAR`);
    - `lib/utils.ts` (`MENSAJE_ERROR`, `cn`);
    - `lib/formato.ts` (`numero`, `porcentaje`, `SIN_DATO`);
    - la Server Action con `useActionState` y la vista sin estado de `app/entrar/` (`acciones.ts`, `formulario-entrar.tsx`
      y sus tests);
    - las pruebas de página con `renderToStaticMarkup` (`app/backtest/combinaciones/page.test.tsx`).
  - Nocional = `pasos × valor_por_paso × precio` y margen = nocional × `margen_pct` ÷ 100 (`packages/radar-core/src/motor/
    tamano.ts:44-45`, `portafolio.ts:79-81`).
  - `riesgo_abierto_max_pct: 3` está en `packages/backtest/config/params.yaml:37`, bajo `portafolio`.
- **Skills de proyecto:**
  - `plataforma-datos`: vista con RLS de las tablas (`security_invoker`), pgTAP, migración nueva sin editar las anteriores;
  - `stack-app`: Server Components, tests co-ubicados, sin dependencias nuevas, sin Radix;
  - `reglas-proyecto`: cero lógica de negocio en la UI, Regla D, mensaje canónico.
- Pedido: sin adjuntos. El issue pide construir IF-02 «directo desde la Spec §8.1 y §8.3, sin v0» (D-12).

## 3. Alcance
**SÍ**
- **Migración nueva.** Dos vistas, `public.riesgo_abierto` y `public.riesgo_abierto_total`, con `security_invoker = true`:
  - `authenticated` tiene solo `SELECT`; `anon`, ningún permiso;
  - la migración no crea funciones ni toca tablas ni otras migraciones.
- **`riesgo_abierto`.** Una fila por cada posición `abierta`, `breakeven` o `reducida`:
  - de la posición: `posicion_id`, `activo_id`, `lado`, `estado`, `entrada_real`, `stop_actual`, `objetivo`, `pasos` y
    `abierta_en`;
  - del activo: `activo_nombre` e `instrumento_vivo`;
  - de su combinación (por `senales.combinacion_id`): `timeframe`;
  - `dias` = fecha UTC de hoy − fecha UTC de `abierta_en` (S3);
  - `riesgo_usd` = máx(0, signo × (`entrada_real` − `stop_actual`)) × `pasos` × `valor_por_paso`, con signo +1 en largo y
    −1 en corto (RN-04: BE aporta 0, S1);
  - `riesgo_pct` = `riesgo_usd` ÷ capital × 100 (S2);
  - `nocional_usd` = `pasos` × `valor_por_paso` × `entrada_real`;
  - `margen_usd` = `nocional_usd` × `activos.margen_pct` ÷ 100 (S4);
  - de la última fila de `evaluaciones_guardian` de la posición (la de mayor `dia`): `ultima_regla`, `ultima_accion`,
    `ultimo_dia` y `r_flotante` = `(datos ->> 'r_flotante')::numeric`. Sin evaluación, las cuatro van en `null`.
- **`riesgo_abierto_total`.** Siempre exactamente una fila, también sin posiciones:
  - `posiciones_abiertas`, `riesgo_abierto_usd` (suma de `riesgo_usd`), `capital_usd`, `riesgo_abierto_pct`;
  - `limite_pct` = `parametros` vigente → `contenido.portafolio.riesgo_abierto_max_pct`;
  - `nocional_usd`, `apalancamiento_x` = `nocional_usd` ÷ capital, `margen_usado_usd`, `margen_libre_usd` = capital −
    `margen_usado_usd` y `margen_libre_pct`;
  - capital = `contenido.capital.base_usd` de la fila vigente de `parametros` + la suma de `resultado_usd` de las
    posiciones `cerrada` (S2). Sin `parametros` vigente, el capital y todo lo que se divide por él quedan en `null`.
- **Lectura del servidor.** `apps/dashboard/lib/radar/posiciones.ts` con `leerPosiciones()`:
  - lee las dos vistas con el cliente de la sesión (clave `publishable`, RLS);
  - ordena las filas por `abierta_en` ascendente;
  - devuelve `{ ok: false }` ante cualquier error, sin el detalle.
- **Textos y motivos.** En el mismo archivo, los textos de la regla del guardián (S5) y la lista de motivos de cierre con
  su rótulo (S6). No calcula ningún número.
- **Página `/radar/posiciones`.** Server Component que exige sesión (sin sesión → `/entrar`). Pinta:
  - la barra de riesgo abierto contra el límite, el apalancamiento efectivo y el margen libre;
  - la tabla, con las columnas de §8.3 y sus valores con formato `es-CL`;
  - por fila, el formulario «Cerré» y el gráfico de TradingView;
  - sin posiciones, el texto «No tienes posiciones abiertas.»;
  - si la lectura falla, solo el mensaje canónico en un `Alert` destructivo.
- **Financiación acumulada en R.** La columna «Financiación (R)» se muestra con «—» (S7, P2).
- **«Cerré».** Por cada fila, un `<details>` cuyo `<summary>` dice «Cerré»:
  - adentro, el formulario con precio de cierre, motivo, swap (USD), captura (enlace) y dólar observado (CLP, opcional, S8);
  - lo envía una Server Action que llama `rpc('cerrar_posicion', …)` con los seis argumentos;
  - si sale bien, revalida `/radar/posiciones` y avisa por toast;
  - si falla, devuelve el mensaje canónico.
- **Regla D en el envío.** En vuelo, el botón queda deshabilitado con `Loader2` y «Guardando…», y los campos también
  quedan deshabilitados. El resultado va por toast sonner y, si falla, también por un `Alert` destructivo.
- **Gráfico de TradingView.** Un componente con el widget «Advanced Chart» y su atribución:
  - símbolo `OANDA:<instrumento_vivo>`;
  - intervalo según el `timeframe` de la combinación (S9);
  - zona horaria `America/Santiago`.
- **Tests co-ubicados** (Vitest y pgTAP) de todo lo anterior.

**NO**
- **«Mover stop» y la RPC `mover_stop()`.** Ninguna spec de la tanda los tiene en su SÍ: RF-20 §3 NO y §8, RF-24, RF-25 y
  RF-26 los excluyen. Además, la Spec deja dos decisiones de producto abiertas:
  - §6.3 dice que el stop «solo baja (largo) o sube (corto)», al revés de «solo a favor» (§1.5 regla 8, §8.3, §6.4);
  - la tabla `violaciones` no está definida en §6.3.

  Es la P1, para Sergio. No se construye ninguna parte de «Mover stop», ni un botón deshabilitado.
- **La RPC `cerrar_posicion`, su cálculo y sus validaciones** (→ #132 · RF-26, bloque 1 · Spec §4.3). Esta RF solo la llama.
- **Crear o cambiar tablas, columnas, RLS o Realtime** (→ #132 · RF-20, bloque 1 · Spec §6.3). También quedan fuera tocar
  las migraciones `0001`…`0020` y `supabase/seed.sql`.
- **Escribir en `evaluaciones_guardian`** o calcular el R flotante (→ #132 · RF-24, bloque 3 · Spec §4.3). Aquí solo se
  lee `datos.r_flotante`.
- **Calcular la financiación acumulada** con `financiacion.ts` o con una copia en SQL: `activos` no guarda la clase del
  instrumento (S7, P2). Tampoco se agrega `radar-core` como dependencia del dashboard.
- **Realtime en esta pantalla.** RF-33 no lo pide y §8.3 lo nombra solo para Señales.
- **Ocultar «Cerré» al lector** o cualquier `if` por rol en la pantalla. La RPC rechaza al lector y la pantalla muestra el
  mensaje canónico (S10, P3).
- **El layout, el menú y la navegación comunes de `/radar/**`.** RF-33 y §8.3 no los piden para Posiciones. La página exige
  su propia sesión.
- **Otras pantallas IF-02**: Señales, Journal, Sistema y Parámetros (RF-32, RF-34, RF-35 y RF-36 de esta tanda, sin spec
  todavía; RF-33 no los pide).
- **Sentry en el dashboard** (lo pide RF-37 · Spec §4.3, sin spec todavía; RF-33 no lo pide).
- **Subir la captura a Storage.** El campo es un enlace (`captura_url`, Spec §6.4).
- **Componentes nuevos de `components/ui/`**, `@base-ui/react` u otra dependencia, `tailwind.config.*` y colores hex sueltos.
- **Cambiar** `lib/supabase/servidor.ts`, `lib/formato.ts`, `lib/utils.ts`, `app/layout.tsx`, `next.config.ts` o las
  pantallas de `/backtest`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0021_radar_riesgo_abierto.sql` | crear | vistas `riesgo_abierto` y `riesgo_abierto_total`, `security_invoker`, permisos (número: S11) |
| `supabase/tests/0021_radar_riesgo_abierto.test.sql` | crear | pgTAP de C1–C6 |
| `apps/dashboard/lib/radar/posiciones.ts` | crear | `leerPosiciones()`, tipos de las dos vistas, `TEXTO_REGLA`, `MOTIVOS_CIERRE` |
| `apps/dashboard/lib/radar/posiciones.test.ts` | crear | C7, C8 |
| `apps/dashboard/app/radar/posiciones/page.tsx` | crear | Server Component: sesión, lectura, barra, tabla, «Cerré» y gráfico por fila |
| `apps/dashboard/app/radar/posiciones/page.test.tsx` | crear | C9–C13, C21 |
| `apps/dashboard/app/radar/posiciones/acciones.ts` | crear | Server Action `cerrarPosicion` → `rpc('cerrar_posicion', …)` |
| `apps/dashboard/app/radar/posiciones/acciones.test.ts` | crear | C14–C16 |
| `apps/dashboard/components/radar/tabla-posiciones.tsx` | crear | vista de la barra y la tabla (sin estado, sin `"use client"`) |
| `apps/dashboard/components/radar/formulario-cierre.tsx` | crear | `"use client"`: `VistaFormularioCierre` (sin estado) y `FormularioCierre` (`useActionState`, toast) |
| `apps/dashboard/components/radar/formulario-cierre.test.tsx` | crear | C17, C18 |
| `apps/dashboard/components/radar/grafico-tradingview.tsx` | crear | `"use client"`: `configGrafico()` y el widget con atribución (si RF-32 lo crea antes en el bloque 8, se reutiliza y esta fila pasa a «modificar») |
| `apps/dashboard/components/radar/grafico-tradingview.test.tsx` | crear | C19, C20 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.**
- **pgTAP (C1–C6).** Corren con `pnpm supabase test db` contra la base local, dentro de `begin … rollback`. En la nube de
  la fábrica no hay Docker, así que quedan NO VERIFICABLE en la sesión y los mide el job `pgtap` de
  `.github/workflows/supabase-test.yml` en el PR. Se comparan con tolerancia `1e-6`.
- **Vitest (C7–C21).** Corren con `pnpm --filter dashboard test`, con el cliente de Supabase, `next/headers`,
  `next/navigation` y `next/cache` simulados (`vi.mock`). Sin red.
- **Datos inventados de los pgTAP**, insertados como `postgres`:
  - una fila vigente en `parametros` con `contenido = {"capital":{"base_usd":5000},"portafolio":{"riesgo_abierto_max_pct":3}}`;
  - activos fuera de todo clúster: `pruebaa` (`valor_por_paso 0.1`, `margen_pct 5`, `instrumento_vivo 'XAUUSD'`),
    `pruebab` (`1`, `10`, `'EURUSD'`) y `pruebac` (`0.01`, `5`, `'BTCUSD'`);
  - cada posición con su señal `ejecutada` de una combinación `1d` (la de `pruebac`, `4h`);
  - usuarios `dueno`, `lector` y uno sin fila en `usuarios`, con correos `@ejemplo.invalid`.
- **«Escenario P»** (lo usan C2–C4 y C6):
  - D · `pruebaa` · `cerrada` · `resultado_usd = 1000`. Se inserta primero; el capital queda en 6.000.
  - A · `largo` · `pruebaa` · `abierta` · `entrada_real 2000`, `stop_actual 1970`, `objetivo 2060`, `pasos 10`,
    `abierta_en = now() − 15 días`. Tiene dos evaluaciones: `2026-03-16` (`ninguna`, `ninguna`, `datos
    {"r_flotante":0.1,"dias":14}`) y `2026-03-17` (`t15`, `cerrar`, `datos {"r_flotante":0.2,"dias":15}`).
  - B · `corto` · `pruebab` · `breakeven` · `entrada_real 100`, `stop_actual 100`, `objetivo 80`, `pasos 5`,
    `abierta_en = now() − 3 días`. Sin evaluaciones.
  - C · `largo` · `pruebac` · `reducida` · `entrada_real 5000`, `stop_actual 5050`, `objetivo 5300`, `pasos 100`,
    `abierta_en = now() − 20 días`.

**Criterios:**
- **C1** · Dado la base local con `0021_radar_riesgo_abierto.sql` aplicada · Cuando se leen `pg_class` y los permisos ·
  Entonces:
  - `public.riesgo_abierto` y `public.riesgo_abierto_total` son vistas (`relkind = 'v'`) con `reloptions` que contiene
    `security_invoker=true`;
  - `authenticated` tiene solo `SELECT` en las dos y `anon` no tiene ninguno (`table_privs_are`);
  - `riesgo_abierto` tiene las columnas `posicion_id`, `activo_id`, `activo_nombre`, `instrumento_vivo`, `timeframe`,
    `lado`, `estado`, `entrada_real`, `stop_actual`, `objetivo`, `pasos`, `abierta_en`, `dias`, `riesgo_usd`,
    `riesgo_pct`, `nocional_usd`, `margen_usd`, `ultima_regla`, `ultima_accion`, `ultimo_dia` y `r_flotante`;
  - `riesgo_abierto_total` tiene `posiciones_abiertas`, `riesgo_abierto_usd`, `capital_usd`, `riesgo_abierto_pct`,
    `limite_pct`, `nocional_usd`, `apalancamiento_x`, `margen_usado_usd`, `margen_libre_usd` y `margen_libre_pct`
    (`has_column`).

  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C1 · vistas con security_invoker, columnas y permisos»
- **C2** · Dado el escenario P · Cuando el dueño (`role authenticated`, `sub` = su id) lee `public.riesgo_abierto` ·
  Entonces hay 3 filas (D, cerrada, no sale):
  - A: `riesgo_usd = 30`, `riesgo_pct = 0.5`, `nocional_usd = 2000`, `margen_usd = 100`, `dias = 15`,
    `instrumento_vivo = 'XAUUSD'`, `timeframe = '1d'`, `ultima_regla = 't15'`, `ultima_accion = 'cerrar'`,
    `ultimo_dia = '2026-03-17'`, `r_flotante = 0.2`;
  - B: `riesgo_usd = 0` (stop en BE), `nocional_usd = 500`, `margen_usd = 50`, `dias = 3` y las cuatro columnas del guardián
    en `null`;
  - C: `riesgo_usd = 0` (stop sobre la entrada de un largo), `nocional_usd = 5000`, `margen_usd = 250`, `dias = 20`,
    `timeframe = '4h'`.

  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C2 · riesgo con el stop actual, BE aporta 0»
- **C3** · Dado el escenario P · Cuando, como `postgres`, se pone `stop_actual = 104` y `estado = 'abierta'` en B (un
  corto con el stop sobre la entrada) y el dueño relee las vistas · Entonces:
  - B tiene `riesgo_usd = 20` y `riesgo_pct = 0.333333`;
  - `riesgo_abierto_total` tiene `riesgo_abierto_usd = 50` y `riesgo_abierto_pct = 0.833333`.

  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C3 · un corto suma su riesgo con el stop actual»
- **C4** · Dado el escenario P · Cuando el dueño lee `public.riesgo_abierto_total` · Entonces hay exactamente 1 fila con
  `posiciones_abiertas = 3`, `riesgo_abierto_usd = 30`, `capital_usd = 6000`, `riesgo_abierto_pct = 0.5`,
  `limite_pct = 3`, `nocional_usd = 7500`, `apalancamiento_x = 1.25`, `margen_usado_usd = 400`,
  `margen_libre_usd = 5600` y `margen_libre_pct = 93.333333`.
  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C4 · totales: riesgo abierto, apalancamiento y margen libre»
- **C5** · Dado una base con la fila vigente de `parametros` y sin ninguna posición · Cuando el dueño lee
  `riesgo_abierto_total` · Entonces hay 1 fila con `posiciones_abiertas = 0`, `riesgo_abierto_usd = 0`,
  `riesgo_abierto_pct = 0`, `apalancamiento_x = 0`, `capital_usd = 5000` y `margen_libre_pct = 100`. Si, además, no hay
  ninguna fila vigente en `parametros` · Entonces la fila trae `capital_usd`, `riesgo_abierto_pct`, `limite_pct`,
  `apalancamiento_x`, `margen_libre_usd` y `margen_libre_pct` en `null`.
  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C5 · sin posiciones y sin parámetros vigentes»
- **C6** · Dado el escenario P · Cuando leen las dos vistas el `lector` y el usuario sin fila en `usuarios` (los dos con
  `role authenticated`) y cuando `anon` hace `select` de cada una · Entonces:
  - el lector ve 3 filas en `riesgo_abierto` y `posiciones_abiertas = 3`;
  - el usuario sin fila ve 0 filas en `riesgo_abierto` y `posiciones_abiertas = 0`;
  - `anon` recibe `42501` en las dos.

  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C6 · las vistas respetan RLS»
- **C7** · Dado el cliente de Supabase simulado, que responde a `riesgo_abierto` con 2 filas y a `riesgo_abierto_total`
  con 1 · Cuando se llama `leerPosiciones()` · Entonces:
  - `from` se llamó con `'riesgo_abierto'` (con `.order('abierta_en', { ascending: true })`) y con
    `'riesgo_abierto_total'`;
  - devuelve `{ ok: true, datos: { posiciones: <las 2 filas>, total: <la fila> } }`;
  - el cliente no recibió `rpc`, `insert`, `update`, `upsert` ni `delete`.

  · **Verifica:** `apps/dashboard/lib/radar/posiciones.test.ts` › «C7 · lee las dos vistas y no escribe»
- **C8** · Dado el cliente simulado · Cuando una de las dos lecturas devuelve `{ error: { message: 'relation "x" does not
  exist' } }`, y aparte cuando `crearClienteServidor` lanza · Entonces `leerPosiciones()` devuelve exactamente
  `{ ok: false }` en los dos casos.
  · **Verifica:** `apps/dashboard/lib/radar/posiciones.test.ts` › «C8 · un error de lectura da ok false sin detalle»
- **C9** · Dado `leerPosiciones()` simulado con las filas A, B y C de C2 y el total de C4, y una sesión con usuario · Cuando
  se pinta la página (`renderToStaticMarkup(await Page())`) · Entonces:
  - el texto contiene «Riesgo abierto: 0,5 % de 3 %», «Apalancamiento efectivo: 1,25×» y «Margen libre: 5.600 USD
    (93,33 %)»;
  - hay un elemento `role="progressbar"` con `aria-valuenow="0.5"` y `aria-valuemax="3"`;
  - la tabla tiene, en este orden, los encabezados «Activo», «Lado», «Entrada», «Stop actual», «Objetivo», «Pasos»,
    «Días», «R flotante», «Financiación (R)» y «Última regla del guardián».

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C9 · barra de riesgo, apalancamiento, margen y encabezados»
- **C10** · Dado lo mismo que en C9 · Cuando se pinta la página · Entonces:
  - la fila de A muestra el `activo_nombre`, «largo», «2.000», «1.970», «2.060», «10», «15», «+0,2R», «—» (financiación)
    y «15 días sin tocar +1R · 17-03-2026»;
  - la fila de B muestra «corto» y «—» en «R flotante» y en «Última regla del guardián»;
  - la página no hace ninguna cuenta: con un `riesgo_abierto_pct` simulado de `2.5` muestra «2,5 %» aunque las filas
    sumen otra cosa.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C10 · filas con formato es-CL y la regla del guardián en texto»
- **C11** · Dado `leerPosiciones()` simulado con `posiciones = []` y el total de C5 · Cuando se pinta la página ·
  Entonces:
  - el texto contiene «No tienes posiciones abiertas.» y «Riesgo abierto: 0 % de 3 %»;
  - no hay ningún `<summary` ni ningún contenedor del gráfico (`tradingview-widget-container`).

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C11 · sin posiciones abiertas»
- **C12** · Dado `leerPosiciones()` simulado con `{ ok: false }` · Cuando se pinta la página · Entonces:
  - aparece un `role="alert"` con «No pudimos completar la acción. Intenta nuevamente en unos segundos.»;
  - no hay `<table` ni `role="progressbar"`.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C12 · error de lectura con el mensaje canónico»
- **C13** · Dado `createServerClient` de `@supabase/ssr` simulado con `auth.getUser` → `{ data: { user: null } }`, y
  `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` con valores inventados en el entorno del test · Cuando se pinta la página ·
  Entonces:
  - lanza `NEXT_REDIRECT:/entrar`;
  - `leerPosiciones` no se llamó.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C13 · sin sesión va a /entrar»
- **C14** · Dado el cliente simulado con `rpc` → `{ data: null, error: null }` y un `FormData` con
  `posicion_id = '11111111-1111-4111-8111-111111111111'`, `precio = '1960'`, `motivo = 'gap'`, `swap_usd = '2,5'`,
  `captura_url = 'https://ejemplo.invalid/captura.png'` y `dolar_observado = '950'` · Cuando se llama
  `cerrarPosicion({ estado: 'inicial' }, formData)` · Entonces:
  - `rpc` se llamó una vez con `'cerrar_posicion'` y `{ posicion_id: '11111111-1111-4111-8111-111111111111', precio: 1960,
    motivo: 'gap', swap_usd: 2.5, captura_url: 'https://ejemplo.invalid/captura.png', dolar_observado: 950 }`;
  - `revalidatePath` se llamó con `'/radar/posiciones'`;
  - devuelve `{ estado: 'ok' }`;
  - con `captura_url = ''` y `dolar_observado = ''`, los dos argumentos van en `null`.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/acciones.test.ts` › «C14 · Cerré llama a cerrar_posicion con los seis argumentos»
- **C15** · Dado el cliente simulado · Cuando `rpc` devuelve `{ error: { message: 'permission denied: no_es_dueno' } }`,
  cuando `rpc` lanza y cuando `crearClienteServidor` lanza · Entonces, en los tres casos:
  - `cerrarPosicion` devuelve `{ estado: 'error', mensaje: 'No pudimos completar la acción. Intenta nuevamente en unos
    segundos.' }`;
  - la respuesta no contiene `permission` ni `no_es_dueno`;
  - `revalidatePath` no se llamó.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/acciones.test.ts` › «C15 · un fallo de la RPC da el mensaje canónico»
- **C16** · Dado el `FormData` de C14 · Cuando se cambia, de a uno, `precio` a `'abc'`, `precio` a `''`, `swap_usd` a `''`
  o `posicion_id` a `'no-es-uuid'` · Entonces:
  - `cerrarPosicion` devuelve el mensaje canónico de C15;
  - `rpc` no se llamó.

  La validación de negocio (precio > 0, motivo de la lista, posición abierta, solo el dueño) es de la RPC (RF-26 C11 y C12).
  · **Verifica:** `apps/dashboard/app/radar/posiciones/acciones.test.ts` › «C16 · datos que no son números no llegan a la RPC»
- **C17** · Dado `VistaFormularioCierre` pintada con `posicionId` A · Cuando `pendiente = true` · Entonces:
  - el botón de envío tiene `disabled`, un `<svg` con `data-icon="inline-start"` y `animate-spin`, y el texto
    «Guardando…»;
  - cada `<input>` y el `<select>` del formulario tienen `disabled`.

  Cuando `pendiente = false` · Entonces:
  - el botón dice «Registrar cierre» y no tiene `disabled`;
  - hay un `input type="hidden" name="posicion_id"` con el id de A;
  - `precio` (`type="number"`, `required`), `swap_usd` (`type="number"`, `required`), `captura_url` (`type="url"`) y
    `dolar_observado` (`type="number"`, sin `required`), con los rótulos «Precio de cierre», «Motivo», «Swap (USD)»,
    «Captura (enlace)» y «Dólar observado (CLP)»;
  - el texto de ayuda dice «Positivo si pagaste el swap; negativo si te lo abonaron.»;
  - el `<select name="motivo">` trae, en este orden, los valores `stop`, `tp`, `be`, `trail`, `t15`, `t25`, `ema50`,
    `gap` y `manual`, con los rótulos de S6.

  Con `estado = { estado: 'error', mensaje: <canónico> }` · Entonces hay un `role="alert"` con ese texto.
  · **Verifica:** `apps/dashboard/components/radar/formulario-cierre.test.tsx` › «C17 · Regla D y campos de Cerré»
- **C18** · Dado `formulario-cierre.tsx` · Cuando se lee su texto · Entonces:
  - empieza con `'use client'`;
  - contiene `useActionState` al menos 1 vez;
  - contiene `toast.success(` con «Registramos el cierre de la posición.» y `toast.error(`;
  - importa `cerrarPosicion` de `app/radar/posiciones/acciones`.

  · **Verifica:** `apps/dashboard/components/radar/formulario-cierre.test.tsx` › «C18 · useActionState y toast»
- **C19** · Dado `configGrafico` · Cuando se llama con `('XAUUSD', '1d')` y con `('BTCUSD', '4h')` · Entonces:
  - devuelve un objeto con `symbol = 'OANDA:XAUUSD'`, `interval = 'D'`, `timezone = 'America/Santiago'` y `locale = 'es'`;
  - con `('BTCUSD', '4h')`, `symbol = 'OANDA:BTCUSD'` e `interval = '240'`.

  · **Verifica:** `apps/dashboard/components/radar/grafico-tradingview.test.tsx` › «C19 · símbolo OANDA y zona de Chile»
- **C20** · Dado el componente del gráfico pintado con `('XAUUSD', '1d')` · Cuando se lee el HTML · Entonces:
  - contiene un elemento con la clase `tradingview-widget-container`;
  - contiene un `<a` con `href` que empieza con `https://www.tradingview.com/` y cuyo texto contiene «TradingView» (la
    atribución);
  - el archivo `grafico-tradingview.tsx` contiene la URL
    `https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js`.

  · **Verifica:** `apps/dashboard/components/radar/grafico-tradingview.test.tsx` › «C20 · widget con atribución»
- **C21** · Dado lo mismo que en C9 · Cuando se pinta la página y se leen los archivos nuevos de `apps/dashboard` de §4
  (sin los tests) · Entonces:
  - hay 3 `<summary` con el texto «Cerré» y 3 contenedores `tradingview-widget-container`, uno por posición;
  - ningún archivo contiene `@radix-ui`, `asChild`, un color `#[0-9A-Fa-f]{6}`, `.from('posiciones')`, `.update(`,
    `.insert(`, `.upsert(`, `.delete(` ni `es_dueno`;
  - el único `.rpc(` está en `acciones.ts`;
  - `page.tsx` y `tabla-posiciones.tsx` no tienen `'use client'`.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C21 · un Cerré y un gráfico por fila; sin escrituras ni Radix»

## 6. Riesgos y supuestos
- **Riesgo · datos:**
  - La migración solo crea vistas, sin tablas ni funciones. Al llegar a `dev` se aplica en `iapro-dev` por
    `supabase-deploy.yml`; en prd, al llegar a `main` (prd aún no existe, ADR-004).
  - «Cerré» llama a `cerrar_posicion`, que es irreversible desde la app: no hay RPC para reabrir ni corregir un cierre
    (`01-spec-RF-26.md` §6 y §8). Por eso el formulario va dentro de un `<details>` que hay que abrir y tiene un botón
    aparte «Registrar cierre».
  - Ningún test llama a Supabase, a TradingView ni a un proyecto remoto (RT-08): Vitest con mocks y pgTAP en la base local.
- **Riesgo · seguridad:**
  - Una vista sin `security_invoker` correría con los permisos de su dueño y mostraría las posiciones a un usuario ajeno
    (C1, C6).
  - La Server Action nunca devuelve el texto de Postgres (C15).
  - El widget carga un script de `s3.tradingview.com` en el navegador, como pide Spec §4.4. No recibe datos de la base fuera
    del símbolo.
- **Riesgo · doble fórmula:** `riesgo_usd` repite en SQL la fórmula que RF-23 usa en `detectar` (`01-spec-RF-23.md` S6).
  Si una cambia y la otra no, la pantalla y la validación de RN-04 dirían cosas distintas. INT-1 debería comparar las dos
  con el mismo caso (C2 de esta spec contra el `evaluarPortafolio` de RF-23).
- **Nivel esperado: alto.** Lo sube `supabase/migrations/0021_radar_riesgo_abierto.sql` (`riesgo.reglas_proyecto` y skill
  `plataforma-datos`). Los archivos de `apps/dashboard/` serían bajos (no es `app/api/**`). La tanda ya sale alta y la
  mergea Sergio.
- **S1 · BE y stop a favor aportan 0.** Riesgo = máx(0, signo × (`entrada_real` − `stop_actual`)) × `pasos` ×
  `valor_por_paso`. Un stop en la entrada o del lado de la ganancia no suma riesgo. Es la fórmula de `01-spec-RF-23.md` S6
  y RN-04 («BE aporta 0»). El precio BE de RN-09 (entrada + costos) queda del lado de la ganancia, así que también da 0.
- **S2 · Capital.** `parametros` vigente → `contenido.capital.base_usd` + la suma de `resultado_usd` de las posiciones
  cerradas, como `crearEscalera(...).capitalCerrado()` (`escalera.ts:70` y `:138`) y `01-spec-RF-23.md` S4. Si RF-23 cambia
  de fuente (su P3: `parametros_semana`), esta vista debe seguirla.
- **S3 · Días.** Fecha UTC de hoy − fecha UTC de `abierta_en`, en días calendario: la misma regla que `dias` de
  `cerrar_posicion` (`01-spec-RF-26.md` S10) y que RN-10 («día 15 calendario»).
- **S4 · Nocional y margen.** Se calculan con `entrada_real`, porque no hay un precio vivo en la base fuera del último
  cierre, y es el mismo nocional que dimensionó la orden (`tamano.ts:44-45`). El apalancamiento efectivo = nocional total
  ÷ capital (RN-04 «nocional total ≤ 3×»). Margen libre = capital − margen usado (RN-04 «margen usado ≤ 30 % del capital»).
- **S5 · Texto de la regla del guardián:**
  - `t15` → «15 días sin tocar +1R» (literal de §8.3);
  - `t25` → «Día 25», `ema50` → «Cierre diario contra EMA50», `be` → «BE según la variante aprobada», `gap` → «Stop con
    gap», `ninguna` → «Ninguna»;
  - sin evaluación → «—»;
  - después de la regla va « · » y el `ultimo_dia` como `DD-MM-AAAA`, sin pasar por zona horaria (es una fecha, RNF-07).

  Son las palabras de RN-32, iguales a las de `01-spec-RF-29.md` S10, con mayúscula inicial. Ver P4.
- **S6 · Rótulos de los motivos de cierre:** `stop` «Stop», `tp` «Objetivo», `be` «Breakeven (BE)», `trail` «Trailing»,
  `t15` «Día 15 sin +1R», `t25` «Día 25», `ema50` «Cierre contra EMA50», `gap` «Stop con gap», `manual` «Manual». Los
  valores son los de §6.3. Ver P4.
- **S7 · Financiación acumulada en R.** §8.3 la pide, pero nadie la calcula. El swap real solo llega al cerrar
  (`cerrar_posicion`). Estimarla exige `diasFinanciacion(clase, …)` de radar-core, y `activos` no guarda la clase del
  instrumento (`01-spec-RF-24.md` S7, `01-spec-RF-23.md` S8). Se muestra la columna con «—» para no inventar un número. Ver P2.
- **S8 · Dólar observado.** Es opcional en el formulario y se envía como sexto argumento: D-06 dice que se ingresa a mano
  al cerrar, y `01-spec-RF-26.md` S6 lo agrega a la firma. Vacío → `null`.
- **S9 · Intervalo del gráfico.** `1d` → `D` y `4h` → `240`, que son los códigos de intervalo del widget. Las combinaciones
  activas de E5 son oro 1d, EUR/USD 1d y BTC 4h (issue y Spec §3.6). El widget no recibe precios de la base.
- **S10 · Lector y «Cerré».** La pantalla no decide por rol (skill `reglas-proyecto` §Cero lógica de negocio en la UI). El
  lector ve el formulario, pero la RPC lo rechaza (`01-spec-RF-26.md` C12) y él ve el mensaje canónico. Ver P3.
- **S11 · Número `0021`.** Las anteriores son `0012`–`0017` (RF-20, RF-25, RF-26, RF-22, RF-24 y RF-29), `0020` (RF-27) y
  las que se esperan de los bloques 4 y 5. `supabase-validar.mjs` exige numeración correlativa. Si al construir el bloque 8
  el siguiente número libre es otro (por ejemplo, porque RF-36 toma uno antes), el constructor usa ese número en la
  migración y en el pgTAP. Lo anota en su informe y en los pendientes del PR, con el mismo precedente que
  `01-spec-RF-24.md` S1 y `01-spec-RF-27.md` S10.
- **S12 · Números del formulario.** La Server Action acepta coma o punto decimal (`'2,5'` → `2.5`) y rechaza lo que no es
  número sin llamar a la RPC (C16). La regla de negocio queda en la RPC.

## 7. Preguntas abiertas
- P1 · **«Mover stop» (Spec §8.3) no se construye en esta RF.** Ninguna RF crea `mover_stop()`, y la Spec choca en dos
  puntos:
  - §6.3 dice que el stop «solo baja (largo) o sube (corto)», que es en contra; §1.5 regla 8, §6.4 y §8.3 dicen «solo a
    favor»;
  - «en contra registra violación» apunta a una tabla `violaciones` que §6.3 no define.

  ¿Confirmas «solo a favor» (largo: el stop solo sube; corto: solo baja)? ¿Qué guarda una violación y en qué tabla? Con
  eso, «Mover stop» entra como RF propia o en INT-1.
  · **Bloquea:** no (para el resto de RF-33) · **Se resuelve con:** Spec §6.3 `posiciones`, §6.4 `mover_stop`, §1.5 regla 8;
  `01-spec-RF-20.md` §8.
- P2 · ¿De dónde sale la «financiación acumulada en R» de §8.3 mientras la posición está abierta? Hay dos opciones:
  - (a) estimarla con el modelo del backtest (`financiacion.ts`). Para eso `activos` necesita la clase del instrumento,
    que hoy no tiene;
  - (b) dejar «—» hasta el cierre, cuando se ingresa el swap real.

  Mientras, S7.
  · **Bloquea:** no · **Se resuelve con:** Spec §8.3, §6.2 (`activos`), RN-16; `01-spec-RF-29.md` P2.
- P3 · ¿El lector debe ver el formulario «Cerré»? Hoy lo ve y la base lo rechaza (S10). Si no debe verlo, la Spec tiene que
  decir qué ve el lector en IF-02.
  · **Bloquea:** no · **Se resuelve con:** Spec §6.1 (`usuarios.rol`), §8.3; INT-1 (clase «permisos»).
- P4 · ¿Confirmas los textos que la Spec no trae literales?
  - los de las reglas del guardián (S5) y los de los motivos de cierre (S6);
  - «No tienes posiciones abiertas.», «Registrar cierre» y «Registramos el cierre de la posición.»;
  - la ayuda del swap.

  Cada uno se cambia en una línea.
  · **Bloquea:** no · **Se resuelve con:** Spec §8.3; respuesta de Sergio en el issue.

## 8. Fuera de la Spec
- Corregir o reabrir un cierre mal ingresado: no hay una RPC para eso (`01-spec-RF-26.md` §8).
- Un aviso en la pantalla cuando el riesgo abierto se acerca al límite (por ejemplo, la barra en ámbar). §8.3 pide la barra,
  no un umbral de color: sería una regla nueva.
- Precio vivo para el R flotante entre cierres: la Spec solo da el cierre diario del Pine (RF-30) y no tiene API del
  broker (§7.3).
