// `pnpm backtest corrida <firmar|automatica|manual|fixtures>` (RF-18 · RF-14 · DE-12 · RN-25 · RN-26): la lógica de
// `backtest-corrida.yml` y `backtest-fixtures.yml`, probada con dobles (nunca corre de verdad desde un test ni desde la
// nube de la fábrica).
//   - `firmar --firmado-por <cuenta>`: firma el pre-registro (firmar.ts).
//   - `automatica --mencion <cuenta>`: exige pre-registro firmado; datos; los 8 bloques en el orden de RN-26; `subir`
//     de cada corrida de `results/`; `informe` (RF-13); `decidir` (RF-16); y `results/puerta1.md` para el issue.
//   - `manual --bloque <bloque>`: exige pre-registro firmado; datos; ese bloque; `subir` de cada corrida de `results/`.
//   - `fixtures` (RF-14): exige pre-registro firmado; datos; `gestion` y `veto` en el runner; `fixtures`. No sube
//     corridas ni guarda ni borra marcas de bloque; la única escritura posible es la heredada del paso de datos
//     (`prepararDatos` sube las fuentes y el manifiesto a `datos-mercado` solo si el bucket no trae `data/manifest.json`,
//     igual que RF-18). Los CSV y su espejo JSON los sube el workflow en un PR.
// Se corta en el primer paso que falla. Las órdenes se invocan con `ejecutar`, no se reescriben.
// **El runner llega con `results/` vacío**: `manual` baja del bucket los bloques ANTERIORES al que se pide (sus
// requisitos: veto ← gestion, robustez ← veto, no_vistos ← robustez, portafolio y prueba ← no_vistos; todos vienen
// antes en el orden de RN-26) y nunca el que se pide, que es justamente el que hay que repetir. Sin eso, un
// `corrida manual --bloque robustez` moría siempre en «el bloque robustez necesita el bloque veto en results/ y no
// está», porque en Actions no hay un `results/` de una corrida anterior; con dobles no se veía, porque el test de esta
// orden reemplaza `correr` y nadie mira el disco.
// **Nada de lo avanzado se pierde** (RO-01 · ADR-005): cada bloque que termina sube sus corridas y deja su marca en el
// bucket, y la corrida que arranca se salta los bloques que ya están corridos con el mismo pre-registro.
import { join } from 'node:path'
import { BLOQUES } from '../matriz/plan.ts'
import { hashPrereg, type Resultado } from '../prereg.ts'
import { prepararDatos } from './datos-mercado.ts'
import { ejecutarFirmar } from './firmar.ts'
import { escribirPuerta1 } from './puerta1.ts'
import { huellaCodigo, huellaDatos } from './huella.ts'
import { bloquesYaCorridos, commitDelEntorno, corridasEnDisco, guardarBloque, type OpcionesReanudar } from './reanudar.ts'
import { bandera, crearCliente, ErrorCorrida, fallo, preregistroVigente, type OpcionesCorrida } from './supabase.ts'

export type { OpcionesCorrida } from './supabase.ts'

export const SUBORDENES = ['firmar', 'automatica', 'manual', 'fixtures'] as const

const USO = `uso: pnpm backtest corrida <${SUBORDENES.join('|')}>`

/** Lo que RF-10 le pide a la matriz completa en el runner de GitHub: menos de 10 minutos. Pasarlo solo avisa. */
export const MATRIZ_OBJETIVO_MS = 10 * 60_000
/**
 * Tope duro de la matriz, revisado después de cada bloque. **La Spec no lo fija**: RF-10 solo da el objetivo de 10
 * minutos, así que la hora —seis veces el objetivo— la decidió Sergio el 21-dic-2026, para que una corrida trabada
 * muera en una hora en vez de comerse las cuatro del job. Cambiarlo es decisión suya, no de una tarea.
 *
 * Solo mide la matriz: el paso de datos puede durar horas la primera vez (≈ 1.300 meses de Dukascopy con pausa), por
 * eso el tope no puede vivir como `timeout-minutes` del paso del workflow, que es el mismo para las dos cosas.
 * Cortar aquí no pierde nada (RO-01): cada bloque ya guardado no se repite y la corrida siguiente sigue desde ahí.
 * Un proceso **congelado** no lo ataja este tope ni ninguno desde adentro —no se interrumpe trabajo en curso—: eso lo
 * sigue atajando el `timeout-minutes` del job.
 */
