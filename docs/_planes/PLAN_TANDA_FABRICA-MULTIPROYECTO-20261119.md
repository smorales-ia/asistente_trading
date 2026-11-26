# Plan y especificación de tanda · Una fábrica para muchos proyectos, que se mejora sola

- **Fecha:** 19-nov-2026 · **Para:** Sergio · **Estado:** aprobado por Sergio el 20-nov-2026 («Sí, parte»): se lanza
  la sesión de arranque; la mudanza a un repo propio queda para después de las tres tandas (§5 «Después de las tandas»)
- **Sale de:** [ASESORIA_FABRICA-INDEPENDIENTE-20261118](ASESORIA_FABRICA-INDEPENDIENTE-20261118.md) y
  [ASESORIA_DOS-CEREBROS-20261119](ASESORIA_DOS-CEREBROS-20261119.md) (incluida su §8, herramientas por proyecto).
- **Tu autorización (19-nov-2026, en esta conversación):** «te autorizo que la tanda que estás haciendo permita que se
  levante candados para hacer algo y luego los deje como estaban. Es importante, en la medida de lo posible, no dejarme
  hacer nada a mí».
- **Dónde corre:** en `smorales-ia/if-ejecutiva`, que es donde vive la fábrica hoy (leído de `origin/dev`, commit
  `23fbb5d5`, 19-nov-2026). Este documento se copia allá en el PR de arranque.
- **Equipo:** arquitecto de plataformas · experto en la fábrica (director, tandas, candado, bibliotecario) ·
  especialista en Claude Code y la nube · especialista en GitHub Actions · ingeniero de seguridad · operador (tus clics).

---

## 1. Respuesta directa

**Sí se puede, con una condición que encontramos al revisar el código: hoy la fábrica no puede construirse a sí
misma.** Siete candados propios se lo impiden (§2). Todos los cambios a la fábrica hasta ahora los hicieron sesiones de
Claude en ramas `feat/`, `fix/` y `claude/`, nunca la fábrica con su etiqueta. Con tu autorización, la solución es una
**llave**: un archivo que entra a `dev` y `main` con tu merge, levanta esos candados **solo para esta tanda**, y se
borra en el mismo PR que termina el trabajo, de modo que los candados vuelven solos a como estaban.

**Lo que te queda a ti, en total: 5 clics y ningún secreto.** Tres para girar la llave (merge del PR de arranque y su
promoción a `qa` y `main`) y dos al final para poner en uso la fábrica nueva (promoción a `qa` y `main`). Entre medio,
la fábrica trabaja sola en tres tandas encadenadas que parten una detrás de otra sin que hagas nada. Sin GitHub App,
sin rutinas nuevas, sin repos nuevos, sin tokens que pegar.

**Por qué esos 5 clics no se pueden quitar:** el ruleset «proteger dev-qa-main» no deja a ningún agente mergear
(«sin bypass para nadie»), un cambio a hooks es riesgo alto y nunca entra solo, y la nube usa lo que está en `main`.
Esa es la barrera que tú mismo pusiste para que ningún agente se dé permisos. La llave no la rompe: pasa por ella una
vez, con tu mano.

---

## 2. Los siete candados que hoy impiden que la fábrica se construya sola (verificado en el código)

| # | Candado | Dónde está | Qué hace la llave |
|---|---|---|---|
| 1 | Una tanda solo acepta requisitos con ID de la Spec del producto; la Spec de la Ejecutiva no tiene ninguno de la fábrica | `scripts/fabrica/estado.mjs` (`requisitosDeTanda`, `idsDelMapa`) · ADR-049 | Acepta los `FB-nn` de este documento como requisitos de la tanda |
| 2 | El constructor no puede escribir en `.github/**`, `.claude/**`, `scripts/fabrica/**`, `.fabrica/**`, `factory.config.json`, `docs/brain/reglas/**`, ningún `CLAUDE.md` | `.claude/hooks/candado.mjs` (tabla `FIJAS`) | Abre una lista de rutas de la fábrica (§3.2), menos el núcleo |
| 3 | El probador en rojo nunca escribe pruebas de hooks ni de scripts de la fábrica (`*.check.mjs`) y bloquea la tarea si se lo piden | `.claude/agents/probador-rojo.md` §Límites · ADR-032 (decisión del 2-nov-2026) | Se lo permite dentro de las rutas abiertas |
| 4 | Solo una persona enciende la fábrica: una etiqueta puesta por un bot no vale | `scripts/fabrica/issue.mjs` (`esBot`) · ADR-021 | Tu merge de la llave cuenta como la persona: el issue de la tanda lo crea Actions y parte solo |
| 5 | Tras la fase «solo specs» la tanda se detiene hasta que tú quitas la etiqueta de revisión | `scripts/fabrica/frenos.mjs` (`esperaRespuestas`) · ADR-042 | Si ninguna spec quedó BLOQUEADA, sigue; las preguntas van al PR con el supuesto que tomó |
| 6 | El PR de una tanda nace borrador y solo tú lo pasas a «listo» | skill `fabrica` §Tanda · ADR-043 | El PR se abre al final, ya listo |
| 7 | Una tanda es siempre riesgo alto: nunca entra sola a `dev` | `scripts/fabrica/riesgo.mjs` (`contextoTanda`) · `auto-merge.yml` · ADR-043 | Entra sola **solo si** todo está verde (§3.4); si no, te espera |

**Lo que la llave nunca abre** (ni con tu autorización lo recomendamos, y no hace falta):
- **El núcleo:** `.claude/hooks/**`, `.claude/settings.json`, la propia llave, `gate.yml` y `auto-merge.yml`. Motivo
  técnico: los hooks corren desde la carpeta de trabajo de la sesión; si el constructor pudiera editar el candado o la
  guardia, el candado sería lo que él escriba en ese momento. Lo poco del núcleo que este plan necesita cambiar lo hace
  la sesión de arranque (§4), y lo mergeas tú.
