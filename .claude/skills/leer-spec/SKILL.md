---
name: leer-spec
description: Úsala SIEMPRE que haya que consultar requisitos de la Spec del proyecto (el único documento normativo, `rutas.spec` de factory.config.json) — una RF, RN, RT, RNF, una sección § o las reglas de una interfaz — antes de planificar, construir, probar o auditar. Lee solo el tramo exacto mediante el mapa (`rutas.spec_mapa`, hoy docs/brain/spec-mapa.md); nunca la Spec entera (miles de líneas).
---

# Leer la Spec por el mapa

La Spec es la fuente normativa única (ruta en `rutas.spec` de `factory.config.json`) y tiene miles de líneas:
**nunca se lee entera**. El mapa (`rutas.spec_mapa`, hoy `docs/brain/spec-mapa.md`, generado con
`pnpm spec:mapa`) dice en qué línea empieza cada ID y cada sección y cuántas líneas ocupa. Zonas, trampas de
IDs y qué parte de la portada saltar: skill `reglas-proyecto` §La Spec.

## Procedimiento

1. **Busca en el mapa sin leerlo entero**, con Grep:
   - un ID: `Grep "^\| RF-16" docs/brain/spec-mapa.md`
   - una sección: `Grep "^\| §3.5 " docs/brain/spec-mapa.md`
   La fila de una sección trae «Desde» y «Líneas». La de un ID trae en «Def.» la línea y su §
   (p. ej. `3649 (§3.5)`): busca luego esa § para saber cuánto leer.
2. **Lee solo ese tramo**: `Read` de la Spec (su ruta exacta está en la cabecera del mapa) con
   `offset` = línea inicial y `limit` = número de líneas (para un ID basta con su § o unas decenas de
   líneas desde «Def.»).
3. **Una RN**: usa la columna §13 del mapa (dónde se enuncia) y lee esas secciones con el paso 2.
4. **No leas la portada ni el historial de versiones** salvo que la tarea sea justamente de versiones.

## Trampas

- Un **⚠** en el mapa marca un ID con dos definiciones o estados distintos: lee **ambas** antes de
  construir y, si chocan, dilo en el plan o márcalo BLOQUEADO.
- Si el mapa no encuentra un ID, no adivines: busca el ID en la Spec con Grep (`-n`) y lee alrededor.
- Las trampas propias de esta Spec (IDs con dos sentidos): skill `reglas-proyecto`.

## Al citar

Cita como `Spec §x.y` (o el ID), sin número de versión: así la cita no envejece en el próximo bump. Si cambias la Spec: `pnpm spec:mapa` y commitea el mapa en el
mismo commit; `pnpm spec:check` falla si el mapa quedó viejo o si algo cita un § inexistente.
