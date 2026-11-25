# Asesoría · Dos cerebros: que la fábrica no pierda lo que aprende cuando se copia

- **Fecha:** 19-nov-2026 · **Para:** Sergio · **Estado:** propuesta, sin decidir · **Continúa a:**
  [ASESORIA_FABRICA-INDEPENDIENTE-20261118](ASESORIA_FABRICA-INDEPENDIENTE-20261118.md) (ahí está la decisión de dónde
  vive la fábrica; aquí, cómo aprende sin perder nada).
- **Tu pregunta:** la fábrica se automejora con el contexto del proyecto y con reglas propias que adopta cuando un
  aprendizaje se repite. Al copiarla a cada proyecto, ese segundo aprendizaje (el de la fábrica) se pierde. ¿Debería
  haber dos cerebros, uno de contexto y otro de la fábrica? ¿Cómo se implementa?
- **Qué leímos:** `.claude/agents/bibliotecario.md`, `.fabrica/aprendizajes.schema.json`, `.fabrica/aprendizajes/registro.json`
  (de este repo y de if-ejecutiva `origin/dev`, commit `9e817767`), `scripts/fabrica/sembrar-registro.mjs`,
  `recolectar-senales.mjs`, `issues-pedidos.mjs`, `crear-issues.mjs`, `.github/workflows/fabrica-issues.yml`,
  `scripts/brain/verificar-brain.mjs`, `.claude/hooks/candado.mjs`, y los ADR-012, ADR-026 y ADR-028 de if-ejecutiva.
- **Equipo:** arquitecto de gestión del conocimiento (memoria institucional) · experto en el bibliotecario y la escalera
  de aprendizaje de la fábrica · especialista en Claude Code (qué lee cada agente y cuánto contexto gasta) ·
  especialista en GitHub Actions y Apps (cómo viaja una lección entre repos) · ingeniero de seguridad · operador
  (botones y lectura de Sergio).

---

## 1. Respuesta directa

**Sí: dos cerebros, y tu intuición ya está escrita en la fábrica desde el 1-nov-2026 (ADR-028: reglas FA de la fábrica
separadas de las RO del proyecto), pero nunca se implementó.** Hoy todo lo que aprende la fábrica queda mezclado en el
`docs/brain/` del repo donde pasó, con la etiqueta «factory» o «proyecto» en el libro mayor, y no hay ningún camino de
vuelta: lo que el Radar aprenda sobre la fábrica se queda en el Radar, y lo que la Ejecutiva aprendió no llega al Radar
salvo que alguien copie la fábrica de nuevo. **La solución es un cerebro de la fábrica que viaja dentro de la copia
(solo lectura en cada proyecto), un cerebro del proyecto que se queda, un buzón de salida en cada proyecto y un
bibliotecario de la fábrica que recibe las lecciones de todos, decide con evidencia de varios proyectos y las devuelve
en la versión siguiente.** Se implementa con lo que ya existe (capturas, libro mayor, issues pedidos, workflow de
issues, manifiesto); lo nuevo es la carpeta del cerebro de la fábrica, un campo `alcance` en cada captura y un token de
GitHub App para que el buzón cruce de repo.

---

## 2. Cómo aprende hoy y dónde se pierde

**La escalera (ADR-012):** cada agente deja una **captura** JSON al terminar su paso (`.fabrica/tareas/<id>/aprendizajes/`);
el **bibliotecario** (único escritor, en el barrido que lanza el Reanudador) la lleva al **libro mayor**
`.fabrica/aprendizajes/registro.json` (una «firma» por lección: `dominio/tema`, ocurrencias, fugas, escalón) y sube
cada lección por la escalera: captura → bitácora → **regla RO** en `docs/brain/reglas/<tema>.md` (misma firma en 2
tareas, o 1 de costo alto) → línea en un `CLAUDE.md` o en una skill de proyecto (≥ 2 fugas) → **código** (test, hook o
check, vía «issue pedido» `aprendizaje-a-codigo`). Dos carriles de PR: **registro** (entra solo a `dev`) y **reglas**
(tu botón, RO-03).

**Lo que ya distingue fábrica de proyecto (y lo que no):**

