// Journal del radar (RF-34 · Spec §8.3 Journal · §6.3 vista `journal` · §7.7 contador): filtro por estado, etiquetas y
// el CSV del contador para Excel en Chile (`;`, coma decimal, UTF-8 con BOM, `\r\n`; S2 a S5). Funciones puras: no
// leen la base ni deciden nada.

/** Los cuatro estados que filtra la pantalla (Spec §8.3). */
export const ESTADOS_FILTRO = ['ejecutada', 'ignorada', 'rechazada', 'vencida'] as const

/** Columnas que lee la pantalla de la vista `journal` (RF-26 C14). */
export const COLUMNAS_JOURNAL = [
  'senal_id',
  'senal_creada_en',
  'activo_id',
  'lado',
  'estado',
  'motivo',
  'r_real',
  'costo_total_usd',
  'notas',
] as const

/** Columnas del CSV del contador (Spec §7.7 y §4.6 RF-34 P2: fecha, activo, resultado USD, dólar observado, resultado
 *  CLP y swap). */
export const COLUMNAS_CSV_CONTADOR = ['cerrada_en', 'activo_id', 'resultado_usd', 'dolar_observado', 'resultado_clp', 'swap_usd'] as const

export interface FilaJournal {
  senal_id: string
  senal_creada_en: string
  activo_id: string | null
  lado: string | null
  estado: string
  motivo: string | null
  r_real: number | null
  costo_total_usd: number | null
  notas: string[] | null
}

export interface FilaContador {
  cerrada_en: string | null
  activo_id: string | null
  resultado_usd: number | null
  dolar_observado: number | null
  resultado_clp: number | null
  /** Positivo si se pagó (Spec §4.6 RF-26 P4), ya descontado del resultado. */
  swap_usd: number | null
}

/** El estado de la URL si es uno de los cuatro (el primero si llega repetido); si no, `null` (sin filtro). */
export function estadoValido(valor: string | string[] | undefined): string | null {
  const v = Array.isArray(valor) ? valor[0] : valor
  return typeof v === 'string' && (ESTADOS_FILTRO as readonly string[]).includes(v) ? v : null
}

const ESTADOS: Readonly<Record<string, string>> = {
  nueva: 'Nueva',
  notificada: 'Notificada',
  ejecutada: 'Ejecutada',
  ignorada: 'Ignorada',
  rechazada: 'Rechazada',
  vencida: 'Vencida',
  cancelada: 'Cancelada',
}

export function etiquetaEstado(estado: string | null | undefined): string {
  return (estado && ESTADOS[estado]) ?? '—'
}

export function etiquetaLado(lado: string | null | undefined): string {
  return lado === 'largo' ? 'Largo' : lado === 'corto' ? 'Corto' : '—'
}

const fechaChile = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Santiago',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

/** Día de Chile de un instante UTC como `dd-mm-aaaa`; vacío si no hay fecha válida (S2). */
export function fechaDeChile(iso: string | null | undefined): string {
  if (typeof iso !== 'string' || iso === '') return ''
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''
  const p: Record<string, string> = {}
  for (const x of fechaChile.formatToParts(fecha)) p[x.type] = x.value
  return `${p['day']}-${p['month']}-${p['year']}`
}

/** Dos decimales fijos con coma, sin separador de miles ni signo en un cero; vacío si no hay número (S3). */
export function decimalChile(n: number | null | undefined): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) return ''
  const fijo = n.toFixed(2)
  const limpio = Number(fijo) === 0 ? '0.00' : fijo
  return limpio.replace('.', ',')
}

/** CSV del contador: una línea por operación cerrada, para Excel en Chile (S4). */
export function csvContador(filas: readonly FilaContador[]): string {
  const lineas = ['Fecha;Activo;Resultado USD;Dólar observado;Resultado CLP;Swap pagado USD (ya descontado del resultado)']
  for (const f of filas) {
    lineas.push(
      [
        fechaDeChile(f.cerrada_en),
        f.activo_id ?? '',
        decimalChile(f.resultado_usd),
        decimalChile(f.dolar_observado),
        decimalChile(f.resultado_clp),
        decimalChile(f.swap_usd),
      ].join(';'),
    )
  }
  return `\uFEFF${lineas.join('\r\n')}\r\n`
}
