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
