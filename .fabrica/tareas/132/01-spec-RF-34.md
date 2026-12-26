# Spec · tarea 132 · RF-34 · IF-02 · Journal y métricas (`/radar/journal`, `/radar/metricas`)

Estado: LISTA

- **Interfaz:** IF-02 · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 8/10 de la tanda (IF-02: señales, posiciones, journal, sistema, parámetros)

## 1. Objetivo
El dueño y el lector ven en `/radar/journal` cada señal del radar con su estado, motivo, R y costos, filtrable por estado, y
bajan un CSV para el contador (fecha, resultado USD, dólar observado y swap) que Excel en Chile abre con `;` y decimales
con coma. En `/radar/metricas` ven las métricas del mes por combinación y las propuestas de pausa tal como las dejó la
base. Solo lectura: la pantalla no calcula ni decide nada.

## 2. Contexto (fuentes)
- RF-34 (Spec §4.3): «IF-02 · Journal y métricas (`/radar/journal`, `/radar/metricas`): vista `journal` filtrable;
  `metricas_mensuales`; propuestas de pausa; exportación CSV para el contador (fecha, USD, dólar observado, swap)». Listo
  cuando: «El CSV abre en Excel con separador `;` y decimales con coma (Chile)».
- Spec §8.3, fila «Journal y métricas»: zonas «Tabla filtrable (ejecutada / ignorada / rechazada / vencida, motivo, R,
  costos) · métricas del mes por combinación · propuestas de pausa»; datos `journal`, `metricas_mensuales`; acción
  «Exportar CSV (contador)». Spec §4.4 (ruta base `/radar`, entrada con magic link en `/entrar`).
- Spec §7.7: el journal exporta «fecha, resultado USD, dólar observado y swap por operación para el contador». D-06 (Spec
  §15): mientras no se decida la fuente, `dolar_observado` se ingresa a mano al cerrar (puede venir vacío).
- Spec §6.3: vistas `journal` (señales ⋈ posiciones ⋈ notas) y `metricas_mensuales` (materializada; `refresh` el día 1).
  Spec §6.1: `authenticated` lee si es dueño o lector; la UI lee con la clave `publishable` bajo RLS.
- RN-43 de Spec §5.7 (pausa → `propuesta_pausa`; «la aplica Sergio como versión nueva de parámetros»). **⚠ del mapa en
  RN-43** (dos definiciones: E5 en §5.2 y la pausa en §5.7): aquí solo se usa el sentido de §5.7 y solo para mostrar el
  valor que ya calculó la base; RF-34 no evalúa la regla.
- Spec §8.1 (Server Components, `@base-ui/react` sin Radix ni `asChild`, tokens de `@theme`, mensaje canónico, semáforo
  con texto o icono, español con tildes) · RNF-07 (UTC en la base, hora de Chile en pantalla; un dato que es solo fecha
  no inventa hora) · RNF-10 (semáforo con texto o icono) · RNF-12 (español).
- Spec §1.5 regla 7 (toda señal queda en el journal con motivo) y regla 10 (la UI solo muestra y captura).
- Skills `reglas-proyecto` (§Cero lógica de negocio en la UI, §Mensajes), `stack-app` (§Innegociables, §Tests: mocks del
  cliente de Supabase, sin red) y `plataforma-datos` (lectura con `publishable` bajo RLS).
- Specs hermanas de esta tanda: `01-spec-RF-26.md` deja a esta RF «la página del journal, sus filtros y el CSV» (su §3 NO,
  «→ RF-34, bloque 8»), define la vista `public.journal` con `security_invoker = true` y sus columnas (su C14) y fija que
  hay una fila por señal en cualquier estado y que RF-34 filtra (su S8). `01-spec-RF-28.md` está **BLOQUEADA** (decisión
  de producto sobre la regla de pausa) y todavía no fija las columnas de `metricas_mensuales` (ver S6 y P1).
  `01-spec-RF-32.md`, `01-spec-RF-33.md`, `01-spec-RF-35.md` y `01-spec-RF-36.md` aún no existen.
