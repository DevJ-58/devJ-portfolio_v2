import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { estPassee } from '../../src/voyage/noyau/portail.js'
import { webgl2Dispo } from '../../src/voyage/webgl.js'
import { FRAG_FINAL } from '../../src/voyage/noyau/postTraitement.js'

const porte = () => { const p = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); p.position.set(0, 2, -7); p.updateMatrixWorld(true); return p }

describe('revue finale', () => {
  it('la porte est passée dès que la caméra est plus près que son plan proche', () => {
    // à 0.03 devant la porte, avec near = 0.05, la porte est déjà coupée par le plan proche
    expect(estPassee(porte(), new THREE.Vector3(0, 2, -6.97), 0.05, 0.9)).toBe(true)
    expect(estPassee(porte(), new THREE.Vector3(0, 2, -6.5), 0.05, 0.9)).toBe(false)
    expect(estPassee(porte(), new THREE.Vector3(0, 2, -7.5), 0.05, 0)).toBe(false) // pas d'approche : pas de passage
  })

  it('le voyage exige WebGL 2 (three ≥ r163 refuse WebGL 1)', () => {
    const toile = (types) => ({ getContext: (t) => (types.includes(t) ? {} : null) })
    expect(webgl2Dispo(() => toile(['webgl']))).toBe(false)
    expect(webgl2Dispo(() => toile(['webgl2', 'webgl']))).toBe(true)
    expect(webgl2Dispo(() => { throw new Error('pas de canvas') })).toBe(false)
  })

  it("la passe finale encode la couleur pour l'écran (sRGB)", () => {
    expect(FRAG_FINAL).toMatch(/#include <colorspace_fragment>/)
  })
})
