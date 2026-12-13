# Le voyage — refonte immersive du portfolio DevJ

Date : 8 décembre 2026 · Statut : en attente d'approbation
Branche : `claude/voyage-immersif` (demande de Fréjus : ne pas mêler ce
chantier au portfolio actuel tant qu'il n'est pas prêt).

## 1. Intention

Fréjus Kouadio (DevJ) ne fait pas que des sites : il est aussi designer
(affiches, visuels), monteur (motion, montages vidéo) et créateur de contenu
(TikTok @_devj__). Le portfolio actuel (/portfolio) ne le montre pas : c'est
une pile de dix sections remplies de petits textes (Hero, À propos, Parcours,
Compétences, Projets, GitHub, Offres et tarifs, Méthode, Contact, pied de
page). Il « fatigue » et ne fait rien ressentir.

Ce qu'il veut : que **le site lui-même** donne l'émotion d'un film de motion
design quand on le parcourt. Pas une vidéo : un voyage où l'on avance
concrètement dans l'espace, où chaque univers est **un monde qui s'ouvre**
dans le précédent et qui surprend par un design nouveau, et qui ne finit
jamais (le dernier monde ramène au premier). Le site est pour tout le monde
(recruteurs, clients, marques, curieux) : il doit faire ressentir qui il est
plutôt que tout dire.

Prototype validé par Fréjus : `/voyage-proto` (src/pages/VoyageProto.jsx),
la salle d'écrans dont un écran est une porte vivante sur la galerie
d'affiches, que la caméra traverse. Ce prototype fixe le niveau d'ambition et
la technique du passage ; il est jetable (code à réécrire proprement, page à
retirer avant fusion dans main).

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Un voyage continu en 5 mondes, dans cet ordre (validé) :
  1. **Le web** — la salle circulaire d'écrans (les projets web).
  2. **Le design** — une galerie papier claire d'affiches suspendues.
  3. **Le montage** — une salle de cinéma / de montage : pellicules, timeline
     au sol, écrans qui jouent ses montages.
  4. **Le contenu** — une chute verticale dans une colonne de téléphones qui
     jouent ses TikTok.
  5. **Toi** — un espace calme : sa silhouette, AXIS, une phrase, le contact ;
     une porte derrière ramène à la salle d'écrans du début (boucle infinie).
- Chaque monde s'ouvre **dans** le précédent, par un objet de ce monde, et
  chaque passage est différent (§5).
- On avance concrètement : une trajectoire de caméra dans l'espace, dont la
  direction change selon les mondes (en avant, de côté, vers le bas).
- **Aucun état statique** (exigence explicite) : même sans défilement, tout
  vit (sites qui défilent dans les écrans, affiches qui se balancent, vidéos
  qui jouent, caméra qui respire, grain de film, lumière qui bouge).
- Dans chaque monde on peut s'arrêter et explorer à la souris : survol qui
  réveille une œuvre, clic qui l'ouvre en détail (comme /projets).
- Le texte devient rare et grand : une phrase forte par monde (ex. « Je
  construis. », « Je compose. »). Les détails (parcours, diplômes,
  compétences, tarifs, méthode, GitHub) sortent du chemin principal mais
  restent accessibles à la demande (§6).
- Rendu au meilleur niveau possible (référence : sites primés Awwwards du
  type Igloo Inc) : passages par portails en perspective réelle,
  post-traitement (grain, aberration de couleur aux passages, profondeur de
  champ légère), son d'ambiance par monde et souffle aux passages.
- Les vraies créations de Fréjus, gérées par lui depuis l'admin (§7).

**Non-objectifs**
- Ce n'est pas une vidéo ni un défilement de diapos.
- Pas de refonte de l'espace AXIS (/experience) ni de la page d'accueil
  (onboarding) dans ce chantier.
- Pas d'intégration du lecteur TikTok officiel (lourd, casse l'ambiance).

**Anti-objectifs (échec même si « ça marche »)**
- Des transitions qui ne sont que des fondus / effets d'image entre deux
  écrans fixes (déjà refusé : « les transitions ne doivent pas être que ça »).
- Des moments figés où rien ne bouge.
- Une interface de nouveau remplie de petits textes.
- Un monde qui ressemble au précédent (« chaque monde doit surprendre »).
- Des saccades : la fluidité prime ; mieux vaut moins d'objets qu'un voyage
  qui rame.

## 3. Contraintes

- Stack existante : React 19, Vite, three 0.185, @react-three/fiber,
  @react-three/drei, @react-three/postprocessing, GSAP, Lenis, zustand,
  Firebase (Firestore + Storage). Déploiement Vercel depuis main.
- Identité DevJ : logo `</DevJ>`, Fraunces (serif) + Space Mono + Inter,
  couleur d'accent du thème choisi (store `utiliserTheme`, `accentVif` pour
  le décor, `accent` pour le texte).
- Modes clair et sombre du portfolio : le voyage les respecte (l'UI HTML suit
  le mode ; chaque monde a une version claire et une sombre cohérentes, ou
  une ambiance propre au monde dont seuls l'UI et l'accent suivent le mode —
  voir §9).
