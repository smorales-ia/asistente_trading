# Bibliotecario · tarea #165 (modo tarea · borrador para el barrido, no decide nada)

Capturas en `aprendizajes/`; «00:26» = archivo 00-*.json, línea 26. Registro leído en `.fabrica/aprendizajes/registro.json`.

| ítem | firma propuesta | ¿existe? (o alias de) | destino propuesto (escalera) | evidencia |
|---|---|---|---|---|
| redactor-spec-01 (y director-01) | factory/recepcion-no-mira-candado (alias recepcion/archivos-probables-vs-candado) | nueva; vecina de FA-48 (vs-spec), no dice lo del candado | buzón a la fábrica (bitácora) | 01:35 · 09:17 |
| redactor-spec-02, revisor-codigo-01, revisor-seguridad-01, aprobador-02, auditor-ciego-01 | spec/webhook-humo-sin-firma (alias spec/humo-sin-firma-hmac, spec/n8n-humo-sin-firma, spec/excepcion-firma-humo) | nueva | propuesta [.claude]: excepción del humo sin datos en la skill `plataforma-automatizacion` (choque con la Spec §9.2: se corrige la de menor autoridad). La frase de §9.1 es de Sergio: pedido `decision-de-producto` | 01:55 · 05-codigo:20 · 05-seguridad:36 · 06:40 · 08:23 |
| redactor-spec-03 | spec/humo-sin-jobs-runs | nueva | junto a la fila anterior (misma skill y misma pregunta a Sergio; §6.3) | 01:75 |
| redactor-spec-04 | spec/derivar-prd-lista-fija | posible alias de FA-48 (medir la premisa; fabrica/ro-48) | solo ocurrencia | 01:89 |
| probador-rojo-01, auditor-ciego-02 (y constructor-02) | spec/grep-de-ausencia-sin-acotar (alias spec/grep-negativo-sin-acotar) | nueva; vecina de spec/grep-prohibido-calza-en-su-test, otra causa | buzón (no se toca `spec-factory`: FA-143) + bitácora | 02:20 · 08:46 · 03:38 |
| probador-rojo-02 | entorno/node-modules-incompletos | alias de entorno/node-modules-parcial-monorepo (enviada); fuga de FA-138 | suma ocurrencia y fuga | 02:37 |
| probador-rojo-03 | tests/rojo-confirmado | no hace falta firma | ninguno | 02:55 |
| revisor-codigo-02 | comandos/leer-con-read-bajo-candado | alias de factory/candado-falsos-positivos (enviada; FA-135) | suma ocurrencia | 05-codigo:36 |
| revisor-seguridad-02 | secretos/barrido-diff-completo | alias de secretos/diff-limpio | regla aplicada (cita) | 05-seguridad:60 |
| aprobador-01 | factory/aprobador-listo-vuelta1 | decisión, no lección | ninguno | 06:24 |
| revisor-riesgo-01 | factory/riesgo-scripts-n8n-sin-regla | alias de proyecto/riesgo-reglas-del-proyecto-incompletas: ya tiene pedido AA7 (26-dic-2026) | suma ocurrencia; sin pedido nuevo | 07:21 |
| revisor-riesgo-02 | spec/workflow-nuevo-ok-dueno | la skill ya pide el OK de Sergio para un workflow nuevo | regla aplicada; queda como P1 del PR | 07:43 |
| constructor-01 / constructor-03 (captura inválida) | n8n/prd-derivado-con-script · FA-138 | Spec §9.3 · FA-138 | solo si el barrido las recupera: citas | 03:23 · 03:55 |

## Capturas inválidas (según `.fabrica/aprendizajes.schema.json`, revisadas a mano; el barrido las anota y salta)
- `03-constructor-vuelta1.json`: `reglas_relacionadas` con «Spec §9.3», «skill plataforma-automatizacion» y «FA-138», fuera del patrón.
- `09-director.json`: `resumen` de director-01 con 254 caracteres (máximo 200). Su lección ya está en redactor-spec-01; la de constructor-02, en probador-rojo-01 y auditor-ciego-02.

## `lecturas.no_encontrado` (índice o tema + pregunta para `docs/brain/pruebas/bateria-ciega.json`)
- 00:26 · «¿Qué reglas RO-xx aplican a los workflows de n8n?»: no hay archivo RO de n8n; `docs/brain/INDICE.md:26` ya manda a la skill. Candidata: que la fila lo diga («sin RO propias»).
- 01:27 · «¿Puede la factory editar la Spec cuando un issue pide bump?»: no; lo dice `.claude/hooks/candado.mjs` (FIJAS). Candidata con ámbito factory.
- 05-seguridad:28 · «¿Un webhook de humo GET sin datos puede ir sin firma HMAC?»: sí según `plataformas/n8n/skill.md:10-11`; se cierra con la propuesta de la skill.