export const MATRIZ_TOPE_MS = 60 * 60_000

/** Minutos con un decimal y coma, para el log (es-CL). */
const minutos = (ms: number): string => `${(ms / 60_000).toFixed(1).replace('.', ',')} min`

/**
 * Bloques cuyo resultado deja de valer si `bloque` se vuelve a correr: los que dependen de él, directa o
 * indirectamente (`matriz/correr.ts` → `preparar`: veto ← gestion; robustez ← veto; no_vistos ← robustez; portafolio y
 * prueba ← no_vistos). No es «los que vienen después» en el orden de RN-26: `base`, `sesgo`, `portafolio` y `prueba`
 * no son requisito de nadie, así que rehacerlos no invalida nada — y `prueba` no se puede rehacer (RN-26), de modo que
 * borrarle la marca por un `portafolio` del que no depende dejaría la corrida sin forma de terminar.
 */
const DEPENDEN_DE: Readonly<Record<string, readonly string[]>> = {
  base: [],
  gestion: ['veto', 'robustez', 'no_vistos', 'portafolio', 'prueba'],
  sesgo: [],
  veto: ['robustez', 'no_vistos', 'portafolio', 'prueba'],
  robustez: ['no_vistos', 'portafolio', 'prueba'],
  no_vistos: ['portafolio', 'prueba'],
  portafolio: [],
  prueba: [],
}
const dependientes = (bloque: string): string[] => [...(DEPENDEN_DE[bloque] ?? BLOQUES.slice(BLOQUES.indexOf(bloque as (typeof BLOQUES)[number]) + 1))]

/**
 * Las corridas que deja un bloque: las que no estaban antes **más** las que llevan su prefijo (`<bloque>-…`, el `codigo`
 * de `matriz/plan.ts`, el mismo que mira `hayBloque`). Con la diferencia sola se perdían las que el bloque REESCRIBE
 * encima de una carpeta que `bloquesYaCorridos` acababa de restaurar: no aparecían como nuevas, así que no se subían y
 * la marca quedaba guardada con cero corridas, y la corrida siguiente se saltaba el bloque sin bajar nada — dejando a
 * los que dependen de él sin requisito en `results/`.
 */
export function corridasDelBloque(raiz: string, bloque: string, antes: ReadonlySet<string>): string[] {
  return corridasEnDisco(raiz).filter((id) => !antes.has(id) || id.startsWith(`${bloque}-`))
}

/**
 * Cómo sale cada tramo del log: con `registrar` (la CLI) se imprime en el momento, para que un corte duro no se lleve
 * el log de una corrida de horas; sin él (los tests) se junta y vuelve en `stdout`. Nunca las dos cosas: duplicaría.
 */
function tramos(o: OpcionesCorrida, juntar: (tramo: string) => void): (tramo: string) => void {
  const registrar = o.registrar
  return registrar === undefined ? juntar : (tramo) => registrar(tramo)
}

async function paso(o: OpcionesCorrida, argv: string[]): Promise<void> {
  const codigo = await o.ejecutar(argv)
  if (codigo !== 0) throw new ErrorCorrida(`«${argv.join(' ')}» terminó con código ${codigo}; la corrida se detuvo ahí`)
}

/**
 * El arranque de toda corrida que corre bloques: el pre-registro vigente firmado (RF-02) y el paso de datos (bucket
 * `datos-mercado` → `verificar-datos` → `velas`). Lo comparten `automatica`, `manual` y `fixtures`.
 */
async function firmaYDatos(o: OpcionesCorrida, anotar: (tramo: string) => void) {
  const cliente = crearCliente(o.env, o.fetch)
  if (typeof cliente === 'string') throw new ErrorCorrida(cliente)
  const vigente = await preregistroVigente(cliente)
  if (!vigente?.firmado)
    throw new ErrorCorrida('no hay un pre-registro firmado vigente: ningún bloque corre sin pre-registro firmado (RF-02); no se corrió nada')

  const datos = await prepararDatos(o)
  anotar(datos.stdout)
  if (datos.codigo !== 0) throw new ErrorCorrida(datos.stderr.trim().replace(/^corrida: /, ''))
  return { cliente, vigente }
}