- Código medido (FA-48): no existe `apps/dashboard/app/radar/` ni `apps/dashboard/lib/radar/`. Precedentes que se
  reutilizan: `apps/dashboard/app/backtest/page.tsx` (filtros por la URL con formulario GET, `exigirSesion`, `Alert` con
  `MENSAJE_ERROR`), `apps/dashboard/app/backtest/summary.csv/route.ts` (CSV generado en el servidor bajo la sesión, 307 a
  `/entrar` sin sesión, 500 con el mensaje canónico), `apps/dashboard/lib/formato.ts` (`numero`, `porcentaje`,
  `horaDeChile`, `SIN_DATO`), `apps/dashboard/lib/supabase/servidor.ts` (`crearClienteServidor`, `exigirSesion`,
  `obtenerUsuario`, `RUTA_ENTRAR`), `apps/dashboard/lib/utils.ts` (`MENSAJE_ERROR`), `components/ui/{table,badge,alert,button}.tsx`
  y el token `--color-semaforo-ambar` de `app/globals.css`. El CSV de `summary.csv` usa `,` y punto decimal: no sirve tal
  cual para el contador.
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- Página `/radar/journal` (Server Component): exige sesión; lee `journal` con la sesión del usuario (RLS) y muestra una
  tabla con fecha de la señal en hora de Chile, activo, lado, estado (con texto), motivo, R real, costos (USD) y notas,
  de la más nueva a la más vieja.
- Filtro por estado en la URL (`?estado=`), con un formulario GET: los cuatro valores de §8.3 (`ejecutada`, `ignorada`,
  `rechazada`, `vencida`) y «Todas» (sin filtro). Un valor fuera de esos cuatro se ignora.
- Enlace «Exportar CSV para el contador» a `/radar/journal/contador.csv` y enlace «Ver métricas del mes» a `/radar/metricas`.
- Route Handler `GET /radar/journal/contador.csv`: una línea por operación cerrada (filas de `journal` con `cerrada_en`),
  columnas fecha, resultado USD, dólar observado y swap; separador `;`, decimales con coma, sin separador de miles, UTF-8
  con BOM y fin de línea `\r\n` (S2 a S5).
- Página `/radar/metricas` (Server Component): exige sesión; lee `metricas_mensuales` y `combinaciones`; muestra las
  métricas de un mes (el más reciente o el de `?mes=AAAA-MM`) por combinación, con selector de mes, y una sección
  «Propuestas de pausa» con las filas de ese mes que la base marcó con `propuesta_pausa = true`, con texto e icono; enlace
  «Ver journal» a `/radar/journal`.
- Camino de error en las tres rutas: sin sesión → `/entrar`; sin configuración o con error de Supabase → mensaje canónico,
  sin detalle del servicio.
- Funciones puras en `apps/dashboard/lib/radar/journal.ts` y `apps/dashboard/lib/radar/metricas.ts` (filtro, etiquetas,
  CSV, mes), con sus tests.

**NO**
- La vista `journal`, su RLS y sus columnas (→ RF-26 de esta tanda, bloque 1 · Spec §6.3); esta RF no toca
  `supabase/**`.
- La vista `metricas_mensuales`, `refrescar_metricas()`, la regla de pausa RN-43 y el cálculo de `propuesta_pausa`
  (→ RF-28 de esta tanda, bloque 5 · Spec §4.3, §5.7). La UI no recalcula PF, DD ni el mínimo de operaciones.
- Un botón para aplicar una pausa o publicar parámetros: §8.3 no da a esta pantalla otra acción que «Exportar CSV»; la
  versión nueva de parámetros se publica en `/radar/parametros` (RF-36, Spec §8.3 fila «Parámetros»).
- Escribir en la base: ninguna RPC, `insert`, `update`, `upsert` ni `delete` (sin mutación: no aplica Regla D).
- `app/radar/layout.tsx`, el menú de navegación de `/radar/**` y la página `/radar` (Señales, RF-32): RF-34 no los pide;
  las dos páginas exigen la sesión por sí mismas, como `app/backtest/page.tsx`. La navegación entre las pantallas de la
  tanda la prueba el bloque de integración (skill `spec-factory` §Tanda, clase `navegación`).
