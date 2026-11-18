#!/usr/bin/env node
// Robot de capturas (C5 · ADR-038): fotos de pantalla, a lo ancho de un celular y de un computador, de las rutas
// que toca un PR; medidas automáticas (texto cortado, botones tapados o fuera de pantalla, toques chicos y poco
// contraste) y, si hay clave, la mirada del revisor UI sobre las fotos. Node 22 puro, sin dependencias: habla con
// el Chrome de la máquina por el protocolo de DevTools (CDP) con el WebSocket y el fetch que trae Node.
//
//   node scripts/fabrica/capturas.mjs rutas    --archivos <lista.txt>                 plan en JSON (qué rutas y por qué)
//   node scripts/fabrica/capturas.mjs sacar    --archivos <lista.txt> --salida <dir>  fotos, resultado.json y comentario.md
//   node scripts/fabrica/capturas.mjs comentar --salida <dir> --pr <N>                crea o actualiza el comentario del PR
//
// Lo propio del proyecto (rutas, usuario de prueba, adaptador de entrada, modelo y criterios del revisor) vive en
// .github/capturas.json. Códigos de «sacar»: 0 = listo · 3 = hay hallazgos altos · 1 = el robot falló.
// Nunca corre contra la base de producción: revisarAmbiente() lo impide antes de abrir el navegador.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { configFactory, RAIZ_FACTORY } from './config.mjs'
import { globARegex } from './riesgo.mjs'

export const ARCHIVO_CONFIG = '.github/capturas.json'
export const MARCA = '<!-- capturas-pantalla -->'
const API_CLAUDE = 'https://api.anthropic.com/v1/messages'
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms))
const normalizar = (a) => String(a).trim().replace(/\\/g, '/').replace(/^\.\//, '')

// ── Configuración ───────────────────────────────────────────────────────────────────────────────
/** Errores de forma de .github/capturas.json ([] = válida). */
export function erroresDeConfig(c) {
  const e = []
  if (!c || typeof c !== 'object') return ['la raíz debe ser un objeto JSON']
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(c.servidor ?? '')) e.push('servidor: debe ser local (http://127.0.0.1:<puerto>)')
  if (!Array.isArray(c.anchos) || !c.anchos.length) e.push('anchos: falta la lista')
  else c.anchos.forEach((a, i) => {
    if (!(Number.isInteger(a?.ancho) && a.ancho >= 320 && a.ancho <= 2560)) e.push(`anchos[${i}].ancho: entero entre 320 y 2560`)
    if (!(Number.isInteger(a?.alto) && a.alto >= 480 && a.alto <= 2000)) e.push(`anchos[${i}].alto: entero entre 480 y 2000`)
  })
  if (!Number.isInteger(c.max_rutas) || c.max_rutas < 1 || c.max_rutas > 12) e.push('max_rutas: entero entre 1 y 12')
  if (!c.ambiente?.variable_base) e.push('ambiente.variable_base: falta')
  const ad = c.entrada?.adaptador ?? ''
  if (!/^scripts\/[\w./-]+\.mjs$/.test(ad) || ad.includes('..')) e.push('entrada.adaptador: ruta scripts/….mjs, sin «..»')
  if (!String(c.entrada?.ruta ?? '').startsWith('/')) e.push('entrada.ruta: empieza con «/»')
  if (!c.entrada?.usuario) e.push('entrada.usuario: falta')
  const nombres = new Set()
  if (!Array.isArray(c.rutas) || !c.rutas.length) e.push('rutas: falta la lista')
  else c.rutas.forEach((r, i) => {
    if (!/^\/[^\s[\]]*$/.test(r?.ruta ?? '')) e.push(`rutas[${i}].ruta: empieza con «/», sin espacios ni [segmentos]`)
    if (!/^[a-z0-9-]+$/.test(r?.nombre ?? '')) e.push(`rutas[${i}].nombre: minúsculas, dígitos y guiones`)
    else if (nombres.has(r.nombre)) e.push(`rutas[${i}].nombre: «${r.nombre}» repetido`)
    else nombres.add(r.nombre)
    if (!Array.isArray(r?.archivos) || !r.archivos.length) e.push(`rutas[${i}].archivos: falta la lista`)
    // `anchos` de una ruta: solo esos anchos de la lista general (p. ej. [1280] para una pantalla de computador).
    if (r?.anchos !== undefined) {
      const validos = new Set((c.anchos ?? []).map((a) => a?.ancho))
      if (!Array.isArray(r.anchos) || !r.anchos.length || !r.anchos.every((x) => validos.has(x)))
        e.push(`rutas[${i}].anchos: lista no vacía con anchos de «anchos» (${[...validos].join(', ')})`)
    }
  })
  if (c.comunes !== undefined && !Array.isArray(c.comunes)) e.push('comunes: debe ser una lista')
  if (c.revisor !== undefined) {
    if (!c.revisor.modelo) e.push('revisor.modelo: falta')
    if (!Array.isArray(c.revisor.criterios) || !c.revisor.criterios.every((x) => x?.archivo && x?.seccion)) e.push('revisor.criterios: lista de { archivo, seccion }')
  }
  return e
}

