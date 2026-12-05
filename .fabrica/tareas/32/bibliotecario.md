# Bibliotecario · tarea 32 (borrador para el barrido, no decisión)

Las 11 capturas son válidas. Ninguna firma existe en el registro (solo hay `fabrica/ro-*`, `supabase/*`, `factory/ceguera-exclude-dir-backtick` y `factory/guardia-config-remota-intermitente`). No hice Grep de duplicados: es trabajo del barrido.

| ítem | firma | ¿existe? | destino propuesto | evidencia |
|---|---|---|---|---|
| redactor-spec-01 | spec/btc-empalme-bitstamp-binance | no | issue pedido `decision-de-producto` (SE en §7.1 y RF-03) | 01-redactor-spec.json:items[0] |
| redactor-spec-02 | spec/rn24-btc-diseno-solapa-prueba | no | issue pedido `decision-de-producto` | 01-redactor-spec.json:items[1] |
| redactor-spec-03 | metodo/medir-premisa-archivo-real | no | revisar si cabe en una FA o RO existente (`ampliar_regla`); alcance factory, así que va al buzón o a la fábrica | 01-redactor-spec.json:items[2] |
| probador-rojo-01 | entorno/node-modules-faltante | no | captura (baja) | 02-probador-rojo.json |
| constructor-01 | metodo/reutilizar-antes-de-crear | no | cita de FA-125 (`regla_aplicada`); solo suma ocurrencia | 03-constructor-vuelta1.json |
| constructor-02 | tests/remuestreo-cierre-ultima-vela | no | captura; ya lo cubre `construir.test.ts` (C2, n = 12) | 03-constructor-vuelta1.json |
| probador-gate-01 | candado/log-fuera-de-04 | no | captura; alcance factory, candidata al buzón o a la fábrica | 04-probador-gate-vuelta1.json |
| revisor-seguridad-01 | tests/sin-red-ni-base | no | cita de DE-12 y RT-08; ya está en `tests.md` (verificar alias) | 05-revisor-seguridad-vuelta1.json |
| revisor-seguridad-02 | metodo/clave-nueva-manifiesto-sin-traversal | no | captura | 05-revisor-seguridad-vuelta1.json |
| aprobador-01 | factory/gate-sha-vigente | no | cita (`regla_aplicada`) | 06-aprobador-vuelta1.json |
| aprobador-02 | factory/bajas-como-deuda | no | captura; son decisiones de esta tarea | 06-aprobador-vuelta1.json |
| revisor-riesgo-01 | factory/riesgo-origen-de-datos-backtest | no | propuesta de carril reglas: sumar `packages/backtest/src/velas/origen.ts` como medio en `riesgo.reglas_proyecto` (`check_ci`) | 07-revisor-riesgo.json:items[0] |
| auditor-01 | factory/ceguera-diff-exclusion | no | cita; puede ser alias de `factory/ceguera-exclude-dir-backtick`. Verificar. | 08-auditor-ciego.json |
| auditor-02 | spec/fila-opcional-en-archivos | no | captura (baja) | 08-auditor-ciego.json |
| auditor-03 | tests/comentario-contrato-viejo | no | captura | 08-auditor-ciego.json |
| director-01 | recepcion/archivos-probables-vs-spec | no | captura; factory, FA-48 relacionada | 09-director.json |

## Capturas inválidas
Ninguna a simple vista. No corrí el validador de esquema.

## lecturas.no_encontrado
- recepcion: no hay una fila del INDICE para el empalme de fuentes de datos. Propuesta: agregar la fila al INDICE y una pregunta a la batería ciega (carril reglas).
- redactor-spec: no se sabe dónde se arman las velas de btcusdt. Respuesta: `packages/backtest/src/velas/origen.ts` y `construir.ts`. Propuesta: la misma fila del INDICE.
- revisor-riesgo: no hay regla de si la tabla de origen de las velas cuenta como riesgo del proyecto. Lo cubre la propuesta de `riesgo-origen-de-datos-backtest`.
