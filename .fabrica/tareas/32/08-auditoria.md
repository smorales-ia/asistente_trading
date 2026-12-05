VEREDICTO: PASA

# Auditoría ciega · tarea 32 · vuelta 1 · rama `fabrica/32-empalme-btc-bitstamp-binance` → `dev`

Leí solo `01-spec.md`, el brain (INDICE, reglas/comandos, reglas/tests), las 4 skills de proyecto y los tramos de la
Spec §7.1, §5.3 (RN-24), §5.8, RF-03, RF-04 y RN-19 por el mapa. Diff medido con
`git diff origin/dev...HEAD -- . ':(exclude).fabrica'` (HEAD = `f539d62`).

## Criterios

| Criterio | Resultado | Evidencia |
|---|---|---|
| C1 · btcusdt 4h: Bitstamp < 2017-08-17T00:00Z, Binance desde esa hora, sin relleno del hueco | OK | `packages/backtest/src/velas/construir.ts:79-100` (`armar` filtra el crudo y la salida por `dentro`; `antes` = `ms < costura`, `despues` = `ms >= costura`); test «C1 · btcusdt 4h: Bitstamp hasta 2017-08-16 y Binance desde 2017-08-17» ✓ (`construir.test.ts:140-157`: 23 filas, filas 0–11 iguales a Bitstamp, sin `2017-08-17T00:00:00Z`, sin open 4012–4023) |
| C2 · btcusdt diario: Bitstamp 4h re-muestreado hasta 08-16 (sale aunque Bitstamp termine en la vela de 20:00) + Binance 1d | OK | `alinear.ts:24,41-44,90` (`timeframeFuente: '4h'` solo para `1d`; `cierreUltima = última + 4h`); `origen.ts:52` (`remuestreo('BTCUSD','bitstamp','4h')`); test «C2 · …» ✓ con n=24 y n=12 (`construir.test.ts:159-173`, las 4 filas con OHLCV exactos) |
| C3 · falta un tramo → código ≠ 0, salida nombra `btcusdt` y `bitstamp`/`binance`, nada en `data/velas/` | OK | `leer.ts:21` («sin datos de bitstamp BTCUSD 4h en data/manifest.json»); `construir.ts:112-118` (con errores no escribe); test «C3 · falta un tramo del empalme y la orden falla» ✓ (dos casos) |
| C4 · `session_close_utc: null` → 4h sí (23 filas), 1d no, aviso con `btcusdt` y `session_close_utc` | OK | `construir.ts:68-78` (`tramos.some(remuestreo)` → aviso y `continue` solo en 1d); test «C4 · cierre pendiente: btcusdt sin diario y con 4h» ✓ |
| C5 · `ORIGEN`: 8 activos iguales a RF-04 · C9; `btcusdt` con `bitstamp`, `BTCUSD`, `binance`, `BTCUSDT`, `2017-08-17`; sin `bitstamp` en los otros 8; sin `fred` | OK | `origen.ts:50-53`; test RF-04 «C9 · de dónde sale cada vela» ✓ (sigue fijando literalmente spx, ndx, dax, xauusd, eurusd, usdjpy, xagusd, ethusdt) y «C5 · btcusdt declara los dos tramos del empalme» ✓ |
| C6 · tres entradas de 2017-08 con `costura` como 8.ª clave `{activo, bitstamp_hasta, binance_desde, ajuste_precio}`; `2017-09` con las 7 de RF-03 | OK | `manifiesto.ts:57-68,73-85` (`RUTAS_COSTURA` derivado de los empalmes de `ORIGEN` → exactamente 3 rutas; `costura` se agrega al final); test «C6 · la costura de BTC queda en el manifiesto» ✓ |
| C7 · `descargar('bitstamp', …)` con `fetch` simulado anota `costura` y `sha256` del archivo escrito | OK | test «C7 · la descarga de Bitstamp anota la costura» ✓ (`bitstamp.test.ts:65-93`, `fetch` = `vi.fn`, sin red) |
| C8 · `verificarDatos` acepta un manifiesto con `costura`: código 0 y «3 archivos calzan con data/manifest.json» | OK | test «C8 · un manifiesto con costura sigue verificando» ✓ (`verificar-datos.test.ts:58-82`) |
| C9 · `pnpm test` termina en 0 con RF-04 · C9–C14 y RF-03 · C8, C9, C16–C19 | OK | `pnpm test` → backtest «Test Files 46 passed (46) · Tests 210 passed (210)»; radar-core 131/131; dashboard 63/63; los 20 tests de los 5 archivos listados con `--reporter=verbose` todos ✓ (C10, C11, C12, C13, C14, C9 origen, C9 manifiesto, C8 bitstamp, C16–C19) |