export function leerConfigCapturas(raiz = RAIZ_FACTORY) {
  let c
  try { c = JSON.parse(readFileSync(join(raiz, ARCHIVO_CONFIG), 'utf8').replace(/^\uFEFF/, '')) } catch (err) {
    throw new Error(`${ARCHIVO_CONFIG} ilegible: ${err.message}`)
  }
  const e = erroresDeConfig(c)
  if (e.length) throw new Error(`${ARCHIVO_CONFIG} inválido: ${e.join(' · ')}`)
  return c
}

// ── Qué rutas fotografiar ───────────────────────────────────────────────────────────────────────
/** Una página de la app (no una ruta del servidor). */
export const esPagina = (a) => /^app\/(.+\/)?page\.[jt]sx?$/.test(a) && !a.startsWith('app/api/')

/** URL de una página: sin grupos «(x)», sin rutas paralelas «@x» y sin el comodín opcional «[[...x]]». */
export function urlDePagina(a) {
  const partes = normalizar(a).replace(/^app\//, '').split('/').slice(0, -1)
    .filter((p) => !/^\(.*\)$/.test(p) && !p.startsWith('@') && !/^\[\[\.\.\..+\]\]$/.test(p))
  return `/${partes.join('/')}`
}

const nombreDeUrl = (u) => (u === '/' ? 'inicio' : u.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase())

/**
 * Plan de un cambio: { rutas, pendientes, sinEjemplo, recortadas }.
 * - una ruta de la config entra si el cambio toca alguno de sus `archivos` o alguno de los `comunes`;
 * - una página que ninguna ruta cubre entra sola si su URL no tiene [segmentos]; si los tiene, va a sinEjemplo;
 * - una ruta con `pendiente` no se fotografía: se informa el motivo;
 * - una ruta con `anchos` se fotografía solo en esos anchos (las demás y las deducidas, en todos);
 * - pasado max_rutas, el resto va a recortadas.
 */
export function rutasDelCambio(archivos, cfg) {
  const lista = [...new Set(archivos.map(normalizar).filter(Boolean))]
  const compilar = (ps) => (ps ?? []).map((p) => globARegex(p))
  const toca = (res, a) => res.some((re) => re.test(a))
  const comunesRe = compilar(cfg.comunes)
  const comunes = lista.filter((a) => toca(comunesRe, a))
  const rutas = []
  const pendientes = []
  const cubiertas = new Set()
  for (const r of cfg.rutas) {
    const res = compilar(r.archivos)
    const propios = lista.filter((a) => toca(res, a))
    propios.forEach((a) => cubiertas.add(a))
    const motivos = [...new Set([...propios, ...comunes])]
    if (!motivos.length) continue
    if (r.pendiente) { if (propios.length) pendientes.push({ ruta: r.ruta, nombre: r.nombre, motivo: r.pendiente, archivos: propios }); continue }
    rutas.push({ ruta: r.ruta, nombre: r.nombre, sin_sesion: !!r.sin_sesion, archivos: motivos, ...(r.anchos ? { anchos: r.anchos } : {}) })
  }
  const sinEjemplo = []
  for (const a of lista) {
    if (!esPagina(a) || cubiertas.has(a)) continue
    const url = urlDePagina(a)
    if (/[[\]]/.test(url)) { sinEjemplo.push({ archivo: a, url }); continue }
    const ya = rutas.find((r) => r.ruta === url)
    if (ya) { if (!ya.archivos.includes(a)) ya.archivos.push(a); continue }
    rutas.push({ ruta: url, nombre: nombreDeUrl(url), sin_sesion: false, archivos: [a], deducida: true })
  }
  return { rutas: rutas.slice(0, cfg.max_rutas), pendientes, sinEjemplo, recortadas: rutas.slice(cfg.max_rutas).map((r) => r.ruta) }
}

/** Anchos en que se fotografía una ruta del plan: los suyos si los tiene; si no, todos los de la config. */
export const anchosDeRuta = (r, cfg) => cfg.anchos.filter((a) => !r.anchos || r.anchos.includes(a.ancho))

// ── Ambiente ────────────────────────────────────────────────────────────────────────────────────
/** null si se puede correr; si no, el motivo. Solo la base de pruebas; nunca la de producción. */
export function revisarAmbiente(env, cfg, fc = configFactory()) {
  const variable = cfg.ambiente.variable_base
  const base = env[variable]
  const { base_produccion: prod, base_pruebas: pruebas } = fc.plataformas.datos
  if (!base) return `falta ${variable}`
  if (base === prod) return `${variable} apunta a la base de producción: el robot solo usa la base de pruebas`
  if (base !== pruebas) return `${variable} no es la base de pruebas de la configuración de la factory`
  return null
}

// ── Medidas (se evalúa DENTRO de la página: sin variables de afuera) ─────────────────────────────
export function medirPagina(limite) {
  const W = window.innerWidth
  const H = window.innerHeight
  const lienzo = document.createElement('canvas')
  lienzo.width = 1
  lienzo.height = 1
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })
  // Cualquier color CSS (también oklch) a [r, g, b, a] en sRGB, pintándolo en un píxel.
  const rgba = (css) => {
    if (!css || css === 'transparent') return [0, 0, 0, 0]
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = '#000'
    ctx.fillStyle = css
    ctx.fillRect(0, 0, 1, 1)
    const d = ctx.getImageData(0, 0, 1, 1).data
    return [d[0], d[1], d[2], Math.round((d[3] / 255) * 100) / 100]
  }
  const desc = (el) => {
    const t = el.tagName.toLowerCase()
    const rol = el.getAttribute('role')
    const etiqueta = el.getAttribute('aria-label') || el.getAttribute('title') || ''
    const clases = (typeof el.className === 'string' ? el.className : '').split(/\s+/).filter(Boolean).slice(0, 3).join('.')
    return `${t}${rol ? `[role=${rol}]` : ''}${clases ? `.${clases}` : ''}${etiqueta ? ` «${etiqueta.slice(0, 40)}»` : ''}`
  }
  const propio = (el) => {
    let t = ''
    for (const n of el.childNodes) if (n.nodeType === 3) t += n.textContent
    return t.replace(/\s+/g, ' ').trim()
  }
  const SEL = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=tab], [role=checkbox], [role=radio], [role=switch], [role=menuitem], [role=combobox]'
  const recortado = (el, r) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p)
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
      const q = p.getBoundingClientRect()
      if (r.right <= q.left + 1 || r.left >= q.right - 1 || r.bottom <= q.top + 1 || r.top >= q.bottom - 1) return true
    }
    return false
  }
  // La parte del elemento que de verdad se ve: su caja recortada por cada ancestro que corta lo que sobra (una
  // lista con scroll propio, por ejemplo). En coordenadas de página. Vacía (w o h ≤ 0) si no se ve nada.
  const parteVisible = (el, r) => {
    let izq = r.left
    let der = r.right
    let arr = r.top
    let aba = r.bottom
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p)
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
      const q = p.getBoundingClientRect()
      izq = Math.max(izq, q.left)
      der = Math.min(der, q.right)
      arr = Math.max(arr, q.top)
      aba = Math.min(aba, q.bottom)
    }
    return { x: izq + window.scrollX, y: arr + window.scrollY, w: der - izq, h: aba - arr }
  }
  const enScrollX = (el) => {
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p)
      if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && p.scrollWidth > p.clientWidth + 1) return true
    }
    return false
  }
  const fondos = (el) => {
    const lista = []
    let imagen = false
    for (let p = el; p; p = p.parentElement) {
      const s = getComputedStyle(p)
      if (s.backgroundImage && s.backgroundImage !== 'none') imagen = true
      const c = rgba(s.backgroundColor)
      if (c[3] > 0) { lista.push(c); if (c[3] >= 1) break }
    }
    return { lista, imagen }
  }
  window.scrollTo(0, 0)
  const salida = {
    ancho: W, alto: H, ruta: location.pathname,
    anchoPagina: document.documentElement.scrollWidth, altoPagina: document.documentElement.scrollHeight, elementos: [],
  }
  const interactivos = []
  for (const el of document.body.querySelectorAll('*')) {
    if (salida.elementos.length >= limite) break
    if (el.closest('script, style, noscript, template') || (el.closest('svg') && el.tagName.toLowerCase() !== 'svg')) continue
    const interactivo = el.matches(SEL)
    const texto = propio(el)
    if (!interactivo && !texto) continue
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) continue
    const s = getComputedStyle(el)
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) < 0.05) continue
    if (el.closest('[aria-hidden="true"], [inert], [hidden]')) continue
    if (recortado(el, r)) continue
    const f = texto ? fondos(el) : { lista: [], imagen: false }
    const e = {
      desc: desc(el), texto: (texto || el.getAttribute('aria-label') || '').slice(0, 80), conTexto: !!texto,
      interactivo, deshabilitado: !!el.closest('[disabled], [aria-disabled="true"]'),
      x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height,
      sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight,
      ox: s.overflowX, oy: s.overflowY, to: s.textOverflow, clamp: String(s.webkitLineClamp || 'none'),
      enLinea: s.display === 'inline', enScrollX: enScrollX(el),
      color: rgba(s.color), fondos: f.lista, fondoImagen: f.imagen,
      px: parseFloat(s.fontSize) || 16, peso: Number(s.fontWeight) || 400, tapadoPor: null,
    }
    salida.elementos.push(e)
    if (interactivo) interactivos.push([e, el, parteVisible(el, r)])
  }
  // Botón tapado: el punto central de la parte que se ve, llevado al medio de la pantalla, ¿lo recibe él?
  // Con el centro de la caja entera, una fila a medio ver al fondo de una lista con scroll propio «quedaba
  // tapada» por lo que sigue debajo de la lista (la paginación de /consola, PR #194).
  for (const [e, el, v] of interactivos) {
    if (e.deshabilitado) continue
    if (v.w < 2 || v.h < 2) continue
    const cx = v.x + v.w / 2
    const cy = v.y + v.h / 2
    if (cx < 0 || cx > W) continue
    window.scrollTo(0, Math.max(0, cy - H / 2))
    const yv = cy - window.scrollY
    if (yv < 0 || yv > H) continue
    const arriba = document.elementFromPoint(cx - window.scrollX, yv)
    if (arriba && arriba !== el && !el.contains(arriba) && !arriba.contains(el)) e.tapadoPor = desc(arriba)
  }
  window.scrollTo(0, 0)
  return salida
}

