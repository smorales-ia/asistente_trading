# DF-033 · Adjuntos de un pedido: se bajan y convierten en Node puro

- **Estado:** vigente · sale de la decisión 033 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** `scripts/fabrica/adjuntos.mjs` baja los archivos adjuntos de un issue y los convierte sin dependencias: un
lector de ZIP propio y un XML mínimo que rechaza DOCTYPE. Documentos de texto, planillas y presentaciones pasan a
Markdown (con tablas, imágenes numeradas y topes de tamaño); texto plano tal cual; PDF e imágenes se guardan para leer.
La descarga es inyectable, para probarla sin red.
