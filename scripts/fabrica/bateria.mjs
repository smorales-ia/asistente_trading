#!/usr/bin/env node
// Batería ciega del brain (ADR-011 · ADR-012 · AA1). Node puro, sin dependencias; nunca escribe en el repo.
//
//   node scripts/fabrica/bateria.mjs preguntas                                         id + texto de cada pregunta (JSON)
//   node scripts/fabrica/bateria.mjs calificar --respuestas <archivo> --salida <archivo> [--fecha AAAA-MM-DD]
//   Opciones: --bateria <archivo> (por defecto docs/brain/pruebas/bateria-ciega.json) · --modelo <nombre>
//
// El reanudador, en el barrido completo, toma `preguntas`, lanza una vez por pregunta al agente
// `respondedor-ciego` (Haiku, solo Read/Grep/Glob, parte de CLAUDE.md) con SOLO el texto de la pregunta, y
// guarda sus respuestas FUERA del repo como [{ "id": "BC-01", "respuesta": "<texto completo>" }, …]. Este
// script califica (claves + fuente citada; los archivos leídos salen de la línea «LEÍDOS: n» de la respuesta)
// y deja el puntaje en --salida (también fuera del repo). El bibliotecario lo copia a
// `.fabrica/metricas/bateria-AAAA-MM-DD.json` por el carril registro y lo resume en `salud` del libro mayor.
// Código de salida: 0 = calificado · 1 = error · 2 = uso incorrecto.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
export const BATERIA = path.join(RAIZ, 'docs', 'brain', 'pruebas', 'bateria-ciega.json')
const AMBITOS = ['factory', 'proyecto']

class ErrorUso extends Error {}

/** Sin tildes, sin mayúsculas y con «/» en las rutas: así se comparan claves y fuentes. */
export const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\\/g, '/')

/** Archivos leídos que declara el respondedor en su última línea «LEÍDOS: n» (null si no la trae). */
export function leidos(respuesta) {
  const m = [...String(respuesta ?? '').matchAll(/LE[IÍ]DOS:\s*(\d+)/gi)].pop()
  return m ? Number(m[1]) : null
}

/** Califica una pregunta: pasa si trae TODAS las claves y cita al menos una fuente esperada. */
export function calificarUna(p, respuesta) {
  const ambito = AMBITOS.includes(p.ambito) ? p.ambito : 'proyecto'
  if (respuesta == null || !String(respuesta).trim())
    return { id: p.id, ambito, pasa: false, claves_faltan: [...(p.claves ?? [])], fuente_ok: false, leidos: null, motivo: 'sin respuesta' }
  const r = normalizar(respuesta)
  const claves_faltan = (p.claves ?? []).filter((c) => !r.includes(normalizar(c)))
  const fuente_ok = (p.fuente_esperada ?? []).some((f) => r.includes(normalizar(f)))
  const pasa = claves_faltan.length === 0 && fuente_ok
  return { id: p.id, ambito, pasa, claves_faltan, fuente_ok, leidos: leidos(respuesta),
    ...(pasa ? {} : { motivo: [claves_faltan.length ? `faltan claves: ${claves_faltan.join(', ')}` : null, fuente_ok ? null : 'no cita una fuente esperada'].filter(Boolean).join(' · ') }) }
}

const redondear = (x) => Math.round(x * 1000) / 1000

