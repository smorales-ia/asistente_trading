---
name: spec-factory
description: Cómo escribir 01-spec.md, la spec de una tarea de la Software Factory (etapa 1, agente redactor-spec). Úsala para convertir un issue ya recibido (00-recepcion.md + contexto.md) en una spec verificable — objetivo, fuentes de la Spec por el mapa, alcance SÍ/NO, archivos a tocar, criterios Dado/Cuando/Entonces C1..Cn que un test o un comando pueda comprobar, riesgos, supuestos y preguntas abiertas — sin decidir producto nunca. Reemplaza en la nube al plugin de redacción de specs, que allá no se carga.
---

# Spec de tarea (`01-spec.md`)

Una spec de tarea es un **contrato de verificación**, no una redacción: el probador escribe un test por
cada criterio, el constructor hace lo mínimo para cumplirlos y el auditor ciego los comprueba sin
preguntarte nada. Si un tercero no puede decidir «cumple / no cumple» leyendo un criterio, ese criterio
está mal escrito. Plantilla: `.fabrica/plantillas/01-spec.md`. Flujo y reglas comunes:
`.claude/skills/fabrica/referencia.md`. Lo propio del proyecto (mensajes, Regla D, plataformas, stack): las 4 skills
de proyecto (`reglas-proyecto`, `plataforma-datos`, `plataforma-automatizacion`, `stack-app`).

## Antes de escribir
1. Lee `00-recepcion.md`, `contexto.md` y el `issue.md` de la carpeta de la tarea.
2. Lee cada fuente que lista el contexto: la Spec **solo por el mapa** (skill `leer-spec`), los ADR, las
   RO del tema y el `CLAUDE.md` de cada carpeta que se tocará.
3. Mide la premisa (FA-48): abre el código actual de los archivos probables. Puede que ya esté hecho,
   que el issue describa algo que no existe o que el archivo real sea otro.
4. Si el pedido trae adjuntos: `00-adjuntos.md` y solo lo visible que cita la recepción (§Pedido).

## Las secciones, en este orden
1. **Estado** (primera línea útil): `Estado: LISTA`. Si algo bloquea, la primera línea del archivo es
   `BLOQUEADO: decisión de producto — <pregunta en una línea>` y no sigues (ver §Bloquear).
2. **Objetivo** — 2 o 3 líneas: qué cambia, para quién (qué rol o interfaz) y por qué. Sin
   cómo: el cómo es del constructor.
3. **Contexto (fuentes)** — cada requisito con su cita: `Spec §x.y`, `RF-xx`, `RN-xx`, `ADR-nnn`,
   `RO-xx`. Sin número de versión de la Spec (la cita no envejece). Un ⚠ del mapa se nombra aquí. Con
   adjuntos, una línea `Pedido:` con las partes del documento que se usan (§Pedido).
4. **Alcance SÍ / NO** — SÍ: los comportamientos que entran, uno por línea. NO: lo que alguien haría «de
   paso» (refactor vecino, otra RF, un texto que no cambia, una dependencia nueva). El NO protege al
   constructor de sí mismo y al auditor le da con qué marcar FAIL. **Una línea del NO que deja algo a otro
   pedido lo cita con su número y su §** (`- <qué> (→ #<B> · Spec §x.y)`), nunca «otro pedido» ni «pedido 3»;
   antes de escribirla lees el `01-spec.md` de #B (en `.fabrica/tareas/<B>/` de `<integración>` o de su rama) y
   confirmas que #B lo tiene en su SÍ. Si #B no tiene spec aún, o lo excluye, o no existe el número, **no lo mandas
   al NO**: va al SÍ si la Spec lo pide en esta pantalla, o bloqueas (§Bloquear, «alcance sin dueño»). En una serie
   (`N/M` en el título) cuyo hermano aún no tiene spec, sí lo mandas al NO si **el issue de #B** lo pide con palabras,
   citando esa línea (`issue.md:<n>`); si el issue de #B no lo nombra, va al SÍ (#388 y #389, 9-nov-2026). Y al revés: con
   Grep `→ #<T>` en las demás specs ves lo que otros te dejan a ti, que tiene que estar en tu SÍ (#262 y #264 se
   dejaron la zona de documentos uno al otro y nadie la construyó, 6-nov-2026, DF-063).
