# Spec · tarea 134 · Fixtures de E5 en el repositorio (RF-14)

Estado: LISTA

- **Interfaz:** backtest (IF-01) · **Tipo:** feat · **Scope:** backtest · **Issue:** #134

## 1. Objetivo
La orden `pnpm backtest fixtures` (RF-14) ya existe y está probada, pero nada la corre donde están los datos: sus
archivos nunca llegaron al repo. Esta tarea agrega lo que falta para que una corrida de GitHub Actions, lanzada por
Sergio, prepare los datos, rehaga en el runner los bloques `gestion` y `veto` (sin escribir en la base ni en el bucket),
corra `fixtures` y abra un PR a `dev` con los CSV y su espejo JSON. Así la Tanda 2 tiene contra qué probar `detectar`
(RF-23) y el Pine (RF-30) (Spec §3.5).

## 2. Contexto (fuentes)
- **RF-14** (Spec §3.3): 20 operaciones por estrategia aprobada y la serie completa de indicadores por activo y timeframe,
  CSV canónico en `packages/backtest/fixtures/` y espejo JSON en `packages/radar-core/fixtures/`, columnas de §7.5.
- **Spec §7.5**: columnas de `{activo}_{tf}_indicadores.csv` y de `{estrategia}_{activo}_{tf}_trades.csv`.
- **Spec §3.5**: los fixtures de 20 operaciones por estrategia aprobada son lo que la Tanda 1 entrega a la Tanda 2 (RF-30, RF-23).
- **Spec §3.6**: Puerta 1 sí con E5; combinaciones `activa`: E5 · oro · 1d, E5 · EUR/USD · 1d, E5 · BTC · 4h (las dos
  últimas condicionadas **en vivo** por D-02 y D-13, no en el backtest).
- **RT-12** (Spec §11) y DE-12: la nube de la fábrica no descarga datos de mercado; eso corre en Actions o en el PC.
- **RF-18** (Spec §3.3) y RF-02: ningún bloque corre sin pre-registro firmado; secretos del environment; `results/`.
- **RO-02** (`docs/brain/reglas/corrida.md`): la corrida la lanza Sergio en Actions; la fábrica construye, no corre.
- **RO-01** (`docs/brain/reglas/corrida.md`): cada bloque se anuncia en el log antes de correrse; el bloque `prueba` no
  se repite (RN-26) y borrar la marca de un bloque del que dependen otros deja la corrida sin forma de terminar.
- **ADR-016** §Consecuencias: los fixtures de E5 van como tarea propia; no se toca `packages/backtest/config/**`.
- **ADR-002**: una sola implementación (los indicadores salen de `radar-core`, como ya hace `fixtures.ts`).
- Patrón del repo para un workflow del producto: vive en `packages/backtest/ci/` y una sesión con el OK de Sergio lo
  copia a `.github/workflows/` (cabecera de `packages/backtest/ci/backtest-corrida.yml`; su test
  `packages/backtest/src/corrida/workflow.test.ts` › «C26 · la copia en .github es idéntica»).
- Sin ⚠ en el mapa para RF-14, §3.6, §7.5 ni RT-12.

**Premisa medida (FA-48):** `packages/backtest/src/equivalencia/fixtures.ts` ya lee las combinaciones `activa` (GET de
solo lectura), toma las 20 operaciones de la corrida `veto` de `results/` y la serie de `data/velas/`, y escribe
`fixtures/` y el espejo en `radar-core/fixtures/<e>/` y `radar-core/fixtures/series/`; `comparar.test.ts` › «C12 · los
fixtures del repo: CSV y JSON iguales» ya compara lo que haya en el repo. Lo que falta: (a) en el runner, `results/`
llega vacío y `data/velas/` no existe; `prepararDatos` (datos + `velas`) solo se alcanza por `corrida automatica|manual`,
y las dos **suben** corridas y escriben/borran marcas del bucket (`corrida manual --bloque veto` borraría la marca de
`prueba`, RO-01); (b) ningún workflow corre `fixtures` ni abre un PR. Hoy no existen `packages/backtest/fixtures/` ni
`packages/radar-core/fixtures/e5/` (Glob).

## 3. Alcance
**SÍ**
- Subórden nueva `pnpm backtest corrida fixtures`: exige pre-registro vigente firmado; prepara los datos con el mismo paso
  de datos de la corrida (bucket `datos-mercado` → `verificar-datos` → `velas`); corre `correr --bloque gestion`,
  `correr --bloque veto` y `fixtures`, en ese orden, por la misma CLI; anuncia cada uno en el log antes de correrlo.
