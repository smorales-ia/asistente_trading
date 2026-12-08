// Hash canónico (RF-02 · RNF-02): JSON canónico (claves ordenadas en todos los niveles, sin espacios) y sha256 en
// hexadecimal minúsculo. No cambia con el orden de las claves y cambia si cambia cualquier valor. Usa Web Crypto
// (`globalThis.crypto.subtle`), que traen Node 22, Deno y el navegador: sin imports `node:*`, `npm:*` ni `jsr:*` (RT-01).

interface WebCrypto {
  subtle: { digest(algoritmo: string, datos: Uint8Array): Promise<ArrayBuffer> }
}
interface Codificador {
  encode(texto: string): Uint8Array
}
interface Plataforma {
  crypto: WebCrypto
  TextEncoder: new () => Codificador
}

/** Texto JSON canónico de `valor`. Las claves se ordenan por código UTF-16; `undefined` en un objeto se omite. */
export function canonicalJson(valor: unknown): string {
  if (valor === null) return 'null'
  switch (typeof valor) {
    case 'boolean':
      return valor ? 'true' : 'false'
    case 'number':
      if (!Number.isFinite(valor)) throw new TypeError(`canonicalJson: número no finito (${valor})`)
      return JSON.stringify(valor)
    case 'string':
      return JSON.stringify(valor)
    case 'object': {
      if (Array.isArray(valor)) return `[${valor.map((v) => (v === undefined ? 'null' : canonicalJson(v))).join(',')}]`
      const obj = valor as Record<string, unknown>
      const partes: string[] = []
      for (const k of Object.keys(obj).sort()) {
        if (obj[k] === undefined) continue
        partes.push(`${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
      }
      return `{${partes.join(',')}}`
    }
    default:
      throw new TypeError(`canonicalJson: tipo no admitido (${typeof valor})`)
  }
}

/** sha256 hexadecimal del JSON canónico de `valor`. */
export async function canonicalHash(valor: unknown): Promise<string> {
  const plataforma = globalThis as unknown as Plataforma
  const bytes = new plataforma.TextEncoder().encode(canonicalJson(valor))
  const digest = await plataforma.crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}
