// Pruebas del robot de capturas (C5 · DF-038) y de su adaptador de entrada. Node puro, sin red ni navegador:
//   node --test scripts/fabrica/capturas.check.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  analizarMedidas, anchosDeRuta, ARCHIVO_CONFIG, armarComentario, contraste, enmascarar, erroresDeConfig, esPagina, ESQUEMA_REVISOR,
  fondoEfectivo, leerConfigCapturas, MARCA, medirPagina, pedidoRevisor, publicarComentario, revisarAmbiente, revisarConClaude,
  rutasDelCambio, seccionDe, urlDePagina,
} from './capturas.mjs'
import { POR_DEFECTO } from './config.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
// La config del robot (.github/capturas.json) es del proyecto y no viaja en el manifiesto (FB-02 · C4): si falta, el
// robot no está instalado y los casos que la leen se saltan con su motivo; los de config de juguete corren igual.
const HAY_ROBOT = existsSync(join(RAIZ, ...ARCHIVO_CONFIG.split('/')))
const CFG = HAY_ROBOT ? leerConfigCapturas(RAIZ) : null
const CON_ROBOT = HAY_ROBOT ? {} : { skip: `sin ${ARCHIVO_CONFIG}: el robot de capturas no está instalado en este proyecto` }
const ruta = (n) => CFG.rutas.find((r) => r.nombre === n)

// Config de juguete: no depende de las rutas reales del proyecto.
const JUGUETE = {
  servidor: 'http://127.0.0.1:3000', anchos: [{ ancho: 375, alto: 812, nombre: 'celular' }], max_rutas: 2,
  ambiente: { variable_base: 'BASE' }, entrada: { adaptador: 'scripts/x/entrada.mjs', ruta: '/entrar', usuario: 'u1' },
  rutas: [
    { ruta: '/entrar', nombre: 'entrar', sin_sesion: true, archivos: ['app/(publico)/**'] },
    { ruta: '/panel', nombre: 'panel', archivos: ['app/(g)/panel/**', 'components/panel/**'] },
    { ruta: '/otra', nombre: 'otra', archivos: ['app/otra/**'], pendiente: 'falta usuario' },
  ],
  comunes: ['components/ui/**', 'app/globals.css'],
}

test('la config del repo es válida y sus criterios existen', CON_ROBOT, () => {
  assert.deepEqual(erroresDeConfig(CFG), [])
  for (const c of CFG.revisor.criterios)
    assert.ok(seccionDe(readFileSync(join(RAIZ, c.archivo), 'utf8'), c.seccion), `falta «## ${c.seccion}» en ${c.archivo}`)
  assert.ok(CFG.anchos.some((a) => a.ancho === 375) && CFG.anchos.some((a) => a.ancho === 1280), 'celular (375) y computador (1280)')
})

test('erroresDeConfig rechaza un servidor que no es local y un adaptador con «..»', () => {
  const e = erroresDeConfig({ ...JUGUETE, servidor: 'https://algo.example.com', entrada: { ...JUGUETE.entrada, adaptador: 'scripts/../x.mjs' } })
  assert.ok(e.some((x) => x.startsWith('servidor')))
  assert.ok(e.some((x) => x.startsWith('entrada.adaptador')))
  assert.ok(erroresDeConfig({ ...JUGUETE, rutas: [JUGUETE.rutas[1], JUGUETE.rutas[1]] }).some((x) => /repetido/.test(x)))
  assert.ok(erroresDeConfig({ ...JUGUETE, rutas: [{ ruta: '/x/[id]', nombre: 'x', archivos: ['a'] }] }).some((x) => /segmentos/.test(x)))
  // `anchos` de una ruta: solo anchos que existen en la lista general, y no vacía
  assert.ok(erroresDeConfig({ ...JUGUETE, rutas: [{ ...JUGUETE.rutas[1], anchos: [1280] }] }).some((x) => /rutas\[0\]\.anchos/.test(x)))
  assert.ok(erroresDeConfig({ ...JUGUETE, rutas: [{ ...JUGUETE.rutas[1], anchos: [] }] }).some((x) => /rutas\[0\]\.anchos/.test(x)))
  assert.deepEqual(erroresDeConfig({ ...JUGUETE, rutas: [{ ...JUGUETE.rutas[1], anchos: [375] }] }), [])
})

