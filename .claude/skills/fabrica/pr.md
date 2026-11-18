# Fábrica · cuerpo del PR

El director lo arma en un archivo temporal fuera del repo y lo pasa con `--body-file`. En español
simple: lo lee `<responsable>`. Todo dato sale de los informes de la carpeta; nada se inventa ni se resume
de memoria. En el cuerpo de un PR los enlaces relativos no funcionan: `<B>` se reemplaza por la URL
completa `https://github.com/<repo>/blob/<rama>/.fabrica/tareas/<N>` (valores del proyecto: [referencia.md](referencia.md)).
En «Informes» van solo los que existen: el carril corto omite pruebas en rojo y revisores (ADR-023).

## Normal

```markdown
## Qué pide el issue
#<N> · <título>. <2–3 líneas con el objetivo, tomadas de 01-spec.md §Objetivo>
El issue se cierra solo cuando este cambio llegue a producción (rama <producción>).

## Lo que entendí de tu documento
<las líneas de la sección «Lo que entendí de tu documento» de 00-recepcion.md, tal cual y con sus citas
(«pedido.docx §2, imagen 3»), máximo 10; si la recepción no la escribió (el issue no traía adjuntos), omite esta sección.>

## Criterios de aceptación
| Criterio | Estado | Cómo se verifica |
|---|---|---|
| C1 · <resumen en una línea> | ✅ cumple / ❌ falla | <test o comando de 01-spec.md> |

(Estado según 08-auditoria.md; si el auditor no lo nombra, según 04-gate.json y 06-aprobacion.json.)

## Resultado
- **Auditoría:** VEREDICTO: <PASA|FALLA> — <motivo principal si FALLA>
- **Riesgo:** <bajo|medio|alto> — <motivos de 07-riesgo.json, una línea cada uno>
- **Auto-merge:** <sí, cuando gate y secretos pasen | no: lo decide <responsable>>
- **Vueltas del aprobador:** <K> de 3 · **Gate:** <verde|rojo>

## Informes (viajan con el código)
- [Recepción](<B>/00-recepcion.md) · [Spec](<B>/01-spec.md) · [Pruebas](<B>/02-pruebas.md)
- [Construcción](<B>/03-construccion.md) · [Gate](<B>/04-gate.json)
- Revisiones: [seguridad](<B>/05-rev-seguridad.json) · [código](<B>/05-rev-codigo.json) · [UX](<B>/05-rev-ux.json) · [UI](<B>/05-rev-ui.json)
- [Aprobación](<B>/06-aprobacion.json) · [Riesgo](<B>/07-riesgo.json) · [Auditoría](<B>/08-auditoria.md) · [Estado](<B>/estado.json)

## Pendientes para <responsable>
<lo que 01-spec.md dejó en «Fuera de la Spec» o «Preguntas abiertas», los `descartes` de 06-aprobacion.json,
los hallazgos `baja` que nadie atendió y cada línea «Aviso (CE4…)» de `alcance.mjs verificar` (una plantilla copia de
producción: «antes de pegarla, compárala con el valor vigente en producción», ADR-066); si no hay, «Ninguno».>

Si este PR queda atrás de <integración> o choca con ella, lo cuida `fabrica-al-dia` (ADR-066): ver el comentario
«Rama al día» o «Conflicto con <integración>». Para traer lo último a mano, pon la etiqueta `<etiquetas.actualizar_rama>`.

Hecho por la Software Factory (skill `fabrica`). Nadie de la factory mergea este PR.
```

## Tanda

Si `estado.json` trae `tanda` (varias RF en bloques, un solo PR · ADR-041 · ADR-043). El borrador se abre tras la
fase «solo specs» con tanda.md de cuerpo; al cerrar la tanda, este cuerpo **reemplaza** al de tanda.md (`SKILL.md`
§Tanda, fase 3) y lo completa sin repetirlo:
- La tabla «Bloques» de tanda.md no se copia: la reemplaza la salida de `node scripts/fabrica/tabla-tanda.mjs <N>`, tal
  cual y nunca a mano (los mismos estados, causas y vueltas, más líneas · pruebas · pantallas, con 📷 las rutas que
  fotografía el robot de capturas, y lo que ningún bloque declara).
