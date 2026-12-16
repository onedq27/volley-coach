import { useState } from 'react'
import { SLOTS, SLOT_ROLE, type Role } from '../domain/types'
import { ROLE_COLOR, ROLE_NAME, SLOT_NAME } from '../i18n/ka'
import { useStore } from '../store/store'

const ROLES: Role[] = ['S', 'OH', 'MB', 'OPP', 'L']

/**
 * მოთამაშის ნომერი — რედაქტირებადი. ცვლილება ინახება ველიდან გასვლისას ან Enter-ზე;
 * ცარიელი ან სხვა მოთამაშის მიერ დაკავებული ნომერი არ მიიღება და ძველი ბრუნდება.
 */
function NumberCell({ value, color, taken, onCommit }: { value: number; color: string; taken: (n: number) => boolean; onCommit: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  const n = text === null || text.trim() === '' ? NaN : Number(text)
  const bad = text !== null && (!Number.isInteger(n) || n < 0 || taken(n))
  const commit = () => {
    if (text !== null && !bad && n !== value) onCommit(n)
    setText(null)
  }
  return (
    <input
      className={bad ? 'num-edit bad' : 'num-edit'}
      style={{ background: color }}
      inputMode="numeric"
      aria-label="ნომერი"
      title={bad ? 'ეს ნომერი დაკავებულია ან არასწორია' : 'ნომრის შეცვლა'}
      value={text ?? String(value)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 3))}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  )
}

/** პოზიციის არჩევა ფერადი ღილაკებით — ერთი შეხებით, ჩამოსაშლელი სიის გარეშე. */
function RoleChips({ value, onChange }: { value: Role; onChange: (r: Role) => void }) {
  return (
    <div className="chips" role="radiogroup" aria-label="პოზიცია">
      {ROLES.map((r) => (
        <button
          key={r}
          role="radio"
          aria-checked={r === value}
          className={r === value ? 'chip on' : 'chip'}
          style={r === value ? { background: ROLE_COLOR[r], borderColor: ROLE_COLOR[r] } : undefined}
          onClick={() => onChange(r)}
        >
          {r !== value && <i style={{ background: ROLE_COLOR[r] }} />}
          {ROLE_NAME[r]}
        </button>
      ))}
    </div>
  )
}