// ── Contraste (WCAG 2) ──────────────────────────────────────────────────────────────────────────
const canal = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
export const luminancia = ([r, g, b]) => 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b)
export function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}
/** Pinta `arriba` (con su alfa) sobre `abajo` (opaco). */
export const mezclar = (arriba, abajo) => [0, 1, 2].map((i) => Math.round(arriba[i] * arriba[3] + abajo[i] * (1 - arriba[3])))
/** Fondo efectivo: la lista va del elemento hacia afuera; se pinta desde el último sobre blanco. */
export function fondoEfectivo(lista) {
  let f = [255, 255, 255]
  for (const c of [...lista].reverse()) f = mezclar(c, f)
  return f
}

// ── De medidas a hallazgos ──────────────────────────────────────────────────────────────────────
/** Oculta lo que podría ser un dato personal en un texto mostrado (correos y números largos) y lo acorta. */
export function enmascarar(t, largo = 40) {
  const s = String(t ?? '').replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '«correo»').replace(/\+?\d[\d .\-kK]{5,}\d/g, '«número»').trim()
  return s.length > largo ? `${s.slice(0, largo - 1)}…` : s
}
const nombrar = (e) => (e.texto ? `${e.desc.split(' «')[0]} «${enmascarar(e.texto)}»` : e.desc)

