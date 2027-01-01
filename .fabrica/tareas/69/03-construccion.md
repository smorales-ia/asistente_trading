# Construcción · tarea 69 · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/corrida/datos-mercado.ts | M | En la rama «el bucket no tiene `data/manifest.json`» (400/404), `sembrarDelBucket` consulta `data/semilla.json`: 400/404 → sigue como hoy; otro código → error con el código, sin cuerpo; 2xx → JSON (inválido = error), valida todos los `path` con la misma `pathsDelManifiesto`/`rutaSegura` de hoy antes de bajar nada, baja cada archivo (la descarga por archivo se sacó a `bajarArchivos`, compartida con la rama «con manifiesto», mismos mensajes) y suma las entradas al `data/manifest.json` local con `actualizarManifiesto` de `manifiesto.ts` (sin cambiarlo); recién entonces `descargar` × 5, `verificar-datos`, la subida y `velas` como hoy. Exporta `RUTA_SEMILLA`, `rutaObjeto` y `subirArchivo` para que el comando los reutilice (FA-125). Nunca escribe `data/semilla.json` en el bucket. |
| packages/backtest/src/datos/semilla.ts | A | `ejecutarSemilla({ argv, raiz, env, fetch, sleep, ahora })` (contrato fijado por los tests): argumentos distintos de `yahoo` / `yahoo --subir` → código 2 con el uso; con `--subir`, `crearCliente` de `corrida/supabase.ts` (código 1 y nombra la variable que falta, antes de pedir o escribir nada); `descargar('yahoo', …)` de RF-03 tal cual; escribe `data/semilla.json` con `textoManifiesto` de las entradas bajo `data/raw/yahoo/`; con `--subir`, `subirArchivo` de cada CSV (`text/csv`) y al final la semilla (`application/json`), `x-upsert`. Corre como programa solo si `process.argv[1]` es este archivo (por `realpath`); al importarse no hace nada. Grafo: `node:*` y `.ts` del paquete; `prereg.ts` y `http.ts` solo con `import type` (los borra el type stripping). |

## Criterios → test que lo cubre
Comando: `cd packages/backtest && pnpm exec vitest run src/corrida/datos-mercado.test.ts src/datos/semilla.test.ts` → Test Files 2 passed · Tests 28 passed (28).
- C1 → `datos-mercado.test.ts` › «C1 · siembra antes de descargar» (verde)
- C2 → `datos-mercado.test.ts` › «C2 · el manifiesto subido incluye lo sembrado» (verde)
- C3 → `datos-mercado.test.ts` › «C3 · sin semilla, todo como hoy (400 y 404)» ×2 (verde)
- C4 → `datos-mercado.test.ts` › «C4 · un path de la semilla no sale de data/raw» ×3 (verde)
- C5 → `datos-mercado.test.ts` › «C5 · errores de la semilla sin clave ni cuerpo» a/b/c (verde)
- C6 → `datos-mercado.test.ts` › «C14 · baja los datos del bucket», «C15 · …», «C16 · …», «C17 · …» ×3 (verdes, sin tocar)
- C7 → `semilla.test.ts` › «C7 · siembra Yahoo igual que descargar» (verde)
- C8 → `semilla.test.ts` › «C8 · la semilla solo trae Yahoo» (verde)
- C9 → `semilla.test.ts` › «C9 · --subir sube los archivos y al final la semilla» (verde)
- C10 → `semilla.test.ts` › «C10 · --subir sin variables no hace nada» ×2 (verde)
- C11 → `semilla.test.ts` › «C11 · un error de Storage no deja la semilla en el bucket» (verde)
- C12 → `semilla.test.ts` › «C12 · Yahoo falla y no se escribe la semilla» (verde)
- C13 → `semilla.test.ts` › «C13 · argumentos no válidos» ×3 (verde)
- C14 → `semilla.test.ts` › «C14 · corre con Node solo, sin node_modules» (verde; Node v22.23.5 en la nube)
- C15 → `semilla.test.ts` › «C15 · importar no corre el comando» (verde)

Además: suite completa de `packages/backtest` 47 archivos / 254 tests en verde (los de `corrida/orquestar` siguen pasando con la consulta nueva a la semilla); `pnpm typecheck` (packages/backtest) sin errores; `pnpm lint` sin errores; `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/69/01-spec.md` → 0 («SIN PLANTILLAS»). Prueba a mano sin red: `node packages/backtest/src/datos/semilla.ts fred` → código 2; con entorno solo `PATH` y `yahoo --subir` → código 1 «faltan las variables de entorno SUPABASE_URL y SUPABASE_SECRET_KEY; no se hizo nada».

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- Ninguno respecto del alcance. Nota: los mensajes de error de la corrida salen con el prefijo de hoy (`corrida: datos: …`), y los del comando con `semilla: …`. Si Yahoo falla, el mensaje del comando incluye el de `descargar` (URL pública de Yahoo y `HTTP <código>`), que no lleva secretos.
- Skill `plataforma-datos` vs spec: la skill reserva la clave `secret` a Edge Functions, n8n y Actions; aquí la usa el comando desde el PC (`--subir`). Lo resolvió la spec §6 con la autorización escrita de Sergio en el issue y DE-12/RT-12; no edité la skill (Alcance NO; spec §7 P2 queda para Sergio o el bibliotecario). La clave solo se lee del entorno y nunca se imprime (C9, C11).

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
