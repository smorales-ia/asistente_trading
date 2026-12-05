# Bibliotecario · tarea #29 (modo tarea · borrador para el barrido, no decisión)

Copia (`proyecto.es_fabrica: false`): lo de alcance `factory` va al buzón de salida, nunca a una RO ni al manifiesto. Las 12 firmas son nuevas en `registro.json` (ninguna como alias).

| ítem | firma | ¿existe? (o alias de) | destino propuesto | evidencia |
|---|---|---|---|---|
| redactor-spec-01 | spec/rn-26-base-sin-4h-indices | nueva | issue pedido `decision-de-producto` (SE-06: ¿RN-26 y RF-18 pasan de 30 a 24?) | 01-redactor-spec.json:30 · Spec l. 466, 280, 622 |
| redactor-spec-02 | spec/cifra-derivada-sin-recalcular | nueva · cerca de FA-33 (conteo con su cadena) | bitácora; agrupar con auditor-ciego-01 | 01-redactor-spec.json:51 · RESPUESTAS l. 209, 260 («26») |
| redactor-spec-03 | metodo/premisa-usos-compartidos | alias de fabrica/ro-48 (FA-48), que la captura cita | sumar una cita a ro-48; bitácora (base, gestion y veto comparten `todasDiseno`) | 01-redactor-spec.json:73 · plan.ts:121 |
| probador-rojo-01 | nube/instalar-dependencias-antes-de-vitest | alias de fabrica/ro-138 (FA-138, también en comandos.md:32) | ocurrencia + **posible fuga** (corrió vitest antes de instalar); la captura dice `fuga: false` | 02-probador-rojo.json:26 |
| probador-rojo-02 | tests/guarda-que-ya-pasa-en-rojo | nueva | captura (trivial, decisión tomada) | 02-probador-rojo.json:42 |
| constructor-01 | reutilizar/fuente-unica-de-combinaciones-construibles | alias de fabrica/ro-125 (regla_aplicada) | cita de ro-125 | 03-constructor-vuelta1.json:23 |
| constructor-02 | nube/instalar-dependencias-antes-de-vitest | alias de fabrica/ro-138 (regla_aplicada) | cita de ro-138 | 03-constructor-vuelta1.json:38 |
| revisor-seguridad-01 | tests/cli-backtest-conexion-solo-en-prueba | nueva · se apoya en FA-111 | bitácora; tiene guarda posible por grep (`conexionDesdeEntorno` solo en el if de 'prueba') → issue `aprendizaje-a-codigo` si se repite | 05-revisor-seguridad-vuelta1.json:37 · correr.ts:175 |
| revisor-seguridad-02 | metodo/omision-declarada-no-por-estado-del-disco | nueva | bitácora (agrupada); guarda posible: plan.ts sin `readdirSync/existsSync` | 05-revisor-seguridad-vuelta1.json:60 · plan.ts:125 · correr.test.ts:291 |
| revisor-riesgo-01 | factory/riesgo-plan-matriz-backtest | nueva (alcance proyecto pese al prefijo) | issue pedido `aprendizaje-a-codigo`: regla `medio` para `packages/backtest/src/matriz/plan.ts` en `riesgo.reglas_proyecto` (factory.config.json no está en el manifiesto; FA-03, botón de Sergio) | 07-revisor-riesgo.json:30 · `riesgo.mjs` dio «bajo» |
| auditor-ciego-01 | spec/cifra-desactualizada-por-decision | nueva · misma causa que redactor-spec-01/02 | fundir con spec/rn-26-base-sin-4h-indices (un solo pedido SE-06, con la cifra 24 recalculada) | 08-auditor-ciego.json:36 · Spec l. 466 · RESPUESTAS l. 260 |
| auditor-ciego-02 | tests/verificar-test-lento-con-verbose | nueva · alcance factory | buzón de salida (trae síntoma y prevención; **falta `causa_raiz`** → aún no se envía) | 08-auditor-ciego.json:59 |
| director-01 | comandos/titulo-pr-sin-ampersand | nueva · alcance factory (nada en comandos.md ni FA) | buzón de salida cuando tenga síntoma/causa/prevención (hoy solo `resumen`: **no se envía todavía**) | 09-director.json:23 |

Costo de la tarea: 1 vuelta, gate verde a la primera, 0 hallazgos del aprobador, riesgo medio por juicio. Ninguna firma llega a RO por costo alto; el bloque «spec» (3 ítems, 2 agentes) es candidato a bitácora agrupada + un solo pedido de producto.

## Capturas inválidas
Ninguna detectada a ojo (todas `version: 3`, con `items`); el barrido debe validarlas contra `.fabrica/aprendizajes.schema.json`. Ojo: 09-director e auditor-ciego-02 vienen incompletos para el buzón.

## lecturas.no_encontrado
- 00-recepcion.json:17 · «Cómo se registra en backtests una combinación omitida por falta de datos (índice 4h)» (buscó en `docs/brain/spec-mapa.md` y `plan.ts`). Respuesta de esta tarea: no se registra; el plan la omite por la tabla `ORIGEN` (plan.ts:125). Corrección candidata: fila del backtest en `docs/brain/INDICE.md:23` + pregunta para `docs/brain/pruebas/bateria-ciega.json` (ámbito backtest), carril reglas.
