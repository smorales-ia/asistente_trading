# Bibliotecario · tarea #46 (borrador para el barrido, no una decisión)

| ítem | firma propuesta | ¿existe? | destino propuesto | evidencia |
|---|---|---|---|---|
| recepcion-01 | brain/spec-yahoo-cache | no | captura (regla_aplicada, cuenta como cita) | 00-recepcion:1046 |
| redactor-spec-01 | spec/reintentos-yahoo-429 | no | captura; ya lo cubre http.test.ts C6–C9 | 01-redactor-spec |
| redactor-spec-02 | tests/nombres-casos-por-issue | no | bitácora; sube a RO solo con 2.ª tarea (`docs/brain/reglas/tests.md`) | yahoo.test.ts:49, vetos.test.ts:30 |
| redactor-spec-03 | spec/timeout-corrida-backtest | no | bitácora (riesgo de 240 min, sin cambio de workflow) | backtest-corrida.yml:61 |
| probador-rojo-01 / constructor-01 | entorno/typecheck-sin-deps | parecida: `entorno/node-modules-parcial-monorepo` (alias probable) | sumar ocurrencia a la existente; posible `aprendizaje-a-codigo` (`test -d apps/dashboard/node_modules`) | 02-probador-rojo, 03-constructor |
| probador-rojo-02 | tests/servidor-falso-por-rango | no | bitácora | descargar.test.ts C14 |
| constructor-02 | metodo/reutilizar-antes-de-crear | alias existente (registro.json:263) | sumar cita | fred.ts |
| probador-gate-01 | gate/tiempo-test-hooks | no | captura; alcance factory, dato sin síntoma ni causa: no enviar | test:hooks 353 s |
| revisor-codigo-01 | tests/candado-respetado | no | captura (cita) | 05-revisor-codigo |
| revisor-seguridad-01 | tests/lote-vacio-marca-irreversible | parecida: `spec/cache-mes-vacio` (posible alias) | bitácora + issue de producto con aprobador-02 (`tests/yahoo-respuesta-vacia`); costo bajo | yahoo.ts:65, descargar.ts:155 |
| revisor-seguridad-02 | api/retry-after-con-tope | no | captura; alcance `plataforma:node` con síntoma/causa/prevención incompletos: no enviar | http.ts:52, http.test.ts:72 |
| revisor-seguridad-03 | secretos/diff-limpio | no | captura (cita) | git diff sin salida |
| aprobador-01 | factory/listo-primera-vuelta | parecida: `factory/aprobacion-primera-vuelta` (alias probable) | sumar ocurrencia | 06-aprobador |
| aprobador-02 | tests/yahoo-respuesta-vacia | no | issue pedido `decision-de-producto` / `aprendizaje-a-codigo` (el barrido decide) | 06-aprobador |
| revisor-riesgo-01 | factory/riesgo-persistencia-de-marca | no | captura (cita) | 07-riesgo |
| auditor-ciego-01 | spec/locador-verifica-describe | no | bitácora; el «Verifica» de C12 nombraba un describe distinto | 08-auditor |
| auditor-ciego-02 | factory/ceguera-auditor-carpeta | parecida: `factory/guardia-config-remota-intermitente` no; sin match claro | captura, alcance factory (si copia: buzón, no editar fábrica) | 08-auditor |
| director-01 | director/agente-en-segundo-plano-espera | parecida: `director/agentes-async-y-hook-cierre` (alias probable) | sumar ocurrencia | 09-director |

## Capturas inválidas
Ninguna detectada a simple vista (no se corrió el validador contra el esquema).

## lecturas.no_encontrado
- redactor-spec: cómo nombrar tests de un fix en un archivo con C1..Cn ajenos. Respuesta en `vetos.test.ts` (`describe('#31 · …')`). Candidata para pregunta de batería y para el índice o `reglas/tests.md` (carril reglas).
- revisor-seguridad: si `data/meses-sin-datos.json` persiste entre corridas. Respuesta en `.gitignore:16` y `datos-mercado.ts`. Candidata para el tema del brain de backtest.

Nota: `recolectar-senales.mjs tarea 46` no se pudo correr desde esta carpeta; el barrido debe usar los números de ese script, no estos.