test('anchosDeRuta: una ruta con «anchos» se fotografía solo en esos; sin «anchos», en todos', () => {
  const cfg = { ...JUGUETE, anchos: [{ ancho: 375, alto: 812, nombre: 'celular' }, { ancho: 1280, alto: 800, nombre: 'computador' }],
    rutas: [{ ...JUGUETE.rutas[1], anchos: [1280] }, JUGUETE.rutas[0]] }
  const plan = rutasDelCambio(['components/ui/button.tsx', 'app/(x)/nueva/page.tsx'], { ...cfg, max_rutas: 5 })
  const anchos = Object.fromEntries(plan.rutas.map((r) => [r.ruta, anchosDeRuta(r, cfg).map((a) => a.ancho)]))
  assert.deepEqual(anchos, { '/panel': [1280], '/entrar': [375, 1280], '/nueva': [375, 1280] })
})

test('la consola de la Ejecutiva se fotografía solo a 1280 px; la entrada y el Tasador también a 375 (DF-054)', CON_ROBOT, () => {
  assert.deepEqual(ruta('consola').anchos, [1280])
  assert.equal(ruta('entrada').anchos, undefined)
  assert.equal(ruta('tasaciones').anchos, undefined)
})

test('urlDePagina quita grupos, rutas paralelas y el comodín opcional', () => {
  assert.equal(urlDePagina('app/(g)/panel/page.tsx'), '/panel')
  assert.equal(urlDePagina('app/page.tsx'), '/')
  assert.equal(urlDePagina('app/(publico)/entrar/[[...entrar]]/page.tsx'), '/entrar')
  assert.equal(urlDePagina('app/casos/[id]/fotos/page.tsx'), '/casos/[id]/fotos')
  assert.ok(esPagina('app/x/page.tsx') && !esPagina('app/api/x/page.tsx') && !esPagina('app/x/layout.tsx'))
})

test('rutasDelCambio: archivos propios, comunes, pendientes, páginas nuevas y tope', () => {
  const plan = (a) => rutasDelCambio(a, JUGUETE)
  assert.deepEqual(plan(['components/panel/tabla.tsx']).rutas.map((r) => r.ruta), ['/panel'])
  assert.deepEqual(plan(['docs/x.md', 'app/api/y/route.ts']).rutas, [], 'sin pantallas no hay fotos')
  // un archivo común fotografía todas las rutas sin pendiente
  assert.deepEqual(plan(['components/ui/button.tsx']).rutas.map((r) => r.ruta), ['/entrar', '/panel'])
  assert.equal(plan(['components/ui/button.tsx']).rutas[0].sin_sesion, true)
  // pendiente: se informa, no se fotografía; un común solo no lo hace aparecer
  const p = plan(['app/otra/page.tsx'])
  assert.deepEqual(p.rutas, [])
  assert.deepEqual(p.pendientes.map((x) => [x.ruta, x.motivo]), [['/otra', 'falta usuario']])
  assert.deepEqual(plan(['components/ui/button.tsx']).pendientes, [])
  // páginas que la config no cubre
  const n = plan(['app/(x)/nueva/page.tsx', 'app/casos/[id]/page.tsx'])
  assert.deepEqual(n.rutas.map((r) => [r.ruta, r.nombre, r.deducida]), [['/nueva', 'nueva', true]])
  assert.deepEqual(n.sinEjemplo, [{ archivo: 'app/casos/[id]/page.tsx', url: '/casos/[id]' }])
  // tope de rutas
  const t = plan(['components/ui/a.tsx', 'app/tres/page.tsx'])
  assert.equal(t.rutas.length, 2)
  assert.deepEqual(t.recortadas, ['/tres'])
  // rutas de Windows
  assert.deepEqual(plan(['components\\panel\\x.tsx']).rutas.map((r) => r.ruta), ['/panel'])
})

