# Borrador del bibliotecario · #48 (para el barrido; no es una decisión)

Capturas: `aprendizajes/`. «L» = línea de la captura. Las 11 pasan `validarCaptura`.

| ítem | firma propuesta | ¿existe? | destino propuesto | evidencia |
|---|---|---|---|---|
| recepcion-01 | spec/prereg-desalineado-con-motor | sí | suma ocurrencia (regla aplicada); es el pedido AA7 que #48 construye | 00-recepcion:34 |
| redactor-spec-01 · director-01 | tests/check-producto-entra-por-test-hooks (alias gate/aviso-por-test-hooks) | nueva | bitácora + corregir `docs/brain/INDICE.md` (fila «El chequeo de cada PR») + pregunta de batería, carril reglas | 01-redactor-spec:35 · 09-director:20 |
| redactor-spec-02 · constructor-01 | metodo/grep-de-prohibicion-incluye-comentarios (alias tests/grep-ve-comentarios) | sí, RO-05 | suma ocurrencia; aplicada, sin fuga | 01-redactor-spec:52 · 03-constructor:24 |
| redactor-spec-03 | spec/issue-titulo-vs-cuerpo | nueva | captura (decisión de una sola tarea) | 01-redactor-spec:67 |
| probador-rojo-01 | factory/probador-rojo-check-de-producto | nueva (no es probador-rojo-solo-test-mal) | captura; buzón solo si se juntan síntoma, causa y prevención | 02-probador-rojo:21 |
| probador-rojo-02 | factory/probador-entrega-tests-imposibles (alias tests/control-con-implementacion-desechable) | alias, enviada | solo ocurrencia; bitácora opcional en la entrada de #48 | 02-probador-rojo:37 |
| constructor-02 | entorno/node-modules-parcial-monorepo (alias entorno/instalar-antes-de-typecheck) | alias, enviada | solo ocurrencia (FA-138 aplicada) | 03-constructor:40 |
| constructor-03 | factory/candado-falsos-positivos (alias factory/candado-redireccion-con-test) | alias, enviada | solo ocurrencia | 03-constructor:54 |
| constructor-04 | tests/palabra-entera-con-tildes | nueva (FA-68 es de datos migrados, otra cosa) | bitácora; plataforma:node, al buzón si la captura se completa | 03-constructor:68 |
| revisor-codigo-01 | tests/chequeo-por-texto-forma-mixta | nueva | captura | 05-revisor-codigo:22 |
| revisor-seguridad-01 | tests/chequeo-solo-lectura | nueva | captura (aplicada, nada falló) | 05-revisor-seguridad:31 |
| revisor-seguridad-02 | tests/temporales-borrado-acotado | nueva | captura | 05-revisor-seguridad:48 |
| revisor-seguridad-03 | factory/alcance-verificar-ce2 | nueva | captura | 05-revisor-seguridad:64 |
| aprobador-01 | factory/aprobador-mide-criterios-sin-test | nueva | captura (aplicada) | 06-aprobador:27 |
| revisor-riesgo-01 | factory/riesgo-chequeo-solo-lectura | nueva | captura; ya lo mide `riesgo.mjs` | 07-revisor-riesgo:31 |
| auditor-01 | metodo/auditor-mide-no-lee | nueva | captura (aplicada) | 08-auditor-ciego:25 |
| auditor-02 | factory/brain-check-avisos-previos (alias brain/agente-supera-tamano) | alias, enviada | solo ocurrencia; `revisor-ux.md` es de la fábrica: una copia no lo recorta | 08-auditor-ciego:45 |

Notas para el barrido:
- probador-rojo-01: `.claude/agents/probador-rojo.md:52-54` manda bloquear `*.check.mjs`; `.claude/hooks/candado.mjs:122` los trata como test. Archivo de la fábrica: no se edita aquí.
- spec/prereg-desalineado-con-motor: cuando «Closes #48» llegue a `main`, pasa a `codigo` con guarda `scripts/producto/prereg-viernes.mjs`.
- El alcance de algunas capturas (`factory`) no cambia el libro mayor por sí solo; lo decide el barrido.

## Capturas inválidas
Ninguna. `04-probador-gate-vuelta1.json` viene sin ítems.

## `lecturas.no_encontrado` (las dos apuntan a lo mismo)
- recepcion (00-recepcion:23): «Dónde se engancha un check de producto como aviso en el gate».
- redactor-spec (01-redactor-spec:20): «¿Cómo entra un chequeo nuevo del producto al gate sin tocar package.json?».
- Respuesta: `scripts/producto/test-hooks.mjs:13` (test:hooks corre todo `scripts/producto/*.check.mjs`). Pregunta candidata para `docs/brain/pruebas/bateria-ciega.json`, `ambito: proyecto`.
