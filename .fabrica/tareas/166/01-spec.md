# Spec · tarea 166 · Aplicador de n8n a prd (`scripts/n8n/aplicar.mjs`) y workflow `n8n-prd.yml`

Estado: LISTA

- **Interfaz:** transversal (despliegue de n8n a prd; sin pantalla) · **Tipo:** feat · **Scope:** radar · **Issue:** #166

## 1. Objetivo
Que los cinco workflows derivados de `n8n/workflows/prd/` puedan llegar a la instancia `radar-n8n-prd` sin cargarlos a
mano: un script que primero dice qué crearía o actualizaría y, solo si se lo piden, lo hace sin encender nada, y un
workflow de Actions que en un PR solo valida y en `main` planifica y aplica con la variable `N8N_PRD_APLICAR_HABILITADO`.
Lo usa Sergio al pasar a producción (Puerta 2) y quien instale el producto en otra empresa (Spec §12.6).

## 2. Contexto (fuentes)
- **Spec §9.4** (requisito, sin ID de RF): `.github/workflows/n8n-prd.yml` «misma receta que la fábrica»; en un PR valida
  los JSON de `prd/`; al llegar a `main` planifica y, solo con la variable del repo `N8N_PRD_APLICAR_HABILITADO=true`,
  aplica con `scripts/n8n/aplicar.mjs`; `N8N_API_KEY_PRD` y `N8N_PRD_URL` solo en el environment `produccion`; «un
  workflow apagado en prd se actualiza pero no se enciende».
- **Spec §9.3**: `prd/` se arma solo con lo derivado por `scripts/n8n/derivar-prd.mjs` (nunca a mano); n8n-prd nunca se
  toca desde una sesión. **§9.2** fila `RD-error`: «Error workflow global» (de ahí C12). **§2.5**: `n8n-prd.yml` y
  `scripts/n8n/{aplicar,derivar-prd}.mjs` son producto. **§12.1** (tabla, fila prd): prd «no existe aún». **§12.4**:
  «n8n: §9.4».
- **Spec §12.6** regla 3 (configuración por variables de entorno), regla 5 (`docs/INSTALL.md` describe «n8n con
  `infra/n8n/` y `scripts/n8n/aplicar.mjs`») y regla 6 (instancia n8n limpia en la prueba de la Tanda 2).
- **RNF-04** (secretos nunca en código, tests, logs ni informes; dependencias fijadas) · **RNF-06** (errores sin
  payloads ni secretos) · **RNF-11** (portabilidad).
- **RF-31** cubre solo los JSON y su derivación; **RF-39** es el despliegue de Supabase (`supabase-deploy.yml`, la
  «receta» de este repo). Ninguna RF nombra §9.4 (P1). Mapa: RF-31 y RF-39 sin ⚠.
- **ADR-004**: solo dev y prd, sin qa. Skills `plataforma-automatizacion` (n8n solo transporta; mocks siempre; nunca un
  comando a n8n-prd; `scripts/n8n/aplicar.mjs` al menos medio) y `stack-app` (Node puro, sin dependencias nuevas; tests
  co-ubicados; `node --test` para los `*.check.mjs`).
- Modelo de la fábrica para n8n: `plataformas/n8n/adaptador.yml` (variable `N8N_PRD_APLICAR_HABILITADO`, secretos por
  environment, acciones por SHA) y `plataformas/n8n/ficha.json` (riesgo medio de `scripts/n8n/aplicar.mjs`). Donde el
  modelo difiere de la Spec (aplica también `pruebas/`, opción `--carpeta`, sin validar en PR), manda la Spec (S1).
- Precedente del workflow que la fábrica no puede escribir: `packages/backtest/ci/backtest-corrida.yml`, copiado por una
  sesión con el OK de Sergio a `.github/workflows/`, con un test que exige copia idéntica si existe
  (`packages/backtest/src/corrida/workflow.test.ts:245-249`; `.fabrica/tareas/7/01-spec-RF-18.md` §3 y S1).
