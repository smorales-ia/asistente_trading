# Spec · tarea <N> · <título>

Estado: LISTA
<!-- Si una pregunta abierta bloquea: «BLOQUEADO: decisión de producto — <pregunta en una línea>» como
     PRIMERA línea del archivo, y se para ahí. Formato completo: skill spec-factory. -->

- **Interfaz:** <id de la interfaz> · **Tipo:** feat · **Scope:** <scope> · **Issue:** #<N>

## 1. Objetivo
<2–3 líneas: qué cambia para quién y por qué>

## 2. Contexto (fuentes)
- Spec §x.y · RF-xx · RN-xx (leídas por el mapa) · ADR-0xx · RO-xx
- Pedido: pedido.docx §2 (imágenes 3 y 4) <!-- solo si hay adjuntos: manda en el DETALLE (skill spec-factory §Pedido) -->

## 3. Alcance
**SÍ**
- <comportamiento que entra>

**NO**
- <lo que un constructor tentado haría «de paso»>
- <lo que hace otro pedido> (→ #<N> · Spec §x.y) <!-- comprobado en la spec de #N (ADR-063) -->

## 4. Archivos a tocar
<!-- Una ruta exacta por fila, entre backticks: de aquí salen el carril (alcance.mjs) y el CE1. -->
| Ruta | Acción | Qué |
|---|---|---|
| `components/<archivo>.tsx` | modificar | |
| `components/<archivo>.test.tsx` | crear | tests de C1..Cn |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar <N>`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/<N>/` · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 (si toca una plantilla copia de producción) parte de la vigente
en la rama de integración y no borra elementos que esta spec no nombra (ADR-066).

**Del cambio** (solo lo propio de esta tarea):
- **C1** · Dado <estado> · Cuando <acción> · Entonces <resultado observable>
  · **Pedido:** pedido.docx §2, imagen 3 <!-- solo si el criterio sale del adjunto -->
  · **Verifica:** `<archivo de test>` › «C1 · <nombre del caso>»
- **C2** · Dado … · Cuando … · Entonces se muestra «No pudimos completar la acción. Intenta nuevamente en unos segundos.»
  · **Verifica:** …

## 6. Riesgos y supuestos
- **Riesgo:** <datos, seguridad, nivel esperado (bajo/medio/alto) y qué lo subiría>
- **Supuesto:** <S1 · lo que se da por cierto y su fuente>

## 7. Preguntas abiertas
- P1 · <pregunta> · **Bloquea:** no · **Se resuelve con:** <cita>

## 8. Fuera de la Spec
- <lo que el issue pide y la Spec no cubre: no entra al alcance>
