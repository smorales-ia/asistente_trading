# Spec · tarea 132 · RF-25 · RPC `decidir_senal` y vencimiento de señales

Estado: LISTA

- **Interfaz:** IF-02 (capa de datos, sin pantalla) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 1 de la tanda (esquema del radar, RLS, RPC, Realtime)

## 1. Objetivo
El dueño registra en la base lo que hizo con una señal: «ejecutada» (con su precio real) abre la posición en la misma
transacción, respetando el máximo de 3 posiciones y 1 por clúster en la misma dirección; «ignorada» guarda el motivo.
Un cron cada 15 minutos vence las señales que nadie decidió a tiempo. Todo lo decide Postgres; la pantalla (RF-32) solo
llama a la RPC.

## 2. Contexto (fuentes)
- RF-25 (Spec §4.3): firma `decidir_senal(senal_id, decision, precio_real, motivo)`; valida estado `nueva`/`notificada` y
  vencimiento; `ejecutada` crea `posiciones` (entrada real, stop inicial y actual, objetivo, pasos, ATR de entrada, sesgo
  en entrada) en la misma transacción y aplica 3 posiciones y 1 por clúster; `ignorada` exige motivo. Listo cuando:
  `vencida` → error `senal_vencida`; cuarta posición → error `limite_posiciones`; `pg_cron` cada 15 min pasa a `vencida`
  las señales con `vence_en` cumplido.
- Spec §4.2 Flujo C (Sergio marca «Ejecuté» con precio real o «Ignoré» con motivo → `decidir_senal()` crea `posiciones`).
- Spec §6.3: `senales` (estados `nueva, notificada, ejecutada, ignorada, rechazada, vencida, cancelada`; `UPDATE` directo
  prohibido; estados por RPC y por el cron `vencer_senales()`), `posiciones` (estados `abierta, breakeven, reducida,
  cerrada`; trigger `limite_posiciones()` «3 y 1 por clúster»), `parametros` (`vigente`), `parametros_semana` (`semana`,
  `sesgo jsonb`).
- Spec §6.4: `decidir_senal` → `senales`, `posiciones`, «Estado y vencimiento; transacción única»; `vencer_senales()`
  pg_cron `*/15 * * * *`, «Solo en velas de mercado abierto por activo».
- Spec §6 y §6.1 (RNF-04): RLS, `es_dueno()`, RPC `security definer`, `search_path` fijo, UTC.
- RN-04 (Spec §5.1): máximo 3 posiciones; 1 por clúster **en la misma dirección**; `risk_on = {S&P, Nasdaq, BTC}` (ambas
  direcciones), `anti_usd = {EUR/USD largo, oro largo, largos risk-on}`. RN-35 y RN-36 (Spec §5.7) lo repiten para el
  radar. Spec §1.5 regla 5 (3 posiciones, 1 por clúster) y regla 2 (lo que se opera es lo que se backtesteó).
- Código medido (FA-48): la regla de clúster del backtest está en `packages/radar-core/src/motor/portafolio.ts`
  (`evaluarPortafolio`, misma dirección) y la pertenencia sale de `packages/backtest/config/params.yaml`
  (`portafolio.clusters.risk_on`, `portafolio.anti_usd_largos`) vía `packages/backtest/src/matriz/entrada.ts`. La
  columna `activos.cluster` (`0002_backtest.sql`) guarda un solo nombre y no puede expresar `anti_usd`. Hoy no existe
  ninguna migración del radar (la última es `0011_prueba_agrupada_y_rejuicio.sql`).
- Skills `plataforma-datos` (RPC `security definer` con `es_dueno()`, nunca `UPDATE` directo a `senales`/`posiciones`,
  pgTAP por RPC con el caso que rechaza) y `reglas-proyecto` (§1.5, cero lógica de negocio en la UI).
- `docs/brain/supabase.md`: en la nube de la fábrica no hay Docker; el pgTAP lo mide `.github/workflows/supabase-test.yml`.
- Mapa: RF-25 sin ⚠. Fuente de la tanda: `00-recepcion.md` (bloque 1 = RF-20, RF-25, RF-26).

## 3. Alcance
**SÍ**
- Función `public.decidir_senal(senal_id uuid, decision text, precio_real numeric, motivo text)`, `security definer`,
  `set search_path = ''`, ejecutable solo por `authenticated`; rechaza a quien no sea `es_dueno()`.