- **Premisa medida (FA-48):** no existen `scripts/n8n/aplicar.mjs`, `.github/workflows/n8n-prd.yml`,
  `scripts/producto/n8n-prd.check.mjs` ni `n8n/ci/` (Glob). Sí existen `scripts/n8n/derivar-prd.mjs` con `--check`
  (líneas 4–7, 102–108), los 5 JSON de `prd/` con `"active": false`, un `id` de pruebas (`RD-error.json:3`) y
  `settings.errorWorkflow: "RDerror000000001"` en los otros cuatro, y `docs/INSTALL.md` §3.3 con la nota «falta una
  pieza… `scripts/n8n/aplicar.mjs`, que **todavía no está escrito**» (líneas 165–167). El gate ya corre
  `vitest run --dir scripts/n8n` (`scripts/producto/gate-paso-n8n.check.mjs:24-29`) y `pnpm test:hooks` corre todo
  `scripts/producto/*.check.mjs` (`scripts/producto/test-hooks.mjs:13,40-48`).
- Pedidos hermanos: ninguno (recepción). Grep `→ #166` en `.fabrica/tareas/`: sin resultados. Sin adjuntos ni «Respuestas».

## 3. Alcance
**SÍ**
- `scripts/n8n/aplicar.mjs`, Node puro sin dependencias, con dos modos: `planificar` (por defecto, solo lee) y `aplicar`.
  Exporta `principal(argv, { env, raiz, fetch, salida, errores })` → `Promise<number>` (código de salida; `salida` y
  `errores` reciben una línea de texto cada vez); al correrlo por la terminal usa `process.env`, la raíz del repo,
  `globalThis.fetch`, `console.log` y `console.error`.
- Lee solo `<raiz>/n8n/workflows/prd/*.json`; nunca `n8n/workflows/pruebas/`.
- Lee `N8N_API_KEY_PRD` y `N8N_PRD_URL` del `env`; sin una de ellas (o vacía) sale en 1 sin llamar a n8n; nunca imprime
  sus valores.
- Habla con la API pública de n8n (S2): lista con `GET <url>/api/v1/workflows` (con páginas), crea con `POST`, actualiza
  con `PUT <url>/api/v1/workflows/<id>`; empareja por `name`; nunca enciende, apaga ni borra un workflow.
- Traduce `settings.errorWorkflow` (id local de un JSON de `prd/`) al id remoto del workflow del mismo nombre, y crea
  primero el workflow referido (RD-error), para que en prd siga siendo el error workflow de los demás (Spec §9.2).
- Errores de la API o de red: sale en 1 con el método, la ruta y el status, sin el cuerpo, el host ni la clave.
- `n8n/ci/n8n-prd.yml`: el workflow de §9.4, listo para copiar tal cual a `.github/workflows/n8n-prd.yml`: job
  `validar` (PR y `main`, sin secretos) que corre `node scripts/n8n/derivar-prd.mjs --check`; job `desplegar` solo en
  `main`, environment `produccion`, que sin secretos avisa y termina en verde, planifica siempre que hay secretos y
  aplica solo con `vars.N8N_PRD_APLICAR_HABILITADO == 'true'`.
- `scripts/producto/n8n-prd.check.mjs` (runner de Node, lee el YAML como texto, como `supabase-deploy.check.mjs`) que
  fija ese contrato y exige que la copia en `.github/workflows/`, si existe, sea idéntica.
- `docs/INSTALL.md` §3.3: la nota «falta una pieza» se reemplaza por cómo cargar los workflows con `aplicar.mjs`
  (planificar, aplicar, las dos variables, que no enciende nada y que cada workflow se enciende en n8n) (Spec §12.6 regla 5).

