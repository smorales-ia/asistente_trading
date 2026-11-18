# Fábrica · referencia común (archivos, severidad, riesgo, etiquetas)

Lo que citan todos los agentes de la factory (léela con Read: los agentes no cargan la skill `fabrica`). El
procedimiento del director está en [SKILL.md](SKILL.md). Contrato de origen: ADR-007 · aprendizaje: ADR-012 · gate: ADR-014.

## Valores del proyecto y skills de proyecto (ADR-028 · ADR-032)
- **Valores** (repo, ramas, scope, etiquetas, responsable, frenos): `factory.config.json` en la raíz; léelo con
  Read (el director, con `node scripts/fabrica/config.mjs ver`). En estos textos van entre `<…>`:
  `<repo>` = `repo.github` · `<integración>` = `repo.rama_integracion` · `<producción>` = `repo.rama_produccion` ·
  `<prefijo>` = `repo.prefijos_tarea[0]` · `<registro>` / `<reglas>` = `repo.ramas_bibliotecario.registro` / `.reglas` ·
  `<scope>` = el `scope` de la interfaz en `interfaces` (si no hay, `commits.scope_por_defecto`) ·
  `<responsable>` = `proyecto.responsable` · etiquetas en `etiquetas` (`disparo`, `pausa`, `revision`, `riesgo`…).
  En un comando escribes el **valor literal** que leíste, nunca una variable (guardia de comandos, ADR-008).
- **Lo propio del proyecto** (producto, base de datos, orquestador, stack, mensajes, paleta) está en las 4 skills
  de proyecto de nombre fijo: `reglas-proyecto`, `plataforma-datos`, `plataforma-automatizacion` y `stack-app`.
  Cada agente las carga en su frontmatter; si chocan con la spec de la tarea, gana la skill y lo reportas.
