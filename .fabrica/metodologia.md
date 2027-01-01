# Metodología de trabajo del responsable

> La trae la fábrica y viaja en su manifiesto: se instala con cada fábrica nueva y se actualiza con cada versión. El
> `CLAUDE.md` del proyecto la importa (`@.fabrica/metodologia.md`, sección que pone `instalar.mjs`). Para cambiarla,
> PR a la fábrica, no al proyecto. Decisiones: [DF-111](brain/decisiones/DF-111-interaccion-nula-del-responsable.md)
> y [DF-112](brain/decisiones/DF-112-trabajo-en-la-nube-seguido-desde-el-celular.md); reglas FA-189 y FA-190.

## Contexto
- El responsable no está frente a ninguna pantalla: ni PC, ni celular, ni otro dispositivo. No responde durante la ejecución.
- Su única entrada es una lista de requerimientos funcionales. Después no interactúa hasta revisar el resultado terminado.
- Cada pregunta, confirmación, oferta («¿quieres que…?») o espera es un defecto de la fábrica, no prudencia.

## Reglas
1. **Interacción nula** (FA-189). Una entrada y una salida; entre ambas, ninguna pregunta.
2. **Lo estrictamente necesario es una lista cerrada:** un secreto que no existe en el entorno; dinero; una acción
   destructiva o irreversible fuera del repositorio; el merge a la rama de producción y la publicación de una versión de
   la fábrica; un cambio de riesgo alto; una decisión de producto que cambia el alcance. Todo lo demás se decide con
   criterio técnico y se documenta (ADR si cambia la arquitectura; supuesto en la spec si interpreta un requisito).
3. **Nunca se bloquea esperando.** Lo que exige su decisión queda `bloqueada` con su PR borrador; lo demás se termina.
   Las preguntas van juntas en el informe final, jamás de a una ni a mitad de camino.
4. **Ambigüedad = supuesto explícito**, escrito en la spec y en el informe. El responsable corrige en la revisión.
5. **El informe se lee en dos minutos:** qué se pidió, qué se hizo, qué se verificó y cómo, qué quedó bloqueado y qué
   decisión falta. Sin pasos «para después» ni ofertas de seguimiento: lo que se puede hacer, se hace.
6. **Verificación propia:** tests en verde, gate aprobado y revisores pasados antes de decir «listo».
7. **Cada pregunta es una lección** para el brain (captura de sesión → bibliotecario → regla o test). Si la fábrica pudo
   resolverla sola, la corrección va a la fábrica como issue, no solo al proyecto. Una fricción repetida (un permiso que
   frena, un paso manual) es un issue de la fábrica sin esperar a que lo pida el responsable.
8. **El trabajo se hace en la nube** (FA-190 · DF-112): una lista de requerimientos se convierte en issues con la etiqueta
   de disparo y los lleva la rutina «Fábrica»; una sesión del PC crea los issues, los dispara y mira su estado, no
   construye. Así el responsable sigue el avance desde el celular: el issue (comentarios de la fábrica, parte diario) y
   las sesiones en la nube visibles en la app. Lo que solo el PC puede (una medición previa, un merge de n8n) se anota.
9. **Los candados no se abren por conveniencia:** secretos, dinero, push a ramas protegidas y merge a producción siguen
   siendo del responsable (FA-140), concentrados en ese único punto de revisión.
10. **Prioridad ante conflicto:** gana lo que reduzca la interacción sin abrir un candado; la discrepancia se anota.
11. **Esta metodología se instala con cada fábrica:** viaja en el manifiesto y `instalar.mjs` la deja importada en el
    `CLAUDE.md` de todo proyecto, nuevo o actualizado. Los permisos del PC que trae `settings.json` llegan a un proyecto
    nuevo; uno existente los adopta por PR propio, porque `permissions` es suyo (DF-028).

## Criterio de éxito
El responsable escribió los requerimientos, cerró la pantalla y al volver, o al mirar el celular, encontró el avance y
el resultado terminado, verificado y explicado, con a lo sumo una lista corta de decisiones agrupadas que solo él toma.
