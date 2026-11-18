# Decisiones (ADR)

Una decisión por archivo, ~15 líneas: fecha, quién decidió, estado, dónde está normada, contexto, decisión y
consecuencias. Las decisiones de **producto** se normalizan en la Spec (§2.3 DE-xx, §15 D-xx); el ADR solo deja
constancia y apunta a la sección. Las de arquitectura u operación viven aquí.

## Decisiones de este repo

Un ADR nuevo toma el número siguiente a la última fila de esta tabla. Si la fábrica trae después un ADR heredado con
ese número, se renumera el de este repo antes de citarlo (los heredados no se renumeran).

| ADR | Decisión | Fecha |
|---|---|---|
| [001](ADR-001-fabrica-supabase-dev-qa-prd.md) | La fábrica se instala en este repo; Supabase es la plataforma de datos y el cerebro; ambientes dev → qa → prd (prd se crea al pasar a producción) | 17-nov-2026 |
| [002](ADR-002-backtest-en-typescript.md) | El backtest se escribe en TypeScript: una sola implementación (`radar-core`) para backtest y radar (DE-02) | 17-nov-2026 |

## Heredadas de la fábrica

Decisiones tomadas en `smorales-ia/if-ejecutiva` que los agentes, skills, hooks y plantillas de la fábrica citan por
número ([fabrica](../fabrica.md) §Lo heredado). Conservan su número y su nombre de archivo; aquí hay un resumen y el
puntero al texto completo. Lo que nombren del proyecto de origen no aplica al Radar. Los saltos de numeración son
esperados (`brain:check` los avisa).

