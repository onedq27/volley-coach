import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MatchScreen } from './screens/MatchScreen'
import { StatsScreen } from './screens/StatsScreen'
import { TacticsScreen } from './screens/TacticsScreen'
import { TeamScreen } from './screens/TeamScreen'
import './styles.css'

const TABS = [
  { id: 'tactics', label: 'ტაქტიკა', icon: '🏐' },
  { id: 'match', label: 'მატჩი', icon: '⏱' },
  { id: 'stats', label: 'სტატისტიკა', icon: '📊' },
  { id: 'team', label: 'გუნდი', icon: '👥' },
] as const
type TabId = (typeof TABS)[number]['id']

function App() {
  const [tab, setTab] = useState<TabId>('tactics')
  return (
    <div className="app">
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'tab active' : 'tab'} onClick={() => setTab(t.id)}>
            <span>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
      <main>
        {tab === 'tactics' && <TacticsScreen />}
        {tab === 'match' && <MatchScreen />}
        {tab === 'stats' && <StatsScreen />}
        {tab === 'team' && <TeamScreen />}
      </main>
    </div>
  )
}

// ოფლაინ მუშაობა და ტელეფონზე დაყენება (მხოლოდ გამოქვეყნებულ ვერსიაში)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