/**
 * Lo común a las dos secuencias: firma, datos, bloques y subida de las corridas.
 *
 * `anotar` recibe cada tramo apenas se sabe, en vez de devolver todo al final: así lo que ya pasó queda en el log
 * aunque después falle un paso. Antes el `throw` se llevaba `datos.stdout` entero, y el log de una corrida que moría
 * descargando no decía si el bucket tenía el manifiesto, si se usó la semilla ni cuántos archivos había bajado cada
 * fuente — justo lo que hace falta para entender por qué murió (corridas 49880377423 y 49940654825).
 */
async function secuencia(o: OpcionesCorrida, bloques: readonly string[], anotar: (tramo: string) => void, restaurables: readonly string[]): Promise<void> {
  const { cliente, vigente } = await firmaYDatos(o, anotar)

  // Reanudación (RO-01): lo que otra corrida de este mismo pre-registro ya dejó listo no se vuelve a correr.
  // `restaurables` son los bloques cuya marca se consulta y cuyas carpetas se bajan; en `manual` son los anteriores al
  // que se pide, para que estén sus requisitos en `results/` sin saltarse el bloque pedido.
  const reanudar: OpcionesReanudar = {
    cliente,
    raiz: o.raiz,
    preregId: vigente.id,
    sleep: o.sleep,
    huellas: { prereg: await hashPrereg(join(o.raiz, 'config')), codigo: huellaCodigo(o.raiz), datos: huellaDatos(o.raiz) },
  }
  const hechos = new Set<string>()
  if (restaurables.length > 0) {
    const previos = await bloquesYaCorridos(reanudar, restaurables)
    anotar(previos.stdout)
    for (const b of previos.hechos) hechos.add(b)
  }

  const commit = commitDelEntorno(o.env)
  let subidas = 0
  // Cuánto lleva la matriz: solo el tiempo de los bloques, sin los datos ni la reanudación (RF-10). Nunca se había
  // medido, porque ninguna corrida llegó a los bloques en Actions.
  let matrizMs = 0
  for (const b of bloques) {
    if (hechos.has(b)) continue
    anotar(`corrida: empieza el bloque ${b}\n`)
    const antes = new Set(corridasEnDisco(o.raiz))
    const empezo = o.ahora().getTime()
    await paso(o, ['correr', '--bloque', b])
    const duro = o.ahora().getTime() - empezo
    matrizMs += duro
    // Por bloque, no solo el total: es lo único que dice CUÁL se pasó de tiempo (RF-10 nunca se había medido).
    anotar(`corrida: el bloque ${b} corrió en ${minutos(duro)}\n`)
    const nuevas = corridasDelBloque(o.raiz, b, antes)
    // Apenas termina el bloque: sus corridas a la base y sus archivos al bucket, antes de empezar el siguiente. Las
    // marcas de los bloques que vienen después salieron de la versión vieja de este: `guardarBloque` las borra.
    for (const id of nuevas) await paso(o, ['subir', id])
    subidas += nuevas.length
    const caducan = dependientes(b)
    // También en esta corrida: si un bloque se rehizo, el que dependía de él no puede seguir saltándose con el
    // resultado viejo que se restauró del bucket (hallazgo del auditor, 18-dic-2026).
    for (const d of caducan) hechos.delete(d)
    anotar(await guardarBloque(reanudar, b, nuevas, caducan, commit, o.ahora))
    // El tope se revisa DESPUÉS de guardar: lo que el bloque alcanzó a hacer queda en el bucket igual.
    if (matrizMs > MATRIZ_TOPE_MS)
      throw new ErrorCorrida(
        `la matriz lleva ${minutos(matrizMs)} y el tope es ${minutos(MATRIZ_TOPE_MS)} (RF-10 pide menos de ` +
          `${minutos(MATRIZ_OBJETIVO_MS)}); se detuvo después del bloque ${b}. Los bloques ya corridos quedaron ` +
          'guardados: la corrida siguiente sigue desde ahí',
      )
  }
  anotar(`matriz: ${minutos(matrizMs)}\n`)
  if (matrizMs > MATRIZ_OBJETIVO_MS)
    anotar(`corrida: aviso: la matriz tardó ${minutos(matrizMs)} y RF-10 pide menos de ${minutos(MATRIZ_OBJETIVO_MS)} en el runner\n`)
  anotar(`bloques corridos: ${bloques.join(', ')}\n`)
  anotar(`corridas subidas: ${subidas}\n`)
}