**NO**
- Crear o modificar `.github/workflows/n8n-prd.yml`: `.github/**` está bajo el candado de todos los agentes
  (`.claude/hooks/candado.mjs:104`) y esta tarea no trae llave. Lo copia una sesión con el OK de Sergio desde
  `n8n/ci/n8n-prd.yml`, en el mismo PR antes del merge, y en ese mismo commit agrega la línea de `deriva` de
  `.fabrica/manifiesto.json` (`.fabrica/**` también bajo candado, línea 117): sin ella `scripts/fabrica/manifiesto.check.mjs:246`
  falla en `pnpm test:hooks` porque toma todo `.github/workflows/*` como archivo de la fábrica
  (`scripts/fabrica/manifiesto.mjs:49-50,105`). Pendiente del PR (S6).
- `infra/n8n/{pruebas,prd}/Dockerfile` (Spec §9.5, otro requisito; el issue lo deja «si cabe»; `infra/n8n/prd/**` es
  riesgo alto y elegir el tag exacto de n8n es otro trabajo): queda anotado en P4.
- `RD-humo` (Spec §9.2, fila `RD-humo`): el issue dice que va en su propio issue; esta tarea no lo crea ni lo espera.
- `.env.example` (documentar `N8N_API_KEY_PRD` y `N8N_PRD_URL`): ruta `.env*`, riesgo alto y edición negada en las
  sesiones; va en P2.
- Cambiar `scripts/n8n/derivar-prd.mjs`, cualquier JSON de `n8n/workflows/**`, `package.json`, `gate.yml`,
  `factory.config.json`, `plataformas/**` o la Spec (el bump de P1 lo decide Sergio).
- Aplicar nada en `radar-n8n-prd` ni en `radar-n8n-pruebas` desde una sesión o un test; crear prd; pegar secretos o la
  variable en GitHub (lo hace Sergio).
- Borrar de n8n un workflow que no esté en `prd/`, o encender uno recién creado (P3).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `scripts/n8n/aplicar.mjs` | crear | modos `planificar` y `aplicar` (C1–C14) |
| `scripts/n8n/aplicar.test.mjs` | crear | Vitest con `fetch` simulado y carpetas temporales (C1–C14) |
| `n8n/ci/n8n-prd.yml` | crear | el workflow de §9.4, para copiar a `.github/workflows/` (C15–C21) |
| `scripts/producto/n8n-prd.check.mjs` | crear | pruebas de C15–C22 (`node --test`) |
| `docs/INSTALL.md` | modificar | §3.3 «Carga los workflows» (C24) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 166`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/166/` · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca `n8n/workflows/prd/**`).

**Del cambio.** Datos inventados de todos los casos de `aplicar.test.mjs`: `N8N_API_KEY_PRD = 'clave-inventada-166'`,
`N8N_PRD_URL = 'https://n8n.ejemplo.invalid/'` (con barra final), una raíz temporal con forma de repo
(`<raiz>/n8n/workflows/{prd,pruebas}/`) y `fetch` = un `vi.fn` que responde según método y URL. «Escritura» = una
llamada con método `POST`, `PUT`, `PATCH` o `DELETE`.

*Script `scripts/n8n/aplicar.mjs`* (Verifica: `scripts/n8n/aplicar.test.mjs`)
- **C1** · Dado `prd/` con `RD-uno`, `RD-dos` y `RD-tres`, y la lista remota (`GET …/api/v1/workflows`, una página,
  `nextCursor: null`) con `RD-dos` (id `r-2`, `nodes` distintos) y `RD-tres` (id `r-3`, mismos `nodes`, `connections` y
  `settings`) · Cuando se llama `principal(['planificar'], …)` y, aparte, `principal([], …)` · Entonces las dos
  devuelven 0, `salida` recibe las líneas `crear · RD-uno`, `actualizar · RD-dos` e `igual · RD-tres`, y ninguna llamada
  a `fetch` es una escritura
  · **Verifica:** › «C1 · planificar solo lee y es el modo por defecto»
