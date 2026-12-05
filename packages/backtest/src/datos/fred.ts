// FRED `fredgraph.csv` (Spec §7.1 · D-01): `DTWEXBGS` y `DGS10`, sin clave y siguiendo redirecciones. Entrega la serie
// entera en un pedido; se parte por mes al guardar (RF-03 S3). Un día sin dato (`.` o vacío) queda con `value` vacío.
import type { Dato } from './csv.ts'
import { ordenarUnicas, type Descargador } from './fuentes.ts'
import { pedirConReintentos, USER_AGENT } from './http.ts'

export const urlFred = (serie: string): string => `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(serie)}`

const FECHA = /^\d{4}-\d{2}-\d{2}$/

/** Filas `date_utc,value` de un `fredgraph.csv` (primera columna = fecha, segunda = valor). */
export function datosFred(csv: string, url: string): Dato[] {
  const lineas = csv.split('\n').map((l) => l.replace(/\r$/, '').trim()).filter((l) => l !== '')
  const datos: Dato[] = []
  for (const linea of lineas.slice(1)) {
    const [fecha, crudo = ''] = linea.split(',')
    if (!fecha || !FECHA.test(fecha)) throw new Error(`${url}: fila mal formada «${linea}»`)
    const v = crudo.trim()
    if (v === '' || v === '.') {
      datos.push({ date_utc: fecha, value: null })
      continue
    }
    const n = Number(v)
    if (!Number.isFinite(n)) throw new Error(`${url}: valor no numérico «${v}» el ${fecha}`)
    datos.push({ date_utc: fecha, value: n })
  }
  return ordenarUnicas(datos, (d) => d.date_utc)
}

export const descargarFred: Descargador = async (entrada, meses, hasta, ctx) => {
  const url = urlFred(entrada.simbolo)
  const r = await pedirConReintentos(url, ctx.red, { headers: { 'User-Agent': USER_AGENT } })
  const datos = datosFred(await r.text(), url)
  const quiero = meses === null ? null : new Set(meses)
  const porMes = new Map<string, Dato[]>()
  for (const d of datos) {
    const mes = d.date_utc.slice(0, 7)
    if (mes > hasta || (quiero !== null && !quiero.has(mes))) continue
    const filas = porMes.get(mes) ?? []
    filas.push(d)
    porMes.set(mes, filas)
  }
  for (const [mes, filas] of [...porMes].sort(([a], [b]) => (a < b ? -1 : 1)))
    ctx.guardar(mes, { source_url: url, tipo: 'serie', datos: filas })
}
