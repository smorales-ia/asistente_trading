# Bibliotecario · tarea #30 (modo tarea) · borrador para el barrido, no una decisión

Las 11 capturas son válidas. El registro no tiene ninguna de estas firmas (ni en `alias`). El Grep de `docs/brain/` y las reglas no encontró otra regla que las cubra.

| ítem | firma | ¿existe? | destino propuesto | evidencia |
|---|---|---|---|---|
| recepcion-01 | factory/nombre-job-ya-usado | no | captura (proyecto, 1 vez) | 00-recepcion:l.45 yml |
| redactor-spec-01 | spec/rf18-relanzar-automatica | no | issue `decision-de-producto` (RF-18 solo nombra bloque y ambiente) | 01-redactor-spec; Spec l.280 |
| redactor-spec-02 | metodo/premisa-medida-workflow | no | captura; posible alias de `metodo/premisa-medida-cambio-minimo` | orquestar.ts:42; oos.ts:72 |
| probador-rojo-01 | factory/regresion-verde-desde-el-inicio | no | captura; es de la fábrica: buzón de salida | orquestar.test.ts «21 passed» |
| constructor-01 | factory/candado-github-fuente-en-paquete | no | captura (`regla_aplicada`, cuenta como cita) | workflow.test.ts:221 |
| constructor-02 | metodo/premisa-medida-cambio-minimo | no | captura (`regla_aplicada`, FA-48) | vitest 31 passed |
| constructor-03 | ci/outputs-de-paso-saltado | no | bitácora (1 entrada agrupada) | backtest-corrida.yml (if de la corrida) |
| rev-seguridad-01 | factory/permisos-job-por-evento | no | bitácora | backtest-corrida.yml:63 y :94 |
| rev-seguridad-02 | factory/input-solo-en-if | no | captura (`regla_aplicada`); guardia: test C25 | workflow.test.ts:130 |
| rev-seguridad-03 | secretos/artefacto-contenido-y-visibilidad | no | bitácora | backtest-corrida.yml:124 |
| aprobador-01 | factory/gate-sha-vs-head | no | captura (`regla_aplicada`) | `git diff 2b7d0f1 HEAD --stat` |
| revisor-riesgo-01 | factory/riesgo-workflow-fuera-de-github | no | `factory.config.json` (`riesgo.reglas_proyecto`, medio para `packages/backtest/ci/**`): por el carril reglas. Cuesta como 1 con costo medio, sin repetirse aún | riesgo.mjs «bajo»; yml:58 |
| auditor-ciego-01 | factory/brain-check-avisos-previos | no | buzón de salida a la fábrica (`candidata_fabrica`); es del tooling, no editable aquí | `pnpm brain:check`, 6 avisos [tamano] |
| auditor-ciego-02 | spec/if-workflows-tabla-de-caminos | no | no propongo cambio: apunta a `.claude/skills/spec-factory/` (es de la fábrica, FA-143); a lo más buzón | yml:108; 01-spec:l.125 |
| auditor-ciego-03 | ui/workflow-dispatch-input-ignorado | no | issue `decision-de-producto` (`bloque` required e ignorado con `modo=automatica`) | yml:29 y :40 |
| director-01 | director/agentes-async-y-hook-cierre | no | captura; ya citada a FA-159 y DF-027 (de la fábrica) | 09-director |

## Notas
- Candidatas al buzón (alcance `factory` o `plataforma:*`): probador-rojo-01, auditor-ciego-01, director-01, y las de `plataforma:github-actions` (constructor-03, rev-seguridad-01/-02/-03, auditor-ciego-02). Los 3 `factory` y los 4 de `plataforma:github-actions` con síntoma, causa y prevención son enviables. Los `regla_aplicada` (sin síntoma) no se envían.
- constructor-03 y rev-seguridad-01 están en un mismo archivo: se pueden agrupar en una sola entrada de bitácora.
- Una captura trae `lecturas.no_encontrado` en 4 pasos. Son correcciones del índice o preguntas candidatas para la batería, por el carril reglas:
  - recepción: contrato de relanzar la corrida (SC-01) en `packages/backtest/src/corrida/`.
  - seguridad: efecto de las reglas del environment `dev` sobre `workflow_dispatch`, que `docs/brain/ambientes.md` no dice.
  - riesgo: nivel de riesgo de un workflow fuente fuera de `.github/`.
  - auditor: semántica de `inputs` y `||` en Actions.

## Capturas inválidas
Ninguna.
