# DF-112 · El trabajo se hace en la nube, para seguirlo desde el celular; la metodología se instala con cada fábrica

- **Estado:** vigente · nace en la fábrica (versión 1.1.13; decisión del responsable del 14-dic-2026). Completa
  [DF-111](DF-111-interaccion-nula-del-responsable.md) y aplica [DF-022](DF-022-factory-solo-en-la-nube.md) (la fábrica
  corre solo en la nube) al punto de entrada: la sesión del PC. Reglas: FA-190 (nube) y FA-189 (interacción nula).

**Problema.** Con DF-022 un issue real solo se lleva en la nube, pero una sesión manual del PC que recibía una lista de
requerimientos la construía ahí mismo: el responsable, que no está frente al PC, no podía ver el avance desde el celular
(una sesión del PC no es visible en la app; una de la nube sí, y el issue tampoco se enteraba). Y la metodología de
trabajo (DF-111) vivía solo en el `CLAUDE.md` de cada proyecto, escrita a mano: un proyecto nuevo nacía sin ella.

**Decisión.**
- **Una sesión del PC no construye: encamina.** Una lista de requerimientos se convierte en issues (uno por requisito,
  con la etiqueta de disparo; un pedido grande, en una tanda, DF-041) y la rutina «Fábrica» los lleva en la nube. La
  sesión del PC los crea, los dispara, mira su estado (FA-172) y se detiene. Lo que solo el PC puede hacer (una medición
  previa, DF-063; el merge del plan de automatizaciones desde el PC, DF-070) lo hace y lo anota en el issue.
- **Seguimiento desde el celular:** el avance está donde el celular llega sin la sesión: el issue (comentarios de la
  fábrica, parte diario, etiquetas) y las sesiones en la nube, visibles en la app. Un informe que solo existe en la
  transcripción del PC no cuenta como entregado.
- **La metodología viaja con la fábrica:** `.fabrica/metodologia.md` está en el manifiesto, y `instalar.mjs` deja en el
  `CLAUDE.md` del destino, entre dos marcas y una sola vez, una sección que la importa (`@.fabrica/metodologia.md`);
  sin `CLAUDE.md`, lo crea con el título del proyecto. Vale para `nuevo` y para cada actualización; no toca un `CLAUDE.md`
  declarado en desvío o deriva. Lo prueba `instalar.check.mjs` (C14).
- **Lo que no cambia:** el ensayo local sigue existiendo (DF-022) para quien lo pida a propósito; el director en la nube
  sigue sin mergear ni decidir producto; `permissions` sigue siendo del proyecto (DF-028): la metodología dice qué se
  espera, la configuración de cada repo lo habilita.

## En todos los proyectos

Llega con la actualización (1.1.13): la sección en `CLAUDE.md` aparece en el PR de actualización y reemplaza la línea
que cada proyecto escribió a mano el 14-dic-2026 (se puede borrar esa línea en el mismo PR o dejarla: dice lo mismo).
