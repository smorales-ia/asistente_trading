#!/usr/bin/env node
// `pnpm test:hooks` de este repo: corre con el runner de Node todas las pruebas `*.check.mjs` de la fábrica
// (.claude/hooks y scripts/fabrica) y las del producto (scripts/producto), menos las que hoy están amarradas al
// proyecto de origen de la fábrica (if-ejecutiva) y no pueden pasar en otro repo. Cada exclusión lleva su motivo y
// está anotada en docs/brain/fabrica.md §Pruebas de la fábrica que no corren aquí: cuando la fábrica las haga
// portables, se sacan de esta lista (RO-150: la fábrica se actualiza copiando su manifiesto).
//
//   node scripts/producto/test-hooks.mjs            corre todo
//   node scripts/producto/test-hooks.mjs --lista    solo lista qué corre y qué no
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = process.cwd()
const CARPETAS = ['.claude/hooks', 'scripts/fabrica', 'scripts/producto']

/** Pruebas de la fábrica que no corren en este repo, con su motivo (ruta relativa → motivo). */
export const EXCLUIDAS = Object.freeze({
  'scripts/fabrica/config.check.mjs':
    'compara factory.config.json con los valores por defecto de config.mjs (los de if-ejecutiva) y con archivos de ese proyecto (adaptadores.yml, reglas-proyecto del Visador, tope_revision 10)',
  'scripts/fabrica/portabilidad.check.mjs':
    'su lista de excepciones nombra archivos de if-ejecutiva (adaptadores.yml, medidor-corte.yml, n8n-*.yml, entrada-clerk.mjs) y falla si una excepción no se usa; la vigilancia equivalente aquí es scripts/producto/portabilidad.check.mjs',
  'scripts/fabrica/riesgo.check.mjs':
    'prueba las reglas de riesgo del proyecto de origen (scripts/adaptadores, airtable/**, lib/airtable-client.ts) leídas de factory.config.json: aquí las reglas son otras',
  'scripts/fabrica/base-vigente.check.mjs':
    'usa rutas.plantillas_produccion y archivos de if-ejecutiva (docs/_artefactos/airtable)',
  'scripts/fabrica/capturas.check.mjs':
    'el robot de capturas no está instalado en este repo (depende de la autenticación y la base del proyecto de origen; .github/capturas.json y capturas.yml llegan con la app en la Tanda 1)',
  'scripts/fabrica/bateria.check.mjs':
    'exige que las preguntas de ámbito «factory» de la batería ciega tengan los ids de la batería de if-ejecutiva (BC-06, 11, 14, 15, 23)',
  'scripts/fabrica/entorno.check.mjs':
    'relanza en tres entornos (pc, nube, respaldo) las pruebas de la fábrica que leen el entorno; alguna de las que relanza sigue amarrada al proyecto de origen y queda en rojo adentro (pendiente de aislar; las mismas pruebas pasan aquí en el proceso principal)',
  'scripts/fabrica/gitleaks.check.mjs':
    'solo corre con el binario de gitleaks: la lanza el job «secretos» de gate.yml con GITLEAKS_OBLIGATORIO=1; sin binario se saltaría igual, se deja fuera para no confundir',
})

/**
 * Pruebas sueltas (no archivos enteros) que suponen el repo de origen de la fábrica, con su motivo. Se saltan por
 * nombre con `--test-skip-pattern` de Node; el resto del archivo sí corre.
 */
