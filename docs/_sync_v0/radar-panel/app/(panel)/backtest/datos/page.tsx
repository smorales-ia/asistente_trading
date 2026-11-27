import { BotonCopiar } from '@/components/backtest/boton-copiar'
import { formatoFecha, formatoNumero } from '@/lib/formato'
import { MANIFIESTO } from '@/lib/manifiesto'

export const metadata = { title: 'Datos · Radar de Oportunidades' }

const columnas = [
  { texto: 'Archivo', derecha: false },
  { texto: 'Fuente', derecha: false },
  { texto: 'Filas', derecha: true },
  { texto: 'Primera fecha', derecha: false },
  { texto: 'Última fecha', derecha: false },
  { texto: 'sha256', derecha: false },
  { texto: 'Descargado', derecha: false },
]

export default function DatosPage() {
  const totalFilas = MANIFIESTO.reduce((a, f) => a + f.filas, 0)
  const fuentes = new Set(MANIFIESTO.map((f) => f.fuente)).size

  return (
    <section aria-labelledby="titulo-datos" className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        <h1 id="titulo-datos" className="text-xl font-semibold">
          Datos
        </h1>
        <p className="text-sm text-muted-foreground">
          {`Manifiesto · ${MANIFIESTO.length} archivos de ${fuentes} fuentes · ${formatoNumero(totalFilas, 0)} filas · solo lectura`}
        </p>
      </div>

      <p className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
        Cada archivo queda fijado por su sha256. Si un archivo cambia, su hash cambia y las corridas dejan de ser comparables.
      </p>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[960px] text-sm">
          <caption className="sr-only">Manifiesto de datos del backtest</caption>
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              {columnas.map((c) => (
                <th
                  key={c.texto}
                  scope="col"
                  className={`whitespace-nowrap px-3 py-2.5 font-medium ${c.derecha ? 'text-right' : 'text-left'}`}
                >
                  {c.texto}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MANIFIESTO.map((f) => (
              <tr key={f.archivo} className="border-b last:border-0">
                <th scope="row" className="px-3 py-2.5 text-left font-normal">
                  <span className="flex flex-col">
                    <span className="font-mono text-xs font-medium">{f.archivo}</span>
                    <span className="text-xs text-muted-foreground">{f.descripcion}</span>
                  </span>
                </th>
                <td className="px-3 py-2.5">
                  <span className="inline-flex h-6 items-center rounded-full border bg-muted px-2 text-xs font-medium">
                    {f.fuente}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatoNumero(f.filas, 0)}</td>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatoFecha(f.primera)}</td>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatoFecha(f.ultima)}</td>
                <td className="px-3 py-2.5">
                  <span className="flex items-center gap-1">
                    <code className="font-mono text-xs" title={f.sha256}>
                      {`${f.sha256.slice(0, 12)}…`}
                    </code>
                    <BotonCopiar texto={f.sha256} etiqueta={`el sha256 de ${f.archivo}`} />
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatoFecha(f.descargado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