- **El diff de la tarea**, para todos: `git fetch origin <integración>` y `git diff origin/<integración>...HEAD`,
  nunca contra `<producción>` (es el destino del PR). En el PC del responsable `git` no está en el PATH: se llama
  por la ruta de `docs/brain/ambientes.md` §Esta máquina (solo pasa en un ensayo #9001; la factory corre en la nube).

## Carpeta de una tarea: `.fabrica/tareas/<id>/` (`<id>` = número del issue)
| Archivo | Lo escribe | Formato (plantilla en `.fabrica/plantillas/`) |
|---|---|---|
| `estado.json` | solo el director, con `scripts/fabrica/estado.mjs` | `{ id, titulo, rama, etapa, vueltas, riesgo, bloqueo, espera, historial[{ etapa, resultado, fecha }] }` (`espera` = `{ motivo, desde, ultima }` o `null`, ADR-020); en una tanda, además `tanda` (§Tanda) |
| `issue.md` | `scripts/fabrica/issue.mjs escribir` (AM8; el director no lo lee) | cabecera «DATOS DEL PEDIDO», etiquetas, quién puso la etiqueta de disparo y el cuerpo literal cercado |
| `00-recepcion.md` + `contexto.md` | `recepcion` | interfaz, tipo, requisitos, archivos probables; contexto = solo punteros |
| `01-spec.md` | `redactor-spec` | skill `spec-factory`: alcance SÍ/NO, archivos, criterios C1..Cn |
| `02-pruebas.md` | `probador-rojo` | tabla Cn → test → falla con; lista «Candado» |
| `03-construccion.md` | `constructor` | vuelta, archivos, Cn → test, pendientes atendidos |
| `04-gate.json` | `probador-gate` | `{ "ok", "sha", "pasos": [{ "nombre", "ok", "resumen" }], "fecha" }` (`sha` = commit probado, #409) |
| `05-rev-<revisor>.json` | cada revisor (`seguridad`, `codigo`, `ux`, `ui`) | `{ "revisor", "veredicto", "hallazgos": [{ "severidad", "archivo", "linea", "detalle", "sugerencia" }] }` |
| `06-aprobacion.json` | `aprobador` | `{ "decision": "listo"\|"otra_vuelta"\|"bloqueado", "vuelta", "pendientes": [...], "descartes": [{ "origen", "hallazgo", "razon" }] }` |
| `07-riesgo.json` | `revisor-riesgo` | `{ "nivel", "motivos", "auto_merge", "script" }` |
| `08-auditoria.md` | `auditor-ciego` (de la carpeta solo lee `01-spec.md` y lo suyo, `08-*` y `aprendizajes/08-*`) | primera línea `VEREDICTO: PASA` o `VEREDICTO: FALLA` |
| `aprendizajes/<NN>-<agente>[-vueltaK].json` | cada agente al terminar | schema `.fabrica/aprendizajes.schema.json` |
| `01-spec-<RF>.md` · tanda.md · `bloques/<k>/` | solo en una tanda (§Tanda): `redactor-spec` · el estado · el estado | spec de una RF · resumen de la tanda · informes 02–06 de un bloque cerrado |

- **Vueltas:** K = número de la vuelta de construcción: 1 la primera, 2 y 3 las que pide el aprobador.
  No hay 4.ª: se bloquea. `06-aprobacion.json` lleva en `vuelta` la K que evaluó. Los informes 03–06 se
  sobrescriben en cada vuelta (la historia queda en los commits); las capturas llevan `-vueltaK`.
- **Declarar un bloqueo** en un informe `.md`: una línea que empieza con `BLOQUEADO: <causa>` (o
  `Estado: BLOQUEADO — <causa>`), en mayúsculas. El estado lo detecta y no deja avanzar.
- Ninguno de estos archivos contiene secretos ni datos personales reales.

## Tanda (pedido grande · [ADR-041](../../../docs/brain/decisiones/ADR-041-modo-tanda.md))
Si el prompt dice `modo tanda`, la tarea trae muchas RF en un solo PR: primero una fase «solo specs» y después la
construcción por bloques (skill `fabrica` §Tanda). Lo que cambia para cada agente:
- **recepcion:** `00-recepcion.md` lleva además esta sección (el estado la lee y la valida):

  ```
  ## Bloques de la tanda
  | k | Bloque | RF | Base |
  |---|---|---|---|
  | 1 | acceso y rol | RF-xx | sí |
  | 2 | lista | RF-yy, RF-zz | no |
  ```
  Una fila por bloque, numeradas 1, 2, 3… en el orden en que se construyen: por dependencia, primero lo que sostiene
  al resto (acceso y rol → lista → detalle → acciones → documentos y avisos). Cada RF del pedido va en un solo bloque
  (una o pocas por bloque; nombre de ≤ 60 caracteres). «Base» = `sí` solo si sin ese bloque no se puede probar el resto
  (acceso, navegación); los demás, `no`. «Todas las RF de §x» = las RF vigentes de esa sección del mapa de la Spec (sin
  las retiradas). Una RF que la Spec no tiene no entra a la tabla: va a «Dudas»; si así la tabla queda solo con el
  bloque de integración, la primera línea es `BLOQUEADO: la tanda no trae requisitos de la Spec — escribe en el issue los
  RF-xx o RN-xx que pides (una mejora sin RF va como tarea suelta)` (el estado rechaza igual una tanda así, o con un ID
  que el mapa no tiene · [ADR-049](../../../docs/brain/decisiones/ADR-049-tanda-sin-requisitos-y-senal.md)). «Requisitos» y «Archivos probables»
  cubren toda la tanda. La **última fila** es siempre el bloque de integración, `| <n> | integración | INT-1 | no |`:
  no es una RF de la Spec, junta y prueba lo que los demás construyeron por separado ([ADR-043](../../../docs/brain/decisiones/ADR-043-cierre-de-una-tanda.md)).
- **redactor-spec** (prompt `· solo <RF>`): escribe `01-spec-<RF>.md` (plantilla `01-spec.md`) solo para esa RF, con
  su §4 «Archivos a tocar». Si la Spec no la cubre o pide decidir producto: `BLOQUEADO: …` en la primera línea; en una
  tanda eso no frena a las demás RF, es una duda para `<responsable>`. Las preguntas que no bloquean van en §7 (el
  estado las junta en tanda.md). Con `· solo INT-1` (el director lo lanza al final, cuando ya están las
  demás: las lee) escribe `<T>/01-spec-INT-1.md`, la spec de integración (skill `spec-factory` §Tanda).
  Con `· respuestas: issue.md` (tras la fase specs, [ADR-047](../../../docs/brain/decisiones/ADR-047-respuestas-espera-y-avisos.md))
  **reescribe la spec entera**: cada respuesta de `<responsable>` en el issue (sección «Respuestas») **manda** sobre el
  supuesto o el criterio que la spec traía, aunque su pregunta dijera «Bloquea: no» (skill `spec-factory` §Respuestas).
- **auditor-ciego** (modo tanda): sigue sin leer `issue.md` (su ceguera no cambia); las respuestas le llegan dentro de
  las specs rehechas, cada criterio con su `**Respuesta:**`. Un criterio con esa cita que el código no cumple es FAIL.
- **Etapas 2–6** (prompt `· bloque <k>/<n>`): la spec es `01-spec.md`, compuesta por el estado con las specs de las RF
  del bloque (con varias RF, un criterio se cita con su RF: «RF-xx · C1»). Se trabaja **solo** ese bloque. Los informes
  02–06 son los de siempre: los de bloques anteriores están en `bloques/<k>/` y no se tocan, igual que sus tests.
- **Capturas:** con el bloque o la RF en el nombre, para no pisar otra: `aprendizajes/<NN>-<agente>-bloque<k>[-vueltaK].json`
  y, en la fase specs, `aprendizajes/01-redactor-spec-<RF>.json`.
- **aprobador:** 3 vueltas por bloque. `bloqueado` deja el bloque PARCIAL con su causa y la tanda sigue; si el bloque
  es base, la detiene. Riesgo y auditoría van una sola vez, sobre toda la tanda.
- **`estado.json` → `tanda`:** `{ fase: specs|construccion|integracion|cerrada, rfs[], bloque_actual, bloques[{ k,
  nombre, rfs[], base, etapa, resultado: null|listo|parcial|bloqueado, vueltas, causa, commit, archivos[] }] }`. Sin
  `tanda`, la tarea es la de siempre.

## Carril de la tarea (AM7 · [ADR-023](../../../docs/brain/decisiones/ADR-023-carril-corto.md))
`node scripts/fabrica/alcance.mjs ver <id>` lo calcula con la tabla «Archivos a tocar» de `01-spec.md` y lo
que la rama ya cambió; `estado.mjs` lo recalcula en cada etapa y rechaza lo que el carril no permite.
| Carril | Cuándo | Qué cambia |
|---|---|---|
| `sin-codigo` | solo archivos `.md` | sin `probador-rojo` ni `02-pruebas.md` (`pruebas omitida`); gate liviano (`gate.liviano` de la config); revisores seguridad y código; spec y constructor con Sonnet; el auditor no repite la suite |
| `sin-ui` | código sin pantalla (qué es pantalla: skill `stack-app`) | sin `revisor-ui`; sin `revisor-ux` si además no toca la capa de servidor |
| `completo` | todo lo demás, o una fila de §4 sin ruta exacta | las 9 etapas y los 4 revisores |

Criterios estándar de toda spec (los mide `alcance.mjs verificar <id>`, que usa el auditor): CE1 solo
archivos de §4 + la carpeta de la tarea · CE2 sin secretos en las líneas agregadas · CE3 `brain:check` sin errores ·
CE4 (solo si el diff toca `rutas.plantillas_produccion`) cada plantilla parte de la versión **vigente** en
`<integración>` y no borra imágenes, `cid:`, `src`, `href` ni variables que la spec no nombre
(`scripts/fabrica/base-vigente.mjs`, F12 · [ADR-066](../../../docs/brain/decisiones/ADR-066-fabrica-parte-de-lo-vigente.md)). Sus avisos («la copia
puede estar atrasada respecto de producción») van a «Pendientes» del PR: la factory no lee producción (RO-30).

## Candado por agente (AM8 · [ADR-024](../../../docs/brain/decisiones/ADR-024-pedido-como-dato.md))
Cada agente de la factory lleva en su frontmatter `candado.mjs --siempre --agente <nombre>`: solo escribe sus
informes (`<T>/<NN>-…`) y su captura (`<T>/aprendizajes/<NN>-<agente>…`); `probador-rojo`, además, tests de la
app; fuera del repo (temporales), libre. El constructor sigue con su candado de siempre (tests de la etapa 2 y
rutas fijas: la tabla `FIJAS` de `.claude/hooks/candado.mjs`). Ningún agente toca `.claude/`, `.github/` ni los
tests de hooks o scripts de la factory (`*.check.mjs`): una tarea que lo pida queda `BLOQUEADO` para el responsable.
Todo archivo (test, código, informe) se escribe con Write o Edit, nunca con un heredoc de Bash: el candado lee un `//` o un `/**` del texto como ruta y el guardia bloquea el texto que nombra secretos ([RO-135](../../../docs/brain/reglas/comandos.md); 22 fugas al 10-nov-2026).
Antes del primer vitest, `pnpm test`, `pnpm typecheck` o build en la nube: `test -d node_modules || pnpm install --frozen-lockfile`; «vitest: not found» no es un rojo ([RO-138](../../../docs/brain/reglas/comandos.md); 17 fugas al 10-nov-2026, del probador-rojo y del auditor).

## Dónde se compila
Solo en la nube: la factory no lleva issues reales desde el PC del responsable ([ADR-022](../../../docs/brain/decisiones/ADR-022-factory-solo-en-la-nube.md);
el modo «desde el PC» con `· CI en <ruta>` se retiró el 31-oct-2026). En un ensayo local (#9001) no se
compila (RO-46): lo de Node puro (`node --test`, `verificar-brain.mjs`) sí corre; lo que compila o prueba
vitest queda `NO VERIFICABLE` y el gate o el veredicto lo dicen.

## Escala de severidad (revisores y aprobador)
| Severidad | Cuándo |
|---|---|
| `alta` | rompe algo innegociable de `CLAUDE.md`, de una skill de proyecto o de un ADR; un Cn no se cumple; riesgo de seguridad, de secretos o de datos de producción; toca tests del candado |
| `media` | viola una RO citada; duplica algo que ya existe; error sin manejar; mensaje que no es el canónico; deuda que el próximo cambio pagará |
| `baja` | nombre, comentario, estilo, mejora opcional |

Veredicto del revisor: `bloqueante` = no se arregla sin una decisión de producto o rompe lo innegociable
de forma grave · `cambios` = al menos un hallazgo `alta` o `media` · `aprobado` = solo `baja` o ninguno.
El aprobador decide `otra_vuelta` si queda algún `alta` abierto, algún `media` sin atender ni descartar con razón,
o el gate está rojo; `bloqueado` si algo pide decidir producto o la vuelta 3 no cerró los pendientes. Una `media`
se puede dejar pasar solo con razón escrita en `descartes` (fuera de alcance, ya existía en la rama de integración);
una `alta`, solo si es falsa (el código lo prueba), también en `descartes` (decisión del responsable, 2-nov-2026).

## Contrato de riesgo (`scripts/fabrica/riesgo.mjs`; el nivel es el máximo de todos los archivos)
- **alto** (nunca auto-merge, etiqueta de revisión): `.github/**`, `.claude/**`, `scripts/fabrica/**`,
  `scripts/brain/**`, `next.config.*`, `package.json`, `pnpm-lock.yaml`, `middleware.ts`, `vercel.json`,
  `.gitignore`, `docs/_md/**`, `docs/brain/reglas/**`, `docs/brain/decisiones/**`, cualquier `CLAUDE.md`, `.env*`,
  `docs/brain/pruebas/**`, `docs/brain/INDICE.md`, `.fabrica/metricas/**` y `factory.config.json`.
- **medio** (auto-merge a la rama de integración permitido, igual que bajo, desde [ADR-057](../../../docs/brain/decisiones/ADR-057-fabrica-sin-trabas-hacia-dev.md)):
  la capa de servidor (`app/api/**`), borrar archivos, más de `frenos.limite_lineas_riesgo` líneas cambiadas, y el
  índice de adjuntos en rodaje (DD5, [ADR-063](../../../docs/brain/decisiones/ADR-063-pedidos-llegan-solos-a-dev.md)).
  Las líneas son solo de código: los tests (`*.test.*`, `*.spec.*`, `*.check.mjs`) van aparte en `lineas_tests` y los
  informes de `.fabrica/tareas/` en `lineas_fabrica`, y ninguno cuenta para el límite; un test junto a un Route Handler
  (`route.test.ts`) no es Route Handler (#410). Un test en una ruta alta (`scripts/fabrica/**`, `.claude/**`…) sigue alto.
  También es medio un archivo del cambio, fuera de `.fabrica/tareas/`, que cambió entre el `sha` de `04-gate.json` y el
  final del PR (el gate no lo probó así), o un `sha` que no se puede comprobar; un gate sin `sha` no se mira (#409).
- **Del proyecto:** `riesgo.reglas_proyecto` de `factory.config.json` (solo alto o medio; el script las suma) y
  el juicio de cada skill de proyecto («Qué mira cada agente aquí»).
- **bajo** (auto-merge a la rama de integración permitido): todo lo demás (componentes, lib pura, tests, docs no listados).
- El auto-merge lo activa el workflow de GitHub solo con riesgo efectivo bajo o medio, PR de la factory (rama con
  un prefijo de `repo.prefijos_tarea` y `.fabrica/tareas/<id>/estado.json`), base `<integración>`, `08-auditoria.md`
  en PASA y vigente, sin la etiqueta de revisión, y `gate` y `secretos` en verde. **Alto, siempre el responsable.**
  Nadie de la factory mergea. `<integración>` sin autorización del responsable; las ramas de promoción con su OK en
  el último paso (ADR-016).
- **Nivel efectivo** (ADR-057): el MAYOR entre el del script (de la rama base) y el `nivel` de `07-riesgo.json` del
  revisor-riesgo; si el archivo falta o no se lee, el del script. Nunca baja: el juicio solo sube.
- **Auditoría vigente** (`scripts/fabrica/auditoria-vigente.mjs`, ADR-057): un commit de código posterior la deja
  vieja; una mezcla de `<integración>` posterior que git rehace igual (sin conflicto ni nada a mano) no la envejece.
  Un conflicto resuelto a mano o una mezcla de más de dos ramas, sí.

## Frenos ([ADR-020](../../../docs/brain/decisiones/ADR-020-frenos-de-la-factory.md), `scripts/fabrica/frenos.mjs`)
- **Avance en GitHub:** commit y push tras cada etapa; la rama remota es el registro de la tarea.
- **Tope:** `frenos.tope_pr` PR **activos** de la factory hacia `<integración>`: los que van a entrar solos (sin el
  bibliotecario). Los que esperan a una persona —con la etiqueta de revisión, `[BLOQUEADO]`, con `etiquetas.conflicto`,
  o listos hace 1 h sin auto-merge; sin `gh`, las cerradas que no entran en 2 h— cuentan aparte contra
  `frenos.tope_revision` ([ADR-063](../../../docs/brain/decisiones/ADR-063-pedidos-llegan-solos-a-dev.md) ·
  [ADR-067](../../../docs/brain/decisiones/ADR-067-cola-de-pedidos-sin-trabas.md)). Sin cupo en cualquiera de las dos → tarea en espera.
- **Reserva:** archivos de la tabla «Archivos a tocar» de `01-spec.md` + los que la rama cambió frente a
  `<integración>`. Si dos tareas comparten uno, gana el issue más bajo; la otra espera. Se libera al llegar a
  `<integración>`, al cerrarse su PR o al bloquearse la tarea (una bloqueada no reserva, ADR-067). Salida de
  `frenos.mjs`: 0 = sigue · 3 = espera.
- **Un solo motor a la vez** ([ADR-060](../../../docs/brain/decisiones/ADR-060-motor-de-respaldo-entre-cuentas.md)):
  la etiqueta interruptor del repo (`motores.etiqueta_respaldo`) dice si manda el motor principal (rutinas de la
  nube) o el de respaldo (GitHub Actions, `FABRICA_MOTOR=respaldo`). `node scripts/fabrica/turno.mjs`: 0 = me
  toca · 3 = no me toca o no se pudo leer. El historial de `estado.json` anota `motor: respaldo` en los pasos del respaldo.

## Etiquetas y ramas
- Rama `<prefijo>/<id>-<slug>` desde `<integración>` actualizada (o la de la sesión en la nube, con otro prefijo de
  `repo.prefijos_tarea`, p. ej. `<prefijo>/<nombre-al-azar>`). PR siempre a `<integración>`.
- Una rama de otro prefijo de `repo.prefijos_tarea` que no sea `<prefijo>/<id>-<slug>` es de la fábrica solo si trae `.fabrica/tareas/<id>/estado.json` con `rama`
  igual a la propia rama: así la reconocen `auto-merge.yml`, `fabrica-cierre.yml` (aviso, etiqueta y borrado al cerrar
  el PR), `disparo.mjs` (no abre otra sesión si está viva) y `avance.mjs` (aviso «Lo que entendí»); el número del issue
  sale de ese `id` ([ADR-075](../../../docs/brain/decisiones/ADR-075-fabrica-reconoce-ramas-claude.md)). Por eso el
  `estado.json` siempre lleva la rama real, y el trabajo que no es de la fábrica nunca usa `<prefijo>/<N>-…` con un
  prefijo de `repo.prefijos_tarea`.
- La de disparo (`etiquetas.disparo`) y las de riesgo (`etiquetas.riesgo`) las pone el workflow · la de revisión
  (`etiquetas.revision`) el director si el riesgo es alto, la auditoría FALLA o la tarea quedó bloqueada.
- `etiquetas.conflicto` y `etiquetas.actualizar_rama` las maneja `fabrica-al-dia.yml` (F9 · F10 · F14 ·
  [ADR-066](../../../docs/brain/decisiones/ADR-066-fabrica-parte-de-lo-vigente.md)): marca el PR que choca con `<integración>` (sin
  conflicto no corre el gate) y, con la de actualizar (la pone `<responsable>`, sirve también en un borrador), mezcla
  `<integración>` con «update-branch» y relanza el gate. Sola, solo actualiza PR de tareas en etapa `cerrada`. Ninguna
  sesión las pone.
- La interruptor (`motores.etiqueta_respaldo`) la ponen o la borran solo `<responsable>` o el vigía
  (`fabrica-vigia.yml`); ninguna sesión la toca.