/**
 * Hallazgos de una captura: [{ severidad, tipo, detalle }]. Severidades de RO-139: acción tapada o fuera de
 * pantalla = alta; texto cortado, página más ancha que la pantalla, toque < 44 px y poco contraste = media.
 */
export function analizarMedidas(m, { max_ejemplos = 3 } = {}) {
  const h = []
  const els = m.elementos ?? []
  if (m.anchoPagina > m.ancho + 1) h.push({ severidad: 'media', tipo: 'desborde', detalle: `La página mide ${m.anchoPagina} px de ancho en una pantalla de ${m.ancho} px: se mueve de lado.` })
  for (const e of els.filter((x) => x.interactivo && !x.deshabilitado && x.tapadoPor))
    h.push({ severidad: 'alta', tipo: 'tapado', detalle: `${nombrar(e)} está tapado por ${e.tapadoPor}.` })
  const fuera = (e) => !e.enScrollX && (e.x + e.w > m.ancho + 1 || e.x < -1)
  for (const e of els.filter((x) => x.interactivo && !x.deshabilitado && fuera(x)))
    h.push({ severidad: 'alta', tipo: 'fuera', detalle: `${nombrar(e)} queda fuera de la pantalla (de ${Math.round(e.x)} a ${Math.round(e.x + e.w)} px).` })
  const grupo = (tipo, lista, texto) => {
    if (!lista.length) return
    const ej = lista.slice(0, max_ejemplos).map(nombrar).join(' · ')
    h.push({ severidad: 'media', tipo, detalle: `${texto} (${lista.length}): ${ej}${lista.length > max_ejemplos ? ' · …' : ''}` })
  }
  grupo('texto-fuera', els.filter((x) => !x.interactivo && x.conTexto && fuera(x)), 'Texto que queda fuera de la pantalla')
  const cortadoX = (e) => e.conTexto && !e.enLinea && e.cw > 0 && e.sw > e.cw + 1 && ['hidden', 'clip'].includes(e.ox) && e.to !== 'ellipsis'
  const cortadoY = (e) => e.conTexto && !e.enLinea && e.ch > 0 && e.sh > e.ch + 2 && ['hidden', 'clip'].includes(e.oy) && e.clamp === 'none'
  grupo('cortado', els.filter((x) => cortadoX(x) || cortadoY(x)), 'Texto cortado sin «…»')
  if (m.ancho < 768)
    grupo('toque', els.filter((x) => x.interactivo && !x.deshabilitado && !x.enLinea && (x.w < 44 || x.h < 44)), 'Blancos de toque menores a 44 px')
  const bajo = (e) => {
    if (!e.conTexto || e.deshabilitado || e.fondoImagen || !e.color) return false
    const fondo = fondoEfectivo(e.fondos ?? [])
    const color = e.color[3] < 1 ? mezclar(e.color, fondo) : e.color
    const grande = e.px >= 24 || (e.px >= 18.66 && e.peso >= 700)
    return contraste(color, fondo) < (grande ? 3 : 4.5)
  }
  grupo('contraste', els.filter(bajo), 'Texto con poco contraste con su fondo (WCAG AA)')
  return h
}

