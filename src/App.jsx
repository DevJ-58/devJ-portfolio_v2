import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Accueil from '@/pages/Accueil'
import Experience from '@/pages/Experience'
import accesAdmin from '@/store/accesAdmin'
import { useAccesSecret } from '@/hooks/useAccesSecret'

// L'espace admin n'a pas d'URL : son code n'est chargé qu'après le geste secret
const EspaceAdmin = lazy(() => import('@/admin/EspaceAdmin'))
// La page /projets en 3D est lourde : elle n'est chargée qu'à l'ouverture
// /portfolio est le voyage en 3D : chargé à la demande
const Voyage = lazy(() => import('@/pages/Voyage'))
const ProjetsZootrope = lazy(() => import('@/composants/projets/ProjetsZootrope'))

export default function App() {
  useAccesSecret()
  const adminOuvert = accesAdmin((s) => s.ouvert)
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Accueil />} />
        <Route path="/experience" element={<Experience />} />
        <Route path="/portfolio" element={<Suspense fallback={<div style={{ minHeight: '100vh', background: '#04070f' }} />}><Voyage /></Suspense>} />
        <Route path="/projets" element={<Suspense fallback={<div style={{ minHeight: '100vh', background: '#03050a' }} />}><ProjetsZootrope /></Suspense>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {adminOuvert && (
        <Suspense fallback={null}>
          <EspaceAdmin />
        </Suspense>
      )}
    </BrowserRouter>
  )
}
