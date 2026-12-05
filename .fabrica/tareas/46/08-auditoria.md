VEREDICTO: PASA

# Auditoría ciega · tarea 46 · vuelta 1 · Backtest: Yahoo en un pedido por serie y esperas largas ante 429

Rama `fabrica/46-yahoo-pedido-por-serie` (HEAD `4fa6680`) contra `origin/dev`. Leí solo `01-spec.md`, el código del
diff y sus dependencias (`fuentes.ts`, `descargar.ts`); medí yo el gate (nube, `node_modules` presente).

## Criterios del cambio

| Cn | Resultado | Evidencia |
|---|---|---|
| C1 | OK | `yahoo.ts:15-19` `urlYahoo(desde, hasta)` con `inicioMes(desde)` y `finMes(hasta)` (`fuentes.ts:66-73`: `finMes` = primer instante del mes siguiente → `period2=1711929600` = 2024-04-01). `yahoo.ts:57-68` un solo `pedirConReintentos` por serie. Vitest: `✓ yahoo.test.ts > #46 · Yahoo en un pedido por serie > C1 · un solo pedido para varios meses` |
| C2 | OK | `yahoo.ts:65-68` recorre solo `pendientes`; `descargar.ts` `cubiertos()` saca del rango los meses en manifiesto+disco. Vitest: `✓ … > C2 · meses ya bajados en medio del rango` |
| C3 | OK | `yahoo.ts:67` guarda solo si `velas.length > 0`; `descargar.ts` (sin cambios) anota los vacíos en `data/meses-sin-datos.json` y los cuenta en `hechos`. Vitest: `✓ … > C3 · mes sin velas dentro del rango` |
| C4 | OK | `descargar.ts` devuelve antes del descargador si `pendientes.length === 0`. Vitest: `✓ … > C4 · sin meses pendientes no hay pedido` |
| C5 | OK | `yahoo.ts:12` `REINTENTOS_YAHOO = { intentos: 6, esperaBaseMs: 15000, esperaMaxMs: 300000 }`, pasado en `yahoo.ts:62`. Vitest: `✓ … > C5 · Yahoo usa la espera larga ante 429` |
| C6 | OK | `http.ts:44-67`: `intentos = reintentos?.intentos ?? MAX_INTENTOS`, `calendario = base * 2 ** (intento - 2)`, error `tras ${intentos} intentos`. Vitest: `✓ http.test.ts > #46 · http · reintentos con opción > C6 · 429 seguido: 6 intentos con 15 a 240 s` |
| C7 | OK | `http.ts:36-39` `retryAfterMs` (`/^\d+$/` × 1000); `http.ts:52` `Math.min(Math.max(calendario, pide), reintentos.esperaMaxMs)`. Vitest: `✓ … > C7 · Retry-After en segundos` |
| C8 | OK | Mismas líneas: `5`→15000 (max con calendario), `100000`→300000 (tope), fecha HTTP→`null`→calendario. Vitest: `✓ … > C8 · Retry-After bajo el calendario, sobre el tope o con fecha` |
| C9 | OK | `http.ts:52` usa `Retry-After` solo si `reintentos` está definido; sin él, `calendario` con `ESPERA_BASE_MS` 1000 y `MAX_INTENTOS` 4. Otros llamadores (`fred.ts:32`, `binance.ts:75-76`, `bitstamp.ts:31`, `eventos.ts:50`) siguen sin cuarto parámetro. Vitest: `✓ … > C9 · sin la opción, las esperas de siempre` |
| C10 | OK | `http.ts:64` lanza antes del `pide = retryAfterMs(r)` si el status no es reintentable. Vitest: `✓ … > C10 · con la opción, un 404 no se reintenta` |
| C11 | OK | `descargar.test.ts:72-85` servidor con `fallaNdx` (503 a `%5ENDX`); `descargar.ts` recorre GSPC → NDX → GDAXI y rechaza en NDX tras 6 intentos. Vitest: `✓ descargar.test.ts > descargar · orden completa > C14 · una serie que falla no borra lo ya bajado` |
| C12 | OK | Vitest: `✓ descargar · orden completa > #46 · C12 · Yahoo, un pedido por serie en la orden completa`; C13, C20 y C23 en verde; `pnpm --filter backtest exec vitest run src/datos/` → `Test Files 11 passed · Tests 36 passed`. Observación baja: el caso vive dentro de `describe('descargar · orden completa')` con nombre `#46 · C12 · …`, no en un `describe('#46 · …')` como dice el «Verifica»; el comportamiento pedido se prueba igual |
| C13 | OK | `git diff origin/dev...HEAD -- packages/backtest/src/datos/http.test.ts packages/backtest/src/datos/yahoo.test.ts ':(exclude).fabrica' \| grep -cE '^-($\|[^-])'` → `0` |

