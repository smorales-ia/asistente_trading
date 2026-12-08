# Construcción · tarea 46 · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/datos/http.ts | M | `pedirConReintentos` recibe un cuarto parámetro opcional `OpcionReintentos` (`{ intentos, esperaBaseMs, esperaMaxMs }`, exportado). Con él: espera del reintento k = `esperaBaseMs × 2^(k−1)`; si la respuesta reintentable (429/5xx) trae `Retry-After` con un entero de segundos, `min(max(calendario, Retry-After × 1000), esperaMaxMs)`; con fecha HTTP o sin cabecera, el calendario. El error final dice `tras <intentos> intentos`. Sin el parámetro, todo igual que antes (`MAX_INTENTOS` 4, 1/2/4 s, `Retry-After` ignorado). Las demás fuentes y `eventos.ts` no cambian su llamada |
| packages/backtest/src/datos/yahoo.ts | M | `descargarYahoo` hace un solo `GET` por serie: `period1` = inicio del primer mes pendiente, `period2` = inicio del mes siguiente al último pendiente; reparte la respuesta por mes con `velasYahoo` y llama `guardar` solo para los meses pendientes con velas (los ya cubiertos en medio del rango no se reescriben). Sin meses pendientes, no pide. `REINTENTOS_YAHOO = { intentos: 6, esperaBaseMs: 15000, esperaMaxMs: 300000 }` exportada y pasada a `pedirConReintentos`. `urlYahoo` gana un cuarto parámetro opcional `hasta` (por defecto = `desde`, compatible con la firma anterior). Comentario de cabecera actualizado |

Los tres archivos de test de §4 los dejó el probador (candado): no los toqué. `descargar.ts`, `fuentes.ts`, `manifiesto.ts`, `csv.ts` y las demás fuentes, sin cambios (Alcance NO).

## Criterios → test que lo cubre
Verde en local con `pnpm exec vitest run packages/backtest/src/datos/yahoo.test.ts packages/backtest/src/datos/http.test.ts packages/backtest/src/datos/descargar.test.ts` (20/20) y `pnpm --filter backtest exec vitest run src/datos/` (11 archivos, 36/36). `pnpm typecheck` en verde (dashboard, radar-core y backtest); `pnpm lint` sin errores.
- C1 → `yahoo.test.ts` › «#46 · Yahoo en un pedido por serie» › «C1 · un solo pedido para varios meses»
- C2 → idem › «C2 · meses ya bajados en medio del rango»
- C3 → idem › «C3 · mes sin velas dentro del rango»
- C4 → idem › «C4 · sin meses pendientes no hay pedido»
- C5 → idem › «C5 · Yahoo usa la espera larga ante 429»
- C6 → `http.test.ts` › «#46 · http · reintentos con opción» › «C6 · 429 seguido: 6 intentos con 15 a 240 s»
- C7 → idem › «C7 · Retry-After en segundos»
- C8 → idem › «C8 · Retry-After bajo el calendario, sobre el tope o con fecha»
- C9 → idem › «C9 · sin la opción, las esperas de siempre»
- C10 → idem › «C10 · con la opción, un 404 no se reintenta»
- C11 → `descargar.test.ts` › «descargar · orden completa» › «C14 · una serie que falla no borra lo ya bajado»
- C12 → `descargar.test.ts` › «#46 · C12 · Yahoo, un pedido por serie en la orden completa» (y C13, C20, C23 de RF-03 en verde)
- C13 → `git diff origin/dev...HEAD -- packages/backtest/src/datos/http.test.ts packages/backtest/src/datos/yahoo.test.ts ':(exclude).fabrica' | grep -cE '^-($|[^-])'` imprime `0`
- `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/46/01-spec.md` → «SIN PLANTILLAS», salida 0.

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- Ninguno. Nota: `urlYahoo` cambia de firma de forma compatible (cuarto parámetro opcional); solo la usa `yahoo.ts`.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
