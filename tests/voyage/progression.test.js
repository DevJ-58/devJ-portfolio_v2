import { describe, it, expect } from 'vitest'
import { creerProgression } from '../../src/voyage/noyau/progression.js'

const converger = (p, n = 400) => { let r; for (let i = 0; i < n; i++) r = p.avancer(1 / 60); return r }

describe('creerProgression', () => {
  it('converge vers la cible poussée', () => {
    const p = creerProgression({ longueur: 3 })
    p.pousser(1)
    converger(p, 200)
    expect(Math.abs(p.pos - 1)).toBeLessThan(1e-3)
  })

  it('boucle au-delà de la longueur et compte les tours', () => {
    const p = creerProgression({ longueur: 3 })
    p.pousser(3.5)
    const r = converger(p)
    expect(p.pos).toBeCloseTo(0.5, 3)
    expect(r.tours).toBe(1)
  })

  it('recule sous zéro en repartant de la fin', () => {
    const p = creerProgression({ longueur: 3 })
    p.pousser(-0.25)
    converger(p)
    expect(p.pos).toBeCloseTo(2.75, 3)
  })

  it('borne dt : un onglet resté caché ne fait pas sauter le voyage', () => {
    const a = creerProgression({ longueur: 3 }), b = creerProgression({ longueur: 3 })
    a.pousser(1); b.pousser(1)
    a.avancer(10); b.avancer(0.05)
    expect(a.pos).toBe(b.pos)
  })

  it('donne une vitesse signée', () => {
    const p = creerProgression({ longueur: 3 })
    p.pousser(1)
    expect(p.avancer(1 / 60).vitesse).toBeGreaterThan(0)
    p.pousser(-2)
    converger(p, 30)
    expect(p.avancer(1 / 60).vitesse).toBeLessThan(0)
  })

  it('aller prend le plus court chemin modulo la longueur', () => {
    const p = creerProgression({ longueur: 3 })
    p.pousser(0.1); converger(p)
    p.aller(2.9)
    converger(p)
    expect(p.pos).toBeCloseTo(2.9, 3)
    // on a reculé de 0.2, pas avancé de 2.8 : aucun tour complet
    expect(p.avancer(1 / 60).tours).toBe(-1)
  })
})
