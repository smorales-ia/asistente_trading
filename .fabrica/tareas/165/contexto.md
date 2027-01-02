# Contexto · tarea 165 (solo punteros)

## Filas del INDICE (`docs/brain/INDICE.md`)
- «Un workflow de n8n, Resend, Pushover, el calendario macro» → Spec §9 y §7.4 · skill `plataforma-automatizacion`.
- «Documentos de `docs/`» → `docs/CLAUDE.md`.
- «Una tabla, una RPC…» no aplica (no toca `supabase/**`).

## ADR y RO
- RO: ningún tema de `docs/brain/reglas/` cubre n8n (Grep `^\*\*RO-|^## RO-|^### RO-` sin resultados). No aplica RO.
- ADR: ninguno específico de n8n en la fila del INDICE. Se usa `docs/brain/ambientes.md` (dev/prd, ADR-004) solo como
  contexto de `pruebas/` vs `prd/`.

## Tramos de la Spec
- §4.3 RF-31 → `docs/brain/spec-mapa.md` línea 149 y línea 384 de la Spec.
- §9.2 (fila `RD-humo`) → Spec línea 1207, 12 líneas (fila en 1211).
- §9.3 → Spec línea 1219, 10 líneas.
- §12.6 regla 6 → Spec línea 1347, 26 líneas (criterio de integración de la Tanda 2).
- RNF-11 → Spec línea 1260 (§10).

## Ficheros de la fábrica y del producto a leer
- `n8n/workflows/pruebas/*.json` y `n8n/workflows/prd/*.json` (existen: RD-error, RD-semana, RD-notificar, RD-watchdog, RD-informe; en pruebas además RD-despertador).
- `scripts/n8n/derivar-prd.mjs`, `scripts/n8n/workflows.test.mjs`.

## CLAUDE.md que se cargan
- `CLAUDE.md` raíz y `docs/CLAUDE.md`.
- `.claude/skills/reglas-proyecto/SKILL.md`, `plataforma-datos`, `plataforma-automatizacion`, `stack-app`.