- Crear o editar notas del journal (`notas_journal`): Spec §8.3 no da esa acción.
- Paginación, filtros por activo, por fecha o por combinación, orden por columna, y columnas extra en el CSV (activo,
  resultado CLP): no los pide la Spec (ver §8).
- Traducir los códigos de `motivo` (p. ej. `cluster_lleno`) a otro texto: se muestran como los guarda la base.
- Tocar `apps/dashboard/lib/formato.ts`, `lib/backtest/**`, `lib/supabase/servidor.ts`, `proxy.ts`, `components/ui/**`,
  `app/globals.css` o `package.json` (sin dependencias nuevas).
- Realtime en estas pantallas (Spec §8.3 lo pide solo en Señales).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/lib/radar/journal.ts` | crear | `ESTADOS_FILTRO`, `estadoValido`, `etiquetaEstado`, `etiquetaLado`, `COLUMNAS_JOURNAL`, `fechaDeChile`, `decimalChile`, `csvContador`, `COLUMNAS_CSV_CONTADOR` |
| `apps/dashboard/lib/radar/journal.test.ts` | crear | C7, C8 |
| `apps/dashboard/app/radar/journal/page.tsx` | crear | pantalla Journal |
| `apps/dashboard/app/radar/journal/page.test.tsx` | crear | C1 a C6 |
| `apps/dashboard/app/radar/journal/contador.csv/route.ts` | crear | descarga del CSV del contador |
| `apps/dashboard/app/radar/journal/contador.csv/route.test.ts` | crear | C9, C10 |
| `apps/dashboard/lib/radar/metricas.ts` | crear | `COLUMNAS_METRICAS`, `mesValido`, `mesElegido`, `etiquetaMes`, `etiquetaCombinacion` |
| `apps/dashboard/lib/radar/metricas.test.ts` | crear | C11 |
| `apps/dashboard/app/radar/metricas/page.tsx` | crear | pantalla Métricas y propuestas de pausa |
| `apps/dashboard/app/radar/metricas/page.test.tsx` | crear | C12 a C16 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Sin mutación: no aplica la Regla D (la exportación es un enlace de descarga por GET). Convenciones de los
tests (las de `app/backtest/page.test.tsx` y `summary.csv/route.test.ts`): `@supabase/ssr`, `next/headers` y
`next/navigation` simulados (`redirect` lanza `NEXT_REDIRECT:<ruta>`); `fetch` lanza «red prohibida en tests»;
`SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` con valores de prueba (`https://ejemplo.invalid`); el cliente doble anota
cada `from`, `select`, `eq`, `not`, `order` y responde con filas inventadas; la página se pinta con
`renderToStaticMarkup(await Page({ searchParams: Promise.resolve({...}) }))`. Usuario de prueba con
`id = 00000000-0000-4000-8000-0000000000aa`. `CANONICO` = «No pudimos completar la acción. Intenta nuevamente en unos
segundos.». Filas del journal de prueba (`J1`, `J2`, `J3`):
`J1` = `{ senal_id: '…01', senal_creada_en: '2026-03-02T21:10:00Z', activo_id: 'xauusd', lado: 'largo', estado: 'ejecutada', motivo: null, r_real: -1.45, costo_total_usd: 13.5, notas: ['Nota de la señal', 'Nota de la posición'] }` ·
`J2` = `{ senal_id: '…02', senal_creada_en: '2026-03-03T21:05:00Z', activo_id: 'xauusd', lado: 'corto', estado: 'ignorada', motivo: 'Llegué tarde a la ventana', r_real: null, costo_total_usd: null, notas: [] }` ·
`J3` = `{ senal_id: '…03', senal_creada_en: '2026-03-04T21:05:00Z', activo_id: 'btcusdt', lado: 'largo', estado: 'rechazada', motivo: 'cluster_lleno', r_real: null, costo_total_usd: null, notas: [] }`.

