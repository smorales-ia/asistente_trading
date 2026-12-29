# Spec · tarea 152 · RF-31 · Ajustes de los workflows de n8n tras §4.6: horario del watchdog, Edge Function `semana`, CSV de eventos y variables de n8n-pruebas

Estado: LISTA

- **Interfaz:** transversal (n8n y Supabase de IF-02, Flujos A y E) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 3/7 (guardián, notificaciones y n8n; con RF-24, RF-29 y RF-37)

## 1. Objetivo
RF-31 ya está en `dev` (Tanda 2). Aquí entra solo lo que las respuestas de Spec §4.6 cambian o dejan a RF-31 y que `dev`
aún no tiene:
- `RD-watchdog` corre cada 15 minutos de 19:30 a 21:00 de Chile, como el Flujo E.
- Nace la Edge Function `semana`, que `RD-semana` ya llama: calcula con radar-core la caída desde el máximo de capital y
  el escalón de riesgo de la semana, y deja la foto en `parametros_semana`.
- Queda escrito el formato del CSV trimestral de eventos macro que Sergio carga.
- Quedan escritas las variables de la instancia `radar-n8n-pruebas`, incluida la que deja leer `$env` en los nodos.

n8n sigue sin decidir nada (Spec §1.5 regla 10, §9.1).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-31** (fila 383): los cinco workflows en `n8n/workflows/pruebas/*.json`, derivados a `prd/` (§9); cada uno
  con su prueba de bloque Code; ningún JSON de `pruebas/` trae credenciales ni el host de prd. El mapa no marca ⚠ en RF-31.
- **Spec §4.7**, reglas: solo la diferencia entre `dev` y §4.6 / §9.2 (corregida en la v1.2.12); lo que ya cumple no se
  toca; «Fuera: RF-22, RF-25, RF-35, RF-38 y RF-39 … si aparece una diferencia con §4.6 en una de ellas, se anota en los
  pendientes del PR y no se construye». Guía, fila «RF-31, RF-37»: «horario del watchdog (§9.2) y un problema una sola vez
  al día; pruebas de `scripts/n8n` en el gate; gracias de healthchecks de RF-37 P5; cron `refrescar_metricas`». Fila
  RF-28: «toda la RF: … `RD-informe` y el informe sin narrativa si Claude falla».
- **Spec §4.6** (manda sobre §4.7):
  - RF-31 · P1: `estado_sistema()` va en RF-35; **la Edge Function `semana` en RF-31**; el bucket `informes` en RF-28;
    **el formato y el lector del CSV de eventos en RF-31**. Las fechas reales las carga Sergio cada trimestre. **El sesgo
    macro queda vacío en esta tanda.**
  - RF-31 · P2: los textos se arman en `RD-notificar` con las plantillas de RF-29, copiadas a un nodo con prueba de identidad.
  - RF-31 · P3 y RF-29 · P6: las pruebas de `scripts/n8n` las suma RF-31 a `gate-paso.mjs`.
  - RF-31 · P4: **manda el Flujo E: cada 15 minutos de 19:30 a 21:00 de Chile (§9.2).**
  - RF-31 · P5: `estado_sistema()` devuelve cada problema una sola vez al día.
  - RF-31 · P6: el informe sale igual, con las métricas y la línea «Sin narrativa este mes.»
  - RF-31 · P7: **lo suma `infra/n8n/README.md` y lo toma RF-31, solo para la instancia de pruebas** (la variable que deja
    leer `$env` en los nodos, P7 de la Tanda 2).
  - RF-31 · P8: cuerpo `{"notificacion_id"}`, `marcar_notificacion(id, 'enviada' o 'fallida', error)` y callback con firma.
  - RF-35 · P3: `estado_sistema()` la construye RF-35, reutilizando `semaforo_alertas_tv()`.
  - RF-39 · P2: «RF-23, RF-24, RF-27 y **`semana`** fijan su sección en `supabase/config.toml` con `verify_jwt = false`,
    porque validan la clave ellas mismas».
  - RF-23 · P3: vale la escalera de radar-core reconstruida con las posiciones, como el backtest; `parametros_semana` queda
    como foto informativa.
  - INT-1 · P7: van en esta tanda el paso a `notificada` en RF-29, `estado_sistema()` en RF-35 y **`semana` en RF-31**.
- **Spec §4.2 Flujo A**: `RD-semana` carga `eventos_macro` → llama a la Edge Function `semana` (radar-core: caída desde el
  máximo de capital → escalón de riesgo de la semana, RN-39) → `parametros_semana` → email «RADAR · Semana NN».
  **Flujo E**: `RD-watchdog` cada 15 min entre 19:30 y 21:00 de Chile.
