# Bibliotecario · tarea #134 · borrador para el barrido (no decide nada)

Evidencia = `aprendizajes/<archivo>.json:línea`. 16 capturas válidas, 31 ítems, 0 fugas, 2 vueltas (`recolectar-senales.mjs tarea 134`).

| ítem | firma propuesta | ¿existe? (o alias de) | destino (escalera) | evidencia |
|---|---|---|---|---|
| constr-v1-01 · auditor-01 · redactor-02 | corrida/ro-01 (alias tests/orden-sin-escrituras, backtest/fixtures-sin-escribir-bucket) | sí, RO-01 | sumar ocurrencia y citas, sin texto nuevo; lo cubre el test C3 | 03-v1:20 · 08:29 · 01:47 |
| revcod-01 · revseg-v1-03 · revseg-v2-02 · constr-v2-01 · aprob-v1-01 | git/add-carpeta-inexistente (alias ci/git-add-carpeta-inexistente, git/add-pathspec-carpeta-ausente, git/mkdir-antes-de-add-no-suma-archivos) | nueva | bitácora (costó 1 vuelta); plataforma:github-actions → buzón (trae síntoma, causa y prevención) | 05-cod-v1:18 · 06-v1:26 · 03-v2:20 |
| revseg-v1-01 · revseg-v2-04 | tests/dobles-no-prueban-ordenes-hijas | nueva | bitácora (proyecto) | 05-seg-v1:31 · 05-seg-v2:78 |
| revseg-v1-02 · aprob-v1-02 · constr-v2-02 | metodo/comentario-promete-mas-que-el-codigo (alias secretos/promesa-solo-lectura-con-paso-compartido, comentario/promete-mas-que-el-codigo) | nueva; roza FA-51 | bitácora | 05-seg-v1:53 · 06-v1:49 · 03-v2:42 |
| riesgo-01 | factory/riesgo-workflow-fuera-de-github | sí, issue ya pedido (AA7), patrón packages/backtest/ci/** | sumar ocurrencia; no pedir otro (el revisor propone packages/*/ci/**) | 07:21 |
| redactor-03 · director-02 | factory/candado-github-fuente-en-paquete (alias workflow/plantilla-ci-copia-manual, factory/workflow-producto-fuera-de-github) | sí | sumar ocurrencia | 01:65 · 09:33 |
| redactor-05 · director-01 | factory/fa137-git-diff-en-contenido (alias spec/fa137-git-diff-en-contenido) | nueva; FA-137 la causa, no la describe | captura; fábrica sin síntoma/causa/prevención: no se envía aún (costó 1 relanzamiento) | 01:93 · 09:19 |
| redactor-04 | git/pr-con-github-token-sin-gate | nueva; ya lo cubre DF-113 (`.fabrica/brain/decisiones/`) | sin texto | 01:79 |
| constr-v1-02 | factory/guardia-texto-leido-como-orden | sí, enviada | sumar ocurrencia | 03-v1:39 |
| constr-v1-03 | fabrica/ro-125 (FA-125) | sí | cita | 03-v1:56 |
| revseg-v2-01 | fabrica/ro-111 (FA-111) | sí (alias metodo/vuelta-se-verifica-contra-el-diff-del-commit) | cita | 05-seg-v2:25 |
| revseg-v1-04 | secretos/credencial-efimera-push-actions | nueva (regla aplicada) | captura | 05-seg-v1:93 |
| revseg-v2-03 | secretos/actions-write-alcance-por-repo | nueva | plataforma:github-actions → buzón (completa) | 05-seg-v2:58 |
| probrojo-01 | tests/archivo-aun-inexistente | nueva | captura (fábrica, incompleta para el buzón) | 02:18 |
| auditor-02 | tests/aviso-tautologico | nueva, candidata a fábrica | captura (incompleta para el buzón) | 08:45 |
| auditor-03 | factory/brain-check-avisos-previos (alias brain/agente-sobre-tamano) | sí, enviada | sumar ocurrencia | 08:61 |
| auditor-04 | brain/requisitos-de-bloques | nueva; `corrida.md:55-67` lo dice en prosa | carril reglas: dato en corrida.md + pregunta de batería | 08:78 |
| redactor-01 | spec/fixtures-menos-de-20-operaciones | nueva; vecina de spec/fixtures-equivalencia-seleccion-20-operaciones | issue pedido decision-de-producto; antes confirmar cuántas trae E5 BTC 4h (inferida) | 01:31 |
| recepcion-01 | backtest/fixtures-corrida-actions | nueva | captura; la tarea dejó la plantilla, falta copiarla a `.github/` | 00:27 |
| aprob-v2-01 | factory/bloque-listo-pendiente-unico-atendido (alias aprobacion/listo-tras-pendientes-atendidos) | sí | sumar ocurrencia | 06-v2:26 |

Capturas inválidas: ninguna.

`lecturas.no_encontrado` (candidatas a índice/tema y batería):
- Qué workflow corre `backtest fixtures` y abre el PR (00:19): no existía; la tarea crea la plantilla.
- Cuántas operaciones trae E5 · btcusdt · 4h (01:22): solo en el artefacto o bucket de la corrida; no se ve desde la nube.
- Si `correr gestion|veto` y `fixtures` escriben en Supabase (05-seg-v1:22): solo en el código (`matriz/correr.ts`, `equivalencia/fixtures.ts`).
- Qué bloques previos exige cada bloque (08:19): solo en `matriz/correr.ts:132-136` y `orquestar.ts:62-71`.
