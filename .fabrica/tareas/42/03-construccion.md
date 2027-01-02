# Construcción · tarea 42 · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| `docs/brain/INDICE.md` | M | Fila del backtest (23): suma que `packages/backtest/src/matriz/**` es riesgo medio, sin sus tests. Fila del workflow fuera de `.github/` (32): cambia la frase falsa («`riesgo.mjs` todavía no lo nombra…») por «`packages/backtest/ci/**` es riesgo medio» (PR #173) |

## Criterios → verificación
Carril sin código: no hay tests de la tarea. Cada Cn se corrió en la rama como dice la spec.
- C1 → `riesgo.mjs --archivos packages/backtest/ci/backtest-corrida.yml`: `medio`, con el texto de `regla` de la spec
- C2 → lo mismo con `backtest-fixtures.yml`: `medio`
- C3 → `riesgo.mjs --archivos packages/backtest/src/matriz/plan.ts`: `medio`, con el texto de `regla` de la spec
- C4 → `plan.test.ts` + `velas/construir.ts`: `bajo`, `"motivos": []`
- C5 → `node --test --test-name-pattern="solo suben" …`: 2 pruebas, `# pass 2`, `# fail 0`
- C6 → `config.mjs validar`: `OK · factory.config.json válido`
- C7 → los tres `grep -c` dan `0`, `1` y `1`; `git diff --numstat origin/dev -- docs/brain/INDICE.md` da `2	2`

Además: `brain:check` sale 0, `pnpm spec:check` sale 0 (0 errores, 0 avisos).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- En el alcance, ninguno.
- C7 pide `origin/dev...HEAD`, que solo ve lo commiteado; como no hice commit, medí contra el árbol de trabajo (`git diff --numstat origin/dev`). Tras el commit hay que repetirlo con `...HEAD`.
- Por lo mismo, `alcance.mjs verificar 42` corrido antes del commit cumple CE1 a CE3 pero no cuenta `INDICE.md`, y muestra «Carril según el diff: completo» porque aún no hay archivos propios commiteados. `alcance.mjs ver 42` dice `sin-codigo`.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
