import { useMemo, useState } from 'react'
import { formation } from '../domain/formations51'
import { computeMatch, currentServerId, MAX_SUBS_PER_SET, validateSub, type MatchState, type SetState } from '../domain/match'
import { allowedActions, courtPhase, rallyPhase } from '../domain/rally'
import { isFrontRow, liberoSlot, slotAtZone, zoneOfSlot } from '../domain/rotation'
import { ATTEMPT_KINDS, SLOTS, SLOT_ROLE, type AttemptKind, type Match, type Player, type PointKind, type ReceptionRating, type Slot, type Slots, type Zone } from '../domain/types'
import { ATTEMPT_NAME, KIND_NAME, RATING_HINT, RATING_NAME, ROLE_COLOR, ROLE_NAME, SLOT_NAME } from '../i18n/ka'
import { CourtScene } from '../scene/CourtScene'
import { buildFigures } from '../scene/figures'
import { ballPath, type Mode } from '../scene/playback'
import { useStore } from '../store/store'

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('ka-GE')

export function MatchScreen() {
  const matches = useStore((s) => s.matches)
  const activeId = useStore((s) => s.activeMatchId)
  const match = matches.find((m) => m.id === activeId)
  return match ? <ActiveMatch match={match} /> : <MatchList />
}

function MatchList() {
  const s = useStore()
  const [opponent, setOpponent] = useState('')
  const ready = SLOTS.every((slot) => s.lineup[slot])

  return (
    <div className="page">
      <section className="card">
        <h2>ახალი მატჩი</h2>
        {s.players.length < 6 && <p className="error">ჯერ „გუნდი" ტაბში დაამატე მინიმუმ 6 მოთამაშე.</p>}
        {s.players.length >= 6 && !ready && (
          <p className="hint">რჩევა: „გუნდი" ტაბში აირჩიე სასტარტო ექვსეული, რომ სეტის დაწყებისას ავტომატურად შეივსოს.</p>
        )}
        <div className="row">
          <input
            placeholder="მეტოქის სახელი"
            value={opponent}
            onChange={(e) => setOpponent(e.target.value)}
            style={{ flex: 1 }}
          />
          <button
            className="btn primary"
            disabled={s.players.length < 6}
            onClick={() => {
              s.createMatch(opponent.trim() || 'მეტოქე')
              setOpponent('')
            }}
          >
            დაწყება
          </button>
        </div>
      </section>

      {s.matches.length > 0 && (
        <section className="card">
          <h2>მატჩები</h2>
          <ul className="list">
            {s.matches.map((m) => {
              const st = computeMatch(m.events)
              return (
                <li key={m.id}>
                  <div>
                    <b>{m.opponent}</b> <span className="muted">{fmtDate(m.date)}</span>
                    <div className="muted">
                      {st.setsWon.us}:{st.setsWon.them}
                      {st.sets.length > 0 && ` (${st.sets.map((x) => `${x.us}:${x.them}`).join(', ')})`}
                      {st.finished ? ' · დასრულებული' : ' · მიმდინარე'}
                    </div>
                  </div>
                  <div className="row">
                    <button className="btn small" onClick={() => s.setActiveMatch(m.id)}>
                      გახსნა
                    </button>
                    <button
                      className="btn small danger"
                      onClick={() => {
                        if (confirm(`წავშალო მატჩი „${m.opponent}"? სტატისტიკაც წაიშლება.`)) s.deleteMatch(m.id)
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}

function ActiveMatch({ match }: { match: Match }) {
  const s = useStore()
  const state = useMemo(() => computeMatch(match.events), [match.events])
  const byId = useMemo(() => new Map(s.players.map((p) => [p.id, p])), [s.players])

  const header = (
    <div className="match-head">
      <button className="btn small" onClick={() => s.setActiveMatch(undefined)}>
        ← მატჩები
      </button>
      <div className="sets">
        <b>ჩვენ {state.setsWon.us} : {state.setsWon.them} {match.opponent}</b>
        <span className="muted">
          {state.sets
            .filter((x) => x.finished)
            .map((x) => `${x.us}:${x.them}`)
            .join('  ')}
        </span>
      </div>
      <button className="btn small" disabled={match.events.length === 0} onClick={() => s.undo(match.id)}>
        ↶ გაუქმება
      </button>
    </div>
  )

  if (state.current) {
    return (
      <>
        {header}
        <LiveSet match={match} set={state.current} byId={byId} />
      </>
    )
  }
  return (
    <>
      {header}
      {state.finished ? <Finished state={state} opponent={match.opponent} /> : <SetSetup match={match} state={state} />}
    </>
  )
}

function Finished({ state, opponent }: { state: MatchState; opponent: string }) {
  return (
    <div className="page">
      <section className="card center">
        <h2>{state.winner === 'us' ? '🏆 მოგება!' : 'მატჩი დასრულდა'}</h2>
        <p className="big">
          ჩვენ {state.setsWon.us} : {state.setsWon.them} {opponent}
        </p>
        <p className="muted">{state.sets.map((x) => `${x.us}:${x.them}`).join('   ')}</p>
        <p className="hint">დეტალური სტატისტიკა იხილე „სტატისტიკა" ტაბში.</p>
      </section>
    </div>
  )
}

function SetSetup({ match, state }: { match: Match; state: MatchState }) {
  const s = useStore()
  const prev = state.sets[state.sets.length - 1]
  const [slots, setSlots] = useState<Partial<Slots>>(() => prev?.starters ?? s.lineup)
  const [liberoId, setLiberoId] = useState<string | undefined>(() => prev?.liberoId ?? s.liberoId)
  const [setterZone, setSetterZone] = useState<Zone>(1)
  const [weServe, setWeServe] = useState(true)

  const sorted = [...s.players].sort((a, b) => a.number - b.number)
  const chosen = SLOTS.map((slot) => slots[slot]).filter(Boolean) as string[]
  const complete = chosen.length === 6 && new Set(chosen).size === 6 && chosen.every((id) => s.players.some((p) => p.id === id))
  const liberoClash = liberoId !== undefined && chosen.includes(liberoId)

  const pick = (slot: Slot, id: string) => {
    const next: Partial<Slots> = { ...slots }
    for (const other of SLOTS) if (id && next[other] === id) delete next[other]
    if (id) next[slot] = id
    else delete next[slot]
    setSlots(next)
  }

  return (
    <div className="page">
      <section className="card">
        <h2>სეტი {state.sets.length + 1} — შემადგენლობა</h2>
        <div className="grid2">
          {SLOTS.map((slot) => (
            <label key={slot} className="field">
              <span>
                <i className="dot" style={{ background: ROLE_COLOR[SLOT_ROLE[slot]] }} />
                {SLOT_NAME[slot]}
              </span>
              <select value={slots[slot] ?? ''} onChange={(e) => pick(slot, e.target.value)}>
                <option value="">—</option>
                {sorted.map((p) => (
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
            <select value={liberoId ?? ''} onChange={(e) => setLiberoId(e.target.value || undefined)}>
              <option value="">ლიბეროს გარეშე</option>
              {sorted.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.number} · {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {liberoClash && <p className="error">ლიბერო სასტარტო ექვსეულში ვერ იქნება.</p>}

        <h3>გამთამაშებელი იწყებს ზონაში</h3>
        <div className="row">
          {([1, 2, 3, 4, 5, 6] as Zone[]).map((z) => (
            <button key={z} className={z === setterZone ? 'btn active' : 'btn'} onClick={() => setSetterZone(z)}>
              {z}
            </button>
          ))}
        </div>

        <h3>პირველი მოწოდება</h3>
        <div className="row">
          <button className={weServe ? 'btn active' : 'btn'} onClick={() => setWeServe(true)}>
            ჩვენ
          </button>
          <button className={!weServe ? 'btn active' : 'btn'} onClick={() => setWeServe(false)}>
            {match.opponent}
          </button>
        </div>

        <div className="row" style={{ marginTop: 16 }}>
          <button
            className="btn primary"
            disabled={!complete || liberoClash}
            onClick={() =>
              s.addEvent(match.id, { type: 'setStart', slots: slots as Slots, setterZone, weServe, liberoId })
            }
          >
            სეტის დაწყება
          </button>
        </div>
      </section>
    </div>
  )
}

/** ქულის ტიპები, რომლებსაც მოთამაშის არჩევა სჭირდება. */
const NEEDS_PLAYER: PointKind[] = ['attack', 'block', 'errAttack', 'attackBlocked', 'errReception', 'errOther']

/** მოქმედება, რომელიც მოთამაშის არჩევას ელოდება. */
type Pending = { type: 'point'; kind: PointKind } | { type: 'attempt'; kind: AttemptKind }

function LiveSet({ match, set, byId }: { match: Match; set: SetState; byId: Map<string, Player> }) {
  const s = useStore()
  const [pending, setPending] = useState<Pending | null>(null)
  const [subOpen, setSubOpen] = useState(false)
  /** ყველა ღილაკის ჩართვა — თუ მოქმედება გამოგრჩა და მიმდევრობა აირია. */
  const [free, setFree] = useState(false)
  const rally = rallyPhase(set)
  const allowed = allowedActions(set)
  /** მოთამაშე, რომლის მიღებაც შეფასებას ელოდება. */
  const [rateFor, setRateFor] = useState<string | null>(null)

  const lib = set.liberoId ? liberoSlot(set.setterZone, set.weServe) : null
  /** მოედანზე მყოფი მოთამაშეები (ლიბეროს გათვალისწინებით). */
  const onCourt = SLOTS.map((slot) => ({
    slot,
    player: byId.get(slot === lib ? set.liberoId! : set.slots[slot]),
  }))
  const serverId = currentServerId(set)
  const server = byId.get(serverId)

  /**
   * მატჩში იხატება მხოლოდ ვინ სად დგას — ანიმაციის გარეშე. წყობა ავტომატურად მიჰყვება ჩანაწერებს:
   * მოწოდება/მიღება → შეტევა → დაცვა.
   */
  const mode: Mode = set.weServe ? 'serve' : 'receive'
  const phase = courtPhase(set)

  const viewLib = set.liberoId ? liberoSlot(set.setterZone, mode === 'serve') : null
  const playerInZone = (zone: Zone) => {
    const slot = slotAtZone(zone, set.setterZone)
    return byId.get(slot === viewLib ? set.liberoId! : set.slots[slot])
  }
  const players: Partial<Record<Slot, Player>> = {}
  for (const slot of SLOTS) players[slot] = byId.get(set.slots[slot])
  const figures = buildFigures({
    setterZone: set.setterZone,
    phase,
    weServe: mode === 'serve',
    libero: !!set.liberoId,
    players,
    liberoPlayer: set.liberoId ? byId.get(set.liberoId) : undefined,
  })

  const record = (kind: PointKind, playerId?: string) => {
    s.addEvent(match.id, { type: 'point', kind, playerId })
    setPending(null)
  }
  /** მოთამაშის არჩევა მოლოდინში მყოფი მოქმედებისთვის. */
  const choose = (playerId: string) => {
    if (pending?.type === 'attempt' && pending.kind === 'reception') {
      setRateFor(playerId)
      setPending(null)
    } else if (pending?.type === 'attempt') {
      s.addEvent(match.id, { type: 'attempt', kind: pending.kind, playerId })
      setPending(null)
    } else if (pending) record(pending.kind, playerId)
  }

  const rate = (rating: ReceptionRating) => {
    if (!rateFor) return
    s.addEvent(match.id, { type: 'attempt', kind: 'reception', playerId: rateFor, rating })
    setRateFor(null)
  }

  /** ბლოკი მხოლოდ წინა ხაზს შეუძლია — არჩევანში მხოლოდ ის სამი მოთამაშეა (მარცხნიდან მარჯვნივ). */
  const frontOnly = pending?.kind === 'block' || pending?.kind === 'blockTouch'
  // არჩევანი დალაგებულია ისე, როგორც მოთამაშეები ამ მომენტში რეალურად დგანან (მაგ. დაცვის წყობაში):
  // ზემოთ წინა ხაზი, ქვემოთ უკანა, თითო ხაზში მარცხნიდან მარჯვნივ.
  const standing = formation(set.setterZone, courtPhase(set))
  const row = (front: boolean) =>
    onCourt
      .filter((c) => isFrontRow(zoneOfSlot(c.slot, set.setterZone)) === front)
      .sort((a, b) => standing[a.slot].x - standing[b.slot].x)
  const candidates = frontOnly ? row(true) : [...row(true), ...row(false)]

  const name = (id?: string) => {
    const p = id ? byId.get(id) : undefined
    return p ? ` — ${p.number} ${p.name}` : ''
  }
  const last = match.events[match.events.length - 1]
  const lastText =
    last.type === 'point'
      ? `${KIND_NAME[last.kind]}${name(last.playerId)}`
      : last.type === 'attempt'
        ? `${ATTEMPT_NAME[last.kind]}${last.rating ? ` (${RATING_NAME[last.rating]})` : ''}, თამაში გრძელდება${name(last.playerId)}`
        : last.type === 'sub'
          ? `ცვლილება${name(last.inId)}`
          : 'სეტი დაიწყო'

  const tap = (kind: PointKind) => {
    if (kind === 'ace' || kind === 'errServe') record(kind, serverId)
    else if (NEEDS_PLAYER.includes(kind)) setPending({ type: 'point', kind })
    else record(kind)
  }

  const kindBtn = (kind: PointKind, cls: string) => (
    <button
      key={kind}
      className={`btn tall ${cls}`}
      disabled={((kind === 'ace' || kind === 'errServe') && !set.weServe) || (!free && !allowed.points.includes(kind))}
      onClick={() => tap(kind)}
    >
      {kind === 'oppError' && rally === 'serveThem' ? 'მათი მოწოდების შეცდომა' : KIND_NAME[kind]}
    </button>
  )

  return (
    <div className="split live">
      <div className="stage">
        <CourtScene
          figures={figures}
          ballPath={ballPath(set.setterZone, phase, mode)}
          animate={false}
        />
        <div className="stage-badge">
          {mode === 'serve' ? `მოწოდება: ${server ? `${server.number} ${server.name}` : '?'}` : `მოწოდება: ${match.opponent}`}
        </div>
        <div className="stage-score">
          <div className="score">
            <div className={set.weServe ? 'side serving' : 'side'}>
              <span>ჩვენ</span>
              <b>{set.us}</b>
            </div>
            <div className="mid">სეტი {set.index + 1}</div>
            <div className={!set.weServe ? 'side serving' : 'side'}>
              <span>{match.opponent}</span>
              <b>{set.them}</b>
            </div>
          </div>
        </div>
        <div className="stage-zones">
          <div className="zones">
            <div className="net">ბადე</div>
            {([4, 3, 2, 5, 6, 1] as Zone[]).map((z) => {
              const p = playerInZone(z)
              return (
                <div key={z} className="zone" style={{ borderColor: ROLE_COLOR[p?.role ?? 'OH'] }}>
                  <i>{z}</i>
                  <b>
                    {p?.number ?? '?'}
                    {z === 1 && mode === 'serve' && ' 🏐'}
                  </b>
                  <span>{p?.name}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="last">ბოლო ჩანაწერი: {lastText}</div>

        {rateFor ? (
          <section>
            <h3>მიღების შეფასება{name(rateFor)}</h3>
            <div className="rating">
              {([3, 2, 1] as ReceptionRating[]).map((r) => (
                <button key={r} className={`btn tall rate${r}`} onClick={() => rate(r)}>
                  <b>
                    {r} · {RATING_NAME[r]}
                  </b>
                  <small>{RATING_HINT[r]}</small>
                </button>
              ))}
              <button
                className="btn tall bad"
                onClick={() => {
                  record('errReception', rateFor)
                  setRateFor(null)
                }}
              >
                <b>0 · შეცდომა</b>
                <small>ბურთი დაკარგულია — მეტოქის ქულა</small>
              </button>
            </div>
            <button className="btn" onClick={() => setRateFor(null)}>
              უკან
            </button>
          </section>
        ) : pending ? (
          <section>
            <h3>
              {pending.type === 'attempt' ? `${ATTEMPT_NAME[pending.kind]} (თამაში გრძელდება)` : KIND_NAME[pending.kind]} — ვინ?
            </h3>
            {frontOnly && <p className="hint" style={{ margin: '0 0 8px' }}>მხოლოდ წინა ხაზის მოთამაშეები.</p>}
            <div className="grid3 court-pick">
              <div className="net">ბადე</div>
              {candidates.map(({ slot, player }) => (
                <button
                  key={slot}
                  className="btn tall"
                  style={{ borderColor: ROLE_COLOR[player?.role ?? 'OH'] }}
                  onClick={() => player && choose(player.id)}
                >
                  <span className="num" style={{ background: ROLE_COLOR[player?.role ?? 'OH'] }}>
                    {player?.number ?? '?'}
                  </span>
                  {player?.name}
                </button>
              ))}
            </div>
            <button className="btn" onClick={() => setPending(null)}>
              უკან
            </button>
          </section>
        ) : (
          <>
            <section>
              <h3>თამაში გრძელდება</h3>
              <div className="grid2">
                {ATTEMPT_KINDS.map((kind) => (
                  <button
                    key={kind}
                    className="btn tall neutral"
                    disabled={(kind === 'serve' && !set.weServe) || (!free && !allowed.attempts.includes(kind))}
                    onClick={() => {
                      // მოწოდება ავტომატურად მომწოდებელს ეწერება
                      if (kind === 'serve') s.addEvent(match.id, { type: 'attempt', kind, playerId: serverId })
                      else setPending({ type: 'attempt', kind })
                    }}
                  >
                    {ATTEMPT_NAME[kind]}
                  </button>
                ))}
              </div>
            </section>
            <section>
              <h3>ჩვენი ქულა</h3>
              <div className="grid2 four">
                {(['attack', 'block', 'ace', 'oppError'] as PointKind[]).map((k) => kindBtn(k, 'good'))}
              </div>
            </section>
            <section>
              <h3>მეტოქის ქულა</h3>
              <div className="grid2">
                {(['errServe', 'errReception', 'errAttack', 'attackBlocked', 'errOther', 'oppPoint'] as PointKind[]).map((k) => kindBtn(k, 'bad'))}
              </div>
            </section>
            <section>
              <div className="tools">
                <button className="btn" onClick={() => setSubOpen(true)}>
                  ⇄ ცვლილება ({set.subs.length}/{MAX_SUBS_PER_SET})
                </button>
                <label className="check" title="თუ მოქმედება გამოგრჩა და საჭირო ღილაკი ჩამქრალია">
                  <input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} />
                  ყველა ღილაკის ჩართვა
                </label>
              </div>
              {set.subs.length > 0 && (
                <ul className="sublog">
                  {set.subs.map((r, i) => (
                    <li key={i}>
                      ↑ {byId.get(r.inId)?.number} {byId.get(r.inId)?.name} &nbsp; ↓ {byId.get(r.outId)?.number}{' '}
                      {byId.get(r.outId)?.name}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      {subOpen && <SubDialog match={match} set={set} byId={byId} onClose={() => setSubOpen(false)} />}
    </div>
  )
}

function SubDialog({
  match,
  set,
  byId,
  onClose,
}: {
  match: Match
  set: SetState
  byId: Map<string, Player>
  onClose: () => void
}) {
  const s = useStore()
  const [slot, setSlot] = useState<Slot | null>(null)
  const onCourtIds = new Set(SLOTS.map((x) => set.slots[x]))
  const bench = [...byId.values()]
    .filter((p) => !onCourtIds.has(p.id) && p.id !== set.liberoId)
    .sort((a, b) => a.number - b.number)

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h2>ცვლილება</h2>
        <h3>ვინ გადის?</h3>
        <div className="grid3">
          {SLOTS.map((x) => {
            const p = byId.get(set.slots[x])
            return (
              <button key={x} className={x === slot ? 'btn tall active' : 'btn tall'} onClick={() => setSlot(x)}>
                <span className="num" style={{ background: ROLE_COLOR[SLOT_ROLE[x]] }}>
                  {p?.number ?? '?'}
                </span>
                {p?.name}
              </button>
            )
          })}
        </div>

        {slot && (
          <>
            <h3>ვინ შემოდის?</h3>
            {bench.length === 0 && <p className="hint">სათადარიგო მოთამაშეები არ არიან.</p>}
            <ul className="list">
              {bench.map((p) => {
                const err = validateSub(set, slot, p.id)
                return (
                  <li key={p.id}>
                    <div>
                      <b>
                        {p.number} · {p.name}
                      </b>{' '}
                      <span className="muted">{ROLE_NAME[p.role]}</span>
                      {err && <div className="error">{err}</div>}
                    </div>
                    <button
                      className="btn small primary"
                      disabled={!!err}
                      onClick={() => {
                        s.addEvent(match.id, { type: 'sub', slot, inId: p.id })
                        onClose()
                      }}
                    >
                      შემოვიდეს
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
        <button className="btn" onClick={onClose}>
          დახურვა
        </button>
      </div>
    </div>
  )
}