- La guardia de comandos (producción, secretos, merges, push a ramas protegidas), la ceguera del auditor, el auditor
  ciego y los revisores, el gate, la promoción a `qa` y `main` con tu clic.

---

## 3. La llave: cómo se levantan los candados y cómo vuelven solos

### 3.1 Qué es

Un archivo `.fabrica/llave.json` que **solo vale leído desde GitHub** (`refs/remotes/origin/<integración>`, igual que la
guardia lee la config, ADR-039), nunca desde la carpeta de trabajo. Una sesión no puede fabricarse una llave: tiene que
haber llegado a `dev` por un PR que mergeaste tú.

```json
{
  "id": "fabrica-multiproyecto-20261119",
  "autorizo": "Sergio · 19-nov-2026 · PLAN_TANDA_FABRICA-MULTIPROYECTO-20261119",
  "vence": "2026-12-19",
  "requisitos": "docs/_planes/PLAN_TANDA_FABRICA-MULTIPROYECTO-20261119.md",
  "tandas": ["A · base portable y cerebro", "B · aprendizaje que vuelve", "C · herramientas, instalar y actualizar"],
  "abre": ["requisitos-fb", "rutas-fabrica", "pruebas-fabrica", "arranque-sin-etiqueta", "sin-pausa-specs", "pr-listo", "auto-merge-si-verde"]
}
```

### 3.2 Qué rutas abre al constructor y al probador (solo en la rama de una tanda de la llave)

`scripts/fabrica/**` · `scripts/brain/**` · `.claude/agents/**` · `.claude/skills/**` (menos las 4 de proyecto) ·
`.fabrica/plantillas/**` · `.fabrica/brain/**` · `.fabrica/*.schema.json` · `.fabrica/README.md` ·
`.fabrica/manifiesto.json` · `.fabrica/desvios.json` · `.fabrica/proyectos.json` · `plataformas/**` ·
`.github/workflows/fabrica-*.yml` y `recolector.yml` ·
`.github/actions/**` · `docs/brain/reglas/**` y `docs/brain/decisiones/**` (solo para dejar lápidas y la línea «→ DF»).
**Cerrado siempre:** el núcleo de §2, `factory.config.json` (los valores del proyecto no cambian; las claves nuevas
las agrega el arranque), la Spec del producto, el código de la app, `.fabrica/aprendizajes/**`.

### 3.3 Cómo vuelven los candados «como estaban» (cinco seguros, ninguno depende de una promesa)

1. **La llave se borra en el PR de la última tanda.** `auto-merge.yml` (que corre desde `main`, no desde el PR) no
   deja entrar el PR de la tanda C si no borra `.fabrica/llave.json`. Mergeado ese PR, en `dev` no hay llave y los
   siete candados rigen de nuevo sin tocar nada.
2. **Vence sola** el 19-dic-2026 aunque nada la borre.
3. **Una prueba del gate** (`llave.check.mjs`): una llave vencida, o con todas sus tandas cerradas, pone rojo
   cualquier PR hasta que se borre.
4. **El núcleo no se tocó:** al cerrar, el director compara las huellas del manifiesto de los archivos del núcleo
   antes y después de las tandas; si alguna cambió, el PR no entra solo y lo dice.
5. **El parte diario** te muestra cada mañana «llave abierta: tanda B en curso · vence el 19-dic» hasta que desaparece.

### 3.4 Cuándo un PR de estas tandas entra solo a `dev`

Solo si se cumple todo: `gate` y `secretos` verdes · auditoría ciega `VEREDICTO: PASA` e `INTEGRACIÓN: PASA` ·
ningún bloque PARCIAL ni bloqueado · el diff no toca el núcleo ni nada fuera de las rutas de §3.2 · (tanda C) borra
la llave. Si falla una sola, el PR queda con la etiqueta `revision-sergio` y el motivo en una línea: ahí decides tú.
Lo que entra a `dev` no rige en la nube hasta que promuevas a `main`: ese sigue siendo tu control.

---

## 4. Arranque (lo hace una sesión de Claude, no la fábrica; es el único PR que toca el núcleo)

Un PR a `dev` de if-ejecutiva, rama `claude/llave-fabrica-multiproyecto`, riesgo alto. Contenido:

| Pieza | Archivos | Para qué |
|---|---|---|
| La llave y su lectura | `.fabrica/llave.json` · `scripts/fabrica/llave.mjs` + `llave.check.mjs` | Lee la llave del remoto, valida `vence` y `abre`, dice qué tanda toca |
| Candado con llave | `.claude/hooks/candado.mjs` + `candado.check.mjs` | Abre las rutas de §3.2 al constructor y al probador solo en la rama de una tanda de la llave; nunca el núcleo; agrega `.fabrica/brain/**` y `plataformas/**` a lo protegido fuera de la llave |
| Requisitos FB | `scripts/fabrica/estado.mjs` + prueba | `idsDelMapa` suma los `FB-nn` del documento que nombra la llave |
| Arranque sin etiqueta | `scripts/fabrica/crear-issues.mjs`, `issue.mjs`, `frenos.mjs` (`nuevas`) + pruebas · `.github/workflows/fabrica-issues.yml` | Actions crea el issue de la tanda que toca (con huella `<!-- llave:<id>:<tanda> -->`); el Reanudador lo empieza aunque lo haya creado un bot, porque la llave lo nombra; la tanda siguiente se crea cuando la anterior entró a `dev` |
| Sin pausa y PR listo | `frenos.mjs` (`bloque`) · skill `fabrica` §Tanda y `pr.md` (sección «Con llave») | Candados 5 y 6 |
| Auto-merge si verde | `.github/workflows/auto-merge.yml` + `scripts/fabrica/llave.mjs juzgar` | Candado 7 con las condiciones de §3.4, calculadas con el script de la base |
| Probador con llave | `.claude/agents/probador-rojo.md` (una línea) | Candado 3 |
| Gate por config | `.github/workflows/gate.yml` | Los pasos salen de `gate.completo` y `gate.liviano` de la config: fuera `next typegen` y la clave ficticia (es del núcleo, por eso va aquí) |
| Guardia lista para herramientas | `.claude/hooks/guardia-comandos.mjs` + prueba | Si la config trae `herramientas[]`, bloquea también sus hosts y bases de producción; si no la trae, nada cambia |
| Material para las fichas | `docs/_planes/fuentes-fichas/radar/**` | Copia de las 4 skills de proyecto, la regla de gitleaks y la lista de dominios del Radar (la sesión en la nube de if-ejecutiva no puede leer el repo del Radar) |
| Este documento | `docs/_planes/PLAN_TANDA_FABRICA-MULTIPROYECTO-20261119.md` | Es la especificación que leen la recepción y el redactor |
| Decisión | `docs/brain/decisiones/ADR-1xx-llave-de-tanda.md` · manifiesto regenerado | Queda escrito qué se autorizó y hasta cuándo |

**Listo cuando:** `pnpm test:hooks` verde con las pruebas nuevas; con la llave puesta en un repo de prueba, el candado
deja escribir `scripts/fabrica/x.mjs` y sigue negando `.claude/hooks/candado.mjs`; sin llave, todo niega como hoy.
**Después de tu merge y tu promoción a `main`:** `fabrica-issues.yml` (cada 3 h) crea el issue de la tanda A y el
Reanudador (cada hora) la empieza. Nadie pone etiquetas.

---

## 5. Especificación: los requisitos `FB-nn`

Regla común a todos: Node puro sin dependencias nuevas; pruebas `*.check.mjs` co-ubicadas, con datos inventados, sin
red; ningún archivo de la fábrica nombra un proyecto, una empresa ni una plataforma concreta (lo vigila
`portabilidad.check.mjs`); todo valor del proyecto sale de `factory.config.json`.

### Tanda A · Base portable y cerebro de la fábrica

| ID | Requisito | Criterios verificables |
|---|---|---|
| **FB-01** | **Proyecto mínimo de prueba.** `scripts/fabrica/proyecto-minimo.mjs` arma en una carpeta temporal un repo de mentira (config propia con otro nombre, otras ramas, otra base, sin app, sin `lib/`) con los archivos del manifiesto, y corre ahí las pruebas | C1: `node scripts/fabrica/proyecto-minimo.mjs probar` sale 0 solo si **todas** las `*.check.mjs` del manifiesto pasan en esa carpeta · C2: corre dentro de `test:hooks` · C3: no escribe fuera de la carpeta temporal |
| **FB-02** | **Pruebas que pasan fuera de casa.** Las 8 pruebas y 15 casos que el Radar tuvo que excluir pasan en el proyecto mínimo | C1: `config.check.mjs` separa «la config es válida y la leen los scripts» de «es igual a la del origen» · C2: `portabilidad.check.mjs` no falla por una excepción cuyo archivo no existe · C3: `riesgo`, `base-vigente`, `bateria`, `issue`, `frenos`, `parte-diario`, `recolectar-senales` y `sembrar-registro` usan fixtures propios, no las tareas, topes ni reglas reales del repo · C4: `capturas.check.mjs` se salta con aviso si el robot no está instalado · C5: FB-01·C1 con cero excluidas y cero omitidas |
| **FB-03** | **Sin rastros del origen.** Scripts y workflows no traen datos de un proyecto | C1: `recolector.yml` y `recolector-sentry.mjs` leen organización y proyecto de variables del repo · C2: `alcance.mjs` toma «qué es pantalla» de la config (`rutas.pantallas`, con el valor de hoy por defecto en la Ejecutiva) · C3: `verificar-brain.mjs` no revisa como «vivo» el mapa generado de la Spec y `spec-mapa.mjs --refs` no revisa archivos de prueba (los dos desvíos del Radar) · C4: la lista de red de `fabrica-motor.yml` sale de la config |
| **FB-04** | **Cerebro de la fábrica.** Carpeta `.fabrica/brain/`: `reglas.md` (FA-nn por tema), `decisiones/DF-nnn-*.md`, `README.md` con la tabla de equivalencias; entra al manifiesto | C1: toda RO de alcance «factory» del libro mayor y toda RO citada por un archivo del manifiesto tiene su FA, con el texto sin nombres de proyecto · C2: cada RO movida deja su lápida «RO-xx · pasó a FA-yy el AAAA-MM-DD» · C3: cada ADR citado por un archivo del manifiesto tiene su DF con el mismo número, y el ADR original gana una línea «→ DF-nnn» · C4: los archivos del manifiesto citan solo FA y DF (cero `RO-` y `ADR-`), salvo los del núcleo (lista `NUCLEO` de `.claude/hooks/llave.mjs`), que quedan como excepción declarada por ruta hasta la sesión de cierre · C5: `referencia.md` trae la tabla corta «FA que todo agente cumple» (≤ 25 líneas) |
| **FB-05** | **El verificador entiende los dos cerebros.** | C1: `brain:check` acepta FA y DF definidas solo en `.fabrica/brain/`; cita a una que no existe = error · C2: una cita `RO-`/`ADR-` dentro de un archivo del manifiesto = error, salvo en los archivos del núcleo (la misma lista `NUCLEO`), que son excepción declarada por ruta hasta la sesión de cierre · C3: la lápida «pasó a FA-yy» cuenta como definida · C4: en el proyecto mínimo, `brain:check` pasa sin ningún ADR ni RO heredado · C5: avisa si un tema de `reglas.md` pasa de 150 líneas |
| **FB-06** | **Una copia nunca edita la fábrica.** | C1: `manifiesto.mjs verificar` falla en el gate si un archivo del manifiesto cambió y no figura en `.fabrica/desvios.json` (ruta → motivo) · C2: el bibliotecario de un proyecto que no es la fábrica no propone cambios a archivos del manifiesto: los manda al buzón (FB-08) |
| INT-1 | Integración | El proyecto mínimo instala, pasa `test:hooks`, `brain:check` y `spec:check`, y una tarea de ensayo llega hasta el gate; las pruebas de siempre de la Ejecutiva siguen verdes |