- **C2** · Dado el mismo estado de C1 · Cuando se llama `principal(['aplicar'], …)` · Entonces devuelve 0; hay
  exactamente un `POST https://n8n.ejemplo.invalid/api/v1/workflows` cuyo cuerpo JSON tiene exactamente las claves
  `name`, `nodes`, `connections` y `settings` con `name: 'RD-uno'`; exactamente un `PUT
  https://n8n.ejemplo.invalid/api/v1/workflows/r-2` con esas mismas cuatro claves; ninguna escritura para `RD-tres`; y
  `salida` recibe `creado · RD-uno`, `actualizado · RD-dos` e `igual · RD-tres`
  · **Verifica:** › «C2 · aplicar crea lo que falta y actualiza lo que cambió»
- **C3** · Dado `RD-dos` remoto con `active: false` y `nodes` distintos · Cuando se llama `principal(['aplicar'], …)` ·
  Entonces el `PUT` de `r-2` no trae la clave `active`, y en C1, C2 y C3 ninguna URL llamada termina en `/activate` ni en
  `/deactivate` y ninguna llamada usa `DELETE` (Spec §9.4: «se actualiza pero no se enciende»)
  · **Verifica:** › «C3 · un workflow apagado se actualiza y no se enciende»
- **C4** · Dado `env` sin `N8N_API_KEY_PRD`, luego sin `N8N_PRD_URL`, luego con las dos en `''` · Cuando se llama
  `principal` con `['planificar']` y con `['aplicar']` en cada caso · Entonces cada llamada devuelve 1, `fetch` no se
  llama nunca y `errores` recibe `aplicar: falta N8N_API_KEY_PRD` y/o `aplicar: falta N8N_PRD_URL` según la que falte
  · **Verifica:** › «C4 · sin las variables sale en 1 sin tocar n8n»
- **C5** · Dado `prd/` con solo `RD-uno.json` y `pruebas/` con `RD-solo-pruebas.json` (válido) y `RD-uno.json` con el
  texto `no es json`, y la lista remota vacía · Cuando se llama `principal(['planificar'], …)` y luego
  `principal(['aplicar'], …)` · Entonces las dos devuelven 0, ninguna línea de `salida` nombra `RD-solo-pruebas`, y el
  único `POST` lleva `name: 'RD-uno'` (Spec §9.3)
  · **Verifica:** › «C5 · no lee n8n/workflows/pruebas»
- **C6** · Dado los casos C1, C2, C7 y C8 · Cuando terminan · Entonces todas las líneas de `salida` y `errores` juntas no
  contienen `clave-inventada-166` ni `n8n.ejemplo.invalid`, y cada llamada a `fetch` lleva la cabecera
  `X-N8N-API-KEY: clave-inventada-166` y una URL que empieza con `https://n8n.ejemplo.invalid/api/v1/` (sin `//api`)
  · **Verifica:** › «C6 · la clave y la URL nunca salen en el texto»
- **C7** · Dado la lista remota respondiendo 401 con cuerpo `{"message":"detalle-interno"}` (modo `planificar`) y, aparte,
  el estado de C1 con el `POST` de `RD-uno` respondiendo 500 (modo `aplicar`) · Cuando se llama `principal` · Entonces
  las dos devuelven 1; `errores` recibe `aplicar: GET /api/v1/workflows respondió 401` en el primero y
  `aplicar: POST /api/v1/workflows respondió 500` en el segundo; ninguna línea contiene `detalle-interno`; y en el
  segundo no hay ninguna escritura después del `POST` que falló
  · **Verifica:** › «C7 · un error de la API se informa con el status y corta»
- **C8** · Dado `fetch` que rechaza con `new Error('getaddrinfo ENOTFOUND n8n.ejemplo.invalid')` · Cuando se llama
  `principal(['planificar'], …)` · Entonces devuelve 1 y `errores` recibe `aplicar: no se pudo conectar con n8n`
  · **Verifica:** › «C8 · sin conexión sale en 1 sin nombrar el host»
