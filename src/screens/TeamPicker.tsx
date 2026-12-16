import { useStore } from '../store/store'

/** გუნდის არჩევა: რომელი გუნდის მატჩებს და სტატისტიკას ვუყურებთ. ერთი გუნდის დროს — მხოლოდ სახელი. */
export function TeamPicker() {
  const teamId = useStore((s) => s.teamId)
  const teamName = useStore((s) => s.teamName)
  const others = useStore((s) => s.others)
  const switchTeam = useStore((s) => s.switchTeam)
  const teams = [{ id: teamId, name: teamName }, ...others].sort((a, b) => a.name.localeCompare(b.name, 'ka'))
  return (
    <label className="team-picker">
      <span>გუნდი</span>
      {others.length === 0 ? (
        <b>{teamName}</b>
      ) : (
        <select value={teamId} onChange={(e) => switchTeam(e.target.value)}>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      )}
    </label>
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