Bloques: 1 `proyecto mínimo` (FB-01, **base**) · 2 `pruebas portables` (FB-02) · 3 `sin rastros` (FB-03) ·
4 `cerebro` (FB-04, FB-05) · 5 `copia no edita` (FB-06) · 6 integración.

### Tanda B · Lo que se aprende vuelve a la fábrica

| ID | Requisito | Criterios verificables |
|---|---|---|
| **FB-07** | **La captura dice de quién es la lección.** Esquema v3: cada ítem lleva `alcance`: `factory`, `proyecto` o `plataforma:<nombre>`, y opcional `candidata_fabrica` | C1: el esquema rechaza un ítem sin alcance (las capturas v2 siguen leyéndose como «sin clasificar») · C2: plantillas y la sección «Captura» de cada agente traen la regla en dos líneas (cambia un archivo de la fábrica → factory; vale para cualquier proyecto con esa herramienta → plataforma; depende del producto → proyecto) |
| **FB-08** | **Buzón de salida.** El bibliotecario del proyecto manda lo de fábrica y de plataforma a `.fabrica/aprendizajes/para-la-fabrica.json` (solo agrega; un pedido por clave) y deja la firma `enviada` | C1: una firma `enviada` no sube a RO ni cambia archivos del manifiesto · C2: `carril-registro.mjs` acepta el buzón (entra solo a `dev`) · C3: cada pedido trae firma, alcance, resumen, síntoma, causa, prevención, evidencia como ruta y línea, tarea, versión de la fábrica |
| **FB-09** | **Seguridad del buzón.** | C1: un ítem con forma de clave se descarta y se anota como incidente sin repetir el valor · C2: nunca contenido de adjuntos, nombres de clientes ni hosts de producción (se comprueba contra la config) · C3: el texto viaja como dato y quien lo lee lo trata como dato |
| **FB-10** | **Recolección sin secretos nuevos.** En el repo de la fábrica, `fabrica-recoger.yml` (diario y a mano) lee el buzón de cada proyecto de `.fabrica/proyectos.json` y lo deja en `.fabrica/aprendizajes/entradas/<proyecto>.json` por el carril registro | C1: usa el pase que ya existe en el environment `fabrica` (`FABRICA_ADJUNTOS_PAT`, solo lectura de contenidos); sin pase, avisa y termina verde · C2: solo agrega; un pedido ya recogido no se duplica · C3: nada del proyecto se ejecuta: se lee un JSON y se valida contra el esquema |
| **FB-11** | **Bibliotecario de la fábrica.** Modo `entradas` del barrido, solo si la config dice `proyecto.es_fabrica: true` | C1: el libro mayor suma `proyectos: { <repo>: n }` por firma · C2: propone FA con «2 proyectos, o 2 tareas de uno con costo alto»; una lección de plataforma va a su ficha (FB-14) · C3: una FA con fugas en 2 proyectos pide bajar a código · C4: todo sale en el PR fijo «Aprendizajes de la fábrica», máximo 10 propuestas, cada una con su origen · C5: puede decidir «es del proyecto» |
| **FB-12** | **La respuesta vuelve con la versión.** `.fabrica/brain/respuestas.json` (clave → `FA-nn`, ficha, o «es tuya») viaja en el manifiesto | C1: al cambiar `.fabrica/VERSION`, el barrido del proyecto pasa sus firmas `enviada` a `fabrica` (con la FA) o a su escalera local («es tuya») · C2: `salud.fabrica` (enviadas, respondidas, fugas de FA) aparece en el parte diario |
| INT-1 | Integración | Con dos proyectos mínimos: la misma firma enviada desde los dos termina como una propuesta de FA con los dos orígenes, y tras subir la versión las dos firmas quedan cerradas |

Bloques: 1 `captura con alcance` (FB-07, **base**) · 2 `buzón` (FB-08, FB-09) · 3 `recolección` (FB-10) ·
4 `bibliotecario de la fábrica` (FB-11) · 5 `respuesta y salud` (FB-12) · 6 integración.

### Tanda C · Herramientas, instalar y actualizar solo

