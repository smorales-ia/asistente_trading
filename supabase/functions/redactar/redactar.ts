// RF-27 · lógica de la Edge Function `redactar` (Spec §4.2 Flujo B · §4.3 RF-27 · §5.7 RN-40 · §7.8). La lanza
// `lanzar_redactar()` por pg_net cuando la primera notificación de una señal pasa a `enviada`: la señal ya fue
// persistida y notificada con su plantilla, así que Claude queda fuera del camino del aviso (RNF-05).
// Lee la señal y la fila activa de `prompts`, le pide a Claude la explicación con solo los números de la señal
// (`entradaRedactor`), la valida con `validarExplicacion` y la guarda con la RPC `guardar_explicacion` (nunca un UPDATE
// directo a `senales`). Una salida rechazada se guarda como `explicacion = null` y `llm_rechazado = true`: la pantalla
// muestra la plantilla. Si Claude falla, la señal queda como estaba y `jobs_runs` en `error`. Ningún texto de Claude, de
// la base ni de un error va a `jobs_runs` ni a la respuesta (RNF-04 · RNF-06).
// La base y el cliente de Claude llegan inyectados: en Deno los arma index.ts; en las pruebas son mocks.
import { compararSecreto } from '../ingest/ingest.ts'
import { entradaRedactor, leerSalidaClaude, peticionClaude, validarExplicacion } from '../../../packages/radar-core/src/mod.ts'
import type {
  EntradaRedactor,
  ExplicacionV1,
  PeticionClaude,
  PromptRedactor,
} from '../../../packages/radar-core/src/mod.ts'

export type Fila = Record<string, unknown>
export type EstadoJob = 'ok' | 'error' | 'omitido'

/** Opciones del SDK de Claude (Spec §7.8): 20 s por intento y un solo reintento. */
export const OPCIONES_CLAUDE: Readonly<{ timeout: number; maxRetries: number }> = Object.freeze({ timeout: 20_000, maxRetries: 1 })

/** Lo que `redactarSenal` necesita de la base (index.ts lo arma con `crearBase`). */
export interface DbRedactar {
  /** Inserta la fila de `jobs_runs` y devuelve su id. */
  iniciarJob(job: string, detalle: Fila): Promise<string>
  /** La señal por id; `null` si no existe. */
  leerSenal(id: string): Promise<Fila | null>
  /** La versión activa más alta del prompt `explicacion`; `null` si no hay. */
  promptActivo(): Promise<Fila | null>
  /** RPC `guardar_explicacion()`: `true` si escribió, `false` si la señal ya tenía explicación. */
  guardarExplicacion(senalId: string, explicacion: ExplicacionV1 | null, promptId: string, llmRechazado: boolean): Promise<boolean>
  terminarJob(id: string, cierre: { estado: EstadoJob; detalle: Fila }): Promise<void>
}

/** El cliente de Claude: en Deno, `messages.create` del SDK. */
export interface ClienteClaude {
  crear(params: PeticionClaude): Promise<unknown>
}