## Criterios estándar (`node scripts/fabrica/alcance.mjs verificar 46`)

```
CE1 OK · 26 archivos, todos en la spec o en .fabrica/tareas/46/
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-ui (revisores: seguridad, codigo)
Criterios estándar: CUMPLE
```
CE4 no aplica (no toca `n8n/workflows/prd/**`). El aviso `[tamano]` de `revisor-ux.md` ya está en `dev` (el archivo no
está en el diff); `pnpm brain:check` sale con código 0.

## Alcance (archivo del diff → dentro / fuera)

| Archivo | Alcance |
|---|---|
| `packages/backtest/src/datos/yahoo.ts` (+30/−?) | dentro (§4 fila 1) |
| `packages/backtest/src/datos/http.ts` | dentro (§4 fila 2) |
| `packages/backtest/src/datos/yahoo.test.ts` | dentro (§4 fila 3; solo agrega, C13) |
| `packages/backtest/src/datos/http.test.ts` | dentro (§4 fila 4; solo agrega, C13) |
| `packages/backtest/src/datos/descargar.test.ts` | dentro (§4 fila 5) |

`git diff origin/dev...HEAD --stat -- . ':(exclude).fabrica'` → 5 archivos, 301 inserciones, 31 borrados. Alcance NO
respetado: `git diff origin/dev...HEAD --stat -- docs/_md packages/backtest/config .github .claude package.json pnpm-lock.yaml`
→ vacío (pre-registro RN-25, workflow, fábrica, dependencias intactos); `descargar.ts`, `fuentes.ts`, `manifiesto.ts`,
`csv.ts` y las demás fuentes sin cambios.

## Reglas duras

- `reglas-proyecto`: §1.5 intacto; `docs/_md/` sin cambios; ninguna señal ni número de trading tocado (cambio de
  transporte HTTP del descargador); `packages/backtest/config/**` intacto.
- `stack-app`: `grep -Ei 'radix|asChild|tailwind\.config|process\.env|node:|supabase|api[_-]?key|secret|token'` sobre el
  diff → sin coincidencias; `radar-core` no tocado; sin dependencias nuevas; tests co-ubicados con `fetch`/`sleep`
  inyectados, nunca la red (DE-12).
- `plataforma-datos` / `plataforma-automatizacion`: no aplican (sin Supabase ni n8n en el diff).
- Riesgo medido: `node scripts/fabrica/riesgo.mjs origin/dev HEAD` → `nivel: bajo`, 71 líneas de código, 261 de tests
  (coincide con el nivel esperado de la spec §6).

## Comandos que corrí (nube, `node_modules` presente)

| Comando | Resultado |
|---|---|
| `pnpm typecheck` | exit 0 (dashboard, radar-core, backtest: Done) |
| `pnpm test` | exit 0 · dashboard 63/63 · radar-core 135/135 · backtest 232/232 |
| `pnpm --filter backtest exec vitest run src/datos/` | exit 0 · 11 archivos, 36 tests |
| `pnpm --filter backtest exec vitest run src/datos/{yahoo,http,descargar}.test.ts --reporter=verbose` | 20/20, listado literal arriba |
| `pnpm lint` | exit 0 |
| `pnpm spec:check` | exit 0 · 118 archivos, 0 errores |
| `pnpm portabilidad:check` | exit 0 |
| `pnpm test:hooks` | exit 0 |
| `pnpm brain:check` | exit 0 |
| `node scripts/fabrica/alcance.mjs verificar 46` | CUMPLE |
| C13 (`git diff … \| grep -cE`) | `0` |

`pnpm build` y `pnpm deno:check` no aplican: el diff no toca páginas, configuración ni `radar-core`.

## FAIL

Ninguno.
