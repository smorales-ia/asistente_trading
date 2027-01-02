# La Software Factory instalada en este repo

> Decisiones: [ADR-001](decisiones/ADR-001-fabrica-supabase-dev-qa-prd.md) y [ADR-004](decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md)
> (solo dev y prd: `ramas_promocion` = `["main"]`). Qué es fábrica y qué es producto: Spec §12.6.
> Cómo opera: `.fabrica/README.md`, skill `fabrica`, `.claude/skills/fabrica/referencia.md`. Decisiones de la fábrica:
> [DF-028](../../.fabrica/brain/decisiones/DF-028-portabilidad.md) (portabilidad) y [DF-039](../../.fabrica/brain/decisiones/DF-039-manifiesto-y-guardia-con-config-remota.md) (manifiesto).

## Versión y origen

- Fábrica **1.1.15** (`.fabrica/VERSION`); la 1.1.0 se instaló el 25-nov-2026 desde `smorales-ia/fabrica` (su repo
  propio desde el 23-nov-2026, commit `31fdef8`) con su instalador:
  `node <fabrica>/scripts/fabrica/instalar.mjs --desde <fabrica> --raiz .`. Reemplazó a la 1.0.0 copiada a mano el
  17-nov-2026 desde `if-ejecutiva`; desde entonces sube sola con `fabrica-actualizar.yml`.
- **Leerla al día:** siempre desde el remoto (`gh` o `git fetch` de `smorales-ia/fabrica`, rama `dev`), nunca desde una
  copia local del PC: el 17-nov-2026 la copia local del repo de origen iba 170 commits atrás y confundió una sesión.
- Lo propio de este repo (el instalador no lo toca): `factory.config.json` (Spec §16.1), las 4 skills de proyecto
  (`reglas-proyecto`, `plataforma-datos`, `plataforma-automatizacion` y `stack-app`, Spec §16.2), `docs/brain/`,
  los desvíos que se declaren en `.fabrica/` (hoy ninguno) y la clave `permissions` de `.claude/settings.json`.
- **Actualizarla:** llega sola. `.github/workflows/fabrica-actualizar.yml` corre los lunes 12:29 UTC (y a mano): si
  `smorales-ia/fabrica` publicó una versión mayor, la instala en una rama y abre el PR con las lecciones de la versión.
  Ese PR es riesgo alto: lo mergea Sergio. Un workflow nuevo o cambiado no llega por esa vía (va en un PR a mano).
- **Llave de tanda:** `.fabrica/llave.json` **hoy no existe** y los candados rigen. Cada tanda abre la suya y la borra
  su PR al entrar a `dev`: `radar-tanda1-20261125` (plan `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md`) y
  `radar-tanda3-20261229` (plan `docs/_planes/PLAN_TANDA3-AJUSTES-RADAR-20261229.md`, borrada por el PR 155).

## Desvíos frente a la fábrica

**Ninguno** desde la 1.1.0 (25-nov-2026) hasta la 1.1.15 de hoy: `gate.yml` y `fabrica-motor.yml` leen sus pasos y
su red de `factory.config.json`, y `verificar-brain.mjs` y `spec-mapa.mjs` ya sirven a cualquier repo. Si alguna vez hace falta
uno, se declara en el archivo de desvíos de `.fabrica/` (ruta → motivo, ver `scripts/fabrica/manifiesto.mjs`) para que la actualización automática lo respete.

Al instalar la 1.1.0 se borró `scripts/fabrica/formularios.check.mjs`: era un resto de la 1.0.0 que la fábrica ya no
trae y que el instalador no borra solo. Una actualización futura puede dejar restos así: `manifiesto.mjs verificar`
los muestra como archivos de más.

Fuera del manifiesto, y propios de este repo: `.github/ISSUE_TEMPLATE/*.yml` (textos del producto),
`.github/gitleaks.toml` (regla `supabase-secret-key`) y `.github/workflows/supabase-deploy.yml`.

No existe aquí nada de esto, a propósito: los workflows del proyecto de origen (adaptadores, capturas, medidor-corte,
n8n-*), su configuración del robot de capturas, su archivo de servidores MCP y su launch.json del editor.

## Dos cerebros: el de la fábrica y el del proyecto

Asesoría «dos cerebros» (`docs/_planes/ASESORIA_DOS-CEREBROS-20261119.md`), implementada en la fábrica 1.1.0.

