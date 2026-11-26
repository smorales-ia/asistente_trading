# Asesoría · ¿Una fábrica independiente o una copia por proyecto?

- **Fecha:** 18-nov-2026 · **Para:** Sergio · **Estado:** propuesta, sin decidir (tú decides qué hacer con esto)
- **Pregunta:** «¿Cada vez que tenga que hacer un proyecto nuevo debo copiar la fábrica? Si es sí, no me sirve: busco una
  fábrica independiente y varios proyectos que le envíen trabajo».
- **Qué leímos:** la fábrica 1.0.0 instalada en este repo (`docs/brain/fabrica.md`, `.fabrica/manifiesto.json`,
  `factory.config.json`, `scripts/producto/test-hooks.mjs`, los workflows `gate`, `fabrica-disparo`, `auto-merge` y
  `fabrica-cierre`, la skill `fabrica` y sus agentes, `docs/brain/rutinas-fabrica.md`) y, en `smorales-ia/if-ejecutiva`
  (`origin/dev` del 18-nov-2026, commit `9e817767`, exportado a una carpeta temporal sin tocar tu copia), los ADR-007, 021,
  028, 031, 032, 039, 060, 062 y 092, el anexo de inventario del ADR-028, `rutinas-fabrica.md` y `operacion.md`. Además,
  la documentación oficial de Claude Code y de GitHub, leída hoy (§6).
- **Equipo:** arquitecto de plataformas de desarrollo · especialista en GitHub Actions y GitHub Apps · especialista en
  Claude Code y claude.ai/code · ingeniero de seguridad y secretos · operador (costo y mantenimiento para una persona).

---

## 1. Respuesta directa

**Hoy sí: cada proyecto tiene que llevar su copia de la fábrica**, porque la sesión de Claude en la nube solo carga los
agentes, hooks y skills que están dentro del repo donde trabaja, y no instala plugins ni lee otro repo.
**Pero «copia» no tiene que ser «copiar a mano»:** la fábrica puede vivir en un repo propio, con versión, y empujar ella
misma sus actualizaciones a cada proyecto con un PR automático. Eso te da la fábrica independiente que buscas, sin
pelear con los límites de la nube ni mezclar los secretos de un proyecto con los de otro.

---

## 2. Cómo funciona hoy (para entender las alternativas)

```
 Sergio pone la etiqueta `fabrica` a un issue del repo del proyecto
        │
        ▼
 fabrica-disparo.yml (GitHub Actions, corre desde `main` del proyecto)
   lee FABRICA_FIRE_URL / FABRICA_FIRE_TOKEN del environment `fabrica` del repo
        │  POST a la rutina «Fábrica» de claude.ai/code (una rutina por repo y por cuenta)
        ▼
 Sesión en la nube · arranca desde `main` del repo del proyecto · ambiente de nube con DOPPLER_TOKEN (dev)
   carga .claude/ del repo: 17 agentes, 14 hooks, skill `fabrica`, 4 skills de proyecto, factory.config.json
   la guardia lee factory.config.json de origin/dev (nunca del árbol de trabajo)
   abre el PR a `dev` con `gh api` (solo REST: el proxy rechaza GraphQL)
        │
        ▼
 auto-merge.yml y fabrica-cierre.yml (pull_request_target: corren desde `main` del proyecto, leen la config de la base)
 gate.yml (typecheck, lint, test, test:hooks, deno:check, brain:check, spec:check, portabilidad:check, build)
        │
        ▼
 Bibliotecario (en la sesión): capturas → libro mayor .fabrica/aprendizajes/registro.json → RO en docs/brain/reglas
   y ADR en docs/brain/decisiones · todo dentro del mismo repo del proyecto
```

Lo que viaja de un proyecto a otro (ADR-028 · ADR-039 de if-ejecutiva): los **162 archivos** del manifiesto. Lo que es
propio de cada proyecto: `factory.config.json`, las 4 skills de nombre fijo, `docs/brain/` y los permisos de
`.claude/settings.json`. Cómo se actualiza (RO-150): volver a copiar el manifiesto desde `origin/dev` de if-ejecutiva,
reaplicar los desvíos y regenerar el manifiesto.