- Valida la decisión: solo `ejecutada` o `ignorada`.
- Valida estado y vencimiento: señal en `vencida`, o en `nueva`/`notificada` con `vence_en <= now()` → error cuyo mensaje
  contiene `senal_vencida`; cualquier otro estado (`ejecutada`, `ignorada`, `rechazada`, `cancelada`) o señal inexistente
  → error, sin cambios.
- `ejecutada`: exige `precio_real > 0`; en una sola transacción pasa la señal a `ejecutada` e inserta una fila en
  `posiciones` con `senal_id`, `activo_id` y `lado` de la señal, `estado = 'abierta'`, `entrada_real = precio_real`,
  `stop_inicial = stop_actual = senales.stop`, `objetivo`, `pasos`, `atr_entrada` y `sesgo_entrada` (§6 S2 y S3),
  `abierta_en = now()`.
- `ignorada`: exige motivo no vacío; pasa la señal a `ignorada` y guarda el motivo (§6 S4); no crea posición.
- Trigger `limite_posiciones()` `before insert` en `posiciones`: con 3 posiciones no cerradas (`estado <> 'cerrada'`)
  rechaza la cuarta con un error cuyo mensaje contiene `limite_posiciones`; rechaza también una posición que comparte
  clúster y dirección con una no cerrada (RN-04, §6 S5). Si el trigger rechaza, la señal queda en su estado anterior.
- Función `public.vencer_senales()` (`security definer`, `search_path` fijo, sin permiso para `anon` ni `authenticated`)
  que pasa a `vencida` las señales `nueva`/`notificada` con `vence_en <= now()`, y su job de `pg_cron`
  `vencer_senales` con horario `*/15 * * * *` (con `create extension if not exists pg_cron` si hace falta).
- pgTAP de todo lo anterior en `supabase/tests/0013_radar_decidir_senal.test.sql`.

**NO**
- Crear las tablas `senales`, `posiciones`, `parametros`, `parametros_semana`, sus RLS y Realtime (→ RF-20 de esta misma
  tanda, bloque 1 · Spec §6.3); esta migración va después de la de RF-20 y no la edita.
- `cerrar_posicion`, R real, slippage y la vista `journal` (→ RF-26 de esta tanda, bloque 1 · Spec §6.4).
- `mover_stop()` y `violaciones` (Spec §6.4; no los pide RF-25).
- Las validaciones RN-34..RN-39 al emitir la señal y el cálculo de `vence_en` (→ RF-23 de esta tanda, bloque 2).
- Recalcular en la RPC el riesgo abierto, el riesgo neto USD, el margen o el nocional de RN-04/RN-36: RF-25 pide solo
  «3 posiciones y 1 por clúster» (ver §8).