- Esa subórden no escribe nada en la base ni en el bucket: no llama `subir`, `informe`, `decidir`, `firmar` ni
  `correr --bloque prueba`, no guarda marcas de bloque y no borra ninguna.
- Se corta en el primer paso que falla (código ≠ 0), sin correr los siguientes, con el mensaje de qué paso falló.
- Workflow nuevo `packages/backtest/ci/backtest-fixtures.yml` (solo `workflow_dispatch`, environment `dev`): corre la
  subórden y, si dejó archivos nuevos o cambiados en `packages/backtest/fixtures` o `packages/radar-core/fixtures`, los
  sube en una rama `backtest-fixtures/<GITHUB_RUN_ID>`, abre un PR a `dev` y lanza `gate.yml` sobre esa rama; si no hay
  cambios, termina en verde sin rama ni PR.
- Los secretos de Supabase solo en el paso que corre la subórden; el paso de git y PR solo recibe el token del workflow.
- El test del workflow compara la copia de `.github/workflows/backtest-fixtures.yml` con la de `ci/` si la copia existe
  (si no, avisa y pasa), igual que C26 de `backtest-corrida`.
- Se actualizan los comentarios de cabecera de `orquestar.ts` y `cli.ts` que enumeran las subórdenes de `corrida`.

**NO**
- `.github/workflows/backtest-fixtures.yml` (la copia): `.github/**` no lo escribe ningún agente (referencia §Candado);
  la hace una sesión con el OK de Sergio, como con `backtest-corrida.yml` (pendiente del PR).
- `.github/workflows/backtest-corrida.yml` y `packages/backtest/ci/backtest-corrida.yml` no cambian (C23 y C26 de su test
  exigen exactamente los jobs `automatica` y `manual` y la copia idéntica).
- `packages/backtest/config/**` (pre-registro, riesgo alto; ADR-016 y el issue: sin re-firma).
- `packages/backtest/src/equivalencia/fixtures.ts` y su test: la orden RF-14 queda como está (selección de las 20
  operaciones, columnas, warmup, validación previa).
- Los archivos de fixtures (`packages/backtest/fixtures/**`, `packages/radar-core/fixtures/e5/**`,
  `packages/radar-core/fixtures/series/**`): los genera la corrida en Actions, nunca a mano ni en la nube (RT-12).
- El bloque `prueba` y el fuera de muestra (RN-26, issue «Notas»); `informe`, `decidir` y el issue «Puerta 1».
- Reusar las marcas del bucket para `gestion` y `veto`: esta misma tarea cambia `packages/backtest/src/**`, así que
  `huella_codigo` ya no calzaría con ninguna marca (RO-01 §«Dos cosas que conviene saber»).
- `.github/README.md`, `docs/brain/**`, ADR-016 y la Spec (`docs/_md/`).
- Dependencias nuevas.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/corrida/orquestar.ts` | modificar | subórden `fixtures` en `SUBORDENES`, `USO` y el despachador; comentario de cabecera |
| `packages/backtest/src/corrida/orquestar.test.ts` | modificar | tests de C1 a C6 |
| `packages/backtest/src/cli.ts` | modificar | solo el comentario de cabecera: `corrida <firmar\|automatica\|manual\|fixtures>` |
| `packages/backtest/ci/backtest-fixtures.yml` | crear | workflow `backtest-fixtures` |
| `packages/backtest/src/corrida/workflow-fixtures.test.ts` | crear | tests de C7 a C12 (lee el YAML con `yaml`, sin red) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 134`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto ·
CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Los tests de `orquestar.test.ts` usan los dobles que ya trae el archivo (`correr`, `ejecutar` y `fetch`
simulados, `SUPABASE_URL` = `https://ejemplo.invalid`, clave `clave-de-prueba-123`); ninguno sale a la red. Los nombres
de los casos llevan el prefijo «#134 · » para no chocar con los C de RF-18 del mismo archivo.

- **C1** · Dado el pre-registro vigente sin firmar (`firmado_en: null`) y, en otra pasada, sin fila vigente (`[]`) ·
  Cuando se corre `ejecutarCorrida` con `argv = ['fixtures']` · Entonces `codigo` = 1, `stderr` contiene «pre-registro
  firmado» y el doble `ejecutar` no se llamó ninguna vez.
  · **Verifica:** `packages/backtest/src/corrida/orquestar.test.ts` › «#134 · C1 · fixtures no corre sin pre-registro firmado»