- **C9** · Dado `prd/` con `RD-uno` y `RD-dos`, y la lista remota en dos páginas (la primera `{ data: [RD-uno id r-1],
  nextCursor: 'c2' }`, la que se pide con `cursor=c2` `{ data: [RD-dos id r-2], nextCursor: null }`), ambos iguales a los
  locales · Cuando se llama `principal(['planificar'], …)` · Entonces devuelve 0, `salida` recibe `igual · RD-uno` e
  `igual · RD-dos`, y hay exactamente un `GET` cuya URL contiene `cursor=c2`
  · **Verifica:** › «C9 · lee todas las páginas de la lista»
- **C10** · Dado la lista remota con dos workflows llamados `RD-uno` (ids `r-1` y `r-9`) · Cuando se llama `principal`
  con `['planificar']` y con `['aplicar']` · Entonces las dos devuelven 1, no hay escrituras y `errores` recibe una línea
  que contiene `RD-uno` y `2 workflows`
  · **Verifica:** › «C10 · un nombre repetido en n8n no se toca»
- **C11** · Dado `prd/` con `RD-malo.json` que contiene `{malo` y, aparte, `prd/` sin ningún `.json` · Cuando se llama
  `principal(['planificar'], …)` · Entonces los dos devuelven 1 sin llamar a `fetch`; en el primero `errores` recibe una
  línea que contiene `RD-malo.json`
  · **Verifica:** › «C11 · un JSON roto o una carpeta vacía no llega a n8n»
- **C12** · Dado `prd/` con `RD-zeta` (`id: 'local-err'`, sin `settings.errorWorkflow`) y `RD-alfa`
  (`settings.errorWorkflow: 'local-err'`), la lista remota vacía y el `POST` respondiendo `{ id: 'r-err' }` para
  `RD-zeta` · Cuando se llama `principal(['aplicar'], …)` · Entonces el primer `POST` lleva `name: 'RD-zeta'` (aunque
  `RD-alfa` va antes por orden alfabético) y el de `RD-alfa` lleva `settings.errorWorkflow: 'r-err'`. Y dado la lista
  remota con `RD-zeta` (id `r-err`) y `RD-alfa` (id `r-1`, mismos `nodes` y `connections`,
  `settings.errorWorkflow: 'r-err'`), `planificar` da `igual · RD-alfa`. Y dado `RD-alfa` con
  `settings.errorWorkflow: 'no-existe'`, los dos modos devuelven 1 sin escrituras y `errores` nombra `RD-alfa`
  (Spec §9.2, `RD-error` = error workflow global)
  · **Verifica:** › «C12 · el error workflow apunta al de prd»
- **C13** · Dado `env` con las dos variables · Cuando se llama `principal(['borrar'], …)` · Entonces devuelve 2, `fetch`
  no se llama y `errores` recibe una línea que contiene `planificar` y `aplicar`
  · **Verifica:** › «C13 · un modo desconocido no hace nada»
- **C14** · Dado un proceso hijo con `env` = solo `PATH` · Cuando corre `node scripts/n8n/aplicar.mjs planificar` desde la
  raíz del repo · Entonces termina con código 1 y su stderr contiene `aplicar: falta N8N_API_KEY_PRD`
  · **Verifica:** › «C14 · por la terminal sin variables sale en 1»

*Workflow `n8n/ci/n8n-prd.yml`* (Verifica: `scripts/producto/n8n-prd.check.mjs`; las líneas de solo comentario `#` y el
`␠# …` del final de una línea no cuentan, como en `supabase-deploy.check.mjs:19`)
- **C15** · Dado el YAML · Cuando la prueba lee `on:` y la cabecera · Entonces `pull_request.branches` es exactamente
  `[dev, main]`, `push.branches` es exactamente `[main]`, existe `workflow_dispatch`, ninguna línea `branches:` ni
  `environment:` nombra `qa`, no aparece `pull_request_target`, y `permissions:` trae `contents: read` (Spec §9.4,
  ADR-004)
  · **Verifica:** › «C15 · PR a dev y main, push solo a main, sin qa»