- La anti-persecución de RN-41 (`perdida_por_reapertura`) y la checklist de 5 puntos (Spec §5.7; ver §8).
- Botones «Ejecuté» / «Ignoré», Regla D y mensaje canónico en pantalla (→ RF-32 de esta tanda, bloque 8).
- Notificaciones o Realtime nuevos; `nueva_version_parametros()` (→ RF-36, bloque 8).
- Tocar migraciones existentes (`0001…0011` y la de RF-20) o código de `packages/`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0013_radar_decidir_senal.sql` | crear | `decidir_senal()`, trigger `limite_posiciones()`, `vencer_senales()` y su job de pg_cron |
| `supabase/tests/0013_radar_decidir_senal.test.sql` | crear | pgTAP de C1..C14 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas).

**Del cambio** (todos se corren con `pnpm supabase test db` contra la base local con migraciones y semilla; en la nube
de la fábrica no hay Docker y los mide el job `pgtap` de `supabase-test.yml` en el PR · `docs/brain/supabase.md`).
Datos de prueba inventados, insertados como `postgres` dentro de la transacción del test (que se deshace al final): un
usuario `dueno` y uno `lector` en `usuarios`; una fila vigente en `parametros` con
`contenido.portafolio.clusters = {"risk_on": ["spx","ndx","btcusdt"]}` y
`contenido.portafolio.anti_usd_largos = ["eurusd","xauusd","spx","ndx","btcusdt"]`; señales con
`vence_en = now() + interval '1 day'` salvo donde se diga. Cada criterio parte sin posiciones salvo las que nombra su «Dado».

- **C1** · Dado el catálogo de la base · Cuando se consulta · Entonces existen `public.decidir_senal(uuid, text, numeric, text)`
  y `public.vencer_senales()`, ambas con `prosecdef = true` y `proconfig` que contiene `search_path=""`;
  `has_function_privilege('authenticated', 'public.decidir_senal(uuid,text,numeric,text)', 'execute')` es `true` y para
  `anon` es `false`; `has_function_privilege` de `public.vencer_senales()` con `execute` es `false` para `authenticated`
  y para `anon`.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C1 · funciones security definer y permisos»
- **C2** · Dado una señal `nueva` de `xauusd` `largo` con `entrada = 2000`, `stop = 1970`, `objetivo = 2060`, `pasos = 10`,
  `input_snapshot = {"atr14": 20}` y una fila en `parametros_semana` con `semana` = el lunes de la semana en curso y
  `sesgo = {"usd_bias": "neutral"}` · Cuando el dueño (rol `authenticated`, `sub` = su id) llama
  `decidir_senal(<id>, 'ejecutada', 2001.5, null)` · Entonces la señal queda `ejecutada` y existe una sola fila en
  `posiciones` con `senal_id = <id>`, `activo_id = 'xauusd'`, `lado = 'largo'`, `estado = 'abierta'`, `entrada_real = 2001.5`,
  `stop_inicial = 1970`, `stop_actual = 1970`, `objetivo = 2060`, `pasos = 10`, `atr_entrada = 20`,
  `sesgo_entrada = {"usd_bias": "neutral"}` y `abierta_en` no nulo.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C2 · ejecutada crea la posición»
- **C3** · Dado una señal `notificada` (no vencida) · Cuando el dueño llama `decidir_senal(<id>, 'ejecutada', 2001.5, null)`
  · Entonces la señal queda `ejecutada` y existe una fila en `posiciones` con ese `senal_id` y `entrada_real = 2001.5`.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C3 · notificada también se decide»
- **C4** · Dado una señal `nueva` · Cuando el dueño llama `decidir_senal(<id>, 'ignorada', null, 'Llegué tarde a la ventana')`
  · Entonces la señal queda `ignorada`, `senales.motivo_rechazo = 'Llegué tarde a la ventana'` y no hay fila en
  `posiciones` con ese `senal_id`.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C4 · ignorada guarda el motivo»
- **C5** · Dado una señal `nueva` · Cuando el dueño llama `decidir_senal(<id>, 'ignorada', null, null)` y luego con motivo `'   '`
  · Entonces ambas llamadas lanzan error (`throws_ok`), la señal sigue `nueva` y `posiciones` no cambia.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C5 · ignorada sin motivo se rechaza»
- **C6** · Dado una señal `nueva` · Cuando el dueño llama `decidir_senal(<id>, 'ejecutada', null, null)`, luego con
  `precio_real = 0`, y luego `decidir_senal(<id>, 'cerrada', 2001.5, null)` · Entonces las tres lanzan error, la señal sigue
  `nueva` y no se crea posición.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C6 · decisión o precio inválidos se rechazan»
- **C7** · Dado una señal en estado `vencida` · Cuando el dueño llama `decidir_senal(<id>, 'ejecutada', 2001.5, null)`
  · Entonces lanza un error cuyo mensaje contiene `senal_vencida` (`throws_like … '%senal_vencida%'`) y no se crea posición.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C7 · señal vencida → senal_vencida»
- **C8** · Dado una señal `nueva` con `vence_en = now() - interval '1 minute'` (el cron aún no corrió) · Cuando el dueño llama
  `decidir_senal(<id>, 'ejecutada', 2001.5, null)` · Entonces lanza un error cuyo mensaje contiene `senal_vencida` y no se
  crea posición.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C8 · vence_en cumplido → senal_vencida»
- **C9** · Dado cuatro señales, una en cada estado `ejecutada`, `ignorada`, `rechazada` y `cancelada`, y un `uuid` que no
  existe en `senales` · Cuando el dueño llama `decidir_senal(<id>, 'ejecutada', 2001.5, null)` con cada una · Entonces las
  cinco lanzan error, ningún estado cambia y `posiciones` no cambia (una segunda decisión sobre la misma señal nunca abre
  una segunda posición).
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C9 · solo nueva o notificada se deciden»
- **C10** · Dado una señal `nueva` · Cuando la llama un usuario `lector` (rol `authenticated`, `sub` = su id) y otro
  `authenticated` sin fila en `usuarios` · Entonces ambas lanzan error y la señal sigue `nueva`; y como `anon` la llamada
  lanza `42501` (sin permiso).
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C10 · solo el dueño decide»
- **C11** · Dado 3 posiciones no cerradas (`spx` `largo` `abierta`, `xauusd` `corto` `breakeven`, `usdjpy` `largo` `reducida`)
  y una señal `nueva` de `eurusd` `corto` · Cuando el dueño la ejecuta · Entonces lanza un error cuyo mensaje contiene
  `limite_posiciones`, la señal sigue `nueva` y siguen existiendo 3 posiciones no cerradas. Con una de las tres pasada a
  `cerrada`, la misma llamada sí crea la posición.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C11 · cuarta posición → limite_posiciones»
- **C12** · Dado una sola posición `spx` `largo` `abierta` · Cuando el dueño ejecuta una señal `ndx` `largo` (mismo clúster
  `risk_on`, misma dirección) y, por separado, una `xauusd` `largo` (clúster `anti_usd` de los largos) · Entonces ambas
  lanzan error, ninguna crea posición y las dos señales siguen `nueva`.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C12 · un clúster por dirección se rechaza»
- **C13** · Escenario A: dado una sola posición `spx` `largo` `abierta` · Cuando el dueño ejecuta una señal `ndx` `corto`
  (mismo clúster `risk_on`, dirección contraria) · Entonces se crea la posición y la señal queda `ejecutada`. Escenario B
  (aparte, sin las posiciones de A): dado una sola posición `xauusd` `corto` `abierta` · Cuando el dueño ejecuta una señal
  `eurusd` `corto` · Entonces se crea la posición (`anti_usd` cuenta solo largos).
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C13 · clúster en dirección contraria se acepta»
- **C14** · Dado cuatro señales: `nueva` con `vence_en` pasado, `notificada` con `vence_en` pasado, `nueva` con `vence_en`
  futuro y `ejecutada` con `vence_en` pasado · Cuando `postgres` ejecuta `select public.vencer_senales()` · Entonces las dos
  primeras quedan `vencida` y las otras dos no cambian; y en `cron.job` existe una fila con `jobname = 'vencer_senales'`,
  `schedule = '*/15 * * * *'` y `command` que contiene `vencer_senales()`.
  · **Verifica:** `supabase/tests/0013_radar_decidir_senal.test.sql` › «C14 · vencer_senales y su cron cada 15 min»

## 6. Riesgos y supuestos
- **Riesgo · datos:** la migración, al llegar a `dev`, se aplica en `iapro-dev` (`supabase-deploy.yml`) y deja un job de
  `pg_cron` que cada 15 minutos cambia `senales.estado` a `vencida`: es una escritura periódica e irreversible (no hay RPC
  que devuelva una señal a `nueva`). Hoy `iapro-dev` no tiene señales reales; prd no existe (ADR-004). Ningún test toca un
  proyecto remoto (RT-08): pgTAP solo en la base local o en el runner del CI.
- **Riesgo · seguridad:** una RPC `security definer` sin `search_path = ''` o sin `es_dueno()` permitiría a un lector abrir
  posiciones (C1, C10). `vencer_senales()` no debe quedar ejecutable por `authenticated` ni por `public` (C1).
- **Nivel esperado: alto** — `supabase/migrations/**` es alto (contrato de riesgo, `riesgo.reglas_proyecto` y skill
  `plataforma-datos`); además cambia transiciones de `senales` y `posiciones` (al menos medio por sí solo). Nada lo sube
  más; lo mergea Sergio.
- **S1 · dependencia de RF-20:** las tablas `senales`, `posiciones`, `parametros`, `parametros_semana` con las columnas de
  Spec §6.3 llegan en la migración de RF-20 numerada `0012` (la siguiente a `0011_prueba_agrupada_y_rejuicio.sql`); RF-25
  toma `0013` y RF-26 la siguiente. Fuente: orden del bloque 1 en `00-recepcion.md` y numeración correlativa de
  `docs/brain/supabase.md` §Cómo llega una migración. Si la spec de RF-20 usa otra numeración, ver P1.
- **S2 · ATR de entrada:** `atr_entrada = (senales.input_snapshot ->> 'atr14')::numeric`. Fuente: RF-23 guarda
  `input_snapshot` y RF-30 fija el campo `atr14` del JSON que llega de TradingView (Spec §4.3).
- **S3 · sesgo en entrada:** `sesgo_entrada` = `parametros_semana.sesgo` de la fila con la `semana` más reciente que no
  sea posterior a la fecha UTC de la decisión; `null` si no hay fila. Fuente: Spec §4.2 Flujo A (sesgo de la semana en
  `parametros_semana`) y RN-42 (el sesgo es solo una etiqueta; D-01 pendiente).
- **S4 · dónde va el motivo de `ignorada`:** en `senales.motivo_rechazo`, el único campo de motivo de `senales` en Spec
  §6.3; la vista `journal` de RF-26 lo muestra junto al de las rechazadas («con motivo», Spec §1.5 regla 7). Ver P2.
- **S5 · pertenencia a clúster:** el trigger toma los clústeres de la fila `vigente` de `parametros`, con las mismas claves
  de `params.yaml` (`contenido.portafolio.clusters`: nombre → activos, ambas direcciones; `contenido.portafolio.anti_usd_largos`:
  activos que en largo caen en `anti_usd`), igual que `packages/backtest/src/matriz/entrada.ts` arma los clústeres para
  `radar-core` (Spec §1.5 regla 2). Los límites 3 y 1 son fijos (Spec §1.5 regla 5). `activos.cluster` no basta: no guarda
  `anti_usd`. Sin fila vigente en `parametros`, `ejecutada` lanza error y no abre posición (nunca opera sin parámetros). Ver P3.
- **S6 · «en velas de mercado abierto»:** `vence_en` ya viene calculado por `detectar` como el próximo cierre del activo
  contando solo velas de mercado abierto (RF-23 «`vence_en` (próximo cierre)»; RN-37: la del viernes vale hasta el cierre
  del lunes), así que `vencer_senales()` compara `vence_en <= now()` sin leer `activos.horario_mercado` (hoy sin formato
  fijado en la Spec ni en la semilla). Ver P4.
- **S7 · posiciones que cuentan:** para el límite cuentan las de `estado` `abierta`, `breakeven` y `reducida` (todo lo que
  no es `cerrada`, Spec §6.3).

## 7. Preguntas abiertas
- P1 · ¿La spec de RF-20 deja su migración en `0012` (una sola) para que RF-25 tome `0013`? · **Bloquea:** no ·
  **Se resuelve con:** `01-spec-RF-20.md` §4 de esta tanda; si difiere, se renumera esta §4 antes de construir el bloque 1.
- P2 · ¿El motivo de «Ignoré» va en `senales.motivo_rechazo` o en una columna propia que RF-20 agregue? · **Bloquea:** no ·
  **Se resuelve con:** `01-spec-RF-20.md` (esquema de `senales`); mientras, S4.
- P3 · ¿La fila vigente de `parametros` trae `portafolio.clusters` y `portafolio.anti_usd_largos` como `params.yaml`? ·
  **Bloquea:** no · **Se resuelve con:** `01-spec-RF-20.md` (semilla de `parametros`) y Spec §1.5 regla 9; mientras, S5.
- P4 · ¿«Solo en velas de mercado abierto por activo» (Spec §6.4) pide algo más que `vence_en` calculado por `detectar`? ·
  **Bloquea:** no · **Se resuelve con:** `01-spec-RF-23.md` (cálculo de `vence_en`); mientras, S6.

## 8. Fuera de la Spec
- RF-25 no fija el nombre del error para un estado no decidible, una decisión inválida, un precio faltante, un llamador
  que no es dueño ni el rechazo por clúster: los criterios solo exigen que fallen sin cambios. El texto que ve Sergio es
  siempre el canónico de la pantalla (RF-32).
- RN-04 y RN-36 también limitan riesgo abierto (+1 % ≤ 3 %), riesgo neto USD (≤ 2 %), margen y nocional; RF-25 solo pide
  «3 posiciones y 1 por clúster» al ejecutar y esas validaciones las hace `detectar` al emitir (RF-23). Si Sergio quiere
  repetirlas al ejecutar, es una decisión suya para la Spec.
- RN-41 (anti-persecución: precio real > 0,3 ATR sobre la entrada → `perdida_por_reapertura`) no está en RF-25 ni en §6.4
  para `decidir_senal`; queda fuera.
