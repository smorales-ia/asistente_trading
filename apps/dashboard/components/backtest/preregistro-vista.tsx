// Vista de la pantalla Pre-registro (RF-17 · Spec §3.2 · §8.2): lo que quedó firmado, sin ningún botón (la firma es el
// merge, RF-02). El texto de `prereg.md` va preformateado y escapado por React; las fechas, en hora de Chile.
import type { ReactNode } from 'react'
import { Alert } from '../ui/alert'
import { SIN_DATO, horaDeChile } from '../../lib/formato'
import type { ResultadoPreregistro } from '../../lib/backtest/preregistro'
import { MENSAJE_ERROR } from '../../lib/utils'

function Dato({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-neutral-600">{rotulo}</dt>
      <dd className="break-all text-sm font-medium">{children}</dd>
    </div>
  )
}

export function PreregistroVista({ resultado }: { resultado: ResultadoPreregistro }) {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
      <h1 className="text-xl font-semibold">Pre-registro</h1>
      {resultado.estado === 'error' ? (
        <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
      ) : resultado.estado === 'vacio' ? (
        <p className="text-sm text-neutral-600">Todavía no hay un pre-registro vigente.</p>
      ) : (
        <>
          <dl className="grid gap-4 md:grid-cols-2">
            <Dato rotulo="Hash canónico">{resultado.preregistro.canonical_hash}</Dato>
            <Dato rotulo="Tag de git">{resultado.preregistro.tag_git ?? SIN_DATO}</Dato>
            <Dato rotulo="Fecha de firma">
              {resultado.preregistro.firmado_en ? `${horaDeChile(resultado.preregistro.firmado_en)} (hora de Chile)` : 'Sin firmar'}
            </Dato>
            <Dato rotulo="Firmado por">{resultado.preregistro.firmado_por ?? SIN_DATO}</Dato>
            <Dato rotulo="Fuera de muestra">{resultado.preregistro.oos_corrido ? 'Ya se corrió' : 'Aún no se corre'}</Dato>
          </dl>
          <section className="flex flex-col gap-2">
            <h2 className="text-base font-semibold">Texto del pre-registro</h2>
            <pre className="overflow-x-auto rounded-lg border border-neutral-200 bg-white p-4 text-xs whitespace-pre-wrap">
              {resultado.preregistro.contenido_md}
            </pre>
          </section>
        </>
      )}
    </main>
  )
}