/** Puntaje total y por ámbito. `respuestas`: [{ id, respuesta }]. */
export function calificar(bateria, respuestas, { fecha, modelo } = {}) {
  const porId = new Map((respuestas ?? []).map((r) => [String(r?.id), r?.respuesta]))
  const preguntas = (bateria.preguntas ?? []).map((p) => calificarUna(p, porId.get(p.id)))
  const umbralGeneral = bateria.umbral_aprobado ?? 0.85
  const resumen = (lista, umbral) => {
    const aprobadas = lista.filter((x) => x.pasa).length
    const puntaje = lista.length ? redondear(aprobadas / lista.length) : null
    return { total: lista.length, aprobadas, puntaje, umbral, aprobado: puntaje === null || puntaje >= umbral }
  }
  const por_ambito = Object.fromEntries(AMBITOS.map((a) => [a, resumen(preguntas.filter((x) => x.ambito === a), bateria.umbral_por_ambito?.[a] ?? umbralGeneral)]))
  const general = resumen(preguntas, umbralGeneral)
  const conLeidos = preguntas.map((x) => x.leidos).filter((n) => Number.isFinite(n))
  return {
    fecha, modelo: modelo ?? bateria.modelo_que_responde ?? null, version_bateria: bateria.version ?? null,
    total: general.total, aprobadas: general.aprobadas, puntaje: general.puntaje, umbral: umbralGeneral,
    aprobado: general.aprobado && AMBITOS.every((a) => por_ambito[a].aprobado), por_ambito,
    leidos_promedio: conLeidos.length ? redondear(conLeidos.reduce((s, n) => s + n, 0) / conLeidos.length) : null,
    sin_respuesta: preguntas.filter((x) => x.motivo === 'sin respuesta').map((x) => x.id),
    ignoradas: [...porId.keys()].filter((id) => !(bateria.preguntas ?? []).some((p) => p.id === id)),
    preguntas,
  }
}

function leerJson(archivo, que) {
  try { return JSON.parse(fs.readFileSync(archivo, 'utf8').replace(/^﻿/, '')) } catch (err) {
    throw new Error(`no pude leer ${que} «${archivo}»: ${err.message}`)
  }
}

export function principal(argv) {
  const args = [...argv]
  const op = { bateria: BATERIA, respuestas: null, salida: null, fecha: null, modelo: null }
  for (let i = 0; i < args.length; i++) {
    const nombre = args[i]
    const clave = { '--bateria': 'bateria', '--respuestas': 'respuestas', '--salida': 'salida', '--fecha': 'fecha', '--modelo': 'modelo' }[nombre]
    if (!clave) continue
    if (!args[i + 1]) throw new ErrorUso(`${nombre} necesita un valor`)
    op[clave] = args[i + 1]
    args.splice(i, 2); i--
  }
  const [sub, ...resto] = args
  if (resto.length) throw new ErrorUso(`argumentos de más: ${resto.join(' ')}`)
  const bateria = leerJson(op.bateria, 'la batería')
  if (sub === 'preguntas') {
    return { codigo: 0, salida: JSON.stringify((bateria.preguntas ?? []).map((p) => ({ id: p.id, pregunta: p.pregunta })), null, 2) }
  }
  if (sub !== 'calificar') throw new ErrorUso('subcomando desconocido. Usa: preguntas · calificar --respuestas <archivo> --salida <archivo> [--fecha AAAA-MM-DD] [--modelo <nombre>]')
  if (!op.respuestas || !op.salida) throw new ErrorUso('«calificar» necesita --respuestas y --salida')
  const fecha = op.fecha ?? new Date().toISOString().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new ErrorUso('--fecha debe ser AAAA-MM-DD')
  const respuestas = leerJson(op.respuestas, 'las respuestas')
  if (!Array.isArray(respuestas)) throw new Error('las respuestas deben ser una lista [{ id, respuesta }]')
  const r = calificar(bateria, respuestas, { fecha, modelo: op.modelo })
  fs.writeFileSync(op.salida, `${JSON.stringify(r, null, 2)}\n`)
  const ambitos = AMBITOS.map((a) => `${a} ${r.por_ambito[a].aprobadas}/${r.por_ambito[a].total}`).join(' · ')
  return { codigo: 0, salida: `${r.aprobado ? 'APROBADA' : 'BAJO EL UMBRAL'} · ${r.aprobadas}/${r.total} (${r.puntaje}) · ${ambitos} · en ${op.salida}` }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) {
  try {
    const { codigo, salida } = principal(process.argv.slice(2))
    console.log(salida)
    process.exit(codigo)
  } catch (err) {
    if (err instanceof ErrorUso) { console.error(`Uso incorrecto: ${err.message}`); process.exit(2) }
    console.error(`ERROR: ${err.message}`); process.exit(1)
  }
}
