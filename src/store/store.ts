import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { SLOTS, SLOT_ROLE, type Match, type MatchEvent, type Player, type Role, type Slot } from '../domain/types'

const uid = () => Math.random().toString(36).slice(2, 10)

interface State {
  players: Player[]
  /** ნაგულისხმევი სასტარტო ექვსეული (ადგილი → მოთამაშე). */
  lineup: Partial<Record<Slot, string>>
  liberoId?: string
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

const DEMO: [number, string, Role][] = [
  [1, 'გიორგი', 'S'],
  [7, 'ლუკა', 'OH'],
  [10, 'ნიკა', 'MB'],
  [9, 'სანდრო', 'OPP'],
  [5, 'დათო', 'OH'],
  [12, 'ლაშა', 'MB'],
  [3, 'ირაკლი', 'L'],
  [4, 'ბექა', 'S'],
  [8, 'თორნიკე', 'OH'],
  [11, 'ზურა', 'MB'],
  [14, 'ვახო', 'OPP'],
]

export const useStore = create<State>()(
  persist(
    (set) => ({
      players: [],
      lineup: {},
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
    { name: 'volley-coach-v1' },
  ),
)
