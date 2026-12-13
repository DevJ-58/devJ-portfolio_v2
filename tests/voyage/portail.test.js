import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { cameraDeSortie, aFranchi } from '../../src/voyage/noyau/portail.js'

const objet = (x = 0, y = 0, z = 0, rotY = 0) => {
  const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.y = rotY; o.updateMatrixWorld(true); return o
}
const camera = (x, y, z) => {
  const c = new THREE.PerspectiveCamera(55, 1.6, 0.1, 100); c.position.set(x, y, z); c.lookAt(x, y, z - 5); c.updateMatrixWorld(true); return c
}

describe('cameraDeSortie', () => {
  it('ne change rien quand la porte et la sortie coïncident', () => {
    const camA = camera(0.3, 2, 1.5), camB = new THREE.PerspectiveCamera()
    cameraDeSortie(camA, objet(0, 2, 0), objet(0, 2, 0), camB)
    expect(camB.position.distanceTo(camA.position)).toBeLessThan(1e-6)
    expect(camB.quaternion.angleTo(camA.quaternion)).toBeLessThan(1e-6)
  })

  it('décale la caméra comme la sortie est décalée de la porte', () => {
    const camA = camera(0.3, 2, 1.5), camB = new THREE.PerspectiveCamera()
    cameraDeSortie(camA, objet(0, 2, -7.6), objet(0, 2, 6.4), camB)
    expect(camB.position.distanceTo(new THREE.Vector3(0.3, 2, 15.5))).toBeLessThan(1e-6)
  })

  it('tourne avec la sortie : devant la porte devient devant la sortie', () => {
    const camA = camera(0, 0, 1), camB = new THREE.PerspectiveCamera()
    const sortie = objet(10, 0, 0, Math.PI)
    cameraDeSortie(camA, objet(), sortie, camB)
    const local = sortie.worldToLocal(camB.position.clone())
    expect(local.distanceTo(new THREE.Vector3(0, 0, 1))).toBeLessThan(1e-6)
    expect(camB.position.distanceTo(new THREE.Vector3(10, 0, -1))).toBeLessThan(1e-6)
  })

  it('recopie la projection', () => {
    const camA = camera(0, 0, 1), camB = new THREE.PerspectiveCamera(30, 1, 1, 2)
    cameraDeSortie(camA, objet(), objet(), camB)
    expect(camB.projectionMatrix.equals(camA.projectionMatrix)).toBe(true)
  })
})

describe('aFranchi', () => {
  const porte = objet(0, 0, 0)
  const v = (x, y, z) => new THREE.Vector3(x, y, z)
  it("vrai en passant de l'avant vers l'arrière", () => expect(aFranchi(v(0, 0, 1), v(0, 0, -1), porte, 1.5, 1)).toBe(true))
  it("faux dans l'autre sens", () => expect(aFranchi(v(0, 0, -1), v(0, 0, 1), porte, 1.5, 1)).toBe(false))
  it('faux en passant à côté du cadre', () => expect(aFranchi(v(5, 0, 1), v(5, 0, -1), porte, 1.5, 1)).toBe(false))
  it('vrai même en sautant le plan en une seule image', () => expect(aFranchi(v(0, 0, 40), v(0, 0, -40), porte, 1.5, 1)).toBe(true))
  it("faux sans traverser le plan", () => expect(aFranchi(v(0, 0, 3), v(0, 0, 1), porte, 1.5, 1)).toBe(false))
})
