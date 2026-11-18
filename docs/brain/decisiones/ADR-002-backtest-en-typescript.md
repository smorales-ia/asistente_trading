# ADR-002 · El backtest se escribe en TypeScript

- **Fecha:** 17-nov-2026 · **Decidió:** Sergio, con el equipo de la Spec (fábrica, cuant, operación) · **Estado:**
  vigente (es la decisión DE-02 de la Spec; este ADR solo deja constancia)
- **Normado en:** Spec v1.0.1 §2.3 DE-02, §2.2 (stack), §2.5 (`packages/radar-core`, `packages/backtest`), RT-01,
  RT-02, RNF-01, RNF-02, RNF-08.
- **Código:** `packages/radar-core/` y `packages/backtest/` (llegan con la Tanda 1, bloques 1–5 de la Spec §3.4) ·
  `tsconfig.base.json` · `pnpm deno:check` (`scripts/producto/gate-paso.mjs`).

**Contexto.** Los archivos de origen del proyecto proponían el backtest en Python 3.14 con NumPy y vectorbt, y el radar
en vivo en TypeScript sobre Supabase. Eso dejaba dos implementaciones de los indicadores, un «puente» Python ↔ TypeScript
y una plataforma que ni el PC de Sergio ni la nube de la fábrica tienen (sin Python).

**Decisión.** **Un solo lenguaje, TypeScript, y una sola implementación** (`packages/radar-core`) para el backtest y el
radar: indicadores con semilla Pine, estrategias, motor de simulación (bucle sobre velas, ~400 líneas), riesgo, tamaño,
escalera, guardián y estadística (t-stat, Monte Carlo con fórmulas cerradas). El backtest (`packages/backtest`) es un
CLI Node que usa `radar-core`; las Edge Functions (Deno) y el dashboard lo importan por ruta. `radar-core` no tiene
dependencias ni importa `node:*`, `npm:*` ni `jsr:*`; el CI corre `deno check` sobre `src/mod.ts`.

**Consecuencias.** «Lo que se opera es lo que se probó» pasa a ser literalmente el mismo código (Spec §1.5 regla 2).
Se pierde vectorbt como oráculo y la pila SciPy; se mitiga con fixtures verificados a mano (5 operaciones por
estrategia, con gap y con stop y objetivo en la misma vela), tests de propiedad (sin mirar el futuro, costos nunca
negativos), y t-stat y Monte Carlo contrastados con valores calculados a mano. El volumen (185 k velas por corrida 4h)
corre en segundos en Node; las corridas completas van en GitHub Actions o en el PC, nunca en la nube de la fábrica (DE-12).
