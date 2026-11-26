# DF-043 · Cierre de una tanda: bloque de integración, auditoría de toda la tanda, riesgo alto siempre y tabla por bloque

- **Estado:** vigente · sale de la decisión 043 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** La última fila de los bloques es siempre la de integración (`INT-1`): junta y prueba lo que los demás
construyeron por separado (navegación, permisos por rol, estados de punta a punta, documentos y correos con datos de
prueba). El riesgo y la auditoría se hacen una vez, sobre toda la tanda. Una tanda sale siempre en riesgo alto y nunca
entra sola (salvo la llave, DF-107). El PR lleva una tabla por bloque con su resultado.
