# DF-109 · Latido, lease y relanzador: una tarea cortada se retoma en menos de una hora, sin dos sesiones a la vez

- **Estado:** vigente · nace en la fábrica (encargo del responsable del 7-dic-2026: «optimizar la reanudación en todos los
  escenarios posibles, a no más de una hora en el peor caso, siempre evitando que se genere un conflicto»). El responsable
  autorizó para este encargo cambiar hooks de `.claude/hooks/` y `.claude/settings.json` (núcleo).

**Problema.** El Reanudador (rutina, `52 * * * *`, una tarea por corrida) solo retomaba una tarea viva cuyo último commit
tenía 3 h o más, porque no había forma de distinguir «sesión viva trabajando sin commitear» (una respec de tanda dura
hasta 2 h 16 m sin commit) de «sesión muerta». Peor caso medido en un proyecto real: ~4 h (sesión muerta por el límite de uso de la
cuenta, sin marca), hasta 5 h con dos tareas cortadas. Y el único candado era el push fast-forward de la rama: una
sesión se enteraba 20–40 min tarde de que otra tenía la tarea.

**Decisión.**
1. **Latido por tarea, fuera de la rama.** Rama `fabrica-latido/<N>` (por número de issue): cadena de commits de árbol
   vacío con un JSON en el mensaje (`sesion`, `nonce`, `rama`, `etapa`, `estado` vivo|libre, `hora`), subida **sin
   force**: el push fast-forward es el compare-and-swap. Script `scripts/fabrica/latido.mjs`
   (`tomar | latir | liberar | ver | robar --motivo`). *Plan B del diseño:* el proxy git de la nube rechaza con HTTP
   403 las refs fuera de `refs/heads` (ensayo del 7-dic-2026 con `refs/fabrica/prueba-*`), así que es una rama; ningún
   workflow `on: push` la mira (`branches-ignore`, lo prueba `workflows.check.mjs`).
2. **Lease.** Nadie trabaja una tarea sin lease. `tomar` sale 3 si el lease está vivo y es de otra sesión, o si pierde
   la carrera. Dueño = la punta remota es **mi último latido** (sha guardado en `.git/fabrica-lease-<N>.json`), no mi
   id de sesión. Vence a los `motores.vigia.vence_min` (20) minutos sin latido. Una segunda rama del mismo issue no lo
   consigue (el lease es por issue). Solo una persona roba un lease vivo (`robar --motivo`, también por CAS).
3. **Latir de verdad.** El hook `.claude/hooks/latido.mjs` (PreToolUse y PostToolUse, matcher `*`) corre en cada
   herramienta de la sesión **y de sus subagentes** (ensayo del 7-dic-2026: un subagente fue frenado por la guardia de
   `settings.json`). Si el último latido tiene 5 min o más, lanza `latido.mjs latir --si-toca` en segundo plano. Con
   una herramienta de hasta 10 min (`BASH_DEFAULT_TIMEOUT_MS`) el lease no vence. *Desvío:* no hay proceso de fondo
   lanzado en SessionStart: si la sesión muere y el contenedor sigue vivo, ese proceso mantendría vivo un lease
   muerto; los hooks bastan. *Desvío:* late también en el PC si la sesión tomó el lease (una sesión manual que no
   latiera perdería su tarea a los 20 min).
