import { SLOTS, type Slot, type Zone } from './types'

/** რომელ ზონაშია ადგილი, როცა გამთამაშებელი setterZone ზონაშია. */
export function zoneOfSlot(slot: Slot, setterZone: Zone): Zone {
  const i = SLOTS.indexOf(slot)
  return (((setterZone - 1 + i) % 6) + 1) as Zone
}

export function slotAtZone(zone: Zone, setterZone: Zone): Slot {
  const i = (((zone - setterZone) % 6) + 6) % 6
  return SLOTS[i]
}

/** ერთი როტაცია (საათის ისრით): გამთამაშებელი 1→6→5→4→3→2→1. */
export function rotate(setterZone: Zone): Zone {
  return (setterZone === 1 ? 6 : setterZone - 1) as Zone
}

export function isFrontRow(zone: Zone): boolean {
  return zone === 2 || zone === 3 || zone === 4
}

/** წინა ხაზის სამი ადგილი, მარცხნიდან მარჯვნივ (ზონები 4, 3, 2). */
export function frontRowSlots(setterZone: Zone): Slot[] {
  return ([4, 3, 2] as Zone[]).map((z) => slotAtZone(z, setterZone))
}

export function serverSlot(setterZone: Zone): Slot {
  return slotAtZone(1, setterZone)
}

/**
 * ადგილი, რომელსაც ლიბერო ცვლის: უკანა ხაზის ცენტრალური.
 * თუ ეს ცენტრალური ახლა აწოდებს (ზონა 1 და ჩვენი მოწოდებაა) — ლიბერო არ შემოდის.
 */
export function liberoSlot(setterZone: Zone, weServe: boolean): Slot | null {
  for (const slot of ['MB1', 'MB2'] as const) {
    const zone = zoneOfSlot(slot, setterZone)
    if (isFrontRow(zone)) continue
    if (zone === 1 && weServe) return null
    return slot
  }
  return null
}
