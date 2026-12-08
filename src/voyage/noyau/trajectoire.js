// Trajectoire de caméra en images clés : position et point regardé, interpolés
// par deux courbes CatmullRom (centripètes, sans boucles ni dépassements).
// Les clés sont placées sur leur `u` (0..1), pas sur la longueur de la courbe :
// le temps passé entre deux clés est celui qu'on a choisi, pas la distance.
import * as THREE from 'three'

export function creerTrajectoire(cles) {
  const n = cles.length
  const courbe = (champ) => new THREE.CatmullRomCurve3(cles.map((c) => new THREE.Vector3(...c[champ])), false, 'centripetal')
  const cPos = courbe('pos'), cRegard = courbe('regard')

  // u global → paramètre de la courbe (la clé i est au paramètre i / (n - 1))
  const parametre = (u) => {
    const v = Math.min(1, Math.max(0, u))
    let i = 0
    while (i < n - 2 && v > cles[i + 1].u) i += 1
    const a = cles[i].u, b = cles[i + 1].u
    const f = b > a ? (v - a) / (b - a) : 0
    return (i + Math.min(1, Math.max(0, f))) / (n - 1)
  }

  return {
    echantillonner(u, sortie) {
      const p = parametre(u)
      cPos.getPoint(p, sortie.position)
      cRegard.getPoint(p, sortie.regard)
    },
  }
}