- Règle du portfolio : **pas de dégradés dans l'UI** (HTML/CSS). Les lueurs
  calculées dans la 3D sont permises si elles servent la scène (sans cœur
  blanc, déjà refusé sur /projets).
- Pas de particules décoratives flottantes (refusées sur /projets).
- Accessibilité / repli : `prefers-reduced-motion`, absence de WebGL ou
  appareil trop faible → une version « lecture » sobre (l'actuel portfolio
  allégé, §6).
- Mobile : le voyage doit fonctionner au doigt (glisser pour avancer, toucher
  pour ouvrir), avec une qualité adaptée.
- Ne pas accéder directement à la base Firestore de production pendant le
  développement ; tester avec des données simulées (routes Playwright).

## 4. Approches envisagées et choix

| Approche | Principe | Compromis |
|---|---|---|
| A. Un seul monde 3D continu | Une caméra sur un chemin qui relie tous les lieux d'un même espace | Continuité totale, mais très lourd, et les affiches / vidéos verticales s'y prêtent mal |
| B. Scènes plein écran enchaînées | Chaque univers est un tableau, transitions shader entre tableaux | Léger, mais effet « diapos » : refusé par Fréjus après le premier prototype |
| **C. Hybride (choisi)** | Un moteur unique ; chaque univers est un vrai lieu 3D adapté à ce qu'il montre ; on passe d'un lieu à l'autre par un **portail** (objet du lieu courant qui montre le lieu suivant en perspective réelle) que la caméra traverse | Le plus exigeant à régler, mais c'est exactement « monde 3D qu'on explore » + « monde qui s'ouvre » |

Choix de Fréjus : C, validé sur le second prototype (« oui ça me plaît »).

## 5. Les mondes et leurs passages

Chaque monde a : un lieu, une direction de mouvement, une vie permanente,
des interactions, une phrase, et un portail de sortie différent.

1. **Le web** — salle circulaire d'écrans de nuit (reprise du langage de
   /projets). Vie : chaque écran fait défiler son site, le mur tourne,
   silhouette au centre. Mouvement : flânerie puis course en avant.
   Interaction : survol = l'écran avance ; clic = fiche projet (réutiliser
   `ProjectDetailOverlay`). Phrase : « Je construis. »
   **Sortie** : un écran devient une porte vivante sur la galerie ; le mur
   s'écarte, la salle s'éteint, la caméra traverse (validé par le prototype).
2. **Le design** — galerie papier claire, affiches suspendues à des fils.
   Mouvement : on avance en ondulant entre les affiches. Vie : balancement,
   lumière qui glisse sur le papier. Interaction : survol = l'affiche se
   tourne vers toi ; clic = l'affiche en grand avec titre/contexte/année.
   Phrase : « Je compose. »
   **Sortie** : une affiche se déplie comme une porte de papier (géométrie
   pliée), derrière il fait noir.
3. **Le montage** — salle sombre de montage/cinéma : pellicules, timeline
   au sol que la caméra suit (mouvement latéral), écrans vidéo qui jouent ses
   montages (boucles muettes). Interaction : survol = la vidéo s'avance et
   s'éclaire ; clic = lecture plus grande, lien vers la version complète.
   **Sortie** : une vidéo grossit et éclate en pixels qui forment le monde
   suivant.
4. **Le contenu** — chute verticale dans une colonne de téléphones qui jouent
   ses TikTok (mouvement vers le bas). Interaction : survol/clic comme
   ci-dessus, lien vers TikTok @_devj__.
   **Sortie** : au fond, l'écran d'un téléphone s'élargit jusqu'à devenir
   l'espace « Toi ».
5. **Toi** — espace calme et vivant : silhouette ou avatar, AXIS, une
   phrase forte, accès au contact et aux détails (§6). Derrière, une porte
   montre la salle d'écrans du début ; la franchir relance le voyage (boucle).

Les phrases des mondes 3 à 5 restent à écrire (proposition à soumettre à
Fréjus pendant la construction).

## 6. Le reste du portfolio (hors chemin principal)

- Les contenus actuels (À propos, Parcours, Compétences, GitHub, Offres et
  tarifs, Méthode, Contact) ne sont plus des sections sur le chemin. Ils
  sont accessibles depuis une petite barre permanente et discrète (logo,
  « Infos », mode clair/sombre, son on/off, contact) qui ouvre un panneau
  plein écran sobre, et depuis le monde « Toi ».
- AXIS reste disponible (bouton existant `AxisBouton`) pour répondre aux
  questions.
- La version « lecture » (repli) reprend l'actuel portfolio, allégé.
- `/projets` (salle zootrope) reste l'index complet des projets web,
  accessible depuis le monde 1 ; son plongeon d'intro est à ralentir
  (demande séparée de Fréjus, petite retouche à faire en premier).

## 7. Les créations (nouveau contenu géré par Fréjus)

- Nouvelle collection Firestore « créations », gérée depuis l'admin existant
  (src/admin/EspaceAdmin.jsx), sur le modèle des projets.
