# Contexto · tarea 69 (solo punteros)

## Filas del INDICE
- «El backtest `packages/backtest`» → Spec §3 (RF-01…RF-18) y §5.3–§5.8 · DE-12 · skill `stack-app` §Paquetes y §Tests · `packages/backtest/config/**` riesgo alto (no se toca) · `velas/origen.ts` · `datos/manifiesto.ts`.
- «Variables, secretos, Doppler, GitHub Environments, la nube» → `docs/brain/ambientes.md`.

## ADR y RO
- ADR-002 · `docs/brain/decisiones/ADR-002-backtest-en-typescript.md` (backtest en TypeScript, una sola implementación).
- RO: `docs/brain/reglas/tests.md` y `docs/brain/reglas/comandos.md` existen, sin identificadores RO-xx en el texto (Grep de `RO-[0-9]+` sin resultados en `docs/brain/reglas/README.md`).

## Tramos de la Spec (por el mapa)
- §3.3 Requisitos funcionales · línea 258, 26 líneas (RF-03 en 267; RF-18 en 282).
- §7.1 Datos de mercado gratuitos · línea 620, 16 líneas.
- §10 RNF · RNF-06 en 830, RNF-08 en 832.
- §11 RT · RT-08 en 851, RT-12 en 855.
- §15 D-11 en 1047.
- DE-12: en la Spec, línea 169 (§2.3); el mapa no tiene fila para DE-12.

## Skills de proyecto que aplican
- `.claude/skills/reglas-proyecto/SKILL.md`, `.claude/skills/plataforma-datos/SKILL.md` (clave secreta solo en Actions, Edge Functions y n8n; excepción del OK de Sergio en el issue), `.claude/skills/stack-app/SKILL.md`.

## CLAUDE.md de carpeta que se cargarán
- Ninguno de `packages/backtest/`. Aplican `CLAUDE.md` raíz y `docs/CLAUDE.md` (solo lectura, no toca `docs/`).

## Archivos del código (rutas comprobadas)
- `packages/backtest/src/corrida/datos-mercado.ts` y `.test.ts`.
- `packages/backtest/src/datos/yahoo.ts`, `descargar.ts`, `manifiesto.ts`, `fuentes.ts`.