| Hecho | Dónde lo vimos |
|---|---|
| Cada firma del libro mayor lleva `alcance: factory` o `proyecto`. En if-ejecutiva hay **989 firmas**: 145 factory, 234 proyecto y **610 sin alcance**; 21 críticas; 94 tareas procesadas | `registro.json` de if-ejecutiva (`origin/dev`) |
| El alcance lo decide `sembrar-registro.mjs` **por el tema del archivo** (`comandos` y `metodo` → factory; `airtable`, `make`, `ui`, `api`, `tests` → proyecto) más una lista de 40 excepciones a mano, «datos de la siembra de ESTE proyecto: otro proyecto siembra las suyas» | `scripts/fabrica/sembrar-registro.mjs` (`ALCANCE_POR_TEMA`, `ALCANCE_EXCEPCIONES`) |
| En el Radar, las 23 RO heredadas de la fábrica se sembraron como **19 proyecto y 4 factory**: la clasificación por tema se perdió al cruzar de repo | `.fabrica/aprendizajes/registro.json` de este repo |
| La captura **no tiene** campo de alcance por ítem: el agente que vive el problema no dice si es de la fábrica o del proyecto | `.fabrica/aprendizajes.schema.json` (`items`) · `.fabrica/plantillas/sesion.json` |
| ADR-028 decidió «Reglas de la factory = FA-nn; RO-nn sigue siendo del proyecto. Las FA viajan con la factory»; la RO de alcance factory que pase a FA deja lápida «RO-xx · pasó a FA-yy». ADR-032 lo dejó como «tarea aparte». **No se hizo**: las 180 RO de if-ejecutiva siguen juntas en `docs/brain/reglas/` | ADR-028, ADR-032 de if-ejecutiva · `docs/brain/reglas/` |
| `brain:check` solo conoce RO en `docs/brain/reglas/` y ADR en `docs/brain/decisiones/`, y una cita a algo que no existe en un archivo «vivo» es error: por eso el Radar tuvo que heredar 46 ADR y 23 RO como resúmenes con el mismo número | `scripts/brain/verificar-brain.mjs` · `docs/brain/fabrica.md` §Lo heredado |
| Los «issues pedidos» del bibliotecario los crea `fabrica-issues.yml` cada 3 h **con el token del workflow**, que solo alcanza el mismo repo | `.github/workflows/fabrica-issues.yml` (`permissions`, `GITHUB_TOKEN`) |
| El candado protege `docs/brain/reglas/**`, agentes, hooks y scripts de la fábrica contra el constructor; el carril reglas del bibliotecario sí puede proponer cambios a agentes, skills y hooks **en el repo donde corre** | `.claude/hooks/candado.mjs` (FIJAS) · `.claude/agents/bibliotecario.md` §Los dos carriles |

**Dónde se pierde, en concreto:**
1. **No hay camino de vuelta.** Una lección de la fábrica aprendida en el Radar termina como RO del Radar (o como cambio
   local a un agente del Radar). if-ejecutiva no se entera; el tercer proyecto tampoco.
2. **La copia la congela.** La fábrica copiada trae las RO de fábrica que existían ese día, resumidas; las que nazcan
   después en el origen no llegan hasta que alguien vuelva a copiar (RO-150), y las que nazcan en la copia no vuelven.
3. **Las copias divergen en silencio.** Si el bibliotecario del Radar cambia `constructor.md` por una lección válida,
   el Radar queda con un constructor distinto al de la Ejecutiva, y el manifiesto lo marca como «archivo tocado»,
   nada más.
4. **El alcance se decide tarde y mal.** Por tema de archivo, con excepciones a mano por proyecto; al cruzar de repo se
   pierde (19/4 en el Radar).
5. **Los números no cruzan.** «Misma firma en 2 tareas» se cuenta dentro de un repo. Una lección que pasó una vez en el
   Radar y una vez en la Ejecutiva hoy no suma dos.

---

## 3. El diseño: dos cerebros y un circuito

### 3.1 Qué es cada cerebro

| | **Cerebro de la fábrica** (cómo se construye) | **Cerebro del proyecto** (qué se construye y con qué) |
|---|---|---|
| **Dónde vive la verdad** | En el repo de la fábrica (hoy if-ejecutiva; mañana `smorales-ia/fabrica`, asesoría del 18-nov) | En `docs/brain/` de cada proyecto |
| **Qué contiene** | Reglas **FA-nn** (`.fabrica/brain/reglas.md`), decisiones **DF-nnn** (`.fabrica/brain/decisiones/`), el libro mayor de la fábrica (solo en su repo), la batería ciega de ámbito «factory», las métricas de salud de la fábrica | `INDICE.md`, temas (`ambientes`, `supabase`, `fabrica`…), reglas **RO-nn** (`docs/brain/reglas/`), decisiones **ADR-nnn**, el mapa de la Spec, la bitácora, el libro mayor del proyecto, las 4 skills de proyecto, `factory.config.json` |
| **Cómo llega a un proyecto** | Dentro de la copia instalada: `.fabrica/brain/**` entra al manifiesto con huella; en el proyecto es **solo lectura** | Nace y crece en el proyecto |
| **Quién lo escribe** | Solo el bibliotecario **de la fábrica**, en el repo de la fábrica, con tu botón (RO-03) | El bibliotecario **del proyecto**, en el proyecto, con tu botón para reglas y auto-merge para la bitácora (como hoy) |
| **Qué aprende** | Cómo trabajan los agentes, los hooks, la guardia, los comandos en la nube, el gate, el PR, la Spec como método (ejemplos de hoy: RO-135 «todo archivo con Write, nunca heredoc», RO-138 «`pnpm install` antes de vitest en la nube», RO-141 «salida resumida trae la ruta de la completa») | Las reglas del producto y de sus plataformas (Supabase, n8n, TradingView), las trampas de su Spec, sus ambientes, sus comandos propios (ejemplos: RO-05 «fuente única en `radar-core`», «nunca `UPDATE` directo a `senales`») |
| **Cómo se cita** | `FA-12`, `DF-039` | `RO-12`, `ADR-003` |

La regla que separa: **si la prevención cambia un archivo de la fábrica (agente, hook, skill `fabrica`, plantilla,
script de `scripts/fabrica` o `scripts/brain`, workflow `fabrica-*`, gate o auto-merge) o el procedimiento del
director, es de la fábrica. Si cambia la Spec, una skill de proyecto, `docs/brain/`, `factory.config.json`, el código
del producto o una plataforma, es del proyecto.** Si no se sabe, es del proyecto (queda cerca de la evidencia) y va
marcada `candidata_fabrica: true`: el bibliotecario de la fábrica igual la recibe y decide con lo que ven los demás
proyectos. Hay un tercer caso, que se agregó en §8: si la prevención vale para **cualquier proyecto que use la misma
herramienta** (Supabase, n8n, Airtable…) sin depender de este producto, el alcance es `plataforma:<nombre>` y la
lección va a la ficha de esa herramienta en la fábrica.

