# Spec · tarea 165 · n8n `RD-humo`: la prueba de instalación de Spec §9.2

Estado: LISTA

- **Interfaz:** transversal (n8n) · **Tipo:** feat · **Scope:** radar · **Issue:** #165

## 1. Objetivo
Dejar en el repositorio el workflow de n8n `RD-humo` que la Spec §9.2 ya describe: un GET que responde
`{"ok":true,"motor":"n8n"}`, sin credenciales ni servicios, exportado en `pruebas/` y derivado a `prd/` con el script.
Sirve a quien instala el radar (Sergio u otra empresa) para comprobar que n8n responde, como pide la prueba de
portabilidad de la Tanda 2 (Spec §12.6 regla 6).

## 2. Contexto (fuentes)
- Spec §9.2, fila `RD-humo`: disparo GET `/webhook/<amb>/humo`; «Responde `{"ok":true,"motor":"n8n"}`; prueba de
  instalación»; credenciales «—». Es la única fila de §9.2 que no está en RF-31.
- Spec §9.3: JSON en `n8n/workflows/pruebas/*.json` y `prd/*.json`; `prd/` **derivado** con `scripts/n8n/derivar-prd.mjs`
  (prefijo de webhook `pruebas/` → `prd/`), nunca editado a mano. Ningún JSON de `pruebas/` trae credenciales ni hosts de prd.
- Spec §12.6 regla 6 (criterio de la integración de la Tanda 2): «una instancia n8n limpia; `RD-humo` responde». RNF-11.
- Spec §4.3 **RF-31** (los otros cinco workflows; el mapa no marca ⚠). Hoy no nombra `RD-humo`: la spec de RF-31 de la
  tarea 132 lo dejó fuera por eso (su §3 NO: «`RD-humo` y `RD-telegram` (Spec §9.2: no están en RF-31)»).
- Spec §9.1 (todo webhook de n8n verifica la firma HMAC) y §6.3 `jobs_runs` («Cada cron, Edge Function y workflow
  escribe al empezar y al terminar»): chocan con la fila de `RD-humo`, que no tiene credenciales. Ver S2, S3, P2 y P3.
- Skill `plataforma-automatizacion` (workflows nuevos solo con el OK explícito de Sergio, salvo los cinco de RF-31; tests
  sin red) · `plataformas/n8n/skill.md:9-11` (la firma HMAC es obligatoria, «la única excepción es una prueba de humo sin
  datos que la app no llama») · skill `stack-app` (Vitest, tests co-ubicados).
- Pedido: `issue.md` (sin adjuntos). De ahí sale solo el detalle: `Content-Type: application/json` (issue.md:43) y
  dónde van las pruebas (issue.md:45).
- Código medido (FA-48): no existen `n8n/workflows/pruebas/RD-humo.json` ni `prd/RD-humo.json`.
  `scripts/n8n/derivar-prd.mjs:16` tiene una lista fija `WORKFLOWS` con los cinco de RF-31, y `revisar()` marca «sobra»
  cualquier otro archivo de `prd/`. Por eso el script **sí** se modifica, aunque la recepción diga lo contrario.
  `scripts/n8n/derivar-prd.test.mjs:12` y su C27 exigen que `prd/` tenga exactamente esos cinco archivos.
  `scripts/n8n/workflows.test.mjs` recorre solo los cinco de `MODULOS`. `scripts/producto/gate-paso.mjs:93` ya corre
  `vitest run --dir scripts/n8n` en `pnpm test`. `docs/INSTALL.md:251-253` dice que `RD-humo` «todavía no existe en el repo».
- Candado del constructor (`.claude/hooks/candado.mjs:107` y `:109`, tabla `FIJAS`): `docs/_md/**` («la Spec y las
  fuentes canónicas») y `**/CLAUDE.md` («solo el bibliotecario») están cerrados para la factory. El bump de la Spec que
  pide el issue (issue.md:42) no se puede hacer en esta tarea: va a §3 NO y a §7 P4.

## 3. Alcance
**SÍ**
- `n8n/workflows/pruebas/RD-humo.json`: un nodo Webhook GET `pruebas/humo` que responde por un nodo «Respond to
  Webhook» con el cuerpo fijo `{"ok":true,"motor":"n8n"}`, código 200 y `Content-Type: application/json`.