// ── Revisor UI (Claude) ─────────────────────────────────────────────────────────────────────────
/** Tramo «## <titulo>…» de un markdown, hasta el siguiente «## ». null si no está. */
export function seccionDe(texto, titulo) {
  const l = String(texto).split(/\r?\n/)
  const i = l.findIndex((x) => /^##\s/.test(x) && x.replace(/^##\s+/, '').startsWith(titulo))
  if (i < 0) return null
  let j = i + 1
  while (j < l.length && !/^##\s/.test(l[j])) j++
  return l.slice(i, j).join('\n').trim()
}

export const ESQUEMA_REVISOR = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: ['veredicto', 'hallazgos'],
  properties: {
    veredicto: { type: 'string', enum: ['aprobado', 'cambios', 'bloqueante'] },
    hallazgos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['severidad', 'captura', 'detalle', 'sugerencia'],
        properties: {
          severidad: { type: 'string', enum: ['alta', 'media', 'baja'] },
          captura: { type: 'string' },
          detalle: { type: 'string' },
          sugerencia: { type: 'string' },
        },
      },
    },
  },
})

/** Cuerpo del pedido a la API: las fotos de la pantalla visible, con sus medidas al lado. */
export function pedidoRevisor({ modelo, criterios, capturas }) {
  const system = [
    'Eres el revisor UI de la factory. Miras capturas reales de pantallas de un PR, tomadas con datos de prueba,',
    'a lo ancho de un celular y de un computador. Respondes en español, en frases cortas, sin exponer datos de',
    'personas que aparezcan en las fotos. Solo informas lo que se ve en las fotos; no inventas código.',
    '',
    ...criterios,
  ].join('\n')
  const content = []
  for (const c of capturas) {
    const medidas = c.hallazgos.length ? c.hallazgos.map((x) => `- ${x.severidad}: ${x.detalle}`).join('\n') : '- sin hallazgos'
    content.push({ type: 'text', text: `Captura «${c.id}» · ${c.ruta} a ${c.ancho} px (${c.etiqueta}). Medidas automáticas:\n${medidas}` })
    content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: c.jpg } })
  }
  content.push({ type: 'text', text: 'Revisa las capturas con los criterios del sistema. Confirma o descarta cada medida automática y suma lo que solo se ve en la foto. En «captura» va el id de la captura. Responde solo con el JSON pedido.' })
  return {
    model: modelo,
    max_tokens: 8000,
    system,
    messages: [{ role: 'user', content }],
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: ESQUEMA_REVISOR } },
    fallbacks: 'default',
  }
}