test('rutasDelCambio con la config del repo: el propio robot fotografía la entrada y la consola', CON_ROBOT, () => {
  const plan = rutasDelCambio(['scripts/fabrica/capturas.mjs', '.github/workflows/capturas.yml'], CFG)
  assert.deepEqual(plan.rutas.map((r) => r.nombre), CFG.rutas.filter((r) => !r.pendiente).map((r) => r.nombre))
  assert.ok(ruta('entrada').sin_sesion)
})

test('revisarAmbiente: solo la base de pruebas, nunca la de producción', CON_ROBOT, () => {
  const { base_pruebas: pruebas, base_produccion: prod } = POR_DEFECTO.plataformas.datos
  const v = CFG.ambiente.variable_base
  assert.equal(revisarAmbiente({ [v]: pruebas }, CFG, POR_DEFECTO), null)
  assert.match(revisarAmbiente({ [v]: prod }, CFG, POR_DEFECTO), /producción/)
  assert.match(revisarAmbiente({ [v]: 'appOtraCualquiera' }, CFG, POR_DEFECTO), /no es la base de pruebas/)
  assert.match(revisarAmbiente({}, CFG, POR_DEFECTO), /falta/)
})

test('contraste WCAG y fondo efectivo', () => {
  assert.equal(Math.round(contraste([0, 0, 0], [255, 255, 255])), 21)
  assert.ok(contraste([7, 88, 153], [255, 255, 255]) > 4.5, 'el azul de marca sobre blanco pasa')
  assert.ok(contraste([245, 162, 19], [255, 255, 255]) < 3, 'el naranja de marca sobre blanco no sirve para texto')
  assert.deepEqual(fondoEfectivo([]), [255, 255, 255])
  assert.deepEqual(fondoEfectivo([[0, 0, 0, 0.5]]), [128, 128, 128])
  assert.deepEqual(fondoEfectivo([[255, 0, 0, 1], [0, 0, 255, 1]]), [255, 0, 0], 'manda el más cercano opaco')
})

const el = (x) => ({
  desc: 'div', texto: 'Hola', conTexto: true, interactivo: false, deshabilitado: false, x: 10, y: 10, w: 100, h: 20,
  sw: 100, cw: 100, sh: 20, ch: 20, ox: 'visible', oy: 'visible', to: 'clip', clamp: 'none', enLinea: false,
  enScrollX: false, color: [0, 0, 0, 1], fondos: [], fondoImagen: false, px: 14, peso: 400, tapadoPor: null, ...x,
})
const medidas = (elementos, ancho = 375) => ({ ancho, alto: 812, anchoPagina: ancho, altoPagina: 900, elementos })
const tipos = (hs) => hs.map((h) => `${h.severidad}:${h.tipo}`)

test('analizarMedidas: tapado y fuera de pantalla son altas', () => {
  const h = analizarMedidas(medidas([
    el({ desc: 'button', interactivo: true, w: 120, h: 44, tapadoPor: 'div.fixed' }),
    el({ desc: 'button', interactivo: true, x: 300, w: 120, h: 44 }),
    el({ desc: 'button', interactivo: true, x: 300, w: 120, h: 44, enScrollX: true }),
    el({ desc: 'button', interactivo: true, deshabilitado: true, w: 120, h: 44, tapadoPor: 'div' }),
  ]))
  assert.deepEqual(tipos(h), ['alta:tapado', 'alta:fuera'])
  assert.match(h[0].detalle, /tapado por div\.fixed/)
})

test('analizarMedidas: texto cortado sin «…» es media; con «…» o en línea no cuenta', () => {
  const h = analizarMedidas(medidas([
    el({ sw: 180, cw: 100, ox: 'hidden' }),
    el({ sw: 180, cw: 100, ox: 'hidden', to: 'ellipsis' }),
    el({ sw: 180, cw: 0, ox: 'hidden', enLinea: true }),
    el({ sh: 60, ch: 20, oy: 'hidden' }),
    el({ sh: 60, ch: 20, oy: 'hidden', clamp: '2' }),
  ]))
  assert.deepEqual(tipos(h), ['media:cortado'])
  assert.match(h[0].detalle, /\(2\)/)
})

