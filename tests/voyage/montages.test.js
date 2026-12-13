import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { montagesDepart } from '../../src/voyage/donnees/montagesDepart.js'

const pub = (f) => path.resolve(__dirname, '../../public' + f)

describe('montages de départ', () => {
  it('7 montages aux id uniques', () => {
    expect(montagesDepart).toHaveLength(7)
    expect(new Set(montagesDepart.map((m) => m.id)).size).toBe(7)
  })
  it('chaque montage a sa boucle légère et sa vignette', () => {
    for (const m of montagesDepart) {
      expect(m.type).toBe('montage')
      expect(fs.existsSync(pub(m.video)), m.video).toBe(true)
      expect(fs.existsSync(pub(m.img)), m.img).toBe(true)
      expect(fs.statSync(pub(m.video)).size).toBeLessThan(1.6 * 1024 * 1024)
    }
  })
})
