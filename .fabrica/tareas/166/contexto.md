# Contexto · tarea 166 (solo punteros)

## Filas del INDICE (docs/brain/INDICE.md)
- «Un workflow de n8n, Resend, Pushover, el calendario macro» → Spec §9 y §7.4 · skill `plataforma-automatizacion`.
- «El chequeo de cada PR (CI, `.github/**`)» → `.github/README.md` · DF-014 de la fábrica.
- «Variables, secretos, Doppler, GitHub Environments, la nube» → `docs/brain/ambientes.md` · ADR-004.
- «Requisitos de cualquier interfaz» → `docs/brain/spec-mapa.md`.
- «Portabilidad del producto» → Spec §12.6 y RNF-11 · `scripts/producto/portabilidad.check.mjs`.

## ADR y RO que aplican
- ADR-004 · `docs/brain/decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md` (solo dev y prd).
- ADR-003 · `docs/brain/decisiones/ADR-003-despertador-supabase-n8n.md` (relación Supabase–n8n; revisar solo si el redactor lo cita).
- RO: ninguna RO de `docs/brain/reglas/` aplica (`corrida`, `datos`, `tests`, README.md verificados por Grep de `**RO-`).

## Tramos de la Spec
- §9 (línea 1198, 48 líneas) · §9.3 (línea 1219, 10 líneas) · §9.4 (línea 1229, 7 líneas).
- §12.6 (línea 1347, 26 líneas; reglas 5 y 6 en 1362–1366).
- §2.5 (línea 207, 40 líneas) · §12.3 (línea 1318, 11 líneas).
- RF-31 (línea 384) · RF-39 (línea 392) · RNF-06 (línea 1255) · RNF-11 (línea 1260).

## CLAUDE.md que se cargarán
- `CLAUDE.md` raíz (ya leído).
- `docs/CLAUDE.md` (si se toca `docs/`).
- `.claude/hooks/CLAUDE.md` (no aplica salvo que se toque un hook).

## Skills de proyecto
- `reglas-proyecto`, `plataforma-automatizacion`, `plataforma-datos`, `stack-app`.
