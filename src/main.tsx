import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'
import { initPersistentStorage } from './lib/storage'
import { cleanupDevServiceWorker } from './lib/pwa'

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
