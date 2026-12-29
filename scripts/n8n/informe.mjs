// RF-31 · bloque puro del nodo Code de `RD-informe` (Spec §9.2, §4.2 Flujo C, RF-28). El tramo entre las marcas se copia
// igual en n8n/workflows/pruebas/RD-informe.json (RF-31 C18). Arma el lote de Claude Batch solo con las métricas del
// mes (Spec §9.1: ningún texto libre hacia el prompt), lee el resultado y arma la fila `informe` de `notificaciones`.
// Si Claude falla, el correo sale igual con las métricas y `narrativa: null` (spec RF-31 S6; §1.5 regla 3).

// <rd-puro>
const MODELO_INFORME = 'claude-sonnet-5-5'
const MAX_TOKENS_INFORME = 4096

/** `AAAA-MM` del mes anterior al de `ahora` (UTC). */
function mesAnterior(ahora) {
  const f = new Date(ahora)
  const previo = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() - 1, 1))
  return `${previo.getUTCFullYear()}-${String(previo.getUTCMonth() + 1).padStart(2, '0')}`
}

/** Cuerpo de `POST /v1/messages/batches`: un pedido con las filas de `metricas_mensuales` como único mensaje. */
function armarLote(filas, { system, mes }) {
  return {
    requests: [
      {
        custom_id: `informe-${mes}`,
        params: {
          model: MODELO_INFORME,
          max_tokens: MAX_TOKENS_INFORME,
          system,
          messages: [{ role: 'user', content: JSON.stringify(filas) }],
        },
      },
    ],
  }
}

/** `esperar` mientras el lote corre, `listo` cuando terminó, `error` si la respuesta no se entiende. */
function estadoLote(respuesta) {
  const estado = respuesta && respuesta.processing_status
  if (estado === 'ended') return 'listo'
  if (estado === 'in_progress' || estado === 'canceling') return 'esperar'
  return 'error'
}

/** Texto del resultado `succeeded` con ese `custom_id` en el JSONL del lote, o `null`. Nunca lanza. */
function leerResultado(jsonl, customId) {
  for (const linea of String(jsonl ?? '').split(/\r?\n/)) {
    if (linea.trim() === '') continue
    let r
    try {
      r = JSON.parse(linea)
    } catch {
      continue
    }
    if (!r || r.custom_id !== customId) continue
    if (!r.result || r.result.type !== 'succeeded') return null
    const contenido = (r.result.message && r.result.message.content) || []
    const textos = contenido.filter((c) => c && c.type === 'text' && typeof c.text === 'string').map((c) => c.text)
    return textos.length ? textos.join('\n') : null
  }
  return null
}

/** Ruta del informe en Storage (bucket `informes`, spec RF-31 S6). */
function rutaInforme(mes) {
  return `informes/${mes}.md`
}

/** Fila `informe` de `notificaciones`, también sin narrativa. */
function armarNotificacionInforme({ mes, filas, narrativa }) {
  return {
    tipo: 'informe',
    prioridad: 'normal',
    canal: 'email',
    payload: { mes, narrativa: narrativa ?? null, metricas: filas, informe_ruta: rutaInforme(mes) },
  }
}
// </rd-puro>

export { armarLote, armarNotificacionInforme, estadoLote, leerResultado, mesAnterior, rutaInforme }