- Sin credenciales, sin `$env`, sin URL, sin nodo HTTP ni Code: no toca la base ni ningún servicio (§9.2 «—»).
- `scripts/n8n/derivar-prd.mjs`: `RD-humo` entra en la lista `WORKFLOWS`. La lógica de `derivar()` y `revisar()` no cambia.
- `n8n/workflows/prd/RD-humo.json` generado corriendo `node scripts/n8n/derivar-prd.mjs`: igual al de `pruebas/` salvo
  el `path` `prd/humo`.
- Pruebas sin red en `scripts/n8n/workflows.test.mjs` (forma, sin credenciales ni host de prd, cuerpo exacto, derivado
  igual salvo el prefijo) y en `scripts/n8n/derivar-prd.test.mjs` (la lista de C27 pasa a seis y el script reproduce el derivado).
- `docs/INSTALL.md`: §3.3 nombra seis workflows, con `RD-humo`, y la nota de las líneas 251-253 pasa a explicar cómo
  comprobar `RD-humo` (GET a `/webhook/prd/humo` responde `{"ok":true,"motor":"n8n"}`), en vez de decir que no existe.

**NO**
- **El bump de la Spec** (agregar `RD-humo` a RF-31, versión 1.2.16, `git mv`, historial, `pnpm spec:mapa` y el nombre
  nuevo en `CLAUDE.md`, `docs/CLAUDE.md`, `README.md`, `docs/brain/INDICE.md`, `docs/_fuentes/README.md` y los ADR que
  citan «Spec v1.2.15»). Causa: el candado del constructor cierra `docs/_md/**` y `**/CLAUDE.md` (`.claude/hooks/candado.mjs:107,109`),
  y el bump sin el `git mv` deja `spec:check` en rojo. Queda como pendiente para una sesión de Sergio (P4, con el texto propuesto en §8).
- Tocar los cinco workflows de RF-31 (`pruebas/` y `prd/`), sus bloques Code en `scripts/n8n/*.mjs` o sus pruebas
  (salvo la lista `NOMBRES` de C27 en `derivar-prd.test.mjs`).
- `RD-telegram` (§9.2 «(v2)») y `n8n/workflows/pruebas/RD-despertador.json` (no es de RF-31; ADR-003).
- `scripts/n8n/aplicar.mjs` y `.github/workflows/n8n-prd.yml` (§9.4; no existen y `.github/` está cerrado).
- `infra/n8n/README.md`: su frase «los cinco workflows del radar» habla de los que leen `$env`, y `RD-humo` no lee ninguno.
- Agregar al workflow una firma HMAC, `jobs_runs`, healthchecks o un error workflow que la fila de §9.2 no pide (S2, S3).
- Probar contra `radar-n8n-pruebas` o n8n-prd, o importar el JSON a una instancia (§9.3; nada en vivo, issue.md:63).
- Editar las skills de proyecto o `plataformas/**` para anotar la excepción de la firma (P2).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `n8n/workflows/pruebas/RD-humo.json` | crear | Webhook GET `pruebas/humo` + respuesta fija (C1, C2) |
| `n8n/workflows/prd/RD-humo.json` | crear | generado con `node scripts/n8n/derivar-prd.mjs`, nunca a mano (C3, C4) |
| `scripts/n8n/derivar-prd.mjs` | modificar | `WORKFLOWS` suma `'RD-humo'` (C4) |
| `scripts/n8n/derivar-prd.test.mjs` | modificar | `NOMBRES` de C27 con seis; caso nuevo C4 |
| `scripts/n8n/workflows.test.mjs` | modificar | casos nuevos C1–C3 |
| `docs/INSTALL.md` | modificar | §3.3 con seis workflows; nota de `RD-humo` (C6) |

Plantilla copia de producción (CE4, F12): `n8n/workflows/prd/**` es `rutas.plantillas_produccion`. `prd/RD-humo.json`
es nuevo: `node scripts/fabrica/base-vigente.mjs vigente n8n/workflows/prd/RD-humo.json` no tiene de dónde partir
(«plantilla nueva sin versión anterior»). No se borra nada de los otros `prd/`.

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 165`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/165/` · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 `prd/RD-humo.json` es nuevo y no borra nada que esta spec no nombre (DF-066).

