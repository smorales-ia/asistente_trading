# Pruebas en rojo · tarea 69

## Contrato de API que fijan los tests (la spec no nombra la función)
`ejecutarSemilla({ argv, raiz, env, fetch, sleep, ahora }): Promise<{ codigo, stdout, stderr }>`, exportada de
`packages/backtest/src/datos/semilla.ts`; al correrse como programa pone `process.exitCode`; al importarse no hace nada.
`prepararDatos` conserva su firma.

## Cn → test → falla con
| Cn | Archivo | Caso | Falla con |
|---|---|---|---|
| C1 | `packages/backtest/src/corrida/datos-mercado.test.ts` | C1 · siembra antes de descargar | ENOENT `data/manifest.json` (hoy no siembra; al descargar yahoo no hay manifiesto local) |
| C2 | idem | C2 · el manifiesto subido incluye lo sembrado | ENOENT `data/manifest.json` (ídem) |
| C3 | idem | C3 · sin semilla, todo como hoy (400 y 404) (400 / 404) | expected [manifest] to equal [manifest, semilla.json] (no consulta la semilla) |
| C4 | idem | C4 · un path de la semilla no sale de data/raw (×3) | stderr «descargar no dejó data/manifest.json» no contiene el path |
| C5 | idem | C5 · errores de la semilla sin clave ni cuerpo › a / b / c | stderr no contiene `500` / `503` / `data/semilla.json` |
| C6 | idem | C14 a C17 de hoy, sin tocar | pasan (6 verdes en total) |
| C7–C13 | `packages/backtest/src/datos/semilla.test.ts` | C7 … C13 | Cannot find module './semilla.ts' (el módulo lo crea la spec) |
| C14, C15 | idem | C14 · corre con Node solo, sin node_modules · C15 · importar no corre el comando | ídem |

## Comando y resumen
`cd packages/backtest && pnpm exec vitest run src/corrida/datos-mercado.test.ts src/datos/semilla.test.ts`
→ Test Files 2 failed | Tests 10 failed, 6 passed (16); `semilla.test.ts` no carga (módulo inexistente).
`pnpm typecheck` (packages/backtest): solo 2 errores TS2307 «Cannot find module './semilla.ts'» en mi test; se resuelven al crear el módulo.

## Cn sin test
Ninguno.

## Candado (el constructor no puede editarlos)
- `packages/backtest/src/corrida/datos-mercado.test.ts`
- `packages/backtest/src/datos/semilla.test.ts`