| ID | Requisito | Criterios verificables |
|---|---|---|
| **FB-13** | **Lista abierta de herramientas.** `factory.config.json` acepta `herramientas[]` (`clave`, `nombre`, `hosts_api`, `produccion`, `pruebas`, `secretos`, `riesgo`) | C1: `config.mjs` la valida y sigue rechazando claves desconocidas · C2: `portabilidad.check` y `riesgo.mjs` leen la lista entera · C3: sin la lista, todo se comporta como hoy |
| **FB-14** | **Fichas de plataforma.** `plataformas/<nombre>/`: `ficha.json` (hosts, patrón del id de producción, dominios de nube, nombres de secretos, reglas de riesgo), `skill.md` (sección lista para la skill de proyecto que corresponda), `gitleaks.toml` (su regla) y `adaptador.yml` (modelo) | C1: fichas iniciales desde las skills de la Ejecutiva (base de datos, orquestador, autenticación, secretos, errores, hosting) y desde `docs/_planes/fuentes-fichas/radar/` · C2: una ficha no nombra un proyecto · C3: una lección `plataforma:<nombre>` aprobada cambia la ficha, no una FA |
| **FB-15** | **Instalador.** `scripts/fabrica/instalar.mjs --desde <carpeta de la fábrica> [--plataformas a,b,c]` | C1: copia los archivos del manifiesto, respeta lo propio (config, 4 skills, brain, `permissions`, `.fabrica/desvios.json`) y regenera el manifiesto · C2: correrlo dos veces no cambia nada · C3: con `--plataformas` compone `herramientas[]`, las secciones de las 4 skills, `gitleaks.toml` e imprime los dominios de nube y los nombres de secretos · C4: `--sin-workflows` deja fuera `.github/workflows/` |
| **FB-16** | **Proyecto nuevo.** `instalar.mjs nuevo --nombre … --repo … --plataformas …` | C1: deja un esqueleto que pasa `test:hooks`, `brain:check` y `spec:check` (config, 4 skills desde fichas, brain mínimo, Spec vacía con capítulos) · C2: escribe `docs/brain/puesta-en-marcha.md` con los pasos del responsable, cada uno con su botón exacto |
| **FB-17** | **Actualización que llega sola.** Acción `.github/actions/actualizar` en el repo de la fábrica y workflow `fabrica-actualizar.yml` en cada proyecto (semanal y a mano) | C1: si hay versión nueva, corre el instalador con `--sin-workflows`, sube la rama `fabrica/actualiza-<versión>` y abre el PR con «Lecciones de esta versión» · C2: usa solo el token del workflow (ningún secreto); lanza el gate con `workflow_dispatch` · C3: sin versión nueva, termina verde sin tocar nada |
| **FB-18** | **Carril «actualización».** El script `scripts/fabrica/carril-actualizacion.mjs <base> <head>` y su prueba, con el mismo contrato que `carril-registro.mjs` (salida JSON `{ ok, motivos, archivos }`) | C1: responde `ok: true` si el cambio **solo** trae archivos del manifiesto cuya huella calza con la versión publicada, más `VERSION`, manifiesto y `respuestas.json` · C2: cualquier otro archivo, o una huella que no calza → `ok: false` con su motivo (riesgo alto, lo decide el responsable). Nota, no criterio: engancharlo en `auto-merge.yml` para que el PR entre solo es del núcleo y lo hace la sesión de cierre |
| INT-1 | Integración | Un proyecto mínimo en versión vieja se actualiza a la nueva con el instalador, conserva su config y sus skills, y pasa sus pruebas; un proyecto nuevo con dos fichas nace verde |

Bloques: 1 `herramientas en la config` (FB-13, **base**) · 2 `fichas` (FB-14) · 3 `instalador y proyecto nuevo`
(FB-15, FB-16) · 4 `actualización sola` (FB-17, FB-18) · 5 integración. Su PR borra la llave.

### Fuera de estas tandas (y por qué)

- **Convertir `gate.yml`, `auto-merge.yml` y `fabrica-cierre.yml` en llamadores de workflows reutilizables:** son los
  jueces (núcleo). Se hace después, con una sesión y tu merge, cuando la actualización sola ya esté probada.
- **Repo propio `smorales-ia/fabrica`:** no hace falta para nada de lo anterior y crearlo antes te daría trabajo
  (rutinas, ambiente, token) sin ninguna ventaja. Va **después** de las tres tandas: ver «Después de las tandas».
- **GitHub App propia:** el diseño ya no la necesita (la recolección usa el pase existente y la actualización, el
  token del workflow).

### Después de las tandas · Mudanza de la fábrica a su repo propio (decidido el 20-nov-2026: después, no antes)

**Pregunta de Sergio:** la fábrica está mezclada con el proyecto de tasaciones (tres interfaces: Ejecutiva, Tasador y
Visador) en el mismo repo; ¿se pueden separar, también de repo, y se hace antes o después de este cambio?
**Respuesta del equipo:** sí se pueden separar, y se hace **después**, porque las tres tandas son lo que las desenreda.

| Por qué después | Detalle |
|---|---|
| Hoy no hay por dónde cortar | Decisiones y reglas de la fábrica y del producto comparten `docs/brain/`; el libro mayor tiene 610 lecciones sin alcance; ocho pruebas de la fábrica dependen de archivos del producto. La tanda A hace ese corte (FB-01 a FB-06) |
| Antes sería el mismo trabajo, a mano | Una sesión tendría que desenredar lo que la tanda A hace sola, con un merge tuyo por paso |
| Un repo nuevo hoy da trabajo y ninguna ventaja | Rutinas, ambiente de nube y token de disparo propios, para una fábrica que llegaría con los mismos desvíos que tuvo el Radar |
| La tanda C la deja casi mecánica | Instalador (FB-15), proyecto nuevo (FB-16) y la clave `repo_fabrica` de la config |

**Qué significa «separada»:** por cómo carga la nube, el repo de tasaciones sigue llevando una **copia instalada** de la
fábrica, igual que el Radar. Lo que se muda es la **fuente**: dónde se mejora, dónde aprende (cerebro, libro mayor de
la fábrica, fichas) y desde dónde se publica cada versión. El proyecto de tasaciones queda como un consumidor más.