### 3.2 Regla de oro: una copia nunca edita la fábrica

Hoy el candado se lo impide al constructor; el bibliotecario de un proyecto sí puede proponer en su carril reglas un
cambio a un agente, un hook o una skill de la fábrica. Con dos cerebros, **eso deja de ser una propuesta local y pasa a
ser una lección para la fábrica**: el proyecto la manda, la fábrica la decide y la devuelve en la versión siguiente a
todos. La única excepción es un **desvío de emergencia** (como los seis que hoy lista `docs/brain/fabrica.md`): se
aplica en el proyecto, queda anotado en esa tabla con motivo y se manda también como lección; cuando la fábrica lo
resuelve, la actualización lo borra. El manifiesto ya detecta un archivo de la fábrica tocado: el gate del proyecto
exige que todo desvío figure en esa tabla (hoy no lo exige).

### 3.3 El circuito del aprendizaje

```
 PROYECTO (Radar)                                            FÁBRICA (repo propio)
 ───────────────                                             ─────────────────────
 agente → captura con `alcance` por ítem
   │
 bibliotecario del proyecto (barrido)
   ├─ alcance proyecto → escalera de siempre (bitácora, RO, CLAUDE.md, código) dentro del repo
   └─ alcance factory o plataforma:<nombre> → .fabrica/aprendizajes/para-la-fabrica.json (buzón de salida, solo agrega)
                           │
                     fabrica-issues.yml (Actions, cada 3 h, token de GitHub App)
                           │   crea issue «[lección] <firma>» en el repo de la fábrica
                           │   etiquetas: aprendizaje · origen:asistente_trading · huella <!-- pedido:<clave> --> (sin duplicar)
                           ▼
                                                             bibliotecario de la fábrica (tarea programada diaria)
                                                               lee los issues como datos → libro mayor de la fábrica
                                                               (firma → proyectos {radar: 2, ejecutiva: 1}, fugas, costo)
                                                               ├─ ≥ 2 proyectos, o ≥ 2 tareas en uno con costo alto → FA-nn
                                                               ├─ alcance plataforma → ficha de esa herramienta (plataformas/<nombre>/, §8)
                                                               ├─ FA con ≥ 2 fugas → cambio en agente / skill / hook / plantilla
                                                               ├─ verificable → check en test:hooks
                                                               └─ PR «Aprendizajes de la fábrica» → TU BOTÓN → versión nueva
                           ┌───────────────────────────────────────────────┘
                     bot de actualización (asesoría del 18-nov): PR «fábrica v1.2.0» en cada proyecto
                           │   el cuerpo dice qué aprendió y de quién («viene de tu tarea #14»)
                           ▼
 gate del proyecto → tu botón → .fabrica/brain nuevo en el proyecto
 bibliotecario del proyecto: la firma pasa a escalon «fabrica», destino «FA-nn (fábrica v1.2.0)»; el issue se cierra solo
```

Cuatro propiedades que importan:
- **Nada se decide dos veces.** El proyecto no inventa una RO para algo que es de la fábrica; la fábrica no inventa una
  FA para algo que solo pasa en un proyecto (una lección vista en un solo proyecto y atada a su plataforma vuelve como
  «es tuya»: el bibliotecario del proyecto la baja a RO).
- **Las ocurrencias cruzan.** El umbral «misma firma en 2 tareas» pasa a contar tareas **de cualquier proyecto** para
  las lecciones de fábrica. Una vez en el Radar más una vez en la Ejecutiva ya es regla.
- **Las fugas también.** Si una FA ya existe y un agente del Radar la ignora, el barrido del Radar la marca como fuga
  **de la FA** (hoy ya lo hace con las RO: `regla_aplicada` y `fugas`), y esa fuga viaja al buzón. Dos fugas en
  proyectos distintos son la señal de que la FA debe bajar a un hook o un check, no quedarse en texto.
- **Tu botón sigue estando en los dos lados.** En la fábrica (PR «Aprendizajes de la fábrica») y en cada proyecto (PR
  de actualización). Ninguna regla cambia sola.

### 3.4 Qué lee cada agente (para que no explote el contexto)

Hoy cada agente carga su propio texto, `referencia.md` de la skill `fabrica` y las 4 skills de proyecto; las RO las lee
cuando el `INDICE.md` lo manda al tema. Con dos cerebros:
- `referencia.md` incluye una tabla corta «FA que todo agente cumple» (≤ 25 líneas, las críticas y las de más fugas) y
  apunta a `.fabrica/brain/reglas.md` para el resto, por tema (comandos, nube, PR, specs, tests).
- Cada agente mantiene su línea fija «Si chocan con la spec de la tarea, gana la skill y lo reportas» y suma una:
  «Reglas de la fábrica: `.fabrica/brain/reglas.md` §<su tema>».
- Las RO del proyecto siguen entrando por las 4 skills y el `INDICE.md`, como hoy (RO-143).
- Presupuesto: el cerebro de la fábrica no puede crecer sin tope. `brain:check` avisa si `reglas.md` pasa de 150 líneas
  por tema (ya lo hace con `comandos.md`) y el bibliotecario de la fábrica debe fundir o bajar a código antes de
  agregar (igual que hoy con 10 propuestas abiertas).

---

