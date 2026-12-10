import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'
import { initPersistentStorage } from './lib/storage'
import { repo } from './data/repository'
import { cleanupDevServiceWorker } from './lib/pwa'

// Sets préchargés (Tim Hortons…) : chacun n'est inséré qu'une fois dans la vie de l'application.
// Puis les corrections de données (noms, équipes, cotes) sur les sets déjà insérés.
void repo.seedPresetSets().then(() => repo.applyPresetPatches())
void initPersistentStorage()
// Le service worker (vite-plugin-pwa) est inscrit par <UpdateBanner />.
void cleanupDevServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
