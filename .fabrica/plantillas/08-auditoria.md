VEREDICTO: PASA

# Auditoría ciega · tarea <N>

Lo escribe el auditor ciego (modo factory). La primera línea es `VEREDICTO: PASA` o
`VEREDICTO: FALLA`, sin nada antes ni al lado: el workflow de auto-merge la lee.

| Criterio | OK / FAIL | Evidencia (ruta:línea o comando) |
|---|---|---|
| C1 | OK | components/x.tsx:40 · `pnpm test` verde |
| Alcance (solo archivos de 01-spec.md) | OK | `git diff --name-only origin/<integración>...HEAD -- . ':(exclude).fabrica'` |
| Reglas duras (las de la sección «auditor» de cada skill de proyecto) | OK | grep sin resultados |

## FAIL (si los hay)
- <criterio · causa · evidencia>

## Solo en modo tanda (ADR-041 · ADR-043)
La tercera línea del archivo es, exacta, `INTEGRACIÓN: PASA` o `INTEGRACIÓN: FALLA`. Los criterios van por RF (los de
todas las `01-spec-<RF>.md`) y la integración (`01-spec-INT-1.md`) en su propia tabla:

| RF · criterio | OK / FAIL | Evidencia |
|---|---|---|
| RF-60 · C1 | OK | lib/x.test.ts › «C1 · …» · `pnpm test` verde |

| Clase | Criterio | OK / FAIL | Evidencia |
|---|---|---|---|
| navegación | INT-1 · C2 | OK | app/a/page.tsx:12 enlaza a app/b/page.tsx |
| permisos | INT-1 · C3 | OK | app/api/x/route.ts:8 · test «C3 · rol excluido» |
| estados | INT-1 · C4 | OK | test «C4 · recorrido de punta a punta» |
| documentos | — | No aplica | la spec: «No aplica: documentos — la tanda no genera PDF ni correo · Spec §x» |