- Champs : type (`affiche` | `montage` | `contenu`), titre, contexte/client,
  année, ordre, visible, image (affiche ou vignette), vidéo courte en boucle
  muette (montage/contenu), lien externe (TikTok, YouTube…).
- Images : téléversement existant (src/services/televersement.js, WebP).
  Vidéos : Firebase Storage. Fréjus pense que le stockage fonctionne (ses
  images de projets s'envoient) ; le constructeur le vérifie au début (le
  téléversement d'images renvoie `mode: 'stockage'` ou `'integre'`). Si
  Storage n'est pas disponible, repli sur Cloudinary (offre gratuite), à
  confirmer avec Fréjus. Format MP4 H.264 court et léger ; pas de repli
  « intégré au document » pour les vidéos.
- Sources de départ :
  - **Affiches** : 20 visuels fournis par Fréjus le 8/12 (Chez Momo, AfriStay
    — flyers, cartes, posts —, Ya Bon Prix, Honodev, ses propres affiches
    DevJ), rangés en WebP dans `public/asset/creations/` comme contenu de
    départ, à importer ensuite dans la collection « créations ».
  - **Vidéos** : Fréjus autorise la publication de ses vidéos TikTok (dont les
    montages déjà produits : présentation AXIS, épisodes Action ou Vérité,
    AirScan). Le constructeur retient une seule version par vidéo (la plus
    récente : `presentation-axis-tiktok-v3`, épisodes finaux) et en tire des
    boucles courtes muettes.
  - Ses fichiers TikTok d'origine restent à fournir ; en attendant, les
    montages ci-dessus suffisent pour construire les mondes 3 et 4.
- Tant qu'une catégorie est vide, son monde s'affiche quand même avec ce qui
  existe (pas de monde cassé).

## 8. Comment c'est fait (décisions prises)

- Moteur : un seul rendu WebGL (React Three Fiber, déjà installé), chaque
  monde est une scène ; les portails rendent la scène suivante dans une
  texture projetée en coordonnées écran sur la surface du portail
  (technique du prototype ; MeshPortalMaterial de drei est une option).
- Une trajectoire de caméra unique, pilotée par une progression continue
  (molette / glisser / clavier), avec inertie ; la progression boucle.
- Chorégraphie des caméras et animations : Theatre.js (nouvelle dépendance)
  pour régler les mouvements sur une timeline à images clés.
- Post-traitement : grain de film, aberration de couleur liée à la vitesse et
  aux passages, profondeur de champ légère.
- Son : Web Audio, ambiance par monde + souffle aux passages, coupé par
  défaut jusqu'au premier geste ou bouton son, toujours coupable.
- Qualité adaptative selon l'appareil (résolution, nombre d'objets, effets).
- Textures compressées et vidéos courtes ; ne charger un monde que quand on
  s'en approche.
- Route : le voyage remplace le contenu de `/portfolio`.
- Theatre.js *(choix de Claude)* : outil de réglage en développement
  seulement ; les trajectoires sont exportées en JSON et lues en production.
  Si sa compatibilité avec React 19 / R3F 9 ne tient pas (à vérifier en
  premier), on passe à des timelines GSAP sur des courbes (CatmullRom), sans
  changer le résultat visé. Fréjus n'a pas à éditer les images clés.
- `/experience` *(choix de Claude)* : garde le composant `Portfolio` actuel
  tel quel (AXIS y navigue entre les sections). La version « lecture » du
  voyage est une copie séparée et allégée de ce composant (sans Offres et
  tarifs ni Méthode sur le chemin, contenus repliés), pour ne rien casser
  dans /experience.
- Monde « Toi » *(choix de Claude)* : la silhouette est le détourage photo
  de Fréjus (images déjà fournies dans videos/axis et public), posée dans la
  scène avec un léger mouvement ; AXIS est l'avatar 3D existant
  (`AvatarAxis`), vivant (regard, respiration). Cliquer sur AXIS mène à
  /experience pour lui parler ; pas de conversation intégrée dans le voyage
  (trop lourd pour ce chantier).
- Son *(choix de Claude)* : ambiances et souffles libres de droits (CC0) ou
  synthétisés en Web Audio ; aucun achat de licence.
- Validation *(choix de Claude)* : chaque monde est montré à Fréjus en vidéo
  de démonstration (comme les prototypes) et, si Vercel en crée, sur l'aperçu
  de la branche de travail ; on n'enchaîne pas le monde suivant sans son
  accord.

## 9. Laissé au constructeur

- Organisation du code, découpage en composants, gestion d'état.
- Valeurs fines (vitesses, distances, durées), tant que le résultat respecte
  les anti-objectifs.
- Comment chaque monde se décline en mode clair / sombre (proposition à
  montrer à Fréjus sur le premier monde construit).
- Seuils de qualité adaptative et du repli « lecture ».
- Format exact des textures compressées et des vidéos.
- Ordre de construction ; recommandation : retouche du plongeon de /projets,
  puis socle (moteur, trajectoire, portails, post-traitement), puis mondes
  un par un avec validation de Fréjus sur chacun, puis admin « créations »,
  puis son, repli, mobile et performance.
