// Progression continue du voyage : la molette pousse une cible, la position
// la rejoint avec inertie. La valeur brute n'est jamais bouclée (pas de saut
// au passage de la boucle) ; `pos` en est le modulo positif dans [0, longueur).
const DT_MAX = 0.05

export function creerProgression({ longueur, inertie = 6 }) {
  let cible = 0
  let valeur = 0
  const modulo = (x) => ((x % longueur) + longueur) % longueur

  return {
    pousser(delta) { cible += delta },
    aller(destination) {
      // plus court chemin entre la position actuelle et la destination, modulo la longueur
      let d = modulo(destination) - modulo(valeur)
      if (d > longueur / 2) d -= longueur
      if (d < -longueur / 2) d += longueur
      cible = valeur + d
    },
    avancer(dt) {
      const pas = Math.min(DT_MAX, Math.max(0, dt))
      const avant = valeur
      valeur += (cible - valeur) * (1 - Math.exp(-inertie * pas))
      return { pos: modulo(valeur), vitesse: pas > 0 ? (valeur - avant) / pas : 0, tours: Math.floor(valeur / longueur) }
    },
    get pos() { return modulo(valeur) },
  }
}
