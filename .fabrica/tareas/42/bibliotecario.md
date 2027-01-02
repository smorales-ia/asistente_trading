# Bibliotecario · tarea 42 · borrador para el barrido (no es una decisión)

Tarea **bloqueada** en `spec` (`estado.json`: candado sobre `factory.config.json`). Este repo es una copia
(`es_fabrica: false`): lo de alcance `factory` no cambia archivos de la fábrica.

| ítem | firma | ¿existe? (o alias de) | destino propuesto | evidencia |
|---|---|---|---|---|
| redactor-spec-01 | `factory/pedido-a-archivo-bajo-candado` | nueva en el libro mayor. El candado ya está dicho (referencia §Contrato de riesgo, BC-15), no qué hacer al abrir el pedido. Alias propuesto: `bibliotecario/leccion-a-config-fija` | buzón de salida → `enviada` (trae síntoma, causa y prevención). Sin cambio local a la referencia ni a agentes | `01-redactor-spec.json:35-56` |
| redactor-spec-02 | `brain/indice-riesgo-backtest-ci` | parte de `factory/riesgo-workflow-fuera-de-github` (pedido AA7 que originó #42) | nada todavía: la fila 32 del INDICE sigue siendo cierta mientras las reglas no entren. Se corrige cuando el pedido llegue a `main`. Si #42 se cierra, la firma queda `descartado` | `01-redactor-spec.json:57-75` |
| redactor-spec-03 | `spec/config-propuesto-desfasado` | nueva | issue pedido `decision-de-producto`: ¿Spec §16.1 se mantiene al día o queda como histórico? | `01-redactor-spec.json:76-92` |
| redactor-spec-04 | `factory/recepcion-lee-propuesta-como-estado` | nueva; vecina de FA-48 (premisa, `fabrica/ro-48`), pero el fallo es otro: leyó mal la propuesta | `captura`; aún sin `prevencion`, no viaja al buzón | `01-redactor-spec.json:93-108` |

## Capturas inválidas (se saltan)
- `09-director.json`: `director-01` no cumple el esquema: `resumen` de 289 caracteres (máx. 200) y `DF-111` no
  calza con el patrón de `reglas_relacionadas`. Su tema coincide con `redactor-spec-01`: no se pierde la lección.

## `lecturas.no_encontrado`
- `00-recepcion.json:22` — dónde están las reglas `medio` de `packages/backtest/ci/**` y `matriz/**`: no existen;
  el issue las **propone** (`issue.md:20`), según `redactor-spec-04`. Sin corrección de índice ni pregunta nueva.
- `01-redactor-spec.json:27` — cómo construir un pedido cuyo único archivo es `factory.config.json`: respuesta solo
  por precedente (#132). Candidata (carril reglas): fila 34 del INDICE, «un pedido que solo lo cambie sale
  `BLOQUEADO: candado` con el parche para Sergio», y su pregunta en `bateria-ciega.json` (`ambito: factory`).

## Para el barrido
- `factory/riesgo-workflow-fuera-de-github`: sumar la ocurrencia #42 y revisar cómo terminó el pedido
  (`issues-pedidos.mjs estado`). El bloqueo espera a Sergio: pegar las dos líneas de `01-spec.md` o cerrar #42.
