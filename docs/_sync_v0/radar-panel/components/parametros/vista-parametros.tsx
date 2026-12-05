'use client'

import { useState } from 'react'
import { publicoEsteMes, type VersionParametros } from '@/lib/parametros'
import { BorradorParametros } from './borrador-parametros'
import { HistorialVersiones } from './historial-versiones'
import { VersionVigente } from './version-vigente'

export function VistaParametros({ versionesIniciales }: { versionesIniciales: VersionParametros[] }) {
  const [versiones, setVersiones] = useState(versionesIniciales)
  const vigente = versiones[0]

  return (
    <div className="flex flex-col gap-6">
      <VersionVigente version={vigente} />
      <BorradorParametros
        key={vigente.version}
        vigente={vigente}
        bloqueadoEsteMes={publicoEsteMes(versiones, new Date())}
        onPublicada={(nueva) => setVersiones((prev) => [nueva, ...prev])}
      />
      <HistorialVersiones versiones={versiones} />
    </div>
  )
}
