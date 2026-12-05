# Bibliotecario · modo tarea · #31 (borrador para el barrido, no una decisión)

Capturas leídas: `aprendizajes/00-recepcion.json` (0 ítems) y `aprendizajes/09-director.json` (1 ítem). Estado: bloqueada en recepción, 0 vueltas. Reemplaza el borrador anterior, que usaba una firma que no está en la captura.

| ítem | firma | ¿existe? | destino propuesto (escalera) | evidencia |
|---|---|---|---|---|
| director-01 | reglas/prereg-ok-skill-vs-claude-md | no (registro sin esa firma ni alias; Grep «prereg» en registro, `docs/brain/reglas/`, `docs/CLAUDE.md`, `INDICE.md`: sin resultados) | captura → bitácora (1 ocurrencia, 0 vueltas). Si se repite: skill `reglas-proyecto` (alcance proyecto), por el carril reglas con el botón de Sergio (FA-03). Sin código (`verificable_con_codigo: false`) | aprendizajes/09-director.json:19-32 |

## Notas
- Choque de autoridad: `CLAUDE.md` permite cambiar un parámetro pre-registrado «con una tarea que lo pida y el OK de Sergio»; la skill `reglas-proyecto` (§Qué mira cada agente, recepción, l.69) frena todo pedido que toque `packages/backtest/config/**` sin esa excepción. Si chocan gana la skill, así que el pedido se bloquea aunque el OK esté en el issue.
- Propuesta para el barrido (no la decido yo): agregar a esa línea de la skill «salvo OK escrito de Sergio en el issue». Es cambio de skill, va por el carril reglas.
- Lo pendiente es una Duda para Sergio: confirmar esa excepción en la skill para poder cambiar la línea «Fin de semana (RN-12)» de `prereg.md` y su hash (`estado.json`, bloqueo del 5-dic-2026).
- Capturas inválidas: ninguna.

## lecturas.no_encontrado
- recepcion (00-recepcion.json:21-25): «¿Dónde vive el freno del viernes (RF-07 S8) en el código?». Respuesta: `packages/radar-core/src/motor/vetos.ts` y `simular.ts` (Grep de `bloqueaViernes`). `INDICE.md` no tiene esa fila (Grep sin resultados). Propuesta (carril reglas): agregar la fila al índice y una pregunta candidata a `docs/brain/pruebas/bateria-ciega.json` (ámbito proyecto).