**Del cambio.** Las pruebas corren con `pnpm exec vitest run --dir scripts/n8n`, sin red (DE-12, RT-08). Antes, en la
nube: `test -d node_modules || pnpm install --frozen-lockfile`. Sin pantalla ni botón: no aplican Regla D ni el mensaje canónico.

- **C1** · Dado `n8n/workflows/pruebas/RD-humo.json` · Cuando se lee como JSON · Entonces `name` es `"RD-humo"`, `id` es
  un texto no vacío, `active` es `false` y `settings.timezone` es `"America/Santiago"`. `nodes` tiene **exactamente dos**
  nodos. Uno es `n8n-nodes-base.webhook`, con `parameters.httpMethod = "GET"`, `parameters.path = "pruebas/humo"` y
  `parameters.responseMode = "responseNode"`. El otro es `n8n-nodes-base.respondToWebhook`, con
  `parameters.respondWith = "json"`, `parameters.responseBody` igual carácter por carácter a `{"ok":true,"motor":"n8n"}`,
  `parameters.options.responseCode = 200` y `parameters.options.responseHeaders.entries` con un elemento
  `{ "name": "Content-Type", "value": "application/json" }`. `connections[<name del webhook>].main[0][0].node` es el `name`
  del nodo de respuesta.
  · **Pedido:** issue.md:43 (`Content-Type`)
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C1 · RD-humo: webhook GET pruebas/humo con respuesta fija»
- **C2** · Dado el texto de `n8n/workflows/pruebas/RD-humo.json` · Cuando se recorre · Entonces ningún nodo tiene la clave
  `credentials`, y los tipos de nodo son solo `n8n-nodes-base.webhook` y `n8n-nodes-base.respondToWebhook` (ningún
  `httpRequest` ni `code`). El texto no contiene `$env`, `http://`, `https://`, `radar-n8n-prd`, `supabase.co`, `/rest/v1/`
  ni `jobs_runs`, ni una dirección de correo (`/[\w.+-]+@[\w-]+\.[\w.-]+/`), ni un valor con forma de clave
  (`/sk-ant-|\bre_[A-Za-z0-9]{8,}|sb_secret_|eyJ[A-Za-z0-9_-]{10,}\./`). Ningún webhook tiene un `path` que empiece con `prd/`.
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C2 · RD-humo sin credenciales, sin servicios y sin host de prd»
- **C3** · Dado `n8n/workflows/prd/RD-humo.json` y el de `pruebas/` · Cuando se comparan · Entonces el de `prd/` es igual
  (comparación profunda) a `derivar(<JSON de pruebas/RD-humo>)` de `scripts/n8n/derivar-prd.mjs`; su webhook tiene
  `path = "prd/humo"`; y si en una copia del de `prd/` ese `path` se vuelve a `"pruebas/humo"`, la copia es igual
  (comparación profunda) al de `pruebas/`. El cuerpo de la respuesta en `prd/` sigue siendo `{"ok":true,"motor":"n8n"}`.
  · **Verifica:** `scripts/n8n/workflows.test.mjs` › «C3 · el derivado de prd/ es igual salvo el prefijo del webhook»
- **C4** · Dado el repositorio con el cambio · Cuando se importa `WORKFLOWS` de `scripts/n8n/derivar-prd.mjs` y se corre el
  script · Entonces `WORKFLOWS` es exactamente `['RD-error', 'RD-humo', 'RD-informe', 'RD-notificar', 'RD-semana', 'RD-watchdog']`.
  `n8n/workflows/prd/` tiene exactamente esos seis `.json` (la prueba «RF-31 · C27 · …» ya existente pasa con su lista
  `NOMBRES` de seis). `node scripts/n8n/derivar-prd.mjs --check` termina con código 0 e imprime
  `OK · n8n/workflows/prd/: 6 workflows iguales a su derivación de pruebas/`. Sobre una copia temporal de `n8n/workflows/`
  sin `prd/RD-humo.json`, `node scripts/n8n/derivar-prd.mjs --raiz <copia>` termina con código 0, imprime
  `derivar-prd: 6 workflows escritos en n8n/workflows/prd/` y el `prd/RD-humo.json` que escribe es **idéntico byte a byte**
  al del repositorio.
  · **Verifica:** `scripts/n8n/derivar-prd.test.mjs` › «C4 · RD-humo se deriva y el script reproduce el archivo de prd/»
