# Spec · tarea 152 · RF-26 · `mover_stop()` solo a favor y cierre `no_llenada` (ajuste de la Tanda 3)

Estado: LISTA

- **Interfaz:** IF-02 (capa de datos, sin pantalla) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 1/7 de la tanda (esquema y RPC; base)

## 1. Objetivo
Dos ajustes en la base para el dueño del Radar: una RPC `mover_stop()` que solo deja mover el stop a favor y, si se
intenta en contra, no lo mueve y deja la marca de desviación en la posición; y el motivo de cierre `no_llenada` para la
orden que se colocó y nunca se activó (la señal queda `cancelada` y la posición, sin resultado). Lo demás de RF-26 ya
está en `dev` y cumple §4.6: no se toca.

## 2. Contexto (fuentes)
- **RF-26** (Spec §4.3) y su fila de la guía de la Tanda 3 (Spec §4.7: «`mover_stop()` (solo a favor, con marca de
  desviación); motivo de cierre `no_llenada`; sexto dato opcional de `cerrar_posicion`; signo del swap»). Mapa: RF-26 ⚠
  por dos definiciones (§4.3 línea 378 y §4.7 línea 673); leídas las dos, no chocan: §4.7 solo lista qué revisar contra
  §4.6, y §4.6 manda (Spec §4.6 encabezado · ADR-017 decisión 2).
- **Respuestas que mandan** (Spec §4.6 «Bloque 1»): RF-26 · P1 (`slippage_r` solo la salida contra el nivel de la orden,
  positivo si fue peor, vacío a mercado), P2 (costo total = deslizamiento de entrada + de salida + swap; puede ser
  negativo), P3 (dólar observado = sexto dato opcional; sin él, el resultado en pesos vacío y el cierre igual), P4 (swap
  positivo si se pagó y negativo si se abonó) y «no estaba preguntado» (`no_llenada`: la señal queda `cancelada` y la
  posición sin resultado y fuera de las métricas). Spec §4.6 «Bloque 8», RF-33 · P1: «la RPC `mover_stop()` va en RF-26 y
  el botón en RF-33. Solo a favor: en compra el stop solo sube y en venta solo baja. En contra se rechaza y queda la marca
  de desviación con su motivo en la posición; no se crea una tabla nueva».
- **Spec §6.3** `posiciones`: `motivo_cierre {stop, tp, be, trail, t15, t25, ema50, gap, manual, no_llenada}`,
  `desviacion bool`, `motivo_desviacion`; «el stop solo sube (largo) o baja (corto) con `mover_stop()`: en contra se
  rechaza y queda `desviacion` con su motivo (no hay tabla `violaciones`)»; «`no_llenada`: la orden colocada nunca se
  activó; la señal pasa a `cancelada` y la posición queda sin resultado y fuera de las métricas». `senales.estado`
  incluye `cancelada`.
- **Spec §6.4**: `mover_stop(posicion_id, nuevo_stop)` → `posiciones`, «Solo a favor (largo: sube; corto: baja); en
  contra se rechaza y queda `desviacion` con su motivo en la posición». `cerrar_posicion(posicion_id, precio, motivo,
  swap_usd, captura_url, dolar_observado)`, «el sexto dato es opcional».
- **Spec §1.5 regla 8** (el stop solo se mueve a favor) y **regla 10** (la base decide; la UI solo muestra y captura).
  Spec §4.2 Flujo C («Ejecuté» = coloqué la orden). Spec §8.3 fila «Posiciones» («Cerré» con «No se llenó» · «Mover stop»
  solo a favor) es de RF-33.
- **Spec §4.7 «Reglas de esta tanda»**: 0001–0022 no se editan; todo cambio de esquema va en una migración nueva desde
  la 0023, con su pgTAP; lo que ya cumple no se toca y sus pruebas siguen pasando.
- **ADR-017** (lista «Cierre de posiciones»: `mover_stop()` y su botón; motivo `no_llenada`; sexto dato de
  `cerrar_posicion`). Ninguna RO de `docs/brain/reglas/` aplica.
