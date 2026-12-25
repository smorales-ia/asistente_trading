# Spec · tarea 49 · relanzar la corrida automática sin elegir un bloque (SC-01)

Estado: LISTA

- **Interfaz:** IF-01 (Consola de Backtest; aquí, su corrida en GitHub Actions) · **Tipo:** fix · **Scope:** backtest · **Issue:** #49

## 1. Objetivo
Cuando Sergio relanza a mano la corrida del backtest con `modo = automatica`, el workflow `backtest-corrida.yml` deja de
exigirle el input `bloque`, que ese modo ignora. Con `modo = manual` el bloque sigue haciendo falta: sin él la corrida
sale en 1 sin hacer nada. Es lo que la Spec ya pide en RF-18 y lo único que falta en el código (ADR-016 §Resolución).

## 2. Contexto (fuentes)
- **RF-18** (Spec §3.3, sin ⚠ en el mapa): `workflow_dispatch` con `bloque`, `ambiente` y `modo`; `automatica` «relanza
  la secuencia completa en `dev` sin volver a firmar, ignora `bloque` y `ambiente` y **no exige elegir un bloque**; el
  bloque `prueba` sigue protegido por RN-25; SC-01, issue 49». SC-02 (artefactos `events/*.csv`) ya está en RF-18 y
  en el código (caso «C5 · sube events como artefacto» de `workflow.test.ts`).
- **ADR-016** §Resolución, líneas 73–74: «RF-18, RF-03 y §7.1 recogen SC-01, SC-02 y SC-24, ya construidos. Queda por
  hacer en código que el modo `automatica` no exija elegir un bloque (issue 49)».
- **RO-01 y RO-02** (`docs/brain/reglas/corrida.md`): la corrida la dispara Sergio en Actions; ninguna sesión la corre.
  `docs/brain/reglas/comandos.md:38-45`: el disparo es con `-f modo=automatica` y `--ref dev`.
- **La pregunta del issue ya está resuelta en la Spec** (`issue.md:21`): SC-01 y SC-02 están escritos en RF-18
  (Spec v1.2.11, 24-dic-2026, ADR-016). Esta tarea no toca la Spec; no hace falta `spec:mapa`.
- **Código medido (FA-48, 25-dic-2026):**
  - `packages/backtest/ci/backtest-corrida.yml:29-33`: `bloque` es `type: choice`, `required: true`, sin `default`.
    `ambiente` (34-39) tiene `default: dev` y `modo` (40-45) `default: manual`: ninguno de los dos obliga a elegir.
  - El job `automatica` no lee `inputs.bloque` ni `inputs.ambiente` (líneas 56-135); solo el job `manual` lee
    `inputs.bloque` (línea 168) e `inputs.ambiente` (línea 143).
  - `.github/workflows/backtest-corrida.yml` existe y hoy es idéntico a la copia de `packages/backtest/ci/`
    (`workflow.test.ts` › «C26 · la copia en .github es idéntica» lo exige byte a byte).
  - `packages/backtest/src/corrida/workflow.test.ts:56` (caso RF-18 «C22») fija hoy `bloque.required === true`.
  - Con `bloque` vacío el job `manual` corre `pnpm backtest corrida manual --bloque ""`: `bandera()`
    (`supabase.ts:206-211`) devuelve `null` para un valor vacío y `manual()` (`orquestar.ts:191-194`) sale con
    «manual: --bloque «» no es un bloque; válidos: …; no se hizo nada» antes de tocar la red. El test de hoy
    (`orquestar.test.ts:394`) prueba `['manual']` sin bandera, no `--bloque ''`.
- Sin `CLAUDE.md` en `packages/` ni en `.github/`. `docs/CLAUDE.md`: la Spec no se toca ni se duplica.

## 3. Alcance
**SÍ**
- El input `bloque` de `workflow_dispatch` pasa a `required: false`, sin `default`, con su `type: choice` y sus 8
  opciones de hoy. Con eso un disparo con `-f modo=automatica` sin `-f bloque=…` es aceptado.
- `ambiente` y `modo` quedan como están (los dos ya tienen `default`, no obligan a elegir).
- El job `automatica` sigue sin leer `inputs.bloque` ni `inputs.ambiente` (guarda de regresión de «ignora»).
- Con `modo = manual` y `bloque` vacío, la corrida sale en 1 sin red ni órdenes (prueba de regresión con
  `--bloque ''`, que es lo que el workflow pasa cuando el input viene vacío).