- **C2** · Dado el pre-registro firmado, el bucket con `data/manifest.json` (2 archivos) y todas las órdenes del doble
  terminando en 0 · Cuando se corre `['fixtures']` · Entonces `codigo` = 0, `stderr` = '' y las órdenes ejecutadas son
  exactamente, en este orden: `['verificar-datos']`, `['velas']`, `['correr', '--bloque', 'gestion']`,
  `['correr', '--bloque', 'veto']`, `['fixtures']`; y `stdout` trae, en este orden, las líneas
  «corrida: empieza el bloque gestion», «corrida: empieza el bloque veto» y «corrida: empieza fixtures», cada una antes de
  que corra su orden.
  · **Verifica:** `packages/backtest/src/corrida/orquestar.test.ts` › «#134 · C2 · datos, gestion, veto y fixtures en orden»
- **C3** · Dado el mismo escenario de C2 · Cuando se corre `['fixtures']` · Entonces todas las llamadas al `fetch` doble
  son `GET` (ningún `POST`, `PATCH`, `PUT` ni `DELETE`), ninguna URL contiene `/storage/v1/object/datos-mercado/corridas/`
  ni `/rest/v1/rpc/`, y ninguna orden ejecutada empieza con `subir`, `informe`, `decidir` o `prueba`, ni es
  `['correr', '--bloque', 'prueba']`.
  · **Verifica:** `packages/backtest/src/corrida/orquestar.test.ts` › «#134 · C3 · fixtures no escribe en la base ni en el bucket»
- **C4** · Dado el pre-registro firmado y el doble `ejecutar` que devuelve 1 para `['correr', '--bloque', 'veto']` (y 0 para
  lo demás) · Cuando se corre `['fixtures']` · Entonces `codigo` = 1, `stderr` contiene ««correr --bloque veto» terminó
  con código 1», `['fixtures']` no está entre las órdenes ejecutadas y `stdout` conserva la línea
  «corrida: empieza el bloque gestion». Y dado el doble que devuelve 1 solo para `['fixtures']`, `codigo` = 1 y `stderr`
  contiene ««fixtures» terminó con código 1».
  · **Verifica:** `packages/backtest/src/corrida/orquestar.test.ts` › «#134 · C4 · fixtures se corta en el primer paso que falla»
- **C5** · Dado el entorno sin `SUPABASE_SECRET_KEY` · Cuando se corre `['fixtures']` · Entonces `codigo` = 1, `stderr`
  contiene «SUPABASE_SECRET_KEY», el `fetch` doble y `ejecutar` no se llamaron. Y dado el entorno completo y la base que
  responde 500 con cuerpo `{"message":"detalle-interno"}` al consultar el pre-registro, `codigo` = 1 y ni `stdout` ni
  `stderr` contienen `clave-de-prueba-123` ni `detalle-interno`.
  · **Verifica:** `packages/backtest/src/corrida/orquestar.test.ts` › «#134 · C5 · fixtures sin secretos ni cuerpos en los errores»
- **C6** · Dado cualquier entorno · Cuando se corre `ejecutarCorrida` con `argv = ['otra']` · Entonces `codigo` = 1 y
  `stderr` contiene las cuatro subórdenes `firmar`, `automatica`, `manual` y `fixtures`.
  · **Verifica:** `packages/backtest/src/corrida/orquestar.test.ts` › «#134 · C6 · el uso de corrida nombra fixtures»
- **C7** · Dado `packages/backtest/ci/backtest-fixtures.yml` · Cuando se lee con `yaml.parse` · Entonces `name` =
  `backtest-fixtures`, las claves de `on` son exactamente `['workflow_dispatch']`, y el texto del archivo no contiene
  `pull_request_target`.
  · **Verifica:** `packages/backtest/src/corrida/workflow-fixtures.test.ts` › «#134 · C7 · solo a mano»
- **C8** · Dado el mismo archivo · Entonces `permissions` (nivel superior) = `{ contents: 'read' }`; `concurrency` =
  `{ group: 'backtest-corrida', 'cancel-in-progress': false }`; `jobs` tiene una sola clave, `fixtures`, con
  `environment` = `dev`, `runs-on` = `ubuntu-24.04`, `timeout-minutes` numérico entre 60 y 240 (ambos incluidos) y
  `permissions` = `{ contents: 'write', 'pull-requests': 'write', actions: 'write' }`.
  · **Verifica:** `packages/backtest/src/corrida/workflow-fixtures.test.ts` › «#134 · C8 · job, environment, permisos y concurrencia»
