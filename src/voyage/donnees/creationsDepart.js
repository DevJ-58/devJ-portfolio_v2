// Affiches de départ du monde « design », en attendant la collection Créations
// administrable. Les images vivent dans public/asset/creations/.
const A = (fichier, titre, contexte) => ({ id: fichier, type: 'affiche', titre, contexte, annee: null, img: `/asset/creations/${fichier}.webp` })

export const creationsDepart = [
  A('chez-momo-sinfra', 'Chez Momo — Sinfra', 'Chez Momo'),
  A('devj-designer-graphique', 'DevJ — Designer graphique', 'DevJ'),
  A('honodev-solutions-web', 'Honodev — Solutions web', 'Honodev'),
  A('afristay-flyer-developper', 'AfriStay — Flyer', 'AfriStay'),
  A('frejus-dev-uiux', 'Dev & UI/UX Designer', 'DevJ'),
  A('afristay-carte-verso', 'AfriStay — Carte (verso)', 'AfriStay'),
  A('afristay-carte-recto', 'AfriStay — Carte (recto)', 'AfriStay'),
  A('afristay-flyer-abonnement', 'AfriStay — Abonnements', 'AfriStay'),
  A('afristay-hotel-quoi', 'AfriStay — Ton hôtel… quoi ?', 'AfriStay'),
  A('afristay-inscris-ton-hotel', 'AfriStay — Inscris ton hôtel', 'AfriStay'),
  A('afristay-ton-hotel-est-ou', 'AfriStay — Ton hôtel est où ?', 'AfriStay'),
  A('afristay-trouvez-hotel', "AfriStay — Trouvez l'hôtel", 'AfriStay'),
  A('afristay-independance', 'AfriStay — Indépendance', 'AfriStay'),
  A('yabonprix-1-jour', 'Ya Bon Prix — J-1', 'Ya Bon Prix'),
  A('afristay-facebook-tiktok', 'AfriStay — Facebook & TikTok', 'AfriStay'),
  A('afristay-facebook-tiktok-2', 'AfriStay — Facebook & TikTok (2)', 'AfriStay'),
  A('afristay-bon-mois-aout', "AfriStay — Bon mois d'août", 'AfriStay'),
  A('frejus-cadre-facebook', 'Fréjus — Cadre Facebook', 'DevJ'),
  A('afristay-visibilite', 'AfriStay — Visibilité', 'AfriStay'),
  A('yabonprix-picnic-world', 'Ya Bon Prix × Picnic World', 'Ya Bon Prix'),
]
