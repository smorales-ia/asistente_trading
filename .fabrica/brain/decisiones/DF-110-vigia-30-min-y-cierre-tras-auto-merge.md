# DF-110 · El vigía pasa cada 30 min y el cierre de un PR corre también tras un auto-merge

- **Estado:** vigente · nace en la fábrica (versión 1.1.5; decisión del responsable del 8-dic-2026 para el vigía, y
  arreglo de un error visto en un proyecto el 5-dic-2026 para el cierre). Ajusta
  [DF-109](DF-109-latido-lease-y-relanzador.md) (cadencia del relanzador y `redisparo_min`).

## 1. El vigía cada 30 min

**Problema.** El job `vigia` de `fabrica-vigia.yml` corría cada 20 min: ~2.160 min/mes de Actions por proyecto, más que
el plan gratuito con varios proyectos privados (DF-109 §Costo ya nombraba la alternativa de 30 min).

**Decisión.**
- Cron cada 30 min, a los :07 y :37 (UTC), en **dos líneas** (`7 * * * *` y `37 * * * *`) en vez de `7,37 * * * *`:
  el paso «¿Toca medir la cuenta principal?» elige la pasada por `github.event.schedule` (la línea que la disparó) y no
  por el minuto del reloj, así un atraso del cron no la cambia de pasada ni mide dos veces en una hora (la histéresis
  de `mediciones_para_cambiar` cuenta mediciones seguidas). La prueba `workflows.check.mjs` exige que el paso nombre
  una de las dos líneas.
- La medición (`motor.mjs vigia`, DF-060) sigue una vez por hora, en la pasada de los **:07**: es la más lejos del
  grupo :45–:52 (adaptadores :45, issues :47, Reanudador :52) y queda a 8 min del recolector :15; la de los :37 queda a
  8 del :45 y a 10 del :47. Comparte minuto con el parte diario (11:07), que escribe otro comentario del mismo issue:
  no se pisan.
- Umbrales (minutos, `motores.vigia`): `latido_min` (5), `vence_min` (20), `sin_vida_min` (20) y
  `relevo_sin_reclamar_min` (10) no dependen de la cadencia y no cambian (todos caben en una pasada, así la siguiente
  ya decide). **`redisparo_min` baja de 30 a 25:** con pasadas cada 20 min, 30 significaba «saltarse una pasada»
  (volver a disparar a los 40 min); con pasadas cada 30, un umbral de 30 cae justo en la pasada siguiente y la
  decisión dependería del atraso del cron (a veces 30 min, a veces 60). Con 25 la pasada siguiente puede volver a
  disparar una tarea (≈ 30 min), y sigue siendo más que `sin_vida_min`, así esa pasada ya sabe si el disparo dio vida.
  Un proyecto que fijó su propio valor lo conserva.
- Los textos que decían «cada 20 min» (avisos del relanzador, parte diario, rutinas, skill) dicen 30; el peor caso de
  DF-109 se recalculó (muerte silenciosa ≈ 60 min; el relevo al tiro y los cortes con marca no cambian).

## 2. El cierre tras un auto-merge

**Problema.** `auto-merge.yml` activa el auto-merge con el token del workflow (`GITHUB_TOKEN`), así que el merge lo hace
github-actions[bot], y GitHub no crea corridas por eventos de ese token (salvo `workflow_dispatch` y
`repository_dispatch`). `fabrica-cierre.yml` (`pull_request_target: closed`) nunca corría tras un auto-merge: en un
proyecto, 4 PR de tareas auto-mergeados el 5-dic quedaron sin `etiquetas.en_integracion`, sin el comentario y con su
rama viva. Cuando mergea una persona, el cierre sí corre.

