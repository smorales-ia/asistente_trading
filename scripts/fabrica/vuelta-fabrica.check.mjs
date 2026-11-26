// INT-1 de la tanda B (#919): lo que se aprende vuelve a la fábrica. Runner de Node, sin dependencias ni red:
//   node --test scripts/fabrica/vuelta-fabrica.check.mjs
//
// Arma con `armar` (proyecto-minimo.mjs) tres proyectos mínimos desde este repo, en carpetas temporales que se borran al
// terminar el proceso: «fábrica» (config tal como la deja `armar`, es_fabrica true), «uno» y «dos» (es_fabrica false,
// repos acme/uno y acme/dos). Recorre con ellas el camino de una lección: captura versión 3 → pedido del buzón → carril
// registro y firma `enviada` → recolección de los dos buzones → una propuesta de FA con los dos orígenes → respuesta,
// subida de versión y firmas cerradas → parte diario. Los pasos que son del bibliotecario y no de un script (escribir
// el buzón y pasar la firma a `enviada`, escribir `respuestas.json`, llevarlo a cada proyecto) los hace la prueba a mano.
// Datos inventados; `fetch` simulado y un pase inventado: nunca sale a la red.
//
// Dentro del proyecto mínimo (FABRICA_PROYECTO_MINIMO=1) esta prueba no registra ningún caso: no arma proyectos mínimos
// anidados y no suma omitidas (misma regla que proyecto-minimo.check.mjs).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const ESTE = fileURLToPath(import.meta.url)
const DENTRO = process.env.FABRICA_PROYECTO_MINIMO === '1'

// En una copia de la fábrica (factory.config.json con proyecto.es_fabrica false) estas pruebas de integración no
// aplican: arman la fábrica desde la carpeta propia, y eso solo se puede en el repo de la fábrica.
const ES_COPIA = (() => {
  try {
    return JSON.parse(readFileSync(join(RAIZ, 'factory.config.json'), 'utf8').replace(/^\uFEFF/, '')).proyecto?.es_fabrica === false
  } catch {
    return false
  }
})()
const MOTIVO_COPIA = 'copia de la fábrica (es_fabrica false): la integración corre en el repo de la fábrica'

const FIRMA_FA = 'factory/ejemplo-vuelta'
const FIRMA_FICHA = 'nube/ejemplo-vuelta'
const FIRMA_FUGA = 'factory/ejemplo-fuga'
const ALCANCE_FICHA = 'plataforma:hosting-web'
const PASE = 'pase-de-prueba'
const FECHA_RESPUESTA = '2026-12-15'
// Un token de GitHub armado por partes: nunca literal en el archivo.
const TOKEN = ['gh', 'p_', 'Ab1Cd2Ef3Gh4'.repeat(3)].join('')

const leerJson = (ruta) => JSON.parse(readFileSync(ruta, 'utf8').replace(/^﻿/, ''))
const leerTexto = (ruta) => readFileSync(ruta, 'utf8')
const escribir = (raiz, rel, texto) => {
  mkdirSync(dirname(join(raiz, rel)), { recursive: true })
  writeFileSync(join(raiz, rel), texto)
}
const escribirJson = (raiz, rel, valor) => escribir(raiz, rel, `${JSON.stringify(valor, null, 2)}\n`)
const recorrer = (dir, base = dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === '.git') return []
  const abs = join(dir, e.name)
  return e.isDirectory() ? recorrer(abs, base) : [abs.slice(base.length + 1)]
})

