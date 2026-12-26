// RF-31 · bloque puro del nodo Code de `RD-watchdog` (Spec §9.2, §4.2 Flujo E). El tramo entre las marcas se copia
// igual en n8n/workflows/pruebas/RD-watchdog.json (RF-31 C18). n8n no decide: qué es un problema lo dice la RPC
// `estado_sistema()` (spec RF-31 S5); aquí solo se arma un 🔴 emergency por Pushover por cada uno, con sus datos. El
// texto lo pone la plantilla de RF-29 en RD-notificar.

// <rd-puro>
/** Una fila de `notificaciones` 🔴 por problema, en el mismo orden. */
function notificacionesDeProblemas(problemas) {
  if (!Array.isArray(problemas)) return []
  return problemas.map((p) => ({
    tipo: 'sistema',
    prioridad: 'emergency',
    canal: 'pushover',
    payload: { problema: p.tipo, sujeto: p.sujeto },
  }))
}
// </rd-puro>

export { notificacionesDeProblemas }