**Lo que la instalación del 17-nov mostró** (`docs/brain/fabrica.md`): la fábrica 1.0.0 no es portable del todo. Ocho
archivos de prueba y quince casos sueltos están amarrados a if-ejecutiva (su config por defecto, su carpeta `lib/`, sus
topes, sus tareas reales #27/#37/#74, sus 127 RO); `gate.yml` traía pasos de una app Next concreta; los agentes y skills
citan **46 ADR y 23 RO** que viven solo en if-ejecutiva y hubo que heredarlos como resúmenes; `verificar-brain.mjs` y
`spec-mapa.mjs` necesitaron desvíos locales. **Esto hay que arreglarlo en if-ejecutiva sea cual sea la alternativa que
elijas**: una fábrica que no pasa sus propias pruebas en otro repo no es independiente, viva donde viva.

---

## 3. Cuadro comparativo

| | **A · Copia por proyecto con manifiesto** (hoy) | **B · Fábrica como plugin de Claude Code + workflows reutilizables + GitHub App** | **C · Una fábrica central que recibe issues de varios repos** | **D · Híbrido: repo propio de la fábrica, copia instalada y actualizada por un bot, workflows reutilizables** |
|---|---|---|---|---|
| **Qué lleva cada proyecto** | Los 162 archivos de la fábrica + lo propio (config, 4 skills, brain) | Solo `factory.config.json`, 4 skills, brain, y una línea que instala el plugin | Solo `factory.config.json`, 4 skills, brain; ni agentes ni hooks | Una copia **instalada** de la fábrica (misma lista del manifiesto, con `.fabrica/VERSION`) + lo propio; los workflows quedan como «llamadores» de 10 líneas |
| **¿Funciona con la nube de claude.ai/code hoy?** | **Sí** (es lo que corre en if-ejecutiva) | **No**: la sesión en la nube no instala los plugins que el repo declara en `.claude/settings.json` ni los marketplaces (doc de Claude Code, 18-nov-2026, §6.1) | **A medias**: una tarea programada sí puede tener varios repos y clonarlos todos, pero la doc describe la carga de hooks, agentes y `settings.json` para sesiones de **un solo repo**; con dos repos no lo dice. Sin la guardia, el candado y la ceguera, la fábrica pierde sus barreras | **Sí**: la sesión sigue trabajando dentro del repo del proyecto, con sus hooks |
| **Cómo se actualiza la fábrica** | A mano: exportar `origin/dev` de if-ejecutiva, copiar, reaplicar desvíos, regenerar manifiesto, PR (RO-150) | `claude plugin update` por máquina; en la nube no aplica | Se actualiza una sola vez, en el repo central | Al publicar una versión en el repo de la fábrica, un workflow abre **un PR de actualización en cada proyecto** con un token de GitHub App; el gate de cada proyecto lo prueba; tú mergeas (o auto-merge si riesgo bajo) |
| **Cómo viajan los secretos** | Por proyecto: environment `fabrica` (URL y token de la rutina), ambiente de nube con el `DOPPLER_TOKEN` de **ese** proyecto, GitHub App «Claude» instalada en ese repo | Igual que A | **Cruzados**: una sola rutina y un solo ambiente de nube tendrían el token de disparo y los Doppler de **todos** los proyectos; un issue malicioso del proyecto 1 trabaja en una sesión que ve los secretos del proyecto 2 | Igual que A: nada se cruza. El bot de actualización usa una App propia con permiso solo de contenido y PR, instalada repo por repo |
| **Cómo aprende (bibliotecario)** | Por proyecto, en su `docs/brain/`; lo que es de la fábrica no vuelve al origen (hoy nadie lo lleva) | Igual que A | Un solo brain para todo: mezcla reglas del Radar con las de la Ejecutiva | Brain por proyecto (sus RO, ADR y bitácora). Lo de alcance «factory» (reglas FA de ADR-028) sale como **issue en el repo de la fábrica**, creado por `fabrica-issues.yml` con el token de App; el bibliotecario de la fábrica lo convierte en versión nueva |
| **Costo para una sola persona** | Suscripción Max (ya la pagas); Actions: los cron de cada repo (parte diario, issues, al-día) se multiplican por proyecto contra los US$ 12 al mes de cómputo incluido del plan Free, compartidos por todos tus repos privados (§6.2) | Igual que A, más el tiempo de mantener un marketplace que la nube no usa | Una rutina, un ambiente, un juego de cron: el más barato en minutos; el más caro en riesgo | Igual que A en sesiones; en Actions, los cron «de vigilancia» pueden centralizarse en el repo de la fábrica (un cron para todos, con token de App) y bajar minutos |
| **Lo que hoy no permite esta alternativa** | Las 8 pruebas y 15 casos amarrados, `gate.yml` con pasos de Next, textos que citan ADR/RO del origen, `verificar-brain` y `spec-mapa` | La nube no carga plugins (§6.1); los hooks de un plugin y los de `settings.json` duplicados corren dos veces; `pull_request_target` igual tiene que vivir en el repo del proyecto | Hooks y `settings.json` documentados solo para un repo; el proxy de GitHub solo sirve los repos adjuntos a la sesión (otro repo da 403); el disparo nativo por «issue labeled» no filtra por nombre de etiqueta (solo los PR tienen filtros); la guardia lee la config de `origin/<integración>` del repo donde corre | Lo mismo que A hasta que la fábrica pase sus pruebas fuera de casa; los workflows reutilizables exigen que el repo de la fábrica permita «Accessible from repositories owned by the user» (§6.2) |
| **Riesgos** | Deriva silenciosa entre proyectos (cada uno con su copia parchada); olvidarse de reaplicar desvíos | Trabajo perdido: construir algo que la rutina no usa | Secretos cruzados; una rutina con acceso a N repos; una sesión sin barreras; un solo punto de falla para todos los proyectos | Un bot con token de App mal acotado; versiones de la fábrica distintas entre proyectos (visible en `.fabrica/VERSION`, es aceptable) |
| **Cambios en if-ejecutiva** | Arreglar portabilidad (pruebas, gate, ADR/RO que viajen) | Lo mismo + empaquetar como plugin (`.claude-plugin/plugin.json`, `hooks/hooks.json`, `${CLAUDE_PLUGIN_ROOT}`) | Lo mismo + reescribir disparo, guardia, estado y PR para «el repo del issue, no el repo de la sesión» | Lo mismo que A + mover la fábrica a su repo (`git subtree split` o copia con historia) y volver consumidor de ella como cualquier proyecto |
| **Cambios en asistente_trading** | Ninguno (ya está) | Quitar agentes/hooks y poner el plugin: **no serviría en la nube** | Quitar agentes/hooks/workflows; crear la rutina multi-repo | Cambiar la fuente de la copia (de if-ejecutiva al repo de la fábrica) y adelgazar los workflows a llamadores; nada más |
| **Veredicto del equipo** | Funciona, pero cada proyecto nuevo cuesta un día y los desvíos se acumulan | **No hoy**: la nube no carga plugins; queda como idea para el motor de respaldo en Actions (ADR-060), que sí los soporta | **No**: seguridad y barreras. Reconsiderar si Claude Code documenta hooks en sesiones multi-repo | **Recomendado**: te da una fábrica independiente, con versión y actualización automática, sin cambiar lo que ya funciona en la nube |

---

## 4. Lo que dice cada experto

**Arquitecto de plataformas de desarrollo.** La fábrica mezcla tres cosas que viajan distinto: textos que lee Claude
(agentes, skills, plantillas), código que corre dentro de la sesión (hooks, `scripts/fabrica`) y automatización que corre
en GitHub (workflows). Los dos primeros tienen que estar en el repo del proyecto porque ahí es donde la nube los carga; el
tercero puede centralizarse hoy mismo con `workflow_call`. Las plataformas internas de las empresas resuelven esto igual:
un repo «fuente de verdad» con versiones y proyectos que consumen una versión fija y reciben el PR de actualización
(el patrón de Dependabot). Lo que hoy duele no es la copia, es que la copia se hace a mano y la fuente no pasa sus
propias pruebas fuera de casa (`docs/brain/fabrica.md` §Pruebas que no corren aquí). **Opina D**, con la Fase 1 antes
que nada.

**Especialista en GitHub Actions y GitHub Apps.** Tres hechos mandan. Uno: un workflow `pull_request_target` corre
siempre desde la rama por defecto del repo que recibe el PR, así que `auto-merge.yml` y `fabrica-cierre.yml` tienen que
existir en cada proyecto, aunque sean de diez líneas que llaman a un workflow reutilizable del repo de la fábrica
(`uses: smorales-ia/fabrica/.github/workflows/auto-merge.yml@v1.1.0`, fijado por etiqueta o SHA). Dos: un workflow
reutilizable de un repo privado se puede llamar desde otro repo privado del mismo dueño si en el repo de la fábrica se
habilita el acceso desde «repositories owned by the user»; corre con el `GITHUB_TOKEN` y los secretos del repo que
llama, así que el riesgo y la auditoría se siguen calculando con la config del proyecto. Tres: para que el repo de la
fábrica abra PR o issues en otros repos hace falta una GitHub App propia (no ocupa asiento; la doc no le pone precio),
con permisos solo de contenido, PR e issues, instalada repo por repo, y `actions/create-github-app-token` que entrega
un token de una hora por corrida; la fábrica ya diseñó exactamente esto para el motor de respaldo (ADR-060,
`scripts/fabrica/token-app.mjs`). Sobre el cómputo: el plan Free ya no habla de minutos sino de **US$ 12 al mes** de
cómputo incluido **por cuenta**, compartidos entre todos tus repos privados (unos 2.000 minutos de runner Linux, cálculo
nuestro); cada cron que se copia a un proyecto nuevo (parte diario, issues cada 3 h, al-día, vigía) resta del mismo
saco. Dos cosas que no pude confirmar en la doc de hoy y que conviene mirar en el repo: si `secrets: inherit` vale entre
repos de una cuenta personal (la doc lo describe para organizaciones; pasar los secretos explícitos sí funciona
siempre) y si los rulesets con checks requeridos están disponibles en repos privados del plan Free (en if-ejecutiva ya
está funcionando el ruleset «proteger dev-qa-main», así que en la práctica sí). **Opina D** y propone centralizar los
cron de vigilancia en el repo de la fábrica.

**Especialista en Claude Code y claude.ai/code.** Lo verificado hoy en la documentación oficial (§6.1): (a) los plugins
empaquetan skills, agentes, hooks, comandos y servidores MCP, se instalan desde un marketplace que puede ser un repo
privado de GitHub y llevan versión, **pero una sesión en la nube no los instala**: la tabla «What carries over from your
setup» dice «No» para los plugins y marketplaces que el repo declara; (b) lo que **sí** carga la nube es lo que está en el
repo: `CLAUDE.md`, los hooks y permisos de `.claude/settings.json`, `.claude/skills/`, `.claude/agents/`, y la doc lo
describe para una sesión de **un solo repo**; (c) una tarea programada (antes «rutina») puede tener **uno o más repos**
y los clona todos en cada corrida, se dispara por horario, por API (30 disparos por hora por tarea) o por eventos de
GitHub, incluido «issue labeled», pero los filtros por etiqueta existen solo para PR; (d) el proxy de GitHub sirve solo
los repos adjuntos a la sesión (otro repo responde 403, aunque sea público) y rechaza GraphQL (por eso `gh pr` no sirve y
el PR se abre con `gh api`); (e) `anthropics/claude-code-action`, que corre en GitHub Actions con clave de API, **sí**
acepta `plugins` y `plugin_marketplaces`. Conclusión: B no corre en la rutina; C tendría que probarse (hooks con dos
repos: no documentado); A y D son lo que la nube soporta hoy. **Opina D**, y pide un ensayo barato de la tarea
multi-repo antes de descartar C para siempre.

**Ingeniero de seguridad y secretos.** La fábrica hoy tiene cuatro barreras que dependen de estar dentro del repo del
proyecto: la guardia lee `factory.config.json` de `refs/remotes/origin/<integración>` de **ese** repo (ADR-039), el
candado y la ceguera son hooks del repo, el token de disparo vive en el environment `fabrica` de **ese** repo (solo rama
`main`) y el ambiente de nube lleva el `DOPPLER_TOKEN` de **ese** proyecto en `dev`. Una fábrica central (C) rompe las
cuatro a la vez: un solo token de disparo para todos (un workflow del proyecto 1 podría pedir trabajo sobre el proyecto
2), un solo ambiente con los secretos de todos (un issue con una orden escondida en el proyecto 1 corre en una sesión
que ve Doppler del proyecto 2; la red limitada ayuda, pero no es una barrera de identidad) y hooks que quizá no cargan.
El bot de actualización de D es aceptable si la App es propia, se instala repo por repo, tiene solo `contents` y
`pull_requests`, **sin** `workflows`, y el PR que abre pasa por el gate y el riesgo del proyecto como cualquier otro (los
archivos de la fábrica ya son riesgo alto: lo mergeas tú). Regla que pide dejar escrita: **un proyecto, un token de
disparo, un ambiente de nube, un Doppler**. **Opina D; veta C** mientras no haya aislamiento por proyecto.

**Operador (costo y mantenimiento para una sola persona no técnica).** Lo que te importa: cuántos botones aprietas por
proyecto nuevo y por actualización. Hoy (A): un proyecto nuevo es una sesión de un día que copia 162 archivos y arregla
desvíos; una actualización es lo mismo, repetido en cada proyecto. Con D: un proyecto nuevo es «instalar la fábrica
versión X» (un comando en una sesión, o un repo plantilla de GitHub con la copia ya puesta) y los mismos cinco pasos
tuyos de siempre (environments, ruleset, ambiente de nube, rutinas, etiqueta); una actualización es **un PR que llega
solo a cada proyecto** y tu botón «Merge». C te ahorraría crear la rutina y el ambiente por proyecto, pero te obliga a
pensar en seguridad cruzada cada vez, y una falla para todo. Costo en plata: igual en sesiones (la misma suscripción
Max para todos los proyectos, con el mismo tope de uso cada 5 h y semanal), y en Actions D gasta menos que A si los
cron se centralizan. **Opina D.** Y pide que no se construya nada nuevo (ni cola, ni servidor, ni base de datos de la
fábrica): un repo más y una App propia, nada más.

---

## 5. Conclusión del equipo

### Recomendación

**D: la fábrica en un repo propio (`smorales-ia/fabrica`), con versiones, instalada en cada proyecto como una
dependencia y actualizada por un bot que abre el PR en cada proyecto; los workflows de GitHub como llamadores a
workflows reutilizables de ese repo; las rutinas, el ambiente de nube, los secretos y el brain siguen siendo uno por
proyecto.** Es lo que pediste («una fábrica independiente y varios proyectos que le envíen trabajo») leído desde cómo
funciona la nube hoy: los proyectos le mandan trabajo a **la misma fábrica** (mismo código, misma versión, mismas
reglas) aunque cada sesión corra dentro del repo que le toca. No hay que tocar lo que ya funciona (disparo, rutina,
auto-merge, candado, guardia) ni crear infraestructura nueva.

### Por qué no las otras

- **A como está:** sirve para dos proyectos; con tres o más, los desvíos y las versiones distintas se vuelven
  ingobernables, y cada actualización depende de que una sesión recuerde reaplicar lo de `docs/brain/fabrica.md`.
- **B (plugin):** hoy es trabajo perdido para la rutina, porque la nube no carga plugins. Vale la pena solo para el motor
  de respaldo en Actions (ADR-060), que sí los acepta. Si Claude Code algún día carga plugins en la nube, D ya tiene el
  repo listo para publicarlo como plugin: no se pierde nada.
- **C (central):** la seguridad veta hoy la versión «una rutina para todos» (secretos cruzados) y la doc no asegura que
  los hooks carguen con dos repos. La versión segura de C (una tarea programada por proyecto, cada una con dos repos:
  la fábrica y el proyecto) es un ensayo de una tarde que recomendamos hacer en la Fase 3; si los hooks cargan desde el
  repo de la fábrica, los proyectos podrían dejar de llevar agentes y hooks.

### El camino (fases)

**Fase 1 · La fábrica pasa sus pruebas fuera de casa (en if-ejecutiva; es el prerrequisito de todo).**
Issues en if-ejecutiva, los ya listados en `docs/brain/fabrica.md` §Pendientes para la fábrica:
1. Que `config.check.mjs`, `portabilidad.check.mjs`, `riesgo.check.mjs`, `base-vigente.check.mjs`, `capturas.check.mjs`,
   `bateria.check.mjs` y `entorno.check.mjs` pasen en un repo que no sea el de origen (fixtures propios, excepciones
   que no fallen si el archivo no existe, ids leídos del repo).
2. Que `gate.yml` no traiga `next typegen` ni la clave ficticia de Clerk: los pasos del producto salen de
   `gate.completo` de la config.
3. Que los agentes y skills viajen con sus propias decisiones y reglas: las FA-nn de ADR-028 (hoy citan 46 ADR y 23 RO
   que viven solo en if-ejecutiva). La fábrica lleva `docs/fabrica/decisiones/` y `docs/fabrica/reglas.md` dentro del
   manifiesto; `brain:check` deja de exigir que el proyecto tenga los ADR del origen.
4. Que `verificar-brain.mjs` y `spec-mapa.mjs` acepten lo que hoy son desvíos locales de este repo.
**Listo cuando:** `pnpm test:hooks` en asistente_trading corre con **cero** archivos excluidos y cero casos omitidos, y
`docs/brain/fabrica.md` §Desvíos queda vacío.

**Fase 2 · La fábrica tiene casa propia y se instala sola.**
1. Repo privado `smorales-ia/fabrica` con la historia de la carpeta de la fábrica (`git subtree split` desde
   if-ejecutiva o copia limpia, lo decides tú) y versiones por etiqueta (`v1.1.0`…) con `.fabrica/VERSION`.
2. `scripts/fabrica/instalar.mjs --version v1.1.0`: trae los archivos del manifiesto de esa versión al proyecto, respeta
   lo propio (config, 4 skills, brain, `permissions`) y regenera el manifiesto. Es el mismo RO-150 de hoy, sin manos.
3. Workflow `fabrica-publicar.yml` en el repo de la fábrica: al publicar una versión, recorre la lista de proyectos
   (`proyectos.json`), corre el instalador en cada uno y abre el PR «chore(radar): fábrica v1.1.0» con un token de App
   propia (permisos `contents` y `pull_requests`, instalada en cada proyecto, **sin** `workflows`). El gate del proyecto
   lo prueba; el riesgo sale alto (toca `.claude/`, `scripts/fabrica`, workflows): lo mergeas tú. Ojo: un PR abierto por
   una App que cambia `.github/workflows/` puede exigir el permiso `workflows`; si GitHub lo rechaza, el instalador deja
   los workflows fuera y el PR te lo dice (son llamadores que cambian poco).
4. Los workflows del proyecto pasan a ser llamadores: `gate.yml`, `auto-merge.yml`, `fabrica-cierre.yml`,
   `fabrica-disparo.yml` y los cron llaman con `uses:` al workflow reutilizable de `smorales-ia/fabrica` en la versión
   instalada. En el repo de la fábrica: Settings → Actions → General → Access → «Accessible from repositories owned by
   the user». Lo que GitHub evalúa antes del checkout (`on:` y el `if:` del job) sigue literal en el llamador.
5. if-ejecutiva pasa a ser un consumidor más: instala la versión y borra sus copias. Hasta entonces, la fuente de la
   copia de asistente_trading cambia de if-ejecutiva al repo nuevo y nada más.
6. Un **repo plantilla** de GitHub («Use this template») con la fábrica instalada, una Spec vacía y los 5 pasos tuyos en
   el README: un proyecto nuevo nace con la fábrica puesta.
**Listo cuando:** publicar `v1.1.1` en la fábrica abre solo un PR en asistente_trading y otro en if-ejecutiva, y los dos
pasan el gate.

**Fase 3 · Ensayo de la tarea multi-repo (una tarde; decide si los proyectos pueden adelgazar).**
Una tarea programada de prueba con dos repos (la fábrica y un repo de juguete), sin conectores, con un issue de
prueba: comprobar (1) si los hooks de `.claude/settings.json` del repo de la fábrica cargan y bloquean, (2) desde qué
carpeta arranca la sesión, (3) si puede abrir el PR en el segundo repo con `gh api`. Si las tres salen bien, se evalúa
que los proyectos lleven solo `factory.config.json`, las 4 skills y el brain (lo que llamabas «fábrica independiente»
en el sentido más estricto), **con una tarea, un ambiente y un token por proyecto** (la regla del ingeniero de
seguridad). Si no, D queda como está y no se perdió nada.

**Lo que se deja como está (y por qué):** la rutina «Fábrica» y el «Reanudador» por proyecto; el environment `fabrica`
por repo; el ambiente de nube por proyecto con su Doppler; `auto-merge.yml` y `fabrica-cierre.yml` corriendo desde
`main` del proyecto (es la garantía de que un PR no cambia las reglas con que se juzga); la guardia leyendo la config de
`origin/dev` del proyecto; el brain por proyecto; la promoción `dev → qa → main` con tu clic.

**Qué aprende la fábrica (bibliotecario) con D:** el bibliotecario de cada proyecto sigue igual; sus «issues pedidos»
de alcance «factory» (una regla FA, una prueba que falla fuera de casa, un texto que cita algo que no viaja) los crea
`fabrica-issues.yml` **en el repo de la fábrica** con el token de App, con la etiqueta `origen:<proyecto>`. La fábrica
los trabaja con su propia rutina y los devuelve a todos los proyectos en la versión siguiente. Hoy esa vuelta no existe:
lo que el Radar aprende sobre la fábrica se queda en el Radar.

### Qué te toca decidir a ti

1. **¿Vamos por D?** (o prefieres quedarte en A un tiempo, hasta el tercer proyecto).
2. **Dónde vive la fábrica:** repo nuevo `smorales-ia/fabrica` (recomendado) o seguir con if-ejecutiva como fuente.
   Si es repo nuevo: ¿con la historia de los commits o copia limpia desde la versión 1.0.0?
3. **GitHub App propia** para el bot de actualización (no ocupa asiento ni aparece con precio en la doc; la creas tú en
   Settings → Developer settings → GitHub Apps y la instalas repo por repo; nosotros te dejamos el paso a paso). Es el mismo tipo de App que ADR-060 ya
   describe para el respaldo.
4. **Orden:** la Fase 1 compite con la Tanda 1 del Radar por tu cuota de sesiones. Nuestra sugerencia: Fase 1 primero
   (una o dos tandas de la fábrica, en if-ejecutiva), porque también destraba el gate de este repo; Fase 2 después de que
   la Tanda 1 del Radar entre a `dev`.
5. **Cuenta personal u organización de GitHub:** no hace falta cambiar nada para D (los workflows reutilizables y las
   Apps funcionan entre repos del mismo usuario). Una organización Free te daría ambientes de nube compartidos y
   permisos más finos; es una decisión aparte, no la necesitas ahora.

---

## 6. Lo que verificamos (fuentes, 18-nov-2026)

### 6.1 Claude Code y claude.ai/code (documentación oficial, leída el 18-nov-2026)

| Afirmación | Fuente |
|---|---|
| Un plugin empaqueta skills, agentes, hooks (`hooks/hooks.json`), comandos, servidores MCP y LSP; se estructura con `.claude-plugin/plugin.json`; los hooks reciben `${CLAUDE_PLUGIN_ROOT}` y `${CLAUDE_PLUGIN_DATA}` | https://code.claude.com/docs/en/plugins/components.md · https://code.claude.com/docs/en/plugins/create.md |
| Instalación con `/plugin marketplace add owner/repo` y `/plugin install nombre@marketplace` (o `claude plugin install … --scope project`); ámbitos user, project y local; un marketplace puede ser un repo **privado** de GitHub (con credencial git de la máquina) | https://code.claude.com/docs/en/plugins/install.md |
| Versión: si el manifiesto fija `version`, los usuarios se quedan en ella; si no, para fuentes git la versión es el SHA del commit. Auto-update apagado por defecto para marketplaces de terceros; `claude plugin update nombre@marketplace` | https://code.claude.com/docs/en/plugins/host-marketplace.md · https://code.claude.com/docs/en/plugins/loading.md |
| Un plugin habilitado en el `.claude/settings.json` del proyecto no se descarga solo en otra máquina: cada clon corre `claude plugin install …` una vez; `extraKnownMarketplaces` exige el diálogo de confianza del workspace | https://code.claude.com/docs/en/plugins/loading.md («Plugins shared through a repository») |
| **Una sesión en la nube no instala los plugins ni los marketplaces que el repo declara en `.claude/settings.json`** («No» en la tabla «What carries over from your setup»); sí carga `CLAUDE.md`, los hooks y permisos de `.claude/settings.json`, `.mcp.json`, `.claude/skills/`, `.claude/agents/`, `.claude/commands/` del repo, descrito para una sesión de un solo repo | https://code.claude.com/docs/en/cloud-environments.md («What carries over from your setup») · https://code.claude.com/docs/en/plugins/install.md (pestaña «Cloud session») |
| El proxy de GitHub de la nube sirve solo los repos adjuntos a la sesión; otro repo responde 403 («is not enabled for this session»), también `codeload.github.com` de un repo no adjunto; GraphQL responde 403 («GitHub GraphQL is not available from Claude Code sessions»), por eso `gh pr` y `gh issue` no sirven y se usa `gh api repos/…` (REST); no se pueden borrar ramas por push | https://code.claude.com/docs/en/cloud-environments.md («GitHub proxy») |
| Un ambiente de nube define red (Limited o Full), variables y script de arranque; es personal o compartido por la organización; se elige aparte de los repos | https://code.claude.com/docs/en/cloud-environments.md («Access levels», «Organization-shared environments») |
| Las tareas programadas (antes «routines», en research preview) tienen **uno o más repositorios**; cada repo se clona al inicio de cada corrida; arrancan desde la rama por defecto; suben a ramas `claude/…`; disparo por horario, por API (`POST …/routines/<id>/fire`, Bearer, 30 por hora por tarea, texto dentro de `<routine-fire-payload>` como dato no confiable) o por eventos de GitHub (PR, Release, Issue: opened, labeled…), que exigen la GitHub App «Claude» instalada en el repo | https://code.claude.com/docs/en/routines.md |
| Los filtros de los disparadores de GitHub (autor, título, etiquetas, rama…) están documentados para **pull requests**; para issues no hay filtro por nombre de etiqueta | https://code.claude.com/docs/en/routines.md («Filter pull requests») |
| Los conectores de la cuenta se incluyen por defecto en una tarea (hay que quitarlos) | https://code.claude.com/docs/en/routines.md («Connectors») |
| Con la GitHub App, la sesión accede a repos públicos y a los privados donde la App esté instalada; `claude --cloud` trabaja con un repo a la vez | https://code.claude.com/docs/en/claude-code-on-the-web.md («GitHub authentication options») |
| `anthropics/claude-code-action` corre en GitHub Actions con `ANTHROPIC_API_KEY` o `CLAUDE_CODE_OAUTH_TOKEN`, con `prompt` reacciona a cualquier evento, exige la App «Claude» y `id-token: write`, y acepta `plugins` y `plugin_marketplaces` | https://code.claude.com/docs/en/github-actions.md |
| `claude plugin validate <ruta>` y `claude plugin eval` existen para validar y medir un plugin | https://code.claude.com/docs/en/plugins/create.md · https://code.claude.com/docs/en/plugin-evals.md |

### 6.2 GitHub (documentación oficial, leída el 18-nov-2026)

| Afirmación | Fuente |
|---|---|
| Un workflow reutilizable (`on: workflow_call`) de un repo **privado** se puede llamar desde otro repo privado del mismo dueño si en el repo que lo publica se habilita Settings → Actions → General → Access → «Accessible from repositories owned by 'USER NAME' user» (también existe la opción para organizaciones); solo desde repos privados | https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations · https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository · https://docs.github.com/en/actions/how-tos/sharing-automations/sharing-actions-and-workflows-from-your-private-repository |
| Se llama con `{owner}/{repo}/.github/workflows/{archivo}@{ref}`; el ref puede ser SHA, etiqueta de release o rama; «Using the commit SHA is the safest option»; hasta 10 niveles anidados y 50 workflows reutilizables únicos por archivo | https://docs.github.com/en/actions/how-tos/sharing-automations/reuse-workflows · https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations |
| El workflow llamado corre en el contexto del **llamador** (`github` es el del llamador, recibe su `GITHUB_TOKEN`, cuyos permisos solo se pueden bajar, nunca subir); los secretos se pasan explícitos con `secrets:` o con `secrets: inherit` (documentado para la misma organización o empresa; para cuentas personales se pasan explícitos); las variables `env` del llamador no viajan | mismas dos páginas · https://docs.github.com/en/actions/concepts/security/github_token |
| Las composite actions de un repo privado se comparten con el mismo ajuste de Access; no pueden usar secretos | https://docs.github.com/en/actions/concepts/workflows-and-actions/reusable-workflows |
| `pull_request_target` «runs in the context of the default branch of the base repository»: el archivo del workflow y el checkout sin `ref` salen de la rama por defecto, el job recibe el `GITHUB_TOKEN` y los secretos del repo base; GitHub advierte no ejecutar código del PR con este evento (tratarlo solo como datos) | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows · https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target |
| Una GitHub App usa permisos finos y tokens de corta vida, actúa sin depender de un usuario y «do not consume a seat»; se instala en la cuenta que la creó, en todos los repos o en los que elijas; el token de instalación «will expire after 1 hour» y no alcanza repos fuera de la instalación | https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/deciding-when-to-build-a-github-app · https://docs.github.com/en/apps/using-github-apps/installing-your-own-github-app · https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app |
| Desde Actions, `actions/create-github-app-token` (con `client-id` y `private-key`) entrega ese token; admite `owner` y `repositories` distintos del repo donde corre el workflow, a diferencia del `GITHUB_TOKEN`, que «can only access resources within the workflow's repository». Que el repo A actúe en el repo B se deduce de esto (no hay una frase textual) | https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/making-authenticated-api-requests-with-a-github-app-in-a-github-actions-workflow · https://github.com/actions/create-github-app-token |
| `repository_dispatch` (`POST /repos/{owner}/{repo}/dispatches`) exige permiso `contents: write`; `workflow_dispatch` exige `actions: write` y que el workflow exista en la rama por defecto | https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps · https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event |
| Cómputo de Actions en GitHub Free (cuenta personal y organización): **US$ 12 al mes** de cómputo incluido, compartido entre todos tus repos privados, más 500 MB de artefactos; ya no se expresa en minutos (a US$ 0,006 por minuto de runner Linux estándar equivale a unos 2.000 minutos: cálculo nuestro, no cifra oficial). En repos públicos los runners estándar son gratis | https://docs.github.com/en/billing/concepts/product-billing/github-actions · https://docs.github.com/en/billing/reference/product-usage-included · https://github.blog/changelog/2026-10-28-work-from-anywhere-with-a-new-connected-copilot-cloud-experience/ |
| Existe «GitHub Free for organizations»: lo mismo que Free personal más controles de equipo; sin ventaja funcional para compartir workflows privados (eso ya funciona en cuenta personal) | https://docs.github.com/en/get-started/learning-about-github/githubs-plans |
| Rulesets y branch protection conviven (gana la más restrictiva); «Require status checks to pass» exige que los checks requeridos pasen antes de mergear; «Required reviewers» no existe en repos de usuario; auto-merge debe estar habilitado en el repo («Allow auto-merge») y `gh pr merge --auto` mergea «only after necessary requirements are met» | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets · https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets · https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request · https://cli.github.com/manual/gh_pr_merge |

Las páginas de docs.github.com no muestran fecha de última actualización: lo verificado es lo que decían el 18-nov-2026.

### 6.3 En los repos (leído el 18-nov-2026)

| Afirmación | Dónde |
|---|---|
| La fábrica son 162 archivos con huella; `.claude/settings.json` es parcial (`env` y `hooks` son de la fábrica, `permissions` del proyecto); fuera del manifiesto: `factory.config.json`, las 4 skills de proyecto, `.fabrica/tareas|sesiones|aprendizajes|metricas`, `docs/brain` | `.fabrica/manifiesto.json` · ADR-039 de if-ejecutiva |
| 8 archivos de prueba excluidos y 15 casos omitidos, con motivo | `scripts/producto/test-hooks.mjs` (`EXCLUIDAS`, `PRUEBAS_OMITIDAS`) · `docs/brain/fabrica.md` |
| Los agentes, skills, hooks y plantillas de la fábrica citan por número decisiones y reglas del repo de origen (las más citadas: ADR-060 ×24, ADR-063 ×22, ADR-036 ×17, ADR-066 ×15, ADR-039 ×14); aquí se heredaron 46 ADR y 23 RO como resúmenes | `grep` sobre `.claude/agents`, `.claude/skills/fabrica`, `.claude/hooks`, `.fabrica/plantillas` · `docs/brain/fabrica.md` §Lo heredado |
| `fabrica-disparo.yml` corre desde la rama por defecto, lee `FABRICA_FIRE_URL`/`FABRICA_FIRE_TOKEN` del environment `fabrica` (solo `main`) y elige la rutina por la etiqueta `fabrica-cuenta-pro` | `.github/workflows/fabrica-disparo.yml` · ADR-021, ADR-062, ADR-092 |
| `auto-merge.yml` y `fabrica-cierre.yml` usan `pull_request_target`, salen siempre de `main`, leen `factory.config.json` de la **base** con `config.mjs ver`, y nada del PR se ejecuta | `.github/workflows/auto-merge.yml` · `.github/workflows/fabrica-cierre.yml` · ADR-031 |
| La guardia lee la config de `refs/remotes/origin/HEAD` y `refs/remotes/origin/<integración>`, nunca del árbol de trabajo, y bloquea los atajos para falsificar esa copia | `.claude/hooks/guardia-comandos.mjs` · ADR-039 |
| La rutina «Fábrica» arranca desde `main` del repo del proyecto, con un ambiente de nube propio (`radar`) que lleva el `DOPPLER_TOKEN` de Doppler `dev` solo lectura, sin conectores; una rutina por repo y por cuenta (Max y Pro) | `docs/brain/rutinas-fabrica.md` (este repo y if-ejecutiva) · Spec §16.5 |
| El motor de respaldo (dormido) corre Claude Code CLI en GitHub Actions con una GitHub App propia (token de 1 h, sin permiso de workflows) y cuesta ≈ US$ 5–11 por tarea con Opus 5.5 | ADR-060 de if-ejecutiva · `scripts/fabrica/token-app.mjs` |
| El bibliotecario escribe solo en el repo donde corre: libro mayor, bitácora, RO y ADR del proyecto; las reglas FA de la fábrica (ADR-028) siguen pendientes | `.claude/agents/bibliotecario.md` · ADR-028, ADR-032 de if-ejecutiva |
| El diseño original quería una fábrica que «sirva para otras bases (Supabase) y orquestadores (n8n)» y la portabilidad se resolvió «por copia» | ADR-007, ADR-028 de if-ejecutiva · Spec §12.6 |

### 6.4 Lo que no pudimos verificar (y no damos por hecho)

- Si en una tarea programada con **dos o más repos** cargan los hooks, agentes y `settings.json` (la doc lo describe para un solo repo) y desde qué carpeta arranca la sesión. Es el ensayo de la Fase 3.
- Si una tarea multi-repo puede abrir un PR en el segundo repo (el proxy sí lo serviría por estar adjunto; no está documentado).
- Si los plugins sincronizados desde claude.ai o un plugin dentro del repo cargan en la nube.
- Si `plugin_marketplaces` de `claude-code-action` acepta un repo privado y cómo se autentica en el runner.
- El tope exacto por hora de los eventos de GitHub hacia una tarea («per-task and per-account hourly caps», sin cifra en el texto leído).
- Si un PR abierto por una GitHub App que cambia `.github/workflows/` exige el permiso `workflows` de la App (GitHub lo exige para tokens de usuario; para Apps hay que probarlo en la Fase 2).
- Si `secrets: inherit` funciona entre repos de una **cuenta personal** (la doc lo describe para organizaciones y empresas); pasar secretos explícitos sí está documentado sin esa restricción.
- Si los rulesets con «Require status checks» están disponibles en repos privados del plan Free: la página actual no trae la nota de planes; en if-ejecutiva el ruleset ya funciona.
- Precio de una GitHub App propia: la doc dice que no consume asiento, pero no habla de costo.
