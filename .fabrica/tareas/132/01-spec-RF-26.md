# Spec · tarea 132 · RF-26 · RPC `cerrar_posicion`, cálculo del cierre en radar-core y vista `journal`

Estado: LISTA

- **Interfaz:** IF-02 (capa de datos y núcleo, sin pantalla) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 1/10 de la tanda (esquema del radar, RLS, RPC, Realtime; base)

## 1. Objetivo
Cuando el dueño cierra una posición en el broker, la base la registra en una sola llamada y calcula ahí mismo el R real,
el R planificado, el deslizamiento (`slippage_r`), el costo total, los días, el resultado en USD y en CLP. La fórmula
vive en `radar-core` y se repite igual en plpgsql, con un test que prueba que las dos dan lo mismo. La vista `journal`
junta cada señal con su posición y sus notas, para que la vean el dueño y el lector (RF-34 la mostrará).

## 2. Contexto (fuentes)
- RF-26 (Spec §4.3): `cerrar_posicion(posicion_id, precio, motivo, swap_usd, captura_url)` y cálculo en radar-core de
  R real, R planificado vs real, costo total, días en mercado, resultado USD y dólar observado del día (§7.7). Listo
  cuando: un stop con gap registra `slippage_r`; la vista `journal` (señales ⋈ posiciones) muestra ejecutadas,
  ignoradas y rechazadas con motivo.
- Spec §6.4, fila `cerrar_posicion`: «→ `posiciones` · Calcula R con radar-core (en la Edge Function `cerrar`) o en SQL
  plpgsql con la misma fórmula; test de igualdad». Esta spec toma la segunda vía (plpgsql) y el test de igualdad es un
  fixture común a vitest y pgTAP (S1).
- Spec §6.3: `posiciones` (estados `abierta, breakeven, reducida, cerrada`; `motivo_cierre {stop, tp, be, trail, t15,
  t25, ema50, gap, manual}`; columnas `precio_cierre`, `swap_usd`, `costo_total_usd`, `r_planificado`, `r_real`,
  `slippage_r`, `dias`, `resultado_usd`, `dolar_observado`, `resultado_clp`, `captura_url`, `cerrada_en`) y la fila
  «Vistas»: `journal` (señales ⋈ posiciones ⋈ notas).
- Spec §4.2 Flujo C (al cerrar, RPC `cerrar_posicion()` → radar-core calcula R real, costos, días, USD y dólar observado
  → vista `journal`).
- Spec §7.7 y RT-10: `cerrar_posicion()` guarda `dolar_observado` del día y `resultado_clp`; el journal da fecha,
  resultado USD, dólar observado y swap por operación. **D-06** (Spec §15): mientras no se decida la fuente,
  «`dolar_observado` se ingresa a mano al cerrar» (S6).
- RN-32 (Spec §5.6): «stop ejecutado con gap → recalcular R real y registrar slippage». Spec §1.3 Puerta 3 mide
  «slippage ≤ 0,1R» (S4).
- Spec §1.5 regla 2 (lo que se opera es lo que se backtesteó), regla 7 (toda señal queda en el journal con motivo) y
  regla 10 (la base decide). RNF-02 (determinista).
- Código medido (FA-48): el R neto del backtest está en `packages/radar-core/src/motor/simular.ts` (`cerrar`, líneas
  131-169): `resultado = bruto − costos − financiación` y `r_neto = resultado ÷ riesgo_usd`, con 1R =
  `pasos × |nivel − stop| × valorPorPaso` (`tipos.ts:112`) y financiación positiva = se pagó (`tipos.ts:110`). Los días UTC
  salen de `diaUtc` (`tipos.ts:179`). Precedente de una regla en dos copias (TS y plpgsql) atadas por un fixture:
  `packages/radar-core/fixtures/clasificacion/filas.json`, `supabase/tests/0004_backtests.test.sql` y
  `packages/backtest/src/clasificacion-fixture.test.ts`. `activos.valor_por_paso` existe (`0002_backtest.sql:26`); la
  semilla de `activos` no lo llena (`supabase/seed.sql:12`). No existe ninguna vista en `supabase/migrations/`.
