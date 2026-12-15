# `.fabrica/` · estado de la Software Factory

Archivos de trabajo de la factory ([DF-007](brain/decisiones/DF-007-software-factory.md)) y de
su aprendizaje ([DF-012](brain/decisiones/DF-012-brain-que-aprende.md)). No es especificación ni
reglas: eso vive en la Spec, en `docs/brain/` y en los `CLAUDE.md`. Nunca contiene secretos.
Procedimiento completo: skill `fabrica` (`.claude/skills/fabrica/`).

## Flujo de una tarea (lo lleva el director, sin preguntar nunca)
1. Llega un issue con la etiqueta `fabrica` → el director crea la rama `fabrica/<id>-<slug>` desde `dev`.
2. `node scripts/fabrica/estado.mjs iniciar …` crea `tareas/<id>/` y el director copia el issue a `issue.md`.
3. **Recepción** clasifica el issue y arma el contexto de lectura.
4. **Redactor** escribe la spec con criterios C1..Cn verificables (skill `spec-factory`).
5. **Probador en rojo** escribe los tests que fallan; quedan con candado.
6. **Constructor** hace lo mínimo para ponerlos en verde; **probador del gate** corre el gate del CI.
7. **Cuatro revisores** en paralelo (seguridad, código, UX, UI) → **aprobador**: listo u otra vuelta (máx. 3).
8. **Revisor de riesgo** calcula bajo / medio / alto; **auditor ciego** revisa solo el estado final.
9. El director abre el PR a `dev` con la carpeta de la tarea (los informes viajan con el código); nunca mergea.
10. **Bibliotecario** deja un resumen en la carpeta de la tarea. Si algo no está cubierto: estado `bloqueada` y PR borrador para Sergio.
11. Ya en `dev`, el **barrido** del bibliotecario (lo lanza el reanudador en una corrida sin tarea) destila las
    capturas al libro mayor, la bitácora y las reglas: es el único que los escribe (DF-012, enmienda AA1).

## Qué hay aquí
| Ruta | Qué es | Quién escribe |
|---|---|---|
| `README.md` | Este archivo | Carril reglas |
| `metodologia.md` | Metodología de trabajo del responsable (DF-111 · DF-112): el `CLAUDE.md` del proyecto la importa con la sección que pone `instalar.mjs` | Carril reglas, por PR a la fábrica |
| `VERSION` · `manifiesto.json` | Versión de la factory y huella de cada archivo suyo, con la deriva declarada del proyecto (AA13 · DF-039). Se regenera con `node scripts/fabrica/manifiesto.mjs generar` en el mismo PR que cambia un archivo de la factory (FA-150) | Quien cambia la factory |
| `llave.json` | Llave de tanda (DF-107): mientras esté en la rama de integración y no venza, la factory puede construirse a sí misma en las tandas que nombra. Vale solo leída del remoto; no es de la factory (no entra al manifiesto) y la borra el PR de su última tanda | Una sesión, con el merge del responsable; ningún agente |
| `plantillas/` | Formato exacto de cada archivo de una tarea (ejemplos válidos) | Carril reglas |
| `aprendizajes.schema.json` | Esquema de la captura de cada agente | Cambia solo por PR del carril reglas |
| `aprendizajes/registro.json` | Libro mayor: firmas, ocurrencias, fugas, lápidas, salud, vencimientos, tareas procesadas, último barrido e `issues_pedidos` (AA7: los crea `fabrica-issues.yml`). Si el proyecto no lo tiene, lo **siembra el instalador** (`instalar.mjs`, al instalar o actualizar la fábrica): una lección de alcance proyecto por cada RO vigente, con la marca `"semilla"`; si ya existe, nunca lo toca (DF-012) | **Solo** el bibliotecario, en su barrido; la semilla, el instalador una sola vez |
| `sesiones/<AAAA-MM-DD>-<slug>.json` | Captura de una sesión manual de Claude (AA4): viaja en su PR o en una rama `claude/captura-*` | La sesión; la lee solo el barrido |
| `metricas/` | `bateria-AAAA-MM-DD.json`: puntaje de la batería ciega (uno por barrido completo, nunca se edita) | El bibliotecario (barrido) |
| `tareas/<id>/` | Una carpeta por tarea (`<id>` = número del issue) | Ver tabla de abajo |

## Carpeta de una tarea: `tareas/<id>/`
| Archivo | Qué es | Quién escribe |
|---|---|---|
| `estado.json` | Etapa actual, vueltas, riesgo, bloqueo e historial | **Solo** el director, con `scripts/fabrica/estado.mjs` |
| `issue.md` | El issue tal como llegó | Director |
| `00-recepcion.md` · `contexto.md` | Clasificación del issue · punteros de lectura (el auditor no lo lee) | `recepcion` |
| `01-spec.md` | Spec de la tarea: alcance SÍ/NO, archivos, criterios C1..Cn, riesgos | `redactor-spec` |
| `02-pruebas.md` | Tests escritos, evidencia de que fallan, lista del candado | `probador-rojo` |
| `03-construccion.md` | Qué cambió, por qué y en qué archivos (por vuelta) | `constructor` |
| `04-gate.json` | Resultado de cada paso del gate | `probador-gate` |
| `05-rev-seguridad.json` · `-codigo` · `-ux` · `-ui` | Veredicto y hallazgos de cada revisor | Cada revisor |
| `06-aprobacion.json` | listo / otra_vuelta / bloqueado, con pendientes | `aprobador` |
| `07-riesgo.json` | Nivel de riesgo, motivos y si va a auto-merge | `revisor-riesgo` |
| `08-auditoria.md` | Primera línea `VEREDICTO: PASA` o `FALLA` | `auditor-ciego` (de la carpeta solo lee `01-spec.md`) |
| `aprendizajes/<NN>-<agente>[-vueltaK].json` | Lo que aprendió un agente (uno por agente y pasada) | Cada agente, al terminar su paso |
| `aprendizajes/09-director.json` | Rastro del director: modelo real, sesión, minutos, agentes relanzados y bloqueos del guardia (AM5) | El director, al cerrar |
| `bibliotecario.md` | Resumen del bibliotecario (modo tarea): firma y destino propuestos por ítem, para el barrido | El bibliotecario |

Las tareas **nunca** escriben `docs/aprendizajes.md`, `docs/brain/reglas/` ni un `CLAUDE.md`: lo hace el
bibliotecario por sus dos carriles de PR (registro y reglas), ver `.claude/agents/bibliotecario.md`.