- **C1** · Dado un usuario con sesión y `journal` que responde `[J3, J2, J1]` · Cuando se pinta `/radar/journal` sin
  `estado` · Entonces hay una sola consulta a `from('journal')` con `select` de exactamente `COLUMNAS_JOURNAL` (`senal_id,
  senal_creada_en, activo_id, lado, estado, motivo, r_real, costo_total_usd, notas`), `order('senal_creada_en',
  { ascending: false })` y ningún `eq`; el HTML trae los encabezados «Fecha (hora de Chile)», «Activo», «Lado», «Estado»,
  «Motivo», «R real», «Costos (USD)» y «Notas»; y trae «02-03-2026 18:10» (`horaDeChile` de `J1`), «Ejecutada»,
  «Ignorada», «Rechazada», «Largo», «Corto», «Llegué tarde a la ventana», «cluster_lleno», el texto de `numero(-1.45)`,
  el de `numero(13.5)`, «Nota de la señal», «Nota de la posición» y «—» en el R y los costos de `J2`
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C1 · tabla del journal con estado, motivo, R y costos»
- **C2** · Dado la sesión de C1 · Cuando se pinta con `estado` igual a `ejecutada`, `ignorada`, `rechazada` y `vencida`
  (un render por valor) · Entonces cada consulta a `journal` trae un solo `eq('estado', <valor>)` y el `<select
  name="estado">` del formulario (`method="get"`, `action="/radar/journal"`) tiene ese valor elegido; sus opciones son
  exactamente «Todas» (valor vacío), «Ejecutada», «Ignorada», «Rechazada» y «Vencida»
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C2 · filtro por los cuatro estados de §8.3»
- **C3** · Dado la sesión de C1 · Cuando se pinta con `estado` igual a `nueva`, `abc`, `''` y con `estado` como arreglo
  `['ignorada', 'vencida']` · Entonces en los tres primeros la consulta a `journal` no trae ningún `eq`, y en el último
  trae solo `eq('estado', 'ignorada')` (el primer valor, como `filtrosValidos` de `lib/backtest/corridas.ts`)
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C3 · estado fuera de la lista se ignora»
- **C4** · Dado la sesión de C1 y `journal` que responde `[]` · Cuando se pinta `/radar/journal` · Entonces el HTML trae
  «No hay registros en el journal con ese filtro.» y no trae un elemento `<table`
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C4 · journal vacío»
- **C5** · Dado (a) un cliente sin usuario (`getUser` responde `user: null`), (b) `SUPABASE_URL` sin valor y (c) `journal`
  que responde `error: { message: 'detalle interno', code: '42501' }` · Cuando se pinta `/radar/journal` · Entonces en (a)
  la página lanza `NEXT_REDIRECT:/entrar` sin haber llamado `from('journal')`; en (b) y (c) el HTML trae `CANONICO` dentro
  de un `Alert` destructive y no trae «detalle interno», «42501» ni «SUPABASE»
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C5 · sin sesión a /entrar y error con el mensaje canónico»
- **C6** · Dado la sesión de C1 · Cuando se pinta `/radar/journal` · Entonces el HTML trae un enlace `href="/radar/journal/contador.csv"`
  con el atributo `download` y el texto «Exportar CSV para el contador», y un enlace `href="/radar/metricas"` con el texto
  «Ver métricas del mes»
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C6 · enlaces a la exportación y a las métricas»
- **C7** · Dado dos filas `{ cerrada_en: '2026-03-09T02:00:00Z', resultado_usd: -43.5, dolar_observado: 950, swap_usd: 2.5 }`
  y `{ cerrada_en: '2026-07-15T21:30:00Z', resultado_usd: 1234.5, dolar_observado: null, swap_usd: -1.2 }` · Cuando se
  llama `csvContador(filas)` · Entonces devuelve exactamente
  `"\uFEFFFecha;Resultado USD;Dólar observado;Swap USD\r\n08-03-2026;-43,50;950,00;2,50\r\n15-07-2026;1234,50;;-1,20\r\n"`
  (la primera fecha es el día del cierre en Chile, UTC−3 en marzo; la segunda, UTC−4 en julio); cada línea de datos
  calza con `/^\d{2}-\d{2}-\d{4};-?\d+,\d{2};(\d+,\d{2})?;-?\d+,\d{2}$/` (cuatro campos, coma decimal, sin punto ni
  separador de miles); y `csvContador([])` devuelve exactamente `"\uFEFFFecha;Resultado USD;Dólar observado;Swap USD\r\n"`
  · **Verifica:** `apps/dashboard/lib/radar/journal.test.ts` › «C7 · CSV del contador para Excel en Chile»
