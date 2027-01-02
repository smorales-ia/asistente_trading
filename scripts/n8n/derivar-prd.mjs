#!/usr/bin/env node
// RF-31 · deriva los workflows de n8n de `pruebas/` a `prd/` (Spec §9.3): los `prd/` nunca se editan a mano.
//
//   node scripts/n8n/derivar-prd.mjs [--check] [--raiz <dir>]
//
// Sin `--check` escribe `n8n/workflows/prd/<x>.json` para cada workflow del radar. Con `--check` no escribe: compara y
// termina con código 1 si algún `prd/` no es exactamente la derivación de su `pruebas/` (o si sobra o falta uno).
// `--raiz <dir>` es una carpeta con forma de repo (`<dir>/n8n/workflows/{pruebas,prd}/`); por defecto, la del repo.
// La derivación cambia solo el prefijo de los webhook (`pruebas/` → `prd/`) y revisa que cada credencial sea de la lista
// cerrada, solo por nombre; falla si algo no calza. Sin red: no llama a n8n (eso es `aplicar.mjs`, Spec §9.4).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Workflows del radar que se derivan (RF-31 y `RD-humo`, Spec §9.2). `RD-despertador` no: es de la fábrica (ADR-003). */
export const WORKFLOWS = Object.freeze(['RD-error', 'RD-humo', 'RD-informe', 'RD-notificar', 'RD-semana', 'RD-watchdog'])

/** Lista cerrada de credenciales de n8n (Spec §9.1, §9.2; spec RF-31 C19). */
export const CREDENCIALES = Object.freeze([
  'RD-resend',
  'RD-pushover',
  'RD-supabase-service',
  'RD-firma-HMAC',
  'RD-healthchecks',
  'RD-claude',
])

const PRUEBAS = 'pruebas/'
const PRD = 'prd/'

/** Copia del workflow para `prd/`; la entrada no cambia. Lanza si una credencial o un webhook no calzan. */
export function derivar(workflow) {
  const copia = structuredClone(workflow)
  for (const nodo of copia.nodes ?? []) {
    for (const credencial of Object.values(nodo.credentials ?? {})) {
      const nombre = credencial?.name
      if (!CREDENCIALES.includes(nombre)) {
        throw new Error(`${copia.name ?? 'workflow'} · nodo «${nodo.name}»: credencial «${nombre}» fuera de la lista cerrada`)
      }
    }
    if (nodo.type === 'n8n-nodes-base.webhook') {
      const path = nodo.parameters?.path
      if (typeof path !== 'string' || !path.startsWith(PRUEBAS)) {
        throw new Error(`${copia.name ?? 'workflow'} · nodo «${nodo.name}»: webhook «${path}» sin el prefijo ${PRUEBAS}`)
      }
      nodo.parameters.path = PRD + path.slice(PRUEBAS.length)
    }
  }
  return copia
}

const texto = (workflow) => `${JSON.stringify(workflow, null, 2)}\n`

/** Problemas de `prd/` frente a la derivación de `pruebas/` en `raiz` (`[]` = todo calza). */
export function revisar(raiz) {
  const problemas = []
  const dirPrd = join(raiz, 'n8n', 'workflows', 'prd')
  const presentes = existsSync(dirPrd) ? readdirSync(dirPrd).filter((f) => f.endsWith('.json')) : []
  for (const f of presentes) {
    if (!WORKFLOWS.includes(f.replace(/\.json$/, ''))) problemas.push(`prd/${f}: sobra (no es un workflow derivado)`)
  }
  for (const nombre of WORKFLOWS) {
    const archivo = `${nombre}.json`
    try {
      const pruebas = JSON.parse(readFileSync(join(raiz, 'n8n', 'workflows', 'pruebas', archivo), 'utf8'))
      const esperado = derivar(pruebas)
      const rutaPrd = join(dirPrd, archivo)
      if (!existsSync(rutaPrd)) {
        problemas.push(`prd/${archivo}: falta`)
        continue
      }
      const actual = JSON.parse(readFileSync(rutaPrd, 'utf8'))
      if (JSON.stringify(actual) !== JSON.stringify(esperado)) {
        problemas.push(`prd/${archivo}: no es la derivación de pruebas/${archivo} (se edita solo con este script)`)
      }
    } catch (e) {
      problemas.push(`${archivo}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return problemas
}

/** Escribe los `prd/` derivados en `raiz`. */
export function escribir(raiz) {
  const dirPrd = join(raiz, 'n8n', 'workflows', 'prd')
  mkdirSync(dirPrd, { recursive: true })
  for (const nombre of WORKFLOWS) {
    const pruebas = JSON.parse(readFileSync(join(raiz, 'n8n', 'workflows', 'pruebas', `${nombre}.json`), 'utf8'))
    writeFileSync(join(dirPrd, `${nombre}.json`), texto(derivar(pruebas)))
  }
}

if (process.argv[1] && /derivar-prd\.mjs$/.test(process.argv[1])) {
  const args = process.argv.slice(2)
  const i = args.indexOf('--raiz')
  const raiz = i === -1 ? fileURLToPath(new URL('../../', import.meta.url)) : args[i + 1]
  if (i !== -1 && !raiz) {
    console.error('derivar-prd: falta la carpeta después de --raiz')
    process.exit(2)
  }
  try {
    if (args.includes('--check')) {
      const problemas = revisar(raiz)
      if (problemas.length) {
        console.error(`derivar-prd: ${problemas.length} problema(s)\n- ${problemas.join('\n- ')}`)
        process.exit(1)
      }
      console.log(`OK · n8n/workflows/prd/: ${WORKFLOWS.length} workflows iguales a su derivación de pruebas/`)
    } else {
      escribir(raiz)
      console.log(`derivar-prd: ${WORKFLOWS.length} workflows escritos en n8n/workflows/prd/`)
    }
  } catch (e) {
    console.error(`derivar-prd: ${e instanceof Error ? e.message : String(e)}`)
    process.exit(1)
  }
}