- **Spec §9.2**: `RD-watchdog`, Schedule `30,45 19 * * 1-5`, `*/15 20 * * 1-5` y `0 21 * * 1-5` (America/Santiago).
  **§9.3**: `prd/` derivado con `derivar-prd.mjs`, nunca a mano. **§9.5**: variables de `infra/n8n/README.md`
  (`N8N_ENCRYPTION_KEY` distinta por instancia, `NODE_FUNCTION_ALLOW_BUILTIN=crypto`, `GENERIC_TIMEZONE=America/Santiago`,
  `EXECUTIONS_DATA_MAX_AGE=336`, `N8N_DIAGNOSTICS_ENABLED=false`, `PORT=5678` con chequeo `/healthz`).
- **Spec §7.6**: lista trimestral `n8n/datos/eventos-macro-AAAA-QN.csv`; solo FOMC, CPI y NFP con impacto «alto»; el BCE se
  anota y no veta (RN-34). **§6.3**: `eventos_macro (fecha_utc, pais, evento, impacto, fuente)`, `parametros_semana (semana
  (lunes), escalon_riesgo_pct, drawdown_pct, sesgo jsonb, calculado_en)`. **RN-39** (escalón de la semana, RN-02) ·
  **RN-02** (escalera por caída) · **RNF-01** (un solo código) · **RNF-06** · **RT-08**.
- **ADR-017** (las respuestas de §4.6 entran en la Tanda 3) · **ADR-003** (n8n solo transporta) · **ADR-002** (un solo
  motor en radar-core).
- Skills: `plataforma-automatizacion` (n8n no decide; `prd/` derivado; secretos nunca en un JSON ni en un README),
  `plataforma-datos` (escritura con service role; URL y claves por variable de entorno; nunca un remoto en tests),
  `stack-app` (radar-core sin dependencias ni `node:*`; Vitest co-ubicado; `deno check` si se toca radar-core),
  `reglas-proyecto`.
- **Premisa medida (FA-48), código de `dev`:**
  - `n8n/workflows/pruebas/RD-watchdog.json:15-16`: crones `*/15 19-21 * * 1-5` y `45 19 * * 1-5` (corre hasta las 21:45
    y repite las 19:45). `scripts/n8n/workflows.test.mjs:127` fija esos dos crones. **Diferencia con §9.2.**
  - `RD-semana.json:107` llama `POST $env.SUPABASE_URL/functions/v1/semana` con `{}` y lee `escalon_riesgo_pct` y
    `drawdown_pct` de su respuesta (nodo «Armar semana»). **No existe `supabase/functions/semana/`** (Glob). Diferencia.
  - El lector del CSV existe: `parsearEventosMacro` en `scripts/n8n/semana.mjs:38` (cabecera
    `fecha_utc,pais,evento,impacto,fuente`), con su test. **No existe `n8n/datos/`** y el formato no está escrito en
    ningún lado. `RD-semana.json:42` baja el CSV de `$env.EVENTOS_MACRO_CSV_URL`. Diferencia.
  - **No existe `infra/n8n/`** (Glob: solo `infra/healthchecks/checks.json`). Los JSON de `pruebas/` leen
    `$env.SUPABASE_URL`, `$env.EVENTOS_MACRO_CSV_URL`, `$env.RADAR_EMAIL_DE`, `$env.RADAR_EMAIL_PARA`,
    `$env.HEALTHCHECKS_PING_RD_*` y una variable `$env.N8N_…` en `RD-notificar`. Diferencia.
  - `supabase/config.toml:402-408`: solo `[functions.ingest]` e `[functions.ingest-pushover]`. Diferencia (para `semana`).
  - La escalera de `detectar` se arma en `packages/radar-core/src/radar/detectar.ts:154` (`reconstruirEscalera`, no
    exportada) con `crearEscalera(capitalBase, 'detener')`; el capital base sale de `parametros.contenido.capital.base_usd`
    (`supabase/functions/detectar/procesar.ts:203`) y los cierres de `posiciones` con `cerrada_en` y `resultado_usd`
    (`procesar.ts:240-246`).
  - `parametros_semana` no tiene `UNIQUE`; `service_role` tiene `insert` (`0012_radar_esquema.sql:23-30, 246-249`).
  - **Ya cumple, no se toca:**
    - P2: tramo `<rd-plantillas>` de `RD-notificar.json` con su prueba (`workflows.test.mjs:79`).
    - P3 y RF-29 P6: `scripts/producto/gate-paso.mjs:93` corre `vitest run --dir scripts/n8n`, con
      `scripts/producto/gate-paso-n8n.check.mjs`.
    - P8: `scripts/n8n/notificar.mjs` (cuerpo `notificacion_id`, `argumentosMarca` → `enviada`/`fallida`, callback con
      `firma`) y `workflows.test.mjs:61`.
  - **`estado_sistema()` no existe en la base** (Grep: solo aparece en `watchdog.mjs`, `workflows.test.mjs` y los dos
    `RD-watchdog.json`). Ver P1.