- **C5** · Dado el diff de la tarea · Cuando se corren estos comandos · Entonces:
  `pnpm exec vitest run --dir scripts/n8n` termina con código 0 (incluye las pruebas de RF-31 ya existentes);
  `git diff origin/dev...HEAD --stat -- n8n scripts/n8n ':(exclude)n8n/workflows/pruebas/RD-humo.json' ':(exclude)n8n/workflows/prd/RD-humo.json' ':(exclude)scripts/n8n/derivar-prd.mjs' ':(exclude)scripts/n8n/derivar-prd.test.mjs' ':(exclude)scripts/n8n/workflows.test.mjs' ':(exclude).fabrica'`
  no imprime nada; y `git diff origin/dev...HEAD --numstat -- scripts/n8n/derivar-prd.mjs ':(exclude).fabrica'` da como
  máximo 2 líneas agregadas y 2 borradas (la lista `WORKFLOWS` y, si se quiere, su comentario).
  · **Verifica:** los tres comandos, con esa salida.
- **C6** · Dado `docs/INSTALL.md` · Cuando se busca con grep · Entonces `grep -c 'Los seis workflows vienen exportados' docs/INSTALL.md`
  da `1`; `grep -cF '(`RD-error`, `RD-humo`, `RD-informe`, `RD-notificar`, `RD-semana`, `RD-watchdog`)' docs/INSTALL.md` da `1`;
  `grep -cF '/webhook/prd/humo' docs/INSTALL.md` y `grep -cF '{"ok":true,"motor":"n8n"}' docs/INSTALL.md` dan al menos `1`;
  y `grep -cE 'todavía no|Por ahora comprueba n8n' docs/INSTALL.md` da `0`.
  · **Verifica:** los cinco grep, con esa salida (es un `.md`: no hay test de Vitest).

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo sube `n8n/workflows/prd/RD-humo.json` (alto en `riesgo.reglas_proyecto` y en la
  skill `plataforma-automatizacion`: al llegar a `main` se aplica en producción). `scripts/n8n/derivar-prd.mjs` es medio
  como mínimo (lo corre el workflow contra prd). `n8n/workflows/pruebas/RD-humo.json` agrega un webhook sin firma: el
  juicio puede ponerlo en medio. Nunca entra con auto-merge: lo revisa Sergio.
- **Escrituras irreversibles:** ninguna. `RD-humo` no escribe en la base ni llama a ningún servicio (C2). Las pruebas no
  usan red. Nada se importa a n8n-pruebas ni a n8n-prd desde una sesión (n8n-prd no existe hasta la Puerta 2, Spec §12.3).
- **Copia de producción (CE4):** `prd/RD-humo.json` es nuevo. El aviso de `base-vigente.mjs` («la copia puede estar
  atrasada respecto de producción») va a «Pendientes» del PR: la factory no lee producción.
- **Seguridad:** un webhook GET sin firma, que cualquiera con la URL puede llamar. No recibe datos ni los devuelve, y no
  lee secretos: la respuesta es fija (C1, C2). Los revisores lo miden contra S2.
- **S1 · OK de Sergio para el workflow nuevo:** la skill `plataforma-automatizacion` pide su OK explícito antes de crear
  un workflow que no sea de los cinco de RF-31. Lo tomo de la etiqueta `fabrica` que puso `smorales-ia`
  (issue.md:8; `factory.config.json` `proyecto.mencion_github`) sobre un issue que pide este workflow con nombre
  (issue.md:43) · Fuente: issue.md, skill `plataforma-automatizacion` §Dónde viven.
