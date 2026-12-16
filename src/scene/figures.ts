import { formation } from '../domain/formations51'
import { liberoSlot, serverSlot } from '../domain/rotation'
import { SLOTS, SLOT_ROLE, type Phase, type Player, type Slot, type Zone } from '../domain/types'
import { ROLE_COLOR, SLOT_SHORT } from '../i18n/ka'
import type { Figure } from './CourtScene'

interface Options {
  setterZone: Zone
  phase: Phase
  weServe: boolean
  /** ლიბერო თამაშობს (ტაქტიკის დაფაზე — ჩამრთველი; მატჩში — თუ ლიბერო არჩეულია). */
  libero: boolean
  /** რეალური მოთამაშეები ადგილების მიხედვით (მატჩში). თუ არ არის — ზოგადი აღნიშვნები. */
  players?: Partial<Record<Slot, Player>>
  liberoPlayer?: Player
}

export function buildFigures(o: Options): Figure[] {
  const f = formation(o.setterZone, o.phase)
  const lib = o.libero ? liberoSlot(o.setterZone, o.weServe) : null
  const server = o.weServe ? serverSlot(o.setterZone) : null

  return SLOTS.map((slot) => {
    const isLibero = slot === lib
    const player = isLibero ? o.liberoPlayer : o.players?.[slot]
    const generic = isLibero ? 'ლ' : SLOT_SHORT[slot]
    return {
      key: slot,
      label: player ? String(player.number) : generic,
      sub: player ? player.name : undefined,
      color: ROLE_COLOR[isLibero ? 'L' : SLOT_ROLE[slot]],
      role: isLibero ? 'L' : SLOT_ROLE[slot],
      look: player ? player.id : isLibero ? 'libero' : slot,
      pos: f[slot],
      highlight: slot === server && o.phase === 'serve',
    }
  })
}