- **C16** · Dado el job `validar` (de su línea hasta el job siguiente) · Cuando la prueba lo lee · Entonces tiene un paso
  cuyo `run:` es `node scripts/n8n/derivar-prd.mjs --check`, y el job no contiene `secrets.`, `vars.`, `environment:` ni
  `aplicar.mjs` (Spec §9.4 «en un PR valida»; §9.3)
  · **Verifica:** › «C16 · un PR solo valida los JSON de prd»
- **C17** · Dado el job `desplegar` · Cuando la prueba lee su cabecera · Entonces su `if:` contiene
  `github.ref_name == 'main'`, `'push'` y `'workflow_dispatch'` y no contiene `pull_request`; trae `needs: validar` y
  `environment: produccion`
  · **Verifica:** › «C17 · desplegar solo desde main con el environment produccion»
- **C18** · Dado el YAML · Cuando la prueba busca `secrets.` · Entonces `secrets.N8N_API_KEY_PRD` y `secrets.N8N_PRD_URL`
  aparecen solo en líneas del bloque `env:` de `desplegar`, no hay otro `secrets.` en el archivo, y ninguna línea de un
  `run:` contiene `${{` (RNF-04)
  · **Verifica:** › «C18 · los secretos entran solo por el environment»
- **C19** · Dado los pasos de `desplegar` · Cuando la prueba los lee · Entonces el paso cuyo `run:` contiene
  `node scripts/n8n/aplicar.mjs planificar` tiene un `if:` con `steps.secretos.outputs.listos == '1'` y sin `vars.`; hay
  exactamente un paso cuyo `run:` contiene `node scripts/n8n/aplicar.mjs aplicar`, va después del de planificar y su `if:`
  contiene `steps.secretos.outputs.listos == '1'` y `vars.N8N_PRD_APLICAR_HABILITADO == 'true'`. Y un texto de workflow
  inventado dentro de la prueba, cuyo paso de aplicar solo trae `if: ${{ steps.secretos.outputs.listos == '1' }}`, hace
  que la misma revisión devuelva un problema que nombra `N8N_PRD_APLICAR_HABILITADO`
  · **Verifica:** › «C19 · planifica siempre y aplica solo con la variable en true»
- **C20** · Dado el paso `id: secretos` de `desplegar` · Cuando la prueba lee su `run:` · Entonces escribe `listos=0`
  antes de `listos=1` y trae un `::notice::`; y ninguna línea de un `run:` del archivo que contenga `echo` contiene
  `$N8N_API_KEY_PRD`, `${N8N_API_KEY_PRD`, `$N8N_PRD_URL` ni `${N8N_PRD_URL`
  · **Verifica:** › «C20 · sin secretos avisa y no imprime ningún valor»
- **C21** · Dado el YAML · Cuando la prueba lee cada línea `uses:` · Entonces cada una termina su referencia en `@` más 40
  caracteres hexadecimales, y cada paso con `uses: actions/checkout@` trae `persist-credentials: false` (RNF-04)
  · **Verifica:** › «C21 · acciones fijadas por SHA»
- **C22** · Dado el repo · Cuando corre la prueba · Entonces, si existe `.github/workflows/n8n-prd.yml`, es idéntico byte
  a byte a `n8n/ci/n8n-prd.yml`; si no existe, la prueba pasa y escribe el aviso
  «Falta copiar n8n/ci/n8n-prd.yml a .github/workflows/ (pendiente del PR)»
  · **Verifica:** › «C22 · la copia en .github es idéntica»
- **C23** · Dado la rama · Cuando se corre `node scripts/producto/test-hooks.mjs --lista` y, aparte,
  `node --test scripts/producto/n8n-prd.check.mjs` · Entonces la primera salida trae la línea
  `  corre · scripts/producto/n8n-prd.check.mjs` y el segundo termina con código 0
  · **Verifica:** esos dos comandos y su salida

