import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { SLOTS, SLOT_ROLE, type Match, type MatchEvent, type Player, type Role, type Slot, type Zone } from '../domain/types'

const uid = () => Math.random().toString(36).slice(2, 10)

/** არააქტიური გუნდი — შენახული მთლიანად: მოთამაშეები, ექვსეული და მისი მატჩები. */
export interface SavedTeam {
  id: string
  name: string
  players: Player[]
  lineup: Partial<Record<Slot, string>>
  liberoId?: string
  startZone?: Zone
  matches: Match[]
}

interface State {
  /** აქტიური გუნდი. players / lineup / liberoId / matches ყოველთვის მას ეკუთვნის. */
  teamId: string
  teamName: string
  /** დანარჩენი გუნდები */
  others: SavedTeam[]
  addTeam: (name: string) => void
  switchTeam: (id: string) => void
  renameTeam: (name: string) => void
  /** შლის აქტიურ გუნდს მის მატჩებთან ერთად; აქტიური ხდება სხვა გუნდი (ან ახალი ცარიელი). */
  deleteTeam: () => void

  players: Player[]
  /** ნაგულისხმევი სასტარტო ექვსეული (ადგილი → მოთამაშე). */
  lineup: Partial<Record<Slot, string>>
  liberoId?: string
  /** ნაგულისხმევად რომელ ზონაში იწყებს გამთამაშებელი */
  startZone: Zone
  setStartZone: (z: Zone) => void
  matches: Match[]
  activeMatchId?: string

  addPlayer: (p: Omit<Player, 'id'>) => void
  updatePlayer: (id: string, patch: Partial<Omit<Player, 'id'>>) => void
  removePlayer: (id: string) => void
  setLineupSlot: (slot: Slot, playerId: string | undefined) => void
  setLibero: (playerId: string | undefined) => void
  seedDemoTeam: () => void

  createMatch: (opponent: string) => void
  setActiveMatch: (id: string | undefined) => void
  deleteMatch: (id: string) => void
  addEvent: (matchId: string, e: MatchEvent) => void
  undo: (matchId: string) => void
}

// 14 მოთამაშე: 2 გამთამაშებელი, 4 მიმღები, 4 ცენტრალური, 2 დიაგონალი, 2 ლიბერო
const DEMO: [number, string, Role][] = [
  [1, 'გიორგი', 'S'],
  [4, 'ბექა', 'S'],
  [7, 'ლუკა', 'OH'],
  [5, 'დათო', 'OH'],
  [8, 'თორნიკე', 'OH'],
  [15, 'საბა', 'OH'],
  [10, 'ნიკა', 'MB'],
  [12, 'ლაშა', 'MB'],
  [11, 'ზურა', 'MB'],
  [17, 'გუგა', 'MB'],
  [9, 'სანდრო', 'OPP'],
  [14, 'ვახო', 'OPP'],
  [3, 'ირაკლი', 'L'],
  [6, 'ალეკო', 'L'],
]

const pack = (s: State): SavedTeam => ({
  id: s.teamId,
  name: s.teamName,
  players: s.players,
  lineup: s.lineup,
  liberoId: s.liberoId,
  startZone: s.startZone,
  matches: s.matches,
})
const unpack = (t: SavedTeam) => ({
  teamId: t.id,
  teamName: t.name,
  players: t.players,
  lineup: t.lineup,
  liberoId: t.liberoId,
  startZone: t.startZone ?? (1 as Zone),
  matches: t.matches,
  activeMatchId: undefined,
})

