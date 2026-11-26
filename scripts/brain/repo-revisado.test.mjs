import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { describe, expect, it, vi } from 'vitest'

import { raizDelScript, textoRama } from './repo-revisado.mjs'

const ABREV = ['rev-parse', '--abbrev-ref', 'HEAD']
const CORTO = ['rev-parse', '--short', 'HEAD']
const mismo = (a, b) => JSON.stringify(a) === JSON.stringify(b)

describe('repo-revisado', () => {
  it('C3 · en una rama devuelve su nombre', () => {
    const git = vi.fn((args) => (mismo(args, ABREV) ? { status: 0, stdout: 'rama-de-prueba\n' } : { status: 1, stdout: '' }))
    expect(textoRama('/x', git)).toBe('rama-de-prueba')
    expect(git).toHaveBeenCalledWith(ABREV, '/x')
    expect(git.mock.calls.every((c) => c[1] === '/x')).toBe(true)
  })

  it('C4 · en HEAD separado dice ninguna con el sha corto', () => {
    const git = vi.fn((args) => {
      if (mismo(args, ABREV)) return { status: 0, stdout: 'HEAD\n' }
      if (mismo(args, CORTO)) return { status: 0, stdout: 'abc1234\n' }
      return { status: 1, stdout: '' }
    })
    expect(textoRama('/x', git)).toBe('ninguna (HEAD abc1234)')
  })

  it('C5 · sin git, fuera de un repo o sin respuesta dice desconocida', () => {
    const fallos = [
      () => ({ status: 128, stdout: '' }),
      () => {
        throw new Error('spawn git ENOENT')
      },
      () => ({ status: 0, stdout: '' }),
    ]
    for (const git of fallos) {
      expect(() => textoRama('/x', git)).not.toThrow()
      expect(textoRama('/x', git)).toBe('desconocida')
    }
  })

  it('C6 · HEAD separado sin sha legible dice desconocida', () => {
    const git = (args) => (mismo(args, ABREV) ? { status: 0, stdout: 'HEAD\n' } : { status: 1, stdout: '' })
    expect(textoRama('/x', git)).toBe('desconocida')
  })

  it('C7 · la raíz es dos carpetas arriba del script', () => {
    const url = pathToFileURL(path.join(os.tmpdir(), 'repo-x', 'scripts', 'brain', 'verificar-brain.mjs')).href
    expect(raizDelScript(url)).toBe(path.join(os.tmpdir(), 'repo-x'))
  })
})