export function TeamScreen() {
  const s = useStore()
  const [number, setNumber] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('OH')

  const numberTaken = s.players.some((p) => p.number === Number(number))
  const canAdd = name.trim() !== '' && number !== '' && Number(number) >= 0 && !numberTaken

  const add = () => {
    if (!canAdd) return
    s.addPlayer({ number: Number(number), name: name.trim(), role })
    setNumber('')
    setName('')
  }

  // ერთნაირი პოზიციები ერთად (გამთამაშებლები, მიმღებები, ცენტრალურები, დიაგონალები, ლიბეროები), შიგნით — ნომრით
  const sorted = [...s.players].sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.number - b.number)
  const noTeam = s.teamId === ''
  const teams = [
    ...(noTeam ? [] : [{ id: s.teamId, name: s.teamName, players: s.players.length, matches: s.matches.length }]),
    ...s.others.map((t) => ({ id: t.id, name: t.name, players: t.players.length, matches: t.matches.length })),
  ].sort((a, b) => a.name.localeCompare(b.name, 'ka'))
  /** ახალი გუნდის სახელი; null — ფორმა დახურულია */
  const [newTeam, setNewTeam] = useState<string | null>(null)
  const createTeam = () => {
    if (!newTeam?.trim()) return
    s.addTeam(newTeam.trim())
    setNewTeam(null)
  }

  return (
    <div className="page">
      <section className="card">
        <h2>{noTeam ? 'შექმენი გუნდი' : 'გუნდები'}</h2>
        {noTeam && <p className="hint" style={{ margin: '0 0 12px' }}>ჯერ გუნდი არ გყავს. დაარქვი სახელი და შემდეგ დაამატე მოთამაშეები.</p>}
        <div className="teams">
          {teams.map((t) =>
            t.id === s.teamId ? (
              <div key={t.id} className="team-card current">
                <span className="badge">✓ არჩეული</span>
                <input aria-label="გუნდის სახელი" value={s.teamName} onChange={(e) => s.renameTeam(e.target.value)} />
                <small>{t.players} მოთამაშე</small>
                <small>{t.matches} მატჩი</small>
                <button
                  className="btn danger trash"
                  aria-label="გუნდის წაშლა"
                  title="გუნდის წაშლა"
                  onClick={() => {
                    if (confirm(`წავშალო გუნდი „${s.teamName}"? წაიშლება მისი მოთამაშეები, ${s.matches.length} მატჩი და სტატისტიკა.`)) s.deleteTeam()
                  }}
                >
                  🗑
                </button>
              </div>
            ) : (
              <button key={t.id} className="team-card" onClick={() => s.switchTeam(t.id)}>
                <b>{t.name}</b>
                <small>{t.players} მოთამაშე</small>
                <small>{t.matches} მატჩი</small>
              </button>
            ),
          )}
          {newTeam === null && !noTeam ? (
            <button className="team-card add" onClick={() => setNewTeam('')}>
              <b>＋ ახალი გუნდი</b>
            </button>
          ) : (
            <div className="team-card add open">
              <input
                autoFocus
                placeholder="ახალი გუნდის სახელი"
                value={newTeam ?? ''}
                onChange={(e) => setNewTeam(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && createTeam()}
              />
              <div className="row" style={{ margin: 0 }}>
                <button className="btn primary" disabled={!newTeam?.trim()} onClick={createTeam}>
                  შექმნა
                </button>
                {!noTeam && (
                  <button className="btn" onClick={() => setNewTeam(null)}>
                    გაუქმება
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        {!noTeam && <p className="hint">არჩეული გუნდის სახელს პირდაპირ ბარათში ცვლი. მატჩი და სტატისტიკა არჩეულ გუნდზე მუშაობს.</p>}
      </section>
      {!noTeam && (
        <>

      <section className="card">
        <h2>მოთამაშეები — {s.teamName}</h2>
        {s.players.length === 0 && (
          <p className="hint">
            გუნდი ცარიელია. დაამატე მოთამაშეები ქვემოთ ან{' '}
            <button className="link" onClick={s.seedDemoTeam}>
              შეავსე სადემონსტრაციო გუნდით
            </button>
            .
          </p>
        )}
        <div className="players">
          {sorted.map((p) => (
            <div key={p.id} className="player-card" style={{ borderLeftColor: ROLE_COLOR[p.role] }}>
              <div className="top">
                <NumberCell
                  value={p.number}
                  color={ROLE_COLOR[p.role]}
                  taken={(n) => s.players.some((x) => x.id !== p.id && x.number === n)}
                  onCommit={(n) => s.updatePlayer(p.id, { number: n })}
                />
                <input aria-label="სახელი" value={p.name} onChange={(e) => s.updatePlayer(p.id, { name: e.target.value })} />
                <button
                  className="btn danger trash small-trash"
                  aria-label="მოთამაშის წაშლა"
                  title="მოთამაშის წაშლა"
                  onClick={() => {
                    if (confirm(`წავშალო ${p.name}?`)) s.removePlayer(p.id)
                  }}
                >
                  🗑
                </button>
              </div>
              <RoleChips value={p.role} onChange={(r) => s.updatePlayer(p.id, { role: r })} />
            </div>
          ))}
          <div className="player-card new">
            <b className="cap">＋ ახალი მოთამაშე</b>
            <div className="top">
              <input
                className="num-edit plain"
                inputMode="numeric"
                placeholder="№"
                aria-label="ნომერი"
                value={number}
                onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 3))}
              />
              <input
                placeholder="სახელი"
                aria-label="სახელი"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && add()}
              />
            </div>
            <RoleChips value={role} onChange={setRole} />
            <button className="btn primary" disabled={!canAdd} onClick={add}>
              დამატება
            </button>
          </div>
        </div>
        {numberTaken && number !== '' && <p className="error">ეს ნომერი უკვე დაკავებულია.</p>}
      </section>

      <section className="card">
        <h2>სასტარტო ექვსეული (5-1)</h2>
        <p className="hint">ეს არის ნაგულისხმევი შემადგენლობა — მატჩში ყოველი სეტის წინ შეგიძლია შეცვალო.</p>
        <div className="grid2">
          {SLOTS.map((slot) => (
            <label key={slot} className="field">
              <span>
                <i className="dot" style={{ background: ROLE_COLOR[SLOT_ROLE[slot]] }} />
                {SLOT_NAME[slot]}
              </span>
              <select value={s.lineup[slot] ?? ''} onChange={(e) => s.setLineupSlot(slot, e.target.value || undefined)}>
                <option value="">—</option>
                {sorted
                  .filter((p) => p.role !== 'L')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.number} · {p.name} ({ROLE_NAME[p.role]})
                    </option>
                  ))}
              </select>
            </label>
          ))}
          <label className="field">
            <span>
              <i className="dot" style={{ background: ROLE_COLOR.L }} />
              ლიბერო
            </span>
            <select value={s.liberoId ?? ''} onChange={(e) => s.setLibero(e.target.value || undefined)}>
              <option value="">ლიბეროს გარეშე</option>
              {sorted.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.number} · {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
        </>
      )}
    </div>
  )
}
