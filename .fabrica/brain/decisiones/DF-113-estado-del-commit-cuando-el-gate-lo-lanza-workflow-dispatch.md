# DF-113 · El gate publica su resultado como estado del commit cuando lo lanza workflow_dispatch

**Fecha:** 15-dic-2026 · **Estado:** vigente · **Nace en la fábrica** (issue #41 de la fábrica) · versión 1.1.15

**Contexto.** Dos workflows lanzan `gate.yml` con `workflow_dispatch` porque el evento que lo dispararía lo produce
GITHUB_TOKEN y GitHub no crea runs por eventos de ese token: la acción `actualizar` (fabrica-actualizar.yml) tras abrir
el PR de una versión nueva, y fabrica-al-dia.yml tras mezclar la integración en la rama de un PR (F9 · DF-066). Con
la versión 1.1.12, 1.1.13 y 1.1.14 el PR de actualización quedó ocho veces `BLOCKED` «sin checks» en los cuatro
proyectos aunque el run lanzado hubiera salido verde en el mismo commit. Los datos (PR de actualización a 1.1.14 de uno de los proyectos, 15-dic-2026):

- el run por `workflow_dispatch` corre sobre el commit del PR y deja sus check runs `gate` y `secretos` en verde,
  pero GitHub no asocia esa check suite al PR, y el PR no la muestra ni la cuenta;
- el PR abierto con el token recibe además un run `pull_request` fantasma: cero jobs, nunca corre, y muere en
  `failure` cuando el PR se cierra. Es lo que el PR muestra como «sin checks»;
- cerrar y reabrir el PR desde la cuenta del responsable sí dispara un `pull_request` real. Son dos clics por PR
  por versión: justo lo que FA-189 · DF-111 quiere evitar.

**Decisión.** Solo cuando el evento es `workflow_dispatch`, cada job de `gate.yml` (`gate` y `secretos`) termina
publicando su resultado como **estado del commit** (`POST /repos/{repo}/statuses/{sha}`) con el **mismo nombre
que el check requerido** y el enlace al run: `success` si el job salió bien, `error` si se canceló, `failure` en
otro caso. Un estado del commit es del commit, no del evento, y el PR lo lee; el ruleset «ramas protegidas» cuenta un
estado y un check run del mismo nombre como el mismo requisito. El paso corre con `always()` y nunca falla el job:
si no pudo publicar, deja un aviso. `gate.yml` suma `statuses: write`; sigue sin secretos del repo y sin tocar nada
del proyecto. En `pull_request` y `push` no cambia nada.

**Lo que no se hace.** Un PAT o una GitHub App para abrir el PR (lo descarta el plan §7 y §10: solo el token del
workflow). Que la acción cierre y reabra el PR: lo haría con el mismo token y tampoco dispararía nada. Esperar antes de
lanzar el gate: la suite del `workflow_dispatch` no se asocia al PR aunque el PR lleve horas abierto (dispatch manual sobre
un PR de actualización abierto horas antes, 15-dic-2026).

**Cómo llega a los proyectos.** `gate.yml` es del núcleo de la llave de tanda (DF-107) y el instalador no escribe
workflows: la versión nueva lo trae en el manifiesto, pero en cada proyecto lo copia una sesión del PC con el OK del
responsable (FA-140), en su propio PR, como el `settings.json` de DF-111. Hasta que llegue, el PR de actualización se
destraba cerrándolo y reabriéndolo desde la cuenta del responsable.

**Comprobación pendiente.** La primera actualización que llegue a un proyecto con este `gate.yml` instalado debe
quedar `CLEAN` sola. Si el ruleset no contara el estado publicado con el token (el requisito está fijado a la app
GitHub Actions), la salida es cambiar en el ruleset la fuente del check a «cualquier fuente»; es un ajuste del
repo, del responsable.

**Consecuencias.** fabrica-al-dia.yml se beneficia igual: tras «update-branch» el PR también recibe los estados.
El issue #41 de la fábrica queda resuelto con esta versión. Regla práctica: cuando un workflow lanza a otro con
`workflow_dispatch` por culpa del token, el lanzado publica estados del commit; no se confía en la asociación al PR.