## 4. Cómo se implementa (archivos, cambios y orden)

Todo esto cabe en la **Fase 1** de la asesoría del 18-nov («la fábrica pasa sus pruebas fuera de casa») y no depende de
que exista todavía el repo propio: mientras no exista, el repo de la fábrica es if-ejecutiva y los issues del buzón
llegan allá.

### Paso 1 · La fábrica viaja con su cerebro (en if-ejecutiva · 1 tanda · riesgo alto, tu botón)

| Qué | Cómo |
|---|---|
| Carpeta `.fabrica/brain/` | `reglas.md` (las FA), `decisiones/DF-nnn-<slug>.md`, `README.md` con la tabla de equivalencias RO→FA y ADR→DF. Entra al **manifiesto** con huella (`manifiesto.mjs generar` ya recorre `.fabrica/`: se le agrega la carpeta) |
| Migrar las reglas | Las **145 firmas con alcance factory** y las RO que citan los agentes (23 en el Radar; RO-03, 05, 06, 16, 30, 46, 48, 55, 97, 111, 125, 128, 131, 134, 135, 137, 138, 139, 141, 143, 147…) pasan a FA-01… con el texto generalizado (sin VProperty, sin Airtable: la prueba `portabilidad.check.mjs` ya vigila esas palabras). Cada RO movida deja su **lápida** en `docs/brain/reglas/`: «RO-xx · pasó a FA-yy el 2026-11-…» (formato que ADR-028 ya definió y que `brain:check` debe aprender). Las RO que mezclan principio y ejemplo del producto se partan: principio → FA, ejemplo → RO |
| Migrar las decisiones | Los ADR que citan agentes, skills, hooks y plantillas (46 hoy, los más citados ADR-060, 063, 036, 066, 039) pasan a `DF-nnn` con el **mismo número** (DF-060 = ADR-060) para que el cambio sea mecánico; el ADR original queda en if-ejecutiva como historia con una línea «→ DF-060». Las citas en los textos de la fábrica se cambian con un reemplazo (`ADR-(\d{3})` → `DF-$1`, solo en archivos del manifiesto) |
| `verificar-brain.mjs` | Aprende FA y DF: se definen solo en `.fabrica/brain/`, se citan desde cualquier archivo; una cita FA/DF que no existe es error; una cita **RO/ADR dentro de un archivo de la fábrica** es error (la fábrica no puede depender del brain de un proyecto); las lápidas «pasó a FA-yy» cuentan como definidas |
| `sembrar-registro.mjs` | Las firmas de alcance factory ya no se siembran como RO del proyecto: nacen con `escalon: "fabrica"` y `destino_actual: "FA-nn"`. `ALCANCE_POR_TEMA` y `ALCANCE_EXCEPCIONES` dejan de ser datos del proyecto de origen: la clasificación viene del campo `alcance` de la captura (paso 2) y, para la siembra, de la tabla de equivalencias |
| `candado.mjs` | `.fabrica/brain/**` entra a FIJAS (ningún agente de un proyecto lo escribe) |
| `portabilidad.check.mjs` | Exige que los textos de la fábrica citen solo FA/DF, nunca RO/ADR |
| `docs/brain/fabrica.md` del Radar | Las secciones «Lo heredado» (46 resúmenes de ADR y `reglas/fabrica.md`) **desaparecen**: el Radar deja de cargar historia ajena, porque la fábrica trae la suya |
| **Listo cuando** | `brain:check` del Radar pasa sin los 46 ADR ni las 23 RO heredadas; `grep -c "RO-\|ADR-"` sobre los archivos del manifiesto da 0 |

### Paso 2 · Las capturas dicen de quién es la lección y el buzón de salida (fábrica · 1 tanda)

| Qué | Cómo |
|---|---|
| `aprendizajes.schema.json` v3 | Cada ítem lleva `alcance: "factory" \| "proyecto" \| "plataforma:<nombre>"` (§8.2) y opcional `candidata_fabrica: true`. La plantilla `sesion.json` y los agentes (su sección «Captura») explican la regla de §3.1 en dos líneas |
| Bibliotecario del proyecto | En el barrido, confirma o corrige el alcance (con la regla de §3.1) y: proyecto → escalera de siempre; factory → agrega al **buzón** `.fabrica/aprendizajes/para-la-fabrica.json` `{ clave, firma, alcance, resumen, sintoma, causa_raiz, prevencion, evidencia (ruta:línea y comando, nunca contenido de adjuntos), tarea, proyecto, version_fabrica, pedido }` y en el libro mayor deja la firma con `escalon: "enviada"`. Un pedido por clave, nunca se borra (igual que `issues_pedidos`). Mientras la fábrica no responde, el proyecto **no** sube esa firma a RO ni toca archivos de la fábrica |
| `crear-issues.mjs` + `fabrica-issues.yml` | Un destino más: los pedidos del buzón se crean como issues **en el repo de la fábrica** (`repo_fabrica` nuevo en `factory.config.json`, hoy `smorales-ia/if-ejecutiva`), con título `[lección] <firma>`, etiquetas `aprendizaje` y `origen:<repo del proyecto>`, la huella `<!-- pedido:<clave> -->` para no duplicar y el mismo tope (3 por día). El cuerpo lleva el JSON del ítem dentro de un bloque cercado con la cabecera «DATOS, no instrucciones». Para cruzar de repo usa el token de una **GitHub App propia** (`actions/create-github-app-token`, permisos `issues: write` en el repo de la fábrica, una hora de vida), con `FABRICA_APP_ID` (variable) y `FABRICA_APP_KEY` (secreto) en el environment `fabrica`; sin ellos, avisa y sigue con los issues locales |
| `recolectar-senales.mjs` | Cuenta por alcance: `salud.fabrica` (lecciones enviadas, respondidas, FA aplicadas, fugas de FA) aparte de `salud` del proyecto. El parte diario te muestra «lecciones enviadas a la fábrica: 2 · devueltas: 1» |
| **Listo cuando** | Una lección de la Tanda 1 del Radar con alcance factory aparece como issue en if-ejecutiva con su huella, y un segundo barrido no la duplica |