if (ES_COPIA && !DENTRO) test('vuelta de lo aprendido a la fábrica', { skip: MOTIVO_COPIA }, () => {})
if (!DENTRO && !ES_COPIA) {
  const M = {
    armar: (await import('./proyecto-minimo.mjs')).armar,
    config: await import('./config.mjs'),
    buzon: await import('./buzon.mjs'),
    seguro: await import('./buzon-seguro.mjs'),
    recoger: await import('./recoger.mjs'),
    entradas: await import('./entradas.mjs'),
    respuestas: await import('./respuestas-fabrica.mjs'),
    carril: await import('./carril-registro.mjs'),
    senales: await import('./recolectar-senales.mjs'),
    parte: await import('./parte-diario.mjs'),
  }
  const { BUZON } = M.buzon
  const { REGISTRO } = M.carril
  const ENTRADAS = M.entradas.ENTRADAS
  const REGISTRO_REL = '.fabrica/aprendizajes/registro.json'
  const RESPUESTAS_REL = '.fabrica/brain/respuestas.json'

  /** Corre `fn` recogiendo lo que imprime con console.log y console.error: { codigo, salida }. */
  async function capturar(fn) {
    const lineas = []
    const { log, error } = console
    console.log = (...a) => lineas.push(a.join(' '))
    console.error = (...a) => lineas.push(a.join(' '))
    try { return { codigo: await fn(), salida: lineas.join('\n') } } finally { console.log = log; console.error = error }
  }

  /** `fetch` simulado: 200 con el texto del buzón del repo pedido, 404 para cualquier otra URL. */
  function servidor(buzones) {
    const llamadas = []
    const fetch = async (url) => {
      llamadas.push(String(url))
      for (const [repo, texto] of Object.entries(buzones))
        if (String(url).startsWith(`https://api.github.com/repos/${repo}/contents/`)) return { status: 200, ok: true, text: async () => texto }
      return { status: 404, ok: false, text: async () => '' }
    }
    return { fetch, llamadas }
  }

  const firmaLibro = (alcance, escalon, tarea) => ({
    destino_actual: null, alias: [], escalon, critica: false, guarda: null, alcance,
    ocurrencias: [{ issue: tarea, fecha: '2026-12-01', fuga: false, agente: 'constructor' }], fugas: 0, ultima_cita: '2026-12-01',
  })
  const libroCon = (firmas) => ({
    _descripcion: 'libro mayor de ejemplo (inventado)', version: 1, actualizado: '2026-12-01',
    barrido: { ultimo: '2026-12-01', ultimo_completo: '2026-12-01', version_fabrica: '1.0.0' },
    tareas_procesadas: [], firmas, lapidas: {},
  })

  const memo = (fn) => { let p = null; return () => (p ??= fn()) }

  // ── Etapa 0 · las tres carpetas ───────────────────────────────────────────────────────────────────
  const carpetas = memo(async () => {
    const armadas = {}
    for (const nombre of ['fabrica', 'uno', 'dos']) {
      const dir = tmpLimpio(`vf-${nombre}-`)
      M.armar({ origen: RAIZ, destino: dir })
      armadas[nombre] = dir
    }
    for (const [nombre, repo] of [['uno', 'acme/uno'], ['dos', 'acme/dos']]) {
      const cfg = leerJson(join(armadas[nombre], 'factory.config.json'))
      cfg.proyecto.es_fabrica = false
      cfg.repo.github = repo
      escribirJson(armadas[nombre], 'factory.config.json', cfg)
      M.config.leerConfig({ raiz: armadas[nombre] }) // lanza si la config quedó inválida
    }
    // La fábrica: un libro mayor sin ninguna de las dos firmas.
    escribirJson(armadas.fabrica, REGISTRO_REL, libroCon({ 'tests/otra-firma': firmaLibro('factory', 'regla', 4000) }))
    return armadas
  })

  // ── Etapa 1 · capturas versión 3 y pedidos del buzón (C1) ─────────────────────────────────────────────
  const TAREAS = { uno: 4242, dos: 4343 }
  const REPOS = { uno: 'acme/uno', dos: 'acme/dos' }
  const item = (n, firma, alcance) => ({
    id: `constructor-0${n}`, tipo: 'leccion', resumen: `Lección de ejemplo ${n}`, sintoma: `Síntoma de ejemplo ${n}`,
    causa_raiz: `Causa de ejemplo ${n}`, prevencion: `Prevención de ejemplo ${n}`, firma, alcance,
    evidencia: [{ ruta: 'scripts/fabrica/uno.mjs', linea: 3 }], destino_sugerido: 'bitacora',
    verificable_con_codigo: false, severidad: 'media', confianza: 'medida',
  })
  const capturaDe = (tarea) => ({
    version: 3, issue: tarea, agente: 'constructor', modelo: 'modelo-de-prueba', fecha: '2026-12-01T10:00:00Z', paso: 'construccion',
    lecturas: { archivos: [], no_encontrado: [] }, items: [item(1, FIRMA_FA, 'factory'), item(2, FIRMA_FICHA, ALCANCE_FICHA)],
  })
  const pedidoDe = (it, tarea, version) => ({
    firma: it.firma, alcance: it.alcance, resumen: it.resumen, sintoma: it.sintoma, causa_raiz: it.causa_raiz,
    prevencion: it.prevencion, evidencia: it.evidencia, tarea, version_fabrica: version,
  })

  const capturas = memo(async () => {
    const dirs = await carpetas()
    const r = {}
    for (const nombre of ['uno', 'dos']) {
      const dir = dirs[nombre]
      const tarea = TAREAS[nombre]
      const captura = capturaDe(tarea)
      escribirJson(dir, `.fabrica/tareas/${tarea}/estado.json`, { id: String(tarea), titulo: 'Tarea inventada', etapa: 'cerrada', vueltas: 1, historial: [] })
      escribirJson(dir, `.fabrica/tareas/${tarea}/aprendizajes/01-constructor.json`, captura)
      const version = leerTexto(join(dir, '.fabrica', 'VERSION')).trim()
      const senales = M.senales.senalesTarea(join(dir, '.fabrica', 'tareas', String(tarea)))
      const config = M.config.leerConfig({ raiz: dir }).config
      r[nombre] = { dir, tarea, captura, senales, version, config, pedidos: captura.items.map((it) => pedidoDe(it, tarea, version)) }
    }
    return r
  })

  // ── Etapa 2 · el envío por el carril registro (C2) ────────────────────────────────────────────────────
  const envios = memo(async () => {
    const c = await capturas()
    const r = {}
    for (const nombre of ['uno', 'dos']) {
      const p = c[nombre]
      const alcances = { [FIRMA_FA]: 'factory', [FIRMA_FICHA]: ALCANCE_FICHA }
      const antes = libroCon(Object.fromEntries(Object.entries(alcances).map(([f, a]) => [f, firmaLibro(a, 'bitacora', p.tarea)])))
      const despues = libroCon(Object.fromEntries(Object.entries(alcances).map(([f, a]) => [f, firmaLibro(a, 'enviada', p.tarea)])))
      const libroAntes = `${JSON.stringify(antes, null, 2)}\n`
      const libroDespues = `${JSON.stringify(despues, null, 2)}\n`
      const buzonTexto = `${JSON.stringify({ version: 1, pedidos: p.pedidos }, null, 2)}\n`
      // Lo que hace el bibliotecario al enviar: escribe el buzón nuevo y pasa las firmas a «enviada».
      escribir(p.dir, BUZON, buzonTexto)
      escribir(p.dir, REGISTRO_REL, libroDespues)
      const textos = (ruta) => (ruta === BUZON ? { antes: null, despues: buzonTexto } : { antes: libroAntes, despues: libroDespues })
      // El carril lo corre la copia del proyecto con su config (sin rutas.fuente: su libro mayor va en su raíz).
      const carpeta = M.config.carpetaDeLaFabrica(p.config)
      const evaluacion = M.carril.evaluarRegistro([{ estado: 'A', ruta: BUZON, agregadas: 20, borradas: 0 }, { estado: 'M', ruta: REGISTRO, agregadas: 2, borradas: 2 }], { textos, carpeta })
      r[nombre] = { buzonTexto, libroAntes, libroDespues, evaluacion, rutaBuzon: join(p.dir, BUZON) }
    }
    return r
  })

  // ── Etapa 3 · la fábrica recoge los dos buzones (C3) ──────────────────────────────────────────────────
  const recoleccion = memo(async () => {
    const dirs = await carpetas()
    const e = await envios()
    const fab = dirs.fabrica
    const proyectos = ['uno', 'dos'].map((n) => ({ repo: REPOS[n], rama: M.config.leerConfig({ raiz: dirs[n] }).config.repo.rama_integracion }))
    const archivoProyectos = join(tmpLimpio('vf-lista-'), 'proyectos.json')
    writeFileSync(archivoProyectos, `${JSON.stringify(proyectos, null, 2)}\n`)
    const carpeta = tmpLimpio('vf-bajada-')
    const entradas = join(fab, ...ENTRADAS.split('/'))
    const buzones = { [REPOS.uno]: e.uno.buzonTexto, [REPOS.dos]: e.dos.buzonTexto }
    const correr = async () => {
      const srv = servidor(buzones)
      const env = { FABRICA_ADJUNTOS_PAT: PASE }
      const bajar = await capturar(() => M.recoger.principal(['bajar', '--proyectos', archivoProyectos, '--carpeta', carpeta], { env, fetch: srv.fetch, cwd: fab }))
      const fundir = await capturar(() => M.recoger.principal(['fundir', '--carpeta', carpeta, '--entradas', entradas], { env, fetch: srv.fetch, cwd: fab }))
      return { bajar, fundir, llamadas: srv.llamadas }
    }
    const primera = await correr()
    const textoEntrada = (n) => leerTexto(join(entradas, `${n}.json`))
    const tras1 = { uno: textoEntrada('uno'), dos: textoEntrada('dos') }
    const segunda = await correr()
    const tras2 = { uno: textoEntrada('uno'), dos: textoEntrada('dos') }
    return { primera, segunda, carpeta, entradas, tras1, tras2, archivoProyectos }
  })

  // ── Etapa 4 · la propuesta de FA y el libro mayor de la fábrica (C4, C7) ──────────────────────────────
  const propuestas = memo(async () => {
    const dirs = await carpetas()
    await recoleccion()
    const fab = dirs.fabrica
    const libroAntes = leerTexto(join(fab, REGISTRO_REL))
    const json = M.entradas.principal(['--json', '--raiz', fab], { cwd: RAIZ })
    const escribirUna = M.entradas.principal(['--escribir', '--raiz', fab], { cwd: RAIZ })
    const libroDespues = leerTexto(join(fab, REGISTRO_REL))
    const escribirDos = M.entradas.principal(['--escribir', '--raiz', fab], { cwd: RAIZ })
    const libroDespuesDos = leerTexto(join(fab, REGISTRO_REL))
    return { json, escribirUna, escribirDos, libroAntes, libroDespues, libroDespuesDos }
  })

  // ── Etapa 5 · la respuesta vuelve con la versión nueva (C5, C6, C7) ───────────────────────────────────
  const aplicar = (dir, ...extra) => M.respuestas.principal(['aplicar', '--raiz', dir, ...extra], { cwd: RAIZ })
  const respuesta = memo(async () => {
    const dirs = await carpetas()
    const e = await envios()
    await propuestas()
    const sinRespuesta = {}
    for (const n of ['uno', 'dos']) {
      sinRespuesta[n] = aplicar(dirs[n], '--escribir')
      sinRespuesta[`${n}Libro`] = leerTexto(join(dirs[n], REGISTRO_REL))
    }
    // Lo que hace el bibliotecario de la fábrica: decide y escribe respuestas.json; lo valida.
    const nuevo = { ...leerJson(join(dirs.fabrica, RESPUESTAS_REL)), respuestas: { [FIRMA_FA]: 'FA-150', [FIRMA_FICHA]: 'ficha:hosting-web' } }
    escribirJson(dirs.fabrica, RESPUESTAS_REL, nuevo)
    const validar = M.respuestas.principal(['validar', '--raiz', dirs.fabrica], { cwd: RAIZ })
    // El viaje con el manifiesto (instalador de la tanda C) lo hace la prueba a mano: copia y sube la versión.
    const versiones = {}
    for (const n of ['uno', 'dos']) {
      escribir(dirs[n], RESPUESTAS_REL, leerTexto(join(dirs.fabrica, RESPUESTAS_REL)))
      const v = leerTexto(join(dirs[n], '.fabrica', 'VERSION')).trim().split('.').map(Number)
      versiones[n] = `${v[0]}.${v[1] + 1}.${v[2]}`
      escribir(dirs[n], '.fabrica/VERSION', `${versiones[n]}\n`)
    }
    const aplicadas = {}
    for (const n of ['uno', 'dos']) {
      aplicadas[n] = { primera: aplicar(dirs[n], '--fecha', FECHA_RESPUESTA, '--escribir') }
      aplicadas[n].libro = leerTexto(join(dirs[n], REGISTRO_REL))
      aplicadas[n].segunda = aplicar(dirs[n], '--fecha', FECHA_RESPUESTA, '--escribir')
      aplicadas[n].libroDos = leerTexto(join(dirs[n], REGISTRO_REL))
      aplicadas[n].antes = e[n].libroDespues
    }
    return { sinRespuesta, validar, versiones, aplicadas }
  })

  // ═════════════════════════════════════ los casos ═════════════════════════════════════════════════════
  test('INT-1 · C1 · la captura con alcance da un pedido que todos los bloques aceptan', async () => {
    const c = await capturas()
    for (const nombre of ['uno', 'dos']) {
      const p = c[nombre]
      assert.deepEqual(M.senales.validarCaptura(p.captura), [], `captura de ${nombre}`)
      assert.deepEqual(p.senales.capturas.invalidas, [], `senalesTarea de ${nombre}: ${JSON.stringify(p.senales.capturas.invalidas)}`)
      const firmas = p.senales.firmas.map((f) => [f.firma, f.alcance]).sort()
      assert.deepEqual(firmas, [[FIRMA_FA, 'factory'], [FIRMA_FICHA, ALCANCE_FICHA]].sort(), `firmas con su alcance en ${nombre}`)
      assert.equal(p.pedidos.length, 2)
      for (const ped of p.pedidos) {
        assert.deepEqual(Object.keys(ped).sort(), [...M.buzon.CLAVES_PEDIDO].sort(), 'nueve claves exactas')
        assert.equal(ped.tarea, p.tarea)
        assert.equal(ped.version_fabrica, p.version)
        assert.equal(M.recoger.validarPedido(ped, { config: p.config }), null, `validarPedido de ${ped.firma} en ${nombre}`)
      }
      assert.deepEqual(M.buzon.validarBuzon({ version: 1, pedidos: p.pedidos }), [], `validarBuzon de ${nombre}`)
      const f = M.seguro.filtrarPedidos(p.pedidos, { config: p.config })
      assert.deepEqual(f.aceptados, p.pedidos, `aceptados de ${nombre}`)
      assert.deepEqual(f.incidentes, [], `incidentes de ${nombre}`)
    }
  })

  test('INT-1 · C2 · el envío entra por el carril registro y la firma enviada no sube', async () => {
    const c = await capturas()
    const e = await envios()
    for (const nombre of ['uno', 'dos']) {
      const x = e[nombre]
      assert.equal(x.evaluacion.ok, true, JSON.stringify(x.evaluacion.motivos))
      assert.deepEqual(x.evaluacion.motivos, [])
      const b = M.buzon.principal(['revisar', '--buzon', x.rutaBuzon], { cwd: c[nombre].dir })
      assert.equal(b.codigo, 0, b.salida)
      const s = M.seguro.principal(['revisar', x.rutaBuzon], { config: c[nombre].config })
      assert.equal(s.codigo, 0, s.salida)
      const libro = JSON.parse(x.libroDespues)
      for (const firma of [FIRMA_FA, FIRMA_FICHA]) {
        assert.equal(libro.firmas[firma].escalon, 'enviada')
        const d = M.senales.decidirFirma(firma, libro.firmas[firma], { hoy: '2026-12-02' })
        assert.equal(d.decision, 'mantener', `${firma}: ${JSON.stringify(d)}`)
        assert.match(d.motivo, /enviada/, `motivo de ${firma}`)
      }
    }
  })

  test('INT-1 · C3 · la fábrica recoge los dos buzones y el carril registro acepta las entradas', async () => {
    const r = await recoleccion()
    assert.equal(r.primera.bajar.codigo, 0, r.primera.bajar.salida)
    assert.equal(r.primera.fundir.codigo, 0, r.primera.fundir.salida)
    assert.equal(r.primera.llamadas.length, 2, r.primera.llamadas.join('\n'))
    for (const url of r.primera.llamadas) assert.ok(url.includes(BUZON), `la URL pide el buzón: ${url}`)
    const c = await capturas()
    for (const nombre of ['uno', 'dos']) {
      const entrada = JSON.parse(r.tras1[nombre])
      assert.equal(entrada.repo, REPOS[nombre])
      assert.deepEqual(entrada.pedidos.map((p) => p.firma).sort(), [FIRMA_FA, FIRMA_FICHA].sort(), 'cada firma una sola vez')
      for (const p of entrada.pedidos) {
        assert.match(p.recogido, /^\d{4}-\d{2}-\d{2}$/)
        const { recogido, ...resto } = p
        assert.deepEqual(resto, c[nombre].pedidos.find((x) => x.firma === p.firma))
      }
      const bajado = leerJson(join(r.carpeta, `${nombre}.json`))
      assert.equal(bajado.repo, REPOS[nombre])
      assert.equal(bajado.pedidos.length, 2)
      const ruta = `${ENTRADAS}/${nombre}.json`
      // el carril de la fábrica de juguete, con su config (el proyecto mínimo no trae rutas.fuente)
      const carpeta = M.config.carpetaDeLaFabrica(M.config.leerConfig({ raiz: (await carpetas()).fabrica }).config)
      const ev = M.carril.evaluarRegistro([{ estado: 'A', ruta, agregadas: 30, borradas: 0 }], { textos: () => ({ antes: null, despues: r.tras1[nombre] }), carpeta })
      assert.equal(ev.ok, true, JSON.stringify(ev.motivos))
    }
    const salida = `${r.primera.bajar.salida}\n${r.primera.fundir.salida}`
    assert.ok(!salida.includes(PASE), 'la salida no trae el pase')
    assert.ok(!/^descartado/m.test(salida), salida)
    // otra vez con los mismos buzones: las entradas quedan igual
    assert.equal(r.segunda.bajar.codigo, 0, r.segunda.bajar.salida)
    assert.equal(r.segunda.fundir.codigo, 0, r.segunda.fundir.salida)
    assert.equal(r.tras2.uno, r.tras1.uno)
    assert.equal(r.tras2.dos, r.tras1.dos)
  })

  test('INT-1 · C4 · la misma firma de dos proyectos es una sola propuesta de FA con los dos orígenes', async () => {
    const p = await propuestas()
    assert.equal(p.json.codigo, 0, p.json.salida)
    const j = JSON.parse(p.json.salida)
    assert.equal(j.aplica, true)
    assert.deepEqual(j.avisos, [])
    assert.equal(j.titulo, 'Aprendizajes de la fábrica')
    const fa = j.propuestas.filter((x) => x.tipo === 'FA nueva')
    assert.equal(fa.length, 1, JSON.stringify(j.propuestas))
    assert.equal(fa[0].firma, FIRMA_FA)
    for (const parte of ['acme/uno', '4242', 'acme/dos', '4343']) assert.ok(fa[0].origen.includes(parte), `el origen nombra ${parte}: ${fa[0].origen}`)
    const lineas = j.cuerpo.split('\n')
    assert.ok(lineas.some((l) => /^\d+\./.test(l) && l.includes(FIRMA_FA)), j.cuerpo)
    assert.ok(!lineas.some((l) => l.startsWith('3.')), j.cuerpo)

    assert.equal(p.escribirUna.codigo, 0, p.escribirUna.salida)
    const libro = JSON.parse(p.libroDespues)
    assert.deepEqual(libro.firmas[FIRMA_FA].proyectos, { 'acme/uno': 1, 'acme/dos': 1 })
    assert.equal(libro.firmas[FIRMA_FA].origen, 'entradas')
    assert.equal(libro.firmas[FIRMA_FA].escalon, 'captura')
    assert.deepEqual(M.carril.revisarRegistro(p.libroAntes, p.libroDespues), [])
    assert.equal(p.escribirDos.codigo, 0, p.escribirDos.salida)
    assert.equal(p.libroDespuesDos, p.libroDespues, 'una segunda pasada deja el archivo byte a byte igual')
  })

  test('INT-1 · C5 · tras subir la versión las dos firmas enviadas quedan cerradas con la FA', async () => {
    const r = await respuesta()
    for (const n of ['uno', 'dos']) {
      const sin = r.sinRespuesta[n]
      assert.equal(sin.codigo, 0, sin.salida)
      assert.deepEqual(JSON.parse(sin.salida).cambios, [], `sin respuesta no cambia nada en ${n}`)
      const libro = JSON.parse(r.sinRespuesta[`${n}Libro`])
      assert.equal(libro.firmas[FIRMA_FA].escalon, 'enviada')
      assert.equal(libro.firmas[FIRMA_FICHA].escalon, 'enviada')
    }
    assert.equal(r.validar.codigo, 0, r.validar.salida)
    for (const n of ['uno', 'dos']) {
      const a = r.aplicadas[n]
      assert.equal(a.primera.codigo, 0, a.primera.salida)
      const libro = JSON.parse(a.libro)
      const f = libro.firmas[FIRMA_FA]
      assert.equal(f.escalon, 'fabrica')
      assert.equal(f.fa, 'FA-150')
      assert.equal(f.destino_actual, 'FA-150')
      assert.equal(f.respondida, FECHA_RESPUESTA)
      assert.equal(f.version_respuesta, r.versiones[n])
      assert.equal(libro.barrido.version_fabrica, r.versiones[n])
      assert.notEqual(r.versiones[n], '1.0.0')
      assert.deepEqual(M.carril.revisarRegistro(a.antes, a.libro), [], `carril registro sobre ${n}`)
      assert.equal(a.segunda.codigo, 0, a.segunda.salida)
      const dos = JSON.parse(a.segunda.salida)
      assert.equal(dos.cambio_version, false)
      assert.deepEqual(dos.cambios, [])
      assert.equal(a.libroDos, a.libro, 'la misma orden otra vez deja el libro byte a byte igual')
    }
  })

  test('INT-1 · C6 · el parte cuenta lo enviado y lo respondido de punta a punta', async () => {
    const e = await envios()
    const r = await respuesta()
    const parteDe = (libroTexto) => {
      const firmas = JSON.parse(libroTexto).firmas
      const salud = M.senales.nuevaSalud([], null, { fecha: '2026-12-16', firmas })
      const texto = M.parte.armarParte({ ahora: new Date('2026-12-16T12:00:00Z'), mencion: 'nadie', hayRegistro: true, dudas: {}, avisos: [], salud })
      return { fabrica: salud.fabrica, texto }
    }
    const antes = parteDe(e.uno.libroDespues)
    assert.deepEqual(antes.fabrica, { enviadas: 2, respondidas: 0, fugas_fa: 0 })
    assert.ok(antes.texto.includes('Lecciones para la fábrica: enviadas **2** · respondidas **0** · fugas de FA **0**.'), antes.texto)
    const despues = parteDe(r.aplicadas.uno.libro)
    assert.deepEqual(despues.fabrica, { enviadas: 0, respondidas: 2, fugas_fa: 0 })
    assert.ok(despues.texto.includes('Lecciones para la fábrica: enviadas **0** · respondidas **2** · fugas de FA **0**.'), despues.texto)
  })

  test('INT-1 · C7 · una lección de plataforma de dos proyectos termina en su ficha', async () => {
    const p = await propuestas()
    const j = JSON.parse(p.json.salida)
    const deLaFirma = j.propuestas.filter((x) => x.firma === FIRMA_FICHA)
    assert.deepEqual(deLaFirma.map((x) => x.tipo), ['ficha'], JSON.stringify(j.propuestas))
    assert.equal(deLaFirma[0].destino, 'plataformas/hosting-web/')
    assert.ok(!j.propuestas.some((x) => x.firma === FIRMA_FICHA && x.tipo === 'FA nueva'))
    const r = await respuesta()
    for (const n of ['uno', 'dos']) {
      const f = JSON.parse(r.aplicadas[n].libro).firmas[FIRMA_FICHA]
      assert.equal(f.escalon, 'fabrica')
      assert.equal(f.ficha, 'hosting-web')
      assert.equal(f.destino_actual, 'ficha:hosting-web')
      assert.equal(Object.hasOwn(f, 'fa'), false, `la ficha de ${n} no trae «fa»`)
    }
  })

  test('INT-1 · C8 · un pedido con forma de clave no pasa en ningún tramo', async () => {
    const dirs = await carpetas()
    const c = await capturas()
    const e = await envios()
    await propuestas()
    const fab = dirs.fabrica
    const conFuga = (nombre) => ({ ...c[nombre].pedidos[0], firma: FIRMA_FUGA, sintoma: `Falló al subir con ${TOKEN} en la cabecera` })
    // (a) el carril registro rechaza el buzón modificado que lo agrega al final
    const pedidos = [...c.uno.pedidos, conFuga('uno')]
    const despues = `${JSON.stringify({ version: 1, pedidos }, null, 2)}\n`
    const ev = M.carril.evaluarRegistro([{ estado: 'M', ruta: BUZON, agregadas: 12, borradas: 0 }], { textos: () => ({ antes: e.uno.buzonTexto, despues }) })
    assert.equal(ev.ok, false)
    const motivo = ev.motivos.find((m) => m.archivo === BUZON && /incidente/.test(m.regla) && /token de GitHub/.test(m.regla) && m.regla.includes(FIRMA_FUGA))
    assert.ok(motivo, JSON.stringify(ev.motivos))
    assert.ok(!JSON.stringify(ev).includes(TOKEN), 'el motivo no repite el token')
    // (b) la fábrica lo descarta al recoger y no llega a ninguna entrada, propuesta ni libro
    const buzones = Object.fromEntries(['uno', 'dos'].map((n) => [REPOS[n], `${JSON.stringify({ version: 1, pedidos: [...c[n].pedidos, conFuga(n)] }, null, 2)}\n`]))
    const srv = servidor(buzones)
    const carpeta = tmpLimpio('vf-bajada-fuga-')
    const archivoLista = (await recoleccion()).archivoProyectos
    const entradas = join(fab, ...ENTRADAS.split('/'))
    const bajar = await capturar(() => M.recoger.principal(['bajar', '--proyectos', archivoLista, '--carpeta', carpeta], { env: { FABRICA_ADJUNTOS_PAT: PASE }, fetch: srv.fetch, cwd: fab }))
    const fundir = await capturar(() => M.recoger.principal(['fundir', '--carpeta', carpeta, '--entradas', entradas], { env: { FABRICA_ADJUNTOS_PAT: PASE }, fetch: srv.fetch, cwd: fab }))
    const json = M.entradas.principal(['--json', '--raiz', fab], { cwd: RAIZ })
    assert.equal(bajar.codigo, 0, bajar.salida)
    assert.equal(fundir.codigo, 0, fundir.salida)
    assert.equal(json.codigo, 0, json.salida)
    for (const n of ['uno', 'dos']) {
      assert.ok(bajar.salida.split('\n').some((l) => l.startsWith('descartado') && l.includes(REPOS[n]) && l.includes(FIRMA_FUGA)), bajar.salida)
      assert.ok(!leerTexto(join(entradas, `${n}.json`)).includes(FIRMA_FUGA), `la entrada de ${n} no trae la firma`)
    }
    const j = JSON.parse(json.salida)
    assert.ok(!JSON.stringify(j.propuestas).includes(FIRMA_FUGA))
    assert.ok(!JSON.stringify(j.es_del_proyecto).includes(FIRMA_FUGA))
    for (const [nombre, texto] of Object.entries({ bajar: bajar.salida, fundir: fundir.salida, json: json.salida }))
      assert.ok(!texto.includes(TOKEN), `la salida de ${nombre} trae el token`)
    for (const rel of recorrer(fab)) assert.ok(!leerTexto(join(fab, rel)).includes(TOKEN), `${rel} trae el token`)
    for (const rel of recorrer(carpeta)) assert.ok(!leerTexto(join(carpeta, rel)).includes(TOKEN), `${rel} trae el token`)
    assert.ok(!leerTexto(join(fab, REGISTRO_REL)).includes(FIRMA_FUGA))
  })

  test('INT-1 · C9 · una copia no recoge ni propone: solo la fábrica', async () => {
    const dirs = await carpetas()
    const e = await envios()
    await propuestas()
    const uno = dirs.uno
    const entradasFab = join(dirs.fabrica, ...ENTRADAS.split('/'))
    for (const rel of recorrer(entradasFab)) escribir(uno, `${ENTRADAS}/${rel}`, leerTexto(join(entradasFab, rel)))
    escribir(uno, REGISTRO_REL, e.uno.libroDespues) // el libro mayor de C2
    const libro = leerTexto(join(uno, REGISTRO_REL))
    let llamadas = 0
    const fetch = async () => { llamadas++; return { status: 200, ok: true, text: async () => '{}' } }
    const carpeta = tmpLimpio('vf-sin-recoger-')
    const lista = join(tmpLimpio('vf-lista-uno-'), 'proyectos.json')
    writeFileSync(lista, `${JSON.stringify([{ repo: REPOS.uno, rama: 'desarrollo' }])}\n`)
    const bajar = await capturar(() => M.recoger.principal(['bajar', '--proyectos', lista, '--carpeta', carpeta], { env: { FABRICA_ADJUNTOS_PAT: PASE }, fetch, cwd: uno }))
    assert.equal(bajar.codigo, 0, bajar.salida)
    assert.equal(llamadas, 0, 'fetch no se llamó')
    assert.deepEqual(readdirSync(carpeta), [], 'la carpeta de destino queda sin archivos')
    const ent = M.entradas.principal(['--escribir', '--json', '--raiz', uno], { cwd: RAIZ })
    assert.equal(ent.codigo, 0, ent.salida)
    const j = JSON.parse(ent.salida)
    assert.equal(j.aplica, false)
    assert.deepEqual(j.propuestas, [])
    assert.equal(leerTexto(join(uno, REGISTRO_REL)), libro, 'el libro mayor de «uno» queda byte a byte igual')
    const fab = M.entradas.principal(['--json', '--raiz', dirs.fabrica], { cwd: RAIZ })
    assert.equal(JSON.parse(fab.salida).aplica, true)
  })

  test('INT-1 · C10 · dentro del proyecto mínimo la integración no anida', () => {
    const propias = () => readdirSync(tmpdir()).filter((n) => n.startsWith('proyecto-minimo-') || n.startsWith('vf-')).length
    const antes = propias()
    const propia = tmpLimpio('vf-hijo-')
    const env = { ...process.env, FABRICA_PROYECTO_MINIMO: '1', TMPDIR: propia, TMP: propia, TEMP: propia }
    for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'NODE_TEST_CONTEXT']) delete env[k]
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ESTE], { cwd: RAIZ, encoding: 'utf8', env, timeout: 120_000 })
    const salida = `${r.stdout}${r.stderr}`
    assert.equal(r.status, 0, salida)
    assert.doesNotMatch(salida, /INT-1 ·/, 'la copia no registra casos propios')
    assert.match(salida, /^# fail 0$/m, salida)
    assert.match(salida, /^# skipped 0$/m, salida)
    assert.ok(propias() <= antes + 1, 'la copia no deja carpetas de proyecto mínimo nuevas en la temporal') // +1 = `propia`
    assert.deepEqual(readdirSync(propia), [], 'la carpeta temporal propia queda vacía')
  })
}