- **Specs hermanas:** `01-spec-RF-29.md` (mismo bloque) toca `plantillas.ts` y `RD-notificar.json`; esta spec no los toca.
  `01-spec-RF-24.md` (mismo bloque) suma `[functions.guardian]` a `supabase/config.toml`; esta suma `[functions.semana]` al
  mismo archivo, otra sección. `01-spec-RF-23.md` (bloque 2) cambia `venceEn` en `detectar.ts`; esta solo exporta
  `reconstruirEscalera`. Grep `→ #152` en las specs de la tanda: ninguna deja algo a RF-31. RF-28 y RF-37 aún no tienen spec.
- Pedido: sin adjuntos. El issue trae «Respuestas»: remite a §4.6, aplicada arriba. Para RF-31 no trae nada propio.

## 3. Alcance
**SÍ**
- `RD-watchdog` con los tres crones de §9.2 en su nodo `scheduleTrigger`: `30,45 19 * * 1-5`, `*/15 20 * * 1-5` y
  `0 21 * * 1-5`. Nada más cambia en el JSON. `prd/RD-watchdog.json` se regenera con `node scripts/n8n/derivar-prd.mjs`,
  partiendo de la vigente en `origin/dev` (`node scripts/fabrica/base-vigente.mjs vigente n8n/workflows/prd/RD-watchdog.json`).
  El test C21 de `workflows.test.mjs` pasa a esperar esos tres crones.
- En radar-core:
  - `reconstruirEscalera` de `detectar.ts` se exporta, sin cambiar su cuerpo. Su parámetro pasa a ser solo
    `{ capitalBase, cierres, llenados }`, la parte de `EntradaDetectar` que ya usa.
  - Archivo nuevo `radar/semana.ts`, con `estadoSemana({ capitalBase, cierres, llenados })` →
    `{ escalonRiesgoPct, drawdownPct }`:
    - `escalonRiesgoPct` = `reconstruirEscalera(...).riesgoPct()`, la misma escalera de `detectar` (RNF-01, RF-23 P3).
    - `drawdownPct` = caída del capital cerrado desde su máximo, en %. Se recorren los cierres en orden de tiempo,
      partiendo de `capitalBase` (S2). Sin cierres, 0.
  - Se exporta desde `mod.ts`.
- Edge Function nueva `supabase/functions/semana/` (Deno):
  - Atiende el `POST` de `RD-semana`. Solo con la clave del service role (`Authorization: Bearer …`, comparada en tiempo
    constante con `compararSecreto`); otra clave → 401 sin tocar la base.
  - Lee los parámetros vigentes (`capital.base_usd`) y las posiciones, y arma cierres y llenados igual que `detectar`.
  - Llama `estadoSemana`.
  - Inserta una fila en `parametros_semana`: `semana` = lunes siguiente en America/Santiago (S3), `escalon_riesgo_pct`,
    `drawdown_pct` y `sesgo = null` (§4.6 RF-31 P1).
  - Responde 200 con `{ semana, escalon_riesgo_pct, drawdown_pct }`.
  - Falla en cerrado: sin parámetros vigentes o sin `capital.base_usd` numérico, responde 500 `{"error":"semana_fallo"}`
    sin insertar y sin texto interno (RNF-04, RNF-06).
  - Va envuelta con `conObservabilidad`, Sentry y `crearRegistroJobs` (`jobs_runs` con `job = 'semana'`; RF-37 P4, Flujo A).
