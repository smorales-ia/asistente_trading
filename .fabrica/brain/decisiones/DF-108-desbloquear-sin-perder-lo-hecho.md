# DF-108 · Una tarea bloqueada se desbloquea y sigue donde quedó, sin rehacer lo hecho

- **Estado:** vigente · sale de la decisión 108 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** `bloqueada` deja de ser una etapa final. Una sesión aparte arregla la causa en la rama de integración,
trae ese arreglo a la rama de la tarea y corre `node scripts/fabrica/estado.mjs desbloquear <N> "<qué se arregló>"
[--desde <k>]`:
- en una tanda en construcción, los bloques `listo` quedan intactos (su commit y sus pruebas) y se reabren los demás
  desde el primero sin terminar, o desde `--desde k`. Un bloque PARCIAL por una spec BLOQUEADA no se reabre;
- una tarea suelta vuelve a la etapa donde se bloqueó. Si fue entre construcción y aprobación, vuelve a `construccion`
  con la vuelta 1;
- la tarea queda en relevo (`relevo de sesión · desbloqueada: …`) y el Reanudador la toma primero en su próxima corrida;
- el tope es 3 desbloqueos por tarea. Pasado eso, la decide el responsable.

**El PR borrador no se cierra**, porque cerrarlo borra la rama y lo avanzado. Cerrarlo y volver a poner la etiqueta
queda solo para quien quiera empezar de cero. El procedimiento está en la skill `fabrica` §Desbloqueo.

**Autoreparación antes de la tanda siguiente (FA-187).** Por defecto, `desbloquear` sigue desde el bloque que se
bloqueó, sin reabrir los PARCIAL anteriores. Cuando una tanda termina sus bloques, `estado.mjs reparaciones <N>` lista
los PARCIAL y bloqueados sin resolver. Cada uno se rehace con `estado.mjs reabrir <N> <k> "<qué se arregló>"` o se
anota con `estado.mjs reparar <N> <k> "<cómo>"`: «arreglado: <PR>», «decisión #<issue>», «cierre: …» o «tanda <L>:
…». Mientras quede alguno, `crear-issues.mjs` no crea la tanda siguiente de la llave. El procedimiento está en la skill
`fabrica` §Autoreparación.