| | Cerebro de la fábrica | Cerebro del proyecto |
|---|---|---|
| Dónde | `.fabrica/brain/`: reglas FA-nn (`reglas.md`), decisiones DF-nnn (`decisiones/`), `respuestas.json` | `docs/brain/`: índice, temas, reglas RO-xx (`reglas/`), decisiones ADR-nnn (`decisiones/`), `.fabrica/aprendizajes/registro.json` |
| Qué guarda | Cómo trabaja la fábrica, para cualquier proyecto | El contexto del Radar: Spec, ambientes, Supabase, decisiones y reglas propias |
| Quién lo cambia | Solo la fábrica (`smorales-ia/fabrica`). Aquí es de solo lectura: viaja en el manifiesto y el candado lo protege | El bibliotecario de este repo, con el OK de Sergio para reglas y decisiones |
| Cómo se actualiza | Solo, con cada versión: `fabrica-actualizar.yml` abre el PR los lunes | Con el trabajo del proyecto |

**El camino de vuelta (lo que el Radar aprende sobre la fábrica):** cada agente marca el alcance de lo que aprende
(`factory`, `proyecto` o `plataforma:<nombre>`). Como este repo es una copia (`proyecto.es_fabrica` = false en
`factory.config.json`), el bibliotecario manda lo de alcance fábrica al buzón (`scripts/fabrica/buzon.mjs`); la fábrica
lo recoge con `fabrica-recoger.yml` (este repo ya está en su lista de proyectos), lo decide con evidencia de varios
proyectos y lo devuelve como FA en la versión siguiente. `respuestas-fabrica.mjs aplicar` cierra aquí la lección enviada.

**Lo que se borró el 25-nov-2026:** los 46 resúmenes de decisiones (números 003 a 092) y las 23 reglas
(su archivo de reglas heredadas) que se habían copiado de `if-ejecutiva` el 17-nov. Cada cita del proyecto pasó a su DF o FA con el
mismo número, y las 23 lecciones del libro mayor se cerraron apuntando a su FA. Las decisiones propias están en
[decisiones/](decisiones/README.md) (ADR-001 en adelante).

## Pruebas de la fábrica que no corren aquí

Ningún archivo excluido. Tres pruebas sueltas omitidas, con su motivo, en `PRUEBAS_OMITIDAS` de
`scripts/producto/test-hooks.mjs`: «código de la factory sin palabras del proyecto» (pendientes 1 y 2), «INT-1 · C8 · las
dos revisiones de citas…» (pendiente 5) y «ambientes: por defecto qa y production; configurable» (pendiente 8).

## Pendientes para la fábrica (se piden en `smorales-ia/fabrica`)

1. `guardia-comandos.mjs` trae la lógica del «plan n8n» de `if-ejecutiva` (DF-070). En un proyecto cuya plataforma de
   automatización es n8n, como este, la prueba de portabilidad lo marca.
2. La prueba de portabilidad revisa también los workflows que el manifiesto declara en `deriva` (son del proyecto:
   aquí, `supabase-deploy.yml`).
3. **Que la actualización entre sola cuando solo trae lo publicado:** `carril-actualizacion.mjs` (FB-18) ya decide si
   el PR de una versión nueva trae solo archivos del manifiesto con su huella, pero ningún workflow lo llama. Engancharlo
   en `auto-merge.yml` es del núcleo de la fábrica. Mientras tanto, el PR semanal de actualización lo mergea Sergio.
4. `capturas.yml` falla en un PR que lo toca si el proyecto aún no tiene `.github/capturas.json`. No es un check
   requerido.
5. `cerebro.mjs comprobar` usa su modo completo (el del repo de origen) en cuanto hay `docs/brain/` y libro mayor, aunque
   `proyecto.es_fabrica` sea false: en una copia con cerebro propio debería quedarse en formato y citas.
