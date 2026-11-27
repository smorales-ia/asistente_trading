import { ACTIVOS, ACTIVOS_NO_VISTOS, CRITERIOS, ESTRATEGIAS, PERIODOS, hexDe, type Periodo } from './backtest'
import { formatoFecha } from './formato'

export type SeccionPreregistro = { titulo: string; parrafos?: string[]; lista?: string[] }

function rango(p: Periodo) {
  const { desde, hasta } = PERIODOS[p]
  return `${formatoFecha(`${desde}T12:00:00Z`)} al ${formatoFecha(`${hasta}T12:00:00Z`)}`
}

export const PREREGISTRO = {
  titulo: 'Pre-registro del backtest · versión 1',
  hash: hexDe('preregistro-v1'),
  tag: 'preregistro-v1',
  firmado: '2026-03-03T22:14:00Z',
  firmante: 'Tú',
  merge: { pr: 12, commit: hexDe('merge-pr-12', 40), rama: 'main' },
  fuera_de_muestra: {
    corrido: true,
    fecha: '2026-04-14T14:00:00Z',
    corridas: ['E1-AGR-MX-PRU', 'E2-AGR-MX-PRU', 'E3-AGR-MX-PRU'],
  },
  secciones: [
    {
      titulo: 'Hipótesis',
      parrafos: [
        `Tres reglas simples de swing trading, en gráfico diario y de 4 horas, tienen expectativa positiva después de costos en ${ACTIVOS.join(', ')}.`,
        'Si una combinación de estrategia, activo y timeframe no cumple todos los criterios de abajo, queda descartada y no se opera.',
      ],
    },
    {
      titulo: 'Estrategias',
      lista: [
        `E1 · ${ESTRATEGIAS.E1}: entrada en el primer cierre que vuelve sobre la EMA20 con la EMA50 a favor. Stop bajo el mínimo del retroceso.`,
        `E2 · ${ESTRATEGIAS.E2}: entrada cuando el cierre supera el máximo de 20 velas. Stop a 2 ATR.`,
        `E3 · ${ESTRATEGIAS.E3}: entrada cuando el precio cierra a más de 2 desviaciones de su media de 20 velas y vuelve hacia ella. Stop a 1,5 ATR.`,
        'Gestión común: stop a breakeven al llegar a +1R, trailing de 2 ATR y cierre por tiempo.',
      ],
    },
    {
      titulo: 'Datos y periodos',
      lista: [
        `Diseño, gestión, veto, sesgo y robustez: ${rango('diseno')}. BTC desde el 2 ene 2014.`,
        `Activos no vistos (solo para confirmar): ${ACTIVOS_NO_VISTOS.join(', ')}, en el mismo periodo.`,
        `Prueba fuera de muestra: ${rango('prueba')}. Se corre una sola vez, después de esta firma.`,
        `Portafolio: ${rango('portafolio')}, con las combinaciones activas juntas.`,
        'Los archivos quedan fijados por su sha256 en el manifiesto de datos.',
      ],
    },
    {
      titulo: 'Costos y tamaño',
      lista: [
        'Capital inicial de 10.000 USD y riesgo de 1 % por operación.',
        'Spread y comisión reales de cada activo, más deslizamiento en la entrada y en el stop.',
        'Si la posición queda bajo el lote mínimo del broker, la operación se salta y se cuenta aparte.',
      ],
    },
    {
      titulo: 'Criterios de aprobación',
      parrafos: ['Una combinación queda activa solo si cumple los ocho criterios a la vez:'],
      lista: CRITERIOS.map((c) => `${c.nombre}: ${c.umbral.toLowerCase()}.`),
    },
    {
      titulo: 'Decisión',
      lista: [
        'La clasificación la aplica el código con estos criterios; nadie la cambia a mano.',
        'Si la prueba fuera de muestra falla, la estrategia queda descartada y no se reajusta con esos datos.',
        'Cualquier cambio a este texto exige un pre-registro nuevo, con otra firma y otro tag.',
      ],
    },
  ] satisfies SeccionPreregistro[],
}
