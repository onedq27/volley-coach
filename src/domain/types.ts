export type Role = 'S' | 'OPP' | 'OH' | 'MB' | 'L'

export interface Player {
  id: string
  number: number
  name: string
  role: Role
}

/** მოედნის ზონა 1–6 (1 = უკანა მარჯვენა, მომწოდებელი; საათის საწინააღმდეგოდ). */
export type Zone = 1 | 2 | 3 | 4 | 5 | 6

/**
 * 5-1 სისტემის ტაქტიკური ადგილები მოწოდების რიგით.
 * გამთამაშებელი (S) → მიმღები 1 → ცენტრალური 1 → დიაგონალი → მიმღები 2 → ცენტრალური 2
 */
export const SLOTS = ['S', 'OH1', 'MB1', 'OPP', 'OH2', 'MB2'] as const
export type Slot = (typeof SLOTS)[number]

export type Slots = Record<Slot, string>

export const SLOT_ROLE: Record<Slot, Role> = {
  S: 'S',
  OH1: 'OH',
  MB1: 'MB',
  OPP: 'OPP',
  OH2: 'OH',
  MB2: 'MB',
}

/** მოედნის ჩვენი ნახევრის კოორდინატი: x 0..9 (მარცხნიდან მარჯვნივ, ბადისკენ პირით), y 0..9 (მანძილი ბადიდან). */
export interface Point {
  x: number
  y: number
}

export type Phase = 'serveReceive' | 'attack' | 'defense' | 'serve'

/** ჩვენი ქულის ტიპები */
export const OUR_POINT_KINDS = ['attack', 'block', 'ace', 'oppError'] as const
/** მეტოქის ქულის ტიპები */
export const THEIR_POINT_KINDS = ['errServe', 'errAttack', 'attackBlocked', 'errReception', 'errOther', 'blockOut', 'oppPoint'] as const
export type PointKind = (typeof OUR_POINT_KINDS)[number] | (typeof THEIR_POINT_KINDS)[number]

interface EventBase {
  /** ვიდეოს დრო წამებში — მეორე ეტაპისთვის (ვიდეო ანალიზი). */
  videoTime?: number
}

export interface SetStartEvent extends EventBase {
  type: 'setStart'
  slots: Slots
  setterZone: Zone
  weServe: boolean
  liberoId?: string
}

export interface PointEvent extends EventBase {
  type: 'point'
  kind: PointKind
  playerId?: string
}

export interface SubEvent extends EventBase {
  type: 'sub'
  slot: Slot
  inId: string
}

/** მოქმედება, რომლის შემდეგაც თამაში გრძელდება (ქულა არ იწერება). */
/**
 * freeBall — მეტოქემ მარტივი (შეუტევავი) ბურთი გადმოგვიგდო და ავიღეთ.
 * freeOver — ბურთი შეტევის გარეშე გადავუგდეთ მეტოქეს.
 * ეს ორი მხოლოდ გათამაშების მსვლელობას აღწერს: მოთამაშე არ ეთითება და სტატისტიკაში არ ითვლება.
 */
export const ATTEMPT_KINDS = ['serve', 'reception', 'attack', 'blockTouch', 'dig', 'freeBall', 'freeOver'] as const
export type AttemptKind = (typeof ATTEMPT_KINDS)[number]

/** მოქმედებები მოთამაშის გარეშე — სტატისტიკაში არ ხვდება. */
export const UNASSIGNED_ATTEMPTS: readonly AttemptKind[] = ['freeBall', 'freeOver']

export type ReceptionRating = 1 | 2 | 3

export interface AttemptEvent extends EventBase {
  type: 'attempt'
  kind: AttemptKind
  /** მიღების შეფასება: 3 — იდეალური, 2 — კარგი, 1 — ცუდი. (შეცდომა ცალკე ქულაა: errReception.) */
  rating?: ReceptionRating
  /** არ ეთითება მარტივ ბურთსა და გადაგდებაზე (UNASSIGNED_ATTEMPTS). */
  playerId?: string
}

export type MatchEvent = SetStartEvent | PointEvent | SubEvent | AttemptEvent

export interface Match {
  id: string
  date: string
  opponent: string
  events: MatchEvent[]
}