/** { veredicto, hallazgos } o { error }. Nunca lanza: si el revisor no puede mirar, el robot sigue. */
export async function revisarConClaude({ clave, cuerpo, fetch = globalThis.fetch }) {
  let r
  try {
    r = await fetch(API_CLAUDE, {
      method: 'POST',
      headers: {
        'content-type': 'application/json', 'x-api-key': clave,
        'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01',
      },
      body: JSON.stringify(cuerpo),
    })
  } catch { return { error: 'no pude hablar con la API de Claude (red)' } }
  if (!r.ok) return { error: `la API de Claude respondió HTTP ${r.status}` }
  const m = await r.json().catch(() => null)
  if (!m) return { error: 'la API de Claude respondió algo que no es JSON' }
  if (m.stop_reason === 'refusal') return { error: 'el revisor declinó mirar estas capturas' }
  if (m.stop_reason === 'max_tokens') return { error: 'la respuesta del revisor quedó cortada' }
  const texto = (m.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('')
  try {
    const j = JSON.parse(texto)
    if (!['aprobado', 'cambios', 'bloqueante'].includes(j.veredicto) || !Array.isArray(j.hallazgos)) throw new Error('forma')
    return { veredicto: j.veredicto, hallazgos: j.hallazgos, modelo: m.model }
  } catch { return { error: 'la respuesta del revisor no trae el JSON esperado' } }
}

// ── Comentario del PR ───────────────────────────────────────────────────────────────────────────
const conteo = (hs) => {
  if (!hs.length) return 'sin hallazgos'
  const a = hs.filter((x) => x.severidad === 'alta').length
  const m = hs.length - a
  return [a ? `**${a} alta${a > 1 ? 's' : ''}**` : '', m ? `${m} media${m > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')
}

/** Markdown del comentario (lleva la MARCA para actualizarlo en vez de duplicarlo). */
export function armarComentario(res) {
  const L = [MARCA, '### Capturas de pantalla (celular y computador)', '']
  L.push(`Robot de capturas (ADR-038) sobre el código de este PR, con datos de **pruebas**${res.commit ? ` · commit \`${res.commit.slice(0, 7)}\`` : ''}.${res.enlace ? ` Las fotos están en el [artefacto «capturas» del run](${res.enlace}).` : ''}`)
  L.push('')
  if (res.error) L.push(`> El robot no pudo terminar: ${res.error}`, '')
  const anchos = res.anchos ?? []
  if (res.capturas?.length) {
    L.push(`| Ruta | ${anchos.map((a) => `${a.ancho} px (${a.nombre})`).join(' | ')} |`, `|---|${anchos.map(() => '---').join('|')}|`)
    for (const r of [...new Set(res.capturas.map((c) => c.ruta))]) {
      const celdas = anchos.map((a) => {
        const c = res.capturas.find((x) => x.ruta === r && x.ancho === a.ancho)
        return !c ? '—' : c.error ? `no se pudo: ${c.error}` : conteo(c.hallazgos)
      })
      L.push(`| \`${r}\` | ${celdas.join(' | ')} |`)
    }
    L.push('')
    if (res.capturas.length < new Set(res.capturas.map((c) => c.ruta)).size * anchos.length)
      L.push('«—»: esa pantalla no se fotografía en ese ancho (`anchos` de la ruta en `.github/capturas.json`).', '')
    const con = res.capturas.filter((c) => c.hallazgos?.length)
    if (con.length) {
      L.push('<details><summary>Medidas automáticas</summary>', '')
      for (const c of con) {
        L.push(`**${c.id}** (\`${c.ruta}\` a ${c.ancho} px)`)
        for (const x of c.hallazgos) L.push(`- ${x.severidad}: ${x.detalle}`)
        L.push('')
      }
      L.push('</details>', '')
    }
  } else if (!res.error) L.push('Este cambio no toca pantallas que el robot sepa fotografiar.', '')
  if (res.revisor) {
    if (res.revisor.error) L.push(`**Revisor UI:** no pudo mirar las fotos (${res.revisor.error}).`, '')
    else {
      L.push(`**Revisor UI** (mira las fotos): veredicto **${res.revisor.veredicto}**.`)
      for (const x of res.revisor.hallazgos) L.push(`- ${x.severidad} · ${x.captura}: ${x.detalle}${x.sugerencia ? ` → ${x.sugerencia}` : ''}`)
      L.push('')
    }
  }
  const notas = [
    ...(res.pendientes ?? []).map((p) => `\`${p.ruta}\` no se fotografió: ${p.motivo}.`),
    ...(res.sinEjemplo ?? []).map((s) => `\`${s.url}\` (${s.archivo}) no se fotografió: falta una ruta de ejemplo en \`.github/capturas.json\`.`),
    ...((res.recortadas ?? []).length ? [`Quedaron fuera por el tope de rutas: ${res.recortadas.map((r) => `\`${r}\``).join(', ')}.`] : []),
  ]
  if (notas.length) L.push(...notas.map((n) => `- ${n}`), '')
  L.push('<sub>Las medidas son automáticas: confírmalas en la foto. No es un check requerido; no frena el merge.</sub>')
  return L.join('\n')
}

/** Crea o actualiza el comentario del PR (el que lleva la MARCA y escribió un bot). */
export async function publicarComentario({ cuerpo, pr, repo, token, api = 'https://api.github.com', fetch = globalThis.fetch }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('repo inválido')
  if (!/^\d+$/.test(String(pr))) throw new Error('número de PR inválido')
  const h = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' }
  let previo = null
  for (let pagina = 1; pagina <= 10 && !previo; pagina++) {
    const r = await fetch(`${api}/repos/${repo}/issues/${pr}/comments?per_page=100&page=${pagina}`, { headers: h })
    if (!r.ok) throw new Error(`GitHub no dio los comentarios (HTTP ${r.status})`)
    const lista = await r.json()
    previo = lista.find((c) => String(c.body ?? '').includes(MARCA) && c.user?.type === 'Bot') ?? null
    if (lista.length < 100) break
  }
  const url = previo ? `${api}/repos/${repo}/issues/comments/${previo.id}` : `${api}/repos/${repo}/issues/${pr}/comments`
  const r = await fetch(url, { method: previo ? 'PATCH' : 'POST', headers: h, body: JSON.stringify({ body: cuerpo }) })
  if (!r.ok) throw new Error(`GitHub no guardó el comentario (HTTP ${r.status})`)
  return previo ? 'actualizado' : 'creado'
}

// ── Navegador (CDP) ─────────────────────────────────────────────────────────────────────────────
export function buscarChrome({ env = process.env, existe = existsSync } = {}) {
  const candidatos = [env.CHROME_BIN, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium',
    '/usr/bin/chromium-browser', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']
  return candidatos.find((c) => c && existe(c)) ?? null
}

export const argumentosChrome = (perfil) => ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--lang=es-CL',
  '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, 'about:blank']

class Cdp {
  constructor(url) { this.url = url; this.n = 0; this.pend = new Map(); this.esperas = [] }
  abrir() {
    return new Promise((ok, mal) => {
      this.ws = new WebSocket(this.url)
      this.ws.addEventListener('open', () => ok())
      this.ws.addEventListener('error', () => mal(new Error('no pude conectar con Chrome')))
      this.ws.addEventListener('message', (ev) => this.recibir(JSON.parse(String(ev.data))))
    })
  }
  recibir(m) {
    if (m.id && this.pend.has(m.id)) {
      const { ok, mal, t } = this.pend.get(m.id)
      clearTimeout(t)
      this.pend.delete(m.id)
      if (m.error) mal(new Error(`Chrome: ${m.error.message}`)); else ok(m.result)
    } else if (m.method) {
      for (const w of [...this.esperas]) if (w.metodo === m.method && w.sesion === m.sessionId) { this.esperas.splice(this.esperas.indexOf(w), 1); w.ok(m.params) }
    }
  }
  enviar(method, params = {}, sessionId, ms = 60000) {
    const id = ++this.n
    return new Promise((ok, mal) => {
      const t = setTimeout(() => { this.pend.delete(id); mal(new Error(`Chrome no respondió a ${method}`)) }, ms)
      this.pend.set(id, { ok, mal, t })
      this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
    })
  }
  esperar(metodo, sesion, ms) {
    return new Promise((ok, mal) => {
      const w = { metodo, sesion, ok }
      this.esperas.push(w)
      setTimeout(() => { const i = this.esperas.indexOf(w); if (i >= 0) { this.esperas.splice(i, 1); mal(new Error(`sin ${metodo}`)) } }, ms)
    })
  }
  cerrar() { try { this.ws?.close() } catch { /* ya cerrado */ } }
}

async function abrirChrome(binario) {
  const perfil = mkdtempSync(join(tmpdir(), 'capturas-'))
  const proc = spawn(binario, argumentosChrome(perfil), { stdio: 'ignore' })
  const archivo = join(perfil, 'DevToolsActivePort')
  for (let i = 0; i < 100 && !existsSync(archivo); i++) await espera(200)
  if (!existsSync(archivo)) { proc.kill('SIGKILL'); throw new Error('Chrome no abrió su puerto de DevTools') }
  await espera(100)
  const [puerto, camino] = readFileSync(archivo, 'utf8').split(/\r?\n/)
  const cdp = new Cdp(`ws://127.0.0.1:${puerto.trim()}${camino.trim()}`)
  await cdp.abrir()
  const cerrar = () => { cdp.cerrar(); proc.kill('SIGKILL'); try { rmSync(perfil, { recursive: true, force: true }) } catch { /* lo borra el runner */ } }
  return { cdp, cerrar }
}

