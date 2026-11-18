#!/usr/bin/env node
// Plan B de la descarga de adjuntos (DD9 · ADR-044 · ADR-046). Node puro, sin dependencias.
// La sesión de la nube no puede bajar un adjunto de este repo privado (ADR-044). Un workflow con el pase de la
// factory sí: los deja en una rama temporal `adjuntos/<N>` y la sesión los toma de ahí.
//
//   node scripts/fabrica/adjuntos-rama.mjs preparar <N> --carpeta <dir>
//       Lo corre .github/workflows/fabrica-adjuntos.yml (environment `fabrica`). Revisa el issue (issue.mjs), lee los
//       enlaces de su cuerpo (los mismos que lee adjuntos.mjs, tope de 5) y los baja SIN convertir con
//       `descargaPlanA({ pase })`; el pase sale de la variable FABRICA_ADJUNTOS_PAT y nunca se imprime. Deja en
//       <dir> cada archivo con su nombre estable (`claveEnlace`: files-<id> · assets-<uuid>) y `lista.json` con lo
//       bajado y la causa de lo que no se pudo. El workflow sube <dir> a la rama `adjuntos/<N>`. Sin `lista.json`
//       (no corresponde, o sin adjuntos) no sube nada.
//   node scripts/fabrica/adjuntos-rama.mjs traer <N> [--esperar <minutos>]
//       Lo corre el director (skill `fabrica` §1.7). Espera hasta <minutos> (8 por defecto) a que la rama
//       `adjuntos/<N>` exista y traiga TODOS los adjuntos que el issue tiene hoy (una rama de una versión anterior
//       del issue no sirve), la baja con git sin tocar la rama de trabajo y deja los archivos en
//       <temporal>/fabrica-originales/tareas/<N>/adjuntos (el guardia de comandos protege esa forma de ruta: no se
//       abren ni se ejecutan). Imprime el comando siguiente: `adjuntos.mjs bajar <N> --desde <esa carpeta>`.
//       `--carpeta` existe solo para las pruebas: el director no la pasa.
// Salida: 0 = listo, sin adjuntos o no corresponde (preparar) · 1 = error de lectura o escritura · 2 = uso incorrecto
// · 4 = la rama no llegó a tiempo (traer: el director lo convierte en BLOQUEADO).
// Nunca imprime el cuerpo del issue, el contenido de un archivo ni el pase.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { claveEnlace, descargaPlanA, enlacesDelCuerpo, ErrorAdjunto, formatoBytes, REPO, TOPES } from './adjuntos.mjs'
import { ghApi, revisar } from './issue.mjs'

/** Variable de entorno con el pase (PAT clásico con `repo`, secreto del environment `fabrica`). */
export const PASE_ENV = 'FABRICA_ADJUNTOS_PAT'
export const LISTA = 'lista.json'
export const NO_LLEGO = 4
export const ramaAdjuntos = (n) => `adjuntos/${n}`
/** Carpeta donde `traer` deja los originales: fuera del repo y con la forma de ruta que cuida el guardia (AD4). */
export const carpetaPorDefecto = (n) => path.join(os.tmpdir(), 'fabrica-originales', 'tareas', String(n), 'adjuntos')
export const SIN_PASE = `el workflow no tiene el pase (secreto ${PASE_ENV} del environment «fabrica»): lo crea el responsable (ADR-046)`
const PISTA_PASE = ` (¿falta o venció el pase ${PASE_ENV}? ADR-046)`
const RE_CLAVE = /^(files-\d{1,20}|assets-[0-9a-f-]{36})$/
const ESPERA_MIN = 8
const INTERVALO_MS = 15_000

/** Lee el issue y devuelve las claves de sus adjuntos (en orden, sin repetir, tope de 5): { enlaces, claves }. */
function adjuntosDelIssue(numero, { leer, repo, topes }) {
  const cuerpo = leer(`repos/${repo}/issues/${numero}`)?.body ?? ''
  const { enlaces } = enlacesDelCuerpo(cuerpo, topes)
  return { enlaces, claves: enlaces.map((e) => claveEnlace(e.url)) }
}

const lineaArchivo = (a) => (a.error ? `${a.clave} · NO SE BAJÓ: ${a.error}` : `${a.clave} · ${formatoBytes(a.bytes)}`)