- **C9** · Dado el job `fixtures` · Entonces el paso 0 usa `actions/checkout@` con `persist-credentials: false`, el 1
  `pnpm/action-setup@`, el 2 `actions/setup-node@` con `node-version-file: .nvmrc`, el 3 corre
  `pnpm install --frozen-lockfile`; existe un paso cuyo `run` recortado es exactamente `pnpm backtest corrida fixtures`
  y su `env` trae `SUPABASE_URL` = `https://${{ secrets.SUPABASE_PROJECT_REF }}.supabase.co` y `SUPABASE_SECRET_KEY` =
  `${{ secrets.SUPABASE_SECRET_KEY }}`; el job no tiene `env` con `SUPABASE_SECRET_KEY`; y el paso del PR (C10) va
  después del de la subórden.
  · **Verifica:** `packages/backtest/src/corrida/workflow-fixtures.test.ts` › «#134 · C9 · pasos y secretos solo donde se usan»
- **C10** · Dado el paso del PR (el que corre `gh pr create`) · Entonces su `env` trae `GH_TOKEN` = `${{ github.token }}`
  y no trae `SUPABASE_SECRET_KEY`; su `run` contiene `git add -- packages/backtest/fixtures packages/radar-core/fixtures`,
  la opción `--cached --quiet` (la comprobación de cambios preparados con la que el paso termina en 0 sin rama ni PR si
  no hay nada), `backtest-fixtures/$GITHUB_RUN_ID`, `github-actions[bot]`, `::add-mask::`,
  `git push origin`, `gh pr create --base dev`, el título
  `feat(backtest): fixtures de equivalencia de las combinaciones activas (RF-14)` y `gh workflow run gate.yml`; y no
  contiene `--force`, `git push origin dev` ni `git push origin main`.
  · **Verifica:** `packages/backtest/src/corrida/workflow-fixtures.test.ts` › «#134 · C10 · rama propia, PR a dev y gate»
- **C11** · Dado el job `fixtures` · Entonces ningún `run` contiene `${{`, `set -x`, `printenv` ni `SUPABASE_SECRET_KEY`;
  cada `uses` termina en `@` + 40 hexadecimales; y los SHA de `actions/checkout`, `actions/setup-node` y
  `pnpm/action-setup` son los mismos que usa `.github/workflows/supabase-deploy.yml`.
  · **Verifica:** `packages/backtest/src/corrida/workflow-fixtures.test.ts` › «#134 · C11 · sin interpolar en run y acciones por SHA»
- **C12** · Dado que `.github/workflows/backtest-fixtures.yml` no existe · Cuando corre el test · Entonces pasa y escribe
  un aviso con `console.warn` que nombra `packages/backtest/ci/backtest-fixtures.yml`; dado que existe, pasa solo si sus
  bytes son idénticos a los de `packages/backtest/ci/backtest-fixtures.yml`.
  · **Verifica:** `packages/backtest/src/corrida/workflow-fixtures.test.ts` › «#134 · C12 · la copia en .github es idéntica»

**«Listo cuando» del issue (no lo mide el auditor: corre fuera de la fábrica, RO-02).** Después del merge, la copia a
`.github/workflows/` y una corrida de «backtest-fixtures» que lanza Sergio, hay un PR a `dev` con
`packages/backtest/fixtures/e5_{xauusd_1d,eurusd_1d,btcusdt_4h}_trades.csv`,
`packages/backtest/fixtures/{xauusd_1d,eurusd_1d,btcusdt_4h}_indicadores.csv` y sus espejos en
`packages/radar-core/fixtures/e5/` y `packages/radar-core/fixtures/series/`; su gate corre `comparar.test.ts` › «C12 · los
fixtures del repo: CSV y JSON iguales» sobre esos archivos (RF-14 «Listo cuando»).

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado:** el script da **bajo** (`packages/backtest/src/**`, tests y `packages/backtest/ci/**` no
  están en la lista alta ni en `riesgo.reglas_proyecto`). El revisor-riesgo puede subirlo a **medio** por juicio: el YAML
  nuevo se vuelve un workflow con `contents: write` y `pull-requests: write` cuando se copie. Lo subiría a **alto** tocar
  `.github/**`, `packages/backtest/config/**` o `package.json` (fuera de alcance).
