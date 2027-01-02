# Contexto · tarea 48 (solo punteros)

## Brain (docs/brain/INDICE.md)
- Fila «El backtest `packages/backtest`»: `docs/brain/reglas/corrida.md` (RO-01, RO-02) · `packages/backtest/config/**` riesgo alto.
- Fila «El núcleo `packages/radar-core`»: freno del viernes (RN-12, RN-37) en `packages/radar-core/src/motor/vetos.ts` (`bloqueaViernes`).
- Fila «El chequeo de cada PR (CI, `.github/**`)»: `.github/README.md` · `scripts/producto/gate-paso.mjs`.
- Fila «Tests»: `docs/brain/reglas/tests.md` · skill `stack-app` §Tests y gate.

## ADR y RO que aplican
- No hay ADR específico de este freno. Marco: ADR-002 (backtest en TypeScript, una sola implementación).
- RO-03 (un test que prohíbe algo en todo el proyecto se acota a su interfaz) y RO-05 (el grep de un criterio también ve comentarios; correrlo sobre el archivo terminado) en `docs/brain/reglas/tests.md`.
- `docs/brain/reglas/comandos.md`: leer antes de proponer comandos.

## Spec (por el mapa, docs/brain/spec-mapa.md)
- RF-07 · §3.3 · línea 285 · 1 línea
- RN-12 · §5.1 · línea 724 · 1 línea
- RN-37 · §5.7 · línea 953 (§5.7 empieza en 946, 15 líneas)

## Archivos que el redactor debe leer
- `packages/radar-core/src/motor/vetos.ts` (líneas 22–25)
- `packages/backtest/config/prereg.md` (línea 30)
- `scripts/producto/gate-paso.mjs`, `scripts/producto/gate-paso.check.mjs`

## CLAUDE.md de carpeta que se cargarán
- Ninguno de código. Se leyó `docs/CLAUDE.md` (bitácora y una sola Spec); no aplica a este cambio.