## Criterios estándar (`node scripts/fabrica/alcance.mjs verificar 32`, salida literal)

```
CE1 OK · 30 archivos, todos en la spec o en .fabrica/tareas/32/
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-ui (revisores: seguridad, codigo)
Criterios estándar: CUMPLE
```
CE4 no aplica (no toca `n8n/workflows/prd/**`). El aviso de tamaño de `revisor-ux.md` es previo y no está en el diff.

## Alcance (archivos del diff fuera de `.fabrica`)

| Archivo | §4 | Dentro |
|---|---|---|
| `packages/backtest/src/velas/origen.ts` | sí | dentro |
| `packages/backtest/src/velas/origen.test.ts` | sí | dentro |
| `packages/backtest/src/velas/construir.ts` | sí | dentro |
| `packages/backtest/src/velas/construir.test.ts` | sí | dentro |
| `packages/backtest/src/velas/alinear.ts` | sí | dentro |
| `packages/backtest/src/datos/manifiesto.ts` | sí | dentro |
| `packages/backtest/src/datos/manifiesto.test.ts` | sí | dentro |
| `packages/backtest/src/datos/bitstamp.test.ts` | sí | dentro |
| `packages/backtest/src/datos/verificar-datos.test.ts` | sí | dentro |

`alinear.test.ts` figura en §4 pero la spec lo deja condicional («si el probador lo quiere aparte»); el caso 4h → 1d
queda cubierto por C2 a nivel de `ejecutarVelas`. No es FAIL. Alcance NO respetado: `packages/backtest/config/**`,
`fuentes.ts`, `ethusdt`, `radar-core`, `docs/_md/` sin cambios (`--name-only` lista solo los 9 archivos de arriba).

## Reglas duras

- Spec §1.5 intacto; `docs/_md/` sin cambios; `packages/backtest/config/**` (pre-registro) sin cambios; `radar-core` sin cambios.
- Sin ajuste de precio: `armar` solo filtra y concatena (`construir.ts:84-99`); el re-muestreo agrega OHLC sin factor (`alinear.ts:73-82`). RN-40 no aplica (sin Claude).
- Tests sin red (DE-12 · RT-12): el único `fetch` agregado es `vi.fn` en C7; `ejecutarVelas` se corre con `fetch` que lanza (fixture del test vigente).
- Sin `@radix-ui`, `asChild`, `tailwind.config` en el diff (0 coincidencias); sin secretos (CE2); sin cambios a `package.json`, lockfile, `.github/`, `.claude/`.
- La costura vive en una sola constante `COSTURA_BTC` (`origen.ts:30-35`) usada por `origen.ts` y `manifiesto.ts` (recomendación de la spec §6, cumplida).

## Comandos que corrí (en la nube, HEAD `f539d62`)

| Comando | Resultado |
|---|---|
| `test -d node_modules \|\| pnpm install --frozen-lockfile` | exit 0 |
| `pnpm typecheck` | exit 0 (dashboard, radar-core y backtest «Done») |
| `pnpm lint` | exit 0 |
| `pnpm test` | exit 0 · backtest 46 archivos / 210 tests; radar-core 25/131; dashboard 20/63 |
| `pnpm spec:check` | exit 0 · mapa al día (sha 7fb5f4cd8cbed0e4), 118 archivos, 0 errores |
| `pnpm portabilidad:check` | exit 0 (2/2) |
| `npx vitest run --reporter=verbose` sobre los 5 archivos del cambio | 5 archivos / 20 tests ✓, nombres C1–C8 exactos a la spec |
| `node scripts/fabrica/alcance.mjs verificar 32` | CUMPLE |

No corrí `pnpm build` (el diff no toca páginas ni configuración) ni `pnpm deno:check` (no toca `radar-core`).

## Observaciones (no son FAIL)

- `origen.test.ts:4-8`: el comentario «Contrato de la API» sigue diciendo `Origen = { modo: 'copia' | 'remuestreo' … }` y no nombra `Empalme`; baja, solo comentario.
