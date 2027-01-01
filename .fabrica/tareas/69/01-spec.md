# Spec · tarea 69 · Backtest: la corrida usa los datos de Yahoo sembrados desde el PC (Yahoo bloquea a GitHub)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #69

## 1. Objetivo
La corrida de `backtest-corrida.yml` se cae en el primer pedido a Yahoo (HTTP 429 desde los servidores de GitHub).
Dos piezas para la Consola de Backtest (IF-01): (a) el paso de datos de la corrida baja primero una «semilla» del bucket
`datos-mercado` y solo descarga lo que falta; (b) un comando que Sergio corre en su PC con Node solo (sin instalar
dependencias) baja Yahoo, escribe la semilla y, con `--subir`, la deja en el bucket. Así la corrida automática pasa el
paso de datos sin pedirle nada a Yahoo desde GitHub.

## 2. Contexto (fuentes)
- **RF-18** (Spec §3.3): «Cada corrida descarga datos (o los baja del bucket `datos-mercado/` si ya están)»; el log no
  imprime ningún secreto.
- **Spec §7.1**, fila de Yahoo: «No oficial: puede cambiar o limitar; bajar **una vez**, versionar el manifiesto y
  guardar en `datos-mercado/`»; párrafo final: los datos de las corridas en Actions viven en el bucket con el mismo
  manifiesto.
- **RF-03** (Spec §3.3): caché por mes en `data/raw/`; correr dos veces no vuelve a bajar lo que ya está; manifiesto con
  `path, source_url, downloaded_at_utc, rows, first_ts, last_ts, sha256`; los tests nunca usan la red. Se reutiliza sin
  cambios (`descargar.ts`, `yahoo.ts`, `manifiesto.ts`).
- **DE-12** (Spec §2.3; el mapa no tiene fila, está en la tabla de decisiones DE): las corridas completas van en Actions
  **o en el PC**; la nube de la fábrica nunca descarga. **RT-12** (Spec §11): las descargas en Actions o en el PC.
- **RT-08** (Spec §11): tests con mocks del cliente de Supabase; nunca se escribe a prd. **RNF-06** (Spec §10): sin
  payloads ni secretos en logs. **RNF-08** (Spec §10): manifiesto con sha256 por archivo.
- **D-11** (Spec §15, cerrada): Yahoo es la fuente de `^GSPC`, `^NDX`, `^GDAXI`.
- **ADR-002** (backtest en TypeScript, una sola implementación): el comando reutiliza el descargador de hoy.
- Skills de proyecto: `plataforma-datos` (clave `secret` y Storage; ver choque en §6), `stack-app` (§Paquetes,
  §Tests), `reglas-proyecto`.
