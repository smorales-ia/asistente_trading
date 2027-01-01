#!/usr/bin/env node
// Baja los eventos macro del Fed y del BLS y deja `packages/backtest/events/*.csv` listos (RF-04 S4 · Spec §7.1).
//
//   node scripts/producto/bajar-eventos.mjs [fomc] [cpi] [nfp]      (sin argumentos: los tres)
//
// Para qué existe, si `pnpm backtest eventos` hace lo mismo: ese camino entra por la CLI, que importa todo el paquete
// y necesita las dependencias instaladas (`yaml`, `radar-core`, el descargador). Este script importa solo el módulo de
// eventos, que no depende de ninguna: corre con Node 22 en un repo recién clonado, sin `pnpm install`, que es la
// condición del PC de Sergio (FA-46: ahí no se compila ni se instalan dependencias).
//
// Dónde corre: donde el Fed y el BLS respondan. Desde la nube de la fábrica NO (el proxy bloquea los dos sitios) y
// desde un runner de GitHub el BLS devuelve 403 por la IP del datacenter (corrida 50346043229,
// `docs/brain/reglas/comandos.md`). Por eso el respaldo a mano del repo se genera desde el PC.
//
// Qué deja: el CSV de cada evento que se pudo bajar y validar. El que no, sale con su motivo y no frena a los demás;
// el código de salida es 1 si alguno quedó sin un archivo que valide. Las páginas quedan cacheadas en
// `packages/backtest/data/raw/eventos/` y las filas que no validaron, en `<evento>-rechazado.csv` de esa misma
// carpeta: son la evidencia para arreglar el lector sin volver a bajar nada.
//
// No habla con Supabase, no lee secretos y no toca la base: solo escribe esos archivos.
import { fileURLToPath } from 'node:url'

import { actualizarEventos, EVENTOS } from '../../packages/backtest/src/eventos/eventos.ts'

const pedidos = process.argv.slice(2)
const desconocido = pedidos.find((a) => !EVENTOS.includes(a))
if (desconocido !== undefined) {
  process.stderr.write(`bajar-eventos: «${desconocido}» no es un evento; válidos: ${EVENTOS.join(', ')}\n`)
  process.exit(2)
}

// `fileURLToPath` y no `.pathname`: en Windows `.pathname` devuelve «/C:/...» y al unirlo queda «C:\C:\...»,
// que revienta al crear la cache (y el PC de Sergio es Windows, que es justo donde este script tiene que correr).
const raiz = fileURLToPath(new URL('../../packages/backtest/', import.meta.url))
const sleep = (ms) => new Promise((listo) => setTimeout(listo, ms))
let codigo = 0

for (const evento of pedidos.length > 0 ? pedidos : EVENTOS) {
  const r = await actualizarEventos({ raiz, evento, fetch: globalThis.fetch, sleep, ahora: () => new Date() })
  process.stdout.write(r.stdout)
  process.stderr.write(r.stderr)
  if (r.codigo !== 0) codigo = r.codigo
}

if (codigo === 0) process.stdout.write('bajar-eventos: listo · revisa `git status` y commitea los events/*.csv\n')
process.exit(codigo)