async function pestana(cdp) {
  const { targetId } = await cdp.enviar('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await cdp.enviar('Target.attachToTarget', { targetId, flatten: true })
  const s = (m, p, ms) => cdp.enviar(m, p, sessionId, ms)
  await s('Page.enable')
  await s('Runtime.enable')
  const evaluar = async (expression, awaitPromise = false) => {
    const r = await s('Runtime.evaluate', { expression, returnByValue: true, awaitPromise })
    if (r.exceptionDetails) throw new Error(`error en la página: ${String(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).split('\n')[0].slice(0, 160)}`)
    return r.result?.value
  }
  const navegar = async (url) => {
    const carga = cdp.esperar('Page.loadEventFired', sessionId, 45000).catch(() => null)
    const r = await s('Page.navigate', { url })
    if (r.errorText) throw new Error(`no cargó (${r.errorText})`)
    await carga
    for (let i = 0; i < 40; i++) { if (await evaluar('document.readyState === "complete"').catch(() => false)) break; await espera(250) }
    await evaluar('document.fonts ? document.fonts.ready.then(() => true) : true', true).catch(() => null)
    await espera(1500) // hidratación y datos que llegan después de la carga
  }
  const hasta = async (expr, ms) => {
    for (let t = 0; t < ms; t += 250) { if (await evaluar(expr).catch(() => false)) return true; await espera(250) }
    return false
  }
  return { s, evaluar, navegar, hasta }
}

// ── sacar ───────────────────────────────────────────────────────────────────────────────────────
async function sacar({ archivos, salida, env = process.env, raiz = RAIZ_FACTORY }) {
  const cfg = leerConfigCapturas(raiz)
  const plan = rutasDelCambio(archivos, cfg)
  const res = {
    anchos: cfg.anchos, capturas: [], pendientes: plan.pendientes, sinEjemplo: plan.sinEjemplo, recortadas: plan.recortadas,
    commit: env.CAPTURAS_COMMIT || '', enlace: env.GITHUB_RUN_ID && env.GITHUB_REPOSITORY
      ? `${env.GITHUB_SERVER_URL || 'https://github.com'}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}` : '',
  }
  mkdirSync(salida, { recursive: true })
  const terminar = (codigo) => {
    const limpio = { ...res, capturas: res.capturas.map(({ jpg, ...c }) => c) }
    writeFileSync(join(salida, 'resultado.json'), `${JSON.stringify(limpio, null, 2)}\n`)
    writeFileSync(join(salida, 'comentario.md'), `${armarComentario(limpio)}\n`)
    return codigo
  }
  if (!plan.rutas.length) return terminar(0)
  const malAmbiente = revisarAmbiente(env, cfg)
  if (malAmbiente) { res.error = malAmbiente; return terminar(1) }
  const binario = buscarChrome({ env })
  if (!binario) { res.error = 'no encontré Chrome en esta máquina'; return terminar(1) }
  const adaptador = await import(pathToFileURL(join(raiz, cfg.entrada.adaptador)).href)

  const { cdp, cerrar } = await abrirChrome(binario)
  try {
    const p = await pestana(cdp)
    const fotografiar = async (r) => {
      for (const a of anchosDeRuta(r, cfg)) {
        const id = `${r.nombre}-${a.ancho}`
        const c = { id, ruta: r.ruta, ancho: a.ancho, etiqueta: a.nombre, hallazgos: [] }
        res.capturas.push(c)
        try {
          await p.s('Emulation.setDeviceMetricsOverride', { width: a.ancho, height: a.alto, deviceScaleFactor: 1, mobile: a.ancho < 768 })
          await p.s('Emulation.setTouchEmulationEnabled', { enabled: a.ancho < 768, maxTouchPoints: 5 })
          await p.navegar(`${cfg.servidor}${r.ruta}`)
          const final = await p.evaluar('location.pathname')
          if (!r.sin_sesion && final.startsWith(cfg.entrada.ruta)) throw new Error('la sesión no quedó abierta (volvió a la entrada)')
          const m = await p.evaluar(`(${medirPagina.toString()})(800)`)
          c.final = final
          c.hallazgos = analizarMedidas(m)
          const vista = await p.s('Page.captureScreenshot', { format: 'jpeg', quality: 70 })
          c.jpg = vista.data
          const alto = Math.max(a.alto, Math.min(Math.ceil(m.altoPagina), 8000))
          const completa = await p.s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: a.ancho, height: alto, scale: 1 } })
          writeFileSync(join(salida, `${id}.png`), Buffer.from(completa.data, 'base64'))
        } catch (err) { c.error = err.message }
      }
    }
    for (const r of plan.rutas.filter((x) => x.sin_sesion)) await fotografiar(r)
    const conSesion = plan.rutas.filter((x) => !x.sin_sesion)
    if (conSesion.length) {
      const pase = await adaptador.crearPase({ env, usuario: cfg.entrada.usuario })
      await p.navegar(`${cfg.servidor}${cfg.entrada.ruta}`)
      if (!(await p.hasta(adaptador.LISTO, 30000))) throw new Error('la página de entrada no cargó la librería de autenticación')
      const estado = await p.evaluar(adaptador.guionDeEntrada(pase), true)
      if (estado !== 'ok') throw new Error(`la entrada con el pase no terminó (${estado})`)
      if (!(await p.hasta(adaptador.SESION_ABIERTA, 15000))) throw new Error('no quedó una sesión abierta')
      for (const r of conSesion) await fotografiar(r)
    }
  } catch (err) {
    res.error = err.message
  } finally { cerrar() }

  const listas = res.capturas.filter((c) => c.jpg)
  if (cfg.revisor && env.ANTHROPIC_API_KEY && listas.length) {
    const criterios = cfg.revisor.criterios.map((x) => {
      try { return seccionDe(readFileSync(join(raiz, x.archivo), 'utf8'), x.seccion) } catch { return null }
    }).filter(Boolean)
    res.revisor = await revisarConClaude({ clave: env.ANTHROPIC_API_KEY, cuerpo: pedidoRevisor({ modelo: cfg.revisor.modelo, criterios, capturas: listas }) })
  }
  if (res.error || res.capturas.some((c) => c.error)) return terminar(1)
  const altas = res.capturas.some((c) => c.hallazgos.some((x) => x.severidad === 'alta')) || res.revisor?.veredicto === 'bloqueante'
  return terminar(altas ? 3 : 0)
}