- **Respuesta de Sergio** (issue #69, cuerpo, 15-dic-2026): permite `--subir` desde su PC con `SUPABASE_SECRET_KEY`,
  solo para este comando, solo al bucket `datos-mercado` de `iapro-dev`, clave desde el entorno (Doppler) sin
  escribirla ni imprimirla; sin ella, `--subir` sale en 1 sin escribir nada; tests con mocks. «Construye las dos
  piezas, con `--subir` incluido».
- Código medido (FA-48): `corrida/datos-mercado.ts` hoy, sin `data/manifest.json` en el bucket, corre `descargar` de
  las 5 fuentes sin mirar ninguna semilla; `descargar.ts` da un mes por cubierto solo si está **en el manifiesto local y
  en disco** (`cubiertos()`), por eso los archivos sembrados tienen que entrar también al `data/manifest.json` local
  antes de `descargar`. El grafo estático de `datos/descargar.ts` solo importa `node:*` y archivos `.ts` relativos
  (`dukascopy-node` se importa dentro de la función, al llamarla), y `corrida/supabase.ts` solo importa un tipo.

## 3. Alcance
**SÍ**
- Corrida, rama «el bucket no tiene `data/manifest.json`» (400 o 404): consulta `data/semilla.json` del bucket
  `datos-mercado`; si está (2xx), valida cada `path` con la misma regla de ruta segura de hoy (dentro de `data/raw/`)
  antes de pedir nada, baja cada archivo a su `path`, agrega sus entradas al `data/manifest.json` local y recién
  entonces corre `descargar <fuente>` de las 5 fuentes, `verificar-datos`, la subida y `velas` como hoy.
- La semilla es genérica: puede listar archivos de cualquier fuente (`data/raw/<fuente>/…`), no solo de Yahoo.
- Sin semilla (400 o 404 al consultar `data/semilla.json`): todo sigue igual que hoy.
- El `data/manifest.json` que la corrida sube al final incluye los archivos sembrados con su `sha256`, y la corrida
  sube esos archivos igual que los descargados.
- Errores de la semilla (otro código al consultarla, JSON inválido, un archivo que no baja): la corrida para con
  código 1, sin la clave ni el cuerpo de la respuesta en la salida y sin correr `descargar`.
- Comando nuevo `node packages/backtest/src/datos/semilla.ts yahoo [--subir]`, que corre con Node 22 sin
  `node_modules` (solo importa `node:*` y módulos `.ts` del paquete sin dependencias externas) y no hace nada al
  importarse (solo al correrse como programa).
- El comando reutiliza `descargar('yahoo', …)` de hoy: mismas rutas en `packages/backtest/data/raw/yahoo/`, mismo CSV,
  mismo `sha256`, mismas filas en `data/manifest.json`; y escribe `data/semilla.json` con las entradas del manifiesto
  local que están bajo `data/raw/yahoo/` (mismo formato que `data/manifest.json`).
- Con `--subir`: lee `SUPABASE_URL` y `SUPABASE_SECRET_KEY` del entorno; sube cada archivo de la semilla y al final
  `data/semilla.json` al bucket `datos-mercado` con `x-upsert: true`; nunca imprime la clave ni el cuerpo de Storage.
  Sin alguna de esas variables, sale con código 1 antes de pedir o escribir nada.
- Errores del comando: Yahoo que falla o Storage que responde mal dan código 1 sin dejar `data/semilla.json` en el
  bucket; argumentos que no son `yahoo` y `--subir` dan código 2.

**NO**
- Cambiar `packages/backtest/src/datos/yahoo.ts`, `descargar.ts`, `manifiesto.ts`, `fuentes.ts`, `http.ts` ni
  `packages/backtest/src/corrida/supabase.ts`: se reutilizan tal cual (issue #69, «Límites»; se importan, no se copian).
- Tocar `packages/backtest/config/**` (pre-registro firmado, riesgo alto), `.github/workflows/backtest-corrida.yml`, la
  firma ni el tag `prereg-2026-12-05` (issue #69, «Límites»).
- Otras fuentes en el comando de semilla (`fred`, `dukascopy`, `binance`, `bitstamp`): el issue pide solo Yahoo y
  «no toca otras fuentes» (issue #69, «Límites»). La corrida sí acepta una semilla de cualquier fuente.
- Cambiar los reintentos o las esperas de Yahoo (#46), la caché por mes de `descargar` o `data/meses-sin-datos.json`
  (no entra a la semilla).
- Borrar o reescribir `data/semilla.json` del bucket desde la corrida.
- Fijar en el código la URL o el ref de un proyecto de Supabase (skill `plataforma-datos`, revisor-seguridad).
- Editar la skill `plataforma-datos`, la Spec (`docs/_md/`) o el brain para anotar la excepción de la clave en el PC
  (ver §7 P2).
- Dependencias nuevas o cambios en `package.json`.
- Correr el comando real (Yahoo o Storage) desde la nube de la fábrica o desde un test (DE-12, RT-08, RT-12).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/corrida/datos-mercado.ts` | modificar | consultar y bajar `data/semilla.json` en la rama sin manifiesto, antes de `descargar` |
| `packages/backtest/src/corrida/datos-mercado.test.ts` | modificar | tests de C1..C6 (los casos C14..C17 de hoy siguen) |
| `packages/backtest/src/datos/semilla.ts` | crear | comando `yahoo [--subir]` con Node solo |
| `packages/backtest/src/datos/semilla.test.ts` | crear | tests de C7..C15, con dobles de Yahoo y de Storage |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 69`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** En todos: `raiz` = carpeta temporal; `fetch` es un doble (el `fetch` global, si se llama, lanza);
`SUPABASE_URL = https://ejemplo.invalid`, `SUPABASE_SECRET_KEY = clave-de-prueba-123`; `OBJETOS =
https://ejemplo.invalid/storage/v1/object/datos-mercado`; datos de mercado inventados.

*Pieza 1 · la corrida (`prepararDatos`)*
- **C1** · Dado el bucket sin `data/manifest.json` (GET → 404) y con `data/semilla.json` (GET → 200) que lista dos
  entradas con las 7 claves de RF-03, `data/raw/yahoo/GSPC/1d/2024-01.csv` y `data/raw/dukascopy/XAUUSD/1h/2024-01.csv`,
  y un GET 200 con bytes inventados para cada una · Cuando corre `prepararDatos` · Entonces devuelve código 0; hay un
  GET a `OBJETOS/data/semilla.json` y uno a `OBJETOS/<path>` por cada entrada, todos antes de la primera llamada a
  `ejecutar(['descargar', …])`; cada archivo queda en `raiz/<path>` con los mismos bytes que respondió el bucket; en el
  momento en que se ejecuta `['descargar', 'yahoo']`, el `data/manifest.json` local ya trae las dos entradas con su
  `sha256` de la semilla; la secuencia de `ejecutar` es la de hoy (`descargar` yahoo, fred, dukascopy, binance, bitstamp,
  `verificar-datos`, `velas`); y el `stdout` trae una línea que nombra `data/semilla.json` y el número 2.
  · **Verifica:** `packages/backtest/src/corrida/datos-mercado.test.ts` › «C1 · siembra antes de descargar»
- **C2** · Dado el escenario de C1 y un `ejecutar` doble que, en `['descargar', 'fred']`, escribe
  `data/raw/fred/DGS10/1d/2024-01.csv` y agrega su entrada al `data/manifest.json` local sin quitar las otras · Cuando
  corre `prepararDatos` · Entonces hay un POST con `x-upsert: true` a `OBJETOS/<path>` por cada uno de los tres archivos
  (cuerpo = bytes en disco; los dos sembrados, iguales a los del bucket); el último POST es a
  `OBJETOS/data/manifest.json` y su cuerpo es un arreglo JSON con las tres entradas, las dos sembradas con el mismo
  `sha256` que traía la semilla; y no hay ninguna llamada POST, PUT ni DELETE a `OBJETOS/data/semilla.json`.
  · **Verifica:** `packages/backtest/src/corrida/datos-mercado.test.ts` › «C2 · el manifiesto subido incluye lo sembrado»
- **C3** · Dado el bucket sin `data/manifest.json` (GET → 400) y la consulta a `data/semilla.json` respondiendo 400 (y,
  en un segundo caso, 404), con un `ejecutar` doble que en `['descargar', 'yahoo']` deja un archivo y su entrada en el
  `data/manifest.json` local · Cuando corre `prepararDatos` · Entonces devuelve código 0; los únicos GET a Storage son a
  `OBJETOS/data/manifest.json` y `OBJETOS/data/semilla.json` (ninguno a `OBJETOS/data/raw/…`); la secuencia de
  `ejecutar` es `descargar` yahoo, fred, dukascopy, binance, bitstamp, `verificar-datos`, `velas`; los POST son uno al
  archivo descargado y el último a `OBJETOS/data/manifest.json`; y ninguno va a `OBJETOS/data/semilla.json`.
  · **Verifica:** `packages/backtest/src/corrida/datos-mercado.test.ts` › «C3 · sin semilla, todo como hoy (400 y 404)»
- **C4** · Dado el bucket sin `data/manifest.json` y una `data/semilla.json` con una entrada cuyo `path` es
  `../fuera.csv`, `data/raw/../../fuera.csv` o `/tmp/fuera.csv` (un caso por valor) · Cuando corre `prepararDatos` ·
  Entonces devuelve código 1; el `stderr` trae ese `path`; los únicos pedidos son los GET a `OBJETOS/data/manifest.json`
  y `OBJETOS/data/semilla.json`; `ejecutar` no se llamó; no existe `fuera.csv` al lado de `raiz` ni en `raiz`; y no hay
  ningún archivo bajo `raiz/data/raw`.
  · **Verifica:** `packages/backtest/src/corrida/datos-mercado.test.ts` › «C4 · un path de la semilla no sale de data/raw»
- **C5** · Dado el bucket sin `data/manifest.json` y uno de estos casos: (a) la consulta a `data/semilla.json`
  responde 500 con cuerpo `{"message":"detalle interno"}`; (b) la semilla responde 200 con una entrada válida y su
  archivo responde 503 con el mismo cuerpo; (c) la semilla responde 200 con el texto `no es json` · Cuando corre
  `prepararDatos` · Entonces devuelve código 1; el `stderr` trae `500` y `data/semilla.json` en (a), `503` y el `path`
  del archivo en (b), y `data/semilla.json` en (c); ni `stdout` ni `stderr` contienen `clave-de-prueba-123` ni
  `detalle interno`; `ejecutar` no recibió ningún `descargar`; y no hubo ningún POST.
  · **Verifica:** `packages/backtest/src/corrida/datos-mercado.test.ts` › «C5 · errores de la semilla sin clave ni cuerpo»
- **C6** · Dado el archivo de tests con los casos de hoy «C14 · baja los datos del bucket», «C15 · descarga y deja los
  datos en el bucket», «C16 · error de Storage sin secretos ni cuerpo» y «C17 · un path del manifiesto no sale de
  data/raw» · Cuando corre la suite de `datos-mercado.test.ts` · Entonces esos cuatro casos siguen con el mismo nombre y
  pasan (C14: con manifiesto en el bucket no se pide `data/semilla.json`).
  · **Verifica:** `packages/backtest/src/corrida/datos-mercado.test.ts` › «C14 · baja los datos del bucket», «C15 · …», «C16 · …», «C17 · …» en verde

*Pieza 2 · el comando de semilla (`semilla.ts`)*
- **C7** · Dado `raiz` vacía, un doble de Yahoo que responde 200 con un cuerpo v8 inventado (velas de 2024-01 y
  2024-02) a cualquier URL, `sleep` doble, `ahora = 2026-12-15T12:00:00Z`, entorno sin variables de Supabase y los
  argumentos `['yahoo']` · Cuando corre el comando · Entonces devuelve código 0; los archivos bajo
  `raiz/data/raw/yahoo/` (`GSPC`, `NDX`, `GDAXI`, `1d`) y sus entradas en `raiz/data/manifest.json` son byte a byte
  iguales a los que deja `descargar('yahoo', …)` con el mismo doble y el mismo `ahora` en otra carpeta temporal;
  `raiz/data/semilla.json` es un arreglo JSON con exactamente las entradas de ese manifiesto bajo `data/raw/yahoo/`,
  con las 7 claves de RF-03 y en el mismo orden; todas las llamadas al doble son a
  `https://query1.finance.yahoo.com/v8/finance/chart/`; y no hay ninguna llamada a `https://ejemplo.invalid`.
  · **Verifica:** `packages/backtest/src/datos/semilla.test.ts` › «C7 · siembra Yahoo igual que descargar»
- **C8** · Dado `raiz/data/manifest.json` que ya trae una entrada `data/raw/fred/DGS10/1d/2024-01.csv` (con su archivo) y
  el doble de Yahoo de C7 · Cuando corre el comando con `['yahoo']` · Entonces `raiz/data/semilla.json` no trae ninguna
  entrada cuyo `path` no empiece con `data/raw/yahoo/`, y `raiz/data/manifest.json` conserva la entrada de FRED.
  · **Verifica:** `packages/backtest/src/datos/semilla.test.ts` › «C8 · la semilla solo trae Yahoo»
- **C9** · Dado el doble de Yahoo de C7, Storage que responde 200 a todo POST y el entorno con las dos variables de
  Supabase · Cuando corre el comando con `['yahoo', '--subir']` · Entonces devuelve código 0; hay un POST a
  `OBJETOS/<path>` por cada entrada de `data/semilla.json`, con cabeceras `x-upsert: true`, `Content-Type: text/csv`,
  `apikey: clave-de-prueba-123` y `Authorization: Bearer clave-de-prueba-123`, y cuerpo igual a los bytes en disco;
  después de todos ellos, un último POST a `OBJETOS/data/semilla.json` con `Content-Type: application/json` y cuerpo
  igual a `raiz/data/semilla.json`; todos los POST van después del último GET a Yahoo; y ni `stdout` ni `stderr` contienen
  `clave-de-prueba-123`.
  · **Verifica:** `packages/backtest/src/datos/semilla.test.ts` › «C9 · --subir sube los archivos y al final la semilla»
- **C10** · Dado el entorno sin `SUPABASE_URL` (y, en un segundo caso, sin `SUPABASE_SECRET_KEY`) · Cuando corre el
  comando con `['yahoo', '--subir']` · Entonces devuelve código 1; el `stderr` nombra la variable que falta; el doble de
  `fetch` no se llamó ninguna vez (ni Yahoo ni Storage); y no existe `raiz/data`.
  · **Verifica:** `packages/backtest/src/datos/semilla.test.ts` › «C10 · --subir sin variables no hace nada»
- **C11** · Dado el doble de Yahoo de C7, el entorno con las dos variables y Storage que responde 500 con cuerpo
  `{"message":"detalle interno"}` al primer POST de un CSV · Cuando corre el comando con `['yahoo', '--subir']` ·
  Entonces devuelve código 1; el `stderr` trae `500` y el `path` de ese CSV; no hubo ningún POST a
  `OBJETOS/data/semilla.json`; y ni `stdout` ni `stderr` contienen `clave-de-prueba-123` ni `detalle interno`.
  · **Verifica:** `packages/backtest/src/datos/semilla.test.ts` › «C11 · un error de Storage no deja la semilla en el bucket»
- **C12** · Dado un doble de Yahoo que responde 429 a todo, `sleep` doble y el entorno con las dos variables · Cuando
  corre el comando con `['yahoo', '--subir']` · Entonces devuelve código 1; el `stderr` trae `HTTP 429`; no existe
  `raiz/data/semilla.json`; y no hay ninguna llamada a `https://ejemplo.invalid`.
  · **Verifica:** `packages/backtest/src/datos/semilla.test.ts` › «C12 · Yahoo falla y no se escribe la semilla»
- **C13** · Dado cada uno de estos argumentos: `[]`, `['fred']`, `['yahoo', '--otra']` · Cuando corre el comando ·
  Entonces devuelve código 2; el `stderr` nombra `yahoo` y `--subir`; el doble de `fetch` no se llamó; y no existe
  `raiz/data`.
  · **Verifica:** `packages/backtest/src/datos/semilla.test.ts` › «C13 · argumentos no válidos»
- **C14** · Dado una copia de `packages/backtest/src/` y de `packages/backtest/package.json` en una carpeta temporal sin
  `node_modules` en ella ni en sus carpetas padre · Cuando se corre `process.execPath` con
  `<copia>/src/datos/semilla.ts yahoo --subir` y un entorno con solo `PATH` · Entonces el proceso termina con código 1;
  su `stderr` trae `SUPABASE_URL` y no trae `ERR_MODULE_NOT_FOUND` ni `Cannot find package`; y no existe `<copia>/data`.
  (Prueba que el comando carga con Node solo, sin dependencias instaladas, y sin red.)
  · **Verifica:** `packages/backtest/src/datos/semilla.test.ts` › «C14 · corre con Node solo, sin node_modules»
- **C15** · Dado el `fetch` global reemplazado por uno que lanza y `process.exitCode` sin valor · Cuando un test importa
  `packages/backtest/src/datos/semilla.ts` · Entonces el `fetch` global no se llamó y `process.exitCode` sigue sin valor
  (importarlo no corre el comando).
  · **Verifica:** `packages/backtest/src/datos/semilla.test.ts` › «C15 · importar no corre el comando»

## 6. Riesgos y supuestos
- **Riesgo de datos:** `--subir` escribe en Storage (bucket `datos-mercado` de `iapro-dev`, con `x-upsert`): pisa
  objetos del mismo nombre, no toca tablas. La corrida, al subir, deja en el bucket un `data/manifest.json` que incluye
  lo sembrado; desde ahí las corridas siguientes toman la rama «con manifiesto» y no vuelven a descargar (RF-18). Para
  rehacer los datos habría que borrar ese manifiesto del bucket a mano (lo hace Sergio; fuera de esta tarea).
- **Riesgo de seguridad · choque con la skill `plataforma-datos`:** la skill reserva la clave `secret` a Edge
  Functions, n8n y GitHub Actions; esta tarea la usa desde el PC de Sergio. Manda la Spec sobre la skill: DE-12 y RT-12
  permiten correr el backtest en el PC (y `cli.ts` ya dice que `subir`, `informe`, `decidir` y `corrida` hablan con
  Supabase «solo en Actions o en el PC»), y Sergio lo autorizó por escrito, acotado a este comando y al bucket
  `datos-mercado` de `iapro-dev` (issue #69, «Respuesta de Sergio»). Se reporta: la skill quedó más estricta que la Spec.
  El revisor-seguridad revisa que la clave solo se lea del entorno y no aparezca en `stdout`, `stderr`, archivos ni tests
  (C9, C11), y que no haya URL ni ref de proyecto fijos en el código.
- **«Nunca en prd» es operativo, no de código:** como la skill prohíbe fijar un ref o una URL de proyecto, el comando
  escribe en el proyecto de `SUPABASE_URL`; que sea `iapro-dev` lo asegura correrlo con Doppler config `dev` (prd aún no
  existe, skill `plataforma-datos` §Proyectos). Las instrucciones para Sergio van en el PR.
- **Nivel esperado: bajo** por el contrato (`packages/backtest/src/**` no está en las listas alta ni media, ni en
  `riesgo.reglas_proyecto`). Lo sube a **medio** pasar de 400 líneas de código cambiadas (los tests no cuentan) o el
  juicio del revisor-riesgo por la clave usada fuera de Actions. Tocar `packages/backtest/config/**`, `package.json` o
  `.github/**` lo subiría a alto (está en el NO).
- **S1** · Node 22.23 del PC de Sergio (`docs/brain/ambientes.md` §Esta máquina) corre archivos `.ts` con «type
  stripping» por defecto (desde Node 22.18), igual que el script `cli` de `packages/backtest/package.json`
  (`node src/cli.ts`) en Actions. Si no, C14 falla en el gate.
- **S2** · Yahoo entrega datos para todos los meses 2005-01 a 2026-10 de los tres índices. Un mes que Yahoo dejara vacío
  queda en `data/meses-sin-datos.json` del PC, que no viaja en la semilla: en Actions, `descargar yahoo` volvería a
  pedir ese mes y podría caer en el 429 otra vez. Si pasa, el log de la corrida nombra la URL (fuente: `descargar.ts`,
  `cubiertos()` y `RUTA_SIN_DATOS`).
- **S3** · El comando corre en Windows: las rutas del manifiesto se arman con `/` (`rutaMes`) y los bytes del CSV no
  cambian por el sistema (`writeFileSync` sin conversión de saltos), así que el `sha256` es el mismo que en Linux.
- **S4** · `packages/backtest/data/manifest.json` no lo ignora git (`.gitignore` trae
  `!packages/backtest/data/manifest.json`, acorde con §7.1 «versionar el manifiesto»): tras sembrar, git del PC lo verá
  como cambio. Commitearlo no es parte de esta tarea.
- **S5** · Solo `yahoo` como argumento: el issue pide «sembrar Yahoo» y que no se toquen otras fuentes; `<fuente>` en
  la respuesta de Sergio se lee como el lugar del argumento.

## 7. Preguntas abiertas
- P1 · ¿Dos piezas en una tarea (RF-18 y un comando que reutiliza RF-03) respetan «una RF por tarea»? · **Bloquea:** no
  · **Se resuelve con:** issue #69, «Respuesta de Sergio» («Construye las dos piezas»); el requisito que gobierna es
  RF-18 (los datos de la corrida) y RF-03 se reutiliza sin cambios.
- P2 · ¿La excepción de la clave en el PC se escribe en la skill `plataforma-datos` para que no vuelva a frenar? ·
  **Bloquea:** no · **Se resuelve con:** Sergio o el bibliotecario (carril de reglas); DE-12 ya lo permite.
- P3 · Si Dukascopy u otra fuente también bloquea a GitHub, ¿el comando debe aceptar esa fuente? · **Bloquea:** no ·
  **Se resuelve con:** otro pedido; la corrida ya acepta una semilla de cualquier fuente (C1). Dukascopy necesita
  `dukascopy-node` instalado, que el PC no tiene.

## 8. Fuera de la Spec
- El nombre `data/semilla.json` y el comando `semilla.ts` no están en la Spec; son el mecanismo que pide el issue para
  cumplir §7.1 («bajar una vez … guardar en `datos-mercado/`») y RF-18. Anotarlos en la Spec (§7.1 o RF-18) no lo pide
  el issue: si Sergio lo quiere, es otro pedido.
- Un aviso a Sergio cuando un mes de Yahoo queda vacío (S2): el issue no lo pide.
