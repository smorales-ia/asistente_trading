# DF-144 · El gate del `push` no traba una promoción, y el triple pase de entorno no arrastra a los instaladores

- **Estado:** vigente · sale de la decisión 144 del proyecto de origen (tabla en el [README](../README.md))

**Decisión (dos arreglos, los dos medidos el 18-dic-2026).**

1. **El nombre de los jobs del gate cambia con el evento.** En `.github/workflows/gate.yml`, `gate` y `secretos`
   publican `${{ github.event_name == 'push' && '<job> (push)' || '<job>' }}`. Así el contexto requerido lo publica
   solo el `pull_request` y el `workflow_dispatch` (que además deja el resultado como estado del commit, DF-113, para
   el PR que abre la actualización); el `push` publica «gate (push)» y «secretos (push)», conserva su verificación y su aviso,
   y ya no puede trabar nada. **Por qué:** los check runs cuelgan del commit, no de la rama, una rama de promoción
   apunta al mismo commit que la de origen, y para un contexto requerido GitHub exige que *ningún* check run con ese
   nombre esté en rojo, no que el último lo esté (el «último gana» solo vale dentro de una misma check suite). Un gate
   de `push` que murió en un corte de Actions dejaba bloqueada una promoción cuyo propio gate estaba verde. **Cuesta
   cero minutos de Actions:** no agrega ni quita corridas.
   **Riesgo y su defensa:** el nombre pasa a ser una expresión, y un typo en la rama del `pull_request` dejaría a todos
   los PR esperando para siempre un contexto que nadie publica, sin una pista en pantalla. Por eso va con una prueba en
   `scripts/fabrica/config.check.mjs` que compara la línea `name:` entera, letra por letra, contra el valor exacto de
   cada job. Esa prueba no se relaja ni se hace tolerante.

2. **`LEE_ENTORNO` de `scripts/fabrica/entorno.check.mjs` se acota a los nombres de `VARIABLES`.** Sale el
   `process.env` a secas, que metía en el triple pase a `instalar-nuevo`, `proyecto-minimo`, `ciclo-instalacion`,
   `vuelta-fabrica` y `relanzador`: levantan proyectos de prueba completos y apenas le pasan el entorno a un hijo. El
   conjunto baja de 25 archivos a 14. **Medido:** acotado, el archivo entero con sus tres pasadas corre en 280 s en el
   PC del responsable y queda verde, contra más de 10 min que tardaba una sola pasada del conjunto viejo en la misma
   máquina; en CI los tres pases costaban 14,8 de los 20,3 minutos de `test:hooks`.
   **Lo que se pierde, sin adorno:** un `*.check.mjs` que dependa del entorno sin nombrar ninguna variable de
   `VARIABLES` deja de correr en los tres entornos simulados (sigue corriendo una vez, en el entorno real de quien
   lanza `test:hooks`). Se acepta porque `VARIABLES` es la lista única de lo que varía entre el PC, la nube y el
   respaldo: cuando aparezca una variable nueva se agrega ahí y todo lo que la nombre vuelve a quedar cubierto. Siguen
   en el conjunto `sin-humano.check.mjs` y `estado.check.mjs`, los dos que causaron la falla original de F1 (DF-068),
   y su prueba lo exige.

**Lo que esta decisión no toca.** Tratar como liviano también el `push` a las ramas de promoción y de producción: toca
la verificación de lo que va a producción, DF-071 lo descartó expresamente y es del responsable.

**Cómo llega a cada proyecto.** `gate.yml` es un workflow, y el instalador de la fábrica no escribe workflows: a cada
proyecto lo copia una sesión del PC con el OK del responsable, en su propio PR (FA-140). Los dos scripts sí viajan con
la versión, por el manifiesto.