- **S2 · Sin firma HMAC:** manda la fila de `RD-humo` en §9.2 (GET, sin cuerpo que firmar, credenciales «—»), porque es
  más específica que la regla general de §9.1. Además, §12.6 regla 6 la corre en «una instancia n8n limpia», sin
  secretos cargados. `plataformas/n8n/skill.md:10-11` tiene esta excepción escrita; la skill del proyecto no (P2) ·
  Fuente: Spec §9.2, §12.6 regla 6.
- **S3 · Sin `jobs_runs`:** escribir en `jobs_runs` exige `RD-supabase-service`, y §9.2 dice credenciales «—». Manda la
  fila de §9.2 sobre la regla general de §6.3 (P3) · Fuente: Spec §9.2, §6.3.
- **S4 · `settings`:** `timezone = "America/Santiago"`, como los otros cinco (skill `plataforma-automatizacion`,
  `GENERIC_TIMEZONE`). `settings.errorWorkflow` queda a criterio del constructor: la spec no lo exige ni lo prohíbe.
  `active: false`, como los otros cinco; `docs/INSTALL.md` §3.3 ya dice que al importarlos se dejan encendidos.
- **S5 · Carril:** `completo` (hay `.json`, `.mjs` y `.md`).

## 7. Preguntas abiertas
- P1 · ¿La etiqueta `fabrica` que pusiste en el issue vale como tu OK para crear `RD-humo` (S1)? · **Bloquea:** no (el PR
  sale alto y lo revisas tú antes del merge) · **Se resuelve con:** skill `plataforma-automatizacion`, issue.md:8.
- P2 · Spec §9.1 dice «todo webhook de n8n verifica la firma», y la skill `plataforma-automatizacion` lo repite sin
  excepción. ¿Se anota en los dos lugares la excepción del humo, como ya la tiene `plataformas/n8n/skill.md:10`? ·
  **Bloquea:** no (S2) · **Se resuelve con:** Spec §9.1, §9.2.
- P3 · Spec §6.3 pide `jobs_runs` en todo workflow, y `RD-humo` no tiene credenciales para escribirlo. ¿Queda escrita
  la excepción en §6.3 o en RF-31? · **Bloquea:** no (S3) · **Se resuelve con:** Spec §6.3, §9.2.
- P4 · **Pendiente para una sesión tuya (el punto 1 del issue):** agregar `RD-humo` a RF-31 con el bump a la v1.2.16
  (`git mv`, portada, historial, `pnpm spec:mapa` y el nombre nuevo en `CLAUDE.md`, `docs/CLAUDE.md`, `README.md`,
  `docs/brain/INDICE.md` y `docs/_fuentes/README.md`). La factory no puede: el candado cierra `docs/_md/**` y
  `**/CLAUDE.md`. Texto propuesto en §8 · **Bloquea:** no para el workflow, que ya está en §9.2; sí para el «Listo
  cuando» de issue.md:50 · **Se resuelve con:** `docs/CLAUDE.md` (cómo se bumpea), `.claude/hooks/candado.mjs:107,109`.

## 8. Fuera de la Spec
- **Propuesta para la Spec (P4), fila de RF-31 en §4.3** (copia §9.2; no agrega comportamiento):
  `| **RF-31** | **n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`, `RD-informe` y `RD-humo`** en `n8n/workflows/pruebas/*.json`, derivados a `prd/` (§9) | Cada workflow con nodo Code tiene su prueba de bloque Code (`scripts/n8n/*.test.mjs`); `RD-humo` responde `{"ok":true,"motor":"n8n"}` a un GET y no trae credenciales (§9.2); ningún JSON trae credenciales ni el host de prd en `pruebas/` |`
  Historial: «1.2.16 · RF-31 suma `RD-humo`, la prueba de instalación que §9.2 ya describía y que §12.6 regla 6 usa como
  criterio de la integración de la Tanda 2 (issue 165). No cambia ninguna regla de trading, parámetro ni criterio.»
- `RD-despertador.json` está en `pruebas/` y no en la tabla de §9.2 (recepción, duda 4; Spec RF-37 P1): no es de esta tarea.
- `Content-Type: application/json` explícito (issue.md:43): la Spec solo dice que la respuesta es ese JSON. Entra como
  detalle del pedido (C1), no como regla nueva.
