# Contexto · #134 (solo punteros)

## Filas del INDICE
- Fila «El backtest `packages/backtest`» → `docs/brain/reglas/corrida.md` (RO-01, RO-02) · Spec §3 y §5.3–§5.8 · DE-12 · `packages/backtest/config/**` riesgo alto.
- Fila «La clave secret de Supabase fuera de la nube» → `packages/backtest/src/cli.ts` (orden `fixtures`, RF-14).
- Fila «Un workflow del producto fuera de .github/» → `packages/backtest/ci/*.yml` y `.github/README.md`.
- Fila «El chequeo de cada PR (CI, .github/**)» → `.github/README.md`.

## ADR y RO que aplican
- RO-01 · RO-02 → `docs/brain/reglas/corrida.md`
- ADR-016 → `docs/brain/decisiones/ADR-016-despues-de-la-puerta-1.md` (§Consecuencias: fixtures de E5 pendientes, van como tarea propia)
- ADR-002 → `docs/brain/decisiones/ADR-002-backtest-en-typescript.md` (una sola implementación)

## Tramos de la Spec (por el mapa)
- RF-14 → línea 286, 1 línea (§3.3)
- §3.6 Resultado de la Puerta 1 → línea 318, 19 líneas
- §7.5 Fixtures y puente con Pine → línea 778, 10 líneas
- RT-12 → línea 969 (§11)

## Código existente (punteros)
- `packages/backtest/src/equivalencia/fixtures.ts` (orden `fixtures`)
- `packages/backtest/src/cli.ts`

## CLAUDE.md de carpeta que aplican
- `docs/CLAUDE.md`
- `.claude/hooks/CLAUDE.md` (no aplica a esta tarea de datos; solo si se toca `.claude/`)