export const PRUEBAS_OMITIDAS = Object.freeze({
  '#408 · criteriosCiegos: avisa los criterios que el auditor no podría correr, y solo esos':
    'su fixture da por sentado que existe la carpeta lib/ del proyecto de origen (aquí el código vive en packages/ y apps/)',
  'scope del commit: el del último commit de la rama, o el por defecto':
    'espera el scope por defecto del proyecto de origen (cu-002) en vez de leerlo de factory.config.json',
  'carril con código: no deja omitir pruebas, ni gate liviano, ni faltar revisores':
    'espera los pasos del gate del proyecto de origen (typegen, typecheck, lint, test, build); aquí gate.completo es otro',
  'cupo con la lista de GitHub: cuenta PR abiertos de la factory hacia dev, sin bibliotecario ni la propia':
    'supone frenos.tope_pr = 5 (aquí es 3, una persona revisa)',
  'principal: sin issue fijo, crea la etiqueta y el issue, y comenta el parte con la mención (nunca pone `fabrica`)':
    'el parte esperado trae los topes del proyecto de origen (5 PR, 10 en revisión)',
  'revisar: el dueño del repo puso la etiqueta → corresponde': 'la API simulada responde solo para el repo de origen (smorales-ia/if-ejecutiva); issue.mjs lee el repo de la config',
  'revisar: colaborador con write sí; con read o sin permiso, no': 'ídem: API simulada del repo de origen',
  'revisar: un bot nunca enciende la factory (aunque tenga permiso)': 'ídem: API simulada del repo de origen',
  'revisar: cerrado, PR, sin etiqueta o sin saber quién etiquetó → no corresponde': 'ídem: API simulada del repo de origen',
  'principal: revisar no escribe; escribir exige la tarea iniciada y no imprime el cuerpo': 'ídem: API simulada del repo de origen',
  'tarea real #27: una vuelta, gate verde, 2 hallazgos bajos, 12 capturas válidas': 'lee tareas reales de .fabrica/tareas/ del proyecto de origen',
  'tareas reales #37 y #74: las cifras que leerá el barrido': 'ídem: tareas reales del proyecto de origen',
  'libro mayor real: entorno/git-fuera-del-path ya cumple «reforzar» (2 fugas en #27 y #37)': 'ídem: libro mayor y tareas del proyecto de origen',
  'línea de comandos: tarea, todas, salud y errores de uso': 'ídem: tareas reales del proyecto de origen',
  'decisión D2 sobre las reglas reales: de las 127 originales, 52 factory · 75 proyecto · 17 críticas': 'cuenta las reglas RO del proyecto de origen (127); aquí hay 23 heredadas',
})

// Patrón por nombre sin barras invertidas (NODE_OPTIONS las consume dentro de comillas): cada carácter especial de
// una expresión regular se reemplaza por «.», que calza con él mismo.
const patron = (s) => s.replace(/[.*+?^${}()|[\]\\#"]/g, '.')

export function todas(raiz = RAIZ) {
  const out = []
  for (const c of CARPETAS) {
    let nombres = []
    try { nombres = readdirSync(join(raiz, c)) } catch { continue }
    for (const n of nombres) if (n.endsWith('.check.mjs')) out.push(`${c}/${n}`)
  }
  return out.sort()
}

export function plan(raiz = RAIZ) {
  const lista = todas(raiz)
  const faltan = Object.keys(EXCLUIDAS).filter((r) => !lista.includes(r))
  return { corren: lista.filter((r) => !Object.hasOwn(EXCLUIDAS, r)), excluidas: lista.filter((r) => Object.hasOwn(EXCLUIDAS, r)), faltan }
}

if (process.argv[1] && /test-hooks\.mjs$/.test(process.argv[1])) {
  const p = plan()
  const omitidas = Object.keys(PRUEBAS_OMITIDAS)
  console.log(`test:hooks · ${p.corren.length} archivos · ${p.excluidas.length} excluidos · ${omitidas.length} pruebas sueltas omitidas (motivos en docs/brain/fabrica.md)`)
  for (const r of p.excluidas) console.log(`  excluido · ${r} · ${EXCLUIDAS[r]}`)
  for (const n of omitidas) console.log(`  omitida · «${n}» · ${PRUEBAS_OMITIDAS[n]}`)
  if (p.faltan.length) { console.error(`exclusiones que ya no existen (quítalas de EXCLUIDAS): ${p.faltan.join(', ')}`); process.exit(1) }
  if (process.argv.includes('--lista')) { for (const r of p.corren) console.log(`  corre · ${r}`); process.exit(0) }
  // Los saltos van por NODE_OPTIONS: así también rigen en las pruebas que entorno.check.mjs relanza en un proceso hijo.
  const saltos = omitidas.map((n) => `--test-skip-pattern="^${patron(n)}$"`).join(' ')
  const env = { ...process.env, NODE_OPTIONS: [process.env.NODE_OPTIONS, saltos].filter(Boolean).join(' ') }
  const r = spawnSync(process.execPath, ['--test', ...p.corren], { cwd: RAIZ, stdio: 'inherit', env })
  process.exit(r.status ?? 1)
}
