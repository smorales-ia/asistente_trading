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

### 2026-11-26 — Supabase CLI 3: el despliegue de dev pide `--remote` y `--yes`
**Contexto:** primer despliegue de `supabase-deploy.yml` al entrar el PR #1 a `dev` (Fase 0); sesión local
(captura `.fabrica/sesiones/2026-11-26-supabase-cli3-remote.json`).
**Inconveniente:** el job `desplegar` falló dos veces: primero intentó conectarse a la base local en vez de
`iapro-dev`; después pidió confirmación y terminó en 1 sin aplicar nada, porque en CI no hay terminal.
**Causa raíz:** la CLI 3.0 cambió dos cosas: `db push` apunta a la base local por defecto y todo cambio en un proyecto
remoto pide confirmación.
**Solución aplicada:** `db push --include-all --remote --yes` y `functions deploy --yes`
(`.github/workflows/supabase-deploy.yml:104` y `:115`, PR #3 y #4); el dato quedó en `docs/brain/supabase.md:39`.
**Prevención futura:** la CLI sigue fijada (3.2.0); al subirla de versión mayor, leer sus notas de cambio. Las dos
lecciones son de la plataforma Supabase: van a la fábrica por el buzón (firmas `supabase/cli3-db-push-remote` y
`supabase/cli3-yes-en-ci`).

### 2026-11-27 — FA-137: la ceguera no reconoce `--exclude-dir=.fabrica` pegado a la comilla de cierre del backtick
**Contexto:** Tanda 1 del Radar (issue #7, PR #9 borrador) bloqueada el 26-nov-2026 en la fase «solo specs» y
desbloqueada el 27-nov-2026 desde el PC del responsable (DF-108); sesión local (captura
`.fabrica/sesiones/2026-11-27-fa137-exclude-dir.json`).
**Inconveniente:** (1) la spec de la tanda quedó bloqueada por FA-137 aunque el comando del criterio excluía la carpeta
de la fábrica, y al reescribir la prosa el chequeo pasó a acusar que el criterio «nombra la carpeta»; (2) el guardia de
comandos bloqueó a ratos con «no encuentro `factory.config.json` en refs/remotes/origin/HEAD», y al repetir el mismo
comando pasaba.
**Causa raíz:** (1) el lookahead final de `EXCLUYE_FABRICA` en `.claude/hooks/ceguera.mjs` no admite el backtick con que
Markdown cierra el comando; (2) no confirmada: `leerConfigRemota()` convierte cualquier fallo de `git cat-file` en ese
mismo mensaje y descarta el stderr (las mediciones dieron 0,12–0,15 s, sin fallos).
**Solución aplicada:** (1) el flag antes del patrón y de la ruta, sin nombrar la carpeta en la prosa, y
`estado.mjs desbloquear 7`; (2) repetir el comando. Datos en `docs/brain/fabrica.md` §Pendientes, puntos 6 y 7.
**Prevención futura:** los dos son hooks núcleo de la fábrica: se arreglan en `smorales-ia/fabrica` (issues 12 y 13 de
ese repo) y van por el buzón (firmas `factory/ceguera-exclude-dir-backtick` y
`factory/guardia-config-remota-intermitente`). Mientras tanto, validar cada `01-spec` con `criteriosCiegos()` desde el
PC y mandar los comandos de a uno si el guardia empieza a fallar.