- **C8** · Dado `decimalChile` y `fechaDeChile` · Cuando se llaman con `0`, `-0.001`, `12`, `0.125`, `null` y con
  `'2026-12-31T23:30:00Z'`, `'2027-01-01T03:30:00Z'`, `null` y `'no-es-fecha'` · Entonces `decimalChile` da `'0,00'`,
  `'0,00'`, `'12,00'`, `'0,13'` y `''`; `fechaDeChile` da `'31-12-2026'`, `'01-01-2027'`, `''` y `''` (UTC−3 en verano de
  Chile) · **Verifica:** `apps/dashboard/lib/radar/journal.test.ts` › «C8 · decimales con coma y fecha de Chile»
- **C9** · Dado un usuario con sesión y `journal` que responde las dos filas de C7 · Cuando se llama `GET(new
  Request('https://ejemplo.invalid/radar/journal/contador.csv'))` · Entonces la consulta es `from('journal')` con
  `select('cerrada_en,resultado_usd,dolar_observado,swap_usd')`, `not('cerrada_en', 'is', null)` y `order('cerrada_en',
  { ascending: true })`; la respuesta es `200` con `Content-Type` `text/csv; charset=utf-8`, `Content-Disposition`
  `attachment; filename="journal-contador.csv"` y `Cache-Control` `no-store`; los tres primeros bytes de `arrayBuffer()`
  son `EF BB BF` (el BOM), y ese `arrayBuffer()` decodificado con `new TextDecoder('utf-8', { ignoreBOM: true })` es
  exactamente `csvContador` de esas filas (`response.text()` quita el BOM: no sirve para comparar)
  · **Verifica:** `apps/dashboard/app/radar/journal/contador.csv/route.test.ts` › «C9 · descarga del CSV del contador»
- **C10** · Dado (a) un cliente sin usuario, (b) `SUPABASE_PUBLISHABLE_KEY` sin valor y (c) `journal` que responde
  `error: { message: 'detalle interno', code: '42501' }` · Cuando se llama `GET` · Entonces (a) responde `307` con
  `Location` que termina en `/entrar` y sin llamar `from('journal')`; (b) y (c) responden `500` con cuerpo exactamente
  `CANONICO`, sin «detalle interno» ni «42501»
  · **Verifica:** `apps/dashboard/app/radar/journal/contador.csv/route.test.ts` › «C10 · CSV sin sesión o con error»
- **C11** · Dado `lib/radar/metricas.ts` · Cuando se llaman `mesValido` con `'2026-10'`, `'2026-13'`, `'2026-1'`, `'abc'`
  y `undefined`; `mesElegido(['2026-11-01', '2026-10-01'], <mes>)` con `'2026-10'`, `'2026-09'` y `undefined`;
  `etiquetaMes('2026-11-01')`; y `etiquetaCombinacion({ estrategia_id: 'E5', activo_id: 'xauusd', timeframe: '1d' })` ·
  Entonces `mesValido` da `'2026-10-01'`, `null`, `null`, `null` y `null`; `mesElegido` da `'2026-10-01'`, `'2026-09-01'`
  y `'2026-11-01'` (sin `mes`, el primero de la lista, que viene del más nuevo al más viejo); `etiquetaMes` da
  «noviembre de 2026» (formateado en UTC: es un dato solo fecha, RNF-07); y `etiquetaCombinacion` da «E5 · xauusd · 1d»
  · **Verifica:** `apps/dashboard/lib/radar/metricas.test.ts` › «C11 · mes elegido y etiquetas»
