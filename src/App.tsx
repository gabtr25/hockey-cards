import { HashRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { FeedbackProvider } from './components/feedback'
import { CelebrationProvider } from './components/Celebration'
import { Collections } from './pages/Collections'
import { Checklist } from './pages/Checklist'
import { SetEditor } from './pages/SetEditor'
import { OpenPack } from './pages/OpenPack'
import { QuickEntry } from './pages/QuickEntry'
import { Lists } from './pages/Lists'
import { Trades } from './pages/Trades'
import { TradeForm } from './pages/TradeForm'
import { Settings } from './pages/Settings'
import { PrintPreview } from './pages/PrintPreview'

export default function App() {
  return (
    <HashRouter>
      <FeedbackProvider>
        <CelebrationProvider>
        <Routes>
          <Route path="sets/:id/imprimer" element={<PrintPreview />} />
          <Route element={<Layout />}>
            <Route index element={<Collections />} />
            <Route path="sets/nouveau" element={<SetEditor />} />
            <Route path="sets/:id" element={<Checklist />} />
            <Route path="sets/:id/modifier" element={<SetEditor />} />
            <Route path="paquet" element={<OpenPack />} />
            <Route path="ajouter" element={<QuickEntry />} />
            <Route path="listes" element={<Lists />} />
            <Route path="echanges" element={<Trades />} />
            <Route path="echanges/nouveau" element={<TradeForm />} />
            <Route path="reglages" element={<Settings />} />
            <Route path="*" element={<Collections />} />
          </Route>
        </Routes>
        </CelebrationProvider>
      </FeedbackProvider>
    </HashRouter>
  )
}