async function automatica(o: OpcionesCorrida): Promise<Resultado> {
  const mencion = bandera(o.argv, '--mencion')
  if (mencion === null) return fallo('', 'automatica: falta --mencion <cuenta> (quien recibe el issue «Puerta 1»); no se hizo nada')
  let out = ''
  const anotar = tramos(o, (t) => {
    out += t
  })
  try {
    await secuencia(o, BLOQUES, anotar, BLOQUES)
    anotar('corrida: empieza el informe\n')
    await paso(o, ['informe'])
    anotar('corrida: empieza decidir\n')
    await paso(o, ['decidir'])
  } catch (e) {
    if (e instanceof ErrorCorrida) return fallo(out, `automatica: ${e.message}`)
    throw e
  }
  const p = await escribirPuerta1({ raiz: o.raiz, env: o.env, fetch: o.fetch, mencion })
  return { codigo: p.codigo, stdout: out + p.stdout, stderr: p.stderr }
}

async function manual(o: OpcionesCorrida): Promise<Resultado> {
  const bloque = bandera(o.argv, '--bloque')
  if (bloque === null || !(BLOQUES as readonly string[]).includes(bloque))
    return fallo('', `manual: --bloque «${bloque ?? ''}» no es un bloque; válidos: ${BLOQUES.join(', ')}; no se hizo nada`)
  let out = ''
  // Los requisitos de `bloque` siempre son anteriores en el orden de RN-26; el bloque pedido nunca se restaura.
  const anteriores = BLOQUES.slice(0, BLOQUES.indexOf(bloque as (typeof BLOQUES)[number]))
  const anotar = tramos(o, (t) => {
    out += t
  })
  try {
    await secuencia(o, [bloque], anotar, anteriores)
    return { codigo: 0, stdout: out, stderr: '' }
  } catch (e) {
    if (e instanceof ErrorCorrida) return fallo(out, `manual: ${e.message}`)
    throw e
  }
}

/** Los bloques que `fixtures` (RF-14) necesita en `results/`: `veto` (sus 20 operaciones) y su requisito `gestion`. */
const BLOQUES_FIXTURES = ['gestion', 'veto'] as const

/**
 * `corrida fixtures` (RF-14 · RT-12): rehace en el runner los bloques que `fixtures` lee y corre `fixtures`. No sube
 * corridas, no guarda ni borra marcas de bloque (RO-01: con el código de esta corrida ninguna marca calzaría la huella,
 * y borrarlas dejaría la corrida automática sin forma de terminar). La única escritura posible es la heredada del paso
 * de datos: `prepararDatos` sube las fuentes y el manifiesto a `datos-mercado` solo si el bucket no trae
 * `data/manifest.json`, igual que RF-18.
 */
async function fixtures(o: OpcionesCorrida): Promise<Resultado> {
  let out = ''
  const anotar = tramos(o, (t) => {
    out += t
  })
  try {
    await firmaYDatos(o, anotar)
    for (const b of BLOQUES_FIXTURES) {
      anotar(`corrida: empieza el bloque ${b}\n`)
      await paso(o, ['correr', '--bloque', b])
    }
    anotar('corrida: empieza fixtures\n')
    await paso(o, ['fixtures'])
    return { codigo: 0, stdout: out, stderr: '' }
  } catch (e) {
    if (e instanceof ErrorCorrida) return fallo(out, `fixtures: ${e.message}`)
    throw e
  }
}

/** Despachador de `corrida` (argv = lo que sigue a `corrida`). */
export async function ejecutarCorrida(o: OpcionesCorrida): Promise<Resultado> {
  const [sub, ...resto] = o.argv
  const op = { ...o, argv: resto }
  switch (sub) {
    case 'firmar':
      return ejecutarFirmar(op)
    case 'automatica':
      return automatica(op)
    case 'manual':
      return manual(op)
    case 'fixtures':
      return fixtures(op)
    default:
      return fallo('', `subórden desconocida «${sub ?? ''}»; ${USO}`)
  }
}
