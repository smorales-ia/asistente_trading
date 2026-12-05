# Pruebas en rojo · bloque 2/9 · RF-03 y RF-04 (tarea 7)

## Comando y resultado
`pnpm --filter backtest exec vitest run src/datos src/velas src/eventos`
→ **Test Files 18 failed (18) · Tests: no tests** (ningún archivo llega a correr un caso).

Razón del rojo: `Cannot find module './<módulo>.ts'` en los 18 archivos. Es la razón correcta aquí: la spec manda crear
esos módulos (RF-03 §4 y RF-04 §4) y el candado no deja al probador escribir código de la app. Los casos fallarán por la
aserción del comportamiento en cuanto existan los módulos. Lo que sí se comprobó: el armador de ZIP de los tests (ZIP con
deflate y CRC) lo lee `zipfile` de Python sin errores.

`pnpm typecheck`: solo hay errores de los tests por módulos inexistentes (TS2307 y los `any` implícitos que arrastran);
ninguno de otra causa. `dukascopy-node` se simula con `vi.hoisted` + `vi.mock` y no se importa en los tests (no hay error de tipos
cuando el constructor lo instale).

## Contrato de API que fijan los tests (la spec no nombra las funciones; el constructor lo respeta)
Todas las rutas son de `packages/backtest/src/`; imports relativos con extensión `.ts`. `Resultado = { codigo, stdout, stderr }`
(el de `prereg.ts`). La «raíz» (`raiz`) es la carpeta del paquete (en los tests, una carpeta temporal).

| Módulo | Export | Firma |
|---|---|---|
| `datos/fuentes.ts` | `FUENTES` | `Record<string, readonly { simbolo; timeframe; desde?; hasta? }[]>` (desde/hasta `AAAA-MM`) |
| `datos/http.ts` | `MAX_INTENTOS`, `pedirConReintentos` | `pedirConReintentos(url, { fetch, sleep }, init?): Promise<Response>`; ≥ 3 intentos; espera creciente; 4xx (≠ 429) no reintenta; error final con el status |
| `datos/descargar.ts` | `descargar` | `descargar(fuente, { raiz, desde?, hasta?, simbolo?, timeframe?, fetch, sleep, ahora: () => Date }): Promise<void>` (rechaza si falla; `desde`/`hasta` pisan el rango del catálogo; `simbolo`/`timeframe` filtran; mezcla con el manifiesto que ya haya; el mes que falla no se guarda pero los anteriores sí, con su manifiesto) |
| `datos/verificar-datos.ts` | `verificarDatos` | `verificarDatos({ raiz }): Promise<Resultado>` |
| `datos/leer.ts` | `leerCrudo` | `leerCrudo(raiz, { fuente, simbolo, timeframe }): Promise<{ ts_utc: string; open; high; low; close; volume: number }[]>` (por manifiesto, orden ascendente; sin entradas rechaza nombrando fuente y símbolo) |
| `velas/horario.ts` | `cierreSesionUtc` | `(session: { invierno; verano }, fecha 'AAAA-MM-DD'): 'AAAA-MM-DDTHH:MM:SSZ'` |
| `velas/alinear.ts` | `alinearVelas` | `(velas, { modo: 'remuestreo' \| 'copia', timeframe: '4h' \| '1d', sessionCloseUtc? }): Vela[]` (`ts_utc` = apertura, formato `…:SSZ`) |
| `velas/origen.ts` | `ORIGEN` | `Record<activo, { '4h'?: Origen; '1d'?: Origen }>`, `Origen = { modo: 'copia' \| 'remuestreo'; fuente; simbolo; timeframe }` |
| `velas/construir.ts` | `ejecutarVelas` | `({ raiz, carpetaConfig, actualizarEventos, fetch, sleep, ahora }): Promise<Resultado>`; lee `data/manifest.json` + `data/raw`, escribe `data/velas/<activo>_<tf>.csv`; `actualizarEventos` es la de `eventos.ts` (inyectable) |
| `eventos/fed.ts` | `leerFed` | `(html, url): { date_utc; event; source_url }[]` (último día de la reunión; no programadas incluidas; `Abril/Mayo 30-1` = 05-01) |
| `eventos/bls.ts` | `leerBls` | `(html, url, evento: 'cpi' \| 'nfp'): { date_utc; event; source_url }[]` (formato «Jan. 11, 2024», «Sept. 11, 2024») |
| `eventos/eventos.ts` | `paginaEnCache`, `validarEventos`, `actualizarEventos` | `paginaEnCache({ raiz, url, fetch, sleep }): Promise<string>` (guarda en `data/raw/eventos/<último tramo de la url>`); `validarEventos(evento, csv): void` (lanza con el año en el mensaje); `actualizarEventos({ raiz, evento, fetch, sleep, ahora }): Promise<Resultado>` (escribe `raiz/events/<evento>.csv`) |

Estructuras de HTML que los lectores deben entender (están en `fed.test.ts`, `bls.test.ts` y `eventos.test.ts`): calendario del Fed con
`.fomc-meeting__month` y `.fomc-meeting__date`; históricas del Fed con `<h5 …>Mes d1-d2 Meeting - AAAA</h5>` y «(unscheduled)»; BLS con una
tabla `release-list` de filas `<th>Mes AAAA</th><td>Fecha</td><td>Hora</td>`. **Los fixtures `__fixtures__/eventos/*.htm` deben seguir
esas mismas estructuras**: un test extra de `fed.test.ts` y de `bls.test.ts` los lee con el mismo lector.
Bitstamp: el pager sigue con `start = última vela + 14400` y se detiene en la primera página con menos de `limit` filas.