**Pasos de la mudanza (una tanda corta o una sesión, a decidir entonces):**
1. Crear `smorales-ia/fabrica` (privado) con `instalar.mjs nuevo` y mover ahí los archivos del manifiesto,
   `.fabrica/brain/`, `plataformas/`, el libro mayor de alcance «factory» y `.fabrica/proyectos.json`.
2. En cada proyecto (tasaciones y Radar): `repo_fabrica` = `smorales-ia/fabrica` y `proyecto.es_fabrica` = `false`;
   el repo nuevo queda con `es_fabrica: true`. `fabrica-recoger.yml` y el bibliotecario de la fábrica corren allá.
3. El repo de tasaciones borra de su `docs/brain/` lo que ya vive como FA y DF (quedan las lápidas) y pasa a
   recibir versiones por `fabrica-actualizar.yml`, como el Radar.

**Lo que te tocará a ti:** crear las dos rutinas del repo nuevo y pegar su token de disparo en el environment
`fabrica` (se muestra una sola vez y solo a ti: es el único secreto de todo el camino), el ruleset y el ajuste de
Access de Actions en el repo nuevo.

**Lo que ganas:** un cambio malo a la fábrica deja de afectar de inmediato a las tareas de tasaciones; las tandas de
la fábrica dejan de reservar archivos y de competir con los pedidos del producto; el Radar y los proyectos nuevos dejan
de depender del repo de un cliente.

**Punto de diseño abierto para ese momento:** en su repo propio los archivos de la fábrica son el producto, así que los
candados de §2 volverían a impedirle construirse. Dos salidas, a decidir con datos de las tres tandas: una llave
permanente y acotada para ese repo (mismo núcleo cerrado), o guardar la fuente en una carpeta aparte de la copia que
corre (la versión instalada construye la siguiente).

---

## 6. Los tres issues (los crea Actions solo; aquí está el texto exacto)

```
Tanda: fábrica multiproyecto A · base portable y cerebro de la fábrica
Requisitos: FB-01, FB-02, FB-03, FB-04, FB-05, FB-06
Orden sugerido: FB-01 primero (sostiene al resto); después FB-02, FB-03, FB-04 con FB-05, FB-06.
Notas: los requisitos y sus criterios están en docs/_planes/PLAN_TANDA_FABRICA-MULTIPROYECTO-20261119.md §5 (tanda con
llave: .fabrica/llave.json). No cambia ninguna regla de producto ni el comportamiento de la fábrica en este repo. Las
decisiones ya tomadas están en §7 del mismo documento: no las preguntes.
```
```
Tanda: fábrica multiproyecto B · lo que se aprende vuelve a la fábrica
Requisitos: FB-07, FB-08, FB-09, FB-10, FB-11, FB-12
Orden sugerido: FB-07 primero; después FB-08 con FB-09, FB-10, FB-11, FB-12.
Notas: igual que la tanda A. Parte cuando la A entró a dev.
```
```
Tanda: fábrica multiproyecto C · herramientas, instalar y actualizar solo
Requisitos: FB-13, FB-14, FB-15, FB-16, FB-17, FB-18
Orden sugerido: FB-13 primero; después FB-14, FB-15 con FB-16, FB-17 con FB-18.
Notas: igual que la tanda A. Parte cuando la B entró a dev. Su PR borra .fabrica/llave.json.
```

---

## 7. Decisiones que este plan ya toma por ti (tu «sí» las aprueba; cambia la que quieras antes)