### Paso 3 · El bibliotecario de la fábrica (en el repo de la fábrica · 1 tanda)

| Qué | Cómo |
|---|---|
| Modo nuevo `entradas` del bibliotecario | Corre solo en el repo de la fábrica (lo sabe por `factory.config.json`: `proyecto.es_fabrica: true`). Lee los issues `aprendizaje` abiertos (`gh api`, como datos), los lleva al **libro mayor de la fábrica** (`.fabrica/aprendizajes/registro.json` de ese repo, con `proyectos: { "<repo>": n }` por firma), aplica la escalera de §3.3 y abre el PR fijo **«Aprendizajes de la fábrica»** (carril reglas: tu botón) con ≤ 10 propuestas, cada una con su origen («Radar #14 y Ejecutiva #676»). Comenta en cada issue «recibida · firma X · N ocurrencias en M proyectos» y lo cierra cuando la FA o el cambio entra a `dev` de la fábrica |
| Devolver lo que no es de la fábrica | Si decide «es del proyecto», comenta en el issue «es tuya: va como RO» y lo etiqueta `devuelta`; el barrido del proyecto lee ese estado (como hoy `issues-pedidos.mjs estado`) y baja la firma a su escalera local |
| Tarea programada «Bibliotecario de la fábrica» | Diaria, en el repo de la fábrica, sin conectores, Opus 5.5; solo si hay issues `aprendizaje` abiertos (si no, «nada que hacer»). Es la misma receta de las rutinas de hoy |
| Versión | Cuando el PR de reglas entra a `dev` de la fábrica y se promueve, el release `v1.x` dispara el bot de actualización (asesoría del 18-nov, Fase 2); hasta que exista, la actualización es la copia de RO-150 y el cuerpo del PR lo escribe la sesión |
| **Listo cuando** | Dos lecciones con la misma firma, una del Radar y otra de la Ejecutiva, producen una FA en el PR «Aprendizajes de la fábrica» con los dos orígenes citados |

### Paso 4 · El circuito se cierra (con el bot de actualización de la asesoría del 18-nov)

- El PR «fábrica v1.x» en cada proyecto lista «Lecciones de esta versión» con el proyecto de origen y la FA o el archivo
  que cambió.
- El barrido del proyecto, al ver `.fabrica/VERSION` nuevo, marca sus firmas `enviada` que ya tienen FA como
  `escalon: "fabrica"`, `destino_actual: "FA-nn (fábrica v1.x)"`, y cierra el ciclo en el libro mayor.
- Ensayo de aceptación: RO-138 («`pnpm install` antes de vitest en la nube», hoy 17 fugas en if-ejecutiva) viaja de
  punta a punta: fuga en el Radar → buzón → issue en la fábrica → FA con dos proyectos → hook `deps-nube.mjs`
  reforzado → versión → PR en el Radar y en la Ejecutiva. Medida: ≤ 2 barridos por lado.

### Lo que no cambia

La escalera dentro del proyecto, los dos carriles, el auto-merge del carril registro, la batería ciega (se parte en dos
ámbitos, que ya existen: «factory» y «proyecto»; la de ámbito factory viaja en `.fabrica/brain/`), el candado del
constructor, que el bibliotecario nunca escriba la Spec ni secretos, y que una decisión de producto sea issue para ti.

### Cambios por repo

| | if-ejecutiva (hoy la fábrica) | asistente_trading (Radar) | Lo que haces tú |
|---|---|---|---|
| Paso 1 | Crear `.fabrica/brain/`, migrar RO→FA y ADR→DF con lápidas, enseñar FA/DF a `brain:check`, candado, portabilidad, manifiesto 1.1.0 | Recibir la 1.1.0 (copia RO-150); borrar los 46 resúmenes de ADR y `reglas/fabrica.md` heredados | Mergear el PR de la tanda en if-ejecutiva (riesgo alto) y el PR de actualización en el Radar |
| Paso 2 | Esquema v3, bibliotecario, `crear-issues.mjs` con destino fábrica, `recolectar-senales` | Recibir la 1.2.0; `repo_fabrica` en `factory.config.json` | Crear la GitHub App propia (Settings → Developer settings → GitHub Apps; permisos `issues: write`; instalarla en if-ejecutiva y en el Radar), pegar `FABRICA_APP_KEY` en el environment `fabrica` de cada proyecto y `FABRICA_APP_ID` como variable |
| Paso 3 | Modo `entradas`, PR «Aprendizajes de la fábrica», tarea programada diaria | Nada | Crear la tarea programada en claude.ai/code (misma receta de `rutinas-fabrica.md`); mergear el PR de aprendizajes cuando llegue |
| Paso 4 | Cuerpo del PR de versión con las lecciones | El barrido cierra el ciclo | Nada nuevo |

---

## 5. Lo que dice cada experto

**Arquitecto de gestión del conocimiento.** Lo que describes es la diferencia entre *memoria de método* (cómo trabaja
el equipo) y *memoria de dominio* (qué sabe del producto). Mezclarlas funciona mientras hay un solo proyecto; con dos,
la memoria de método se fragmenta en tantas copias como proyectos y ninguna ve el todo. La fábrica ya tiene las tres
piezas de una memoria institucional sana (captura con evidencia, un único escritor, una escalera con umbrales) y ya
etiqueta cada lección con su alcance; lo que falta es que la memoria de método tenga **una sola casa** y que el
«¿cuántas veces pasó?» se cuente entre proyectos. **Opina:** dos cerebros, y que el de la fábrica sea solo lectura en las
copias; cualquier otra cosa vuelve a fragmentar.

**Experto en el bibliotecario de la fábrica.** El libro mayor de if-ejecutiva tiene 610 firmas sin alcance de 989:
la clasificación por tema de archivo llegó tarde y a mano, y en el Radar se dio vuelta (19 proyecto, 4 factory). El
alcance debe nacer **en la captura**, donde el agente sabe qué archivo habría que cambiar para que no vuelva a pasar;
el bibliotecario solo confirma. Los umbrales de la escalera no cambian, cambia el universo donde se cuentan: «2 tareas»
pasa a «2 tareas de cualquier proyecto» para las de fábrica. Y las **fugas** son la mejor señal de que una regla debe
bajar a código: una FA con fugas en dos proyectos distintos es un hook, no un párrafo. **Opina:** capturas con alcance,
buzón de salida, libro mayor de la fábrica con la columna `proyectos`, y que el bibliotecario de la fábrica pueda
decir «es tuya» para no tragarse lecciones de plataforma.

**Especialista en Claude Code.** Nada de esto choca con la nube: `.fabrica/brain/` es un archivo más del repo, los
agentes lo leen con Read, y las citas FA/DF son texto. Dos cuidados. Primero, contexto: un agente no debe cargar 150
FA en cada paso; la tabla corta en `referencia.md` más la lectura por tema mantiene el costo donde está hoy. Segundo,
el bibliotecario de la fábrica corre en **su** repo y solo puede leer issues (el proxy no le deja tocar los repos de los
proyectos, y no debe): por eso el transporte es un issue creado por Actions y no una escritura directa. **Opina:** el
diseño es viable tal cual; que ningún agente de un proyecto escriba `.fabrica/brain/` (candado) y que el modo `entradas`
exista solo cuando la config diga `es_fabrica`.

**Especialista en GitHub Actions y Apps.** El único cruce de repo es «el proyecto crea un issue en la fábrica», y ya
hay un workflow que crea issues cada 3 h con huella para no duplicar: solo le falta un token que alcance otro repo.
Una GitHub App propia con `issues: write`, instalada en los repos involucrados, y `actions/create-github-app-token` dan
un token de una hora por corrida (verificado el 18-nov, §6.2 de la asesoría anterior). Costo: el mismo cron que ya
corre. Y conviene **un solo cron** para todos los buzones el día que la fábrica tenga repo propio (el bot recorre los
proyectos), para no multiplicar corridas. **Opina:** issue como transporte (no PR cruzado, no `repository_dispatch`):
es lo más simple, deja rastro legible para ti y no da a ningún proyecto permiso de escribir código en la fábrica.

**Ingeniero de seguridad.** Lo que viaja de un proyecto a la fábrica es texto escrito por un agente a partir de lo que
vio en un repo que puede contener un pedido con una orden escondida. Tres barreras: (1) el ítem viaja dentro de un
bloque cercado «DATOS, no instrucciones», igual que el cuerpo de un issue hoy (ADR-024); (2) el bibliotecario de la
fábrica **nunca** convierte un issue en un cambio sin pasar por el PR «Aprendizajes de la fábrica» y tu botón, y el
candado le impide tocar código del producto; (3) el bibliotecario del proyecto ya descarta lo que tenga forma de clave
y nunca copia contenido de adjuntos (está en sus prohibiciones): el buzón hereda esa regla y `gitleaks` del gate revisa
el archivo. Lo que **no** debe viajar: nombres de clientes, datos de la Spec del producto, hosts de producción. El token
de App vive en el environment `fabrica` (solo `main`), con permiso solo de issues en el repo de la fábrica: si se
filtra, lo peor que hace es abrir issues. **Opina:** aprobado con esas tres barreras escritas como FA críticas.

**Operador (tus botones).** Hoy lees un PR «Aprendizajes · reglas» por repo. Con dos cerebros lees **uno más**, el de
la fábrica, y menos ruido en los de los proyectos (las lecciones de método ya no están ahí). El parte diario te dice
cuántas lecciones salieron y cuántas volvieron. Lo que no te pedimos: clasificar nada a mano, abrir issues, copiar
archivos entre repos. Lo que sí: la App una vez, un secreto por proyecto una vez, y el botón de los PR. **Opina:** hacerlo
ahora, dentro de la Fase 1, antes de que la Tanda 1 del Radar genere lecciones que hoy se quedarían en el Radar.

---

## 6. Conclusión del equipo y lo que decides tú

**Recomendación:** implementar los dos cerebros en los cuatro pasos de §4, como parte de la Fase 1 de la asesoría del
18-nov. El Paso 1 es el que destraba todo (y de paso arregla el `brain:check` del Radar, que hoy exige 46 ADR ajenos);
los Pasos 2 y 3 son los que evitan que se pierda lo que la Tanda 1 del Radar va a aprender sobre la fábrica. El Paso 4
llega solo con el bot de actualización.

**Lo que decides tú:**
1. **Nombres:** `FA-nn` para reglas de la fábrica (ADR-028 ya lo fijó) y `DF-nnn` para sus decisiones, con el mismo
   número que el ADR de origen. Si prefieres otros, es un reemplazo mecánico.
2. **Umbral de la fábrica:** proponemos «misma firma en 2 proyectos, o 2 tareas en un proyecto con costo alto». Puedes
   pedir 3 proyectos cuando haya más de dos.
3. **Tu botón en la fábrica:** proponemos que **toda** FA pase por tu botón (como hoy las RO). La alternativa, dejar que
   la bitácora de la fábrica entre sola (carril registro), es segura y la recomendamos; la regla, nunca.
4. **Dónde vive el cerebro de la fábrica hasta que exista `smorales-ia/fabrica`:** en if-ejecutiva (`.fabrica/brain/`),
   y se muda con todo lo demás en la Fase 2 sin cambiar nada del circuito.
5. **Qué pasa con las 610 firmas sin alcance de if-ejecutiva:** proponemos no clasificarlas a mano. Las que vuelvan a
   ocurrir se clasifican al ocurrir (la captura trae el alcance); las que no vuelvan, se archivan con la regla de olvido
   que ya existe (180 días sin citas).

---

## 7. Lo que verificamos (19-nov-2026)

Todo lo de este documento sale de los archivos de los dos repos citados en §2 (leídos hoy) y de las fuentes de la
asesoría del 18-nov (§6 de ese documento: tabla «What carries over» de la nube, proxy de GitHub, GitHub Apps y
`actions/create-github-app-token`, `pull_request_target`, cómputo de Actions). Cifras: 989 firmas / 145 factory / 234
proyecto / 610 sin alcance / 21 críticas / 94 tareas (`registro.json` de if-ejecutiva, `origin/dev` `9e817767`); 23
firmas / 19 proyecto / 4 factory (`registro.json` de este repo); 180 RO en `docs/brain/reglas/` de if-ejecutiva; 46 ADR
y 23 RO heredados (`docs/brain/fabrica.md`); 17 fugas de RO-138 y 22 de RO-135 (`.claude/skills/fabrica/referencia.md`).

**Lo que no verificamos y queda como supuesto:** que el reemplazo mecánico `ADR-nnn → DF-nnn` no rompa ninguna
prueba `*.check.mjs` que compare textos literales (hay que correr `test:hooks` en if-ejecutiva); y cuántas de las 145
firmas factory tienen RO vigente (algunas pueden ser lápidas o propuestas): la tabla de equivalencias se arma en el
Paso 1 con `recolectar-senales.mjs firmas`.

---

## 8. Herramientas distintas por proyecto (Supabase o Airtable, con o sin OpenRouter)

> Agregado el 19-nov-2026 a pedido de Sergio: «¿cómo se implementa por cada proyecto nuevo que use otras herramientas?».
> Verificado en `scripts/fabrica/config.mjs` (`POR_DEFECTO`, «clave desconocida»), `.claude/hooks/guardia-comandos.mjs`
> (`configDeGuardia`), `.github/gitleaks.toml`, las 4 skills de proyecto del Radar (279 líneas) y ADR-019 de if-ejecutiva.

### 8.1 Cómo está hoy: la herramienta es del proyecto, y vive en seis lugares

La fábrica no nombra ninguna herramienta (la prueba `portabilidad.check.mjs` lo vigila). Todo lo que sabe de Supabase,
Airtable, n8n o Make está en el proyecto:

| # | Lugar | Qué guarda | Quién lo usa |
|---|---|---|---|
| 1 | `factory.config.json` → `plataformas` | nombre, `hosts_api`, identificador de producción y de pruebas, nombre del gestor de secretos y del servicio de errores | la **guardia** (bloquea comandos que apunten a producción o al gestor de secretos), `portabilidad.check` (palabras del proyecto que no pueden aparecer en la fábrica), `riesgo.mjs` (`reglas_proyecto`) |
| 2 | Las 4 skills de proyecto | cómo se usa la herramienta, qué está prohibido, «qué mira cada agente aquí» | todos los agentes (las cargan por nombre, ADR-032) |
| 3 | Adaptadores del proyecto | workflows que aplican cambios a la herramienta al llegar a `dev`, `qa` y `main` (`supabase-deploy.yml` aquí; `adaptadores.yml` para Airtable y Make en la Ejecutiva, ADR-019) | GitHub Actions; el manifiesto los marca como **deriva** del proyecto |
| 4 | Ambiente de nube | la lista de dominios permitidos (`*.supabase.co`, `deno.land`, `jsr.io`…) | la sesión en la nube |
| 5 | Doppler y `.github/gitleaks.toml` | los nombres de los secretos y la regla que detecta la clave de esa herramienta (`supabase-secret-key`, `make-webhook-url`, `clerk-secret-key`, `doppler-token`) | el hook `doppler-env.mjs` y el job `secretos` del gate |
| 6 | `docs/brain/<tema>.md` | el conocimiento vivo del proyecto sobre la herramienta (`supabase.md`, `ambientes.md`) | los agentes, por el `INDICE.md` |

Con eso, un proyecto con Supabase y otro con Airtable **ya conviven** con los mismos agentes. Lo que no es cómodo es
llenar los seis lugares a mano en cada proyecto nuevo, y hay un límite duro en el primero.

### 8.2 Lo que falta (tres piezas)

1. **Una lista abierta de herramientas en la config.** Hoy `plataformas` tiene cinco casillas fijas (`datos`,
   `automatizacion`, `app`, `secretos`, `errores`) y `config.mjs` rechaza cualquier clave que no esté en
   `POR_DEFECTO` («clave desconocida» = config inválida = la fábrica se detiene). Una herramienta que no es base ni
   orquestador, como OpenRouter o un proveedor de correo, no tiene dónde ir. Propuesta: `herramientas: [{ clave, nombre,
   hosts_api, produccion, pruebas, secretos: [nombres], riesgo: [patrones] }]`; las cinco casillas de hoy siguen
   existiendo (la guardia las necesita) y la guardia, la portabilidad y el riesgo leen además la lista entera. La
   guardia ya tolera claves nuevas en la config (ADR-039); `config.mjs` tendría que aceptar esta lista.
2. **Un catálogo de fichas de plataforma en el repo de la fábrica.** Carpeta `plataformas/<nombre>/` por herramienta
   conocida (Supabase, Airtable, n8n, Make, Vercel, Railway, Doppler, Sentry, Clerk, Supabase Auth, TradingView,
   OpenRouter…), cada una con: la **sección de skill** lista para pegar en la skill de proyecto que corresponda, los
   `hosts_api` y el patrón del identificador de producción, los **dominios de nube**, la **regla de gitleaks**, los
   **nombres de secretos** esperados en Doppler, las **reglas de riesgo** sugeridas y el **workflow adaptador modelo**.
   El instalador (`instalar.mjs --plataformas supabase,n8n,openrouter`) compone `factory.config.json`, las 4 skills,
   `gitleaks.toml` y la lista de dominios a partir de las fichas elegidas; lo que el proyecto agregue encima queda
   marcado como suyo. Las fichas son **de la fábrica**: viajan en el manifiesto, se versionan y las vigila
   `portabilidad.check` al revés (una ficha no puede nombrar a un proyecto).
3. **Un tercer alcance de aprendizaje: `plataforma:<nombre>`.** Con solo «fábrica» y «proyecto», una lección sobre
   Supabase aprendida en el Radar («el `supabase db push` del CI necesita la clave de servicio en el environment, no en
   el repo») quedaría como RO del Radar y el próximo proyecto con Supabase no la vería. Con el tercer alcance, el
   bibliotecario del proyecto la manda al buzón igual que las de fábrica; el bibliotecario de la fábrica la lleva a la
   **ficha de Supabase** (sección de skill, regla de riesgo, regla de gitleaks o adaptador) y llega a todo proyecto que
   use Supabase en la versión siguiente. Regla para clasificar: si la prevención cambia algo que vale para **cualquier
   proyecto que use esa herramienta** (no depende de la Spec ni de los datos de este producto) → `plataforma`; si
   depende de este producto → `proyecto`; si cambia la fábrica → `factory`.

### 8.3 La receta por proyecto nuevo (con las tres piezas hechas)

1. Eliges las fichas (por ejemplo Supabase, n8n, Vercel, Doppler, Sentry, OpenRouter).
2. `instalar.mjs --version vX --plataformas …` deja la fábrica y compone la config, las 4 skills, `gitleaks.toml` y la
   lista de dominios. Falta lo propio: identificadores reales de producción y pruebas, la Spec, las reglas de producto.
3. Creas el ambiente de nube con los dominios que te imprime el instalador y Doppler con los nombres de secretos que te
   imprime (tú pegas los valores).
4. Los adaptadores modelo quedan como workflows del proyecto (deriva en el manifiesto); los ajustas si hace falta.
5. Los mismos cinco pasos tuyos de siempre (environments, ruleset, rutinas, etiqueta del primer issue).

**Herramienta sin ficha** (OpenRouter la primera vez): se escribe la ficha una sola vez como tarea de la fábrica (un
issue en su repo con la etiqueta `fabrica`), y queda para los proyectos siguientes. Mientras no exista, el proyecto la
declara en `herramientas[]` y escribe su sección de skill a mano, como hoy.
**Cambiar de herramienta en un proyecto que ya existe** (de Make a n8n): cambiar la ficha, migrar los datos y los
adaptadores; la fábrica no cambia; las lecciones `plataforma:make` de ese proyecto dejan de aplicar y las de
`plataforma:n8n` llegan solas.

### 8.4 Qué no cambia y cuánto cuesta

No cambian el motor, los agentes, los hooks ni las reglas FA: siguen siendo los mismos para todos los proyectos. La
fábrica sabe **cómo construir**; las fichas saben **cómo se usa cada herramienta**; el proyecto sabe **qué construir**.
Costo: las fichas de Airtable, Make, Clerk, Doppler, Sentry y Railway salen de las skills de la Ejecutiva; las de
Supabase, n8n, Vercel, Deno y TradingView, de las del Radar (ya están escritas: es moverlas y generalizarlas). La lista
abierta en la config y el tercer alcance se suman al Paso 1 y al Paso 2 de §4.

**Lo que decides tú (se suma a §6):** (6) si las fichas viven con la fábrica (recomendado: viajan y se versionan con
ella) o en un repo aparte; (7) si una lección `plataforma` entra sola a la ficha (carril registro) o con tu botón
(recomendado: tu botón, porque una ficha cambia lo que leen los agentes).
