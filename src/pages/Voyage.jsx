// /portfolio : le voyage. Un film qu'on parcourt — chaque monde s'ouvre sur le
// suivant. L'interface reste rare : une barre discrète, la phrase du monde,
// une étiquette au survol et des panneaux qu'on ouvre à la demande.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import usePortfolioData from '@/hooks/usePortfolioData'
import utiliserTheme from '@/store/utiliserTheme'
import ProjectDetailOverlay from '@/composants/ui/projets3d/ProjectDetailOverlay'
import PortfolioPage from '@/pages/PortfolioPage'
import { ScrollTrigger } from '@/composants/portfolio/moteur/gsap'
import { variablesTheme } from '@/composants/portfolio/moteur/contexte'
import { competencesParDefaut, normaliserCompetences } from '@/composants/portfolio/donnees'
import APropos from '@/composants/portfolio/sections/APropos'
import Parcours from '@/composants/portfolio/sections/Parcours'
import Competences from '@/composants/portfolio/sections/Competences'
import Contact from '@/composants/portfolio/sections/Contact'
import { creerMoteur } from '@/voyage/moteur'
import { webgl2Dispo } from '@/voyage/webgl'
import { creerMondeWeb } from '@/voyage/mondes/web'
import { creerMondeDesign } from '@/voyage/mondes/design'
import { creationsDepart } from '@/voyage/donnees/creationsDepart'
import { creerMondeMontage } from '@/voyage/mondes/montage'
import { creerMondeContenu } from '@/voyage/mondes/contenu'
import { creerMondeToi } from '@/voyage/mondes/toi'
import '@/composants/portfolio/portfolio.css'
import './voyage.css'

const MONDES = [
  { fabrique: creerMondeWeb, numero: '01 — Le web', phrase: 'Je construis.', cote: 'gauche' },
  { fabrique: creerMondeDesign, numero: '02 — Le design', phrase: 'Je compose.', cote: 'droite' },
  { fabrique: creerMondeMontage, numero: '03 — Le montage', phrase: 'Je monte.', cote: 'gauche' },
  { fabrique: creerMondeContenu, numero: '04 — Le contenu', phrase: 'Je raconte.', cote: 'droite' },
  { fabrique: creerMondeToi, numero: '05 — Toi', phrase: 'Et toi ?', cote: 'gauche', tenir: true, appel: 'Parlons de ton projet' },
]
const ETIQUETTES = {
  projet: (d) => [d.type || 'Projet', 'Voir le projet'],
  affiche: (d) => [d.contexte || 'Affiche', "Voir l'affiche"],
  montage: (d) => [d.contexte || 'Montage', 'Voir le montage'],
  contenu: (d) => [d.contexte || 'TikTok', 'Voir la vidéo'],
  toi: () => ['À propos', 'Me découvrir'],
  axis: () => ['Assistant IA', 'Parler à AXIS'],
}
const COULEURS_TYPE = { frontend: '#5DCAA5', fullstack: '#378ADD', ia: '#D4537E', impact: '#EF9F27' }


// la phrase d'un monde : monte de 0.05 à 0.15, reste, descend de 0.35 à 0.45
const opacitePhrase = (u) => Math.max(0, Math.min(1, (u - 0.05) / 0.1, (0.45 - u) / 0.1))
// « Toi » : la phrase et son bouton restent tant qu'on est devant Fréjus et AXIS
const opaciteTenue = (u) => Math.max(0, Math.min(1, (u - 0.05) / 0.1, (0.72 - u) / 0.08))

function PanneauInfos({ section, eff, clair, competences, onFermer }) {
  const [defileur, setDefileur] = useState(null)
  const pret = !!defileur
  // les sections animent leur défilement dans ce panneau : il est déclaré
  // avant qu'elles ne soient montées (elles attendent `pret`)
  const accrocher = useCallback((el) => {
    if (!el) return
    ScrollTrigger.defaults({ scroller: el })
    setDefileur(el)
  }, [])
  useEffect(() => () => ScrollTrigger.defaults({ scroller: window }), [])
  useEffect(() => {
    if (!pret) return
    const t = setTimeout(() => {
      ScrollTrigger.refresh()
      if (section) document.getElementById(`pf-${section}`)?.scrollIntoView()
    }, 250)
    return () => clearTimeout(t)
  }, [pret, section])
  return (
    <div className="vy-panneau-cadre" role="dialog" aria-modal="true" aria-label="Infos">
      <div ref={accrocher} className={`pf-wrap vy-panneau ${clair ? 'est-clair' : 'est-sombre'}`} style={variablesTheme(eff, clair)}>
        <div className="pf-contenu">
          {pret && (<><APropos /><Parcours /><Competences competences={competences} /><Contact /></>)}
        </div>
      </div>
      <button type="button" className="vy-fermer" onClick={onFermer} aria-label="Fermer">×</button>
    </div>
  )
}