test('analizarMedidas: toques chicos solo a ancho de celular; página más ancha que la pantalla', () => {
  const chico = el({ desc: 'button', interactivo: true, w: 32, h: 32 })
  assert.deepEqual(tipos(analizarMedidas(medidas([chico]))), ['media:toque'])
  assert.deepEqual(tipos(analizarMedidas(medidas([chico], 1280))), [])
  assert.deepEqual(tipos(analizarMedidas({ ...medidas([]), anchoPagina: 500 })), ['media:desborde'])
})

test('analizarMedidas: poco contraste, salvo deshabilitado o sobre imagen; texto grande con umbral 3', () => {
  const gris = [170, 170, 170, 1]
  assert.deepEqual(tipos(analizarMedidas(medidas([el({ color: gris })]))), ['media:contraste'])
  assert.deepEqual(tipos(analizarMedidas(medidas([el({ color: gris, deshabilitado: true }), el({ color: gris, fondoImagen: true })]))), [])
  const medio = [120, 120, 120, 1] // ~4.4 sobre blanco
  assert.deepEqual(tipos(analizarMedidas(medidas([el({ color: medio })]))), ['media:contraste'])
  assert.deepEqual(tipos(analizarMedidas(medidas([el({ color: medio, px: 24 })]))), [])
})

test('enmascarar oculta correos y números largos y acorta', () => {
  assert.equal(enmascarar('Escribe a ana.perez@correo.cl hoy'), 'Escribe a «correo» hoy')
  assert.equal(enmascarar('RUT 12.345.678-9'), 'RUT «número»')
  assert.equal(enmascarar('x'.repeat(60), 10).length, 10)
  const h = analizarMedidas(medidas([el({ sw: 180, cw: 100, ox: 'hidden', texto: 'Cliente 98765432' })]))
  assert.ok(!/98765432/.test(h[0].detalle))
})

test('medirPagina se puede pasar a la página (función autónoma)', () => {
  const fuente = medirPagina.toString()
  assert.doesNotThrow(() => new Function(`return (${fuente})`))
  for (const afuera of ['analizarMedidas', 'enmascarar', 'contraste', 'CFG', 'require(', 'import('])
    assert.ok(!fuente.includes(afuera), `medirPagina no debe usar ${afuera}`)
})

// Página de juguete para medirPagina: cajas en coordenadas de página, pintadas en el orden de la lista (la última
// queda arriba). Lo justo que la función usa del DOM; nada de navegador.
function paginaDeJuguete(cajas, { ancho = 375, alto = 812 } = {}) {
  const win = { innerWidth: ancho, innerHeight: alto, scrollX: 0, scrollY: 0 }
  win.scrollTo = (x, y) => { win.scrollX = x; win.scrollY = y }
  const body = { tagName: 'BODY', parentElement: null }
  const els = []
  const nuevo = (c) => {
    const el = {
      tagName: (c.tag ?? 'div').toUpperCase(), className: c.clase ?? '', parentElement: c.padre ?? body,
      childNodes: c.texto ? [{ nodeType: 3, textContent: c.texto }] : [], estilo: c.estilo ?? {},
      getAttribute: () => null,
      matches: () => c.tag === 'button',
      closest: () => null,
      contains(o) { for (let p = o; p; p = p.parentElement) if (p === el) return true; return false },
      getBoundingClientRect: () => {
        const left = c.x - win.scrollX
        const top = c.y - win.scrollY
        return { left, top, right: left + c.w, bottom: top + c.h, width: c.w, height: c.h }
      },
      caja: c,
    }
    els.push(el)
    return el
  }
  const porNombre = {}
  for (const c of cajas) porNombre[c.nombre] = nuevo({ ...c, padre: c.padre ? porNombre[c.padre] : body })
  const documento = {
    body: { querySelectorAll: () => els },
    documentElement: { scrollWidth: ancho, scrollHeight: alto },
    createElement: () => ({ getContext: () => ({ clearRect() {}, fillRect() {}, getImageData: () => ({ data: [0, 0, 0, 255] }) }) }),
    elementFromPoint(vx, vy) {
      const px = vx + win.scrollX
      const py = vy + win.scrollY
      const dentro = (el) => {
        const c = el.caja
        if (px < c.x || px > c.x + c.w || py < c.y || py > c.y + c.h) return false
        // Lo que un ancestro con scroll recorta no recibe el punto.
        for (let p = el.parentElement; p && p !== body; p = p.parentElement) {
          const q = p.caja
          if ((p.estilo.overflowY ?? 'visible') !== 'visible' && (py < q.y || py > q.y + q.h)) return false
        }
        return true
      }
      return [...els].reverse().find(dentro) ?? null
    },
  }
  return { win, documento, porNombre }
}