// ── Línea de comandos ───────────────────────────────────────────────────────────────────────────
const leerLista = (ruta) => readFileSync(ruta, 'utf8').split(/\r?\n/).map(normalizar).filter(Boolean)

export async function principal(argv, { env = process.env, escribir = (t) => process.stdout.write(t), error = (t) => process.stderr.write(t) } = {}) {
  const [orden, ...resto] = argv
  const o = {}
  for (let i = 0; i < resto.length; i += 2) {
    const k = resto[i]
    if (!['--archivos', '--salida', '--pr'].includes(k) || resto[i + 1] === undefined) { error(`opción inválida «${k}»\n`); return 2 }
    o[k.slice(2)] = resto[i + 1]
  }
  try {
    if (orden === 'rutas' && o.archivos) {
      const plan = rutasDelCambio(leerLista(o.archivos), leerConfigCapturas())
      escribir(`${JSON.stringify(plan, null, 2)}\n`)
      return 0
    }
    if (orden === 'sacar' && o.archivos && o.salida) return await sacar({ archivos: leerLista(o.archivos), salida: resolve(o.salida), env })
    if (orden === 'comentar' && o.salida && o.pr) {
      const ruta = join(resolve(o.salida), 'comentario.md')
      if (!existsSync(ruta)) { escribir('sin comentario que publicar\n'); return 0 }
      const r = await publicarComentario({ cuerpo: readFileSync(ruta, 'utf8'), pr: o.pr, repo: env.GITHUB_REPOSITORY, token: env.GITHUB_TOKEN, api: env.GITHUB_API_URL || undefined })
      escribir(`comentario ${r}\n`)
      return 0
    }
  } catch (err) { error(`${err.message}\n`); return 1 }
  error('Uso: capturas.mjs rutas --archivos <lista> · sacar --archivos <lista> --salida <dir> · comentar --salida <dir> --pr <N>\n')
  return 2
}

const esPrincipal = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (esPrincipal) process.exitCode = await principal(process.argv.slice(2))
