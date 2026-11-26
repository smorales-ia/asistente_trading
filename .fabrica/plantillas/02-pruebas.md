# Pruebas en rojo · tarea <N>

## Criterio → test
| Cn | Archivo de test | Caso | Falla con (≤ 3 líneas) |
|---|---|---|---|
| C1 | components/….test.tsx | «C1 · …» | `expected … to be …` |

## Comando corrido
`pnpm exec vitest run <archivos>` → <pasados> pasados · <fallidos> fallidos (fallan por la aserción, no por imports ni typos)

## Criterios sin test
- <Cn> · <comando de verificación> · <por qué no va en vitest>

## Candado (el constructor no puede editarlos)
- components/….test.tsx
