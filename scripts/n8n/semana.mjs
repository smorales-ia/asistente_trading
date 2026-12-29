// RF-31 · bloque puro del nodo Code de `RD-semana` (Spec §4.2 Flujo A, §9.2, §7.6). El tramo entre las marcas se copia
// igual en n8n/workflows/pruebas/RD-semana.json (RF-31 C18). Lee el texto del CSV trimestral de eventos macro, calcula el
// lunes y la semana ISO siguientes en hora de Chile y arma la fila de `notificaciones` `semana` (solo datos: el texto lo
// pone la plantilla de RF-29 en RD-notificar, spec RF-31 S4). El escalón de riesgo lo calcula la Edge Function `semana`.

// <rd-puro>
const COLUMNAS_EVENTO = ['fecha_utc', 'pais', 'evento', 'impacto', 'fuente']
const DIA_MS = 24 * 60 * 60 * 1000
const INSTANTE_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/

/** Campos de una línea CSV (comas; comillas dobles opcionales con `""` como comilla). */
function camposCsv(linea) {
  const campos = []
  let actual = ''
  let entreComillas = false
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i]
    if (entreComillas) {
      if (c === '"' && linea[i + 1] === '"') {
        actual += '"'
        i++
      } else if (c === '"') entreComillas = false
      else actual += c
    } else if (c === '"') entreComillas = true
    else if (c === ',') {
      campos.push(actual.trim())
      actual = ''
    } else actual += c
  }
  campos.push(actual.trim())
  return campos
}

/**
 * Eventos del CSV entre `ahora` (incluido) y `ahora` + 8 días (excluido), en el orden del archivo. Una línea mal formada
 * o fuera de la ventana se cuenta en `descartadas`, sin lanzar.
 */
function parsearEventosMacro(csv, ahora) {
  const inicio = new Date(ahora).getTime()
  const fin = inicio + 8 * DIA_MS
  const lineas = String(csv ?? '')
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '')
  const cabecera = camposCsv(lineas[0] ?? '')
  const posicion = COLUMNAS_EVENTO.map((c) => cabecera.indexOf(c))
  const filas = []
  let descartadas = 0
  for (const linea of lineas.slice(1)) {
    const campos = camposCsv(linea)
    if (posicion.some((p) => p === -1) || campos.length < cabecera.length) {
      descartadas++
      continue
    }
    const fila = {}
    COLUMNAS_EVENTO.forEach((c, i) => {
      fila[c] = campos[posicion[i]]
    })
    const t = new Date(fila.fecha_utc).getTime()
    if (!INSTANTE_ISO.test(fila.fecha_utc) || Number.isNaN(t) || fila.evento === '') {
      descartadas++
      continue
    }
    if (t < inicio || t >= fin) {
      descartadas++
      continue
    }
    filas.push(fila)
  }
  return { filas, descartadas }
}

/** Fecha `AAAA-MM-DD` y día ISO (1 = lunes) de un instante en hora de Chile. */
function fechaChile(instante) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(instante))
  const v = (t) => partes.find((p) => p.type === t).value
  return `${v('year')}-${v('month')}-${v('day')}`
}

/** Lunes siguiente a `ahora` (en America/Santiago) y su semana ISO 8601 con dos dígitos. */
function lunesYSemana(ahora) {
  const [a, m, d] = fechaChile(ahora).split('-').map(Number)
  const hoy = new Date(Date.UTC(a, m - 1, d))
  const diaIso = hoy.getUTCDay() === 0 ? 7 : hoy.getUTCDay()
  const lunes = new Date(hoy.getTime() + (8 - diaIso) * DIA_MS)
  const jueves = new Date(lunes.getTime() + 3 * DIA_MS)
  const primeroDeEnero = Date.UTC(jueves.getUTCFullYear(), 0, 1)
  const semana = Math.floor((jueves.getTime() - primeroDeEnero) / DIA_MS / 7) + 1
  return { lunes: lunes.toISOString().slice(0, 10), semana: String(semana).padStart(2, '0') }
}

/** Fila `semana` de `notificaciones`: eventos, escalón, posiciones abiertas y alertas que vencen en < 7 días (Flujo E). */
function armarNotificacionSemana({ ahora, eventos, parametrosSemana, posicionesAbiertas, alertas }) {
  const { lunes, semana } = lunesYSemana(ahora)
  const limite = new Date(ahora).getTime() + 7 * DIA_MS
  const parametros = parametrosSemana ?? {}
  return {
    tipo: 'semana',
    prioridad: 'normal',
    canal: 'email',
    payload: {
      semana,
      lunes,
      eventos: Array.isArray(eventos) ? eventos : [],
      escalon_riesgo_pct: parametros.escalon_riesgo_pct ?? null,
      drawdown_pct: parametros.drawdown_pct ?? null,
      posiciones_abiertas: Array.isArray(posicionesAbiertas) ? posicionesAbiertas.length : 0,
      alertas_por_expirar: (Array.isArray(alertas) ? alertas : [])
        .filter((a) => a && a.vence_el && new Date(a.vence_el).getTime() < limite)
        .map((a) => a.alert_name),
    },
  }
}
// </rd-puro>

export { armarNotificacionSemana, lunesYSemana, parsearEventosMacro }