- Specs hermanas del bloque 1: `01-spec-RF-20.md` (tablas en `0012`; `authenticated` y `service_role` sin `UPDATE`
  directo en `posiciones`; Realtime en `posiciones`), `01-spec-RF-25.md` (`0013`; `decidir_senal` crea la posición y
  guarda el motivo de «ignorada» en `senales.motivo_rechazo`, su S4). `01-spec-RF-24.md` deja a esta spec el R real y el
  `slippage_r` del stop con gap (su §3 NO, «→ #132 · RF-26») y su S1 fija la numeración `0014` para RF-26.
  `01-spec-RF-23.md` S4 lee `r_real` y `resultado_usd` de las posiciones cerradas para la escalera.
- Skills `plataforma-datos` (RPC `security definer`, `search_path` fijo, `es_dueno()`, nunca `UPDATE` directo, pgTAP por
  RPC con el caso que rechaza) y `stack-app` (radar-core TS puro, sin `node:*`, sin `Date.now()`; `pnpm deno:check` si
  se toca radar-core; tests co-ubicados).
- `docs/brain/supabase.md`: en la nube de la fábrica no hay Docker; el pgTAP lo mide el job `pgtap` de
  `.github/workflows/supabase-test.yml` en el PR.
- Mapa: RF-26 sin ⚠. Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- Función pura `calcularCierre` en `packages/radar-core/src/motor/cierre.ts`, exportada desde `mod.ts`, que recibe los
  datos de la posición y del cierre (S2) y devuelve `riesgoUsd`, `rPlanificado`, `rReal`, `slippageR` (o `null`),
  `costoTotalUsd`, `dias`, `resultadoUsd` y `resultadoClp` (o `null`), con las fórmulas de S3 a S6 y S10. Sin
  `Date.now()`, sin azar, sin imports `node:`, `npm:` ni `jsr:`. Lanza error con datos imposibles (S7).
- Fixture `packages/radar-core/fixtures/cierre/casos.json` con al menos 7 casos escritos a mano (entrada y resultado
  esperado), que cubren: largo con stop con gap, largo con stop exacto, corto con stop con gap, corto con objetivo y
  swap negativo (abono), largo con `be`, largo con salida a mercado (`t25`), y uno con `dolar_observado` y otro sin él.
- RPC `public.cerrar_posicion(posicion_id uuid, precio numeric, motivo text, swap_usd numeric, captura_url text,
  dolar_observado numeric default null)`, `security definer`, `set search_path = ''`, ejecutable solo por `authenticated`
  y que rechaza a quien no sea `es_dueno()`. En una sola transacción pasa la posición a `cerrada` y guarda
  `cerrada_en = now()`, `precio_cierre`, `motivo_cierre`, `swap_usd`, `captura_url`, `dolar_observado` y los campos
  calculados con la misma fórmula de `calcularCierre` (S1, S6).
- Validaciones de la RPC: solo cierra posiciones `abierta`, `breakeven` o `reducida`; `precio > 0`; `motivo` dentro de
  `motivo_cierre` de §6.3; `swap_usd` no nulo; `dolar_observado` nulo o `> 0`; activo con `valor_por_paso > 0`. Si algo
  falla: error y la posición sin cambios.
- Vista `public.journal`, `security_invoker = true`, una fila por cada fila de `senales` (S8), unida a su posición (si
  tiene) y a sus notas de `notas_journal` (las de la señal y las de su posición), con las columnas de C14. Solo `SELECT`
  para `authenticated`; nada para `anon`.
- Test de igualdad (S1): vitest de `calcularCierre` contra el fixture; pgTAP de la RPC contra los mismos casos; y un
  vitest que comprueba que el pgTAP trae el `id` de cada caso del fixture.

**NO**
- Crear `posiciones`, `senales`, `notas_journal`, sus RLS o Realtime (→ RF-20 de esta tanda, bloque 1 · Spec §6.3); esta
  migración va después de `0012` y `0013` y no las edita.
- `decidir_senal`, `limite_posiciones()` y `vencer_senales()` (→ RF-25 de esta tanda, bloque 1 · Spec §6.4).
- La Edge Function `cerrar` (Spec §6.4 da la vía plpgsql como alternativa; S1).
- `mover_stop()`, la tabla `violaciones`, «Mantengo» con motivo y el registro de `desviacion` (Spec §6.4 y §4.2 Flujo D;
  no los pide RF-26). La vista solo muestra `desviacion` y `motivo_desviacion` tal como estén.
- Detectar el gap desde el guardián (→ RF-24 de esta tanda, bloque 3 · su S6: el guardián no evalúa `gap`).
- Bajar el dólar observado del Banco Central o del SII (D-06 pendiente, Spec §15).
- Botón «Cerré», formulario, Regla D y mensaje canónico (→ RF-33 de esta tanda, bloque 8 · Spec §4.3); la página del
  journal, sus filtros y el CSV (→ RF-34, bloque 8); `metricas_mensuales` (→ RF-28, bloque 5).
- Recalcular los costos del modelo de RN-15 en el cierre real: `activos` no guarda el costo por instrumento
  (`spread_costo` no lo sube `subir.ts`) y el precio real ya trae el spread (S5).
- Cambiar `simular.ts`, `costos.ts`, `financiacion.ts` u otro archivo de `packages/radar-core/src/motor/` que no sea
  `cierre.ts`; tocar migraciones existentes; cambiar `supabase/seed.sql`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/cierre.ts` | crear | `calcularCierre` y sus tipos (S2 a S7, S10) |
| `packages/radar-core/src/motor/cierre.test.ts` | crear | vitest de C1 a C5 |
| `packages/radar-core/fixtures/cierre/casos.json` | crear | casos del test de igualdad (C3, C8) |
| `packages/radar-core/src/mod.ts` | modificar | exportar `calcularCierre` y sus tipos |
| `packages/backtest/src/cierre-fixture.test.ts` | crear | vitest de C6 (ata el fixture al pgTAP) |
| `supabase/migrations/0014_radar_cerrar_posicion.sql` | crear | `cerrar_posicion()` y vista `journal` |
| `supabase/tests/0014_radar_cerrar_posicion.test.sql` | crear | pgTAP de C7 a C16 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Sin pantalla ni mutación desde la UI: no aplican Regla D ni el mensaje canónico; el camino de error es el
rechazo de Postgres (C11, C12) y el error de `calcularCierre` (C4). Los pgTAP (C7 a C16) corren con
`pnpm supabase test db` contra la base local (migraciones y semilla), dentro de `begin … rollback`; en la nube de la
fábrica no hay Docker y quedan NO VERIFICABLE en la sesión: los mide el job `pgtap` de `supabase-test.yml` en el PR. Datos
de prueba inventados e insertados como `postgres` en la transacción del test: un usuario `dueno`, uno `lector` y uno sin
fila en `usuarios` (correos `@ejemplo.invalid`); una fila vigente en `parametros` como la de `01-spec-RF-25.md` §5 (para
el trigger `limite_posiciones()`); activos de prueba `pruebaa`, `pruebab` y `pruebac` con el `valor_por_paso` del caso y
fuera de todo clúster; cada posición se inserta con su señal `ejecutada` (`senales.entrada` = entrada del plan) y se
cierra antes de insertar la siguiente, para no tocar el límite de 3. Los números se comparan con tolerancia `1e-6`.

- **C1** · Dado una posición `largo` con entrada del plan `2000`, `entrada_real = 2001`, `stop_inicial = 1970`,
  `stop_actual = 1970`, `objetivo = 2060`, `pasos = 10`, `valor_por_paso = 0.1`, `abierta_en = 2026-03-02T21:30:00Z`
  · Cuando se llama `calcularCierre` con `precio = 1960`, `motivo = 'gap'`, `swap_usd = 2.5`,
  `cerrada_en = 2026-03-09T02:00:00Z` y `dolar_observado = 950` · Entonces devuelve `riesgoUsd = 30`,
  `resultadoUsd = -43.5`, `rReal = -1.45`, `rPlanificado = -1`, `slippageR = 0.333333…` (1/3), `costoTotalUsd = 13.5`,
  `dias = 7` y `resultadoClp = -41325`
  · **Verifica:** `packages/radar-core/src/motor/cierre.test.ts` › «C1 · stop con gap registra slippage_r»
- **C2** · Dado una posición `corto` con entrada del plan `100`, `entrada_real = 100`, `stop_inicial = 110`,
  `stop_actual = 110`, `objetivo = 80`, `pasos = 5`, `valor_por_paso = 1`, `abierta_en = 2026-04-01T21:00:00Z` · Cuando
  se llama `calcularCierre` con `precio = 80`, `motivo = 'tp'`, `swap_usd = -1.2`, `cerrada_en = 2026-04-01T23:00:00Z` y
  `dolar_observado = null` · Entonces devuelve `riesgoUsd = 50`, `resultadoUsd = 101.2`, `rReal = 2.024`,
  `rPlanificado = 2`, `slippageR = 0`, `costoTotalUsd = -1.2`, `dias = 0` y `resultadoClp = null`; y con la posición
  `largo` de C1 pero `entrada_real = 2000`, `precio = 2015`, `motivo = 't25'`, `swap_usd = 4` y
  `cerrada_en = 2026-03-27T21:30:00Z` devuelve `resultadoUsd = 11`, `rReal = 0.366667` (11/30), `rPlanificado = 0.5`,
  `slippageR = null`, `costoTotalUsd = 4` y `dias = 25`
  · **Verifica:** `packages/radar-core/src/motor/cierre.test.ts` › «C2 · objetivo en corto con abono y salida a mercado»
- **C3** · Dado el fixture `packages/radar-core/fixtures/cierre/casos.json` · Cuando se corre `calcularCierre` con la
  entrada de cada caso · Entonces el fixture tiene ≥ 7 casos con `id` distinto, cubre los escenarios de §3 SÍ (al menos
  un caso con cada `motivo` `gap`, `stop`, `tp`, `be` y `t25`, al menos un `corto` y un `largo`, uno con
  `dolar_observado` y uno sin él), y cada campo de salida coincide con el esperado escrito a mano (tolerancia `1e-6`;
  `null` donde el caso dice `null`)
  · **Verifica:** `packages/radar-core/src/motor/cierre.test.ts` › «C3 · casos del fixture»
- **C4** · Dado la posición de C1 · Cuando se llama `calcularCierre` con `precio = 0`; con `pasos = 0`; con
  `valor_por_paso = 0`; con `stop_inicial` igual a la entrada del plan; con `cerrada_en` anterior a `abierta_en`; y con
  `dolar_observado = 0` · Entonces cada llamada lanza un error (`toThrow`)
  · **Verifica:** `packages/radar-core/src/motor/cierre.test.ts` › «C4 · datos imposibles lanzan error»
- **C5** · Dado cada caso del fixture · Cuando se calcula · Entonces se cumple
  `rReal = rPlanificado − costoTotalUsd ÷ riesgoUsd` y `rReal = resultadoUsd ÷ riesgoUsd` (tolerancia `1e-9`); en los
  casos con `entrada_real` = entrada del plan, precio = nivel de la orden (o salida a mercado) y `swap_usd ≥ 0`,
  `costoTotalUsd ≥ 0`; y llamar dos veces con la misma entrada da el mismo resultado (`toEqual`)
  · **Verifica:** `packages/radar-core/src/motor/cierre.test.ts` › «C5 · propiedades: identidad de R y determinismo»
- **C6** · Dado el fixture y `supabase/tests/0014_radar_cerrar_posicion.test.sql` · Cuando corre el test · Entonces los
  dos archivos existen y el texto del pgTAP contiene el `id` literal de cada caso del fixture; y
  `packages/radar-core/src/motor/cierre.ts` no contiene `from 'node:`, `from 'npm:`, `from 'jsr:` ni `Date.now(`
  · **Verifica:** `packages/backtest/src/cierre-fixture.test.ts` › «C6 · fixture, pgTAP y radar-core puro»
- **C7** · Dado el catálogo de la base con `0014_radar_cerrar_posicion.sql` aplicada · Cuando se consulta · Entonces
  existe `public.cerrar_posicion(uuid, numeric, text, numeric, text, numeric)` con `prosecdef = true` y `proconfig` que
  contiene `search_path=""`; `has_function_privilege` con `execute` es `true` para `authenticated` y `false` para `anon`
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C7 · cerrar_posicion security definer y permisos»
- **C8** · Dado, por cada caso del fixture, una posición con sus datos de entrada y `abierta_en = now() − interval '<dias
  del caso> days'` · Cuando el dueño (`role authenticated`, `sub` = su id) llama `cerrar_posicion(<id>, <precio>,
  <motivo>, <swap_usd>, 'https://ejemplo.invalid/captura.png', <dolar_observado>)` · Entonces la fila queda
  `estado = 'cerrada'`, `cerrada_en` no nulo, `precio_cierre`, `motivo_cierre`, `swap_usd`, `captura_url` y
  `dolar_observado` iguales a lo enviado, y `r_planificado`, `r_real`, `slippage_r`, `costo_total_usd`, `dias`,
  `resultado_usd` y `resultado_clp` iguales a los esperados del caso (tolerancia `1e-6`; `null` donde el caso dice `null`)
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C8 · igualdad con radar-core caso por caso»
- **C9** · Dado una posición `largo` del activo `pruebaa` con entrada del plan `2000`, `stop_inicial = 1970` y
  `stop_actual = 1970` · Cuando el dueño la cierra con `motivo = 'stop'` y `precio = 1962` (el broker la llenó bajo el
  stop) · Entonces `slippage_r` es mayor que `0` e igual a `8 ÷ 30` (`(1970 − 1962) ÷ |2000 − 1970|`); y con
  `precio = 1970` en otra posición igual, `slippage_r = 0`
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C9 · un stop con gap registra slippage_r»
- **C10** · Dado posiciones en `breakeven` y en `reducida` · Cuando el dueño llama `cerrar_posicion` con datos válidos ·
  Entonces ambas quedan `cerrada` con `r_real` no nulo
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C10 · breakeven y reducida también se cierran»
- **C11** · Dado una posición `abierta` · Cuando el dueño llama `cerrar_posicion` con `precio = 0`, con `precio = null`,
  con `motivo = 'perdida'`, con `swap_usd = null`, con `dolar_observado = 0`, y aparte con un `uuid` que no está en
  `posiciones`, con una posición ya `cerrada` y con una posición cuyo activo tiene `valor_por_paso = null` · Entonces cada
  llamada lanza error (`throws_ok`) y, de vuelta como `postgres`, cada posición sigue con su `estado`, `precio_cierre`,
  `r_real` y `cerrada_en` de antes
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C11 · datos inválidos o posición cerrada se rechazan»
- **C12** · Dado una posición `abierta` · Cuando la intenta cerrar un usuario `lector` (`role authenticated`, `sub` = su
  id) y otro `authenticated` sin fila en `usuarios` · Entonces ambas llamadas lanzan error y la posición sigue `abierta`; y
  como `anon` la llamada lanza `42501`
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C12 · solo el dueño cierra»
- **C13** · Dado la misma base · Cuando se lee `pg_class` de `public.journal` y sus permisos · Entonces es una vista
  (`relkind = 'v'`) cuyo `reloptions` contiene `security_invoker=true`; `authenticated` tiene solo `SELECT` y `anon` no
  tiene ninguno (`table_privs_are`)
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C13 · journal con security_invoker y solo lectura»
- **C14** · Dado la misma base · Cuando se inspecciona `public.journal` (`has_column`) · Entonces tiene las columnas
  `senal_id`, `senal_creada_en`, `activo_id`, `estrategia_id`, `lado`, `estado`, `motivo`, `entrada`, `stop`, `objetivo`,
  `posicion_id`, `entrada_real`, `abierta_en`, `cerrada_en`, `precio_cierre`, `motivo_cierre`, `swap_usd`,
  `costo_total_usd`, `r_planificado`, `r_real`, `slippage_r`, `dias`, `resultado_usd`, `dolar_observado`,
  `resultado_clp`, `captura_url`, `desviacion`, `motivo_desviacion` y `notas` (de tipo `text[]`)
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C14 · columnas del journal»
- **C15** · Dado tres señales nuevas en el test: una `ejecutada` con su posición cerrada por `cerrar_posicion`, una
  `ignorada` con `motivo_rechazo = 'Llegué tarde a la ventana'` y una `rechazada` con `motivo_rechazo = 'cluster_lleno'`;
  y dos filas en `notas_journal`, una con el `senal_id` de la ejecutada (`'Nota de la señal'`) y otra con el
  `posicion_id` de su posición (`'Nota de la posición'`) · Cuando el dueño hace
  `select * from public.journal where senal_id in (<las tres>)` · Entonces hay exactamente 3 filas, una por señal; la
  ejecutada trae su `posicion_id`, `r_real`, `slippage_r`, `resultado_usd`, `dolar_observado`, `swap_usd` y `cerrada_en`
  iguales a los de `posiciones`, y `notas` contiene las dos notas; la ignorada trae `estado = 'ignorada'`,
  `motivo = 'Llegué tarde a la ventana'` y `posicion_id` nulo; la rechazada trae `estado = 'rechazada'`,
  `motivo = 'cluster_lleno'` y `posicion_id` nulo
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C15 · journal con ejecutadas, ignoradas y rechazadas con motivo»
- **C16** · Dado las tres señales de C15 · Cuando cuentan las filas de `public.journal` con esos `senal_id` el `lector` y
  el usuario sin fila en `usuarios` (los dos con `role authenticated`), y cuando `anon` hace `select` de la vista ·
  Entonces el lector ve 3, el usuario sin fila ve 0 y `anon` recibe `42501`
  · **Verifica:** `supabase/tests/0014_radar_cerrar_posicion.test.sql` › «C16 · el journal respeta RLS»
- **C17** · Dado la rama con el cambio construido · Cuando se corre `pnpm deno:check` · Entonces sale con código `0`
  (radar-core sigue compilando en Deno con `cierre.ts` exportado desde `mod.ts`)
  · **Verifica:** ese comando (no es vitest: es el chequeo de Deno que pide la skill `stack-app` al tocar radar-core)

## 6. Riesgos y supuestos
- **Riesgo · datos:** la migración, al llegar a `dev`, se aplica en `iapro-dev` por `supabase-deploy.yml` y, al llegar a
  `main`, en prd (aún no existe, ADR-004). `cerrar_posicion` es la única vía para pasar una posición a `cerrada` y no hay
  RPC que la reabra: un cierre con un precio mal tipeado queda así (irreversible desde la app). Hoy `iapro-dev` no tiene
  posiciones reales. Ningún test toca un proyecto remoto (RT-08): pgTAP solo en la base local o en el runner del CI.
- **Riesgo · seguridad:** una vista sin `security_invoker` corre con los permisos de su dueño y salta la RLS de
  `senales` y `posiciones` (C13, C16); una RPC sin `search_path = ''` o sin `es_dueno()` dejaría cerrar a un lector
  (C7, C12).
- **Nivel esperado: alto** — `supabase/migrations/**` es alto (`riesgo.reglas_proyecto` y skill `plataforma-datos`); además
  cambia una transición de `posiciones` (al menos medio). `packages/radar-core/src/motor/cierre.ts` suma medio
  (`riesgo.reglas_proyecto`, motor compartido con el radar). Nada lo baja; lo mergea Sergio.
- **S1 · vía y test de igualdad:** Spec §6.4 permite radar-core en una Edge Function `cerrar` o plpgsql «con la misma
  fórmula; test de igualdad». Se elige plpgsql (una llamada, una transacción, sin función nueva que desplegar) y
  `calcularCierre` en radar-core con el mismo cálculo. La igualdad se prueba como en la clasificación de la Tanda 1: un
  fixture común con el resultado escrito a mano, vitest (C3), pgTAP (C8) y un vitest que ata los dos archivos (C6).
- **S2 · entrada de `calcularCierre`:** `lado`, entrada del plan (`senales.entrada`), `entrada_real`, `stop_inicial`,
  `stop_actual`, `objetivo`, `pasos` (de `posiciones`), `valor_por_paso` (de `activos`), `abierta_en`, y del cierre
  `precio`, `motivo`, `swap_usd`, `cerrada_en` y `dolar_observado` (o `null`). Fechas ISO en UTC, como el resto del motor.
  Los nombres de los campos en TS los elige el constructor; los criterios usan los de la base.
- **S3 · R real y resultado:** con `sg = +1` en largo y `−1` en corto, 1R en USD es
  `riesgo_usd = |entrada del plan − stop_inicial| × pasos × valor_por_paso` y
  `resultado_usd = sg × (precio − entrada_real) × pasos × valor_por_paso − swap_usd`; `r_real = resultado_usd ÷ riesgo_usd`.
  Es la fórmula del backtest (`simular.ts` `cerrar`: 1R con el nivel de la orden y el stop; R neto = resultado ÷ 1R), con el
  costo del modelo reemplazado por lo real: el precio real ya trae el spread y el swap real reemplaza a la financiación
  simulada (S5). Así `r_real` es comparable con el `r_neto` del backtest y es lo que lee la escalera de RF-23 (su S4).
- **S4 · R planificado y slippage:** el nivel de la orden en el broker es `stop_actual` para `stop`, `gap`, `be` y `trail`,
  y `objetivo` para `tp`; `t15`, `t25`, `ema50` y `manual` cierran a mercado y no tienen nivel.
  `r_planificado = sg × (nivel − entrada del plan) ÷ |entrada del plan − stop_inicial|` (con `nivel = precio` en las salidas
  a mercado): el R que habría dado el plan sin costos. `slippage_r = sg × (nivel − precio) ÷ |entrada del plan −
  stop_inicial|` solo cuando hay nivel (positivo = peor que la orden, así se lee «slippage ≤ 0,1R» de la Puerta 3), y
  `null` en las salidas a mercado. Ver P1.
- **S5 · costo total:** `costo_total_usd = (r_planificado − r_real) × riesgo_usd` = deslizamiento de entrada + deslizamiento
  de salida + swap. Puede ser negativo si el broker llenó mejor que la orden o el swap fue abono; la propiedad «costos nunca
  negativos» del motor sigue valiendo para `costoOperacionUsd`, que esta RF no usa. Ver P2.
- **S6 · dólar observado:** D-06 dice que, mientras no se decida la fuente, se ingresa a mano al cerrar; la firma de
  §4.3 y §6.4 no trae ese dato. Se agrega como sexto parámetro opcional `dolar_observado numeric default null`: la llamada
  con los cinco de la Spec sigue valiendo. `resultado_clp = resultado_usd × dolar_observado`; sin dólar, los dos quedan
  `null`. Ver P3.
- **S7 · datos imposibles:** `precio ≤ 0`, `pasos ≤ 0`, `valor_por_paso ≤ 0` o nulo, entrada del plan igual a
  `stop_inicial` (1R = 0), `cerrada_en` antes de `abierta_en` y `dolar_observado ≤ 0` son error, nunca un número.
- **S8 · filas del journal:** una por señal, en cualquier estado (también `nueva`, `vencida` o `cancelada`); RF-34 filtra.
  §1.5 regla 7 pide que toda señal quede en el journal y RF-26 nombra ejecutadas, ignoradas y rechazadas sin excluir las
  otras. `motivo` = `senales.motivo_rechazo` (donde RF-25 guarda también el de «ignorada», su S4). `notas` = los `texto` de
  `notas_journal` de la señal y de su posición, en orden de `creado_en`.
- **S9 · signo del swap:** `swap_usd` positivo = se pagó, negativo = abono, igual que `financiacion_usd` del backtest
  (`tipos.ts:110`). La pantalla «Cerré» (RF-33) tiene que pedirlo así. Ver P4.
- **S10 · días:** `dias` = fecha UTC de `cerrada_en` menos fecha UTC de `abierta_en` (días calendario, como `diaUtc` del
  motor y el «día 15 calendario desde el llenado» de RN-10).
- **S11 · numeración:** `0014`, después de `0012` (RF-20) y `0013` (RF-25); la misma que da `01-spec-RF-24.md` S1.

## 7. Preguntas abiertas
- P1 · ¿El `slippage_r` mide solo la salida contra el nivel de la orden (stop u objetivo), positivo cuando es peor, y es
  nulo en las salidas a mercado (S4)? Es la cifra que mide la Puerta 3 («slippage ≤ 0,1R») · **Bloquea:** no ·
  **Se resuelve con:** Spec §1.3 Puerta 3, RN-32 y RF-26; mientras, S4.
- P2 · ¿«Costo total» es todo lo que el cierre real perdió frente al plan (deslizamientos y swap, S5), o solo el swap? ·
  **Bloquea:** no · **Se resuelve con:** Spec §6.3 (`costo_total_usd` sin fórmula) y RF-26; mientras, S5.
- P3 · ¿El dólar observado entra como sexto parámetro opcional de `cerrar_posicion` (S6), o la firma de §6.4 se queda con
  cinco y el dólar se carga después por otra vía? · **Bloquea:** no · **Se resuelve con:** Spec §15 D-06 y §7.7; mientras, S6.
- P4 · ¿El swap que ingresa Sergio va con signo positivo cuando lo pagó (como el backtest), aunque el estado de cuenta de
  OANDA lo muestre negativo? · **Bloquea:** no · **Se resuelve con:** Spec §7.3 y RF-33; mientras, S9.

## 8. Fuera de la Spec
- La Spec no da la fórmula de `r_planificado`, `slippage_r` ni `costo_total_usd`: esta spec las fija en S4 y S5 con el
  código del backtest como referencia, y quedan para que Sergio las confirme (P1, P2).
- La firma de `cerrar_posicion` en §4.3 y §6.4 no trae el dólar observado que D-06 manda ingresar a mano al cerrar (S6, P3).
- No hay forma de corregir un cierre mal ingresado (no existe una RPC de corrección en §6.4). Si Sergio la quiere, es una
  RF nueva para la Spec.
