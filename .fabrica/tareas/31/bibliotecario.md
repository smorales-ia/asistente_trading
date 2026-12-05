# Bibliotecario · modo tarea · #31 (borrador para el barrido, no una decisión)

Capturas leídas: `aprendizajes/00-recepcion.json` (0 ítems) y `aprendizajes/09-director.json` (1 ítem). Estado: bloqueada en recepción, 0 vueltas. (Reemplaza un borrador anterior que citaba ítems que ya no existen en las capturas.)

| ítem | firma | ¿existe? | destino propuesto (escalera) | evidencia |
|---|---|---|---|---|
| director-01 | pedido/prereg-sin-ok-explicito | no (registro sin alias; Grep «prereg», «bump», «sin-ok» en registro, `docs/brain/reglas/`, `docs/CLAUDE.md`, `INDICE.md`: sin resultados) | captura → bitácora (1 ocurrencia, costo bajo, 0 vueltas); sin RO ni código (`verificable_con_codigo: false`) | aprendizajes/09-director.json:19-24 |

## Notas
- Lección: desbloquear integrando la decisión en la Spec (v1.2.0, PR #34) no basta si el pedido también toca `packages/backtest/config/**` (pre-registro, `prereg.md` y su `canonical_hash`): hace falta el OK escrito de Sergio para ese archivo. Ya lo cubre CLAUDE.md «Cosas que Claude Code NO debe hacer» (cambiar un parámetro pre-registrado sin tarea y OK de Sergio); no sube a RO por ahora.
- Lo pendiente es una Duda para Sergio: autorizar cambiar la línea «Fin de semana (RN-12)» de `prereg.md` y recalcular su hash (`estado.json` bloqueo, 5-dic-2026).
- Capturas inválidas: ninguna.

## lecturas.no_encontrado
- recepcion (00-recepcion.json:21-25): «¿Dónde vive el freno del viernes (RF-07 S8) en el código?». Respuesta en `packages/radar-core/src/motor/vetos.ts` y `simular.ts` (Grep de `bloqueaViernes`). Propuesta (carril reglas): agregar esa fila a `docs/brain/INDICE.md` y pregunta candidata para `docs/brain/pruebas/bateria-ciega.json` (ámbito proyecto).