function medirEnJuguete(pagina) {
  const antes = { window: globalThis.window, document: globalThis.document, location: globalThis.location, gcs: globalThis.getComputedStyle }
  Object.assign(globalThis, {
    window: pagina.win, document: pagina.documento, location: { pathname: '/consola' },
    getComputedStyle: (el) => ({
      overflowX: el.estilo?.overflowX ?? 'visible', overflowY: el.estilo?.overflowY ?? 'visible', visibility: 'visible',
      display: 'block', opacity: '1', textOverflow: 'clip', webkitLineClamp: 'none', color: '#000',
      backgroundColor: 'transparent', backgroundImage: 'none', fontSize: '14px', fontWeight: '400',
    }),
  })
  try { return medirPagina(500) } finally {
    globalThis.window = antes.window
    globalThis.document = antes.document
    globalThis.location = antes.location
    globalThis.getComputedStyle = antes.gcs
  }
}

test('medirPagina: una fila a medio ver en una lista con scroll no queda «tapada» por lo que sigue abajo (PR #194)', () => {
  const pagina = paginaDeJuguete([
    { nombre: 'lista', x: 0, y: 100, w: 375, h: 400, estilo: { overflowX: 'auto', overflowY: 'auto' } },
    { nombre: 'fila-entera', padre: 'lista', tag: 'button', clase: 'fila', texto: 'VP-1', x: 0, y: 380, w: 375, h: 80 },
    { nombre: 'fila-a-medias', padre: 'lista', tag: 'button', clase: 'fila', texto: 'VP-2', x: 0, y: 460, w: 375, h: 120 },
    { nombre: 'paginacion', tag: 'div', clase: 'paginacion', texto: 'Página 1 de 3', x: 0, y: 500, w: 375, h: 48 },
  ])
  const m = medirEnJuguete(pagina)
  const filas = m.elementos.filter((e) => e.interactivo)
  assert.equal(filas.length, 2)
  for (const f of filas) assert.equal(f.tapadoPor, null, `${f.texto} no debe salir tapada`)
  assert.deepEqual(analizarMedidas(m).filter((h) => h.tipo === 'tapado'), [])
})

test('medirPagina: un botón tapado de verdad sigue saliendo tapado', () => {
  const pagina = paginaDeJuguete([
    { nombre: 'boton', tag: 'button', clase: 'anterior', texto: 'Anterior', x: 10, y: 700, w: 120, h: 44 },
    { nombre: 'aviso', tag: 'div', clase: 'fixed', texto: 'DEV', x: 0, y: 690, w: 200, h: 60 },
  ])
  const m = medirEnJuguete(pagina)
  const boton = m.elementos.find((e) => e.interactivo)
  assert.match(boton.tapadoPor ?? '', /div\.fixed/)
  assert.equal(analizarMedidas(m).filter((h) => h.tipo === 'tapado').length, 1)
})

test('seccionDe corta un «## título» hasta el siguiente', () => {
  const md = '# T\n\n## Uno\na\nb\n\n## Dos\nc\n'
  assert.equal(seccionDe(md, 'Uno'), '## Uno\na\nb')
  assert.equal(seccionDe(md, 'Dos'), '## Dos\nc')
  assert.equal(seccionDe(md, 'Tres'), null)
})

const capt = { id: 'panel-375', ruta: '/panel', ancho: 375, etiqueta: 'celular', jpg: 'QUJD', hallazgos: [{ severidad: 'media', detalle: 'x' }] }