5. **Archivos a tocar** — tabla `ruta → crear / modificar → qué`, con rutas comprobadas con Glob. Los
   tests co-ubicados van en la misma tabla (sin carpetas `tests/`). Un archivo que el constructor toque
   y no esté aquí será hallazgo de los revisores. Una ruta **exacta por fila** (entre backticks): de esta
   tabla sale el carril de la tarea (`scripts/fabrica/alcance.mjs`, AM7) y el CE1; una fila con «…» o
   sin ruta pone la tarea en el carril completo.
6. **Criterios de aceptación C1..Cn** (§Criterios).
7. **Riesgos y supuestos** — riesgo de datos (escrituras en la base o el orquestador, irreversibles), de
   seguridad, y el nivel esperado del contrato de riesgo (`referencia.md` y las skills de proyecto) con qué archivo lo sube. Cada
   supuesto `S1..Sn` con su fuente; un supuesto sin fuente es una pregunta abierta.
8. **Preguntas abiertas** — `P1 · <pregunta> · Bloquea: sí|no · Se resuelve con: <cita>`.
9. **Fuera de la Spec** — lo que el issue pide y la Spec no cubre: queda escrito y no entra al alcance.

## Criterios
Forma fija, uno por comportamiento observable:

```
- **C3** · Dado <estado de partida concreto> · Cuando <una acción> · Entonces <resultado observable>
  · **Verifica:** <archivo de test> › «C3 · <nombre del caso>»   (o el comando exacto y su salida esperada)
```

- **Dado** fija datos concretos (estado del registro, rol, valores), no «un caso normal».
- **Cuando** es una sola acción: un clic, una llamada al Route Handler, un comando.
- **Entonces** se puede observar: texto literal en pantalla, código HTTP, llamada al cliente de la base
  con su tabla y campos, fila de auditoría (skill `plataforma-datos`), botón deshabilitado, salida de un comando.
- **Verifica** dice cómo se comprueba. Si es un grep o un comando, córrelo antes de escribirlo: un
  criterio es código y tiene bugs (FA-16).
- Palabras prohibidas en un criterio: correcto, adecuado, apropiado, rápido, intuitivo, «como
  corresponde», «funciona bien». Si la tentación aparece, falta un dato concreto.
- Incluye siempre el **camino de error** (con el mensaje canónico literal, skill `reglas-proyecto` §Mensajes) y,
  si hay mutación, el **feedback de progreso** (skill `reglas-proyecto` §Regla D: botón deshabilitado en vuelo,
  gerundio con «…», reset).
- Un criterio que no se puede probar con vitest dice el comando o grep alternativo y por qué.
- Numeración corrida C1, C2, C3… sin huecos: el probador, el auditor y el PR los citan por número.
- Un criterio que sale del documento del pedido lleva después de «Entonces» su cita: `· **Pedido:** pedido.docx §2,
  imagen 3` (§Pedido).
