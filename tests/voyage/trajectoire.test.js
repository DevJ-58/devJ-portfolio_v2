import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { creerTrajectoire } from '../../src/voyage/noyau/trajectoire.js'

const cles = [
  { u: 0, pos: [0, 1.7, 4], regard: [0, 2, -6] },
  { u: 0.3, pos: [1.6, 1.8, 2], regard: [-3, 2, -6] },
  { u: 0.7, pos: [0, 2, -4], regard: [0, 2, -10] },
  { u: 1, pos: [0, 2, -9], regard: [0, 2, -16] },
]
const sortie = () => ({ position: new THREE.Vector3(), regard: new THREE.Vector3() })
const vec = (a) => new THREE.Vector3(...a)

describe('creerTrajectoire', () => {
  const t = creerTrajectoire(cles)

  it('commence et finit exactement sur les clés extrêmes', () => {
    const s = sortie()
    t.echantillonner(0, s)
    expect(s.position.distanceTo(vec(cles[0].pos))).toBeLessThan(1e-6)
    expect(s.regard.distanceTo(vec(cles[0].regard))).toBeLessThan(1e-6)
    t.echantillonner(1, s)
    expect(s.position.distanceTo(vec(cles[3].pos))).toBeLessThan(1e-6)
  })

  it('passe par les clés intermédiaires à leur u', () => {
    const s = sortie()
    t.echantillonner(0.3, s)
    expect(s.position.distanceTo(vec(cles[1].pos))).toBeLessThan(1e-6)
    t.echantillonner(0.7, s)
    expect(s.regard.distanceTo(vec(cles[2].regard))).toBeLessThan(1e-6)
  })

  it('est continue : aucun saut entre échantillons voisins', () => {
    const s = sortie(), prec = new THREE.Vector3()
    let total = 0, maxi = 0
    t.echantillonner(0, s); prec.copy(s.position)
    for (let i = 1; i <= 1000; i++) {
      t.echantillonner(i / 1000, s)
      const d = s.position.distanceTo(prec); total += d; maxi = Math.max(maxi, d); prec.copy(s.position)
    }
    expect(maxi).toBeLessThan(total * 0.05)
  })

  it('borne u hors de [0, 1]', () => {
    const a = sortie(), b = sortie()
    t.echantillonner(-1, a); t.echantillonner(0, b)
    expect(a.position.equals(b.position)).toBe(true)
    t.echantillonner(2, a); t.echantillonner(1, b)
    expect(a.position.equals(b.position)).toBe(true)
  })
})