- «Pendientes» es la sección «Preguntas para `<responsable>`» de tanda.md, tal cual, más lo que dejaron las
  aprobaciones de los bloques; tanda.md completo queda enlazado en «Informes».
Riesgo **alto siempre** (`riesgo.mjs`): nunca auto-merge. Lleva la etiqueta de revisión; «Ready for review», el merge,
qa y producción los decide `<responsable>` con su clic.

```markdown
## Qué pide el issue
#<N> · <título>. Tanda de <n> RF en <k> bloques (<RF-a, RF-b…>). <2 líneas del objetivo, de 01-spec-INT-1.md>
El issue se cierra solo cuando este cambio llegue a producción (rama <producción>).

<la salida de tabla-tanda.mjs, tal cual>

## Integración (último bloque, INT-1)
| Clase | Criterio | Estado |
|---|---|---|
| Navegación entre pantallas | INT-1 · C<n> · <resumen en una línea> | ✅ cumple / ❌ falla / No aplica: <motivo> |
| Permisos por rol | … | … |
| Estados de punta a punta | … | … |
| PDF y correo con datos de prueba | … | … |

(Estado según 08-auditoria.md, tabla de integración.)

## Resultado
- **Auditoría de la tanda:** VEREDICTO: <PASA|FALLA> · INTEGRACIÓN: <PASA|FALLA> — <motivo principal si alguna FALLA>
- **Riesgo:** alto — una tanda nunca entra sola · <los demás motivos de 07-riesgo.json, una línea cada uno>
- **Auto-merge:** no. Lo revisa y mergea <responsable>; qa y producción, también con su clic.
- **Gate:** <verde|rojo>, una vez sobre toda la tanda

## Qué decides tú
Primero aprieta «Ready for review»: el robot de capturas saca entonces las fotos (en borrador no corre).
<Si hay bloques parciales o bloqueados: «Quedaron parciales: k · <nombre> (<causa>)… ¿Entra así o esperas?» (ADR-003);
si todos están listos: «Todos los bloques listos: mira la tabla y las fotos del robot, y mergea».>

## Informes (viajan con el código)
- [Resumen de la tanda](<B>/tanda.md) · specs: [RF-a](<B>/01-spec-RF-a.md) · … · [integración](<B>/01-spec-INT-1.md)
- Informes de cada bloque: [bloque 1](<B>/bloques/1/) · … · [Auditoría de la tanda](<B>/08-auditoria.md) · [Riesgo](<B>/07-riesgo.json) · [Estado](<B>/estado.json)

## Pendientes para <responsable>
<la sección «Preguntas para <responsable>» de tanda.md, tal cual, más lo que dejaron las aprobaciones de los bloques;
si no hay nada, «Ninguno».>

Hecho por la Software Factory (skill `fabrica`). Nadie de la factory mergea este PR.
```

## Bloqueado

Mismo cuerpo, pero empieza así y omite las secciones de etapas que no corrieron:

```markdown
> **BLOQUEADO en la etapa <etapa>:** <motivo de estado.json → bloqueo.motivo>
> **Qué necesita de ti:** <la pregunta en una línea, si es decisión de producto; o «revisar el error
> técnico» con el archivo y la línea donde se ve>

Este PR es un borrador: no se mergea. Responde **editando el texto del issue** #<N> (la factory no lee comentarios);
luego cierra este PR sin mergear y vuelve a poner la etiqueta <etiquetas.disparo> en el issue: la tarea empieza de cero.
```

## Frenado

Igual que Bloqueado (borrador, etiqueta de revisión), pero empieza así:

```markdown
> **FRENADA en la etapa <etapa>:** quitaste la etiqueta <etiquetas.disparo> del issue #<N> (<motivo de estado.json → bloqueo.motivo>).
> **Qué haces:** si hay que corregir el pedido, edita el texto del issue. Luego cierra este PR sin mergear (la rama
> se borra sola) y vuelve a poner la etiqueta <etiquetas.disparo>: la factory empieza de cero con el issue corregido.
```