- **Solo los criterios del cambio.** Los de toda tarea —CE1 solo archivos de §4 en el diff, CE2 sin
  secretos, CE3 `brain:check` sin errores, CE4 plantillas que parten de la vigente sin borrados fuera de alcance
  (DF-066)— ya están en la plantilla y los mide `alcance.mjs verificar`:
  no los repitas como Cn (en #74 eran 4 de 9 criterios).
- **Carril sin código** (solo `.md`): no habrá pruebas en rojo; cada Cn se verifica con un comando o
  grep exacto que corriste, no con un test de vitest.

## Pedido (adjuntos del issue · DF-036)
La recepción deja `00-adjuntos.md` (resumen limpio con citas) y, en `adjuntos/`, el documento convertido.
- **Qué lees:** `00-adjuntos.md` y solo lo visible que la recepción cita: la sección del `.md` convertido (Read con
  `offset`/`limit` desde la línea del `INDICE.md`), las imágenes citadas y el PDF por páginas. Lo oculto (los `NN-*.oculto.md`,
  [OCULTO]: texto escondido, comentarios, hojas o diapositivas ocultas, metadatos) nunca es fuente ni se abre.
- **Para qué sirve — fuente «Pedido», solo DETALLE:** textos de interfaz (rótulos, títulos, ayudas), orden de
  campos, columnas o pasos, y aspecto **dentro de la paleta y los componentes** de la skill `stack-app`. El
  comportamiento, los estados, los permisos y las reglas siguen saliendo de la Spec: el pedido no los crea.
- **Cómo se cita:** `<archivo original> §<n.º o título>`, `, imagen N` (= `img-0N` del índice), `hoja <nombre>,
  fila N`, `diapositiva N`, `página N` (PDF) o `línea N` (txt). En §2 una línea `Pedido: pedido.docx §2 (imágenes 3
  y 4) · campos.xlsx hoja Campos, filas 2–9`; en cada criterio que sale de ahí, `· **Pedido:** <cita>`.
- **Sin datos reales:** de un adjunto se copian a la spec solo los textos de interfaz que fija; nunca un dato de un
  cliente o de un caso real (nombres, RUT, direcciones, correos, teléfonos, montos, códigos de solicitud). En los
  Dado/Entonces van valores inventados y obvios («Cliente Prueba», `11.111.111-1`) y la cita del original.
- **Choques:** si el pedido contradice la Spec, un mensaje literal de `reglas-proyecto` o lo innegociable de
  `stack-app` (un color fuera de la paleta, un componente prohibido), gana la fuente del proyecto y lo anotas en §7
  con la cita; si el choque es justo lo que el pedido quiere cambiar → §Bloquear.
- **Funcionalidad o regla nueva** (una RF o RN que la Spec no tiene) que es el objetivo del pedido → §Bloquear, y
  bajo la línea BLOQUEADO una sección `## Propuesta para la Spec` (≤ 10 líneas, con la cita y sin datos reales) que
  `<responsable>` aprueba antes de construir. Lo accesorio que la Spec no cubre sigue yendo a «Fuera de la Spec».

## Respuestas del responsable (DF-047)
Si el issue trae una sección «Respuestas» (o el prompt dice `· respuestas: issue.md`), `<responsable>` ya contestó
preguntas de una spec anterior. **Cada respuesta manda** sobre el supuesto `Sn` o el criterio `Cn` que la spec traía,
aunque la pregunta dijera «Bloquea: no» (ensayo T8: tres respuestas al revés del supuesto no llegaron a construirse).
- Reescribe la spec entera (no la parchees): el criterio que contradice la respuesta se rehace con ella, con
  `· **Respuesta:** issue.md §Respuestas <RF · Pn>` después de «Entonces»; esa pregunta sale de §8 y su supuesto de §7.
- Una respuesta que choca con la Spec, un ADR o algo innegociable: gana la fuente del proyecto y lo anotas en §8 con la
  cita, como en §Pedido «Choques»; si la respuesta es justo lo que se quiere cambiar → §Bloquear.
- Lo que la respuesta no toca queda igual. Si una respuesta no se entiende, es otra pregunta en §8 (no la adivines).

## Tanda: la spec del bloque de integración (DF-041 · DF-043)
En una tanda (varias RF en bloques, un solo PR) cada RF tiene su `01-spec-<RF>.md` con esta misma forma
(`referencia.md` §Tanda). La del **último bloque, «integración»**, es `<T>/01-spec-INT-1.md` (prompt `· solo INT-1`): no
trae una RF nueva, junta lo que los bloques construyeron por separado y lo prueba junto.
- **Fuentes:** las demás specs de la tanda (`<T>/01-spec-<RF>.md`; las escribes al final, cuando ya están) y las mismas
  § de la Spec. Cada criterio cita los criterios que une («une RF-60 · C2 con RF-62 · C4»). No agrega comportamiento: si
  para que dos bloques calcen falta una regla, es una pregunta (§Bloquear), no un criterio.
- **Cuatro clases**, cada una con al menos un Cn que lleva `· **Integración:** <clase>` después de «Entonces»:
  - `navegación` — de una pantalla de la tanda a otra por el enlace, botón o redirección real: Dado un rol con sesión
    en la pantalla A · Cuando hace clic en X · Entonces llega a B y B muestra Y (texto literal).
  - `permisos` — por cada rol que la Spec nombra para la interfaz: qué pantallas y acciones ve y cuáles no; para el rol
    excluido, la respuesta exacta (código HTTP, redirección o mensaje canónico de `reglas-proyecto`).
  - `estados` — el recorrido del dato principal por las acciones de la tanda, de su primer estado al último, con la fila
    de auditoría de cada paso (skill `plataforma-datos`); el servidor decide y la UI muestra.
  - `documentos` — cada PDF o correo que la tanda dispara: con datos inventados («Cliente Prueba») y el cliente del
    orquestador simulado, la llamada lleva los campos que fija la Spec; nunca un envío real ni la base de producción
    (skills `plataforma-datos` y `plataforma-automatizacion`).
- Una clase que la tanda no toca va en §6 como línea `No aplica: <clase> — <motivo> · <cita>`. Sin Cn ni esa línea,
  el auditor ciego la marca FAIL.
- **Verifica:** un test co-ubicado que recorre el camino (Route Handlers y componentes, con los clientes de la base y del
  orquestador simulados) o el comando exacto. Las fotos del robot de capturas del PR (DF-038) ayudan a mirar las
  pantallas, pero no reemplazan al test.
- **Archivos a tocar:** los tests de integración y lo mínimo para unir (un enlace, una redirección); nunca rehacer un bloque.
- El auditor ciego juzga la tanda completa contra todas las specs y escribe `INTEGRACIÓN: PASA|FALLA` (agente
  `auditor-ciego` §Modo tanda); el gate corre una vez sobre todo.

## Bloquear (nunca decidir producto)
Escribe `BLOQUEADO: decisión de producto — <pregunta>` como primera línea del archivo y para cuando:
- la Spec no dice qué debe pasar y el issue tampoco (un texto, un estado, quién puede hacer algo);
- dos fuentes se contradicen (Spec contra ADR, o un ID con ⚠ en el mapa) y ninguna manda claramente;
- el issue pide algo que la Spec prohíbe o que un ADR retiró (las decisiones vigentes de la skill `reglas-proyecto`);
- cumplirlo exige tocar algo innegociable de `CLAUDE.md` o de una skill de proyecto (componentes prohibidos,
  tokens en el cliente, el orquestador como cerebro).
Otras dos causas, con su propia primera línea (DF-063):
- `BLOQUEADO: alcance sin dueño — <qué> (Spec §x.y): lo excluyen #A y #B` (o «#B aún no tiene spec»): algo que la
  Spec pide para esta pantalla y que este pedido y el hermano se dejan uno al otro (§4).
- `BLOQUEADO: medición previa — <qué medir, con qué comando y qué cifra decide> (lo corre <responsable> en su PC)`:
  el «Listo cuando» depende de una cifra que solo se mide fuera de la nube (scripts de `docs/_evidencia/**`, fuentes
  del PC, Carbone o producción reales) y según esa cifra el cambio puede no valer nada (#285: la escala de letra dio
  0,60 después de construir todo). Si la cifra ya viene en el issue («Respuestas»), sigues. Una pregunta de §7 que
  diga «el resultado puede no cambiar nada y solo se sabe midiendo fuera de la nube» es esta causa: «Bloquea: sí».
La pregunta va en una línea, cerrada si se puede («¿El botón dice "Guardar" o "Guardar cambios"?»), con
la cita donde buscaste. Una pregunta que **no** bloquea (tiene respuesta en una fuente) va en §7 con su
cita y la spec sigue. Lo técnico no se pregunta: se resuelve leyendo el código o el brain.

## Revisión final (antes de entregar)
- [ ] Cada fila de SÍ tiene al menos un Cn; cada Cn cita su fuente en §2.
- [ ] Cada ruta de la tabla existe (o dice «crear»); ninguna está en `docs/_md/`.
- [ ] Ningún criterio usa palabras prohibidas; todos dicen cómo se verifican.
- [ ] Una RF por tarea (excepciones: skill `reglas-proyecto`); si el issue trae varias, está en Preguntas.
- [ ] Bloque de integración de una tanda: las cuatro clases (§Tanda) con su Cn marcado o su línea «No aplica».
- [ ] No copiaste párrafos de la Spec: la citas por § o ID (sin spec paralela: lo prohíbe el `CLAUDE.md` de la carpeta de documentos del proyecto).
- [ ] Sin secretos, tokens ni datos personales reales en ejemplos.
- [ ] Con adjuntos: §2 trae la línea `Pedido:`; cada Cn que sale del documento trae `**Pedido:**` con su cita
      (sección e imagen, hoja y fila…); ningún dato de un cliente copiado del documento.
- [ ] Con «Respuestas» en el issue: cada una está aplicada en su Cn (con `**Respuesta:**`) y ninguna sigue en §8.
- [ ] Cada línea del NO que deja algo a otro pedido trae `→ #N · §` y está comprobada en la spec de #N; lo que otras
      specs dejan a esta (`→ #<T>`) está en el SÍ.
