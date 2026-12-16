import { useStore } from '../store/store'

/** გუნდის არჩევა: რომელი გუნდის მატჩებს და სტატისტიკას ვუყურებთ. ერთი გუნდის დროს — მხოლოდ სახელი. */
export function TeamPicker() {
  const teamId = useStore((s) => s.teamId)
  const teamName = useStore((s) => s.teamName)
  const others = useStore((s) => s.others)
  const switchTeam = useStore((s) => s.switchTeam)
  const teams = [{ id: teamId, name: teamName }, ...others].sort((a, b) => a.name.localeCompare(b.name, 'ka'))
  return (
    <div className="team-picker">
      <span>გუნდი</span>
      {others.length === 0 ? (
        <b>{teamName}</b>
      ) : (
        <div className="chips">
          {teams.map((t) => (
            <button key={t.id} className={t.id === teamId ? 'chip on team' : 'chip'} onClick={() => t.id !== teamId && switchTeam(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** გუნდი ჯერ არ არსებობს — მატჩი და სტატისტიკა მის გარეშე ვერ იმუშავებს. */
export function NoTeam({ title }: { title: string }) {
  return (
    <div className="page">
      <section className="card">
        <h2>{title}</h2>
        <p className="hint">ჯერ გუნდი არ გყავს. შექმენი „გუნდი" ტაბში.</p>
      </section>
    </div>
  )
}