export const useStore = create<State>()(
  persist(
    (set) => ({
      // '' — გუნდი ჯერ არ შექმნილა (ან ყველა წაიშალა)
      teamId: '',
      teamName: '',
      others: [],
      addTeam: (name) =>
        set((s) => ({
          others: s.teamId ? [...s.others, pack(s)] : s.others,
          teamId: uid(),
          teamName: name,
          players: [],
          lineup: {},
          liberoId: undefined,
          startZone: 1 as Zone,
          matches: [],
          activeMatchId: undefined,
        })),
      switchTeam: (id) =>
        set((s) => {
          const next = s.others.find((t) => t.id === id)
          if (!next) return s
          return { ...unpack(next), others: [...s.others.filter((t) => t.id !== id), pack(s)] }
        }),
      renameTeam: (name) => set({ teamName: name }),
      deleteTeam: () =>
        set((s) => {
          const [next, ...rest] = s.others
          if (next) return { ...unpack(next), others: rest }
          return { teamId: '', teamName: '', players: [], lineup: {}, liberoId: undefined, startZone: 1 as Zone, matches: [], activeMatchId: undefined }
        }),

      players: [],
      lineup: {},
      startZone: 1,
      setStartZone: (z) => set({ startZone: z }),
      matches: [],

      addPlayer: (p) => set((s) => ({ players: [...s.players, { ...p, id: uid() }] })),
      updatePlayer: (id, patch) =>
        set((s) => ({ players: s.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      removePlayer: (id) =>
        set((s) => {
          const lineup = { ...s.lineup }
          for (const slot of SLOTS) if (lineup[slot] === id) delete lineup[slot]
          return {
            players: s.players.filter((p) => p.id !== id),
            lineup,
            liberoId: s.liberoId === id ? undefined : s.liberoId,
          }
        }),
      setLineupSlot: (slot, playerId) =>
        set((s) => {
          const lineup = { ...s.lineup }
          // ერთი მოთამაშე მხოლოდ ერთ ადგილზე
          for (const other of SLOTS) if (playerId && lineup[other] === playerId) delete lineup[other]
          if (playerId) lineup[slot] = playerId
          else delete lineup[slot]
          return { lineup, liberoId: s.liberoId === playerId ? undefined : s.liberoId }
        }),
      setLibero: (playerId) =>
        set((s) => {
          const lineup = { ...s.lineup }
          for (const slot of SLOTS) if (playerId && lineup[slot] === playerId) delete lineup[slot]
          return { liberoId: playerId, lineup }
        }),
      seedDemoTeam: () =>
        set(() => {
          const players = DEMO.map(([number, name, role]) => ({ id: uid(), number, name, role }))
          const lineup: Partial<Record<Slot, string>> = {}
          const used = new Set<string>()
          for (const slot of SLOTS) {
            const p = players.find((x) => x.role === SLOT_ROLE[slot] && !used.has(x.id))
            if (p) {
              lineup[slot] = p.id
              used.add(p.id)
            }
          }
          return { players, lineup, liberoId: players.find((p) => p.role === 'L')?.id }
        }),

      createMatch: (opponent) =>
        set((s) => {
          const m: Match = { id: uid(), date: new Date().toISOString(), opponent, events: [] }
          return { matches: [m, ...s.matches], activeMatchId: m.id }
        }),
      setActiveMatch: (id) => set({ activeMatchId: id }),
      deleteMatch: (id) =>
        set((s) => ({
          matches: s.matches.filter((m) => m.id !== id),
          activeMatchId: s.activeMatchId === id ? undefined : s.activeMatchId,
        })),
      addEvent: (matchId, e) =>
        set((s) => ({
          matches: s.matches.map((m) => (m.id === matchId ? { ...m, events: [...m.events, e] } : m)),
        })),
      undo: (matchId) =>
        set((s) => ({
          matches: s.matches.map((m) => (m.id === matchId ? { ...m, events: m.events.slice(0, -1) } : m)),
        })),
    }),
    {
      name: 'volley-coach-v1',
      // ძველი ვერსიის მონაცემები (გუნდების გარეშე): არსებული მოთამაშეები და მატჩები ხდება გუნდი „ჩემი გუნდი"
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>
        const merged = { ...current, ...p }
        if (!p.teamId && ((p.players?.length ?? 0) > 0 || (p.matches?.length ?? 0) > 0)) {
          merged.teamId = 'main'
          merged.teamName = 'ჩემი გუნდი'
        }
        return merged
      },
    },
  ),
)