- **Skills de proyecto:** `plataforma-datos` (RPC `security definer`, `set search_path = ''`, `es_dueno()`, nunca
  `UPDATE` directo a `posiciones`, pgTAP por RPC con el caso que rechaza, migración nueva numerada); `reglas-proyecto`
  (cero lógica de negocio en la UI; la máquina de estados vive en Postgres).
- **Código medido en `dev` (FA-48):**
  - Ya cumple, no se toca: sexto dato opcional (`supabase/migrations/0014_radar_cerrar_posicion.sql:22`,
    `dolar_observado numeric default null`; `resultado_clp` null sin dólar, líneas 122-123); signo del swap
    (`0014…:96`, `resultado = … − swap_usd`; comentario de columna en `0012_radar_esquema.sql:151`); `slippage_r` de P1
    (`0014…:106`, null sin nivel); costo total de P2 (`0014…:119`, `(r_plan − r_real) × 1R`, sin piso en 0). Mismas
    fórmulas en `packages/radar-core/src/motor/cierre.ts:94-100`, atadas por `packages/radar-core/fixtures/cierre/casos.json`
    y por `supabase/tests/0014_radar_cerrar_posicion.test.sql` (plan 90).
  - Falta: `mover_stop()` no existe en ninguna migración (Grep `mover_stop` en `supabase/`: solo la acción
    `mover_stop_be` del guardián, `0016_radar_guardian.sql:106`). El `check` de `motivo_cierre` no tiene `no_llenada`
    (`0012_radar_esquema.sql:135`) y `cerrar_posicion` lo rechaza (`0014…:63-65`) y exige precio y swap (`0014…:59-72`).
  - `posiciones` ya trae `desviacion boolean not null default false` y `motivo_desviacion text` (`0012…:146-147`); la
    vista `journal` ya los muestra (`0014…:166-167`). `authenticated` y `service_role` no tienen `UPDATE` en
    `posiciones` (`0012…:233-244`). Ningún trigger corre en `update` de `posiciones` (`limite_posiciones` es
    `before insert`, `0013_radar_decidir_senal.sql:110-111`).
  - Quien lee el resultado de una posición cerrada ya ignora un `resultado_usd` nulo: `riesgo_abierto` suma con `sum()`
    (`0020_radar_riesgo_abierto.sql:23`) y `detectar` salta los no finitos (`supabase/functions/detectar/procesar.ts:244`).
  - `scripts/producto/supabase-validar.mjs:42` exige números de migración correlativos desde 0001.
- Specs hermanas: ninguna `01-spec-*.md` de la tanda 152 existe aún; Grep `→ #152` en `.fabrica/tareas/` sin resultados.
  Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- Migración nueva `0024_radar_mover_stop_no_llenada.sql` (S1) que no edita ninguna de 0001–0022.
- El `check` de `posiciones.motivo_cierre` pasa a aceptar `no_llenada` además de los nueve motivos actuales, y sigue
  rechazando cualquier otro texto.
- RPC `public.mover_stop(posicion_id uuid, nuevo_stop numeric) returns public.posiciones`, `security definer`,
  `set search_path = ''`, ejecutable solo por `authenticated` y que rechaza (`42501`) a quien no sea `es_dueno()`:
  - Solo actúa sobre posiciones `abierta`, `breakeven` o `reducida`.
  - **A favor** (largo: `nuevo_stop > stop_actual`; corto: `nuevo_stop < stop_actual`): guarda
    `stop_actual = nuevo_stop` y no toca `desviacion` ni `motivo_desviacion`.
  - **En contra** (largo: `nuevo_stop < stop_actual`; corto: `nuevo_stop > stop_actual`): no mueve el stop, termina sin
    error y deja `desviacion = true` y `motivo_desviacion = 'stop_en_contra'` (S2, S3).
  - `nuevo_stop` igual al actual, nulo, `≤ 0`, `NaN` o infinito: error `22023` y la posición sin cambios (S4).
  - Devuelve la fila de la posición tal como queda; quien llama sabe que se rechazó porque `stop_actual` vuelve distinto
    de `nuevo_stop` (S3).
