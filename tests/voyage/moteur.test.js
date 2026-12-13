import { describe, it, expect } from 'vitest'
import { decouper } from '../../src/voyage/decoupage.js'

const mondes = [{ longueur: 1 }, { longueur: 1 }]

describe('decouper', () => {
  it('situe la progression dans le premier monde', () => {
    expect(decouper(0.5, mondes)).toEqual({ index: 0, u: 0.5 })
  })
  it('situe la progression dans le second monde', () => {
    const r = decouper(1.25, mondes)
    expect(r.index).toBe(1); expect(r.u).toBeCloseTo(0.25, 9)
  })
  it('reste dans le dernier monde jusqu’à la fin', () => {
    const r = decouper(1.999, mondes)
    expect(r.index).toBe(1); expect(r.u).toBeCloseTo(0.999, 6)
  })
  it('revient au monde précédent en reculant (ne dépend que de la position)', () => {
    expect(decouper(1.1, mondes).index).toBe(1)
    expect(decouper(0.9, mondes).index).toBe(0)
  })
  it('respecte des longueurs différentes', () => {
    const r = decouper(1.6, [{ longueur: 1.2 }, { longueur: 0.8 }])
    expect(r.index).toBe(1); expect(r.u).toBeCloseTo(0.5, 9)
  })
})