*Instalación* (Spec §12.6 regla 5)
- **C24** · Dado `docs/INSTALL.md` · Cuando se busca en §3.3 «Carga los workflows» · Entonces `todavía no está escrito`
  ya no aparece en el archivo; §3.3 contiene `node scripts/n8n/aplicar.mjs planificar`,
  `node scripts/n8n/aplicar.mjs aplicar`, `N8N_API_KEY_PRD`, `N8N_PRD_URL` y la frase `no enciende`
  · **Verifica:** Grep `todavía no está escrito` en `docs/INSTALL.md` → 0 líneas; Grep de cada uno de los otros cinco
  textos → ≥ 1 línea entre `### 3.3` y `## 4.`

No hay pantalla, mutación desde la UI ni mensaje al usuario: no aplican la Regla D ni el mensaje canónico (skill
`reglas-proyecto`); los textos de `salida` y `errores` son de consola, en español y sin datos técnicos del servicio.

## 6. Riesgos y supuestos
- **Nivel esperado: medio.** El script de riesgo probablemente da bajo (ninguna ruta de §4 está en la tabla ni en
  `riesgo.reglas_proyecto`; < 400 líneas de código), pero `scripts/n8n/aplicar.mjs` es «al menos medio» por juicio
  (skill `plataforma-automatizacion`; `plataformas/n8n/ficha.json:18`): el revisor-riesgo lo sube. Lo sube a **alto** la
  copia de Sergio (`.github/workflows/n8n-prd.yml` y `.fabrica/manifiesto.json`) si entra en este PR: entonces lo mergea él.
- **Escrituras irreversibles:** ninguna desde esta tarea. Una vez copiado el workflow, con prd creado, los dos secretos
  en `produccion` y la variable en `true`, cada push a `main` crea o reescribe workflows en `radar-n8n-prd` (sin borrar,
  sin encender ni apagar). El `PUT` reemplaza `nodes`, `connections` y `settings` enteros: un cambio hecho a mano en
  n8n-prd se pierde en el siguiente merge (la copia del repo puede estar atrasada respecto de producción). Por eso
  `planificar` corre antes y se ve en el log de Actions.
- **Seguridad:** la clave y la URL entran solo por `env:` del environment `produccion`, nunca se imprimen (C6, C18, C20)
  y un error de la API no devuelve su cuerpo (C7, RNF-06). Ninguna sesión corre `aplicar.mjs` con valores reales: no
  están en Doppler `dev` y la guardia bloquea el host de prd (`factory.config.json:41`). Los tests usan `fetch` simulado
  y un host `.invalid` (RT-08). Nota para el constructor: la guardia revisa, en un script, las líneas que nombran una
  variable con `API_KEY` y la imprimen (`.claude/hooks/guardia-comandos.mjs:438`): ninguna línea debe hacer eso.
- **S1** · «Misma receta que la fábrica» = la de `supabase-deploy.yml` (job `validar` sin secretos, job `desplegar` con
  environment y un paso `id: secretos` que sin secretos avisa con `::notice::` y termina en verde, acciones por SHA) más la
  variable del modelo `plataformas/n8n/adaptador.yml`. No se toma del modelo lo que la Spec no pide (aplicar `pruebas/`,
  `--carpeta`) · Fuente: Spec §9.4, `.github/workflows/supabase-deploy.yml:34-95`, `plataformas/n8n/adaptador.yml:31-44`.
- **S2** · API pública de n8n v1: `GET /api/v1/workflows?limit=…&cursor=…` devuelve `{ data, nextCursor }` con `nodes`,
  `connections` y `settings` de cada workflow; `POST /api/v1/workflows` y `PUT /api/v1/workflows/{id}` aceptan solo
  `name`, `nodes`, `connections` y `settings` (`active` e `id` son de solo lectura); la clave va en `X-N8N-API-KEY`. Si la
  versión de n8n-prd difiere, lo muestra el primer `planificar` en Actions, que solo lee · Fuente: documentación de la API
  pública de n8n (fuera del repo); `plataformas/n8n/skill.md` (solo la API, nunca un conector a prd).
