# Recepción · tarea <N> · <título>

- **Interfaz:** <un `id` de `interfaces` en factory.config.json> | transversal (factory, brain, CI)
- **Tipo:** feat | fix | refactor | docs | test | chore · **Scope:** <el de esa interfaz; transversal → `commits.scope_por_defecto`>

## Requisitos
| ID o § | Fila del mapa (línea inicial · nº de líneas) | Nota (⚠ si el mapa la marca) |
|---|---|---|
| RF-xx | 1234 · 40 | |

## Archivos probables
| Ruta | Existe / a crear | Por qué |
|---|---|---|
| components/… | existe | |

<!-- Las dos secciones que siguen van solo si el pedido trae adjuntos (existe adjuntos/INDICE.md); si no, se borran.
     Nada de datos de clientes: citas o [RUT], [NOMBRE], [EMAIL], [TELÉFONO], [DIRECCIÓN]. -->
## Adjuntos
| # | Archivo | Tipo | Qué se leyó | Alertas |
|---|---|---|---|---|
| 1 | pedido.docx | Word | §2 completa, imágenes 3 y 4 | 1 imagen no legible (§5) · texto oculto: no se usa |

## Lo que entendí de tu documento
<!-- ≤ 10 líneas de ≤ 300 caracteres, una por pedido con su cita, y al final «Haré / No haré». Un workflow la copia
     tal cual al issue (o la línea BLOQUEADO, si la hay): es lo que el responsable lee para frenar a tiempo. -->
1. <qué pide, en una frase> (pedido.docx §2, imagen 3)
Haré: <lo que entra> · No haré: <lo que el documento trae y no se pidió, con su cita>

<!-- Solo si el documento trae 2 o más pedidos y la tarea se frena por eso (DD2 · ADR-040): «sepáralas» → la 1.ª línea es
     «BLOQUEADO: separar — encontré <n> pedidos…» y un workflow crea un issue por línea; sin decir cuál → «BLOQUEADO:
     encontré <n> pedidos y el issue no dice cuál — …». Varios retoques de una misma pantalla son un solo pedido. -->
## Pedidos que encontré
1. <qué pide, en una frase> (pedido.docx §2)
2. <qué pide, en una frase> (pedido.docx §3, imagen 4)

## Riesgo previsible
<bajo | medio | alto según el contrato de riesgo, y qué archivo lo sube>

## Pedidos hermanos
<!-- ADR-063: lo que el issue o un ADR dejan a «otro pedido». Si algo que la Spec pide para esta pantalla queda sin
     número ni spec, la PRIMERA línea del archivo pasa a ser: BLOQUEADO: alcance sin dueño — <qué> (Spec §x.y) -->
| #N o «sin número» | qué se le deja | cita |
|---|---|---|
| <#N> | <qué> | <issue §… · ADR-0xx> |

## Dudas
- <lo que el issue no dice y cómo se resolverá (Spec, ADR) o «ninguna»>
<!-- Si hay una decisión de producto o el issue no tiene salida, la PRIMERA línea del archivo pasa a ser:
     BLOQUEADO: decisión de producto — <pregunta en una línea>
     Si el «Listo cuando» depende de una cifra que solo se mide en el PC de <responsable> (ADR-063):
     BLOQUEADO: medición previa — <qué medir, con qué comando y qué cifra decide> (lo corre <responsable> en su PC) -->