**Decisión.**
- `fabrica-cierre.yml` acepta también `workflow_dispatch` con el input `pr` (solo desde la rama por defecto). Lee el PR
  por la API, como datos, y exige lo mismo que al evento con los valores de la config: PR cerrado, hacia la rama de
  integración, desde este repo, de una rama de tarea que no sea del bibliotecario. Luego hace exactamente lo mismo.
  Su `run-name` nombra el PR («cierre del PR #N …»).
- Es idempotente, porque puede llegar tarde o dos veces: el comentario lleva la marca `<!-- fabrica-cierre:pr-N -->`
  y no se repite si ya está (ni si está el texto de antes); lanzado a mano no comenta en un issue ya cerrado, no borra
  una rama cuya punta cambió después del merge ni un lease que latió después del cierre (otra sesión volvió a tomar
  el issue). Etiquetar y borrar ya eran idempotentes.
- **`scripts/fabrica/cierre-pendiente.mjs lanzar`** (paso del job `vigia`, en cada pasada programada, no en el relevo al
  tiro; `continue-on-error`, nunca frena la medición ni al relanzador): mira los PR de tareas mergeados a la integración
  en los últimos 7 días (y hace más de 15 min: el cierre del evento puede estar corriendo) y lanza el cierre de los que
  no lo tienen hecho, hasta 3 por pasada, el más antiguo primero. «Sin cierre» = la rama sigue viva con la punta que se
  mergeó, o el issue (número del nombre de la rama) no tiene `etiquetas.en_integracion`, o el PR entró por auto-merge,
  su rama ya no está y el número no sale del nombre (lo resuelve el cierre con su estado.json; se lanza una vez).
  Nunca más de 2 veces el mismo PR (cuenta los runs por su título). Lee con 3 pedidos a la API y un `git ls-remote`;
  si no puede leer algo, no lanza nada. Lo prueba `cierre-pendiente.check.mjs`.
- *Desvío:* no se cambió `auto-merge.yml` para mergear con otra credencial (una App o un token personal): es núcleo
  (riesgo alto) y pediría un secreto nuevo en cada proyecto. Lanzar el cierre desde el vigía no pide nada nuevo
  (`actions: write` ya estaba).

**Anotado, no arreglado aquí.** La falsa alarma del vigía del motor «el issue #N lleva más de 2 h sin empezar» con un
issue ya mergeado y con `etiquetas.en_integracion` no viene de este error: `frenos.mjs sinEmpezar` (que usan
`motor.mjs medirCaida` y `trabajoPendiente`) cuenta como «sin empezar» a todo issue abierto con la etiqueta de disparo
y sin rama, y tras un cierre normal la rama ya no está y el issue sigue abierto hasta producción. El relanzador ya se
salta esos issues; `sinEmpezar` (o `medirCaida`) debería saltarlos igual. Tarea aparte.

## Costo en minutos de GitHub Actions

| | Antes (cada 20 min) | Después (cada 30 min) |
|---|---|---|
| Job `vigia` | 3 × 24 × 30 = 2.160 min/mes | 2 × 24 × 30 = **1.440 min/mes** |
| `relanzar` y `fabrica-relevo` | ~60–100 min/mes | igual |
| Cierres lanzados por el vigía | 0 (no corrían) | ~1 min por PR auto-mergeado |
| Total por proyecto | ≈ 2.250 min/mes | ≈ 1.530 min/mes + 1 por auto-merge |

## En todos los proyectos

Llega con la actualización (1.1.5). Nada que configurar: el vigía ya tenía `actions: write` y el cierre usa el token
del workflow. Ojo: `fabrica-cierre.yml` y `fabrica-vigia.yml` rigen desde la rama por defecto (producción): el arreglo
del cierre empieza a correr cuando la versión llega ahí. En la primera pasada busca hacia atrás 7 días, así que los
PR auto-mergeados de esa semana se cierran solos (hasta 3 por pasada); uno más antiguo se cierra a mano lanzando
`fabrica-cierre` con su número.

**El `run-name` sin comillas (1.1.8).** De la 1.1.5 a la 1.1.7 `fabrica-cierre.yml` fue un archivo inválido para GitHub: su
`run-name` iba sin comillas y el texto «cierre del PR #{0}» trae un espacio seguido de `#`, que en YAML empieza un
comentario. La expresión quedaba cortada en `format('cierre del PR`, el cierre no corría (ni por el evento ni lanzado por
el vigía) y cada push dejaba una corrida fallida de un evento (`push`) que el workflow no declara: **esa es la señal de un
workflow inválido**. Desde 1.1.8 el valor va entre comillas dobles y `workflows.check.mjs` (`valoresCortados`) pone rojo el
gate si cualquier workflow del repo, de la fábrica o del proyecto, tiene un ` #` sin comillas que corta un valor. Un
comentario al final de la línea se escribe «# » con espacio. Los PR que se mergearon con el archivo inválido los cierra
solo el vigía si son de los últimos 7 días cuando la versión llega a producción; uno más antiguo se cierra a mano.
