# Spec · tarea 30 · relanzar la corrida automática sin volver a firmar (SC-01 y SC-02)

Estado: LISTA

- **Interfaz:** IF-01 (Consola de Backtest; aquí, su corrida en GitHub Actions) · **Tipo:** feat · **Scope:** backtest · **Issue:** #30

## 1. Objetivo
Si la primera corrida automática del backtest se cae por un motivo técnico (por ejemplo, el BLS bloquea el scraper
de eventos en `datos`), Sergio o una sesión podrán relanzarla a mano desde `backtest-corrida.yml` sin volver a firmar el
pre-registro (la firma es irreversible, RN-25), y la corrida dejará `events/*.csv` como artefacto para respaldarlos a
mano en el repo (§7.1). El bloque `prueba` sigue corriendo una sola vez.

## 2. Contexto (fuentes)
- **RF-18** (Spec §3.3): corrida automática al entrar a `dev` (firma → datos → 8 bloques → subir → informe → decidir →
  issue «Puerta 1»); a mano por `workflow_dispatch` con `bloque` y `ambiente`; una segunda entrada a `dev` no la repite;
  `results/` como artefacto 14 días.
- **RN-25** (Spec §5.3): firma antes de la primera corrida; `prueba` se niega a correr dos veces (`oos_corrido`).
- **RN-13** (Spec §5.1) y **Spec §7.1**: los eventos FOMC, CPI y NFP viven en `events/`; respaldo del BLS «archivo a mano».
- **Decisión ya tomada (fuente del pedido):** `docs/_planes/RESPUESTAS_TANDA1-20261128.md` filas «RF-04 · P2»
  (línea 76) y «RF-10 · P12» (línea 146), y §3 Seguimientos SC-01 y SC-02 (líneas 203–205). El pedido: `issue.md` líneas 16–18 y 30–31.
- Código medido (FA-48): `packages/backtest/src/corrida/orquestar.ts:42-44` (`corrida automatica` ya exige pre-registro
  firmado y no firma); `packages/backtest/src/corrida/firmar.ts:48-51` (una segunda firma sale con `ya_firmado=1` sin
  escribir); `packages/backtest/src/matriz/oos.ts:72-73` (`prueba` se niega con `oos_corrido = true`, test
  `oos.test.ts` › «C19 · se niega a correr dos veces»); `packages/backtest/src/velas/construir.ts:2` (`velas` actualiza
  `events/`, que vive en `packages/backtest/events/{fomc,cpi,nfp}.csv`, `eventos.ts:34`).
- Sin ⚠ en el mapa para RF-18, RN-13 ni RN-25. Sin ADR ni RO aplicables (`docs/brain/reglas/README.md` sin RO vigentes).
  `packages/backtest/CLAUDE.md` no existe.

## 3. Alcance
**SÍ**
- `workflow_dispatch` de `packages/backtest/ci/backtest-corrida.yml` gana un input `modo` (`manual` | `automatica`,
  por defecto `manual`).
- Con `modo = automatica`, corre el job `automatica` (environment `dev`) y no el job `manual`; con `modo = manual`, al revés.
- En un disparo a mano el job `automatica` no firma ni empuja tag: salta esos dos pasos y corre `pnpm backtest corrida
  automatica` y el issue «Puerta 1» igual que tras una firma nueva.
- En `push` a `dev` el comportamiento de hoy no cambia: firma; si ya estaba firmado (`ya_firmado=1`), no corre nada más.
- La protección de `prueba` queda donde está (`oos_corrido`): el relanzamiento usa la misma orden, sin opciones nuevas,
  y se corta si `prueba` se niega (prueba de regresión en `orquestar.test.ts`).
- Los dos jobs suben `packages/backtest/events/*.csv` como artefacto `events` (siempre, aunque la corrida falle).
- Los tests de RF-18 de `workflow.test.ts` que fijan los `if` viejos se ajustan a los nuevos.

**NO**
- Escribir `.github/workflows/backtest-corrida.yml`: la fábrica no escribe `.github/` (referencia §Candado); la copia
  byte por byte la hace una persona en el PR #20 (`issue.md:30`). Este pedido no deja nada a otra tarea de la fábrica.
- Tocar `packages/backtest/config/**` (pre-registro, riesgo alto; `issue.md:31`).
- Cambiar `firmar.ts`, `orquestar.ts`, `oos.ts`, `eventos.ts` ni ningún `.ts` de producción del paquete: el código ya
  hace lo que el relanzamiento necesita (§2, «Código medido»).
- Un rescate del fuera de muestra cuando `prueba` falló después de marcar `oos_corrido` (eso es SC-10, otro seguimiento
  del mismo documento, sin pedido aún).