| ADR | Decisión | Fecha |
|---|---|---|
| [003](ADR-003-visador-tanda-unica.md) | IF-04 como una tanda: un PR, fase «solo specs» y bloques por dependencia (actualizado por DT1); ensayo T8 y 4 arreglos antes del Visador | 28-oct · 2 · 3-nov-2026 |
| [004](ADR-004-ambientes-dev-qa-prd.md) | Ambientes dev → qa → prd; base PRUEBAS con los mismos IDs | 26-oct-2026 |
| [005](ADR-005-doppler-secretos.md) | Doppler guarda los secretos; la nube solo ve dev; prd no sincroniza | 26–29-oct-2026 |
| [006](ADR-006-repo-privado-ramas-protegidas.md) | Repo privado, ramas protegidas y auto-merge a dev | 29-oct-2026 |
| [007](ADR-007-software-factory.md) | Software Factory 100 % nube, solo modelos Claude | 29-oct-2026 |
| [008](ADR-008-guardia-de-comandos.md) | Guardia que revisa cada comando completo | 29-oct-2026 |
| [011](ADR-011-mapa-spec-y-verificacion-brain.md) | Mapa generado de la Spec y verificación automática del brain | 29-oct-2026 |
| [012](ADR-012-brain-que-aprende.md) | Brain que aprende solo: capturas, un bibliotecario y dos carriles de PR | 29-oct-2026 |
| [014](ADR-014-gate-de-ci.md) | Gate de CI en GitHub Actions y build que valida tipos | 29-oct-2026 |
| [015](ADR-015-harness-de-la-factory.md) | Harness de la factory: agentes, director, riesgo y auto-merge | 30-oct-2026 |
| [016](ADR-016-dev-sin-autorizacion.md) | Dev se publica solo; qa y producción con el OK de Sergio | 30-oct-2026 |
| [020](ADR-020-frenos-de-la-factory.md) | Frenos de la factory: avance en GitHub por etapa, tope de 5 PR y reserva de archivos | 31-oct-2026 |
| [021](ADR-021-motor-en-la-nube.md) | Motor de la factory en la nube: disparo por etiqueta, reanudador y PR por REST | 31-oct-2026 |
| [022](ADR-022-factory-solo-en-la-nube.md) | La factory corre solo en la nube: sin modo «desde el PC»; gate una vez por tarea | 31-oct-2026 |
| [023](ADR-023-carril-corto.md) | Carril corto: un script decide qué etapas y revisores corre cada tarea (sin-codigo / sin-ui / completo) | 1-nov-2026 |
| [024](ADR-024-pedido-como-dato.md) | El pedido llega como dato (`issue.mjs`), candado por agente y 3 reglas más del guardia (AM8) | 1-nov-2026 |
| [026](ADR-026-issues-pedidos.md) | Issues que pide el bibliotecario y los crea GitHub; circuito «lección a código» con el clic de Sergio (AA7) | 1-nov-2026 |
| [027](ADR-027-hooks-de-cierre-y-topes.md) | Hooks que no dependen de la memoria del modelo (permisos en la nube, cierres del constructor y del director, salidas resumidas) y topes por agente; revisor de riesgo a Opus (AM9) | 1-nov-2026 |
| [028](ADR-028-portabilidad.md) | Portabilidad: lo propio del proyecto en `factory.config.json` (lector `config.mjs`), 4 skills de proyecto de nombre fijo y reglas de la factory FA-nn (inventario, AA10) | 1-nov-2026 |
| [031](ADR-031-scripts-leen-config.md) | Scripts, workflows y hooks de la factory leen `factory.config.json`; `portabilidad.check.mjs` en el gate (AA11) | 2-nov-2026 |
| [032](ADR-032-skills-de-proyecto.md) | Las 4 skills de proyecto; agentes, skills y plantillas sin nombrar el proyecto; `portabilidad.check.mjs` también los revisa (AA12) | 2-nov-2026 |
| [033](ADR-033-adjuntos-conversion.md) | Adjuntos de un pedido: `adjuntos.mjs` baja y convierte Word, Excel, PowerPoint y txt en Node puro; descarga inyectable hasta AD2 (AD3) | 2-nov-2026 |
| [035](ADR-035-adjuntos-cercado-y-riesgo.md) | Adjuntos de un pedido: cercados como dato ([VISIBLE]/[OCULTO]), sin RUT, correos ni teléfonos, una clave bloquea, órdenes escondidas a revisión, solo `INDICE.md` entra al repo y lo demás es riesgo alto (AD4) | 2-nov-2026 |
| [036](ADR-036-quien-lee-los-adjuntos.md) | Adjuntos de un pedido: quién los lee (recepción, redactor, revisores UX/UI/seguridad) y cómo los cita la spec (fuente «Pedido» solo para el detalle) (AD5) | 2-nov-2026 |
| [037](ADR-037-avisos-y-freno.md) | Lo que ve el responsable: «Veo N archivos», «Lo que entendí» (`fabrica-avance.yml`), freno quitando la etiqueta y PR cerrado sin mergear (AD6) | 2-nov-2026 |
| [038](ADR-038-robot-de-capturas.md) | Robot de capturas: fotos a 375 y 1280 px en cada PR con pantallas (Chrome del runner, sin dependencias), medidas automáticas y el revisor UI mirándolas (C5) | 2-nov-2026 |
| [039](ADR-039-manifiesto-y-guardia-con-config-remota.md) | Manifiesto de archivos de la factory (`.fabrica/VERSION` + `manifiesto.json`, chequeo en el gate) y guardia que lee `factory.config.json` de la rama de integración del remoto (AA13) | 2-nov-2026 |
| [040](ADR-040-documento-con-varios-pedidos.md) | Documento con varios pedidos: sin decir cuál, la recepción se frena con la lista; con «sepáralas», un issue hijo por punto (`origen:pedido`, sin duplicar, sin `fabrica`); retoques de una pantalla = uno (AD7 · DD2) | 2-nov-2026 |
| [041](ADR-041-modo-tanda.md) | Modo tanda de la factory: `tanda` en `estado.json`, fase «solo specs», etapas 2–6 por bloque y bloque PARCIAL que no detiene la tanda (T1 · T2 · T4) | 2-nov-2026 |
| [042](ADR-042-tandas-reanudacion-y-reserva.md) | Tandas: `frenos.mjs bloque` dice qué bloque retomar, relevo cada 3 bloques sin candado de 3 h, y la tanda reserva los archivos de todos sus bloques y gana a las tareas sueltas (T3 · T5) | 2-nov-2026 |
| [043](ADR-043-cierre-de-una-tanda.md) | Cierre de una tanda: bloque de integración (4 clases), auditoría de toda la tanda con `INTEGRACIÓN: PASA\ | FALLA`, riesgo alto siempre y tabla por bloque en el PR (`tabla-tanda.mjs`) (T6 · T7) |
| [044](ADR-044-descarga-de-adjuntos-plan-b.md) | Descarga de adjuntos: la sesión de la nube no puede (403/404); plan B (DD9) con un PAT clásico en un workflow; sin `--desde`, BLOQUEADO con causa clara; AD1 sigue fuera (AD2) | 2-nov-2026 |
| [046](ADR-046-plan-b-adjuntos-workflow.md) | Plan B de los adjuntos: el workflow `fabrica-adjuntos` (etiqueta de disparo o «Run workflow», pase `FABRICA_ADJUNTOS_PAT` solo en el environment `fabrica`) los deja en la rama `adjuntos/<N>`; el director los trae con `adjuntos-rama.mjs traer`; `fabrica-cierre` borra la rama; vuelve AD1 | 3-nov-2026 |
| [047](ADR-047-respuestas-espera-y-avisos.md) | Las respuestas de Sergio en el issue se aplican: `estado.mjs respuestas` rehace TODAS las specs si el issue cambió (`tanda construir` lo exige); aviso en el issue cuando una tarea queda en espera (`fabrica-espera.yml`); CE1 de una tanda con la unión de sus specs; «Lo que entendí» tolerante | 3-nov-2026 |
| [049](ADR-049-tanda-sin-requisitos-y-senal.md) | Una tanda sin requisitos de la Spec (solo INT-1, o un ID que el mapa no tiene) se frena en la recepción; la tanda que espera respuestas tras «solo specs» se revisa sin el candado de 3 h (señal ≤ 2 h) | 3-nov-2026 |
| [051](ADR-051-reanudar-esperas-sin-candado.md) | Una tarea EN ESPERA (reserva o cupo) se revisa en cada vuelta del reanudador sin el candado de 3 h, y re-etiquetar su issue abre una sesión que la retoma sin borrar la rama (ensayo AD8, #200) | 3-nov-2026 |
| [052](ADR-052-remoto-al-dia-al-arrancar.md) | En la nube, un hook SessionStart (`remoto-al-dia.mjs`) trae el remoto y su HEAD antes del primer comando, para que la guardia de ADR-039 no bloquee el arranque de cada rutina; la guardia no cambia sus reglas | 3-nov-2026 |
| [057](ADR-057-fabrica-sin-trabas-hacia-dev.md) | La factory llega sola a dev: mezcla de dev antes de probar (unión si ambos lados solo agregan), conflicto en el PR = otra vuelta (tope 3), auditoría vigente tras una mezcla limpia, nivel efectivo = mayor entre script y juicio, riesgo medio con auto-merge a dev (alto sigue con Sergio), reanudador cada hora | 5-nov-2026 |
| [059](ADR-059-formulario-minimo-de-ingreso.md) | Formulario mínimo de ingreso: una pantalla de dos bloques en el orden del cliente, nada obligatorio, tasador al crear (misma lógica de «Asignar Tasador»), RN-44 con dirección, comuna y un teléfono, contactos con dos teléfonos, documentos subidos al crear, correo al tasador con enlaces que abren y catálogos de comunas, empresas y la tabla nueva `M_Ejecutivos`; lo oculto queda en la base (C-03 a C-08 · desde la Spec 1.9.28) | 5-nov-2026 |
| [060](ADR-060-motor-de-respaldo-entre-cuentas.md) | Motor de respaldo entre cuentas: GitHub Actions con la credencial de otra cuenta en un solo secreto (environment `fabrica-respaldo`), interruptor único (etiqueta `fabrica-motor-respaldo`), vigía horario que reemplaza al reanudador y cambia solo con histéresis (`FABRICA_MOTOR_AUTO`), App propia para escribir en GitHub; vigente al llegar a `main` (plan) | 5-nov-2026 |
| [063](ADR-063-pedidos-llegan-solos-a-dev.md) | Que los pedidos lleguen solos a `dev`: el cupo cuenta aparte los PR con `revision-sergio` y `[BLOQUEADO]` (`frenos.tope_revision`), el rodaje de adjuntos DD5 da medio y no alto, la espera se actualiza en cada vuelta (`esperar` → `SIN CAMBIOS`), un gate rojo en archivos ajenos se mezcla con `dev` y se repite en vez de bloquear, las specs hermanas citan `→ #N · §` con dueño comprobado y la recepción bloquea por «medición previa» (enmienda ADR-020 A3 y ADR-035 DD5) | 6-nov-2026 |
| [066](ADR-066-fabrica-parte-de-lo-vigente.md) | La fábrica parte de lo vigente: una plantilla copia de producción parte de la versión más alta de `dev` y CE4 falla si borra una imagen, `cid:`, enlace o variable que la spec no nombra (con aviso de comparar con producción); `fabrica-al-dia.yml` mezcla `dev` en los PR de tareas cerradas y relanza el gate, la etiqueta `actualizar-rama` lo pide en un borrador y un PR con conflicto recibe `conflicto-dev` y el aviso de por qué no corre el gate (F9 · F10 · F12 · F14) | 7-nov-2026 |
| [067](ADR-067-cola-de-pedidos-sin-trabas.md) | Cola de pedidos sin trabas: el cupo de trabajo cuenta solo los PR que van a entrar solos (los que tienen conflicto o llevan 1 h listos sin auto-merge, y sin GitHub las cerradas que no entran en 2 h, van a la cola de revisión), una tarea bloqueada no reserva archivos, las esperas ya liberadas se retoman primero y se marcan en el parte, y un arreglo de la propia fábrica que entra a `dev` también pone al día y repite el gate de las tareas bloqueadas (F4 · F5 · F11; enmienda ADR-063 y ADR-066) | 7-nov-2026 |
| [070](ADR-070-merge-n8n-desde-el-pc.md) | Claude puede mergear a `dev` los PR del plan n8n desde el PC de Sergio: forma exacta `gh pr merge <rama> --repo <repo> --merge`, nunca sin humano, la guardia consulta GitHub (abierto, hacia `dev`, en verde, sin `revision-sergio`) y rechaza los que tocan las reglas de la fábrica; qa y main siguen con el clic de Sergio (enmienda ADR-008) | 7-nov-2026 |
| [075](ADR-075-fabrica-reconoce-ramas-claude.md) | La fábrica reconoce sus tareas en ramas `claude/*` (sesión en la nube): `fabrica-cierre.yml`, `disparo.mjs` y `avance.mjs` las aceptan solo si traen `.fabrica/tareas/<id>/estado.json` con su propia rama, y sacan el número del issue de ese `id` (issue #459; extiende ADR-006, ADR-021, ADR-037 y ADR-051) | 9-nov-2026 |
| [092](ADR-092-cambio-de-cuenta-parte-al-tiro.md) | El cambio de cuenta de Claude es un botón (workflow `fabrica-cuenta`): deja la cuenta en la etiqueta `fabrica-cuenta-pro`, pone en relevo lo cortado y llama a la Fábrica de la cuenta nueva al tiro | 16-nov-2026 |
