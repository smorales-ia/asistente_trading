# Spec · tarea 152 · RF-20 · Ajustes del esquema del radar (Tanda 3, bloque 1)

Estado: LISTA

- **Interfaz:** IF-02 (transversal: base de datos y CLI del backtest) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 1/7 (esquema y RPC; base) · Tanda con llave `radar-tanda3-20261229`

## 1. Objetivo
Llevar el esquema del radar que ya está en `dev` a lo que fijan las respuestas de §4.6 para RF-20: una nota del journal
cuelga de una sola cosa, `activos` guarda las columnas espejo que faltaban (y `pnpm backtest subir` las copia), el
oro, EUR/USD y BTC traen su ticker y su bolsa, y `parametros` parte con la versión 1 igual a `params.yaml`. Es la base
que leen `detectar`, los avisos y las pantallas del resto de la tanda; aquí no se decide nada nuevo.

## 2. Contexto (fuentes)
- Spec §4.7 (Tanda 3): alcance «solo la diferencia» con §4.6; reglas «migraciones 0001 a 0022 no se editan, desde la
  0023, con su pgTAP» y «no cambia ninguna regla de trading, parámetro pre-registrado ni criterio»; fila de RF-20 en la
  guía. **RF-20 tiene ⚠ en el mapa** (dos definiciones: §4.3 y §4.7): no chocan; §4.3 es el requisito original (ya
  construido en 0012) y §4.7 es la lista de ajustes. Manda §4.6.
- Spec §4.6 «Para todas las RF» › **Activos** (columnas `clase`, `stop_tope_pct`, `paso_unidad` y la unidad del costo;
  `subir` las copia junto con `spread_costo`; la misma migración carga `instrumento_vivo` y `broker`: `XAUUSD` y `EURUSD`
  en `OANDA`, `BTCUSDT` en `BINANCE`).
- Spec §4.6 Bloque 1 › RF-20 · P1 (explicación y paso a `notificada` solo por RPC) · RF-20 · P2 (`check` en
  `notas_journal`) · RF-25 · P3 (versión 1 de `parametros` por la migración de RF-20, copia exacta de `params.yaml`, con
  prueba de igualdad; «la fila vigente») · RF-23 · P8 (`clase` y `stop_tope_pct` como columnas espejo de `activos`) ·
  RF-36 · P2 (`emergencia` en `parametros`).
- Spec §6.2 `activos` (columnas y regla «Espejo de `instruments.yaml`; `pnpm backtest subir` lo sincroniza») · Spec §6.3
  `parametros` («La versión 1 es copia exacta de `params.yaml`, cargada por migración») y `notas_journal` («exactamente
  uno, con `check`»).
- ADR-017 «Lo que cambia un supuesto» › Esquema (la misma lista).
- Código medido (FA-48): `supabase/migrations/0012_radar_esquema.sql:194-200` (`notas_journal` sin `check`) ·
  `0002_backtest.sql:19-40` (`activos` sin `clase`, `stop_tope_pct`, `paso_unidad` ni unidad del costo) ·
  `0005_backtests_storage.sql:33-43` (filas de los 9 activos, `instrumento_vivo` y `broker` vacíos) ·
  `0022_radar_parametros.sql:9` (`emergencia` **ya existe**) y `:13` (índice único `parametros_una_vigente`) ·
  `packages/backtest/src/subir.ts:46-49` (`ESPEJO_ACTIVOS` no copia `spread_costo` ni las columnas nuevas) ·
  `packages/backtest/src/subir.test.ts:222,242` (el caso «C5» de RF-12 exige que **no** viajen `spread_costo` ni `clase`:
  §4.6 lo cambia) · `packages/backtest/config/instruments.yaml` (`clase`, `stop_tope_pct`, `paso_unidad` y
  `costo_por_operacion: {valor, unidad}` por activo) · `0019_radar_redactar.sql:77` (la explicación ya se escribe dentro
  de una RPC).
- Skill `plataforma-datos` (migración nueva y numerada, pgTAP en `supabase/tests/`, nunca `UPDATE` directo, nunca un
  proyecto remoto desde un test) · skill `stack-app` (tests co-ubicados, Vitest, `params.yaml` es pre-registrado y alto).