test('pedidoRevisor: criterios en el sistema, fotos en base64 y salida JSON con esquema', () => {
  const b = pedidoRevisor({ modelo: 'm', criterios: ['## Capturas\nmira'], capturas: [capt] })
  assert.equal(b.model, 'm')
  assert.match(b.system, /## Capturas/)
  const [texto, imagen, cierre] = b.messages[0].content
  assert.match(texto.text, /«panel-375».*\/panel a 375 px/)
  assert.deepEqual(imagen, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } })
  assert.match(cierre.text, /JSON/)
  assert.deepEqual(b.output_config.format, { type: 'json_schema', schema: ESQUEMA_REVISOR })
  assert.equal(ESQUEMA_REVISOR.additionalProperties, false)
  assert.ok(!('temperature' in b) && !('thinking' in b))
})

const respuesta = (status, cuerpo) => async () => ({ ok: status < 300, status, json: async () => cuerpo })

test('revisarConClaude: lee el JSON y nunca lanza', async () => {
  const pedidos = []
  const ok = await revisarConClaude({ clave: 'k', cuerpo: { a: 1 }, fetch: async (url, o) => { pedidos.push([url, o]); return respuesta(200, { model: 'm', stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"veredicto":"cambios","hallazgos":[]}' }] })() } })
  assert.deepEqual(ok, { veredicto: 'cambios', hallazgos: [], modelo: 'm' })
  assert.equal(pedidos[0][1].headers['x-api-key'], 'k')
  assert.ok(pedidos[0][1].headers['anthropic-version'])
  assert.match((await revisarConClaude({ clave: 'k', cuerpo: {}, fetch: respuesta(529, {}) })).error, /529/)
  assert.match((await revisarConClaude({ clave: 'k', cuerpo: {}, fetch: respuesta(200, { stop_reason: 'refusal', content: [] }) })).error, /declinó/)
  assert.match((await revisarConClaude({ clave: 'k', cuerpo: {}, fetch: respuesta(200, { content: [{ type: 'text', text: 'hola' }] }) })).error, /JSON/)
  assert.match((await revisarConClaude({ clave: 'k', cuerpo: {}, fetch: async () => { throw new Error('x') } })).error, /red/)
})

test('armarComentario: marca, tabla por ancho, revisor y lo que no se fotografió', () => {
  const md = armarComentario({
    anchos: [{ ancho: 375, nombre: 'celular' }, { ancho: 1280, nombre: 'computador' }], commit: 'abcdef1234', enlace: 'https://x/runs/1',
    capturas: [{ ...capt, hallazgos: [{ severidad: 'alta', detalle: 'tapado' }] }, { id: 'panel-1280', ruta: '/panel', ancho: 1280, hallazgos: [] }],
    revisor: { veredicto: 'cambios', hallazgos: [{ severidad: 'media', captura: 'panel-375', detalle: 'd', sugerencia: 's' }] },
    pendientes: [{ ruta: '/otra', motivo: 'falta usuario' }], sinEjemplo: [{ archivo: 'app/c/[id]/page.tsx', url: '/c/[id]' }], recortadas: [],
  })
  assert.ok(md.startsWith(MARCA))
  assert.match(md, /\| `\/panel` \| \*\*1 alta\*\* \| sin hallazgos \|/)
  assert.match(md, /abcdef1/)
  assert.match(md, /veredicto \*\*cambios\*\*/)
  assert.match(md, /`\/otra` no se fotografió: falta usuario/)
  assert.match(md, /`\/c\/\[id\]`/)
  assert.doesNotMatch(md, /«—»/, 'con todas las fotos no hace falta la nota')
  const solo1280 = armarComentario({
    anchos: [{ ancho: 375, nombre: 'celular' }, { ancho: 1280, nombre: 'computador' }],
    capturas: [{ id: 'panel-1280', ruta: '/panel', ancho: 1280, hallazgos: [] }],
  })
  assert.match(solo1280, /\| `\/panel` \| — \| sin hallazgos \|/)
  assert.match(solo1280, /«—»: esa pantalla no se fotografía en ese ancho/)
  assert.match(armarComentario({ error: 'sin Chrome', capturas: [] }), /no pudo terminar: sin Chrome/)
})

test('publicarComentario: actualiza el del bot y crea uno si no hay', async () => {
  const llamadas = []
  const falso = (comentarios) => async (url, o = {}) => { llamadas.push([o.method ?? 'GET', url]); return { ok: true, status: 200, json: async () => comentarios } }
  const base = { cuerpo: 'x', pr: 7, repo: 'a/b', token: 't', api: 'https://api' }
  assert.equal(await publicarComentario({ ...base, fetch: falso([{ id: 5, body: `${MARCA} viejo`, user: { type: 'Bot' } }]) }), 'actualizado')
  assert.deepEqual(llamadas.at(-1), ['PATCH', 'https://api/repos/a/b/issues/comments/5'])
  assert.equal(await publicarComentario({ ...base, fetch: falso([{ id: 6, body: `${MARCA} citado por una persona`, user: { type: 'User' } }]) }), 'creado')
  assert.deepEqual(llamadas.at(-1), ['POST', 'https://api/repos/a/b/issues/7/comments'])
  await assert.rejects(publicarComentario({ ...base, repo: 'mal repo', fetch: falso([]) }), /repo/)
})

// ── adaptador de entrada ────────────────────────────────────────────────────────────────────────
test('adaptador de entrada: solo claves de desarrollo, pide el pase sin exponer la clave', CON_ROBOT, async () => {
  const ad = await import(new URL(`../../${CFG.entrada.adaptador}`, import.meta.url).href)
  for (const k of ['LISTO', 'SESION_ABIERTA', 'crearPase', 'guionDeEntrada']) assert.ok(ad[k], `el adaptador exporta ${k}`)
  const v = ad.VARIABLE_CLAVE
  assert.match(ad.revisarClave('sk_live_abc'), /producción/)
  assert.match(ad.revisarClave(''), /falta/)
  assert.equal(ad.revisarClave('sk_test_abc123'), null)
  let pedido
  const pase = await ad.crearPase({ env: { [v]: 'sk_test_abc123' }, usuario: 'user_x1', fetch: async (url, o) => { pedido = [url, o]; return respuesta(200, { token: 'pase1' })() } })
  assert.equal(pase, 'pase1')
  assert.equal(pedido[1].headers.Authorization, 'Bearer sk_test_abc123')
  assert.deepEqual(JSON.parse(pedido[1].body), { user_id: 'user_x1', expires_in_seconds: 600 })
  let llamo = false
  await assert.rejects(ad.crearPase({ env: { [v]: 'sk_live_abc' }, usuario: 'user_x1', fetch: async () => { llamo = true } }), /producción/)
  assert.equal(llamo, false, 'con clave de producción no llama a nada')
  await assert.rejects(ad.crearPase({ env: { [v]: 'sk_test_abc123' }, usuario: 'user_x1', fetch: respuesta(401, {}) }), (e) => /401/.test(e.message) && !e.message.includes('sk_test'))
  assert.ok(ad.guionDeEntrada('a"b').includes(JSON.stringify('a"b')), 'el pase va escapado')
})

// ── workflow ────────────────────────────────────────────────────────────────────────────────────
test('el workflow corre solo en PR del mismo repo, sin pull_request_target y con acciones por SHA', CON_ROBOT, () => {
  const y = readFileSync(join(RAIZ, '.github/workflows/capturas.yml'), 'utf8')
  assert.ok(!/pull_request_target/.test(y))
  assert.match(y, /head\.repo\.full_name == github\.repository/)
  for (const l of y.split('\n').filter((x) => /^\s*(- )?uses:/.test(x))) assert.match(l, /@[0-9a-f]{40}\b/, l.trim())
  assert.match(y, /plataformas\.datos\.base_pruebas/, 'la base sale de la config, no escrita a mano')
  for (const a of CFG.comunes.filter((x) => /capturas|entrada-/.test(x))) assert.ok(y.includes(a), `el filtro de rutas incluye ${a}`)
})
