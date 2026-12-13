// TikTok de départ du monde « le contenu », en attendant la collection
// Créations administrable. Boucles muettes : outils/voyage/boucles.sh contenu.
const TIKTOK = 'https://www.tiktok.com/@_devj__'
const C = (id, titre, contexte) => ({
  id, type: 'contenu', titre, contexte, annee: null,
  video: `/asset/creations/videos/${id}.mp4`, img: `/asset/creations/videos/${id}.webp`, lien: TIKTOK,
})

export const contenusDepart = [
  C('aov-ne-scrolle-pas', 'Ne scrolle pas', 'Action ou Vérité'),
  C('axis-en-direct', 'AXIS en direct', 'AXIS'),
  C('aov-ep3', 'Demande en attente', 'Action ou Vérité'),
  C('aov-ep4', 'Le rendez-vous', 'Action ou Vérité'),
  C('axis-emmanuella', 'AXIS et Emmanuella', 'AXIS'),
  C('aov-ep5', "L'interrogatoire", 'Action ou Vérité'),
  C('aov-ep6', 'Les témoins', 'Action ou Vérité'),
  C('aov-esquive', "Le roi de l'esquive", 'Action ou Vérité'),
  C('aov-ep7', 'Le chamboulement', 'Action ou Vérité'),
  C('aov-revanche', 'La revanche', 'Action ou Vérité'),
]
