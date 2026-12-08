import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { contenusDepart } from '../../src/voyage/donnees/contenusDepart.js'

const pub = (f) => path.resolve(__dirname, '../../public' + f)

describe('contenus de départ', () => {
  it('10 contenus aux id uniques', () => {
    expect(contenusDepart).toHaveLength(10)
    expect(new Set(contenusDepart.map((m) => m.id)).size).toBe(10)
  })
  it('chaque contenu a sa boucle légère et sa vignette', () => {
    for (const m of contenusDepart) {
      expect(m.type).toBe('contenu')
      expect(fs.existsSync(pub(m.video)), m.video).toBe(true)
      expect(fs.existsSync(pub(m.img)), m.img).toBe(true)
      expect(fs.statSync(pub(m.video)).size).toBeLessThan(1.6 * 1024 * 1024)
    }
  })
})
