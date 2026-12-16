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
  /**
   * ავტომატური განახლება. ტელეფონზე დაყენებული აპი გახსნისას გვერდს თავიდან არ ტვირთავს
   * (სისტემა მას მეხსიერებიდან აგრძელებს), ამიტომ ახალ ვერსიას თვითონ ვამოწმებთ:
   * სერვერის index.html-ში სხვა სკრიპტი თუ წერია, გვერდი ერთხელ გადაიტვირთება.
   */
  const current = document.querySelector<HTMLScriptElement>('script[src*="assets/index-"]')?.src ?? ''
  let checking = false
  const checkUpdate = async () => {
    if (checking || !current || !navigator.onLine) return
    checking = true
    try {
      const res = await fetch(`./index.html?t=${Date.now()}`, { cache: 'no-store' })
      const latest = res.ok ? (await res.text()).match(/assets\/index-[\w-]+\.js/)?.[0] : undefined
      if (latest && !current.includes(latest) && sessionStorage.getItem('update-tried') !== latest) {
        sessionStorage.setItem('update-tried', latest) // ერთი ცდა ვერსიაზე — უსასრულო გადატვირთვის თავიდან ასაცილებლად
        const reg = await navigator.serviceWorker.getRegistration()
        await reg?.update().catch(() => {})
        location.replace(`./?v=${encodeURIComponent(latest)}`)
      }
    } catch {
      // ქსელი არ არის — ვრჩებით შენახულ ვერსიაზე
    } finally {
      checking = false
    }
  }
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
    void checkUpdate()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkUpdate()
  })
  window.addEventListener('pageshow', () => void checkUpdate())
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