export type ResultadoRedactar =
  | { estado: 'ok'; resultado: 'explicada' }
  | { estado: 'ok'; resultado: 'llm_rechazado'; motivo: string }
  | { estado: 'omitido'; resultado: 'omitida'; motivo: string }
  | { estado: 'error'; motivo: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const omitida = (motivo: string): ResultadoRedactar => ({ estado: 'omitido', resultado: 'omitida', motivo })
const fallo = (motivo: string): ResultadoRedactar => ({ estado: 'error', motivo })

/** La fila activa de `prompts` con los campos que arman el mensaje; `null` si le falta alguno. */
function promptDe(fila: Fila): (PromptRedactor & { id: string }) | null {
  const { id, nombre, version, system, schema_json, modelo, effort } = fila
  if (typeof id !== 'string' || typeof system !== 'string' || system.trim() === '') return null
  if (typeof modelo !== 'string' || typeof effort !== 'string' || typeof schema_json !== 'object' || schema_json === null) return null
  return { id, nombre: String(nombre), version: Number(version), system, schema_json, modelo, effort }
}

async function decidir(senalId: string, db: DbRedactar, claude: ClienteClaude | null): Promise<ResultadoRedactar> {
  const senal = await db.leerSenal(senalId)
  if (senal === null) return omitida('senal_no_existe')
  if (senal['prompt_id'] !== null && senal['prompt_id'] !== undefined) return omitida('ya_redactada')
  // Una rechazada nunca se avisa (spec RF-23 S7): no hay nada que explicar.
  if (senal['estado'] === 'rechazada') return omitida('senal_no_notificada')
  if (claude === null) return fallo('claude_sin_configurar')

  const fila = await db.promptActivo()
  if (fila === null) return fallo('sin_prompt_activo')
  const prompt = promptDe(fila)
  if (prompt === null) return fallo('prompt_invalido')

  let entrada: EntradaRedactor
  try {
    entrada = entradaRedactor(senal as never)
  } catch {
    return fallo('senal_incompleta')
  }

  let respuesta: unknown
  try {
    respuesta = await claude.crear(peticionClaude(prompt, entrada))
  } catch {
    // Sin el texto del error: podría traer el cuerpo de la API o la cabecera (RNF-04).
    return fallo('claude_fallo')
  }

  const salida = leerSalidaClaude(respuesta)
  const validacion = validarExplicacion(salida, entrada)
  if (validacion.ok) {
    const escrita = await db.guardarExplicacion(senalId, salida as unknown as ExplicacionV1, prompt.id, false)
    return escrita ? { estado: 'ok', resultado: 'explicada' } : omitida('ya_redactada')
  }
  // La salida de Claude no se guarda: queda la plantilla (spec RF-27 S3).
  const escrita = await db.guardarExplicacion(senalId, null, prompt.id, true)
  return escrita ? { estado: 'ok', resultado: 'llm_rechazado', motivo: validacion.motivo } : omitida('ya_redactada')
}

/**
 * Redacta la explicación de una señal. `jobs_runs` (`job = 'redactar'`) al empezar y al terminar. Lanza solo si no pudo
 * abrir o cerrar el job.
 */
export async function redactarSenal(senalId: string, opciones: { db: DbRedactar; claude: ClienteClaude | null }): Promise<ResultadoRedactar> {
  const { db, claude } = opciones
  const jobId = await db.iniciarJob('redactar', { senal_id: senalId })
  let r: ResultadoRedactar
  try {
    r = await decidir(senalId, db, claude)
  } catch {
    // Una lectura o escritura de la base que falló; sin el texto del error (RNF-04).
    r = fallo('base_fallo')
  }
  const detalle: Fila =
    r.estado === 'error'
      ? { senal_id: senalId, motivo: r.motivo }
      : r.estado === 'omitido'
        ? { senal_id: senalId, motivo: r.motivo }
        : r.resultado === 'explicada'
          ? { senal_id: senalId, resultado: r.resultado }
          : { senal_id: senalId, resultado: r.resultado, motivo: r.motivo }
  await db.terminarJob(jobId, { estado: r.estado, detalle })
  return r
}

const json = (status: number, cuerpo: unknown): Response =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })

/**
 * Atiende el POST de `lanzar_redactar()` con `{ "senal_id": "<uuid>" }`. Solo con la clave del service role
 * (`Authorization: Bearer …`, comparada en tiempo constante): otra clave recibe 401 sin tocar la base ni Claude. Un
 * cuerpo inválido, 400. Un fallo, 500 sin texto interno.
 */
export async function manejarPeticion(
  req: Request,
  opciones: { clave: string; db: DbRedactar; claude: ClienteClaude | null },
): Promise<Response> {
  if (req.method !== 'POST') return json(405, { error: 'metodo_no_permitido' })
  if (opciones.clave === '') return json(500, { error: 'redactar_fallo' })
  const bearer = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!(await compararSecreto(bearer, opciones.clave))) return json(401, { error: 'no_autorizado' })

  let senalId: unknown
  try {
    const cuerpo: unknown = JSON.parse(await req.text())
    senalId = typeof cuerpo === 'object' && cuerpo !== null ? (cuerpo as Fila)['senal_id'] : undefined
  } catch {
    return json(400, { error: 'pedido_invalido' })
  }
  if (typeof senalId !== 'string' || !UUID.test(senalId)) return json(400, { error: 'pedido_invalido' })

  try {
    const r = await redactarSenal(senalId, { db: opciones.db, claude: opciones.claude })
    if (r.estado === 'error') return json(500, { error: 'redactar_fallo' })
    if (r.estado === 'omitido') return json(200, { resultado: r.resultado, motivo: r.motivo })
    return json(200, { resultado: r.resultado })
  } catch {
    return json(500, { error: 'redactar_fallo' })
  }
}
