# DF-039 · Manifiesto de archivos de la fábrica y guardia que lee la config desde la rama de integración del remoto

- **Estado:** vigente · sale de la decisión 039 del proyecto de origen (tabla en el [README](../README.md))

**Decisión.** `.fabrica/VERSION` y `.fabrica/manifiesto.json` (ruta → huella `sha256-<base64>`, saltos de línea
normalizados) dicen qué archivos son de la fábrica: todo lo que cuelga de sus carpetas (menos las 4 skills de proyecto)
y algunos sueltos; de un JSON del proyecto, solo algunas claves (`parciales`); lo del proyecto en una carpeta de la
fábrica va en `deriva`. Lo genera `node scripts/fabrica/manifiesto.mjs generar` y el gate falla si no calza (FA-150). La
guardia lee la config de `refs/remotes/origin/<integración>` en dos saltos, nunca del árbol de trabajo: editarla en una
rama no cambia ningún permiso, y sin config legible bloquea todo salvo `git fetch origin`.

**Espera de git (OK del responsable, 28-nov-2026).** Cada llamada a git de la guardia y de la llave espera hasta 15 s
(`TOPE_GIT_MS`); antes eran 3 s. En un PC Windows un `git cat-file` sano a veces tarda más que eso (arranque de
procesos lento, antivirus, disco) y la guardia bloqueaba todos los comandos con «no encuentro factory.config.json» aunque
las refs estaban bien. Esperar más no afloja nada: si git falla o no contesta a tiempo, la lectura lanza y la guardia
bloquea igual que antes.