function Voyage({ projets, creations, competences, eff, clair, accent, accentTexte, basculerMode, surEchec }) {
  const navigate = useNavigate()
  const toileRef = useRef(null)
  const moteurRef = useRef(null)
  const phrasesRef = useRef([])
  const etiquetteRef = useRef(null)
  const ouvertRef = useRef(false)
  const [vise, setVise] = useState(null)
  const [projet, setProjet] = useState(null)
  const [affiche, setAffiche] = useState(null)
  const [montage, setMontage] = useState(null)
  const [infos, setInfos] = useState(null) // null | 'about' | 'contact'
  const ouvert = !!(projet || affiche || montage || infos)
  useEffect(() => { ouvertRef.current = ouvert }, [ouvert])

  useEffect(() => {
    let moteur
    try {
      moteur = creerMoteur({
        toile: toileRef.current,
        mondes: MONDES.map((m) => m.fabrique),
        donnees: { projets, creations },
        accent, clair,
        rappels: {
          surVise: (v) => setVise(v),
          surClic: (v) => {
            if (v.type === 'projet') setProjet(v.donnee)
            else if (v.type === 'montage' || v.type === 'contenu') setMontage(v.donnee)
            else if (v.type === 'toi') setInfos('about')
            else if (v.type === 'axis') navigate('/experience')
            else setAffiche(v.donnee)
          },
          surMonde: (index, u) => {
            phrasesRef.current.forEach((el, i) => {
              if (!el) return
              const o = i === index ? (MONDES[i].tenir ? opaciteTenue : opacitePhrase)(u) : 0
              el.style.opacity = o
              const visible = o > 0.5
              if (el.dataset.visible !== String(visible)) { el.dataset.visible = String(visible); el.setAttribute('aria-hidden', String(!visible)) }
            })
          },
        },
      })
    } catch (e) {
      // contexte WebGL refusé (GPU bloqué, trop de contextes…) : la version lecture
      console.warn('[voyage] repli sur la version lecture', e)
      surEchec()
      return
    }
    moteurRef.current = moteur
    if (import.meta.env.DEV) window.__voyage = moteur // crochet pour outils/voyage/verifier.cjs
    return () => { moteur.liberer(); moteurRef.current = null }
    // le voyage est construit une fois ; le mode est appliqué à chaud plus bas
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projets, creations])

  useEffect(() => { moteurRef.current?.definirMode(clair) }, [clair])

  // entrées : molette, glisser tactile, clavier, pointeur, clic sans glisser
  useEffect(() => {
    const toile = toileRef.current
    const pousser = (d) => { if (!ouvertRef.current) moteurRef.current?.pousser(d) }
    const surMolette = (e) => { if (ouvertRef.current) return; e.preventDefault(); pousser(e.deltaY * 0.0005) }
    let yTouche = null
    const surToucheDebut = (e) => { yTouche = e.touches[0]?.clientY ?? null }
    const surToucheMouv = (e) => {
      const y = e.touches[0]?.clientY
      if (yTouche == null || y == null) return
      pousser((yTouche - y) * 0.0018); yTouche = y
    }
    const surClavier = (e) => {
      if (e.key === 'Escape') { setProjet(null); setAffiche(null); setMontage(null); setInfos(null); return }
      if (ouvertRef.current) return
      if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); pousser(0.15) }
      if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); pousser(-0.15) }
    }
    const surPointeur = (e) => {
      moteurRef.current?.definirSouris((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1)
      if (etiquetteRef.current) etiquetteRef.current.style.transform = `translate(${e.clientX + 18}px, ${e.clientY + 18}px)`
    }
    let depart = null
    const surAppui = (e) => { depart = { x: e.clientX, y: e.clientY } }
    const surRelache = (e) => {
      if (!depart) return
      const bouge = Math.hypot(e.clientX - depart.x, e.clientY - depart.y)
      depart = null
      if (bouge >= 6) return
      if (e.pointerType === 'mouse') { moteurRef.current?.cliquer(); return }
      // au doigt, rien n'était visé : on vise le point touché, on laisse une image se faire, puis on clique
      moteurRef.current?.definirSouris((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1, true)
      requestAnimationFrame(() => requestAnimationFrame(() => moteurRef.current?.cliquer()))
    }
    window.addEventListener('wheel', surMolette, { passive: false })
    window.addEventListener('keydown', surClavier)
    window.addEventListener('pointermove', surPointeur)
    toile.addEventListener('touchstart', surToucheDebut, { passive: true })
    toile.addEventListener('touchmove', surToucheMouv, { passive: true })
    toile.addEventListener('pointerdown', surAppui)
    toile.addEventListener('pointerup', surRelache)
    return () => {
      window.removeEventListener('wheel', surMolette)
      window.removeEventListener('keydown', surClavier)
      window.removeEventListener('pointermove', surPointeur)
      toile.removeEventListener('touchstart', surToucheDebut)
      toile.removeEventListener('touchmove', surToucheMouv)
      toile.removeEventListener('pointerdown', surAppui)
      toile.removeEventListener('pointerup', surRelache)
    }
  }, [])

  const couleurVise = vise?.type === 'projet' ? (COULEURS_TYPE[vise.donnee.type] || accent) : accent

  return (
    <div className={`vy${clair ? ' vy--clair' : ''}`} style={{ '--accent': accent, '--accent-texte': accentTexte }}>
      <canvas ref={toileRef} className={`vy-toile${vise ? ' est-vise' : ''}`} />

      <header className="vy-barre">
        <button type="button" className="vy-marque" onClick={() => navigate('/')} aria-label="Retour à l'accueil">&lt;/DevJ&gt;</button>
        <nav className="vy-liens">
          <button type="button" onClick={() => setInfos('about')}>Infos</button>
          <button type="button" onClick={basculerMode} aria-label={clair ? 'Passer en mode sombre' : 'Passer en mode clair'}>{clair ? 'Sombre' : 'Clair'}</button>
          <button type="button" onClick={() => setInfos('contact')}>Contact</button>
        </nav>
      </header>

      {MONDES.map((m, i) => (
        <div key={m.numero} ref={(el) => { phrasesRef.current[i] = el }} className={`vy-phrase vy-phrase--${m.cote} vy-phrase--m${i}`} aria-hidden={i !== 0}>
          <span>{m.numero}</span>
          <strong>{m.phrase}</strong>
          {m.appel && <button type="button" className="vy-appel" tabIndex={-1} onClick={() => setInfos('contact')}>{m.appel}</button>}
        </div>
      ))}

      <div ref={etiquetteRef} className={`vy-etiquette${vise && !ouvert ? ' est-visible' : ''}`} style={{ '--c': couleurVise }} aria-hidden="true">
        {vise && (<>
          <span><i />{(ETIQUETTES[vise.type] || ETIQUETTES.affiche)(vise.donnee)[0]}</span>
          <strong>{vise.donnee.titre}</strong>
          <em>{(ETIQUETTES[vise.type] || ETIQUETTES.affiche)(vise.donnee)[1]}</em>
        </>)}
      </div>

      {projet && <ProjectDetailOverlay projet={projet} categoryColor={COULEURS_TYPE[projet.type] || accent} onClose={() => setProjet(null)} />}

      {affiche && (
        <div className="vy-affiche" role="dialog" aria-modal="true" aria-label={affiche.titre} onClick={() => setAffiche(null)}>
          <figure>
            <img src={affiche.img} alt={affiche.titre} />
            <figcaption><strong>{affiche.titre}</strong>{affiche.contexte && <span>{affiche.contexte}{affiche.annee ? ` · ${affiche.annee}` : ''}</span>}</figcaption>
          </figure>
          <button type="button" className="vy-fermer" aria-label="Fermer">×</button>
        </div>
      )}

      {montage && (
        <div className="vy-affiche vy-montage" role="dialog" aria-modal="true" aria-label={montage.titre} onClick={() => setMontage(null)}>
          <figure>
            <video src={montage.video} poster={montage.img} autoPlay muted loop playsInline controls onClick={(e) => e.stopPropagation()} />
            <figcaption>
              <strong>{montage.titre}</strong>
              {montage.contexte && <span>{montage.contexte}</span>}
              {montage.lien && <a href={montage.lien} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>Voir sur TikTok ↗</a>}
            </figcaption>
          </figure>
          <button type="button" className="vy-fermer" aria-label="Fermer">×</button>
        </div>
      )}

      {infos && <PanneauInfos section={infos === 'contact' ? 'contact' : null} eff={eff} clair={clair} competences={competences} onFermer={() => setInfos(null)} />}
    </div>
  )
}