- Commitear los `events/*.csv` desde el workflow o abrir un PR de datos automático (el respaldo es a mano, §7.1; el
  workflow no empuja a `dev`, RESPUESTAS fila «RF-03 · P1»).
- Los demás seguimientos (SC-03 a SC-31), otro job (`fixtures`, SC-06) o cambiar `concurrency`, permisos o `timeout-minutes`.
- Dependencias nuevas o acciones nuevas: el artefacto usa la misma `actions/upload-artifact@b7c566a772e6b6bfb58ed0dc250532a479d7789f`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/ci/backtest-corrida.yml` | modificar | input `modo`; `if` de los dos jobs y de los pasos de firma, tag, corrida e issue; paso del artefacto `events` en los dos jobs; comentario de cabecera al día |
| `packages/backtest/src/corrida/workflow.test.ts` | modificar | tests de C1 a C5 y C8; el caso RF-18 «C23» pasa a esperar los `if` nuevos de los jobs |
| `packages/backtest/src/corrida/orquestar.test.ts` | modificar | tests de C6 y C7 (dobles, sin red) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 30`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/30/` · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta tarea):
- **C1** · Dado `packages/backtest/ci/backtest-corrida.yml` · Cuando se parsea con `yaml` · Entonces
  `on.workflow_dispatch.inputs.modo` tiene `type: choice`, `required: true`, `default: manual` y
  `options: [manual, automatica]`, y `bloque` y `ambiente` conservan sus `options` de hoy
  (`[base, gestion, veto, sesgo, robustez, no_vistos, portafolio, prueba]` y `[dev, prd]`)
  · **Verifica:** `packages/backtest/src/corrida/workflow.test.ts` › «C1 · workflow_dispatch trae la opción modo»
- **C2** · Dado el mismo archivo · Cuando se leen los jobs · Entonces siguen siendo solo `automatica` y `manual`;
  `jobs.automatica.if` es exactamente `${{ github.event_name == 'push' || inputs.modo == 'automatica' }}` y
  `jobs.automatica.environment` sigue siendo `dev`; `jobs.manual.if` es exactamente
  `${{ github.event_name == 'workflow_dispatch' && inputs.modo == 'manual' }}`
  · **Verifica:** `packages/backtest/src/corrida/workflow.test.ts` › «C2 · cada modo corre un solo job» (y el caso RF-18 «C23 · jobs, environments y permisos» ajustado a estos dos `if`)
- **C3** · Dado el job `automatica` · Cuando se leen sus pasos · Entonces el paso con `id: firma`
  (`pnpm backtest corrida firmar --firmado-por "$FIRMADO_POR"`) tiene `if` exactamente `${{ github.event_name == 'push' }}`
  y el paso del tag (`git tag "$TAG" "$GITHUB_SHA"`) tiene `if` exactamente
  `${{ github.event_name == 'push' && steps.firma.outputs.ya_firmado == '0' }}`: en un disparo a mano no se firma ni se empuja tag
  · **Verifica:** `packages/backtest/src/corrida/workflow.test.ts` › «C3 · a mano no firma ni empuja tag»
- **C4** · Dado el job `automatica` · Cuando se leen sus pasos · Entonces el paso de la corrida y el del issue «Puerta 1»
  tienen `if` exactamente `${{ github.event_name == 'workflow_dispatch' || steps.firma.outputs.ya_firmado == '0' }}`, y
  su `run` es idéntico al de hoy: `pnpm backtest corrida automatica --mencion "$MENCION"` y
  `gh issue create --title "Puerta 1" --body-file packages/backtest/results/puerta1.md --repo "$GITHUB_REPOSITORY"`
  (sin opciones nuevas que salten un bloque); el orden firma → tag → corrida → issue → artefactos no cambia
  · **Verifica:** `packages/backtest/src/corrida/workflow.test.ts` › «C4 · a mano relanza la secuencia completa»
- **C5** · Dado cada job (`automatica` y `manual`) · Cuando se leen sus pasos · Entonces hay un paso
  `actions/upload-artifact@b7c566a772e6b6bfb58ed0dc250532a479d7789f` con `if: ${{ always() }}`, `with.name: events`,
  `with.path: packages/backtest/events/*.csv` y `with.retention-days: 14`, ubicado después del paso de la corrida y
  antes del paso del artefacto `results`, que sigue siendo el último
  · **Verifica:** `packages/backtest/src/corrida/workflow.test.ts` › «C5 · sube events como artefacto»
- **C6** · Dado un pre-registro vigente firmado (`firmado_en` con fecha) en el doble de la base · Cuando se ejecuta
  `ejecutarCorrida` con `['automatica', '--mencion', 'usuario-de-prueba']` (lo que corre el relanzamiento) · Entonces
  sale con código 0, `ejecutar` nunca recibe `['prereg']` y ninguna llamada del doble de `fetch` va a una URL que
  contenga `/rest/v1/rpc/firmar_preregistro`
  · **Verifica:** `packages/backtest/src/corrida/orquestar.test.ts` › «C6 · el relanzamiento no vuelve a firmar»
- **C7** · Dado un pre-registro vigente firmado y el doble de `ejecutar` que devuelve 1 para
  `['correr', '--bloque', 'prueba']` (lo que hace `prueba` con `oos_corrido = true`, `oos.ts:72-73`) · Cuando se ejecuta
  `ejecutarCorrida` con `['automatica', '--mencion', 'usuario-de-prueba']` · Entonces sale con código 1, `stderr`
  contiene `correr --bloque prueba`, la última orden ejecutada es `['correr', '--bloque', 'prueba']`, no se ejecutó
  ningún `subir`, `informe` ni `decidir` y no existe `results/puerta1.md`
  · **Verifica:** `packages/backtest/src/corrida/orquestar.test.ts` › «C7 · un relanzamiento tras prueba se corta ahí»
- **C8** · Dado el archivo modificado · Cuando corre `pnpm --filter backtest exec vitest run src/corrida/workflow.test.ts src/corrida/orquestar.test.ts`
  · Entonces sale con código 0, incluidos los casos RF-18 «C22», «C24», «C25» (ningún `run` con `${{`, `set -x`,
  `printenv` ni `SUPABASE_SECRET_KEY`; acciones por SHA) y «C26» (sigue avisando y saltando mientras no exista la
  copia en `.github/workflows/`)
  · **Verifica:** ese comando, salida «Tests … passed» sin fallos

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** el job, cuando GitHub lo corra (solo después de que el PR #20 copie el archivo a
  `.github/workflows/`), escribe en `iapro-dev`: marca `oos_corrido`, sube corridas a `backtests` y Storage, llama
  `decidir_combinacion()` y abre el issue «Puerta 1». La firma (`firmar_preregistro`, irreversible) queda solo en `push`.
  Esta tarea no corre nada de eso: los tests usan dobles de `fetch` y de `ejecutar` y solo leen archivos (RT-08).
- **Riesgo de seguridad:** un disparo a mano con `modo = automatica` corre con `contents: write` e `issues: write`;
  puede dispararlo quien ya puede disparar el job `manual` (permiso de escritura en el repo). Los secretos siguen solo
  en el environment y por `env:` (C8).
- **Nivel esperado: medio.** El script da bajo (`packages/backtest/ci/**` y los tests no están en la lista de alto ni en
  `riesgo.reglas_proyecto`); el juicio lo sube a medio porque cambia el disparo y la secuencia de la firma del
  pre-registro (RN-25). Lo subiría a alto tocar `.github/**`, `packages/backtest/config/**`, `package.json` o el lockfile.
- **Límite conocido:** si la primera corrida cayó después de que `prueba` marcó `oos_corrido` (en `subir`, `informe` o
  `decidir`), el relanzamiento se corta en `prueba` (C7) y no llega a la Puerta 1; el rescate es SC-10. Si cayó entre
  la firma y el push del tag, el relanzamiento no empuja el tag (C3).
- **Supuesto S1** · El relanzamiento corre siempre en el environment `dev` e ignora `bloque` y `ambiente`: la corrida
  automática de RF-18 es la del merge a `dev` y el job ya tiene `environment: dev` (Spec RF-18; `backtest-corrida.yml:51`).
- **Supuesto S2** · El artefacto `events` dura 14 días, como `results/` (Spec RF-18); SC-02 no fija plazo.
- **Supuesto S3** · El artefacto va en los dos jobs porque los dos corren `velas`, que actualiza `events/`
  (`orquestar.ts:46` → `datos-mercado.ts:116` → `velas/construir.ts:2`).
- **Supuesto S4** · Mientras no exista `.github/workflows/backtest-corrida.yml`, el caso RF-18 «C26» salta con aviso
  (`workflow.test.ts:159-161`); no se arregla copiando el archivo (`issue.md:30`).

## 7. Preguntas abiertas
- P1 · ¿Basta con que `modo = automatica` ignore `ambiente` (corre en `dev`), o se quiere que con `ambiente = prd` no
  corra nada? · **Bloquea:** no · **Se resuelve con:** Spec RF-18 (la automática es la del merge a `dev`); S1.

## 8. Fuera de la Spec
- El texto de RF-18 (Spec §3.3) nombra solo `bloque` y `ambiente` en `workflow_dispatch`; el input `modo` y el artefacto
  `events` salen de SC-01 y SC-02 (`RESPUESTAS_TANDA1-20261128.md` §3), no de la Spec. Alinear el texto de RF-18 es una
  edición de la Spec para Sergio (no la hace esta tarea).
