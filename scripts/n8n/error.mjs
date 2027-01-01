// RF-31 · bloque puro del nodo Code de `RD-error`, el error workflow de los otros cuatro (Spec §9.2, §4.2 Flujo E). El
// tramo entre las marcas se copia igual en n8n/workflows/pruebas/RD-error.json (RF-31 C18). Arma la fila de `jobs_runs`
// en `error` y un 🔴 emergency directo a Pushover, sin pasar por la cola (si la que falla es RD-notificar, no queda en
// bucle; spec RF-31 S4). Nunca copia el mensaje del error ni datos de la ejecución: puede traer el cuerpo de un
// servicio o una clave (RNF-06). El `token` y el `user` de Pushover los pone la credencial `RD-pushover`.

// <rd-puro>
/** `{ job, push }` desde el ítem del Error Trigger de n8n (con `execution` o, si falló el disparador, con `trigger`). */
function armarError(item) {
  const ejecucion = (item && item.execution) || null
  const workflow = (item && item.workflow && item.workflow.name) || 'workflow sin nombre'
  const nodo = (ejecucion && typeof ejecucion.lastNodeExecuted === 'string' && ejecucion.lastNodeExecuted) || null
  const ejecucionId = ejecucion && ejecucion.id !== undefined && ejecucion.id !== null ? String(ejecucion.id) : null
  return {
    job: { job: 'RD-error', estado: 'error', detalle: { workflow, nodo, ejecucion_id: ejecucionId } },
    push: {
      title: `🔴 SISTEMA · ${workflow} con error`,
      message:
        nodo === null
          ? `El disparador de ${workflow} falló · Revisa n8n y el dashboard del radar`
          : `${workflow} falló en el nodo «${nodo}» · Revisa n8n y el dashboard del radar`,
      priority: 2,
      retry: 60,
      expire: 7200,
    },
  }
}
// </rd-puro>

export { armarError }
