import { useState } from 'react'
import { SLOTS, SLOT_ROLE, type Role } from '../domain/types'
import { ROLE_COLOR, ROLE_NAME, SLOT_NAME } from '../i18n/ka'
import { useStore } from '../store/store'

const ROLES: Role[] = ['S', 'OH', 'MB', 'OPP', 'L']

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

  const sorted = [...s.players].sort((a, b) => a.number - b.number)
  const teams = [{ id: s.teamId, name: s.teamName }, ...s.others].sort((a, b) => a.name.localeCompare(b.name, 'ka'))
  const [newTeam, setNewTeam] = useState('')

  return (
    <div className="page">
      <section className="card">
        <h2>გუნდები</h2>
        <div className="row">
          {teams.map((t) => (
            <button key={t.id} className={t.id === s.teamId ? 'btn active' : 'btn'} onClick={() => s.switchTeam(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
        <label className="field" style={{ marginTop: 12 }}>
          <span>არჩეული გუნდის სახელი</span>
          <div className="row" style={{ margin: 0 }}>
            <input value={s.teamName} onChange={(e) => s.renameTeam(e.target.value)} style={{ flex: 1 }} />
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
        </label>
        <h3>ახალი გუნდი</h3>
        <div className="row">
          <input placeholder="გუნდის სახელი" value={newTeam} onChange={(e) => setNewTeam(e.target.value)} style={{ flex: 1 }} />
          <button
            className="btn primary"
            disabled={newTeam.trim() === ''}
            onClick={() => {
              s.addTeam(newTeam.trim())
              setNewTeam('')
            }}
          >
            დამატება
          </button>
        </div>
        <p className="hint">თითო გუნდს თავისი მოთამაშეები, მატჩები და სტატისტიკა აქვს. მატჩი და სტატისტიკა არჩეულ გუნდზე მუშაობს.</p>
      </section>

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
        <table className="table">
          <thead>
            <tr>
              <th>№</th>
              <th>სახელი</th>
              <th>ამპლუა</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sorted.map((p) => (
              <tr key={p.id}>
                <td>
                  <span className="num" style={{ background: ROLE_COLOR[p.role] }}>
                    {p.number}
                  </span>
                </td>
                <td>
                  <input value={p.name} onChange={(e) => s.updatePlayer(p.id, { name: e.target.value })} />
                </td>
                <td>
                  <select value={p.role} onChange={(e) => s.updatePlayer(p.id, { role: e.target.value as Role })}>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_NAME[r]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <button
                    className="btn small danger"
                    onClick={() => {
                      if (confirm(`წავშალო ${p.name}?`)) s.removePlayer(p.id)
                    }}
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
            <tr>
              <td>
                <input
                  className="w-num"
                  type="number"
                  min={0}
                  placeholder="№"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                />
              </td>
              <td>
                <input
                  placeholder="სახელი"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && add()}
                />
              </td>
              <td>
                <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_NAME[r]}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <button className="btn small primary" disabled={!canAdd} onClick={add}>
                  +
                </button>
              </td>
            </tr>
          </tbody>
        </table>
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
    </div>
  )
}
