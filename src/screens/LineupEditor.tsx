import { useState } from 'react'
import { slotAtZone } from '../domain/rotation'
import { SLOT_ROLE, type Player, type Slot, type Zone } from '../domain/types'
import { ROLE_COLOR, ROLE_NAME, SLOT_NAME } from '../i18n/ka'

interface Props {
  players: Player[]
  slots: Partial<Record<Slot, string>>
  liberoId?: string
  setterZone: Zone
  onSetterZone: (z: Zone) => void
  /** id === '' — ადგილის გათავისუფლება */
  onPick: (slot: Slot, id: string) => void
  onLibero: (id: string | undefined) => void
}

/**
 * ექვსეულის არჩევა ზონების მიხედვით, როგორც მოედანზე დგანან (გამოიყენება გუნდის ნაგულისხმევ
 * ექვსეულშიც და სეტის შემადგენლობაშიც). სიებში სტანდარტულად მხოლოდ შესაბამისი პოზიციის
 * მოთამაშეებია; არასტანდარტული არჩევანისთვის — ცალკე ღილაკი.
 */
export function LineupEditor({ players, slots, liberoId, setterZone, onSetterZone, onPick, onLibero }: Props) {
  const [anyRole, setAnyRole] = useState(false)
  const sorted = [...players].sort((a, b) => a.number - b.number)

  return (
    <>
      <h3>გამთამაშებელი იწყებს ზონაში</h3>
      <div className="row">
        {([1, 2, 3, 4, 5, 6] as Zone[]).map((z) => (
          <button key={z} className={z === setterZone ? 'btn active' : 'btn'} onClick={() => onSetterZone(z)}>
            {z}
          </button>
        ))}
      </div>

      <h3>ვინ რომელ ზონაში იწყებს</h3>
      <div className="lineup">
        <div className="net">ბადე</div>
        {([4, 3, 2, 5, 6, 1] as Zone[]).map((zone) => {
          const slot = slotAtZone(zone, setterZone)
          const role = SLOT_ROLE[slot]
          // სტანდარტულად მხოლოდ ამ პოზიციის მოთამაშეები (და უკვე არჩეული, თუ სხვა პოზიციისაა)
          const options = [
            ...sorted.filter((p) => p.role === role),
            ...sorted.filter((p) => p.role !== role && (anyRole || p.id === slots[slot])),
          ]
          return (
            <label key={zone} className="zone-pick" style={{ borderColor: ROLE_COLOR[role] }}>
              <span>
                <b>{zone}</b>
                {SLOT_NAME[slot]}
              </span>
              <select value={slots[slot] ?? ''} onChange={(e) => onPick(slot, e.target.value)}>
                <option value="">—</option>
                {options.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.number} · {p.name}
                    {p.role !== role ? ` (${ROLE_NAME[p.role]})` : ''}
                  </option>
                ))}
              </select>
            </label>
          )
        })}
      </div>
      <label className="field" style={{ marginTop: 10 }}>
        <span>
          <i className="dot" style={{ background: ROLE_COLOR.L }} />
          ლიბერო
        </span>
        <select value={liberoId ?? ''} onChange={(e) => onLibero(e.target.value || undefined)}>
          <option value="">ლიბეროს გარეშე</option>
          {[...sorted.filter((p) => p.role === 'L'), ...sorted.filter((p) => p.role !== 'L' && (anyRole || p.id === liberoId))].map((p) => (
            <option key={p.id} value={p.id}>
              {p.number} · {p.name}
              {p.role !== 'L' ? ` (${ROLE_NAME[p.role]})` : ''}
            </option>
          ))}
        </select>
      </label>
      <button className={anyRole ? 'btn small active' : 'btn small'} style={{ marginTop: 10 }} onClick={() => setAnyRole(!anyRole)}>
        {anyRole ? '✓ ჩანს ყველა მოთამაშე' : '⇄ სხვა პოზიციის მოთამაშის არჩევა'}
      </button>
    </>
  )
}
