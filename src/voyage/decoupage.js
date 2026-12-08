// Situe une progression (0..somme des longueurs) dans la suite des mondes.
// Le monde courant ne dépend que de la position : reculer à travers une porte
// ramène au monde précédent, sauter une porte en une image change de monde.
export function decouper(pos, mondes) {
  let debut = 0
  for (let index = 0; index < mondes.length; index++) {
    const L = mondes[index].longueur
    if (pos < debut + L || index === mondes.length - 1) return { index, u: Math.min(1, Math.max(0, (pos - debut) / L)) }
    debut += L
  }
  return { index: 0, u: 0 }
}
