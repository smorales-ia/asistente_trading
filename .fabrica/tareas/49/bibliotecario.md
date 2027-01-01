# Bibliotecario · tarea #49 (borrador para el barrido; no decide nada)

Rutas de captura relativas a `.fabrica/tareas/49/aprendizajes/`.

| Ítem | Firma propuesta | ¿Existe? (o alias de) | Destino propuesto | Evidencia |
|---|---|---|---|---|
| probador-rojo-01 · constructor-02 | `factory/copia-workflow-producto` | alias de `factory/candado-github-fuente-en-paquete` (#30) | una ocurrencia; regla RO, nota 1 | `02-probador-rojo.json:18-30` · `03-constructor-vuelta1.json:36-49` |
| constructor-01 (regla aplicada) | `factory/huella-codigo-corrida` | alias de `corrida/ro-01` | solo cita | `03-constructor-vuelta1.json:21-34` |
| revisor-seguridad-01 (regla aplicada) | `tests/workflow-permisos-por-test` | nueva | solo cita (casos C23 y C25) | `05-revisor-seguridad-vuelta1.json:31-47` |
| revisor-seguridad-02 | `tests/input-opcional-valor-vacio` | nueva | bitácora; buzón (`plataforma:github-actions`) | `05-revisor-seguridad-vuelta1.json:48-69` |
| revisor-seguridad-03 · aprobador-02 | `factory/desbloqueo-ok-sin-enlace` | nueva | bitácora; buzón | `05-revisor-seguridad-vuelta1.json:70-90` · `06-aprobador-vuelta1.json:41-54` |
| auditor-ciego-03 | `factory/copia-github-ok-en-commit` | alias de la anterior (mismo OK sin rastro) | una ocurrencia por tarea; mismo pedido del buzón | `08-auditor-ciego.json:60-78` |
| revisor-seguridad-04 (fuga de FA-135) | `factory/candado-sed-filtro` | alias de `factory/candado-falsos-positivos` (ya enviada) | ocurrencia y fuga, sin texto nuevo | `05-revisor-seguridad-vuelta1.json:91-110` |
| aprobador-01 (regla aplicada) | `factory/aprobacion-gate-sha-vigente` | alias de `factory/gate-sha-vs-head` | una ocurrencia | `06-aprobador-vuelta1.json:23-40` |
| auditor-ciego-01 | `factory/alcance-ce3-avisos-mezclados` | nueva (cercana a `factory/brain-check-avisos-previos`) | buzón; el check es de la fábrica (`scripts/fabrica/alcance.mjs:276`), aquí no se toca | `08-auditor-ciego.json:22-42` |
| auditor-ciego-02 (regla aplicada) | `metodo/auditor-criterio-ya-pasa` | alias de `fabrica/ro-48` (FA-48) | solo cita | `08-auditor-ciego.json:44-59` |

**Nota 1 (copia del workflow).** El tema ya salió en #30 y en #49 bloqueó la construcción: cumple la condición para
una RO. `docs/brain/INDICE.md:32` ya dice que una persona copia `packages/backtest/ci/*.yml`, pero no que
`workflow.test.ts` › C26 queda rojo hasta esa copia. Propuesta, por el carril reglas: esa frase en
`docs/brain/reglas/corrida.md`. Las capturas la marcan `proyecto` y la firma existente es `factory`: el barrido decide
el alcance.

## Capturas inválidas (según `.fabrica/aprendizajes.schema.json`; el barrido las salta)
- `00-recepcion.json`: faltan `issue`, `modelo`, `fecha`, `paso` e `items`; `lecturas` es una lista y sobran
  `alcance` y `no_encontrado`.
- `01-redactor-spec.json`: el `resumen` de `items[1]` tiene 209 caracteres (máximo 200). Trae
  `spec/rf18-relanzar-automatica` (ya existe, con issue pedido), `spec/workflow-copia-github` (nota 1) y
  `metodo/premisa-medida` (alias de `fabrica/ro-48`).
- `04-probador-gate-vuelta1.json`: falta `issue`. No trae ítems.
- `09-director.json`: el `resumen` de `items[0]` tiene 384 caracteres y `DF-108` no calza con el patrón de
  `reglas_relacionadas`. Trae `pr/desbloqueada-reusa-borrador`, alias de `pr/borrador-de-bloqueo-tras-desbloqueo`.

## `lecturas.no_encontrado`
- `05-revisor-seguridad-vuelta1.json:21-27`: «¿Dónde queda escrito el OK del responsable cuando una sesión desbloquea
  una tarea escribiendo en `.github/`?». Solo lo halló como texto en `estado.json` y `03-construccion.md`. Candidata a
  la batería ciega, junto con `factory/desbloqueo-ok-sin-enlace`.

**Para el barrido:** `spec/rf18-relanzar-automatica`: la Spec v1.2.11 ya trae SC-01
(`docs/_md/Radar_Especificacion_Proyecto_v1_2_11.md:292`). Cerrarla cuando #49 llegue a `dev`.