- **C12** · Dado un usuario con sesión; `combinaciones` que responde `C1 = { id: '…c1', estrategia_id: 'E5', activo_id:
  'xauusd', timeframe: '1d' }` y `C2 = { id: '…c2', estrategia_id: 'E5', activo_id: 'btcusdt', timeframe: '4h' }`; y
  `metricas_mensuales` que responde, en este orden, `M1 = { combinacion_id: '…c1', mes: '2026-11-01', operaciones: 3,
  profit_factor: 1.8, drawdown_max_pct: 2.4, expectativa_r: 0.35, acierto_pct: 66.7, ignoradas_ganadoras: 1,
  salidas_regla_dura_al_objetivo: 0, propuesta_pausa: false, motivo_pausa: null }`, `M2` (de `…c2`, `mes: '2026-11-01'`,
  `operaciones: 2`, las demás métricas `null`, `propuesta_pausa: false`) y `M3` (de `…c1`, `mes: '2026-10-01'`,
  `operaciones: 4`, `profit_factor: 9.87`, las demás `null`, `propuesta_pausa: false`) · Cuando se pinta `/radar/metricas`
  sin `mes` · Entonces hay una consulta a `from('metricas_mensuales')` con `select` de exactamente `COLUMNAS_METRICAS`
  (`combinacion_id, mes, operaciones, profit_factor, drawdown_max_pct, expectativa_r, acierto_pct, ignoradas_ganadoras,
  salidas_regla_dura_al_objetivo, propuesta_pausa, motivo_pausa`) y `order('mes', { ascending: false })`, y otra a
  `from('combinaciones')` con `select('id, estrategia_id, activo_id, timeframe')`; el HTML trae el título «Métricas de
  noviembre de 2026», los encabezados «Combinación», «Operaciones», «PF», «DD máx.», «Expectativa (R)», «Acierto»,
  «Ignoradas que ganaron» y «Salidas por regla dura que habrían llegado al objetivo», las filas «E5 · xauusd · 1d» y «E5 ·
  btcusdt · 4h», y de `M1` los textos de `numero(1.8)`, `porcentaje(2.4)`, `numero(0.35)` y `porcentaje(66.7)`; trae un
  `<select name="mes">` con las opciones «noviembre de 2026» y «octubre de 2026», y un enlace `href="/radar/journal"` con
  el texto «Ver journal»; y no trae el texto de `numero(9.87)` (la fila de octubre no se muestra)
  · **Verifica:** `apps/dashboard/app/radar/metricas/page.test.tsx` › «C12 · métricas del mes más reciente por combinación»
- **C13** · Dado los datos de C12 · Cuando se pinta con `mes` igual a `'2026-10'`, a `'2026-13'` y a `'2026-09'` · Entonces
  con `'2026-10'` el título es «Métricas de octubre de 2026», la tabla trae el texto de `numero(9.87)` y no trae «E5 ·
  btcusdt · 4h»; con `'2026-13'` se muestra noviembre como en C12; con `'2026-09'` el HTML trae «No hay métricas para ese
  mes.» y no trae `<table`
  · **Verifica:** `apps/dashboard/app/radar/metricas/page.test.tsx` › «C13 · selector de mes»
- **C14** · Dado los datos de C12, pero `M1` con `profit_factor: 2.1`, `propuesta_pausa: true` y `motivo_pausa: 'Texto de
  prueba del motivo'`, y `M2` con `profit_factor: 0.5`, `operaciones: 10`, `drawdown_max_pct: 30` y `propuesta_pausa: false`
  · Cuando se pinta `/radar/metricas` · Entonces la sección con el título «Propuestas de pausa» trae «E5 · xauusd · 1d», el
  texto «Propuesta de pausa» junto a un icono `<svg` de lucide y «Texto de prueba del motivo», en un elemento cuya clase
  contiene `semaforo-ambar`, y no trae «E5 · btcusdt · 4h» (la UI muestra lo que decidió la base y no recalcula RN-43); y
  con `propuesta_pausa: false` en todas las filas, la sección trae «Sin propuestas de pausa este mes.»
  · **Verifica:** `apps/dashboard/app/radar/metricas/page.test.tsx` › «C14 · propuestas de pausa tal como las deja la base»
- **C15** · Dado `metricas_mensuales` que responde `[]` · Cuando se pinta `/radar/metricas` sin `mes` · Entonces el HTML
  trae el título «Métricas del mes» y «Todavía no hay métricas mensuales.», sin `<table`
  · **Verifica:** `apps/dashboard/app/radar/metricas/page.test.tsx` › «C15 · sin métricas todavía»
