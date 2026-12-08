// Montages de départ du monde « le montage », en attendant la collection
// Créations administrable. Boucles muettes générées par outils/voyage/boucles.sh.
const TIKTOK = 'https://www.tiktok.com/@_devj__'
const M = (id, titre, contexte) => ({
  id, type: 'montage', titre, contexte, annee: null,
  video: `/asset/creations/videos/${id}.mp4`, img: `/asset/creations/videos/${id}.webp`, lien: TIKTOK,
})

export const montagesDepart = [
  M('axis-presentation', 'AXIS — Présentation', 'AXIS'),
  M('axis-projets', 'AXIS présente les projets', 'AXIS'),
  M('aov-la-reponse', 'Action ou Vérité — La réponse', 'Action ou Vérité'),
  M('aov-le-duel', 'Action ou Vérité — Le duel', 'Action ou Vérité'),
  M('aov-le-choix', 'Action ou Vérité — Le choix', 'Action ou Vérité'),
  M('aov-la-rencontre', 'Action ou Vérité — La rencontre', 'Action ou Vérité'),
  M('airscan-ep1', 'AirScan — Épisode 1', 'AirScan'),
]