6. **El chequeo FA-137 no reconoce `--exclude-dir=.fabrica` al final del comando** (27-nov-2026, Tanda 1, issue #7). La
   regex `EXCLUYE_FABRICA` de `.claude/hooks/ceguera.mjs` exige que después de `.fabrica` venga comilla, espacio, `)`, `|`,
   `;`, `&` o fin de línea: cuando el flag va pegado a la comilla de cierre del backtick (`` …--exclude-dir=.fabrica` ``) no
   lo admite, el criterio queda como «mira la carpeta» y, si se intenta aclarar en la prosa, acusa que el criterio
   «nombra la carpeta». **Salida mientras tanto:** poner el flag **antes** del patrón y de la ruta, es decir
   `grep -rn --exclude-dir=.fabrica "<patrón>" .`, y no escribir el nombre de esa carpeta en la prosa del criterio;
   `criteriosCiegos()` del hook lo confirma sin la nube (§Validar specs sin la nube). Como el hook es núcleo (manifiesto),
   el arreglo de fondo (admitir el backtick en el lookahead) se pidió en `smorales-ia/fabrica`
   ([issue 12](https://github.com/smorales-ia/fabrica/issues/12), 27-nov-2026); captura en
   `.fabrica/sesiones/2026-11-27-fa137-exclude-dir.json`.
7. **El guardia bloquea a ratos con «no encuentro `factory.config.json` en refs/remotes/origin/HEAD» aunque la config
   esté** (27-nov-2026, worktree del PC, con otras sesiones haciendo git en el mismo repo). `leerConfigRemota()` convierte
   cualquier fallo de `git cat-file` (tope de 3 s, git ocupado, `packed-refs` en reescritura) en ese mismo mensaje y
   descarta el stderr, así que el motivo real se pierde. **Salida mientras tanto:** repetir el mismo comando; al segundo
   intento pasa. Pedido en `smorales-ia/fabrica` ([issue 13](https://github.com/smorales-ia/fabrica/issues/13)):
   distinguir «la ref no trae el archivo» de «git falló o tardó», mostrar el stderr y reintentar una vez antes de bloquear.
8. **`recolector-sentry.check.mjs` asume que el proyecto tiene qa** (8-dic-2026, [ADR-004](decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md)).
   La prueba «ambientes: por defecto qa y production; configurable» compara el valor por defecto con `["qa",
   "production"]`, pero ese valor sale de `plataformas.errores.ambientes` del `factory.config.json` del repo donde corre;
   aquí es `["production"]`. Debería comparar contra la config leída, no contra una lista fija. El resto de la fábrica
   acepta un solo `ramas_promocion` sin cambios.

## Validar specs y desbloquear una tanda sin la nube

Lo que se aprendió el 27-nov-2026 al desbloquear la Tanda 1 (issue #7, PR #9 borrador) desde el PC:

- **Validar una spec antes de que la lea el auditor:** `criteriosCiegos()` de `.claude/hooks/ceguera.mjs` sobre el texto de
  cada `01-spec-*.md` lista los criterios que el auditor ciego no podría correr; `lineaBloqueo()` de
  `scripts/fabrica/bloqueo.mjs` dice si la spec se declara bloqueada. Un script corto con `node` basta: no hace falta la
  nube ni instalar nada.
- **Desbloquear** ([DF-108](../../.fabrica/brain/decisiones/DF-108-desbloquear-sin-perder-lo-hecho.md), skill `fabrica`
  §Desbloqueo): el arreglo va en la rama de la tarea, después `node scripts/fabrica/estado.mjs desbloquear <N> "<qué se
  arregló>"`, commit `chore(<scope>): desbloquea #<N>` y push. El PR borrador de la tanda **nunca se cierra**: el
  Reanudador la retoma desde el bloque donde quedó.

## Etiquetas del repo (las crea Claude con `gh label create`)

`fabrica` (disparo) · `revision-sergio` · `en-dev` · `riesgo:bajo` · `riesgo:medio` · `riesgo:alto` ·
`origen:sentry` · `origen:bibliotecario` · `origen:pedido` · `parte-diario` · `actualizar-rama` · `conflicto-dev` ·
`error` · `pedido` · `mejora` · `aprendizaje-a-codigo` · `decision-de-producto`. **No** se crean `fabrica-cuenta-pro` ni
`fabrica-motor-respaldo` ni **`fabrica-pausa`**: son interruptores (existir = encendido). `fabrica-pausa` se creó por error el
17-nov-2026 y tuvo la fábrica en pausa hasta que Sergio la borró el 26-nov; para pausar, se crea; para seguir, se borra.

## Lo que Sergio deja listo una vez (Fase 0)

Ver [visita-1](visita-1.md): ahí está lo que ya hizo Claude el 25-nov-2026 (rama `qa`, environments, ruleset,
auto-merge, permisos de Actions) y lo que falta de Sergio (secretos, ambiente de nube, rutinas, los 3 merges). Desde
el 8-dic-2026 no hay `qa` ([ADR-004](decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md)): la rama, el environment y
el proyecto `iapro-qa` se retiran a mano.