// ── preparar (workflow) ─────────────────────────────────────────────────────────────────────────
export async function preparar(numero, { carpeta, leer = ghApi, repo = REPO, pase = null, descargar = null, topes = TOPES, log = console.log } = {}) {
  const r = revisar(numero, { leer, repo })
  if (!r.ok) {
    log(`NO CORRESPONDE · #${numero}\nMotivo: ${r.motivo}`)
    return /^no pude/.test(r.motivo) ? 1 : 0
  }
  const { enlaces } = adjuntosDelIssue(numero, { leer, repo, topes })
  if (!enlaces.length) { log(`#${numero} no trae adjuntos: no hace falta la rama ${ramaAdjuntos(numero)}.`); return 0 }

  fs.rmSync(carpeta, { recursive: true, force: true })
  fs.mkdirSync(carpeta, { recursive: true })
  const bajar = descargar ?? (pase ? descargaPlanA({ pase }) : null)
  const archivos = []
  let total = 0
  for (const e of enlaces) {
    const clave = claveEnlace(e.url)
    const libre = topes.bytesTotal - total
    if (!bajar) { archivos.push({ clave, error: SIN_PASE }); continue }
    if (libre <= 0) { archivos.push({ clave, error: `no se bajó: los adjuntos ya suman el tope de ${formatoBytes(topes.bytesTotal)}` }); continue }
    try {
      const bytes = await bajar(e.url, { maxBytes: Math.min(topes.bytesArchivo, libre) })
      fs.writeFileSync(path.join(carpeta, clave), bytes)
      total += bytes.length
      archivos.push({ clave, bytes: bytes.length })
    } catch (err) {
      let causa = err instanceof ErrorAdjunto ? err.message : 'no se pudo bajar (error de red)'
      if (/HTTP (401|403|404)\b/.test(causa)) causa += PISTA_PASE
      archivos.push({ clave, error: causa })
    }
  }
  const lista = { issue: Number(numero), rama: ramaAdjuntos(numero), generado: new Date().toISOString(), archivos }
  fs.writeFileSync(path.join(carpeta, LISTA), `${JSON.stringify(lista, null, 2)}\n`)
  const bajados = archivos.filter((a) => !a.error).length
  log(`PREPARADO · #${numero} · ${bajados} de ${archivos.length} archivo(s) para la rama ${ramaAdjuntos(numero)}\n${archivos.map(lineaArchivo).join('\n')}`)
  return 0
}

// ── traer (sesión) ──────────────────────────────────────────────────────────────────────────────
/** git real: devuelve { status, stdout: Buffer, stderr: string }. */
export function gitReal(args, { cwd = process.cwd() } = {}) {
  const r = spawnSync('git', args, { cwd, maxBuffer: 64 * 1024 * 1024 })
  if (r.error) return { status: 1, stdout: Buffer.alloc(0), stderr: r.error.message }
  return { status: r.status, stdout: r.stdout ?? Buffer.alloc(0), stderr: String(r.stderr ?? '') }
}
const dormirReal = (ms) => new Promise((ok) => setTimeout(ok, ms))

export async function traer(numero, {
  carpeta = carpetaPorDefecto(numero), esperarMin = ESPERA_MIN, leer = ghApi, repo = REPO, git = gitReal,
  dormir = dormirReal, ahora = Date.now, intervaloMs = INTERVALO_MS, remoto = 'origin', topes = TOPES,
  log = console.log, error = console.error,
} = {}) {
  let claves
  try { ({ claves } = adjuntosDelIssue(numero, { leer, repo, topes })) } catch (e) { error(`no pude leer el issue #${numero}: ${e.message}`); return 1 }
  if (!claves.length) { log(`#${numero} no trae adjuntos: no hace falta la rama ${ramaAdjuntos(numero)}.`); return 0 }

  const rama = ramaAdjuntos(numero)
  const ref = `refs/fabrica-adjuntos/${numero}`
  const limite = ahora() + esperarMin * 60_000
  let visto = null
  let motivo = `la rama ${rama} no apareció`
  for (;;) {
    const ls = git(['ls-remote', '--heads', remoto, `refs/heads/${rama}`])
    const sha = ls.status === 0 ? /^[0-9a-f]{40}/.exec(ls.stdout.toString())?.[0] ?? null : null
    if (ls.status !== 0) motivo = `no pude consultar ${remoto} (${ls.stderr.trim().split('\n')[0] || 'git falló'})`
    if (sha && sha !== visto) {
      visto = sha
      const f = git(['fetch', '--no-tags', '--depth', '1', remoto, `+refs/heads/${rama}:${ref}`])
      if (f.status !== 0) { motivo = `no pude traer la rama ${rama} (${f.stderr.trim().split('\n')[0] || 'git falló'})`; visto = null }
      else {
        let lista = null
        try { lista = JSON.parse(git(['cat-file', 'blob', `${ref}:${LISTA}`]).stdout.toString()) } catch { /* sin lista */ }
        const enLista = new Map((Array.isArray(lista?.archivos) ? lista.archivos : []).filter((a) => RE_CLAVE.test(a?.clave ?? '')).map((a) => [a.clave, a]))
        const faltan = claves.filter((c) => !enLista.has(c))
        if (!lista) motivo = `la rama ${rama} no trae ${LISTA}`
        else if (faltan.length) motivo = `la rama ${rama} es de otra versión del issue (le faltan ${faltan.length} de ${claves.length} archivo(s))`
        else return extraer({ numero, claves, enLista, ref, carpeta, git, log, error })
      }
    }
    if (ahora() >= limite) break
    await dormir(intervaloMs)
  }
  log(`NO LLEGÓ · #${numero}\nMotivo: ${motivo} en ${esperarMin} min. El responsable lo arregla quitando y volviendo a poner la etiqueta, ` +
    'o con «Run workflow» de fabrica-adjuntos (ADR-046).')
  return NO_LLEGO
}