## Cn → archivo de test → caso → falla con
Todos fallan hoy con `Error: Cannot find module './<módulo>.ts' imported from …` (módulo que crea la spec).

| Cn | Archivo de test | Caso |
|---|---|---|
| RF-03 · C1 | `packages/backtest/src/datos/fuentes.test.ts` | C1 · catálogo de RF-03 |
| RF-03 · C2 | `…/datos/yahoo.test.ts` | C2 · Yahoo un mes con el endpoint v8 |
| RF-03 · C3 | `…/datos/fred.test.ts` | C3 · FRED sin clave y siguiendo redirecciones |
| RF-03 · C4 | `…/datos/dukascopy.test.ts` | C4 · Dukascopy mes a mes con pausa de 2–3 s |
| RF-03 · C5, C6, C7 | `…/datos/binance.test.ts` | C5 · … CHECKSUM que calza · C6 · … no guarda nada · C7 · microsegundos desde 2025-01 |
| RF-03 · C8 | `…/datos/bitstamp.test.ts` | C8 · Bitstamp paginado |
| RF-03 · C9 | `…/datos/manifiesto.test.ts` | C9 · forma del manifiesto |
| RF-03 · C10, C11, C12 | `…/datos/http.test.ts` | C10 · reintento con espera creciente · C11 · se rinde tras MAX_INTENTOS · C12 · un 4xx no se reintenta |
| RF-03 · C13, C14, C15, C20, C23 | `…/datos/descargar.test.ts` | los cinco, con su nombre de la spec |
| RF-03 · C16 a C19 | `…/datos/verificar-datos.test.ts` | C16 · todo calza · C17 · … no calza · C18 · … falta · C19 · sin manifiesto |
| RF-03 · C24 | `…/datos/leer.test.ts` | C24 · lector de data/raw para RF-04 |
| RF-04 · C1, C2 | `…/velas/horario.test.ts` | C1 · invierno y verano … · C2 · … anteriores a 2007 |
| RF-04 · C3 a C8 | `…/velas/alinear.test.ts` | C3 · … 22:00 UTC · C4 · … 21:00 UTC · C5 · 4h · C6 · fin de semana · C7 · a medio formar · C8 · copia |
| RF-04 · C9 | `…/velas/origen.test.ts` | C9 · de dónde sale cada vela |
| RF-04 · C10 a C14 | `…/velas/construir.test.ts` | C10 · archivos canónicos y reproducibles · C11 · cierre ausente o mal formado · C12 · cierre pendiente · C13 · sin datos de origen · C14 · tabla de horario real |
| RF-04 · C15 | `…/eventos/fed.test.ts` | C15 · reuniones del Fed con las no programadas (+ un caso de fixtures) |
| RF-04 · C16 | `…/eventos/bls.test.ts` | C16 · publicaciones de CPI y NFP (+ un caso de fixtures) |
| RF-04 · C17 a C21 | `…/eventos/eventos.test.ts` | C17 · caché de páginas · C18 · validación · C19 · escribe cuando valida · C20 · respaldo a mano · C21 · sin red |

## Cn sin test de Vitest (se verifican con comando)
- RF-03 · C21: `pnpm backtest descargar desconocida` seguido de `echo $?` (enrutado real del CLI; nunca con fuente válida, RT-12).
- RF-03 · C22: el `node -e` de la spec sobre `packages/backtest/package.json` (lo escribe el constructor).
- RF-04 · C22: `grep -n "velas" packages/backtest/src/cli.ts` (registro de la orden).

## Decisiones del probador
- Los fixtures de `__fixtures__/` (JSON, CSV y HTM) los crea el constructor (no son `.test.ts`). Los tests que dependen de su contenido armaron sus datos
  inventados en el propio test (Yahoo 22 velas con un `close: null`, FRED con día vacío, ZIP de Binance con su `.CHECKSUM`, 1200 velas de Bitstamp, páginas del Fed y del BLS);
  solo `fed.test.ts` y `bls.test.ts` leen además los fixtures `.htm` con comprobaciones estructurales (RF-04 C15 y C16 piden fechas escritas a mano en el test: se
  escribieron sobre las páginas inline y no sobre un fixture que el probador no puede ver).
- RF-03 C8 usa un rango de 2015-01 a 2015-08: 1200 velas de 4 h son 200 días, no caben en un mes; la spec dice «un mes que las cubre».
- Escrituras: cada caso afirma conteo de llamadas, rutas y campos del manifiesto; los casos de ausencia llevan su gemelo de presencia (C6, C11, C14 de RF-03, C18, C20).

## Candado (archivos de test creados; el constructor no puede editarlos)
- `packages/backtest/src/datos/fuentes.test.ts`
- `packages/backtest/src/datos/http.test.ts`
- `packages/backtest/src/datos/yahoo.test.ts`
- `packages/backtest/src/datos/fred.test.ts`
- `packages/backtest/src/datos/dukascopy.test.ts`
- `packages/backtest/src/datos/binance.test.ts`
- `packages/backtest/src/datos/bitstamp.test.ts`
- `packages/backtest/src/datos/manifiesto.test.ts`
- `packages/backtest/src/datos/descargar.test.ts`
- `packages/backtest/src/datos/verificar-datos.test.ts`
- `packages/backtest/src/datos/leer.test.ts`
- `packages/backtest/src/velas/horario.test.ts`
- `packages/backtest/src/velas/alinear.test.ts`
- `packages/backtest/src/velas/origen.test.ts`
- `packages/backtest/src/velas/construir.test.ts`
- `packages/backtest/src/eventos/fed.test.ts`
- `packages/backtest/src/eventos/bls.test.ts`
- `packages/backtest/src/eventos/eventos.test.ts`
