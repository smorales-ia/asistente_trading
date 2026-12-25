# Contexto · tarea 49 (solo punteros)

- INDICE: fila de backtest / corrida (`docs/brain/INDICE.md`, buscar «corrida» y «backtest-corrida»).
- ADR: `docs/brain/decisiones/ADR-005-corrida-reanudable.md` (RF-18 cómo se cumple; no cambia requisitos).
- ADR: `docs/brain/decisiones/ADR-016-despues-de-la-puerta-1.md` líneas 73–74 (issue 49: SC-01, SC-02 ya en RF-18; falta el código de `automatica`).
- RO: `docs/brain/reglas/corrida.md` (corrida completa, GitHub Actions). Grep `**RO-` para los títulos.
- Comandos: `docs/brain/reglas/comandos.md` línea ~40 (disparo manual de `backtest-corrida.yml`, `--ref dev`).
- Spec: RF-18 en línea 292 (1 línea). Mapa: `docs/brain/spec-mapa.md` fila RF-18. §3.3 (línea 268, 26 líneas).
- Archivos: `.github/workflows/backtest-corrida.yml`, `packages/backtest/ci/backtest-corrida.yml`.
- CLAUDE.md de carpeta que aplica: `docs/CLAUDE.md`.
