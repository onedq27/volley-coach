import { useMemo, useState } from 'react'
import { computeMatch } from '../domain/match'
import { attackEfficiency, computeStats, receptionAverage, serveTotal, type PlayerStats, mergeStats, statsToCsv } from '../domain/stats'
import { ROLE_COLOR } from '../i18n/ka'
import { useStore } from '../store/store'
import { NoTeam, TeamPicker } from './TeamPicker'

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('ka-GE')

interface Col {
  label: string
  title?: string
  value: (r: PlayerStats) => number | string
  /** შეცდომების სვეტი — წითლად */
  neg?: boolean
}

/** სტატისტიკის ჯგუფები — ცხრილში ფერით და გამყოფი ხაზით გამოყოფილი. */
const GROUPS: { name: string; color: string; cols: Col[] }[] = [
  {
    name: 'შეტევა',
    color: '#2563eb',
    cols: [
      { label: 'ქულა', title: 'შეტევით აღებული ქულები', value: (r) => r.attack },
      { label: 'სულ', title: 'ყველა შეტევა: ქულა + თამაშში დარჩენილი + აცილებული + დაბლოკილი', value: (r) => r.attackTotal },
      { label: 'ააცილა', title: 'შეტევა ააცილა: აუტი ან ბადე', value: (r) => r.errAttack, neg: true },
      { label: 'დაბლოკეს', title: 'რამდენჯერ დაბლოკა მეტოქემ ამ მოთამაშის შეტევა (მეტოქის ქულა)', value: (r) => r.attackBlocked, neg: true },
      {
        label: 'ეფექტ.',
        title: '(ქულა − აცილებული − დაბლოკილი) / ყველა შეტევა',
        value: (r) => {
          const e = attackEfficiency(r)
          return e === null ? '—' : `${e}%`
        },
      },
    ],
  },
  {
    name: 'მოწოდება',
    color: '#d97706',
    cols: [
      { label: 'ეისი', value: (r) => r.ace },
      { label: 'სულ', title: 'ყველა მოწოდება: ეისი + თამაშში დარჩენილი + შეცდომა', value: (r) => serveTotal(r) },
      { label: 'შეცდ.', title: 'მოწოდების შეცდომა', value: (r) => r.errServe, neg: true },
    ],
  },
  {
    name: 'მიღება',
    color: '#16a34a',
    cols: [
      { label: 'სულ', title: 'ყველა მიღება, შეცდომების ჩათვლით', value: (r) => r.reception + r.errReception },
      { label: 'იდეალ.', title: 'იდეალური მიღებები (შეფასება 3)', value: (r) => r.rec3 },
      { label: 'შეცდ.', title: 'მიღების შეცდომა', value: (r) => r.errReception, neg: true },
      {
        label: 'საშ.',
        title: 'საშუალო შეფასება: 3 — იდეალური, 2 — კარგი, 1 — ცუდი, 0 — შეცდომა',
        value: (r) => receptionAverage(r)?.toFixed(2) ?? '—',
      },
    ],
  },
  {
    name: 'ბლოკი',
    color: '#9333ea',
    cols: [
      { label: 'ქულა', title: 'ბლოკით აღებული ქულები', value: (r) => r.block },
      { label: 'შეხება', title: 'ბლოკზე შეხება, თამაში გაგრძელდა', value: (r) => r.blockTouch },
      { label: 'ბლ.-აუტი', title: 'ბლოკ-აუტი: მეტოქემ ამ მოთამაშის ბლოკიდან ბურთი აუტში გაიტანა (მეტოქის ქულა)', value: (r) => r.blockOut, neg: true },
    ],
  },
  {
    name: 'დაცვა',
    color: '#0891b2',
    cols: [{ label: 'აღება', title: 'დაცვაში აღებული ბურთი, თამაში გაგრძელდა', value: (r) => r.dig }],
  },
  {
    name: 'შეცდომები',
    color: '#dc2626',
    cols: [
      { label: 'სხვა', title: 'სხვა შეცდომა (ბადე, ხაზი და ა.შ.)', value: (r) => r.errOther, neg: true },
      { label: 'სულ', title: 'ყველა შეცდომა, რომელმაც მეტოქეს ქულა მისცა', value: (r) => r.errors, neg: true },
    ],
  },
]

