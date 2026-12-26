// RF-29 · RF-31 · bloque puro del nodo Code de `RD-notificar` (Spec §9.1, §9.2, §9.3, §7.4).
// El tramo entre las marcas se copia igual en el JSON del workflow (n8n/workflows/pruebas/RD-notificar.json) y un test
// verifica que sean idénticos (RF-31 C18). Dentro del tramo no hay `import`, `export` ni `require`: el módulo `crypto`
// llega como argumento (en n8n, `require('crypto')` con `NODE_FUNCTION_ALLOW_BUILTIN=crypto`, §9.5).
// Contrato con la base (spec RF-29 §3): el cuerpo firmado es `{"notificacion_id": …}`; la firma `X-Radar-Signature` es el
// HMAC-SHA256 del cuerpo crudo en hex minúsculas; el callback de emergency lleva `id` y `firma` = HMAC-SHA256 del id.
// n8n no decide: arma el pedido según `canal` y `prioridad`, y el resultado (`enviada` / `fallida`) lo aplica la base.

// <rd-puro>
const PUSHOVER_URL = 'https://api.pushover.net/1/messages.json'
const PRIORIDADES = { normal: 0, alta: 1, emergency: 2 }

function hmacHex(texto, secreto, crypto) {
  return crypto.createHmac('sha256', secreto).update(texto).digest('hex')
}

/** ¿La firma es el HMAC-SHA256 hex del cuerpo crudo? Compara con `timingSafeEqual`; nunca lanza. */
function verificarFirma({ cuerpo, firma, secreto, crypto }) {
  try {
    if (typeof cuerpo !== 'string' || typeof firma !== 'string' || firma === '') return false
    if (typeof secreto !== 'string' || secreto === '') return false
    const esperada = Buffer.from(hmacHex(cuerpo, secreto, crypto), 'utf8')
    const recibida = Buffer.from(firma, 'utf8')
    if (esperada.length !== recibida.length) return false
    return crypto.timingSafeEqual(esperada, recibida)
  } catch {
    return false
  }
}

/** `null` si la firma calza (sigue el flujo); si no, la respuesta 401 del webhook. */
function respuestaFirma(entrada) {
  return verificarFirma(entrada) ? null : { status: 401, cuerpo: { ok: false } }
}

/** Firma del callback de Pushover: HMAC-SHA256 hex del `id` de la notificación (spec RF-29 S7). */
function firmarId(id, secreto, crypto) {
  return hmacHex(String(id), secreto, crypto)
}

function cuerpoPushover({ id, prioridad, titulo, mensaje, urlBase, secreto, crypto }) {
  const priority = PRIORIDADES[prioridad] ?? 0
  const cuerpo = { title: titulo, message: mensaje, priority }
  if (priority === 2) {
    const base = String(urlBase).replace(/\/+$/, '')
    cuerpo.retry = 60
    cuerpo.expire = 7200
    cuerpo.callback =
      `${base}/functions/v1/ingest-pushover?id=${encodeURIComponent(String(id))}` +
      `&firma=${firmarId(id, secreto, crypto)}`
  }
  return cuerpo
}

/** Pedido completo a Pushover (con `token` y `user`): prioridad 0, 1 o 2; emergency con retry, expire y callback. */
function armarPushover({ notificacion, asunto, texto, token, usuario, urlSupabase, secreto, crypto }) {
  const cuerpo = cuerpoPushover({
    id: notificacion.id,
    prioridad: notificacion.prioridad,
    titulo: asunto,
    mensaje: texto,
    urlBase: urlSupabase,
    secreto,
    crypto,
  })
  return { url: PUSHOVER_URL, cuerpo: { token, user: usuario, ...cuerpo } }
}

/**
 * Envío de una fila de `tomar_notificacion()`. En n8n el `token` y el `user` de Pushover y la clave de Resend los pone
 * la credencial del nodo HTTP (`RD-pushover`, `RD-resend`). Sin fila (ya enviada o fallida) o con un canal sin envío
 * (telegram, v2) devuelve `null` y no se manda nada (RNF-03).
 */
function armarEnvio(fila, config, plantillas) {
  if (fila === null || fila === undefined) return null
  if (fila.canal === 'email') {
    const m = plantillas.email(fila.tipo, fila.payload)
    return {
      canal: 'email',
      notificacion_id: fila.id,
      cuerpo: { from: config.de, to: [config.para], subject: m.asunto, html: m.html },
    }
  }
  if (fila.canal === 'pushover') {
    const m = plantillas.push(fila.tipo, fila.payload)
    return {
      canal: 'pushover',
      notificacion_id: fila.id,
      cuerpo: cuerpoPushover({
        id: fila.id,
        prioridad: fila.prioridad,
        titulo: m.titulo,
        mensaje: m.mensaje,
        urlBase: config.urlBase,
        secreto: config.secreto,
        crypto: config.crypto,
      }),
    }
  }
  return null
}

/** Resultado del envío sin el cuerpo de la respuesta del servicio (RNF-06): `http_<código>` o `sin_respuesta`. */
function resultadoEnvio(notificacionId, status, _cuerpo) {
  if (typeof status !== 'number' || !Number.isFinite(status)) {
    return { notificacion_id: notificacionId, ok: false, error: 'sin_respuesta' }
  }
  if (status >= 200 && status < 300) return { notificacion_id: notificacionId, ok: true, error: null }
  return { notificacion_id: notificacionId, ok: false, error: `http_${status}` }
}

/** Argumentos de la RPC `marcar_notificacion(uuid, text, text)` de la base (spec RF-29 §3). */
function argumentosMarca(resultado) {
  return {
    p_id: resultado.notificacion_id,
    p_resultado: resultado.ok ? 'enviada' : 'fallida',
    p_error: resultado.error,
  }
}
// </rd-puro>

export { armarEnvio, argumentosMarca, armarPushover, firmarId, respuestaFirma, resultadoEnvio, verificarFirma }