- El caso RF-18 «C22» de `workflow.test.ts` se ajusta a `required: false`.
- `.github/workflows/backtest-corrida.yml` queda idéntico byte a byte a `packages/backtest/ci/backtest-corrida.yml`
  (la copia la escribe una persona: ver S1).

**NO**
- Cambiar la Spec (RF-18 ya trae SC-01 y SC-02), un ADR o una RO.
- Darle un `default` a `bloque`: con `modo = manual` correría un bloque que nadie eligió.
- Cambiar la `description` de `bloque`, el comentario de cabecera, los `if` de jobs o pasos, `environment`, permisos,
  `concurrency`, `timeout-minutes` o los artefactos.
- Agregar al job `manual` un paso o un `if` que valide el bloque: ya lo valida la CLI (`orquestar.ts:193-194`).
- Tocar `packages/backtest/src/**` fuera de los dos tests (cambiaría `huella_codigo` e invalidaría los bloques
  guardados en el bucket, `docs/brain/reglas/corrida.md` §RO-01 «Dos cosas que conviene saber»).
- Tocar `packages/backtest/config/**` (pre-registro firmado, riesgo alto) o disparar la corrida (RO-02).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/ci/backtest-corrida.yml` | modificar | `on.workflow_dispatch.inputs.bloque.required`: `true` → `false` (una línea) |
| `packages/backtest/src/corrida/workflow.test.ts` | modificar | casos de C1 a C3; el caso RF-18 «C22» espera `required: false` |
| `packages/backtest/src/corrida/orquestar.test.ts` | modificar | caso de C4 (dobles, sin red) |
| `.github/workflows/backtest-corrida.yml` | modificar | copia byte a byte de `packages/backtest/ci/backtest-corrida.yml` (C5); la escribe una persona, no la fábrica (S1) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 49`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/49/` · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta tarea):
- **C1** · Dado `packages/backtest/ci/backtest-corrida.yml` · Cuando se parsea con `yaml` · Entonces
  `on.workflow_dispatch.inputs.bloque` tiene `type: choice`, `required: false`, ninguna clave `default` y
  `options: [base, gestion, veto, sesgo, robustez, no_vistos, portafolio, prueba]`; y el caso RF-18 «C22 · sola al
  entrar a dev y a mano con bloque y ambiente» espera `required` igual a `false`
  · **Verifica:** `packages/backtest/src/corrida/workflow.test.ts` › «#49 C1 · automatica no exige elegir bloque»
- **C2** · Dado el mismo archivo · Cuando se leen los otros dos inputs · Entonces `ambiente` sigue con `type: choice`,
  `required: true`, `default: dev` y `options: [dev, prd]`, y `modo` sigue con `type: choice`, `required: true`,
  `default: manual` y `options: [manual, automatica]`
  · **Verifica:** `packages/backtest/src/corrida/workflow.test.ts` › «#49 C2 · ambiente y modo no cambian»
- **C3** · Dado el mismo archivo · Cuando se serializa a texto el job `automatica` (`JSON.stringify(flujo.jobs.automatica)`)
  · Entonces no contiene `inputs.bloque` ni `inputs.ambiente`; y en el job `manual` el paso
  `pnpm backtest corrida manual --bloque "$BLOQUE"` sigue con `env.BLOQUE` igual a `${{ inputs.bloque }}`
  · **Verifica:** `packages/backtest/src/corrida/workflow.test.ts` › «#49 C3 · automatica ignora bloque y ambiente»
- **C4** · Dado un pre-registro vigente firmado en el doble de la base · Cuando se ejecuta `ejecutarCorrida` con
  `['manual', '--bloque', '']` (lo que corre el job `manual` con el input vacío) · Entonces sale con código 1,
  `stderr` contiene `base, gestion, veto, sesgo, robustez, no_vistos, portafolio, prueba` y `no se hizo nada`, y ni el
  doble de `fetch` ni el de `ejecutar` fueron llamados
  · **Verifica:** `packages/backtest/src/corrida/orquestar.test.ts` › «#49 C4 · manual con bloque vacío no hace nada»
  (hoy ya pasa: es guarda de regresión, no un rojo)
- **C5** · Dado el PR listo · Cuando corre el caso RF-18 «C26 · la copia en .github es idéntica» · Entonces
  `.github/workflows/backtest-corrida.yml` existe y es idéntico byte a byte a `packages/backtest/ci/backtest-corrida.yml`
  (el caso pasa sin escribir el aviso «Falta copiar packages/backtest/ci/backtest-corrida.yml a .github/workflows/»)
  · **Verifica:** `packages/backtest/src/corrida/workflow.test.ts` › «C26 · la copia en .github es idéntica», y
  `cmp .github/workflows/backtest-corrida.yml packages/backtest/ci/backtest-corrida.yml` sale con código 0 y sin salida
- **C6** · Dado el cambio completo · Cuando corre
  `pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts` · Entonces sale
  con código 0, incluidos los casos de hoy RF-18 «C23», «C24», «C25» y los de la tarea 30 «C1» a «C5» (jobs, `if`,
  pasos, secretos por `env:` y artefactos sin cambios)
  · **Verifica:** ese comando, salida con «passed» y ningún «failed»

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** ninguno en esta tarea: no corre la corrida ni escribe en `iapro-dev`; los tests
  solo leen archivos y usan dobles de `fetch` y `ejecutar` (RT-08). Al entrar el merge a `dev`, el `push` dispara el
  job `automatica`, que encuentra el pre-registro ya firmado (`ya_firmado=1`) y termina en ~30 s sin escribir nada más
  (`docs/brain/reglas/comandos.md:38-40`). Un relanzamiento posterior con `modo = automatica` escribe en `iapro-dev`
  como hoy; lo dispara solo Sergio (RO-02).
- **Riesgo de seguridad:** ninguno nuevo; secretos, permisos y environments no cambian (C6, caso RF-18 «C25»).
- **Nivel esperado: alto.** Lo fija el script por `.github/**` (contrato de riesgo); sin auto-merge, el merge es de
  Sergio. Sin esa fila sería bajo (`packages/backtest/ci/**` y los tests no están en la lista de alto ni en
  `riesgo.reglas_proyecto`); el juicio no lo sube a medio: no cambia la firma ni la secuencia de RN-25.
- **Supuesto S1** · La fábrica no puede escribir `.github/` (referencia §Candado, `.claude/hooks/candado.mjs:104`): el
  constructor cambia `packages/backtest/ci/backtest-corrida.yml` y los tests, y la copia byte a byte a
  `.github/workflows/backtest-corrida.yml` la hace una sesión con el OK de Sergio en el mismo PR, como en la tarea 30.
  Mientras falte, el caso RF-18 «C26» falla (la copia existe y difiere) y el gate sale rojo: la construcción queda
  `BLOQUEADO` en ese paso para Sergio (lo anticipa `00-recepcion.md` §Riesgo previsible) · Fuente: referencia
  §Candado por agente; `workflow.test.ts:221-227`; `.fabrica/tareas/30/01-spec.md` §3 NO.
- **Supuesto S2** · Un input `choice` sin `required` acepta un disparo por la API o `gh workflow run` sin ese campo, y
  el job recibe `inputs.bloque` vacío; en la pantalla de GitHub el menú se ve con la primera opción puesta, que el job
  `automatica` no lee (C3). Es comportamiento de GitHub Actions, no de la Spec · Fuente: RF-18 («ignora `bloque`»).
- **Supuesto S3** · `ambiente` queda `required: true`: con `default: dev` no obliga a elegir, que es lo que RF-18 pide
  («no exige elegir un bloque»; de `ambiente` solo dice «ignora») · Fuente: `backtest-corrida.yml:34-39`.

## 7. Preguntas abiertas
- P1 · ¿Confirmas que el issue se cierra así: la Spec ya trae SC-01 y SC-02 en RF-18 y solo cambia el código de
  `bloque`? · **Bloquea:** no · **Se resuelve con:** Spec RF-18 (§3.3) y ADR-016 §Resolución, líneas 73–74.

## 8. Fuera de la Spec
- Nada: lo que el issue pide (SC-01, SC-02 y «bloque» opcional con `automatica`) está en RF-18. La parte «agregamos
  SC-01 y SC-02 a RF-18» ya la hizo la Spec v1.2.11 (24-dic-2026) y no entra a esta tarea.
