// Vista de la pantalla Datos (RF-17 · Spec §3.2 · §8.2): una fila por archivo del manifiesto subido a Storage. Los
// timestamps de velas se muestran tal cual (UTC); la descarga, en hora de Chile (RNF-07).
import { Alert } from '../ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { horaDeChile, numero } from '../../lib/formato'
import type { ResultadoManifiesto } from '../../lib/backtest/manifiesto'
import { MENSAJE_ERROR } from '../../lib/utils'

const ENCABEZADOS = ['Archivo', 'Fuente', 'Filas', 'Primer timestamp (UTC)', 'Último timestamp (UTC)', 'sha256', 'Descargado el (hora de Chile)']

export function DatosVista({ resultado }: { resultado: ResultadoManifiesto }) {
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 p-6">
      <h1 className="text-xl font-semibold">Datos</h1>
      {resultado.estado === 'error' ? (
        <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
      ) : resultado.estado === 'vacio' ? (
        <p className="text-sm text-neutral-600">Todavía no hay datos descargados.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {ENCABEZADOS.map((e) => (
                <TableHead key={e}>{e}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {resultado.entradas.map((e) => (
              <TableRow key={e.path}>
                <TableCell className="break-all">{e.path}</TableCell>
                <TableCell className="break-all">{e.source_url}</TableCell>
                <TableCell>{numero(e.rows)}</TableCell>
                <TableCell>{e.first_ts}</TableCell>
                <TableCell>{e.last_ts}</TableCell>
                <TableCell className="font-mono text-xs break-all">{e.sha256}</TableCell>
                <TableCell>{horaDeChile(e.downloaded_at_utc)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </main>
  )
}
