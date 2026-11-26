# Bitácora de aprendizajes

Bitácora de **solo agregar al final** (`docs/CLAUDE.md` §Bitácora). La escribe solo el bibliotecario de la fábrica en su
barrido, a partir de las capturas de `.fabrica/tareas/<id>/aprendizajes/` y `.fabrica/sesiones/`. No se lee al inicio
de una sesión: las reglas vigentes están en `brain/reglas/`.

## Estado de tareas

Sin tareas de la fábrica todavía (Fase 0, 17-nov-2026).

## Bitácora reciente

### 2026-11-17 — Fase 0: la fábrica se instala en este repo
**Contexto:** Spec v1.0.1 · instalación de la Software Factory desde `smorales-ia/if-ejecutiva` (manifiesto 1.0.0).
**Inconveniente:** varias pruebas de la fábrica (`*.check.mjs`) y los enlaces de sus agentes están amarrados al
proyecto de origen (su `factory.config.json`, sus ADR y sus reglas RO).
**Causa raíz:** la fábrica 1.0.0 no viaja con sus propias decisiones ni con las reglas de alcance «factory».
**Solución aplicada:** `scripts/producto/test-hooks.mjs` deja fuera esas pruebas con su motivo; los ADR y las RO que la
fábrica cita se heredan como resumen (`docs/brain/decisiones/`, `docs/brain/reglas/fabrica.md`).
**Prevención futura:** pedir a la fábrica que viaje con sus ADR y sus RO de alcance factory (`docs/brain/fabrica.md`).