- `supabase/config.toml`: sección `[functions.semana]` con `verify_jwt = false` (RF-39 P2).
- `n8n/datos/README.md` (nuevo), con el formato del CSV trimestral:
  - nombre `eventos-macro-AAAA-QN.csv` en `n8n/datos/`;
  - cabecera exacta `fecha_utc,pais,evento,impacto,fuente`;
  - `fecha_utc` en ISO 8601 UTC con `Z`;
  - `impacto = alto` solo para FOMC, CPI y NFP; el BCE con `medio`, porque se anota y no veta (S4);
  - `RD-semana` lo baja de `EVENTOS_MACRO_CSV_URL`;
  - las fechas reales las carga Sergio cada trimestre;
  - un bloque de ejemplo ` ```csv ` con fechas de 2099 y eventos marcados «(ejemplo)».

  Un test lee ese bloque con `parsearEventosMacro`.
- `infra/n8n/README.md` (nuevo), solo para `radar-n8n-pruebas`:
  - las variables de §9.5 con sus valores fijos;
  - `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` (S5), para que los nodos lean `$env`;
  - por nombre y sin valor, cada variable `$env.*` que leen los cinco JSON de `pruebas/` y `N8N_ENCRYPTION_KEY`
    (distinta por instancia, en Doppler).

  Un test compara la lista con los JSON.

**NO**
- La RPC `estado_sistema()` y su regla «cada problema una sola vez al día»:
  - §4.6 RF-31 P1 y RF-35 P3 se la dan a RF-35, y §4.7 deja RF-35 fuera de esta tanda («se anota en los pendientes del PR y
    no se construye»);
  - va a los pendientes del PR y a P1;
  - `RD-watchdog` sigue llamándola por nombre, con `active: false`, como en `dev`.
- «Sin narrativa este mes.» en el informe y todo `RD-informe` (→ RF-28 de esta tanda, bloque 4 · Spec §4.7, fila RF-28: «toda
  la RF: … `RD-informe` y el informe sin narrativa si Claude falla»). La spec de RF-28 aún no existe: ver P2.
- Las gracias de healthchecks (`infra/healthchecks/checks.json`) y el cron `refrescar_metricas` (→ RF-37 y RF-28 de esta
  tanda · Spec §4.6 RF-37 P3 y P5; §4.7 guía).
- Tocar `scripts/n8n/{notificar,watchdog,semana,informe,error,plantillas}.*` (salvo el test nuevo de `semana.test.mjs`),
  `RD-notificar.json`, `RD-semana.json`, `RD-informe.json`, `RD-error.json` ni `scripts/producto/gate-paso.mjs`: ya cumplen
  P2, P3 y P8, o son de RF-28 y RF-29.
- Renombrar el nodo «Cada 15 min 19-21 h y 19:45» de `RD-watchdog` o cambiar otro nodo.
- El sesgo macro (RN-45) en `semana`: queda `null` (§4.6 RF-31 P1).
- Un CSV con fechas reales, o cualquier archivo `n8n/datos/eventos-macro-*.csv`: las fechas las carga Sergio.
- `infra/n8n/{pruebas,prd}/Dockerfile`, cualquier archivo de `infra/n8n/prd/**`, `scripts/n8n/aplicar.mjs` y
  `.github/workflows/n8n-prd.yml` (§9.4, §9.5; P7 se limita a la instancia de pruebas).
- Cambiar la lógica de `crearEscalera`, `detectarSenal`, `venceEn` o de `procesar.ts` (RF-23); una migración; un `UNIQUE` en
  `parametros_semana`.
- Probar contra `radar-n8n-pruebas`, Supabase remoto, healthchecks o Sentry reales (RT-08).
- Dependencias nuevas, `package.json`, `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `n8n/workflows/pruebas/RD-watchdog.json` | modificar | solo `parameters.rule.interval` del `scheduleTrigger`: los tres crones de §9.2 |
| `n8n/workflows/prd/RD-watchdog.json` | modificar | regenerado con `node scripts/n8n/derivar-prd.mjs`, nunca a mano; parte de la vigente en `origin/dev` |
| `scripts/n8n/workflows.test.mjs` | modificar | C21 con los tres crones (C1); caso nuevo de variables de `infra/n8n/README.md` (C9) |
| `scripts/n8n/semana.test.mjs` | modificar | caso nuevo: el ejemplo de `n8n/datos/README.md` (C8) |
| `n8n/datos/README.md` | crear | formato del CSV trimestral de eventos macro (C8) |
| `infra/n8n/README.md` | crear | variables de `radar-n8n-pruebas` (C9) |
| `packages/radar-core/src/radar/detectar.ts` | modificar | solo `export` de `reconstruirEscalera` y su parámetro `{ capitalBase, cierres, llenados }` |
| `packages/radar-core/src/radar/semana.ts` | crear | `estadoSemana` (C2, C3) |
| `packages/radar-core/src/radar/semana.test.ts` | crear | C2, C3 |
| `packages/radar-core/src/mod.ts` | modificar | exporta `estadoSemana` y `reconstruirEscalera` |
| `supabase/functions/semana/semana.ts` | crear | `manejarPeticion(req, { clave, db, ahora })` (C4–C6) |
| `supabase/functions/semana/semana.test.ts` | crear | C4–C6 |
| `supabase/functions/semana/index.ts` | crear | entrada Deno: cliente PostgREST mínimo con `fetch`, `conObservabilidad`, Sentry, `crearRegistroJobs` (C7) |
| `supabase/functions/semana/deno.json` | crear | `imports` como `supabase/functions/detectar/deno.json` |
| `supabase/config.toml` | modificar | `[functions.semana]` con `verify_jwt = false` (C7) |

Plantilla copia de producción (CE4, F12): `n8n/workflows/prd/RD-watchdog.json` está en `rutas.plantillas_produccion`.
Parte de `node scripts/fabrica/base-vigente.mjs vigente n8n/workflows/prd/RD-watchdog.json`. Solo cambia la lista de
expresiones cron del nodo «Cada 15 min 19-21 h y 19:45» (de dos a tres). No se quita ningún nodo, credencial, conexión,
`$env.*` ni expresión `{{ … }}`.

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 `n8n/workflows/prd/RD-watchdog.json` parte de la vigente en `dev` y no borra nada que esta
spec no nombre.

**Del cambio.** Antes de correr pruebas en la nube: `test -d node_modules || pnpm install --frozen-lockfile`. Datos
inventados, sin red, con dobles de la base (RT-08). Sin pantalla ni botón: no aplican la Regla D ni el mensaje canónico.

*Horario del watchdog*
- **C1** · Dado `n8n/workflows/pruebas/RD-watchdog.json` · Cuando se leen las expresiones cron de su nodo
  `n8n-nodes-base.scheduleTrigger` · Entonces son exactamente, en este orden, `['30,45 19 * * 1-5', '*/15 20 * * 1-5',
  '0 21 * * 1-5']`; `settings.timezone` sigue `"America/Santiago"` y los demás nodos y `connections` son iguales a los de
  `origin/dev`. Además:
  - `node scripts/n8n/derivar-prd.mjs --check` termina con código 0;
  - `grep -c "19-21 \* \* 1-5" n8n/workflows/pruebas/RD-watchdog.json n8n/workflows/prd/RD-watchdog.json` imprime `0`
    en los dos (el cron viejo ya no está; el nombre del nodo no lleva `* * 1-5`);
  - `grep -c "\*/15 20 \* \* 1-5" n8n/workflows/prd/RD-watchdog.json` imprime `1`.

  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «RF-31 · C21 · disparos, zona horaria y error workflow» (con los tres
  crones nuevos) y esos comandos.

*Escalón y caída de la semana · `packages/radar-core/src/radar/semana.test.ts`*
- **C2** · Dado `capitalBase = 5000`, `llenados = ['2026-11-02T21:10:00Z', '2026-11-10T21:10:00Z', '2026-11-17T21:10:00Z',
  '2026-12-01T21:10:00Z']` y `cierres` (en desorden a propósito):
  - `{ tiempoCierreUtc: '2026-11-19T21:00:00Z', resultadoUsd: -150, rNeto: -0.5 }`
  - `{ tiempoCierreUtc: '2026-11-05T21:00:00Z', resultadoUsd: 200, rNeto: 0.8 }`
  - `{ tiempoCierreUtc: '2026-11-12T21:00:00Z', resultadoUsd: -300, rNeto: -1 }`

  · Cuando se llama `estadoSemana({ capitalBase, cierres, llenados })` · Entonces:
  - `escalonRiesgoPct` es `0.5`: capital 4750 contra un máximo de 5200, caída de 8,65 %, banda 6–10 % de RN-02;
  - `drawdownPct` vale `450 / 5200 × 100` (`toBeCloseTo(8.653846, 5)`);
  - `escalonRiesgoPct` es igual a `reconstruirEscalera({ capitalBase, cierres, llenados }).riesgoPct()`.

  · **Verifica:** `packages/radar-core/src/radar/semana.test.ts` › «RF-31 · C2 · escalón y caída desde el máximo con la
  escalera de detectar»
- **C3** · Dado `capitalBase = 5000` · Cuando se llama `estadoSemana` con `cierres = []` y `llenados = []` · Entonces
  devuelve exactamente `{ escalonRiesgoPct: 1, drawdownPct: 0 }`. Con un solo cierre `+300` devuelve
  `{ escalonRiesgoPct: 1, drawdownPct: 0 }` (el máximo sube con el capital). Además:
  - `grep -c "crearEscalera(" packages/radar-core/src/radar/semana.ts` imprime `0` (usa `reconstruirEscalera`, no arma otra);
  - `grep -nE "from 'node:|Date\.now|Math\.random|process\.env" packages/radar-core/src/radar/semana.ts` no imprime nada;
  - `pnpm deno:check` termina con código 0.

  · **Verifica:** `packages/radar-core/src/radar/semana.test.ts` › «RF-31 · C3 · sin cierres y con ganancia: escalón 1 %
  y caída 0», y esos comandos.

*Edge Function `semana` · `supabase/functions/semana/semana.test.ts`.* El doble `db` expone `parametrosVigentes()` (fila de
`parametros` con `vigente = true` o `null`), `posiciones()` (filas de `posiciones`) y `guardarSemana(fila)` (el único
`insert`, en `parametros_semana`). `clave = 'clave-de-prueba-no-real'` y `ahora = new Date('2026-12-27T22:30:00Z')`
(domingo 19:30 de Chile).
- **C4** · Dado `parametrosVigentes()` → `{ version: 1, contenido: { capital: { base_usd: 5000 } } }` y `posiciones()` con
  cuatro filas:
  - tres cerradas, cada una con `abierta_en` = un llenado de C2 y `cerrada_en`, `resultado_usd` y `r_real` = los cierres
    de C2;
  - una `abierta` con `abierta_en = '2026-12-01T21:10:00Z'`, `cerrada_en = null` y `resultado_usd = null`.

  · Cuando llega `POST` con `Authorization: Bearer clave-de-prueba-no-real` y cuerpo `{}` · Entonces:
  - responde 200 con JSON `{ semana: '2026-12-28', escalon_riesgo_pct: 0.5, drawdown_pct: <≈ 8.653846> }`;
  - `guardarSemana` se llamó una vez, con `{ semana: '2026-12-28', escalon_riesgo_pct: 0.5, drawdown_pct: <el mismo>,
    sesgo: null }`.

  Una posición cerrada con `resultado_usd = null` (`no_llenada`, §6.3) no cuenta como cierre: agregarla no cambia la
  respuesta.
  · **Verifica:** `supabase/functions/semana/semana.test.ts` › «RF-31 · C4 · calcula con radar-core y guarda la foto de la
  semana»
- **C5** · Dado el `db` de C4 · Cuando llega el `POST` con `Authorization: Bearer otra-clave`, y después sin `Authorization` ·
  Entonces cada uno responde 401 con `{"error":"no_autorizado"}`, y `parametrosVigentes`, `posiciones` y `guardarSemana` no
  se llamaron. Con `clave = ''` (falta la variable del entorno) responde 500 `{"error":"semana_fallo"}` sin llamar al `db`.
  · **Verifica:** `supabase/functions/semana/semana.test.ts` › «RF-31 · C5 · solo con la clave del service role»
- **C6** · Dado `parametrosVigentes()` → `null`; después `{ contenido: { capital: {} } }`; después
  `posiciones()` que rechaza con `new Error('PostgREST respondió 500 detalle-interno-de-prueba')` · Cuando llega el `POST`
  con la clave buena en cada caso · Entonces los tres responden 500 con exactamente `{"error":"semana_fallo"}`,
  `guardarSemana` no se llamó y ningún cuerpo contiene `detalle-interno-de-prueba` (RNF-04).
  · **Verifica:** `supabase/functions/semana/semana.test.ts` › «RF-31 · C6 · sin parámetros o con un fallo no guarda nada»
- **C7** · Dado los archivos nuevos · Cuando se corren estos comandos · Entonces:
  - `pnpm exec vitest run supabase/functions/_shared/observabilidad.test.ts` termina con código 0: la revisión de cada
    `index.ts` ya incluye `semana`, con `conObservabilidad(` y la importación de `../_shared/sentry.ts`;
  - `grep -c "crearRegistroJobs(" supabase/functions/semana/index.ts` imprime `1` o más;
  - `grep -n -A1 '^\[functions\.semana\]' supabase/config.toml` imprime la sección y, en la línea siguiente,
    `verify_jwt = false`;
  - `grep -nE "senales|evaluaciones_guardian|notificaciones|combinaciones|SUPABASE_SECRET_KEY|https?://" supabase/functions/semana/index.ts supabase/functions/semana/semana.ts`
    no imprime nada: no escribe señales ni avisa, y la URL sale de `SUPABASE_URL` del entorno;
  - `pnpm deno:check` termina con código 0 (incluye `supabase/functions/semana/index.ts`).

  · **Verifica:** esos comandos, con esa salida.

*CSV de eventos y variables de n8n-pruebas*
- **C8** · Dado `n8n/datos/README.md` · Cuando el test toma su primer bloque cercado ` ```csv ` y llama
  `parsearEventosMacro(bloque, '2099-01-01T00:00:00Z')` · Entonces:
  - la primera línea del bloque es exactamente `fecha_utc,pais,evento,impacto,fuente`;
  - el bloque trae al menos 3 líneas de datos y todas vuelven en `filas`, con `descartadas = 0`;
  - cada `fecha_utc` empieza con `2099-` y termina en `Z`, y cada `evento` termina en `(ejemplo)`;
  - toda fila con `impacto = 'alto'` tiene un `evento` que empieza con `FOMC`, `CPI` o `NFP`;
  - hay al menos una fila `BCE` con `impacto = 'medio'`.

  Además
  `grep -cE "eventos-macro-AAAA-QN\.csv|EVENTOS_MACRO_CSV_URL" n8n/datos/README.md` imprime `2` o más, y
  `ls n8n/datos/` muestra solo `README.md`.
  · **Verifica:** `scripts/n8n/semana.test.mjs` › «RF-31 · C8 · el ejemplo del formato se lee con parsearEventosMacro», y
  esos comandos.
- **C9** · Dado `infra/n8n/README.md` y los cinco JSON de `n8n/workflows/pruebas/RD-{notificar,watchdog,semana,informe,error}.json`
  · Cuando el test junta los nombres de `/\$env\.([A-Z][A-Z0-9_]*)/g` de los cinco JSON · Entonces:
  - cada nombre aparece en el README, más `N8N_ENCRYPTION_KEY`;
  - el README contiene `radar-n8n-pruebas`;
  - los pares `NOMBRE=valor` del README (regex ``/\b[A-Z][A-Z0-9_]+=[^\s`|]+/g``) son exactamente estos seis:
    `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`, `NODE_FUNCTION_ALLOW_BUILTIN=crypto`,
    `GENERIC_TIMEZONE=America/Santiago`, `EXECUTIONS_DATA_MAX_AGE=336`, `N8N_DIAGNOSTICS_ENABLED=false` y `PORT=5678`.
    Ningún secreto, URL ni correo lleva valor.

  `git diff --name-only origin/dev...HEAD -- 'infra/' ':(exclude).fabrica'` imprime solo `infra/n8n/README.md`.
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «RF-31 · C9 · infra/n8n/README.md nombra las variables que leen los
  workflows de pruebas», y ese comando.

*Lo que ya cumplía sigue igual*
- **C10** · Dado el cambio completo · Cuando se corren estos comandos · Entonces terminan con código 0:
  - `pnpm exec vitest run scripts/n8n`: incluye «RF-31 · C18 · el bloque rd-puro…», «RF-31 · C18 · el tramo
    rd-plantillas…», «RF-31 · C22 · RD-notificar usa el contrato de las RPC de RF-29» y los C1–C17 de la Tanda 2, sin cambios;
  - `pnpm exec vitest run packages/radar-core/src/radar/detectar.test.ts`;
  - `node --test scripts/producto/gate-paso-n8n.check.mjs`;
  - `pnpm portabilidad:check`.

  Además
  `git diff --stat origin/dev...HEAD -- scripts/n8n/notificar.mjs scripts/n8n/watchdog.mjs scripts/n8n/semana.mjs scripts/n8n/informe.mjs scripts/n8n/error.mjs scripts/producto/gate-paso.mjs n8n/workflows/pruebas/RD-semana.json n8n/workflows/pruebas/RD-informe.json n8n/workflows/pruebas/RD-error.json ':(exclude).fabrica'`
  sale vacío.
  · **Verifica:** esos comandos, con esa salida.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.**
  - Lo sube `n8n/workflows/prd/RD-watchdog.json` (`riesgo.reglas_proyecto` y skill `plataforma-automatizacion`: al llegar a
    `main` se aplica en producción).
  - Son medio `supabase/functions/semana/**` (lógica del radar en vivo) y `n8n/workflows/pruebas/RD-watchdog.json`.
  - `supabase/config.toml` no está en la tabla de `riesgo.mjs`. `packages/radar-core/src/radar/**`, los README y los
    tests son bajos.
  - La tanda ya sale alta y nunca entra con auto-merge.
- **Escrituras irreversibles:**
  - Al mergear a `dev`, `supabase-deploy.yml` despliega la función `semana` en `iapro-dev`. Desde ahí, cada `POST` con la
    clave del service role inserta una fila en `parametros_semana`. La llama solo `RD-semana`, que está `active: false` y no
    se importa sola a n8n-pruebas.
  - Si `RD-semana` corre dos veces el mismo domingo, quedan dos fotos de la misma semana. La tabla no tiene `UNIQUE` y
    §4.7 no pide migración; ninguna lógica lee `parametros_semana` (RF-23 P3).
  - El JSON de `prd/` llega a n8n-prd solo por Actions al llegar a `main`, y con `N8N_PRD_APLICAR_HABILITADO=true`. La
    copia del repo puede estar atrasada respecto de producción: antes de aplicarla hay que compararla con el workflow
    vigente en producción (aviso de CE4, va a «Pendientes» del PR).
  - Ningún test llama a Supabase, n8n, healthchecks ni Sentry reales (RT-08).
- **Seguridad:**
  - `semana` exige la clave del service role en tiempo constante (C5) y no devuelve texto de la base (C6).
  - Los README nombran variables sin valor secreto (C9).
  - `verify_jwt = false` es lo que pide RF-39 P2, porque la función valida la clave ella misma.
- **S1** · `RD-semana` manda en «Calcular semana» la credencial `RD-supabase-service`, con `Authorization: Bearer <clave
  del service role>`, igual que en sus demás nodos. Así llega a `semana` como a `guardian`. Fuente: `RD-semana.json:107-115`;
  `supabase/functions/guardian/guardian.ts:177-184`.
- **S2** · «Caída desde el máximo de capital» (Flujo A) es la del capital cerrado: parte de `capitalBase`
  (`parametros.contenido.capital.base_usd`, el mismo de `detectar`) y suma cada `resultado_usd` en orden de cierre. Es la
  misma cuenta con que la escalera elige su banda (`escalera.ts:70-73`). Las posiciones abiertas no cuentan. Fuente: Spec
  §4.2 Flujo A, RN-02, RN-39; `procesar.ts:203, 240-246`.
- **S3** · `semana` = el lunes siguiente a `ahora` en America/Santiago, la misma regla que `lunesYSemana` de
  `scripts/n8n/semana.mjs` (C9 de la Tanda 2: domingo 27-dic-2026 19:30 → `2026-12-28`). Así el email y la fila
  hablan de la misma semana. Fuente: Spec §4.2 Flujo A («Semana NN»), §6.3 (`semana (lunes, date)`).
- **S4** · El BCE va con `impacto = medio`: `detectar` solo veta con `impacto = 'alto'` (`procesar.ts:276`) y §7.6 dice que
  el BCE «se anota y no veta». El valor `medio` es el de la columna `impacto` que el lector ya acepta. Fuente: Spec §7.6,
  RN-34.
- **S5** · La variable de n8n que deja leer `$env` en los nodos se llama `N8N_BLOCK_ENV_ACCESS_IN_NODE` (`false` = permite),
  según la documentación de n8n. Si la versión fijada en Railway la nombra distinto, el constructor usa el nombre real, ajusta
  C9 y lo anota. Fuente: §4.6 RF-31 P7; Tanda 2 `01-spec-RF-31.md` S1 y P7.
- **S6** · `reconstruirEscalera` exportada con parámetro `{ capitalBase, cierres, llenados }`: `detectarSenal` la sigue
  llamando con su `EntradaDetectar`, que tiene esas tres claves. Ningún resultado de `detectar` cambia (C10). Fuente:
  `detectar.ts:154-162`; RNF-01.

## 7. Preguntas abiertas
- P1 · `estado_sistema()` no existe en `dev`. §4.6 (RF-31 P1, RF-35 P3, INT-1 P7) se la da a RF-35, que §4.7 deja fuera de esta
  tanda. Pero la guía de §4.7 pide a «RF-31, RF-37» «un problema una sola vez al día», y eso solo lo puede cumplir esa RPC.
  Esta spec la deja en los pendientes del PR (regla de §4.7), así que `RD-watchdog` queda sin con qué trabajar. ¿La construye
  una tarea aparte, o RF-31 en esta tanda con un pedido nuevo? · **Bloquea:** no (el resto de RF-31 no depende de ella) ·
  **Se resuelve con:** respuesta de Sergio; Spec §4.6 RF-35 P3, §4.7 «Fuera», §9.2.
- P2 · La línea «Sin narrativa este mes.» (§4.6 RF-31 P6) queda en RF-28 por la guía de §4.7 («el informe sin narrativa si
  Claude falla»). Hoy `plantillaInforme` dice «La narrativa de este mes no está disponible · Las métricas están en el
  dashboard del radar» (`scripts/n8n/plantillas.ts:276`). La spec de RF-28 tiene que incluirla en su SÍ; si no, la cierra
  INT-1 · **Bloquea:** no · **Se resuelve con:** spec de RF-28 de #152 (bloque 4) o INT-1 (§4.7).

## 8. Fuera de la Spec
- Renombrar el nodo «Cada 15 min 19-21 h y 19:45» para que diga el horario nuevo: la Spec no lo pide.
- Un `UNIQUE (semana)` en `parametros_semana` para que dos corridas del mismo domingo no dejen dos fotos: la Spec no lo pide
  y §4.7 limita los cambios de esquema a lo que §4.6 cambia.
