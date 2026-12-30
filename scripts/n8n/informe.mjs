// RF-31 · bloque puro del nodo Code de `RD-informe` (Spec §9.2, §4.2 Flujo C, RF-28). El tramo entre las marcas se copia
// igual en n8n/workflows/pruebas/RD-informe.json (RF-31 C18). Arma el lote de Claude Batch solo con las métricas del
// mes (Spec §9.1: ningún texto libre hacia el prompt), lee el resultado y arma la fila `informe` de `notificaciones`.
// Si Claude falla, el correo sale igual con las métricas y `narrativa: null` (spec RF-31 S6; §1.5 regla 3).
// Tarea 152 · RF-28 (Spec §7.8): el lote pide salida estructurada con el `schema_json` del prompt (`{ narrativa }`,
// `effort: 'low'`, sin `temperature`); la narrativa es el campo `narrativa` del JSON; `armarMarkdown` arma el informe de
// Storage, también sin narrativa, con la línea de marco honesto de Spec §4.6 (RF-28, 29-dic).

// <rd-puro>
const MODELO_INFORME = 'claude-sonnet-5-5'
const MAX_TOKENS_INFORME = 4096
const SIN_NARRATIVA = 'Sin narrativa este mes.'
const MARCO_HONESTO = 'RN-46 es un piso de seguridad, no un monitor; una cifra mensual mala no es un veredicto.'

/** `AAAA-MM` del mes anterior al de `ahora` (UTC). */
function mesAnterior(ahora) {
  const f = new Date(ahora)
  const previo = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() - 1, 1))
  return `${previo.getUTCFullYear()}-${String(previo.getUTCMonth() + 1).padStart(2, '0')}`
}

/** Cuerpo de `POST /v1/messages/batches`: un pedido con las filas de `metricas_mensuales` como único mensaje y la salida
 * estructurada con el `schema_json` del prompt (sin `schema`, solo el `effort`). */
function armarLote(filas, { system, schema, mes }) {
  const salida = schema ? { effort: 'low', format: { type: 'json_schema', schema } } : { effort: 'low' }
  return {
    requests: [
      {
        custom_id: `informe-${mes}`,
        params: {
          model: MODELO_INFORME,
          max_tokens: MAX_TOKENS_INFORME,
          system,
          messages: [{ role: 'user', content: JSON.stringify(filas) }],
          output_config: salida,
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

/** Campo `narrativa` del JSON que devolvió el modelo, o `null` si no es JSON o no trae texto. Nunca lanza. */
function narrativaDe(texto) {
  let r
  try {
    r = JSON.parse(texto)
  } catch {
    return null
  }
  return r && typeof r.narrativa === 'string' && r.narrativa.trim() !== '' ? r.narrativa : null
}

/** Narrativa del resultado `succeeded` con ese `custom_id` en el JSONL del lote, o `null`. Nunca lanza. */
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
    return textos.length ? narrativaDe(textos.join('')) : null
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

/** Markdown del informe en Storage: la narrativa (o la línea sin narrativa), el marco honesto y las métricas. */
function armarMarkdown({ mes, filas, narrativa }) {
  return [
    `# Informe mensual ${mes}`,
    '',
    narrativa ?? SIN_NARRATIVA,
    '',
    MARCO_HONESTO,
    '',
    '## Métricas',
    '',
    '```json',
    JSON.stringify(filas, null, 2),
    '```',
    '',
  ].join('\n')
}
// </rd-puro>

export { armarLote, armarMarkdown, armarNotificacionInforme, estadoLote, leerResultado, mesAnterior, rutaInforme }