- **C16** · Dado (a) un cliente sin usuario, (b) `SUPABASE_URL` sin valor, (c) `metricas_mensuales` que responde
  `error: { message: 'detalle interno', code: '42P01' }` y (d) `combinaciones` que responde ese mismo error · Cuando se pinta
  `/radar/metricas` · Entonces (a) lanza `NEXT_REDIRECT:/entrar` sin llamar `from('metricas_mensuales')`; (b), (c) y (d)
  traen `CANONICO` en un `Alert` destructive, sin «detalle interno» ni «42P01»
  · **Verifica:** `apps/dashboard/app/radar/metricas/page.test.tsx` › «C16 · sin sesión a /entrar y error con el mensaje canónico»
- **C17** · Dado la rama construida · Cuando se corre, desde la raíz del repo,
  `grep -rnE --exclude-dir=.fabrica --include='*.ts' --include='*.tsx' --exclude='*.test.ts' --exclude='*.test.tsx' "\.(rpc|insert|update|upsert|delete)\(" apps/dashboard/app/radar/journal apps/dashboard/app/radar/metricas apps/dashboard/lib/radar/journal.ts apps/dashboard/lib/radar/metricas.ts`
  y `grep -rnE --exclude-dir=.fabrica "@radix-ui|asChild|\"use client\"|'use client'" apps/dashboard/app/radar/journal apps/dashboard/app/radar/metricas apps/dashboard/lib/radar/journal.ts apps/dashboard/lib/radar/metricas.ts`
  (las dos búsquedas solo recorren esas carpetas y archivos de `apps/dashboard/`)
  · Entonces los dos no imprimen nada (código de salida `1`): las pantallas solo leen, son Server Components y no usan
  Radix; y `git diff origin/dev...HEAD --stat -- 'apps/dashboard/lib/formato.ts' 'apps/dashboard/lib/supabase/servidor.ts' 'apps/dashboard/components/ui' 'apps/dashboard/package.json' ':(exclude).fabrica'`
  no imprime nada · **Verifica:** esos tres comandos (no es vitest: buscan en el texto del código y en el diff)

## 6. Riesgos y supuestos
- **Riesgo · datos:** ninguna escritura a la base ni a n8n; las tres rutas solo leen con la clave `publishable` y la sesión
  del usuario, bajo RLS (C17). El CSV lleva resultados en USD de operaciones reales de Sergio: se genera por pedido, sin
  caché (`no-store`), y nunca se guarda en el servidor.
- **Riesgo · seguridad:** si `metricas_mensuales` es una vista materializada, Postgres no le aplica RLS: su acceso depende de
  los `grant` que ponga RF-28 (legible solo por `authenticated` y nunca por `anon`). Esta RF no lo arregla ni lo rodea;
  queda dicho para RF-28 y para el revisor de seguridad.
- **Riesgo · dependencia:** si RF-28 queda PARCIAL o bloqueada al construir el bloque 8, `metricas_mensuales` no existirá
  en la base: `/radar/metricas` mostrará el mensaje canónico (C16) y `/radar/journal` sigue sin cambios, porque son rutas
  separadas. Los tests usan mocks y pasan igual: la integración (INT-1) es la que lo detecta.
- **Nivel esperado: bajo** por esta RF (páginas, `lib` pura y tests; no toca `app/api/**`, `supabase/**`, el proxy ni
  `package.json`). Lo subiría a **medio** pasar de 400 líneas de código sin contar tests (`frenos.limite_lineas_riesgo`). La
  tanda completa sale **alta** por `supabase/migrations/**` de otros bloques (`riesgo.reglas_proyecto`).
- **S1 · fecha de la señal:** en la tabla, `senal_creada_en` con `horaDeChile` (fecha y hora de Chile, RNF-07); la hora de
  Nueva York se muestra en Señales, no aquí (RNF-07 «cuando aplica»).
- **S2 · fecha del CSV:** la fecha del cierre (`cerrada_en`) convertida al día de Chile (America/Santiago) y escrita
  `dd-mm-aaaa`, sin hora: el dólar observado que guarda `cerrar_posicion()` es «del día» del cierre (Spec §7.7), y Excel en
  Chile lee `dd-mm-aaaa` como fecha.