- Pedido: sin adjuntos. Respuestas del issue: «las de la Spec §4.6, una por una» (issue.md §Respuestas).

## 3. Alcance
**SÍ**
- Una migración nueva `0023` que agrega a `notas_journal` un `check` que exige exactamente uno de `posicion_id` y
  `senal_id` no nulo (§4.6 RF-20 · P2).
- En la misma migración, cuatro columnas nuevas en `activos`, todas admiten nulo: `clase` (texto), `stop_tope_pct`
  (numérico), `paso_unidad` (texto) y `spread_costo_unidad` (texto, la unidad de `spread_costo`, S1) (§4.6 «Activos»).
- En la misma migración, `instrumento_vivo` y `broker` de tres activos: `xauusd` → `XAUUSD`/`OANDA`, `eurusd` →
  `EURUSD`/`OANDA`, `btcusdt` → `BTCUSDT`/`BINANCE` (§4.6 «Activos» · §6.2).
- En la misma migración, la versión 1 de `parametros`: `contenido` = copia exacta de `params.yaml` en JSON, `vigente =
  true`, `emergencia = false` y `motivo` no vacío; se inserta solo si la tabla no tiene filas (S5), y la secuencia queda
  de modo que la siguiente versión sea la 2 (§4.6 RF-25 · P3 · §6.3).
- Una prueba de igualdad (Vitest) entre el JSON de la versión 1 escrito en la migración y `params.yaml` leído con el
  lector del backtest (§4.6 RF-25 · P3).
- `pnpm backtest subir` copia a cada activo, además de lo que ya copia: `clase`, `stop_tope_pct` y `paso_unidad` desde
  `instruments.yaml`, y `spread_costo` / `spread_costo_unidad` desde `costo_por_operacion.valor` / `.unidad` (S2); sin
  el dato en el yaml manda `null`. Nunca manda `instrumento_vivo` ni `broker` (§4.6 «Activos»).
- El caso existente «C5 · activos espejo de instruments.yaml» de `subir.test.ts` se ajusta a lo anterior (§4.6 cambia lo
  que exigía RF-12).
- Su pgTAP nuevo `supabase/tests/0023_radar_esquema_ajustes.test.sql`.
- Los pgTAP existentes que insertan una versión vigente propia de `parametros` (7 archivos de §4) agregan, antes de esa
  inserción, un borrado de `public.parametros` dentro de su transacción, para no chocar con la versión 1 de la migración
  en el índice `parametros_una_vigente` ni con la regla de una por mes; no se cambia ninguna de sus afirmaciones (§4.7:
  «sus pruebas siguen pasando»).