export default function PageVoyage() {
  const { projets: donnees, competences, chargement } = usePortfolioData(competencesParDefaut)
  const { theme, mode, getThemeEffectif, toggleMode } = utiliserTheme()
  const eff = getThemeEffectif ? getThemeEffectif() : theme
  const clair = mode === 'light'
  const accent = eff?.accentVif || theme?.accent || '#2f6bff'
  const accentTexte = eff?.accent || accent
  const projets = useMemo(() => donnees.map((p) => ({ ...p, tags: Array.isArray(p.tags) ? p.tags : p.tags ? Object.values(p.tags) : [] })), [donnees])
  const competencesAffichees = useMemo(() => normaliserCompetences(competences), [competences])
  const [repliInitial] = useState(() => typeof window !== 'undefined' && (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !webgl2Dispo()))

  const [echec, setEchec] = useState(false)
  if (repliInitial || echec) return <PortfolioPage />
  if (chargement) return <div className={`vy vy--attente${clair ? ' vy--clair' : ''}`} />
  return (
    <Voyage surEchec={() => setEchec(true)} projets={projets} creations={creationsDepart} competences={competencesAffichees}
      eff={eff} clair={clair} accent={accent} accentTexte={accentTexte} basculerMode={() => toggleMode()} />
  )
}