- **Riesgo · escrituras irreversibles:** la subórden no escribe en la base ni en el bucket (C3). La única escritura fuera
  del runner es del workflow: una rama `backtest-fixtures/<run_id>` y un PR a `dev`, nunca un push a `dev` ni a `main`
  (C10). Excepción heredada: si el bucket no tuviera `data/manifest.json`, `prepararDatos` descarga las 5 fuentes y las
  **sube** al bucket (comportamiento actual de RF-18); tras la corrida 51674129243 el manifiesto ya está ahí (Spec §3.6).
- **Riesgo · huella del código:** cambiar `packages/backtest/src/**` cambia `huella_codigo`, así que una
  `corrida automatica` posterior no reusa las marcas del pre-registro vigente; tras la Puerta 1 eso ya pasaba con
  cualquier merge al paquete (RO-01 §«Dos cosas que conviene saber»). Esta tarea no borra marcas (C3).
- **Riesgo · BTC 4h con menos de 20 operaciones en el diseño:** `fixtures.ts` exige 20 por combinación y, si una no
  llega, termina en 1 sin escribir ningún archivo (su C7). La cifra de E5 · btcusdt · 4h en la corrida `veto` no se ve
  desde la nube; si pasa, el job queda en rojo con el mensaje «… tiene N operaciones; se necesitan 20» y no hay PR (P1).
- **Riesgo · gate del PR automático:** un PR abierto con el token del workflow no dispara `pull_request`; por eso el
  workflow lanza `gate.yml` por `workflow_dispatch`, que publica `gate` y `secretos` como estado del commit (comentario de
  `.github/workflows/gate.yml`, DF-113). El PR de fixtures no es de la fábrica (rama sin prefijo de
  `repo.prefijos_tarea`): no entra solo, lo mergea Sergio.
- **S1** · «Combinaciones activas» = las filas de `combinaciones` con `decision = activa`, que es lo que ya lee
  `fixtures.ts`; incluye EUR/USD 1d y BTC 4h aunque D-02 y D-13 las condicionen en vivo (Spec §3.6: la tabla las da como
  `activa`; ADR-016 §Decisión 1: «Las tres combinaciones `activa` se construyen»). Responde las dudas 2 y 3 de la recepción.
- **S2** · Las 20 operaciones salen de un `veto` rehecho en el runner con el código del commit que corre el workflow, no
  del `veto` de la corrida 51674129243: la marca vieja no calza la huella (§3 NO) y RF-14 solo exige el mismo
  `params_hash` (lo valida `fixtures.ts`). Para la equivalencia de la Tanda 2 (RF-23, RF-30) eso es lo que se compara:
  el código vigente. Fuente: RF-14, §3.5, RO-01.
- **S3** · Correr `gestion` y `veto` de nuevo no es un proceso largo: la matriz entera pide menos de 10 minutos (RF-10) y
  los datos salen del bucket (RO-01 ya cubierto por `datos-mercado.ts`); un job que se cae se relanza entero en minutos.
- **S4** · La rama `backtest-fixtures/<GITHUB_RUN_ID>`, el título del PR y el autor `github-actions[bot]` son detalle
  técnico (no son texto de producto): el título sigue la convención de commits de `CLAUDE.md`.
- **S5** · Quién lanza la corrida: Sergio, en Actions → «backtest-fixtures» → «Run workflow» sobre `dev` (RO-02; duda 1
  de la recepción). Antes, dos clics suyos: la copia del YAML a `.github/workflows/` por una sesión con su OK y
  «Allow GitHub Actions to create and approve pull requests» (Settings → Actions → General), el mismo ajuste que pide
  `fabrica-actualizar.yml`.

## 7. Preguntas abiertas
- P1 · Si E5 · BTC · 4h trae menos de 20 operaciones en la corrida `veto`, ¿los fixtures de esa combinación llevan las
  que haya, o se queda sin fixtures? · **Bloquea:** no (RF-14 y §7.5 fijan 20 y `fixtures.ts` ya lo aplica; la pregunta
  solo nace si la corrida lo muestra) · **Se resuelve con:** Sergio, con el log del job; cambiaría RF-14 en la Spec.

## 8. Fuera de la Spec
- Cómo llegan los archivos al repo (rama y PR abiertos por Actions): la Spec solo fija dónde quedan (RF-14) y dónde se
  generan (RT-12); el mecanismo lo pide el issue y lo encuadra RO-02. Entra al alcance como medio, no como regla nueva.
- Qué hacer con una combinación `activa` con menos de 20 operaciones (P1).