- `cerrar_posicion()` se redefine (`create or replace`, misma firma de seis datos) para aceptar `motivo = 'no_llenada'`:
  en la misma transacción pasa la posición a `cerrada` con `cerrada_en = now()`, `motivo_cierre = 'no_llenada'` y la
  `captura_url` recibida, deja en `null` `precio_cierre`, `swap_usd`, `dolar_observado`, `r_planificado`, `r_real`,
  `slippage_r`, `costo_total_usd`, `dias`, `resultado_usd` y `resultado_clp`, y pasa su señal a `cancelada`. Con
  `no_llenada` no exige `precio`, `swap_usd` ni `valor_por_paso` y no guarda los que vengan (S5).
- Con los otros nueve motivos, `cerrar_posicion()` se comporta exactamente igual que hoy (fórmulas, validaciones y
  errores de `0014`).
- pgTAP nuevo `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` con C2 a C13.

**NO**
- Editar las migraciones `0001`–`0022` (Spec §4.7 «Reglas de esta tanda»), y en particular
  `0014_radar_cerrar_posicion.sql` y su pgTAP `supabase/tests/0014_radar_cerrar_posicion.test.sql`, que deben seguir
  pasando sin cambios (C14).
- Tocar `packages/radar-core/` (`cierre.ts`, su test o `fixtures/cierre/casos.json`): `no_llenada` no tiene cálculo (la
  posición queda sin resultado) y lo demás de `calcularCierre` ya cumple §4.6 (S6).
- Cambiar el estado de la posición a `breakeven` al mover el stop, validar el stop nuevo contra el precio de mercado o
  contra el objetivo, o guardar un historial de movimientos: §6.3 y §6.4 no lo piden (va a §8).
- Exigir que la señal haya vencido para aceptar `no_llenada` (S7).
- «Mantengo» con motivo del guardián y su tope de una desviación al mes (Spec §4.2 Flujo D): no lo pide RF-26 ni su
  fila de §4.7.
