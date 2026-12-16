import { rotate, serverSlot } from './rotation'
import {
  OUR_POINT_KINDS,
  SLOTS,
  type AttemptEvent,
  type AttemptKind,
  type MatchEvent,
  type PointEvent,
  type PointKind,
  type Slot,
  type Slots,
  type Zone,
} from './types'

export const MAX_SUBS_PER_SET = 6
export const SETS_TO_WIN = 3

export interface SubRecord {
  slot: Slot
  outId: string
  inId: string
}

export interface SetState {
  index: number
  us: number
  them: number
  starters: Slots
  slots: Slots
  setterZone: Zone
  weServe: boolean
  liberoId?: string
  subs: SubRecord[]
  /** ამ სეტში ჩათვლილი ქულები, რიგით. */
  points: PointEvent[]
  /** შეტევები, რომელთა შემდეგაც თამაში გაგრძელდა. */
  attempts: AttemptEvent[]
  /** მიმდინარე გათამაშების მოქმედებები (ბოლო ქულის შემდეგ), რიგით. */
  rally: AttemptKind[]
  finished: boolean
  winner?: 'us' | 'them'
}

export interface MatchState {
  sets: SetState[]
  /** მიმდინარე (დაუსრულებელი) სეტი, თუ არის. */
  current?: SetState
  setsWon: { us: number; them: number }
  finished: boolean
  winner?: 'us' | 'them'
}

export function isOurPoint(kind: PointKind): boolean {
  return (OUR_POINT_KINDS as readonly string[]).includes(kind)
}

export function setTarget(setIndex: number): number {
  return setIndex >= 4 ? 15 : 25
}

function isSetOver(us: number, them: number, index: number): boolean {
  return Math.max(us, them) >= setTarget(index) && Math.abs(us - them) >= 2
}

/** ცვლილების წესების შემოწმება. აბრუნებს შეცდომის ტექსტს ან null-ს, თუ ნებადართულია. */
export function validateSub(set: SetState, slot: Slot, inId: string): string | null {
  if (set.finished) return 'სეტი დასრულებულია'
  if (set.subs.length >= MAX_SUBS_PER_SET) return `ცვლილებების ლიმიტი ამოწურულია (${MAX_SUBS_PER_SET})`
  if (inId === set.liberoId) return 'ლიბერო ჩვეულებრივი ცვლილებით ვერ შემოვა'
  if (SLOTS.some((s) => set.slots[s] === inId)) return 'მოთამაშე უკვე მოედანზეა'

  const outId = set.slots[slot]
  const starter = set.starters[slot]
  const inIsStarter = SLOTS.some((s) => set.starters[s] === inId)

  if (inIsStarter) {
    if (inId !== starter) return 'სასტარტო მოთამაშე ბრუნდება მხოლოდ თავის ადგილზე'
    if (set.subs.some((r) => r.inId === inId)) return 'სასტარტო მოთამაშე უკვე ერთხელ დაბრუნდა'
  } else {
    if (set.subs.some((r) => r.inId === inId)) return 'სათადარიგო სეტში მხოლოდ ერთხელ შემოდის'
    if (outId !== starter) return 'სათადარიგოს ცვლის მხოლოდ ის, ვინც მან შეცვალა'
    if (set.subs.some((r) => r.outId === starter)) return 'ეს სასტარტო მოთამაშე უკვე შეიცვალა და დაბრუნდა'
  }
  return null
}

/** მოვლენების ჟურნალიდან მატჩის სრული მდგომარეობის გამოთვლა. არასწორი მოვლენები იგნორირდება. */
export function computeMatch(events: MatchEvent[]): MatchState {
  const sets: SetState[] = []
  const setsWon = { us: 0, them: 0 }
  let cur: SetState | undefined

  const matchOver = () => setsWon.us >= SETS_TO_WIN || setsWon.them >= SETS_TO_WIN

  for (const e of events) {
    if (e.type === 'setStart') {
      if (matchOver() || (cur && !cur.finished)) continue
      cur = {
        index: sets.length,
        us: 0,
        them: 0,
        starters: { ...e.slots },
        slots: { ...e.slots },
        setterZone: e.setterZone,
        weServe: e.weServe,
        liberoId: e.liberoId,
        subs: [],
        points: [],
        attempts: [],
        rally: [],
        finished: false,
      }
      sets.push(cur)
      continue
    }
    if (!cur || cur.finished) continue

    if (e.type === 'sub') {
      if (validateSub(cur, e.slot, e.inId) !== null) continue
      cur.subs.push({ slot: e.slot, outId: cur.slots[e.slot], inId: e.inId })
      cur.slots = { ...cur.slots, [e.slot]: e.inId }
      continue
    }

    if (e.type === 'attempt') {
      cur.attempts.push(e)
      cur.rally.push(e.kind)
      continue
    }

    cur.points.push(e)
    cur.rally = []
    if (isOurPoint(e.kind)) {
      cur.us++
      if (!cur.weServe) {
        cur.setterZone = rotate(cur.setterZone)
        cur.weServe = true
      }
    } else {
      cur.them++
      cur.weServe = false
    }
    if (isSetOver(cur.us, cur.them, cur.index)) {
      cur.finished = true
      cur.winner = cur.us > cur.them ? 'us' : 'them'
      setsWon[cur.winner]++
    }
  }

  const finished = matchOver()
  return {
    sets,
    current: cur && !cur.finished ? cur : undefined,
    setsWon,
    finished,
    winner: finished ? (setsWon.us > setsWon.them ? 'us' : 'them') : undefined,
  }
}

/** ამჟამინდელი მომწოდებელი (ჩვენი გუნდიდან). */
export function currentServerId(set: SetState): string {
  return set.slots[serverSlot(set.setterZone)]
}