function extraer({ numero, claves, enLista, ref, carpeta, git, log, error }) {
  try {
    fs.rmSync(carpeta, { recursive: true, force: true })
    fs.mkdirSync(carpeta, { recursive: true })
    const archivos = []
    // Solo las claves que el issue trae hoy (validadas por RE_CLAVE): nada de la rama decide un nombre en disco.
    for (const clave of claves) {
      const a = enLista.get(clave)
      if (a.error || !RE_CLAVE.test(clave)) { archivos.push({ clave, error: String(a.error ?? 'nombre inválido').slice(0, 300) }); continue }
      const b = git(['cat-file', 'blob', `${ref}:${clave}`])
      if (b.status !== 0) { archivos.push({ clave, error: 'la rama dice que lo bajó, pero no está en ella' }); continue }
      fs.writeFileSync(path.join(carpeta, clave), b.stdout)
      archivos.push({ clave, bytes: b.stdout.length })
    }
    fs.writeFileSync(path.join(carpeta, LISTA), `${JSON.stringify({ issue: Number(numero), archivos }, null, 2)}\n`)
    git(['update-ref', '-d', ref])
    log(`LISTO · #${numero} · ${archivos.filter((a) => !a.error).length} de ${archivos.length} archivo(s) en ${carpeta}\n` +
      `${archivos.map(lineaArchivo).join('\n')}\nSigue: node scripts/fabrica/adjuntos.mjs bajar ${numero} --desde ${carpeta}`)
    return 0
  } catch (e) {
    error(`no pude escribir los adjuntos en ${carpeta}: ${e.message}`)
    return 1
  }
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────
const USO = 'uso: adjuntos-rama.mjs preparar <N> --carpeta <dir> · adjuntos-rama.mjs traer <N> [--esperar <minutos>]'

export async function principal(argv, { env = process.env, log = console.log, error = console.error, ...inyectado } = {}) {
  const [orden, ...resto] = argv
  const o = { posicionales: [], carpeta: null, esperar: null }
  for (let k = 0; k < resto.length; k++) {
    const a = resto[k]
    if (a === '--carpeta' || a === '--esperar') {
      const v = resto[++k]
      if (!v) { error(`falta el valor de ${a}\n${USO}`); return 2 }
      o[a.slice(2)] = v
    } else if (a.startsWith('--')) { error(`opción desconocida «${a}»\n${USO}`); return 2 }
    else o.posicionales.push(a)
  }
  const numero = o.posicionales[0]
  if (o.posicionales.length !== 1 || !/^\d{1,9}$/.test(numero ?? '')) { error(`número de issue inválido\n${USO}`); return 2 }
  try {
    if (orden === 'preparar') {
      if (!o.carpeta) { error(`preparar necesita --carpeta <dir>\n${USO}`); return 2 }
      return await preparar(numero, { carpeta: path.resolve(o.carpeta), pase: env[PASE_ENV] || null, log, ...inyectado })
    }
    if (orden === 'traer') {
      const esperarMin = o.esperar == null ? ESPERA_MIN : Number(o.esperar)
      if (!(Number.isInteger(esperarMin) && esperarMin >= 0 && esperarMin <= 9)) { error(`--esperar va de 0 a 9 minutos\n${USO}`); return 2 }
      return await traer(numero, { esperarMin, log, error, ...(o.carpeta ? { carpeta: path.resolve(o.carpeta) } : {}), ...inyectado })
    }
  } catch (e) {
    // Un error inesperado nunca trae el pase: descargaPlanA solo lo pone en un encabezado.
    error(`error inesperado: ${e.message}`)
    return 1
  }
  error(USO)
  return 2
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal(process.argv.slice(2)).then((c) => { process.exitCode = c })
}