| # | Decisión | Valor |
|---|---|---|
| 1 | Nombres | Reglas de la fábrica `FA-nn`; decisiones `DF-nnn` con el mismo número que su ADR |
| 2 | Cuándo una lección es regla de la fábrica | Misma firma en 2 proyectos, o 2 tareas de un proyecto con costo alto |
| 3 | Reglas nuevas de la fábrica | Siguen pasando por tu botón (PR «Aprendizajes de la fábrica»); la bitácora entra sola |
| 4 | Lecciones de plataforma | Van a la ficha de la herramienta, también con tu botón |
| 5 | Las 610 lecciones viejas sin clasificar | No se clasifican a mano: se clasifican al volver a ocurrir o se archivan con la regla de olvido |
| 6 | Dónde vive la fábrica | En if-ejecutiva por ahora; `repo_fabrica` en la config permite mudarla después |
| 7 | Cómo viajan las lecciones | La fábrica las recoge de cada proyecto con el pase que ya existe (`FABRICA_ADJUNTOS_PAT`), sin App ni secretos nuevos |
| 8 | Fichas | Viven con la fábrica y se versionan con ella |
| 9 | Tres tandas encadenadas y no una sola | Las ocho tandas hechas en la Ejecutiva traían 2 a 7 requisitos, y la más grande, el Visador, necesitó cuatro seguidas (#565, #676, #728 y #781) |
| 10 | Vencimiento de la llave | 30 días (19-dic-2026) |

La 7 es la única que usa algo tuyo para un fin nuevo: ese pase es un token clásico con permiso `repo` que hoy baja los
adjuntos de los pedidos. Aquí solo lee un archivo JSON de cada proyecto. Si prefieres no reutilizarlo, la alternativa
es una GitHub App propia (un formulario y pegar una clave una vez).

---

## 8. Lo que haces tú, completo

| Cuándo | Qué | Clics |
|---|---|---|
| Ahora | Decir «sí, parte» en esta conversación: lanzo la sesión que arma el PR de arranque en if-ejecutiva | 0 |
| Arranque | Botón **Merge** del PR «Llave de tanda · fábrica multiproyecto» (riesgo alto) | 1 |
| Arranque | Promover `dev → qa → main` como siempre | 2 |
| Tandas A, B y C | Nada. Si un PR queda con `revision-sergio` (algo rojo o un bloque parcial), el comentario trae el motivo en una línea y decides: mergear así o cerrar | 0 si todo sale verde |
| Cierre | Promover `dev → qa → main`: desde ahí la nube usa la fábrica nueva y la llave ya no existe | 2 |
| Una vez, para que los proyectos se actualicen solos | En if-ejecutiva: Settings → Actions → General → Access → «Accessible from repositories owned by the user 'smorales-ia'» → Save. Lo puede hacer Claude en el navegador contigo conectado si lo autorizas | 0 a 3 |
| Radar | El primer PR de actualización lo abre una sesión (trae `fabrica-actualizar.yml`): Merge y promoción. Los siguientes llegan solos y entran solos a `dev` por el carril «actualización» | 3 la primera vez |

Lo que **no** haces: clasificar lecciones, crear issues, poner etiquetas, responder preguntas de specs, pasar PR a
«listo», copiar archivos entre repos, crear rutinas, crear una App, pegar secretos.

---

## 9. Riesgos y vuelta atrás

| Riesgo | Qué lo contiene |
|---|---|
| Un cambio malo a `scripts/fabrica` entra a `dev` y afecta a las tareas de la Ejecutiva que nacen de `dev` | Gate con todas las pruebas de `test:hooks` más el proyecto mínimo; auditor ciego; si algo falla, no entra solo. Vuelta atrás: botón «Revert» del PR (`operacion.md` §Deshacer) |
| La llave queda abierta | Los cinco seguros de §3.3 |
| Una tanda queda PARCIAL | No entra sola: decides tú. La que sigue no parte hasta que la anterior entre |
| Tu cuota de uso | Tres tandas comparten el tope de la cuenta con los pedidos de la Ejecutiva y con la Tanda 1 del Radar. Mientras una tanda corre, las tareas sueltas que tocan sus archivos esperan (ADR-042) |
| Mientras la llave está abierta, otra tarea de la fábrica se aprovecha | La llave abre las rutas solo en la rama de un issue con su huella, creado por Actions |

**Para abortar en cualquier momento:** poner la etiqueta `fabrica-pausa` (un clic) o mergear un PR que borre la llave.

---

## 10. Lo que dice cada experto

- **Experto en la fábrica:** los siete candados existen por buenas razones y ninguno se elimina; se abren para una
  tanda nombrada. Sin llave, la escalera de aprendizaje de la fábrica nunca puede llegar a su último peldaño
  («a código») para lecciones sobre sí misma: hoy el probador bloquea cualquier pedido de un `*.check.mjs`.
- **Ingeniero de seguridad:** acepta la llave con tres condiciones, todas en el diseño: se lee del remoto y no de la
  carpeta de trabajo; el núcleo no se abre nunca; el cierre es estructural (el mismo PR la borra y el juez corre desde
  `main`). Pide que quede escrito que el pase reutilizado solo lee contenidos.
- **Especialista en Claude Code:** la sesión carga agentes y skills desde `main` al arrancar y los hooks desde la rama
  de la tarea; por eso el arranque tiene que llegar a `main` antes de la primera tanda. Nada de este plan depende de
  plugins ni de sesiones con varios repos.
- **Especialista en GitHub Actions:** un PR abierto con el token del workflow no dispara el gate, por eso FB-17 lo
  lanza con `workflow_dispatch` (como ya hace `fabrica-al-dia.yml`); ese token tampoco puede cambiar archivos de
  workflows, por eso el instalador va con `--sin-workflows`.
- **Arquitecto:** tres tandas chicas con dependencia clara valen más que una grande; el proyecto mínimo (FB-01) es la
  pieza que convierte «portable» en algo que se prueba en cada PR.
- **Operador:** cinco clics y ningún secreto es el piso con las reglas que tienes. Bajar de ahí exigiría quitar el
  ruleset o la promoción con tu clic, y no lo recomendamos.

---

## 11. Lo que verificamos y lo que no

**Verificado en `origin/dev` de if-ejecutiva (`23fbb5d5`, 19-nov-2026):** los siete candados de §2 en los archivos
citados; que los cambios a la fábrica entraron por ramas `feat/`, `fix/` y `claude/` (historial de merges) y por
`fabrica/aprendizajes` (carril reglas); que una tanda rechaza requisitos fuera del mapa de la Spec; las ocho tandas
hechas (#189, #565, #644, #676, #728, #781, #828, #835), todas con 2 a 7 requisitos; que `fabrica-issues.yml` crea
issues con el token del workflow cada 3 h; que `FABRICA_ADJUNTOS_PAT` existe como secreto del environment `fabrica`
según `fabrica-adjuntos.yml` y `operacion.md`; que `fabrica-al-dia.yml` lanza el gate con `workflow_dispatch`.

**No verificado (se comprueba en el arranque o en el bloque que lo usa; si falla, el bloque queda parcial y lo dice):**
- Que una acción guardada en un repo privado entregue al proyecto que la llama todos los archivos de ese repo (FB-17).
  La documentación de GitHub dice que el runner recibe acceso de lectura al repo privado con el ajuste de Access.
  Plan B: el instalador baja la versión con el pase de lectura.
- Que el pase existente siga vigente y alcance el repo del Radar (vence al año; GitHub te avisa por correo).
- Que la sesión en la nube pueda subir una rama que cambia `.github/workflows/fabrica-*.yml` (tanda A, FB-03). Si el
  proxy lo rechaza, ese cambio pasa al PR de cierre que hace una sesión.
- Cuánto tarda y cuánta cuota gasta cada tanda: no hay medición para tandas sobre la propia fábrica.

---

## 12. Notas del arranque (agregadas por la sesión que armó el PR de arranque, 20-nov-2026)

> Esta sección no es parte de lo que Sergio aprobó: son hechos del código ya construido que la recepción y el
> redactor necesitan para no escribir specs imposibles. Decisión: [ADR-107](../brain/decisiones/ADR-107-llave-de-tanda.md).
>
> **Cambios a este documento después de la aprobación** (20-nov-2026, pedidos por la sesión autora del plan al revisar
> el PR de arranque, para que ningún bloque quede PARCIAL por un hueco del plan; Sergio los ve en ese PR antes de
> mergear): §3.2 suma `.fabrica/desvios.json` y `.fabrica/proyectos.json`; en §5, FB-04 · C4 y FB-05 · C2 exceptúan los
> archivos del núcleo, y FB-18 pasa a ser el script y su prueba (el enganche en `auto-merge.yml` queda como nota).

**Qué quedó construido (no lo repitas):** la llave y su lectura (`.claude/hooks/llave.mjs` decide permisos;
`scripts/fabrica/llave.mjs` dice qué tanda toca y juzga el auto-merge), el candado con llave, los requisitos de este
documento como válidos para una tanda de la llave, el arranque sin etiqueta, la tanda sin pausa y con PR listo, el
carril de la llave en `auto-merge.yml`, `gate.yml` leyendo sus pasos de `factory.config.json` (`gate.completo`,
`gate.liviano` y la clave nueva `gate.entorno`), la guardia leyendo `herramientas[]`, y dos claves nuevas en
`factory.config.json` que todavía nadie lee: `proyecto.es_fabrica` (aquí `true`) y `repo_fabrica` (aquí este repo).

**Lo que ninguna tanda puede tocar (el candado lo niega y el juez no deja entrar sola a la que lo toque):**
- **El núcleo:** `.claude/hooks/**`, `.claude/settings.json`, `.fabrica/llave.json`, `.github/workflows/gate.yml`,
  `.github/workflows/auto-merge.yml` y, agregado en el arranque, `scripts/fabrica/llave.mjs` con `llave.check.mjs`.
- **Lo que §3.2 no nombra:** `factory.config.json`, `package.json`, cualquier `CLAUDE.md`, la Spec, el código de la
  app, `.fabrica/aprendizajes/**`, `.fabrica/VERSION` y cualquier otro archivo suelto de `.fabrica/` que no sea
  `README.md`, `manifiesto.json`, `desvios.json`, `proyectos.json` o `*.schema.json`. La lista exacta es
  `RUTAS_ABIERTAS` de `.claude/hooks/llave.mjs`.
- **La cabecera de un agente** (el bloque entre los dos `---` de `.claude/agents/*.md`: `hooks`, `tools`, `model`,
  `skills`, `name`, `description`). El candado deja editar el archivo, pero una tanda que cambie esa cabecera, cree un
  agente o borre uno no entra sola: la decide Sergio. Las tandas editan el **cuerpo** de los agentes.

**Qué significa eso para algunos requisitos** (lo que el candado niegue no se rodea: el criterio queda fuera con su
causa en los pendientes del PR y, si sin él el bloque no cierra, el bloque queda PARCIAL):
- **FB-04 · C4 y FB-05 · C2:** los archivos del núcleo están en el manifiesto y citan ADR y RO; una tanda no puede
  reescribirlos. Por eso los dos criterios los exceptúan por ruta (la lista `NUCLEO` de `.claude/hooks/llave.mjs`).
- **FB-06 y FB-10:** `.fabrica/desvios.json` y `.fabrica/proyectos.json` sí se pueden crear y escribir.
- **FB-10 y FB-11:** `proyecto.es_fabrica` y `repo_fabrica` ya están en `factory.config.json` y `config.mjs` los valida.
- **FB-13:** la guardia ya lee `herramientas[]` y es tolerante (lo que no entiende lo salta, sin avisar). El
  validador de `config.mjs` es el que debe exigir la forma que la guardia entiende: `hosts_api` = lista de hosts y
  `produccion` = un identificador o una lista de identificadores de 6 o más caracteres (letras, dígitos, `_` o `-`).
- **Otras claves nuevas de la config** (por ejemplo `rutas.pantallas` de FB-03 o `herramientas[]`): una tanda no puede
  escribir `factory.config.json`; `config.mjs` las acepta y les da su valor por defecto (el de hoy), y eso basta una vez
  que FB-02 · C1 separa «la config es válida» de «el archivo es idéntico a los valores por defecto» en `config.check.mjs`.
- **FB-18:** el requisito es `carril-actualizacion.mjs` y su prueba.
- **Pruebas nuevas:** `test:hooks` corre `scripts/fabrica/*.check.mjs` (y los otros tres patrones de `package.json`,
  que una tanda no puede cambiar). Una prueba en otra carpeta no correría en el gate: van en `scripts/fabrica/`.
- **FB-17 · C2:** el gate ya se puede lanzar con `workflow_dispatch` (lo usa `fabrica-al-dia.yml`).

**Para la última tanda (C):** su director borra `.fabrica/llave.json` en un commit aparte, después de la auditoría
(skill `fabrica` §Con llave). Los agentes nunca tocan ese archivo.

**Para la sesión de cierre** (después de las tres tandas; es núcleo, lo hace una sesión y lo mergea Sergio):
1. Reemplazar las citas ADR y RO por DF y FA dentro de los archivos del núcleo, y quitar entonces su excepción de
   FB-04 · C4 y FB-05 · C2.
2. Enganchar `scripts/fabrica/carril-actualizacion.mjs` en `auto-merge.yml` (el carril «actualización» de FB-18), para
   que el PR de una versión nueva de la fábrica entre solo a `dev`.
