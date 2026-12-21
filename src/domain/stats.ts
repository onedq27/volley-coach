import { computeMatch, isOurPoint } from './match'
import type { MatchEvent, Player } from './types'

export interface PlayerStats {
  playerId: string
  /** მოგებული შეტევები (ქულა) */
  attack: number
  /** შეტევები, რომელთა შემდეგაც თამაში გაგრძელდა */
  attackInPlay: number
  /** ყველა შეტევა: მოგებული + თამაშში დარჩენილი + აცილებული + დაბლოკილი */
  attackTotal: number
  /** მოწოდება, რომლის შემდეგაც თამაში გაგრძელდა */
  serve: number
  /** მიღება / ბლოკზე შეხება / დაცვა — თამაში გაგრძელდა */
  reception: number
  /** შეფასებული მიღებები: იდეალური / კარგი / ცუდი */
  rec3: number
  rec2: number
  rec1: number
  errReception: number
  blockTouch: number
  dig: number
  block: number
  ace: number
  points: number
  errServe: number
  /** შეტევა ააცილა (აუტი ან ბადე) */
  errAttack: number
  /** შეტევა მეტოქემ დაბლოკა და ქულა აიღო */
  attackBlocked: number
  errOther: number
  /** მეტოქემ ამ მოთამაშის ბლოკიდან აუტში გაიტანა ბურთი (მეტოქის ქულა; შეცდომად არ ითვლება) */
  blockOut: number
  errors: number
}

export interface Stats {
  players: PlayerStats[]
  team: {
    us: number
    them: number
    oppError: number
    oppPoint: number
  }
}

const NUM_KEYS = ['attack', 'attackInPlay', 'attackTotal', 'serve', 'reception', 'rec3', 'rec2', 'rec1', 'errReception', 'blockTouch', 'dig', 'block', 'ace', 'points', 'errServe', 'attackBlocked', 'errAttack', 'errOther', 'blockOut', 'errors'] as const

const empty = (playerId: string): PlayerStats => ({
  playerId,
  attack: 0,
  attackInPlay: 0,
  attackTotal: 0,
  serve: 0,
  reception: 0,
  rec3: 0,
  rec2: 0,
  rec1: 0,
  errReception: 0,
  blockTouch: 0,
  dig: 0,
  block: 0,
  ace: 0,
  points: 0,
  errServe: 0,
  errAttack: 0,
  attackBlocked: 0,
  errOther: 0,
  blockOut: 0,
  errors: 0,
})

/**
 * სტატისტიკა მოვლენებიდან. setIndex — მხოლოდ ერთი სეტი (0-დან), თუ მითითებულია.
 * ითვლება მხოლოდ რეალურად ჩათვლილი ქულები.
 */
export function computeStats(events: MatchEvent[], setIndex?: number): Stats {
  const map = new Map<string, PlayerStats>()
  const team = { us: 0, them: 0, oppError: 0, oppPoint: 0 }
  const get = (id: string) => {
    let s = map.get(id)
    if (!s) map.set(id, (s = empty(id)))
    return s
  }

  for (const set of computeMatch(events).sets) {
    if (setIndex !== undefined && set.index !== setIndex) continue
    for (const e of set.points) {
      if (isOurPoint(e.kind)) team.us++
      else team.them++

      if (e.kind === 'oppError') team.oppError++
      else if (e.kind === 'oppPoint') team.oppPoint++
      else if (e.kind === 'blockOut') {
        // მეტოქის მოგებული ქულაა და არა ჩვენი შეცდომა; ბლოკზე მდგომს ცალკე ეთვლება
        team.oppPoint++
        if (e.playerId) get(e.playerId).blockOut++
      }
      else if (e.playerId) {
        const s = get(e.playerId)
        s[e.kind]++
        if (e.kind === 'attack' || e.kind === 'errAttack' || e.kind === 'attackBlocked') s.attackTotal++
        if (isOurPoint(e.kind)) s.points++
        else s.errors++
      }
    }
    for (const a of set.attempts) {
      // მარტივი ბურთი / გადაგდება მოთამაშის გარეშე იწერება და სტატისტიკაში არ ითვლება
      if (!a.playerId || a.kind === 'freeBall' || a.kind === 'freeOver') continue
      const s = get(a.playerId)
      if (a.kind === 'attack') {
        s.attackInPlay++
        s.attackTotal++
      } else {
        s[a.kind]++
        if (a.kind === 'reception' && a.rating) s[`rec${a.rating}`]++
      }
    }
  }
  return { players: [...map.values()], team }
}

/** შეტევის ეფექტურობა პროცენტებში: (მოგებული − აცილებული − დაბლოკილი) / ყველა შეტევა. null — თუ შეტევა არ ყოფილა. */
export function attackEfficiency(s: PlayerStats): number | null {
  if (s.attackTotal === 0) return null
  return Math.round(((s.attack - s.errAttack - s.attackBlocked) / s.attackTotal) * 100)
}

/**
 * მიღების საშუალო შეფასება 0–3 შკალაზე (შეცდომა = 0). ითვლება მხოლოდ შეფასებული მიღებები.
 * null — თუ შეფასებული მიღება არ ყოფილა.
 */
export function receptionAverage(s: PlayerStats): number | null {
  const rated = s.rec3 + s.rec2 + s.rec1 + s.errReception
  if (rated === 0) return null
  return (3 * s.rec3 + 2 * s.rec2 + s.rec1) / rated
}

/** ყველა მოწოდება: ეისი + თამაშში დარჩენილი + შეცდომა. */
export function serveTotal(s: PlayerStats): number {
  return s.ace + s.serve + s.errServe
}

export function mergeStats(list: Stats[]): Stats {
  const map = new Map<string, PlayerStats>()
  const team = { us: 0, them: 0, oppError: 0, oppPoint: 0 }
  for (const st of list) {
    team.us += st.team.us
    team.them += st.team.them
    team.oppError += st.team.oppError
    team.oppPoint += st.team.oppPoint
    for (const p of st.players) {
      const cur = map.get(p.playerId) ?? empty(p.playerId)
      for (const k of NUM_KEYS) cur[k] += p[k]
      map.set(p.playerId, cur)
    }
  }
  return { players: [...map.values()], team }
}

export function statsToCsv(stats: Stats, players: Player[]): string {
  const byId = new Map(players.map((p) => [p.id, p]))
  const header = ['ნომერი', 'სახელი', 'ქულები', 'შეტევა (ქულა)', 'შეტევები სულ', 'ეფექტურობა %', 'ბლოკი', 'ეისი', 'შეცდომები', 'მოწოდების შეცდ.', 'შეტევა ააცილა', 'სხვა შეცდ.', 'მიღება', 'ბლოკზე შეხება', 'დაცვა', 'მიღების შეცდ.', 'მიღების საშ. (0–3)', 'მოწოდებები სულ', 'შეტევა დაბლოკეს', 'ბლოკ-აუტი']
  const rows = [...stats.players]
    .sort((a, b) => b.points - a.points)
    .map((s) => {
      const p = byId.get(s.playerId)
      const name = (p?.name ?? '?').replace(/"/g, '""')
      return [p?.number ?? '', `"${name}"`, s.points, s.attack, s.attackTotal, attackEfficiency(s) ?? '', s.block, s.ace, s.errors, s.errServe, s.errAttack, s.errOther, s.reception + s.errReception, s.blockTouch, s.dig, s.errReception, receptionAverage(s)?.toFixed(2) ?? '', serveTotal(s), s.attackBlocked, s.blockOut].join(',')
    })
  return [header.join(','), ...rows].join('\n')
}