**NO**
- Editar o borrar las migraciones 0001 a 0022, ni `supabase/seed.sql` (§4.7 «Reglas de esta tanda»).
- Tocar `packages/backtest/config/params.yaml` o `instruments.yaml` (pre-registrados, §4.7; skill `stack-app`).
- La columna `emergencia` de `parametros`: ya existe (`0022_radar_parametros.sql:9`), cumple RF-36 · P2 y no se toca.
- RF-20 · P1 ya se cumple (`0012` no da `UPDATE` sobre `senales` a `authenticated` ni a `service_role`; `redactar`
  escribe por la RPC de 0019): no se agrega nada. El paso a `notificada` dentro de `marcar_notificacion` (→ RF-29,
  bloque 3 de esta tanda #152 · Spec §4.6 INT-1 · P4).
- Que `detectar` lea `clase`, `stop_tope_pct` y la unidad del costo de `activos` en vez de sus mapas fijos
  (`supabase/functions/detectar/procesar.ts:58-70`) (→ RF-23, bloque 2 de esta tanda #152 · Spec §4.6 RF-23 · P8).
- Mostrar `paso_unidad` en el aviso 🟢 (→ RF-29, bloque 3 de #152 · Spec §4.6 RF-29 · P3) y el gráfico según
  `activos.broker` (→ RF-32, bloque 6 de #152 · Spec §4.6 INT-1 · P1).
- `mover_stop()`, el motivo `no_llenada` y el sexto dato de `cerrar_posicion` (→ RF-26, bloque 1 de #152 · Spec §4.6
  RF-26 · P3, RF-33 · P1).
- «El mismo mes» en hora de Chile en `nueva_version_parametros` (→ RF-36, bloque 6 de #152 · Spec §4.6 RF-36 · P1).
- `instrumento_vivo` y `broker` de los otros 6 activos (S6) y un `check` de valores permitidos en las columnas nuevas
  (§8).
- Cargar por migración `clase`, `stop_tope_pct`, `paso_unidad`, `spread_costo` o su unidad (los copia `subir`, §4.6; P1).
- Tipos TypeScript generados, `docs/` (incluido `docs/brain/supabase.md`) y cualquier archivo de `apps/` o de
  `supabase/functions/`.
- RF-22, RF-25, RF-35, RF-38 y RF-39 (§4.7 «Fuera»).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0023_radar_esquema_ajustes.sql` | crear | `check` de `notas_journal`; 4 columnas en `activos`; `instrumento_vivo`/`broker` de 3 activos; versión 1 de `parametros` |
| `supabase/tests/0023_radar_esquema_ajustes.test.sql` | crear | pgTAP de C1..C5 |
| `packages/backtest/src/parametros-v1.test.ts` | crear | prueba de igualdad de C6 |
| `packages/backtest/src/subir.ts` | modificar | `ESPEJO_ACTIVOS` y el armado del cuerpo del PATCH de `activos` |
| `packages/backtest/src/subir.test.ts` | modificar | ajustar el caso «C5 · activos espejo…» y casos de C8..C10 |
| `supabase/tests/0012_radar_esquema.test.sql` | modificar | borrar `parametros` antes de su inserción vigente (C11) |
| `supabase/tests/0013_radar_decidir_senal.test.sql` | modificar | ídem |
| `supabase/tests/0014_radar_cerrar_posicion.test.sql` | modificar | ídem |
| `supabase/tests/0016_radar_guardian.test.sql` | modificar | ídem |
| `supabase/tests/0017_radar_notificaciones.test.sql` | modificar | ídem |
| `supabase/tests/0020_radar_riesgo_abierto.test.sql` | modificar | ídem |
| `supabase/tests/integracion_radar.test.sql` | modificar | ídem, antes de la llamada a `nueva_version_parametros` de C10 (1) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Los pgTAP corren con `pnpm supabase test db` contra la base local (todas las migraciones + semilla),
dentro de `begin … rollback`; en la nube de la fábrica no hay Docker y quedan NO VERIFICABLE en la sesión: los mide el
job `pgtap` de `.github/workflows/supabase-test.yml` en el PR. Sin pantalla ni mutación desde la UI: no aplican Regla D
ni el mensaje canónico; el camino de error es el rechazo de Postgres (C1) y el dato ausente en el yaml (C10).
- **C1** · Dado la base local con `0023` aplicada, una señal y una posición insertadas como `postgres` · Cuando se
  inserta en `notas_journal` (a) una nota con `senal_id` y `posicion_id` a la vez y (b) una nota con los dos nulos ·
  Entonces ambos inserts fallan con `23514`; y (c) una nota solo con `senal_id` y (d) una solo con `posicion_id` entran
  (`lives_ok`) · **Verifica:** `supabase/tests/0023_radar_esquema_ajustes.test.sql` › «C1 · notas_journal exige exactamente uno»
- **C2** · Dado la misma base · Cuando se inspecciona `public.activos` · Entonces existen `clase` (`text`),
  `stop_tope_pct` (`numeric`), `paso_unidad` (`text`) y `spread_costo_unidad` (`text`) (`col_type_is`), las cuatro sin
  `not null` (`col_is_null`), y la política `activos_leer` sigue siendo la única de la tabla (`policies_are`)
  · **Verifica:** `supabase/tests/0023_radar_esquema_ajustes.test.sql` › «C2 · columnas espejo nuevas en activos»
- **C3** · Dado la base local recién creada (migraciones + semilla) · Cuando se leen `instrumento_vivo` y `broker` de
  `activos` · Entonces `xauusd` = (`XAUUSD`, `OANDA`), `eurusd` = (`EURUSD`, `OANDA`), `btcusdt` = (`BTCUSDT`,
  `BINANCE`) y `spx`, `ndx`, `dax`, `usdjpy`, `ethusdt`, `xagusd` tienen los dos en `null`
  · **Verifica:** `supabase/tests/0023_radar_esquema_ajustes.test.sql` › «C3 · instrumento_vivo y broker por migración»
- **C4** · Dado la base local recién creada · Cuando se lee `public.parametros` · Entonces hay exactamente 1 fila, con
  `version = 1`, `vigente = true`, `emergencia = false`, `btrim(motivo) <> ''`; las claves de primer nivel de `contenido`
  son exactamente `capital`, `riesgo`, `topes`, `portafolio`, `entrada`, `stop`, `objetivo`, `gestion`, `robustez`,
  `salidas`, `fin_de_semana`, `veto_macro`, `e1`, `e2`, `e3`, `e4`, `e5`, `periodos` y `estadistica` (19); y
  `contenido #>> '{capital,base_usd}' = '5000'`, `contenido #>> '{e5,ventana_velas,4h}' = '1512'`,
  `contenido #>> '{estadistica,semilla}' = '20261113'`
  · **Verifica:** `supabase/tests/0023_radar_esquema_ajustes.test.sql` › «C4 · versión 1 de parametros»
- **C5** · Dado la base del C4 y un usuario `dueno` (correo `@ejemplo.invalid`) con su `request.jwt.claims` · Cuando
  llama `nueva_version_parametros('{"prueba": 1}', 'Prueba de secuencia', true)` · Entonces la fila devuelta tiene
  `version = 2` y `vigente = true`, y la fila `version = 1` queda con `vigente = false` y el mismo `contenido`
  · **Verifica:** `supabase/tests/0023_radar_esquema_ajustes.test.sql` › «C5 · la siguiente versión es la 2»
- **C6** · Dado `supabase/migrations/0023_radar_esquema_ajustes.sql` y `packages/backtest/config/params.yaml` · Cuando
  el test extrae el único bloque entre `$params_v1$` y `$params_v1$` de la migración, lo parsea con `JSON.parse` y lo
  compara con `leerConfiguracion().params` (`packages/backtest/src/config.ts`) · Entonces la migración trae ese bloque
  exactamente 1 vez y los dos objetos son iguales (`toEqual`)
  · **Verifica:** `packages/backtest/src/parametros-v1.test.ts` › «C6 · la versión 1 es copia exacta de params.yaml»
- **C7** · Dado la migración nueva · Cuando se corre
  `grep -cE "where not exists \(select 1 from public\.parametros\)" supabase/migrations/0023_radar_esquema_ajustes.sql` ·
  Entonces la salida es `1` (la versión 1 se inserta solo si la tabla está vacía; en `iapro-dev` con filas previas la
  migración no choca con `parametros_una_vigente`) · **Verifica:** ese comando, tras construir (es texto SQL: pgTAP no
  puede volver a correr una migración ya aplicada).
- **C8** · Dado `pnpm backtest subir` con la `config/` real del paquete y el `fetch` doble del test · Cuando sincroniza
  los activos · Entonces el cuerpo del PATCH de `spx` trae `clase: "indice"`, `stop_tope_pct: 2.5`, `paso_unidad:
  "USD/pt"`, `spread_costo: 1`, `spread_costo_unidad: "pt"`; el de `xauusd`, `"oro"`, `2.5`, `"oz"`, `0.5`, `"usd"`; el
  de `btcusdt`, `"cripto"`, `null`, `"BTC"`, `0.15`, `"pct"`; y en los 9 activos esos cinco valores son los de su entrada
  en `instruments.yaml` (`costo_por_operacion.valor` y `.unidad` para los dos últimos)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «RF-20 · C8 · subir copia clase, tope, unidad del paso y costo»
- **C9** · Dado la misma corrida de C8 · Cuando se leen las claves del cuerpo de cada uno de los 9 PATCH a `activos` ·
  Entonces son exactamente `paso`, `valor_por_paso`, `minimo_nocional`, `margen_pct`, `permite_corto`,
  `session_close_utc`, `tasa_largo`, `tasa_corto`, `tasa_revisada_el`, `tasa_fuente`, `no_visto`, `clase`,
  `stop_tope_pct`, `paso_unidad`, `spread_costo`, `spread_costo_unidad` y, si el activo está en un clúster, `cluster`;
  ninguno trae `instrumento_vivo`, `broker`, `id`, `nombre`, `fuente_datos` ni `costo_por_operacion` (el caso existente
  «C5 · activos espejo de instruments.yaml» queda con esta lista)
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «C5 · activos espejo de instruments.yaml»
- **C10** · Dado una copia de la `config/` en una carpeta temporal donde `xauusd` no trae `costo_por_operacion` ni
  `paso_unidad` · Cuando corre `subir` · Entonces termina con `codigo: 0` y el PATCH de `xauusd` trae `spread_costo: null`,
  `spread_costo_unidad: null` y `paso_unidad: null`
  · **Verifica:** `packages/backtest/src/subir.test.ts` › «RF-20 · C10 · sin costo en el yaml manda null»
- **C11** · Dado la rama con `0023` · Cuando corre el job `pgtap` (`pnpm supabase test db`) · Entonces todos los archivos
  de `supabase/tests/` terminan sin fallos (incluidos 0012, 0013, 0014, 0016, 0017, 0020, 0022 e `integracion_radar`);
  y para cada uno de los 7 archivos de §4 marcados «borrar `parametros`», el comando
  `git diff -U0 origin/dev...HEAD -- <archivo> ':(exclude).fabrica' | grep -c '^+.*delete from public\.parametros'` da
  `1` o más, y `git diff -U0 origin/dev...HEAD -- <archivo> ':(exclude).fabrica' | grep -E '^-[^-]' | grep -c 'parametros'`
  da `0` · **Verifica:** el job `pgtap` del PR y esos dos comandos por archivo, tras construir.
- **C12** · Dado la rama de la tanda · Cuando se corre
  `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'` · Entonces
  la salida es vacía (ninguna migración 0001…0022 se modifica ni se borra); y `node scripts/producto/supabase-validar.mjs`
  termina con código 0 y una línea que empieza con `OK · supabase/:`
  · **Verifica:** esos dos comandos, tras construir.
- **C13** · Dado la migración nueva · Cuando se corre
  `grep -ciE "create (or replace )?function" supabase/migrations/0023_radar_esquema_ajustes.sql` · Entonces da `0` (los
  ajustes de RF-20 no crean funciones ni RPC; un `do $$ … $$` anónimo no cuenta) · **Verifica:** ese comando, tras construir.

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** `0023` se aplica en `iapro-dev` cuando el PR llega a `dev` (job `desplegar` de
  `supabase-deploy.yml`) y en prd al llegar a `main` (prd aún no existe, ADR-004). Una vez en `dev` no se edita: un error
  se arregla con otra migración. Escribe en `iapro-dev`: (a) el `check` de `notas_journal` hace fallar la migración si
  hay una nota con 0 o 2 dueños (nadie escribe `notas_journal` hoy: no hay RPC y `authenticated` no tiene `insert`,
  `0012:238-249`); (b) pisa `instrumento_vivo` y `broker` de 3 filas de `activos`; (c) inserta la versión 1 de
  `parametros` si la tabla está vacía. Ningún test toca un proyecto remoto (RT-08).
- **Riesgo de integración:** después del despliegue, `clase`, `stop_tope_pct`, `paso_unidad`, `spread_costo` y
  `spread_costo_unidad` quedan en `null` en `iapro-dev` hasta que corra `pnpm backtest subir` (workflow
  `backtest-corrida.yml`, paso «Repetir un bloque y subir sus corridas»). RF-23 (bloque 2) va a leerlas: su spec y INT-1
  deben contarlo (P1). Al llenarse `spread_costo`, el tamaño que calcula `detectar` empieza a incluir el costo (hoy usa 0,
  `procesar.ts:128`): es lo que pide RNF-01, no un cambio de regla.
- **Riesgo de operación:** la versión 1 queda con `creado_en` = hora de la migración, y `nueva_version_parametros`
  cuenta las filas del mes (`0022:40-45`): ese mes Sergio solo publica otra versión marcando emergencia.
- **Riesgo de seguridad:** ninguno nuevo; no hay tablas, políticas, permisos ni funciones nuevas (C2, C13). La CLI sigue
  sin imprimir la clave ni el cuerpo de una respuesta (`subir.ts:9`).
- **Nivel esperado: alto** — `supabase/migrations/**` (skill `plataforma-datos` §revisor-riesgo y
  `riesgo.reglas_proyecto`). `packages/backtest/src/**` y `supabase/tests/**` son bajos; nada lo baja. Lo subiría aún
  más (bloqueante) tocar `packages/backtest/config/**` o una migración 0001–0022.
- **S1** · El nombre `spread_costo_unidad` es técnico: §6.2 dice «`spread_costo` (con su unidad)» y §4.6 «la unidad del
  costo», sin nombre de columna. Sus valores son los de `instruments.yaml` (`pt`, `usd`, `pips`, `pct`), el mismo
  vocabulario de `Costo.unidad` en `packages/radar-core/src/motor/tipos.ts:43`.
- **S2** · `spread_costo` = `costo_por_operacion.valor` de `instruments.yaml` (medio spread + slippage por lado, RN-15,
  cabecera del yaml línea 5), igual a como `detectar` ya lo usa como `Costo.valor` (`procesar.ts:128`).
- **S3** · La versión 1 es la vigente: §4.6 RF-25 · P3 habla de «la fila vigente» y de que la carga la migración; sin ella
  vigente, `detectar` y `decidir_senal` no tendrían parámetros.
- **S4** · RF-20 toma la `0023` por ser la base del bloque 1 (como en la Tanda 2, spec 132 RF-20 S4); RF-26 y las demás
  migraciones de la tanda van de la `0024` en adelante.
- **S5** · Se inserta solo con la tabla vacía porque `parametros_una_vigente` (`0022:13`) rechazaría una segunda vigente
  y la migración fallaría en `iapro-dev` si allí ya se publicó una versión con la pantalla de RF-36. En ese caso la
  versión 1 no se carga en `dev` (P2).
- **S6** · Solo los tres activos que nombra §4.6 reciben `instrumento_vivo` y `broker`; los demás no operan en vivo
  (§4.6 INT-1 · P1).
- **S7** · El pgTAP (`supabase/tests/*.test.sql`) lo escribe el constructor: el candado del probador no lo deja
  (precedente: `supabase/tests/integracion_radar.test.sql:9`). El probador escribe los Vitest de C6, C8, C9 y C10.

## 7. Preguntas abiertas
- P1 · ¿La migración debe cargar también `clase`, `stop_tope_pct`, `paso_unidad`, `spread_costo` y su unidad de los 9
  activos, para que `iapro-dev` no quede con esas columnas vacías hasta la próxima `subir`? · **Bloquea:** no · **Se
  resuelve con:** Spec §4.6 «Activos» («`pnpm backtest subir` las copia»): esta spec no las carga por migración; RF-23 e
  INT-1 lo tienen en cuenta.
- P2 · Si `iapro-dev` ya tiene filas en `parametros` al desplegar, ¿se deja sin versión 1 o se agrega como versión
  nueva no vigente? · **Bloquea:** no · **Se resuelve con:** S5 (se deja como está; la vigente de `dev` sigue mandando)
  · Spec §6.3 `parametros` (una vigente).

## 8. Fuera de la Spec
- Un `check` de valores permitidos en `activos.clase` o `activos.spread_costo_unidad`: §6.2 no fija el conjunto.
- `instrumento_vivo` y `broker` de `spx`, `ndx`, `dax`, `usdjpy`, `ethusdt` y `xagusd`: §4.6 no los da.
