// Chargeur de textures du voyage : renvoie tout de suite une texture de secours
// (le titre en Fraunces sur un fond uni), remplacée par l'image dès qu'elle
// arrive. Une image qui échoue garde son secours : jamais d'écran noir.
import * as THREE from 'three'

function canvasTitre(titre, { fond, encre }) {
  const c = document.createElement('canvas'); c.width = 800; c.height = 500
  const g = c.getContext('2d')
  g.fillStyle = fond; g.fillRect(0, 0, 800, 500)
  g.fillStyle = encre; g.textAlign = 'center'; g.textBaseline = 'middle'
  let taille = 84
  g.font = `400 ${taille}px Fraunces, Georgia, serif`
  while (g.measureText(titre).width > 700 && taille > 30) { taille -= 4; g.font = `400 ${taille}px Fraunces, Georgia, serif` }
  g.fillText(titre, 400, 250)
  return c
}

export function creerChargeur({ fond = '#0b0f19', encre = '#f2f0ec' } = {}) {
  const chargeur = new THREE.ImageLoader(); chargeur.setCrossOrigin('anonymous')
  const textures = new Set()
  return {
    charger(url, titre = '', rappel) {
      const c = canvasTitre(titre || ' ', { fond, encre })
      const t = new THREE.Texture(c)
      t.colorSpace = THREE.SRGBColorSpace
      t.userData.aspect = c.width / c.height
      t.needsUpdate = true
      textures.add(t)
      if (url) {
        chargeur.load(url, (img) => {
          // la texture de secours est peut-être déjà sur le GPU à une autre taille :
          // on libère son stockage (immuable) pour qu'il soit réalloué à la taille de l'image
          t.dispose()
          t.image = img
          t.userData.aspect = img.width / img.height
          t.userData.chargee = true
          t.needsUpdate = true
          rappel?.(t)
        }, undefined, () => { t.userData.echec = true })
      }
      return t
    },
    liberer() { textures.forEach((t) => t.dispose()); textures.clear() },
  }
}
