import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { creerMondeContenu } from '../../src/voyage/mondes/contenu.js'
import { creerTrajectoire } from '../../src/voyage/noyau/trajectoire.js'

const ctx = () => ({
  charger: () => { const t = new THREE.Texture(); t.userData.aspect = 9 / 16; return t },
  accent: '#22d3ee', clair: false, mobile: false, sansDom: true,
  donnees: { contenus: [1, 2, 3].map((i) => ({ id: 'm' + i, type: 'contenu', titre: 'M' + i, video: `/v${i}.mp4`, img: `/v${i}.webp` })) },
})

describe('monde contenu', () => {
  it('respecte le contrat de monde', () => {
    const m = creerMondeContenu(ctx())
    expect(m.nom).toBe('contenu')
    expect(m.porte).toBeInstanceOf(THREE.Mesh)
    expect(m.porte.geometry).toBeInstanceOf(THREE.PlaneGeometry)
    expect(m.entree).toBeInstanceOf(THREE.Object3D)
    expect(m.cles[0].u).toBe(0)
    expect(m.cles.at(-1).u).toBe(1)
    expect(typeof m.activer).toBe('function')
  })

  it('finit à (0, 0, −1) dans le repère de la porte, regard vers −z', () => {
    const m = creerMondeContenu(ctx())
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
    const m = creerMondeContenu(ctx())
    m.scene.updateMatrixWorld(true)
    const o = { position: new THREE.Vector3(), regard: new THREE.Vector3() }
    creerTrajectoire(m.cles).echantillonner(0, o)
    expect(m.entree.worldToLocal(o.position.clone()).distanceTo(new THREE.Vector3(0, 0, -1))).toBeLessThan(1e-6)
  })

  it('ne regarde jamais à la verticale (lookAt avec haut = +y)', () => {
    const m = creerMondeContenu(ctx())
    const traj = creerTrajectoire(m.cles)
    const o = { position: new THREE.Vector3(), regard: new THREE.Vector3() }
    for (let k = 0; k <= 200; k++) {
      traj.echantillonner(k / 200, o)
      const d = o.regard.clone().sub(o.position)
      expect(Math.hypot(d.x, d.z), `u = ${k / 200}`).toBeGreaterThanOrEqual(0.15 * Math.abs(d.y))
    }
  })

  it('descend : le fond du puits est bien plus bas que l\'entrée', () => {
    const m = creerMondeContenu(ctx())
    m.scene.updateMatrixWorld(true)
    const bas = m.porte.getWorldPosition(new THREE.Vector3()).y
    const haut = m.entree.getWorldPosition(new THREE.Vector3()).y
    expect(haut - bas).toBeGreaterThan(30)
  })
})
