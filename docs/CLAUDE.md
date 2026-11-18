# Reglas de `docs/`

- **Una sola especificación:** `_md/Radar_Especificacion_Proyecto_v1_0_1.md`. Toda decisión de producto (RF, RN,
  DE, RT, RNF) se integra ahí, en su sección. Se lee por el mapa (skill `leer-spec`), nunca entera.
  - Al bumpear la versión: versión en la cabecera y en el historial, `git mv` al nuevo número, `pnpm spec:mapa` y
    todas las referencias en el mismo commit. Nombre y versión interna coinciden (`spec:check` lo exige).
  - **Prohibido** crear una especificación paralela (`_notas/spec_*.md`, `*_v2_*.md`, cualquier `.md` que fragmente
    la Spec). Los IDs (RF · RN · RNF · RT · D · IF) no se renumeran; uno retirado se marca ⛔ y se conserva.
- `brain/` es el índice, los temas, las reglas RO-xx (`brain/reglas/`) y las decisiones (ADR): apunta a la Spec, no
  la reemplaza. Si algo choca, manda la Spec.
- `_fuentes/` (cuando Sergio apruebe la Spec, D-00) guarda los archivos de origen: plan, stacks, blueprint y
  revisiones. Son historia: explican el **por qué**; no se editan ni se citan como norma.
- `_sync_v0/<pantalla>/` son los prototipos de v0.dev: referencia visual, nunca código de producción (DE-07).
- `Objetivo.md` queda vacío de actividades: el trabajo entra por issues de GitHub con la etiqueta `fabrica`.
- Mapa: `brain/` · `_md/` (la Spec) · `_fuentes/` · `_sync_v0/` · `INSTALL.md` (instalación sin la fábrica, RNF-11).

## Bitácora (`aprendizajes.md`)

Bitácora de **solo agregar al final**; no se lee al inicio (las reglas están en `brain/reglas/`). La escribe **solo el
bibliotecario** en su barrido. Una sesión que resolvió un inconveniente deja una captura
`../.fabrica/sesiones/<AAAA-MM-DD>-<slug>.json` (esquema `../.fabrica/aprendizajes.schema.json`, `origen: sesion`;
ejemplo en `../.fabrica/plantillas/sesion.json`): un ítem por inconveniente con `sintoma`, `causa_raiz`, `solucion` y
`prevencion`. **Archivado** (única excepción a solo-agregar; tanda propia): si pasa ~1500 líneas, mover lo asimilado a
`_archivo/aprendizajes_AAAAMMDD.md`; en el vivo quedan el estado de tareas y las últimas ~200 líneas.
