import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { creerMondeToi } from '../../src/voyage/mondes/toi.js'
import { creerTrajectoire } from '../../src/voyage/noyau/trajectoire.js'

const ctx = () => ({
  charger: () => { const t = new THREE.Texture(); t.userData.aspect = 9 / 16; return t },
  accent: '#22d3ee', clair: false, mobile: false, sansDom: true,
  donnees: { montages: [1, 2, 3].map((i) => ({ id: 'm' + i, type: 'montage', titre: 'M' + i, video: `/v${i}.mp4`, img: `/v${i}.webp` })) },
})

describe('monde toi', () => {
  it('respecte le contrat de monde', () => {
    const m = creerMondeToi(ctx())
    expect(m.nom).toBe('toi')
    expect(m.porte).toBeInstanceOf(THREE.Mesh)
    expect(m.porte.geometry).toBeInstanceOf(THREE.PlaneGeometry)
    expect(m.entree).toBeInstanceOf(THREE.Object3D)
    expect(m.cles[0].u).toBe(0)
    expect(m.cles.at(-1).u).toBe(1)
    expect(typeof m.activer).toBe('function')
  })

  it('finit à (0, 0, −1) dans le repère de la porte, regard vers −z', () => {
    const m = creerMondeToi(ctx())
    m.scene.updateMatrixWorld(true)
    const o = { position: new THREE.Vector3(), regard: new THREE.Vector3() }
    creerTrajectoire(m.cles).echantillonner(1, o)
    const local = m.porte.worldToLocal(o.position.clone())
    expect(local.distanceTo(new THREE.Vector3(0, 0, -1))).toBeLessThan(1e-6)
    const regardLocal = m.porte.worldToLocal(o.regard.clone()).sub(local)
    expect(regardLocal.z).toBeLessThan(0)
    expect(Math.abs(regardLocal.x) + Math.abs(regardLocal.y)).toBeLessThan(1e-6)
  })

  it('commence à (0, 0, −1) dans le repère de son entrée', () => {
    const m = creerMondeToi(ctx())
    m.scene.updateMatrixWorld(true)
    const o = { position: new THREE.Vector3(), regard: new THREE.Vector3() }
    creerTrajectoire(m.cles).echantillonner(0, o)
    expect(m.entree.worldToLocal(o.position.clone()).distanceTo(new THREE.Vector3(0, 0, -1))).toBeLessThan(1e-6)
  })

  it('viser : AXIS → axis, une photo → toi', () => {
    const m = creerMondeToi(ctx())
    m.scene.updateMatrixWorld(true)
    const rayon = new THREE.Raycaster()
    const tirer = (nom) => {
      const o = m.scene.getObjectByName(nom).getWorldPosition(new THREE.Vector3())
      rayon.set(o.clone().add(new THREE.Vector3(0, 0, 4)), new THREE.Vector3(0, 0, -1))
      return m.viser(rayon)
    }
    expect(tirer('axis')?.type).toBe('axis')
    expect(tirer('photo-1')?.type).toBe('toi')
    expect(tirer('photo-2')?.type).toBe('toi')
  })
})