- **S3 · números del CSV:** resultado USD, dólar observado y swap con dos decimales fijos (redondeo de `toFixed(2)`), coma
  decimal, sin separador de miles y sin signo en un cero (`-0.001` → `0,00`); un valor nulo (p. ej. `dolar_observado`
  vacío mientras D-06 no se resuelva) es un campo vacío. El swap va con el signo que guardó la base (positivo = se pagó,
  `01-spec-RF-26.md` S9).
- **S4 · formato del archivo:** UTF-8 con BOM (`\uFEFF`) para que Excel lea la tilde de «Dólar», `;` como separador
  (el separador de listas de Windows en Chile), `\r\n` entre líneas, encabezado `Fecha;Resultado USD;Dólar observado;Swap USD`
  con los nombres de Spec §7.7 y nombre de archivo `journal-contador.csv`. Sin la línea `sep=;` (con ella Excel ignora el BOM).
- **S5 · qué filas van al CSV:** las de `journal` con `cerrada_en` no nulo (una por operación cerrada, Spec §7.7 «por
  operación»), de la más vieja a la más nueva, sin el filtro de estado de la pantalla.
- **S6 · columnas de `metricas_mensuales`:** RF-28 (bloqueada) aún no las fija. Esta spec usa `combinacion_id`, `mes`
  (`date`, primer día del mes UTC), las métricas de RF-28 en Spec §4.3 con los nombres de `backtests` (`operaciones`,
  `profit_factor`, `drawdown_max_pct`, `expectativa_r`, `acierto_pct`) y dos nuevos (`ignoradas_ganadoras`,
  `salidas_regla_dura_al_objetivo`), más `propuesta_pausa boolean` y `motivo_pausa text`. Si la spec rehecha de RF-28 elige
  otros nombres, mandan los suyos y esta spec se ajusta (P1).
- **S7 · combinación en pantalla:** «<estrategia> · <activo> · <timeframe>» con los `id` de `combinaciones` (como la tabla de
  Corridas usa los `id`); una fila de `metricas_mensuales` cuyo `combinacion_id` no está en la respuesta de `combinaciones`
  muestra «—» en «Combinación».
- **S8 · roles:** dueño y lector ven lo mismo; la pantalla no lee `usuarios` ni decide por rol: lo que cada uno ve lo
  filtra la RLS de la vista (`01-spec-RF-26.md` C16). Un `authenticated` sin fila en `usuarios` ve las tablas vacías (C4, C15).
- **S9 · textos de interfaz:** los rótulos, títulos y mensajes de vacío de C1 a C16 los fija esta spec (Spec §8.3 da las
  zonas, no los textos); están en español, en segunda persona y sin exclamaciones (Spec §8.1).

## 7. Preguntas abiertas
- P1 · ¿La spec rehecha de RF-28 usará las columnas de S6 para `metricas_mensuales` (una fila por combinación y mes, con
  `propuesta_pausa` por fila)? Si Sergio responde en RF-28 P3 que la pausa es de todo el radar y va una sola vez, la
  sección «Propuestas de pausa» de C14 cambia y esta spec se rehace con esa respuesta · **Bloquea:** no · **Se resuelve
  con:** `01-spec-RF-28.md` rehecha con las «Respuestas» del issue (DF-047) · Spec §4.3 RF-28 («por combinación»).
- P2 · ¿El CSV del contador lleva solo las cuatro columnas de Spec §7.7, o también el activo y el resultado en CLP para
  identificar cada operación? · **Bloquea:** no · **Se resuelve con:** Spec §7.7 y RF-34; mientras, solo las cuatro (S4).
- P3 · ¿El CSV trae todas las operaciones cerradas o solo las de un año tributario? · **Bloquea:** no · **Se resuelve
  con:** Spec §7.7 (DJ 1929, F22); mientras, todas (S5).

## 8. Fuera de la Spec
- Filtros del journal por activo, fecha o combinación, paginación y orden por columna: §8.3 solo pide filtrar por estado.
- Columnas extra en el CSV (activo, resultado CLP) y un filtro por año tributario (P2, P3).
- Una acción para aplicar la propuesta de pausa desde esta pantalla: RN-43 dice que Sergio la aplica como versión nueva
  de parámetros, y §8.3 pone esa acción en la pantalla Parámetros.