- **S3** · Se empareja por `name`: el `id` de cada JSON es el de pruebas (`RD-error.json:3`) y el de prd lo asigna n8n al
  crear · Fuente: `n8n/workflows/prd/*.json`, `scripts/n8n/derivar-prd.mjs:31-50` (no cambia ids).
- **S4** · Nunca se enciende un workflow, tampoco al crearlo (queda apagado, como lo deja n8n); `docs/INSTALL.md` dice que
  se encienden a mano en n8n · Fuente: Spec §9.4 (solo nombra el caso «apagado»), `docs/INSTALL.md:161` (hoy dice
  «déjalos encendidos» tras importarlos). Ver P3.
- **S5** · «Igual» = `nodes`, `connections` y `settings` (con `errorWorkflow` ya traducido) iguales como JSON con las
  claves ordenadas; un «actualizar» de más solo reescribe lo mismo · Fuente: S2; C1, C12.
- **S6** · La copia a `.github/workflows/n8n-prd.yml` y la línea de `deriva` en `.fabrica/manifiesto.json` (p. ej.
  «workflows de n8n del producto a prd al llegar a main (Spec §9.4): no es de la fábrica y no viaja», como las de
  `supabase-deploy.yml`) las hace una sesión con el OK de Sergio en este PR; la prueba de portabilidad de la fábrica ya
  perdona `n8n-prd.yml` (`scripts/fabrica/portabilidad.check.mjs:160-163`). Después de copiar se corre `pnpm test:hooks` ·
  Fuente: precedente RF-18 (`.fabrica/tareas/7/01-spec-RF-18.md` S1), `.fabrica/manifiesto.json:343-347`.
- **S7** · `validar` corre `derivar-prd.mjs --check`, que sí lee `pruebas/` para comparar: es la validación de los JSON,
  no el aplicador; `aplicar.mjs` no lo llama (C5) · Fuente: Spec §9.3–§9.4, `derivar-prd.mjs:54-81`.

## 7. Preguntas abiertas
- P1 · §9.4 describe la pieza pero ninguna RF la nombra (RF-31 cubre los JSON; RF-39, Supabase). ¿Se agrega una RF (o se
  amplía RF-31) en el próximo bump de la Spec? · **Bloquea:** no (§9.4 ya es normativa) · **Se resuelve con:** Spec §4.3,
  §9.4; `docs/CLAUDE.md` (bump con `pnpm spec:mapa`).
- P2 · `.env.example` no nombra `N8N_API_KEY_PRD` ni `N8N_PRD_URL` (Spec §12.6 regla 3); ninguna sesión puede editarlo.
  ¿Lo agregas tú a la sección 3? · **Bloquea:** no · **Se resuelve con:** Spec §12.6 regla 3; `docs/INSTALL.md` §3.1.
- P3 · En una instancia limpia (Spec §12.6 regla 6) `aplicar` deja los cinco workflows apagados y hay que encenderlos a
  mano. ¿Quieres que al **crear** los encienda? · **Bloquea:** no (S4, lo conservador) · **Se resuelve con:** Spec §9.4.
- P4 · `infra/n8n/{pruebas,prd}/Dockerfile` (Spec §9.5, §2.5) sigue sin existir; va en un issue aparte con el tag exacto
  de n8n · **Bloquea:** no · **Se resuelve con:** Spec §9.5.

## 8. Fuera de la Spec
- Nada de lo pedido queda fuera: el script, el workflow, las pruebas y la nota de instalación salen de §9.4, §9.3, §9.2 y
  §12.6. La traducción de `errorWorkflow` (C12) no está escrita en §9.4: sale de §9.2 (`RD-error` es el error workflow
  global) y de que n8n asigna ids propios al crear (S3).