export function StatsScreen() {
  const players = useStore((s) => s.players)
  const matches = useStore((s) => s.matches)
  const teamName = useStore((s) => s.teamName)
  const teamId = useStore((s) => s.teamId)
  /** null — მატჩების სია; 'all' — სრული სტატისტიკა; სხვა — ერთი მატჩის id */
  const [view, setView] = useState<string | null>(null)
  const [setIdx, setSetIdx] = useState<number | 'all'>('all')

  const match = matches.find((m) => m.id === view)
  const open = view === 'all' || match ? view : null
  const sets = match ? computeMatch(match.events).sets : []

  const stats = useMemo(() => {
    if (match) return computeStats(match.events, setIdx === 'all' ? undefined : setIdx)
    return mergeStats(matches.map((m) => computeStats(m.events)))
  }, [match, matches, setIdx])

  const byId = new Map(players.map((p) => [p.id, p]))
  const rows = [...stats.players].sort((a, b) => b.points - a.points || a.errors - b.errors)
  const maxPoints = Math.max(1, ...rows.map((r) => r.points))

  const download = () => {
    const blob = new Blob(['\uFEFF' + statsToCsv(stats, players)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `statistika-${match ? match.opponent : 'yvela'}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const go = (v: string | null) => {
    setView(v)
    setSetIdx('all')
  }

  if (!teamId) return <NoTeam title="სტატისტიკა" />

  if (matches.length === 0) {
    return (
      <div className="page">
        <section className="card">
          <TeamPicker />
          <h2>სტატისტიკა</h2>
          <p className="hint">ჯერ მატჩი არ ჩაწერილა. დაიწყე „მატჩი" ტაბიდან.</p>
        </section>
      </div>
    )
  }

  if (open === null) {
    const summaries = matches.map((m) => ({ m, st: computeMatch(m.events) }))
    const won = summaries.filter((x) => x.st.winner === 'us').length
    const lost = summaries.filter((x) => x.st.winner === 'them').length
    const live = matches.length - won - lost
    return (
      <div className="page">
        <section className="card">
          <TeamPicker />
          <h2>სტატისტიკა</h2>
          <button className="pick total" onClick={() => go('all')}>
            <div>
              <b>სრული სტატისტიკა</b>
              <div className="muted">
                ყველა მატჩი ერთად · {matches.length} მატჩი · მოგება {won}, წაგება {lost}
                {live > 0 && `, დაუსრულებელი ${live}`}
              </div>
            </div>
            <span className="chev">›</span>
          </button>
        </section>

        <section className="card">
          <h2>მატჩები</h2>
          {summaries.map(({ m, st }) => (
            <div key={m.id} className="match-stat">
              <button className="pick" onClick={() => go(m.id)}>
                <div>
                  <b>{m.opponent}</b> <span className="muted">{fmtDate(m.date)}</span>
                  <div className="muted">{st.sets.length > 0 ? 'მთელი მატჩის სტატისტიკა' : 'სეტი არ დაწყებულა'}</div>
                </div>
                <span className={`res ${st.winner === 'us' ? 'win' : st.winner === 'them' ? 'loss' : ''}`}>
                  {st.setsWon.us}:{st.setsWon.them}
                </span>
                <span className="chev">›</span>
              </button>
              {st.sets.length > 0 && (
                <div className="set-chips">
                  {st.sets.map((x, i) => (
                    <button
                      key={i}
                      className="chip"
                      onClick={() => {
                        setView(m.id)
                        setSetIdx(i)
                      }}
                    >
                      სეტი {i + 1}
                      <b className={x.finished ? (x.winner === 'us' ? 'win' : 'loss') : ''}>
                        {x.us}:{x.them}
                      </b>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      </div>
    )
  }

  return (
    <div className="page wide">
      <section className="card">
        <div className="row spread">
          <button className="btn small" onClick={() => go(null)}>
            ← მატჩები
          </button>
          <button className="btn small" disabled={rows.length === 0} onClick={download}>
            ⬇ CSV
          </button>
        </div>
        <h2>
          {teamName}: {match ? `${match.opponent} · ${fmtDate(match.date)}` : `სრული სტატისტიკა · ${matches.length} მატჩი`}
        </h2>
        {match && sets.length > 0 && (
          <div className="row">
            <button className={setIdx === 'all' ? 'btn small primary' : 'btn small'} onClick={() => setSetIdx('all')}>
              მთელი მატჩი
            </button>
            {sets.map((x, i) => (
              <button key={i} className={setIdx === i ? 'btn small primary' : 'btn small'} onClick={() => setSetIdx(i)}>
                სეტი {i + 1} · {x.us}:{x.them}
              </button>
            ))}
          </div>
        )}

        <div className="tiles">
          <div>
            <span>ჩვენი ქულები</span>
            <b>{stats.team.us}</b>
          </div>
          <div>
            <span>მეტოქის ქულები</span>
            <b>{stats.team.them}</b>
          </div>
          <div>
            <span>მეტოქის შეცდომებით</span>
            <b>{stats.team.oppError}</b>
          </div>
          <div>
            <span>ჩვენი შეცდომებით წაგებული</span>
            <b>{stats.team.them - stats.team.oppPoint}</b>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="hint">ამ არჩევანში მოთამაშეების ქულები ჯერ არ არის.</p>
        ) : (
          <div className="scroll-x">
            <table className="table stats">
              <thead>
                <tr>
                  <th rowSpan={2}>მოთამაშე</th>
                  <th rowSpan={2}>ქულები</th>
                  {GROUPS.map((g) => (
                    <th key={g.name} colSpan={g.cols.length} className="group" style={{ background: g.color }}>
                      {g.name}
                    </th>
                  ))}
                </tr>
                <tr>
                  {GROUPS.map((g) =>
                    g.cols.map((c, i) => (
                      <th
                        key={g.name + c.label}
                        title={c.title}
                        className={i === 0 ? 'gs' : undefined}
                        style={{ background: g.color + '26', borderLeftColor: g.color }}
                      >
                        {c.label}
                      </th>
                    )),
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const p = byId.get(r.playerId)
                  return (
                    <tr key={r.playerId}>
                      <td>
                        <span className="num" style={{ background: ROLE_COLOR[p?.role ?? 'OH'] }}>
                          {p?.number ?? '?'}
                        </span>{' '}
                        {p?.name ?? 'წაშლილი მოთამაშე'}
                      </td>
                      <td>
                        <div className="bar">
                          <i style={{ width: `${(r.points / maxPoints) * 100}%` }} />
                          <b>{r.points}</b>
                        </div>
                      </td>
                      {GROUPS.map((g) =>
                        g.cols.map((c, i) => {
                          const v = c.value(r)
                          const cls = [i === 0 ? 'gs' : '', v === 0 || v === '—' ? 'zero' : c.neg ? 'neg' : ''].join(' ')
                          return (
                            <td key={g.name + c.label} className={cls} style={{ background: g.color + '14', borderLeftColor: g.color }}>
                              {v}
                            </td>
                          )
                        }),
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