4. **El zombi se detiene solo.** Un latido rechazado deja la marca «perdido». Desde ahí el hook bloquea `git push` y
   lanzar agentes («perdiste #N: termina sin tocar nada»), también si un `ls-remote` (caché de 60 s) muestra que la
   punta no es suya; `estado.mjs` no escribe; el Stop hook deja terminar. La guardia bloquea `git pull`, `rebase`, y
   `reset`/`merge` que nombren la rama de la tarea en curso (mezclar `origin/<integración>` sigue permitido; `merge-base`
   no cuenta), **solo sin humano y con el lease de esa rama tomado**: una persona, en el PC o en la nube, hace lo que quiera.
   El hook solo late y verifica la marca de la tarea de la **rama actual** (por el nombre de la rama, su número o su
   estado.json): una sesión que pasó a otra tarea, o un robo en el PC sin soltar, no mantiene vivo un lease ajeno, y la
   marca de una tarea cuya rama de lease ya no existe se borra. Si al soltar el lease resulta que ya no era suyo, el
   corte no sube el relevo.
   *Desvío:* el freno de push y agentes vive en el hook nuevo y no en la guardia, porque la guardia solo mira
   Bash/PowerShell y lanzar un agente es otra herramienta.
5. **Marca al morir.** La CLI de la nube (2.1.42) tiene el evento `StopFailure` (`error` ∈ rate_limit, overloaded,
   billing_error, …, con `error_details`); es «dispara y olvida». El hook `corte-sesion.mjs` deja la tarea en relevo
   («relevo de sesión · corte: límite de uso · reset <ISO>» si el texto trae la hora, o «· corte: error de la API (…)»),
   commitea solo `estado.json`, suelta el lease y sube la rama. El Stop con `stop_hook_active` hace lo mismo con «corte:
   la sesión terminó sin cerrar». No se pudo provocar un corte real por límite de uso en el ensayo: si el texto no trae
   la hora, rige el vencimiento del lease.
6. **Frenos con latido.** `frenos.mjs` trae los leases; `paraRetomar` no lista una tarea con el lease vivo y llama
   «quieta» a la que tiene el lease libre o vencido y 20 min sin commit; una rama sin lease conserva las 3 h
   (transición). `reanudar` de un relevo «corte: sin señal» o «terminó sin cerrar» cuenta como retoma (tope de 2); el
   límite de uso no.
7. **Relanzador sin modelo** (`scripts/fabrica/relanzador.mjs`, en `fabrica-vigia.yml`, que reemplaza el de :22; nació
   con cron `2,22,42 * * * *` y desde [DF-110](DF-110-vigia-30-min-y-cierre-tras-auto-merge.md) pasa cada 30 min, a los :07 y :37). Job `vigia` liviano (clon superficial, sin secretos ni environment) que decide; job
   `relanzar` (solo si hay algo, environment `fabrica`) que actúa: relevos sin reclamar 10 min, leases vencidos (primero
   suelta el lease por CAS, luego el relevo con push fast-forward: si algo late, no se toca), esperas liberadas, señales
   de tanda e issues sin rama (15 min de gracia: los hooks de inicio pueden tardar más de 6 min antes de `tomar`). Un
   relevo que la rama rechaza 3 veces se deja, con un aviso. Dispara la rutina «Fábrica» por `disparo.mjs` en modo automático
   (sin comentar, sin exigir remitente) hasta 3 por pasada y nunca la misma antes de 30 min (25 desde DF-110: menos
   que una pasada). Estado en la rama `fabrica-relanzador`. La medición de la cuenta principal (`motor.mjs vigia`)
   sigue una vez por hora (pasada de :22; desde DF-110, la de :07).
   **Cuenta sin cupo:** si tras un disparo no aparece latido ni commit en 20 min, «disparo sin vida»; dos seguidos =
   «cuenta sin cupo» (un aviso en el parte diario), una sola sonda por pasada y, con la hora de reset conocida, ninguna
   antes de reset + 2 min; la vida se ve apenas aparece un latido y entonces se dispara el resto.
   **Relevo al tiro:** `fabrica-relevo.yml` (push de un estado.json con «relevo» o « en espera» en el asunto, sin
   secretos) lanza `fabrica-vigia.yml` con el issue por `workflow_dispatch` (con `GITHUB_TOKEN` sí lanza el otro
   workflow, como ya lo hace el vigía con el motor de respaldo). *Desvío:* la concurrencia es `fabrica-vigia-<issue|pasada>`
   y `fabrica-relanzador-<issue|pasada>` y no la de `fabrica-disparo-<N>`: un job mueve varias tareas; lo que impide dos
   sesiones sobre la misma tarea es el lease, no la fila. El Reanudador de los :52 queda de respaldo.
8. **Que nadie choque.** Con un lease vivo de otro no se escribe nada en esa tarea: `fabrica-al-dia` (lee el lease por
   la API), `cuenta.mjs` y los cierres de `motor.mjs` se la saltan o sueltan el suyo; `fabrica-cierre.yml` borra
   `fabrica-latido/<N>` al cerrar el PR, solo si su último latido es de la rama de ese PR (una rama duplicada del mismo
   issue no le quita el lease a la otra). La instalación y el PR de actualización avisan si un workflow propio del
   proyecto tiene `on: push` sin filtro de ramas (correría con cada latido).

## Peor caso, antes y después

Con las pasadas cada 30 min de [DF-110](DF-110-vigia-30-min-y-cierre-tras-auto-merge.md) (al nacer eran cada 20 min:
entre paréntesis, el valor de entonces).

| Escenario | Antes | Después |
|---|---|---|
| Relevo planificado / cambio de turno | ≤ 60 min | 2–5 min (relevo al tiro); si falla el aviso, ≤ 10 + 30 (pasada) + atraso ≈ 45 min (40) |
| Corte con marca (StopFailure o Stop sin cerrar) | ~4 h | 2–5 min (el relevo dispara al tiro) |
| Muerte silenciosa / fin de contexto | ~4 h | ≤ 20 (vence) + 30 (pasada) + atraso del cron (~5) + arranque (~3) ≈ 60 min (50) |
| Límite de uso de la cuenta | ~4 h desde el reset | con la hora de reset: ≤ 35 min después del reset (25–30); sin ella: la sonda en ≤ 30 min (20) y el resto ≤ 65 min (45). Antes del reset nadie puede trabajar con esa cuenta (o se cambia de cuenta con fabrica-cuenta) |
| Dos o más tareas cortadas a la vez | hasta 5 h | 3 en la misma pasada; cada 3 más, +30 min (+20) |
| Issue nuevo cuyo disparo falló | ≤ 60 min | ≤ 15 (gracia) + 30 + atraso + arranque ≈ 55 min (40) |
| Rutina Reanudador deshabilitada | ∞ | igual ≤ 1 h (lo cubre Actions) |
| Actions caído | — | ≤ 20 + 60 + arranque ≈ 85 min con el Reanudador (límite conocido) |
| Dos sesiones sobre la misma tarea | posible | imposible sin robo explícito |

## Costo en minutos de GitHub Actions

Repos privados: cada job se cobra como mínimo 1 min (Linux, ×1). Por proyecto y mes: el job `vigia` corre
3 × 24 × 30 = **2.160 min** (antes, el vigía horario: 720); `relanzar` y `fabrica-relevo` corren solo cuando hay algo
(≈ 2 min por relevo o corte: ~60–100 min en un proyecto activo). Total ≈ **2.250 min/mes por proyecto**, unos 1.500
más que antes. El plan Free incluye 2.000 min/mes y Pro/Team 3.000 por cuenta: con varios proyectos privados se pasa.
Para bajarlo: el cron cada 30 min (`7,37 * * * *`) deja 1.440 min/mes y suma ~10 min al peor caso de la muerte
silenciosa (≈ 60 min); el relevo al tiro y los cortes con marca no cambian. Los commits de latido no gastan minutos
(ningún workflow los mira). **Así quedó desde el 8-dic-2026** ([DF-110](DF-110-vigia-30-min-y-cierre-tras-auto-merge.md)):
~1.440 min/mes el job `vigia`, ≈ 1.530 en total por proyecto.

## En todos los proyectos (actuales y futuros)

- **Cómo llega:** a los proyectos actuales, con `fabrica-actualizar.yml` (la versión 1.1.3); a los nuevos, con
  `instalar.mjs nuevo`. Todo es genérico: ramas, scope, prefijos, cadencias y umbrales salen de `factory.config.json`,
  y las claves nuevas (`motores.vigia.latido_min`, `vence_min`, `redisparo_min`, `relevo_sin_reclamar_min`,
  `disparos_por_pasada`, `sin_vida_min`) tienen su valor por defecto: el proyecto no tiene que agregarlas.
- **Lo propio no se pisa:** `settings.json` es parcial (la actualización cambia solo las claves de la fábrica —`hooks`,
  `env`— y conserva `permissions` y las demás); un workflow o hook que el proyecto personalizó se declara en
  `.fabrica/desvios.json` y la actualización no lo toca (`manifiesto.mjs verificar` lo informa como desvío). La config
  y las tareas en curso no se tocan. Lo prueba `instalar-latido.check.mjs` (instalación nueva y actualización desde una
  versión sin latido con permisos propios, un desvío y una tarea viva).
- **Transición con tareas en curso:** una rama sin lease es de la versión anterior y conserva las 3 h (frenos, relanzador
  y Reanudador). Una sesión nueva que ve su tarea «sin lease» con commit de hace menos de 3 h y sin espera no la toma
  (SKILL.md §1). Una sesión vieja (que no toma lease) que ve una tarea con commit reciente la deja, como siempre.
- **Si falta algo, degrada sin errores:** sin los secretos del disparo (`FABRICA_FIRE_URL`/`FABRICA_FIRE_TOKEN`) o sin
  rutina «Fábrica», el relanzador avisa una vez en el parte diario, no vuelve a intentar en 24 h y el Reanudador sigue
  de respaldo; con el motor de respaldo al mando o la factory en pausa, no mueve nada. En el repo de la propia fábrica
  (sin rutinas) el latido y el lease funcionan igual y el relanzador queda en ese aviso.
- **Qué hace falta por proyecto:** normalmente nada (los secretos del disparo ya están en el environment `fabrica`).
  Revisar el gasto de minutos de Actions (arriba) si el plan de la cuenta es justo.

**Agentes en segundo plano (1.1.6).** Un director que lanza agentes que vuelven en segundo plano termina su turno y espera
su aviso de fin (FA-159): la sesión sigue viva. Hasta 1.1.5 el segundo Stop de `cierre-director.mjs` la tomaba por
muerta y dejaba la tarea en relevo («corte: la sesión terminó sin cerrar») a los ~30 s; cada retoma repetía lo mismo y
a la tercera `reanudar` respondía RECHAZADO, con el trabajo de los agentes sin commit (una tanda quedó BLOQUEADA en la
fase «solo specs» con sus specs escritas). Desde 1.1.6 `latido.mjs` sella `.git/fabrica-agentes-activos` al lanzar un
agente (Agent/Task) y en cada herramienta de un subagente (`agent_id`/`agent_type`); con el sello de menos de
`AGENTES_VIVOS_MS` (10 min) el cierre no frena ni deja la tarea en relevo. Si la sesión muere de verdad, el sello
envejece y el lease vence solo: el relanzador la retoma como antes. Lo prueban `cierre-director.check.mjs`,
`latido.check.mjs` y `corte.check.mjs`.

**1.1.7.** C10 de `scripts/brain/verificar-brain.test.mjs` salió intermitente en el gate de la nube (suite completa en
paralelo: estado 0 o 1 sin la línea «RO en otras ramas»; sola, pasa) y dejó una tanda en espera por «falla ajena».
Ahora se reintenta hasta 2 veces y, si falla, su mensaje muestra el estado y el final de stderr para hallar la causa.
