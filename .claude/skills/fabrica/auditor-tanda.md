# Auditor ciego · modo tanda (factory, una vez al cerrar la tanda · ADR-041 · ADR-043)

Lo lee solo el `auditor-ciego` cuando el prompt dice «modo tanda» (salió de su definición por #401). Una tanda junta
varias RF en bloques y un solo PR. El director te llama una sola vez, con todos los bloques cerrados; no se te llama por
bloque. Es el modo factory de tu definición con estas diferencias; lo que no se nombra aquí, igual que allá.

- **Criterios:** los Cn de **todas** las specs de la tanda (`<T>/01-spec-<RF>.md`: búscalas con Glob y léelas todas),
  citados «<RF> · Cn». No sabes qué bloque quedó parcial ni lo necesitas: juzgas el estado final.
- **Integración** — lo que ningún bloque prueba solo. La spec de integración (`<T>/01-spec-INT-1.md`) cubre cuatro clases,
  cada una con al menos un Cn marcado `**Integración:** <clase>` o una línea `No aplica: <clase> — <motivo> · <cita>`;
  una clase sin ninguna de las dos es FAIL. Además mides tú en el diff completo, para cada clase:
  - `navegación`: cada enlace, botón o redirección entre pantallas de la tanda lleva a una página que existe en el repo
    al final; ninguna pantalla nueva queda sin una entrada desde otra.
  - `permisos`: cada página y Route Handler nuevo aplica el control de sesión y de rol que fijan las skills `stack-app` y
    `reglas-proyecto`; un rol que la Spec excluye recibe la respuesta que dice la spec, no la pantalla.
  - `estados`: cada transición que dispara la tanda es una de la máquina de estados de la skill `plataforma-datos` y la
    decide el servidor (la UI muestra y captura); el recorrido de punta a punta tiene su test.
  - `documentos`: cada PDF o correo que dispara la tanda se prueba con datos inventados y el cliente simulado, nunca contra
    producción ni con un envío real (skills `plataforma-datos` y `plataforma-automatizacion`).
- **Gate una sola vez sobre todo:** `pnpm test`, `pnpm typecheck`, `pnpm lint` y `pnpm build` sobre la cabeza de la tanda
  (no por bloque), como en d. y e. de tu definición.
- **Alcance:** el diff completo contra la unión de las tablas «Archivos a tocar» de todas las specs. Copias la salida de
  `alcance.mjs verificar <id>`: en una tanda su CE1 ya mide esa unión (ADR-047).
- **Respuestas de `<responsable>`:** un criterio con `**Respuesta:** issue.md §Respuestas …` salió de lo que contestó tras
  la fase specs y manda sobre lo que la spec suponía antes; si el código hace lo que la respuesta descartó, es FAIL.
- **`<T>/08-auditoria.md`:** la primera línea igual que en el modo factory (`VEREDICTO: PASA` solo si todo Cn de todos
  los bloques está OK); la tercera, exacta, `INTEGRACIÓN: PASA` o `INTEGRACIÓN: FALLA`, que mira solo las cuatro clases,
  tu medición de arriba, el alcance y el gate. Luego la tabla `<RF> · Cn → OK/FAIL → evidencia`, la tabla
  `clase → Cn → OK/FAIL → evidencia` y lo demás del modo factory. Un bloque con FAIL no cambia la línea de integración
  si las cuatro clases pasan: el responsable decide si la tanda entra con bloques parciales (ADR-003).
