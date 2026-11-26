# Spec · tarea 7 · RF-04 · Construcción de velas alineadas y eventos macro

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 2 «datos», junto con RF-03)

## 1. Objetivo
La CLI del backtest gana la orden `pnpm backtest velas`, que arma las velas de 4h y diarias de cada activo cerrando a la
hora de cierre de sesión del símbolo (RN-19) y deja los calendarios históricos de FOMC, CPI y NFP en
`packages/backtest/events/`. Es lo que el motor (RF-05) y el veto macro (RF-07) leen: sin velas alineadas el backtest no
opera lo mismo que el gráfico en vivo, y sin fechas de eventos el veto no se puede probar.

## 2. Contexto (fuentes)
- **RF-04** (Spec §3.3): orden, alineación a `session_close_utc` y eventos `events/{fomc,cpi,nfp}.csv` con scraper,
  caché y archivo de respaldo a mano. «Listo cuando»: vela diaria de XAUUSD que cierra 22:00 UTC en invierno y 21:00 en
  verano según la tabla de horario; `fomc.csv` con todas las reuniones 2005–2026 y columnas `date_utc,event,source_url`.
- **RN-19** (Spec §5.1): la vela diaria cierra al cierre de sesión del símbolo (17:00 NY para OANDA); `instruments.yaml`
  guarda `session_close_utc` con horario de verano por activo; Dukascopy 1h se re-muestrea con ese offset; Binance 4h ya
  coincide con TradingView; el desfase de los índices cash (16:00 NY) se calibra en demo (D-03).
- **RN-13** (Spec §5.1): el veto usa las fechas históricas de `events/` (lo aplica RF-07, no esta spec).
- Spec §7.1: fuentes (Fed `fomccalendars.htm` y `fomchistoricalAAAA.htm`; BLS `cpi.htm`, `empsit.htm` y archivo), su
  respaldo («archivo a mano en el repo»), que el BLS puede bloquear clientes que no son navegador, y que los tests nunca
  usan la red (respuestas en `packages/backtest/src/datos/__fixtures__/`); `data/` no va a git.
- Spec §7.5: formato del CSV canónico (UTF-8, coma, punto decimal, ISO-8601 UTC).
- Spec §2.5: `packages/backtest` = CLI con `src/**`, `config/`, `events/{fomc,cpi,nfp}.csv`, `data/` (gitignored).
- Spec §5.8 «Mirar el futuro»: la señal sale de la vela cerrada (una vela a medio formar no se emite).
- Spec §6.2 (`activos.session_close_utc jsonb` por temporada, espejo de `instruments.yaml`) · RNF-02 y RNF-08
  (determinismo y reproducibilidad) · RNF-07 (un dato que es solo fecha no inventa hora).
- DE-12 y RT-12: la nube de la fábrica no descarga; la descarga real corre en Actions (RF-18) o en el PC.
- Issue #7 §Respuestas: «si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que no cambia
  ninguna regla de trading) y déjalo en los pendientes del PR».
