import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { creerFond, STYLES_FOND } from '../../src/voyage/noyau/fond.js'

describe('fonds animés', () => {
  it('un style par monde, chacun un ciel en shader qui suit la caméra', () => {
    expect(STYLES_FOND).toEqual(['ecrans', 'trame', 'onde', 'flux', 'calme'])
    for (const style of STYLES_FOND) {
      const f = creerFond(style, { accent: '#22d3ee', clair: false })
      expect(f.mesh.material).toBeInstanceOf(THREE.ShaderMaterial)
      expect(f.mesh.frustumCulled).toBe(false)
      expect(f.mesh.renderOrder).toBeLessThan(0)
      const cam = new THREE.PerspectiveCamera(); cam.position.set(3, -20, 7)
      f.mesh.onBeforeRender(null, null, cam)
      expect(f.mesh.position.toArray()).toEqual([3, -20, 7])
      f.liberer()
    }
  })

  it('le temps avance et le mode clair change les couleurs', () => {
    const f = creerFond('ecrans', { accent: '#22d3ee', clair: false })
    const u = f.mesh.material.uniforms
    const sombre = u.fond.value.clone()
    f.mettreAJour(12.5)
    expect(u.temps.value).toBe(12.5)
    f.appliquerMode(true)
    expect(u.fond.value.equals(sombre)).toBe(false)
  })

  it('le flux sait habiller une paroi (cylindre) avec sa brume', () => {
    const f = creerFond('flux', { accent: '#22d3ee', clair: false })
    const m = f.materiauParoi({ rayon: 4.2, brume: [6, 26] })
    expect(m).toBeInstanceOf(THREE.ShaderMaterial)
    expect(m.side).toBe(THREE.BackSide)
    f.appliquerMode(true)
    expect(m.uniforms.fond.value.equals(f.mesh.material.uniforms.fond.value)).toBe(true)
  })

  it('style inconnu : erreur claire', () => {
    expect(() => creerFond('rien', {})).toThrow(/rien/)
  })
})