- Botón «Mover stop», opción «No se llenó» en «Cerré», texto del swap junto al campo, Regla D y mensaje canónico
  (→ RF-33 de #152, bloque 6 · Spec §4.6 RF-33 · P1 y P4, §4.6 RF-26 · P4, §4.7 fila RF-33).
- Dejar `no_llenada` fuera de `metricas_mensuales` (→ RF-28 de #152, bloque 4 · Spec §4.7 fila RF-28: «toda la RF:
  vista `metricas_mensuales`») y del CSV del contador (→ RF-34 de #152, bloque 6 · Spec §4.7 fila RF-34). Esta spec
  solo deja la posición sin resultado.
- Las columnas de `activos`, el `check` de `notas_journal`, la versión 1 de `parametros` y su migración `0023`
  (→ RF-20 de #152, bloque 1 · Spec §4.7 fila RF-20).
- Una tabla `violaciones` o cualquier tabla nueva (Spec §4.6 RF-33 · P1).
- Cambiar `supabase/seed.sql`, la vista `journal`, `riesgo_abierto` o `decidir_senal()`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0024_radar_mover_stop_no_llenada.sql` | crear | `check` de `motivo_cierre` con `no_llenada`; RPC `mover_stop()`; `cerrar_posicion()` redefinida con la rama `no_llenada`; permisos |
| `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` | crear | pgTAP de C2 a C13 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/152/` · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 (si toca una plantilla copia de producción) parte de la vigente
en la rama de integración y no borra elementos que esta spec no nombra (DF-066).

**Del cambio** (solo lo propio de esta tarea). Los pgTAP no corren en la nube de la fábrica (sin Docker,
`docs/brain/supabase.md`): en la sesión quedan NO VERIFICABLE y los mide el job `pgtap` de
`.github/workflows/supabase-test.yml` en el PR. Datos inventados: activo `pruebam` con `valor_por_paso = 0.1` y activo
`pruebaz` con `valor_por_paso` nulo, fuera de todo clúster; correos `@ejemplo.invalid`.

- **C1** · Dado `dev` con las migraciones 0001–0022 · Cuando se aplica esta tarea · Entonces existe
  `supabase/migrations/0024_radar_mover_stop_no_llenada.sql`, ninguna migración existente cambia, se borra ni se
  renombra, y la validación de migraciones sale en 0
  · **Verifica:** `git diff origin/dev...HEAD --diff-filter=MDR --name-only -- supabase/migrations ':(exclude).fabrica'`
  sin salida, y `node scripts/producto/supabase-validar.mjs` termina con código 0 y una línea que empieza con
  «OK · supabase/:» (con la `0023` de RF-20 en el mismo bloque, S1).
- **C2** · Dado una señal `ejecutada` del activo `pruebam` insertada como `postgres` · Cuando se inserta como `postgres`
  una posición `cerrada` con `motivo_cierre = 'no_llenada'` y otra con `motivo_cierre = 'observacion'` · Entonces la
  primera entra y la segunda falla con `23514` (check_violation)
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C2 · motivo_cierre acepta no_llenada y rechaza otro texto»
- **C3** · Dado la base con la migración · Cuando se consulta `pg_proc` y los privilegios · Entonces existe
  `public.mover_stop(uuid, numeric)` que devuelve `public.posiciones`, con `prosecdef = true` y `proconfig` que contiene
  `search_path=""`; `authenticated` tiene `execute` y `anon` no
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C3 · mover_stop security definer y permisos»
- **C4** · Dado una posición `largo`, `abierta`, `stop_inicial = 1970`, `stop_actual = 1970`, `desviacion = false`, y la
  sesión del dueño · Cuando llama `mover_stop(<id>, 1985)` · Entonces la fila devuelta y la guardada traen
  `stop_actual = 1985`, `stop_inicial = 1970`, `desviacion = false` y `motivo_desviacion` nulo
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C4 · largo a favor sube el stop»
- **C5** · Dado una posición `corto`, `abierta`, `stop_actual = 1.1050` y la sesión del dueño · Cuando llama
  `mover_stop(<id>, 1.1000)` · Entonces la posición queda con `stop_actual = 1.1000` y `desviacion = false`
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C5 · corto a favor baja el stop»
- **C6** · Dado una posición `largo`, `abierta`, `stop_actual = 1970`, `desviacion = false` y la sesión del dueño ·
  Cuando llama `mover_stop(<id>, 1960)` · Entonces la llamada no lanza error, la fila devuelta y la guardada traen
  `stop_actual = 1970`, `desviacion = true` y `motivo_desviacion = 'stop_en_contra'`
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C6 · largo en contra no mueve y marca desviación»
- **C7** · Dado una posición `corto`, `abierta`, `stop_actual = 1.1050`, `desviacion = false` y la sesión del dueño ·
  Cuando llama `mover_stop(<id>, 1.1100)` · Entonces no hay error y la posición queda con `stop_actual = 1.1050`,
  `desviacion = true` y `motivo_desviacion = 'stop_en_contra'`
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C7 · corto en contra no mueve y marca desviación»
- **C8** · Dado una posición `largo`, `abierta`, `stop_actual = 1970`, `desviacion = false`, otra `cerrada` y la sesión
  del dueño · Cuando llama `mover_stop` con `nuevo_stop` = `1970`, `null`, `0`, `-1`, `'NaN'` e `'Infinity'` sobre la
  abierta, con un `posicion_id` que no existe, y con `1985` sobre la cerrada · Entonces las seis primeras fallan con
  `22023`, la del id inexistente con `P0002`, la de la cerrada con `P0001`, y las dos posiciones siguen con su
  `stop_actual` y `desviacion` de partida
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C8 · mover_stop rechaza datos inválidos y posición cerrada»
- **C9** · Dado una posición `largo`, `abierta`, `stop_actual = 1970` · Cuando llaman `mover_stop(<id>, 1985)` el
  lector (`usuarios.rol = 'lector'`), un `authenticated` sin fila en `usuarios` y `anon` · Entonces las tres fallan con
  `42501` y la posición sigue con `stop_actual = 1970` y `desviacion = false`
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C9 · solo el dueño mueve el stop»
- **C10** · Dado una señal `ejecutada` y su posición `largo`, `abierta`, del activo `pruebam`, y la sesión del dueño ·
  Cuando llama `cerrar_posicion(<id>, null, 'no_llenada', null, null, null)` · Entonces la posición queda
  `estado = 'cerrada'`, `motivo_cierre = 'no_llenada'`, `cerrada_en` no nulo, y `precio_cierre`, `swap_usd`,
  `dolar_observado`, `r_planificado`, `r_real`, `slippage_r`, `costo_total_usd`, `dias`, `resultado_usd` y
  `resultado_clp` nulos; la señal queda `estado = 'cancelada'`
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C10 · no_llenada cierra sin resultado y cancela la señal»
- **C11** · Dado una señal `ejecutada` y su posición `corto`, `abierta`, del activo `pruebaz` (sin `valor_por_paso`), y
  la sesión del dueño · Cuando llama
  `cerrar_posicion(<id>, 1990, 'no_llenada', 3.5, 'https://ejemplo.invalid/captura.png', 950)` · Entonces no hay error,
  la posición queda `cerrada` con `captura_url = 'https://ejemplo.invalid/captura.png'` y con `precio_cierre`,
  `swap_usd`, `dolar_observado`, `resultado_usd` y `resultado_clp` nulos, y la señal queda `cancelada`
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C11 · no_llenada ignora precio, swap y dólar»
- **C12** · Dado la posición de C10 ya cerrada con `no_llenada` · Cuando el dueño lee `public.journal` filtrando por su
  `senal_id` · Entonces la fila trae `estado = 'cancelada'`, `motivo_cierre = 'no_llenada'`, `resultado_usd` nulo y
  `r_real` nulo
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C12 · el journal muestra la orden no llenada»
- **C13** · Dado una señal `ejecutada` con su posición `abierta`, y otra con su posición ya `cerrada` · Cuando el lector
  llama `cerrar_posicion(<abierta>, null, 'no_llenada', null, null, null)` y el dueño llama lo mismo sobre la cerrada
  · Entonces la del lector falla con `42501` y la del dueño con `P0001`, las dos señales siguen `ejecutada` y las dos
  posiciones sin cambios
  · **Verifica:** `supabase/tests/0024_radar_mover_stop_no_llenada.test.sql` › «C13 · no_llenada rechaza al lector y a la posición cerrada»
- **C14** · Dado `cerrar_posicion()` redefinida por `0024` · Cuando corren el pgTAP existente
  `supabase/tests/0014_radar_cerrar_posicion.test.sql` (plan 90, sin cambios) y el vitest de `calcularCierre` · Entonces
  los 90 pasan (igualdad caso por caso con el fixture, precio nulo con `stop` rechazado, dólar opcional, swap con signo)
  y el vitest pasa; ninguno de esos archivos cambia
  · **Verifica:** `git diff origin/dev...HEAD -- supabase/tests/0014_radar_cerrar_posicion.test.sql packages/radar-core ':(exclude).fabrica'`
  sin salida; `pnpm vitest run packages/radar-core/src/motor/cierre.test.ts` en verde; job `pgtap` de
  `supabase-test.yml` en verde con `0014_radar_cerrar_posicion.test.sql .. ok`.

## 6. Riesgos y supuestos
- **Riesgo de datos:** la migración se aplica en `iapro-dev` al llegar a `dev` (y en prd al llegar a `main`, cuando
  exista) por GitHub Actions; ninguna sesión la empuja. Es irreversible sin otra migración: amplía un `check` (no borra
  ni cambia tipo de columna; las filas existentes siguen válidas) y reemplaza `cerrar_posicion()`. `mover_stop()` escribe
  `posiciones`, tabla de estado: una RPC mal hecha movería un stop en contra (Spec §1.5 regla 8); por eso C6 y C7. La
  rama `no_llenada` cambia el estado de una señal (`ejecutada` → `cancelada`). Sin escrituras al orquestador.
- **Riesgo de seguridad:** RPC `security definer` sin `search_path` fijo o sin `es_dueno()` = bloqueante (skill
  `plataforma-datos`); lo cubren C3 y C9.
- **Nivel esperado: alto**, por `supabase/migrations/**` (`riesgo.reglas_proyecto` de `factory.config.json`) y por
  cambiar una transición de `senales`/`posiciones` (skill `plataforma-datos`, juicio del revisor-riesgo). No hay auto-merge.
- **S1** · Numeración: RF-20 va primero en el bloque 1 (Spec §4.7 tabla «Bloques») y su migración toma la `0023`; esta
  toma la `0024`. `supabase-validar.mjs:42` exige números correlativos, así que C1 solo da 0 con la `0023` de RF-20 en
  la misma rama. Fuente: Spec §4.7 («desde la 0023»), orden del bloque.
- **S2** · El motivo de la desviación lo escribe la RPC: la firma de §6.4 tiene dos datos y ninguno es un motivo, así que
  el texto no viene de quien llama. Se usa el código fijo `stop_en_contra`, en la misma forma que los errores de la
  Spec (`senal_vencida`, `limite_posiciones`, `una_vez_al_mes`). Una segunda desviación lo deja igual. Ver P1.
- **S3** · «Se rechaza y queda la marca» (§6.4, §4.6 RF-33 · P1) no cabe en un error: un `raise` deshace la marca en la
  misma transacción. Por eso el rechazo termina sin error, no mueve `stop_actual` y devuelve la fila; RF-33 lo muestra al
  ver `stop_actual ≠ nuevo_stop`. Fuente: Spec §6.4 y la semántica transaccional de plpgsql.
- **S4** · Un stop nuevo igual al actual no es «a favor» (no sube ni baja) ni «en contra»: es un dato inválido (`22023`)
  sin marca. Fuente: Spec §6.4 («largo: sube; corto: baja»).
- **S5** · «La posición queda sin resultado» (§4.6, §6.3): con `no_llenada` no hay precio ni swap reales, así que se
  guardan en `null` todos los campos de resultado, incluido `dias` (no estuvo en mercado). La `captura_url` sí se guarda
  (dato del dueño, no un resultado). Los estados aceptados son los mismos de hoy (`abierta`, `breakeven`, `reducida`).
- **S6** · `calcularCierre` de radar-core no cambia: §6.4 pide la misma fórmula en las dos copias para los cierres con
  resultado; `no_llenada` no tiene fórmula. Fuente: Spec §6.4 y §4.6 RF-26 «no estaba preguntado».
- **S7** · La RPC no compara con `senales.vence_en` al aceptar `no_llenada`: §4.6 dice «si la orden no se llenó antes de
  vencer, se cierra con el motivo `no_llenada`», que describe cuándo lo usa el dueño, no una validación.

## 7. Preguntas abiertas
- P1 · ¿El motivo de la desviación por mover el stop en contra se guarda como el código fijo `stop_en_contra` (S2), o
  Sergio quiere escribir su propio motivo (sería un tercer dato de `mover_stop`, que §6.4 no tiene)? · **Bloquea:** no ·
  **Se resuelve con:** Spec §6.4 fila `mover_stop` y §4.6 RF-33 · P1.
- P2 · Los números de migración del bloque 1: esta spec supone que RF-20 usa solo la `0023` (S1). Si la spec de RF-20
  usa más de un número, la de RF-26 corre al siguiente y el director o INT-1 lo ajustan antes de construir · **Bloquea:**
  no · **Se resuelve con:** la spec de RF-20 de esta tanda, su §4.

## 8. Fuera de la Spec
- Mover el estado de la posición a `breakeven` cuando el stop llega a la entrada, o validar el stop nuevo contra el
  precio de mercado o el objetivo: §6.3 y §6.4 no lo piden.
- Un historial de movimientos del stop (cada valor y su hora): §4.6 RF-33 · P1 descarta una tabla nueva.
- Pendiente del PR (Spec §4.7 «Fuera», sin construir): ninguno de RF-22, RF-25, RF-35, RF-38 o RF-39 mostró diferencia
  con §4.6 al medir RF-26.
