# Pruebas en rojo · tarea 46

## Cn → test → falla con
| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| C1 | `packages/backtest/src/datos/yahoo.test.ts` | `#46 · Yahoo en un pedido por serie › C1 · un solo pedido para varios meses` | `expected "vi.fn()" to be called 1 times, but got 3 times` |
| C2 | idem | `C2 · meses ya bajados en medio del rango` | `expected "vi.fn()" to be called 1 times, but got 2 times` |
| C3 | idem | `C3 · mes sin velas dentro del rango` | `expected "vi.fn()" to be called 1 times, but got 3 times` |
| C4 | idem | `C4 · sin meses pendientes no hay pedido` | `expected "vi.fn()" to be called 1 times, but got 3 times` (gemelo de presencia) |
| C5 | idem | `C5 · Yahoo usa la espera larga ante 429` | error `HTTP 429 tras 4 intentos` en vez de `tras 6 intentos` |
| C6 | `packages/backtest/src/datos/http.test.ts` | `#46 · http · reintentos con opción › C6 · 429 seguido: 6 intentos con 15 a 240 s` | `"HTTP 429 tras 4 intentos"` |
| C7 | idem | `C7 · Retry-After en segundos` | sleep recibió `1000`, esperaba `90000` |
| C8 | idem | `C8 · Retry-After bajo el calendario, sobre el tope o con fecha` | sleep recibió `1000`, esperaba `15000` |
| C9 | idem | `C9 · sin la opción, las esperas de siempre` | pasa hoy (red de seguridad del comportamiento por defecto; debe seguir pasando) |
| C10 | idem | `C10 · con la opción, un 404 no se reintenta` | pasa hoy (el cuarto parámetro se ignora; debe seguir pasando) |
| C11 | `packages/backtest/src/datos/descargar.test.ts` | `C14 · una serie que falla no borra lo ya bajado` (adaptado) | `expected [...] to have a length of 6 but got 4` (pedidos a `%5ENDX`) |
| C12 | idem | `#46 · C12 · Yahoo, un pedido por serie en la orden completa` | `expected [...] to have a length of 3 but got 6` |

## Comando y resumen
`pnpm exec vitest run packages/backtest/src/datos/yahoo.test.ts packages/backtest/src/datos/http.test.ts packages/backtest/src/datos/descargar.test.ts`
→ 10 fallidos (C1–C8, C11, C12) y los casos de RF-03 y C9/C10 pasando; todos fallan por la aserción del comportamiento que falta.

`pnpm typecheck` no pudo medirse en este entorno: el paquete `dashboard` no tiene `next` instalado y `tsc` del backtest dice `Cannot find type definition file for 'node'`. El único error de tipos esperado hoy en mis archivos es TS2554 (4.º argumento de `pedirConReintentos`), que desaparece cuando el constructor agrega el parámetro opcional.

## Cn sin test de Vitest
- **C13**: mide el diff (`git diff origin/dev...HEAD -- … | grep -cE '^-($|[^-])'` debe imprimir `0`); no es un caso de Vitest. Los casos C10–C12 de RF-03 de `http.test.ts` y el C2 de `yahoo.test.ts` solo recibieron líneas agregadas.

## Candado
Archivos de test creados o tocados (el constructor no puede editarlos):
- `packages/backtest/src/datos/yahoo.test.ts`
- `packages/backtest/src/datos/http.test.ts`
- `packages/backtest/src/datos/descargar.test.ts`
