import type { RegistroJournal } from './types'

const SEPARADOR = ';'

/** Coma decimal sin separador de miles, como lo leen las planillas en Chile. */
function numero(valor: number | null, decimales: number) {
  if (valor === null) return ''
  return valor.toFixed(decimales).replace('.', ',')
}

function fechaCsv(iso: string) {
  const p = new Intl.DateTimeFormat('es-CL', {
    timeZone: 'America/Santiago',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date(iso))
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? ''
  return `${v('day')}-${v('month')}-${v('year')}`
}

function celda(texto: string) {
  if (/[;"\n]/.test(texto)) return `"${texto.replace(/"/g, '""')}"`
  return texto
}

const COLUMNAS = [
  'Fecha',
  'Activo',
  'Estrategia',
  'Lado',
  'Resultado',
  'Motivo',
  'R real',
  'Costos R',
  'Días',
  'Resultado USD',
  'Dólar observado',
  'Resultado CLP',
  'Nota',
]

export function journalACsv(registros: RegistroJournal[]) {
  const lineas = registros.map((r) =>
    [
      fechaCsv(r.fecha),
      r.activo,
      r.estrategia,
      r.lado,
      r.resultado,
      r.motivo,
      numero(r.r_real, 2),
      numero(r.costos_r, 2),
      r.dias === null ? '' : String(r.dias),
      numero(r.resultado_usd, 2),
      numero(r.dolar_observado, 2),
      numero(r.resultado_clp, 0),
      r.nota ?? '',
    ]
      .map(celda)
      .join(SEPARADOR),
  )
  return `\uFEFF${[COLUMNAS.join(SEPARADOR), ...lineas].join('\r\n')}`
}

export { numero as numeroCsv, fechaCsv }

export function filasACsv(columnas: string[], filas: string[][]) {
  const lineas = filas.map((f) => f.map(celda).join(SEPARADOR))
  return `\uFEFF${[columnas.join(SEPARADOR), ...lineas].join('\r\n')}`
}

export function descargarArchivo(contenido: string, nombre: string) {
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
