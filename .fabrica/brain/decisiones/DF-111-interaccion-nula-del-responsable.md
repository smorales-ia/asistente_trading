# DF-111 · El responsable no está frente a la pantalla: interacción nula, una entrada y una salida

- **Estado:** vigente · nace en la fábrica (versión 1.1.11; decisión del responsable del 14-dic-2026). Da forma a lo
  que ya hacía el director («nunca preguntas», [DF-007](DF-007-software-factory.md),
  [DF-016](DF-016-dev-sin-autorizacion.md)) y lo extiende a toda sesión, también a las manuales del PC. Regla: FA-189.

**Problema.** El responsable no tiene tiempo frente a ninguna pantalla: ni PC, ni celular, ni otro dispositivo. Entrega una
lista de requerimientos funcionales y no vuelve hasta revisar el resultado terminado. La fábrica en la nube ya no
pregunta (hook `nube-sin-preguntas.mjs`), pero una sesión manual sí lo hacía: confirmaciones de a una, ofertas de
seguimiento («¿quieres que…?»), preguntas a mitad de camino que dejaban el trabajo detenido horas. Cada una de esas
esperas es un defecto de la fábrica, no una muestra de prudencia: el trabajo no avanza y el responsable vuelve a
encontrar una pregunta en vez de un resultado.

**Decisión.**
- **Una entrada y una salida.** La entrada es el pedido (issue, documento o lista de requerimientos); la salida es el
  resultado terminado, verificado y explicado. Entre ambas no hay preguntas, confirmaciones ni ofertas.
- **Lo «estrictamente necesario» es una lista cerrada:** un secreto que no existe en el entorno; dinero (pagos, compras,
  cuentas); una acción destructiva o irreversible fuera del repositorio; el merge a la rama de producción y la publicación
  de una versión de la fábrica; un cambio de riesgo alto (tabla de riesgo); una decisión de producto que cambia el
  alcance del pedido. Todo lo demás se decide con criterio técnico y se documenta (ADR del proyecto si cambia la
  arquitectura; supuesto en la spec si interpreta un requisito).
- **Nunca se bloquea esperando.** Si algo de la lista aparece a mitad de camino, se termina todo lo que no depende de
  ello; lo que sí depende queda `bloqueada` con su PR borrador (DF-108 para seguir donde quedó) y la pregunta se anota.
  Las preguntas se juntan en un solo lugar: el resumen final de la tarea (el que lee el responsable en cada commit) o,
  en una sesión manual, el informe de cierre. Jamás de a una.
- **Ambigüedad = supuesto explícito.** Un requisito ambiguo se construye con la interpretación más probable y el supuesto
  escrito en la spec y en el informe; el responsable corrige en la revisión. Lo que la Spec no cubre y es producto
  sigue siendo BLOQUEADO (DF-007): el supuesto interpreta, no inventa requisitos.
- **El informe se lee en dos minutos:** qué se pidió, qué se hizo, qué se verificó y cómo, qué quedó bloqueado y qué
  decisión falta (solo si la hay). Sin pasos «para después» ni ofertas de seguimiento: lo que se puede hacer, se hace.
- **Verificación propia.** Nada se declara terminado sin tests en verde, gate aprobado y revisores pasados (DF-014). El
  responsable revisa resultados, no procesos.
- **Cada pregunta es una lección.** Toda pregunta que hubo que hacer, todo reintento y toda espera entran a la captura
  de la sesión y al barrido del bibliotecario (DF-012). Si la fábrica pudo resolverla sola, la corrección va a la fábrica
  (issue con la etiqueta de disparo en el repo de la fábrica), no solo al proyecto. Una fricción repetida (un permiso
  que frena, un paso manual) es un issue de la fábrica, sin esperar a que lo pida el responsable.
- **Los candados no se abren por conveniencia.** Nada de lo anterior relaja DF-006 (ramas protegidas), DF-008 (guardia
  de comandos), DF-020 (frenos), FA-140 (OK en el mismo turno para lo delicado en una sesión manual) ni el manejo de
  secretos. Esos puntos son exactamente el momento de revisión del responsable, concentrados en un solo lugar.
- **Prioridad ante conflicto.** Si una instrucción de un proyecto choca con esta decisión, gana la que reduzca la
  interacción sin abrir un candado, y la discrepancia se anota en la captura de la sesión para que la fábrica la resuelva.

**Qué cambia en la fábrica.** FA-189 en `reglas.md` (tema método) y su fila en la tabla «FA que todo agente cumple» de la
skill `fabrica` (`referencia.md`); la regla «Nunca preguntas» del director la cita. El hook `nube-sin-preguntas.mjs` y
el flujo de bloqueo (DF-108) no cambian: ya eran esta decisión en la nube.

**Qué no cambia.** El director sigue sin mergear y sin decidir producto; una tarea sin requisitos claros sigue BLOQUEADA.
Lo que cambia es cuándo y cómo llegan las preguntas: juntas, al final, sin frenar lo demás.

## En todos los proyectos

Llega con la actualización (1.1.11). Cada proyecto la refleja además en la sección «Cómo trabajar» de su `CLAUDE.md`
(una línea: el responsable no está frente a la pantalla; lo bloqueado no frena lo demás; las preguntas van juntas al
final), porque ese archivo lo lee también una sesión manual que no carga la skill `fabrica`. Para que una sesión del PC
no se detenga por permisos, la configuración de permisos y hooks del proyecto (`.claude/settings.json`) debe permitir lo
que la fábrica hace sola; una regla escrita no quita un prompt de permiso, la configuración sí.
