# Pruebas en rojo · tarea 29

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1 | packages/backtest/src/matriz/plan.test.ts | C1 · plan base sin 4h de índices: 24 corridas | expected [...] to have a length of 24 but got 30 |
| C2 | packages/backtest/src/matriz/plan.test.ts | C2 · gestion y veto agrupan solo las 8 combinaciones con datos | expected [...] to have a length of 8 but got 10 |
| C3 | packages/backtest/src/matriz/correr.test.ts | C3 · base corre sin velas 4h de índices | correr: bloque base: no se corrió nada; falta lo siguiente (código 1, esperado 0) |
| C4 | packages/backtest/src/matriz/correr.test.ts | C4 · gestion corre sin velas 4h de índices | correr: bloque gestion: no se corrió nada; falta lo siguiente (código 1, esperado 0) |
| C5 | packages/backtest/src/matriz/correr.test.ts | C5 · falta una vela con datos: el bloque no corre | pasa hoy (guarda de regresión: la validación debe seguir frenando; hoy ya frena) |
| C6 | packages/backtest/src/matriz/plan.test.ts | C6 · el plan de diseño pide solo velas que se construyen | pares del plan (10) distintos de los de ORIGEN (8) |
| C7 | packages/backtest/src/matriz/rendimiento.test.ts | C7 · bloque base del tamaño real sin 4h de índices en < 120 s | correr: bloque base: no se corrió nada; falta lo siguiente (código 1, esperado 0) |

Ajustes de tests existentes: C17 (30 → 24; falla hoy igual que C3 por faltar spx_4h/ndx_4h en `crearRaiz`), C13 (caso `ndx_4h.csv` → `xauusd_4h.csv`, pasa hoy y después), `crearRaiz` sin `spx_4h.csv` ni `ndx_4h.csv`.

## Comando y resumen
`pnpm --filter backtest exec vitest run src/matriz/plan.test.ts src/matriz/correr.test.ts src/matriz/rendimiento.test.ts`
→ 11 pasados · 7 fallidos (C1, C2, C3, C4, C6, C7, C17), todos por la aserción del comportamiento que falta.
`pnpm typecheck` → sin errores (dashboard, radar-core y backtest).
(Hubo que correr `pnpm install --frozen-lockfile` antes: faltaban dependencias.)

## Cn sin test
Ninguno. Nota: C5 ya pasa antes de construir porque hoy la validación frena por cualquier CSV faltante; su gemelo de presencia (C3) es el que obliga el cambio.

## Candado
- packages/backtest/src/matriz/plan.test.ts
- packages/backtest/src/matriz/correr.test.ts
- packages/backtest/src/matriz/rendimiento.test.ts