- Sin ⚠ en el mapa para RF-04, RN-13 ni RN-19. Sin RO del tema (`docs/brain/reglas/` no trae RO de backtest).
- Premisa medida (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `package.json` ya trae el script
  `backtest`, que delega en `pnpm --filter backtest run cli -- <orden>` cuando exista `packages/backtest/package.json`
  (`scripts/producto/gate-paso.mjs`); `.gitignore` ya ignora `packages/backtest/data/*` (salvo `data/manifest.json`) y
  `packages/backtest/results/`. Nada de RF-04 está hecho.

## 3. Alcance
**SÍ**
- Cierre de sesión en UTC por fecha y activo: toma el valor de invierno o de verano de `session_close_utc` según el
  horario de verano de Nueva York vigente esa fecha (reglas de antes y después de 2007).
- Re-muestreo de velas 1h (Dukascopy: XAUUSD, EURUSD, USDJPY, XAGUSD, DAX) a 4h y a 1d: la vela diaria de la sesión D
  junta las velas 1h que abren desde el cierre de la sesión anterior hasta antes del cierre de D; la de 4h, bloques de 4
  velas 1h contados desde ese mismo cierre. Apertura = open de la primera, máximo y mínimo del grupo, cierre = close de
  la última, volumen = suma; `ts_utc` = hora de apertura de la vela.
- Re-muestreo de 4h a 1d con la misma regla cuando la fuente solo trae 4h (Bitstamp BTCUSD).
- Copia sin re-muestrear de lo que ya viene en el timeframe pedido: Binance 4h y 1d (RN-19) y Yahoo 1d de los índices.
- Una sesión sin ninguna vela de origen no produce vela; la última vela cuya hora de cierre queda después del cierre de
  la última vela de origen (a medio formar) no se emite.
- Salida en `packages/backtest/data/velas/<activo>_<tf>.csv` (`tf` = `4h` o `1d`), CSV canónico con encabezado
  `ts_utc,open,high,low,close,volume`, ordenado por `ts_utc`, igual byte a byte en dos corridas con la misma entrada.
- Error de configuración o de datos: un activo con fuente 1h o 4h sin `session_close_utc`, o sin datos de origen, hace
  terminar la orden con código distinto de 0 nombrando el activo, sin escribir ninguna vela.
- Lectores de las páginas del Fed (calendario vigente e históricos por año, con las reuniones no programadas) y del BLS
  (calendarios de CPI y de «Employment Situation» = NFP), que devuelven filas `date_utc,event,source_url`.
- Caché de las páginas en `packages/backtest/data/raw/eventos/`: una página ya guardada no se vuelve a pedir.
- Escritura de `packages/backtest/events/{fomc,cpi,nfp}.csv` solo si el resultado pasa la validación; si la descarga
  falla o no valida, el archivo del repo queda intacto (es el respaldo a mano) y se valida él.
- Validación de un archivo de eventos: encabezado exacto `date_utc,event,source_url`; `date_utc` con forma `AAAA-MM-DD`;
  filas en orden ascendente y sin fechas repetidas; `event` no vacío; `source_url` del dominio de su fuente; cada año
  2005–2026 presente y, en `fomc.csv`, con al menos 8 filas por año.
- Los tests de eventos no salen a la red: `fetch` se inyecta y se simula.
- La orden `velas` registrada en la CLI de `packages/backtest` (`pnpm backtest velas`), que hace las dos cosas: velas y
  eventos.

**NO**
- La descarga de datos de mercado, el manifiesto, `verificar-datos` y el formato de `data/raw/` (→ RF-03 de esta misma
  tanda · Spec §3.3); RF-04 lee lo que RF-03 dejó.
- El contenido de `packages/backtest/config/instruments.yaml` y su lector (→ RF-02 de esta misma tanda · Spec §3.3):
  RF-04 lee `session_close_utc`; no agrega ni cambia ningún valor de `config/**` (parámetro pre-registrado, riesgo alto).
- Aplicar el veto macro o el de fin de semana a una señal (→ RF-07 de esta misma tanda · Spec §3.3, RN-12, RN-13).
- Re-muestrear los índices a la hora de OANDA desde 1h de Dukascopy (lo decide la medición en demo de D-03, Spec §15).
- Inventar velas 4h de ^GSPC o ^NDX: Yahoo solo trae diario (Spec §7.1); ver P3.
- Empalmar Bitstamp (2011–2017) con Binance (2017-08+) en una sola serie de BTC: RF-04 no lo pide.
- Escribir a mano las fechas 2005–2026 de FOMC, CPI o NFP en `events/*.csv` desde la memoria del modelo: serían datos
  sin comprobar (ver S4 y P2).
- Correr `pnpm backtest velas` real en la nube de la fábrica o grabar páginas reales desde ella (DE-12, RT-12).
- Subir velas o eventos a Supabase o a Storage (RF-12, RF-18) y agregar los eventos al manifiesto de RF-03.
- Dependencias nuevas (parser de HTML, librería de zonas horarias): la hora de Nueva York sale de `Intl` de Node 22.
- Tocar `radar-core` (esta orden vive en `packages/backtest`, Spec §2.5).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/velas/horario.ts` | crear | cierre de sesión UTC por fecha y activo (invierno/verano de Nueva York) |
| `packages/backtest/src/velas/horario.test.ts` | crear | tests de C1 y C2 |
| `packages/backtest/src/velas/alinear.ts` | crear | re-muestreo 1h → 4h/1d, 4h → 1d y copia de lo nativo |
| `packages/backtest/src/velas/alinear.test.ts` | crear | tests de C3 a C9 |
| `packages/backtest/src/velas/construir.ts` | crear | orden `velas`: lee `instruments.yaml` y `data/raw`, escribe `data/velas/*.csv` y llama a eventos |
| `packages/backtest/src/velas/construir.test.ts` | crear | tests de C10 a C12 |
| `packages/backtest/src/eventos/fed.ts` | crear | lector de las páginas del Fed |
| `packages/backtest/src/eventos/fed.test.ts` | crear | tests de C13 |
| `packages/backtest/src/eventos/bls.ts` | crear | lector de las páginas del BLS (CPI y NFP) |
| `packages/backtest/src/eventos/bls.test.ts` | crear | tests de C14 |
| `packages/backtest/src/eventos/eventos.ts` | crear | descarga con caché, validación, respaldo y escritura de `events/*.csv` |
| `packages/backtest/src/eventos/eventos.test.ts` | crear | tests de C15 a C19 |
| `packages/backtest/src/datos/__fixtures__/eventos/fomccalendars.htm` | crear | página de prueba con la estructura del calendario vigente del Fed |
| `packages/backtest/src/datos/__fixtures__/eventos/fomchistorical2008.htm` | crear | página de prueba de un año histórico con al menos una reunión no programada |
| `packages/backtest/src/datos/__fixtures__/eventos/bls-cpi.htm` | crear | página de prueba del calendario de CPI |
| `packages/backtest/src/datos/__fixtures__/eventos/bls-empsit.htm` | crear | página de prueba del calendario de «Employment Situation» |
| `packages/backtest/events/fomc.csv` | crear | solo el encabezado `date_utc,event,source_url` (respaldo a mano; ver S4) |
| `packages/backtest/events/cpi.csv` | crear | ídem |
| `packages/backtest/events/nfp.csv` | crear | ídem |
| `packages/backtest/src/cli.ts` | modificar | registrar la orden `velas` en la CLI que crea el bloque 1 (ver S2) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/7/` · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (C1 a C19 se corren con `pnpm --filter backtest exec vitest run src/velas src/eventos`; el nombre del
caso empieza con su número):

- **C1** · Dado un activo con `session_close_utc` invierno `22:00` y verano `21:00` · Cuando se pide el cierre de sesión
  de las fechas 2024-01-15, 2024-07-15, 2024-03-08, 2024-03-11, 2024-11-01 y 2024-11-04 · Entonces devuelve, en ese
  orden, `2024-01-15T22:00:00Z`, `2024-07-15T21:00:00Z`, `2024-03-08T22:00:00Z`, `2024-03-11T21:00:00Z`,
  `2024-11-01T21:00:00Z` y `2024-11-04T22:00:00Z`
  · **Verifica:** `packages/backtest/src/velas/horario.test.ts` › «C1 · invierno y verano de Nueva York desde 2007»
- **C2** · Dado el mismo activo · Cuando se pide el cierre de 2006-03-20, 2006-04-03, 2006-10-27 y 2006-10-30 (antes de
  2007 el verano iba del primer domingo de abril al último de octubre) · Entonces devuelve `2006-03-20T22:00:00Z`,
  `2006-04-03T21:00:00Z`, `2006-10-27T21:00:00Z` y `2006-10-30T22:00:00Z`
  · **Verifica:** `packages/backtest/src/velas/horario.test.ts` › «C2 · reglas de horario de verano anteriores a 2007»
- **C3** · Dadas 25 velas 1h de XAUUSD que abren cada hora desde `2024-01-14T22:00:00Z` hasta `2024-01-15T22:00:00Z`,
  con open de la primera 2050, close de la de `21:00Z` 2060, un high máximo de 2075 y un low mínimo de 2040 entre las
  24 primeras, volumen 10 cada una, y la de `22:00Z` con high 2100 · Cuando se re-muestrea a 1d con cierre invierno
  `22:00` · Entonces la vela de la sesión 2024-01-15 tiene `ts_utc` `2024-01-14T22:00:00Z`, open 2050, high 2075, low
  2040, close 2060 y volumen 240 (la vela 1h de `22:00Z` no entra)
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C3 · vela diaria de invierno cierra a las 22:00 UTC»
- **C4** · Dadas 24 velas 1h de XAUUSD que abren desde `2024-07-14T21:00:00Z` hasta `2024-07-15T20:00:00Z` y una más a
  `2024-07-15T21:00:00Z` · Cuando se re-muestrea a 1d con cierre verano `21:00` · Entonces la vela de la sesión
  2024-07-15 tiene `ts_utc` `2024-07-14T21:00:00Z`, su close es el de la vela 1h de `20:00Z` y no incluye la de `21:00Z`
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C4 · vela diaria de verano cierra a las 21:00 UTC»
- **C5** · Dadas las 24 primeras velas 1h de C3 (sesión 2024-01-15) · Cuando se re-muestrea a 4h · Entonces salen 6
  velas con `ts_utc` `2024-01-14T22:00:00Z`, `2024-01-15T02:00:00Z`, `06:00Z`, `10:00Z`, `14:00Z` y `18:00Z`, y la de
  `18:00Z` junta exactamente las velas 1h de `18:00Z`, `19:00Z`, `20:00Z` y `21:00Z`
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C5 · velas 4h contadas desde el cierre de sesión»
- **C6** · Dadas velas 1h de XAUUSD del viernes 2024-01-12 hasta su cierre (la última abre `21:00Z`), ninguna el sábado,
  y velas desde el domingo `2024-01-14T23:00:00Z` · Cuando se re-muestrea a 1d · Entonces no hay vela para las sesiones
  del sábado 2024-01-13 ni del domingo 2024-01-14, y las velas del domingo desde `23:00Z` quedan en la vela de la sesión
  2024-01-15
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C6 · fin de semana sin vela y domingo al lunes»
- **C7** · Dadas velas 1h de XAUUSD que abren desde `2024-01-14T22:00:00Z` y la última a `2024-01-15T15:00:00Z` (cierra
  `16:00Z`) · Cuando se re-muestrea · Entonces no se emite la vela 1d de la sesión 2024-01-15 ni la 4h de `14:00Z`, y sí
  la 4h de `10:00Z` (cierra `14:00Z`)
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C7 · vela a medio formar no se emite»
- **C8** · Dadas 12 velas 4h de BTCUSD (Bitstamp) que abren a `00:00Z`, `04:00Z` … `20:00Z` del 2016-05-02 y del
  2016-05-03, y cierre de sesión `00:00` en ambas temporadas · Cuando se re-muestrea a 1d · Entonces salen 2 velas con
  `ts_utc` `2016-05-02T00:00:00Z` y `2016-05-03T00:00:00Z`, cada una con las 6 velas 4h de ese día UTC
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C8 · 4h a diario»
- **C9** · Dadas 3 velas 1d y 3 velas 4h de BTCUSDT (Binance) y 3 velas 1d de ^GSPC (Yahoo) · Cuando se arman las velas
  de esos timeframes · Entonces la salida tiene las mismas filas, con el mismo `ts_utc` y los mismos open, high, low,
  close y volume que la entrada, y para ^GSPC no hay salida 4h
  · **Verifica:** `packages/backtest/src/velas/alinear.test.ts` › «C9 · Binance y Yahoo se copian sin re-muestrear»
- **C10** · Dados un `instruments.yaml` de prueba con `xauusd` (fuente 1h) y `btcusdt` (Binance 4h y 1d), datos de
  origen de prueba en un directorio temporal y el lector de eventos simulado · Cuando corre la orden `velas` · Entonces
  quedan `data/velas/xauusd_4h.csv`, `xauusd_1d.csv`, `btcusdt_4h.csv` y `btcusdt_1d.csv`, cada uno con primera línea
  `ts_utc,open,high,low,close,volume`, `ts_utc` ISO-8601 UTC con `Z`, punto decimal y filas en orden ascendente; y una
  segunda corrida con la misma entrada deja archivos con el mismo sha256
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C10 · archivos de velas canónicos y reproducibles»
- **C11** · Dado un `instruments.yaml` de prueba donde `xauusd` (fuente 1h) no tiene `session_close_utc` · Cuando corre
  la orden `velas` · Entonces termina con código distinto de 0, el mensaje de error contiene `xauusd` y el directorio
  `data/velas/` queda sin archivos
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C11 · activo sin cierre de sesión hace fallar la orden»
- **C12** · Dado `packages/backtest/config/instruments.yaml` del repo (bloque 1, RF-02) · Cuando se pide el cierre de
  sesión de `xauusd` para 2024-01-15 y 2024-07-15 · Entonces devuelve `2024-01-15T22:00:00Z` y `2024-07-15T21:00:00Z`
  · **Verifica:** `packages/backtest/src/velas/construir.test.ts` › «C12 · XAUUSD cierra 22:00 en invierno y 21:00 en
  verano con la tabla de horario real»
- **C13** · Dadas las páginas `fomccalendars.htm` y `fomchistorical2008.htm` de `src/datos/__fixtures__/eventos/` ·
  Cuando el lector del Fed las procesa · Entonces devuelve una fila por cada reunión de la página (incluida la marcada
  como no programada en la de 2008), con `date_utc` = último día de la reunión en forma `AAAA-MM-DD`, `event` no vacío y
  `source_url` igual a la URL de la página leída (`https://www.federalreserve.gov/…`); el test compara contra la lista de
  fechas escrita a mano en el propio test
  · **Verifica:** `packages/backtest/src/eventos/fed.test.ts` › «C13 · reuniones del Fed con las no programadas»
- **C14** · Dadas `bls-cpi.htm` y `bls-empsit.htm` · Cuando el lector del BLS las procesa · Entonces devuelve una fila
  por publicación con `date_utc` `AAAA-MM-DD` (sin hora, RNF-07), `event` no vacío y `source_url` que empieza con
  `https://www.bls.gov/`, igual a la lista de fechas escrita a mano en el test
  · **Verifica:** `packages/backtest/src/eventos/bls.test.ts` › «C14 · publicaciones de CPI y NFP»
- **C15** · Dada la página `fomccalendars.htm` ya guardada en el directorio de caché de prueba y un `fetch` simulado ·
  Cuando se piden los eventos FOMC · Entonces el `fetch` simulado no se llama para esa página y las filas salen del
  archivo guardado; con la caché vacía se llama una vez y la página queda guardada
  · **Verifica:** `packages/backtest/src/eventos/eventos.test.ts` › «C15 · caché de páginas»
- **C16** · Dados archivos de eventos de prueba · Cuando se validan · Entonces se acepta un `fomc.csv` con 8 filas por
  año de 2005 a 2026; se rechaza, con un mensaje que nombra el año, uno al que le falta 2011, uno con 7 filas en 2015 y
  uno de CPI sin filas en 2019; y se rechaza uno con encabezado distinto de `date_utc,event,source_url`, uno con una
  fecha repetida, uno con filas fuera de orden y uno con una fila de `fomc.csv` cuyo `source_url` no empieza con
  `https://www.federalreserve.gov/`
  · **Verifica:** `packages/backtest/src/eventos/eventos.test.ts` › «C16 · validación de archivos de eventos»
- **C17** · Dado un `fetch` simulado que entrega páginas con 8 reuniones en cada año de 2005 a 2026 · Cuando se
  actualizan los eventos FOMC · Entonces `events/fomc.csv` del directorio de prueba queda con encabezado
  `date_utc,event,source_url`, 176 filas en orden ascendente y sin fechas repetidas
  · **Verifica:** `packages/backtest/src/eventos/eventos.test.ts` › «C17 · escribe el archivo cuando la descarga valida»
- **C18** · Dado un `events/fomc.csv` de prueba válido (2005–2026) y un `fetch` simulado que responde 403 · Cuando se
  actualizan los eventos FOMC · Entonces el archivo queda byte a byte igual, la orden termina con código 0 y el aviso
  nombra `fomc.csv`; con el mismo 403 y un `fomc.csv` que solo tiene el encabezado, la orden termina con código distinto
  de 0 y el mensaje nombra `fomc.csv` y los años faltantes
  · **Verifica:** `packages/backtest/src/eventos/eventos.test.ts` › «C18 · respaldo a mano cuando la descarga falla»
- **C19** · Dado `globalThis.fetch` reemplazado (`vi.stubGlobal`) en `eventos.test.ts` por una función que lanza error ·
  Cuando corren C15 a C18 · Entonces pasan igual, porque solo usan el `fetch` inyectado y los fixtures (ninguno sale a la red)
  · **Verifica:** `packages/backtest/src/eventos/eventos.test.ts` › «C19 · sin red en los tests»
- **C20** · Dada la CLI de `packages/backtest` · Cuando se busca la orden · Entonces `velas` está registrada y llama a la
  función de `src/velas/construir.ts`
  · **Verifica:** `grep -n "velas" packages/backtest/src/cli.ts` devuelve al menos una línea que registra la orden y
  otra que importa desde `./velas/construir` (es un grep porque registrar una orden no tiene comportamiento propio que
  probar aparte de C10).

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguna escritura a la base (Supabase) ni al orquestador (n8n). La orden escribe solo en
  `packages/backtest/data/` (gitignored) y en `packages/backtest/events/`. Sale a la red (Fed y BLS) solo cuando la corre
  Actions (RF-18) o el PC; en la nube de la fábrica nadie corre `pnpm backtest velas` real (DE-12): los tests inyectan
  `fetch`.
- **Riesgo de seguridad:** sin secretos (las páginas son públicas). Si el cliente manda un `User-Agent`, es genérico y
  sin datos de contacto de nadie.
- **Riesgo de equivalencia:** las páginas de `__fixtures__/eventos/` las escribe la fábrica imitando la estructura
  publicada, no se graban (la nube no descarga; Spec §7.1 habla de «respuestas grabadas»). Si la página real difiere, el
  lector no saca filas en Actions; el diseño lo frena: el resultado no valida, el archivo del repo queda intacto y, como
  en este PR trae solo encabezado, `velas` falla y la corrida automática (RF-18) se detiene antes de usar un veto sin
  fechas. Es la salida conservadora (no cambia ninguna regla de trading), pero puede impedir que la primera corrida tras
  el merge llegue al issue «Puerta 1»: va a los pendientes del PR (P2).
- **Nivel esperado:** bajo por los archivos de esta RF (`packages/backtest/src/**`, `packages/backtest/events/*.csv`: no
  están en la tabla de alto de `riesgo.mjs` ni en `riesgo.reglas_proyecto`). La tanda completa queda **alta** por otros
  bloques (`packages/backtest/config/**`, `package.json`, `supabase/migrations/**`, `.github/**`). Lo subiría en esta RF
  tocar `packages/backtest/config/instruments.yaml` (alto: pre-registro), que esta spec deja en el NO.
- **S1** · La salida marca cada vela por su hora de apertura (`ts_utc`), igual que las velas 1h de Dukascopy y las de
  Binance que entran; fuente: RN-19 (velas que coinciden con TradingView) y §7.5 (`ts_utc`).
- **S2** · El bloque 1 (RF-02) crea `packages/backtest/package.json` con el script `cli` que espera
  `scripts/producto/gate-paso.mjs` y la CLI en `packages/backtest/src/cli.ts`; si la crea con otro nombre, la fila de §4
  se ajusta en la composición del bloque (no es otra CLI). Fuente: `gate-paso.mjs` líneas 36–40.
- **S3** · `instruments.yaml` (RF-02) trae por activo `session_close_utc` con un valor de invierno y otro de verano y la
  fuente de datos; RF-04 lo lee con el lector que deja RF-02. Fuente: RN-19 y Spec §6.2 (`session_close_utc jsonb` por
  temporada, `fuente_datos`). El formato exacto lo fija RF-02; INT-1 prueba que calzan.
- **S4** · El «archivo de respaldo a mano» de RF-04 y Spec §7.1 es el propio `events/<evento>.csv` del repo. Este PR lo
  deja solo con encabezado, porque la fábrica no puede comprobar 22 años de fechas sin descargar (DE-12, RT-12) y
  escribirlas de memoria sería un dato sin fuente. Lo llena la primera corrida de `velas` en Actions o en el PC (y se
  commitea después), o Sergio a mano. Supuesto conservador según issue #7 §Respuestas.
- **S5** · Una reunión de FOMC de dos días se anota con el último día (el del comunicado), una fila por reunión; las no
  programadas también entran («todas las reuniones», RF-04). Fuente: RF-04 «Listo cuando»; la fecha exacta a usar no
  está en la Spec (P1).
- **S6** · La «tabla de horario» del «Listo cuando» es el par invierno/verano de `session_close_utc`, y «verano» es el
  horario de verano de Nueva York porque el cierre es 17:00 NY (RN-19). La hora de Nueva York sale de `Intl` con la zona
  `America/New_York` (Node 22 trae los datos de zonas): sin dependencia nueva (skill `stack-app`).
- **S7** · `fomc.csv` completo = cada año 2005–2026 con al menos 8 filas: el Fed tiene 8 reuniones programadas por año
  (página `fomccalendars.htm`, fuente de §7.1). Para CPI y NFP solo se exige cada año presente: el BLS puede mover o
  suspender publicaciones, y la Spec no fija cuántas por año.
- **S8** · RF-04 lee los datos de origen que deja RF-03 en `data/raw/` a través de su manifiesto y sus lectores; en los
  tests, con datos de origen de prueba en un directorio temporal. Fuente: RF-03 (Spec §3.3).

## 7. Preguntas abiertas
- P1 · Una reunión de FOMC de dos días: ¿`date_utc` es el día del comunicado (segundo día) o el primero? Cambia desde
  cuándo corren las «24 h previas» del veto (RN-13, RF-07). · **Bloquea:** no (se toma S5: el día del comunicado) ·
  **Se resuelve con:** Sergio, al leer los pendientes del PR; Spec §5.1 RN-13.
- P2 · `events/{fomc,cpi,nfp}.csv` llegan a `dev` solo con el encabezado y los lectores se probaron con páginas imitadas:
  si el scraper falla en Actions (el BLS puede bloquear, §7.1), la corrida automática de RF-18 se detiene en `velas`.
  ¿Sergio carga el respaldo a mano o se corre `pnpm backtest velas` en el PC y se commitean los tres archivos antes del
  merge? · **Bloquea:** no (pendiente del PR) · **Se resuelve con:** Spec §7.1 (respaldo «archivo a mano en el repo») y
  RF-18.
- P3 · La matriz base pide 5 activos × 2 timeframes (RN-26), pero ^GSPC y ^NDX solo tienen diario (Yahoo, §7.1 y D-11):
  ¿de dónde salen sus velas 4h? RF-04 no las inventa. · **Bloquea:** no para RF-04 (afecta a RF-10) · **Se resuelve
  con:** Sergio; Spec §5.4 RN-26, §7.1 y D-03.

## 8. Fuera de la Spec
- Nada: el issue #7 solo nombra RF-04 y remite a la Spec. El empalme Bitstamp + Binance y las velas 4h de índices quedan
  en el NO y en P3 porque la Spec no los pide en RF-04.
