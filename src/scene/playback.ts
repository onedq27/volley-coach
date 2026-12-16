import { useEffect, useState } from 'react'
import { formation, SEQUENCES } from '../domain/formations51'
import { isFrontRow, serverSlot, zoneOfSlot } from '../domain/rotation'
import { SLOTS, type Phase, type Slot, type Zone } from '../domain/types'
import type { BallPos, Move } from './CourtScene'

export type Mode = 'receive' | 'serve'

/** რამდენ ხანს ჩანს თითო ფაზა გათამაშების ჩვენებისას (ბურთის ფრენის ჩათვლით). */
export const STEP_MS = 5200

/**
 * ბურთის გზა თითო ფაზაში (y < 0 — მეტოქის ნახევარი).
 * მიღება: ბურთი მეტოქის მომწოდებელთან → შეტევა: მიმღები → გამთამაშებელი → შემტევი → დაცვა: ბურთი მეტოქის მხარეს.
 */
export function ballPath(setterZone: Zone, phase: Phase, mode: Mode): BallPos[] {
  if (phase === 'serve') {
    const s = formation(setterZone, 'serve')[serverSlot(setterZone)]
    return [{ x: s.x + 0.4, y: s.y, h: 1.2 }]
  }
  if (phase === 'serveReceive') return [{ x: 1.5, y: -9.8, h: 1.4 }]
  if (phase === 'attack') {
    const rec = formation(setterZone, 'serveReceive')
    const att = formation(setterZone, 'attack')
    // მიმღები: უკანა სამეულიდან ცენტრთან ყველაზე ახლოს მდგომი
    const passers = (['OH1', 'OH2', 'MB1', 'MB2'] as Slot[]).filter((s) => rec[s].y > 5)
    const passer = passers.reduce((a, b) => (Math.abs(rec[a].x - 4.5) <= Math.abs(rec[b].x - 4.5) ? a : b))
    const hitter: Slot = isFrontRow(zoneOfSlot('OH1', setterZone)) ? 'OH1' : 'OH2'
    return [
      { x: rec[passer].x, y: rec[passer].y - 0.4, h: 0.9 },
      { x: att.S.x - 0.3, y: att.S.y + 0.2, h: 2.5 },
      { x: att[hitter].x + 0.2, y: 0.6, h: 3.0 },
    ]
  }
  // დაცვა: ბურთი მეტოქის მხარესაა — ჩვენი შეტევის ან მოწოდების შემდეგ
  return mode === 'receive' ? [{ x: 3, y: -4.5, h: 0.15 }] : [{ x: 4.5, y: -6, h: 0.9 }]
}

/** ისრები: ვინ საიდან სად გადადის წინა ფაზიდან ამ ფაზაში. პირველ ფაზაში ისრები არ არის. */
export function phaseMoves(setterZone: Zone, mode: Mode, step: number): Move[] {
  if (step <= 0) return []
  const seq = SEQUENCES[mode]
  const from = formation(setterZone, seq[step - 1])
  const to = formation(setterZone, seq[step])
  return SLOTS.filter((s) => Math.hypot(to[s].x - from[s].x, to[s].y - from[s].y) > 0.5).map((s) => ({
    key: s,
    from: from[s],
    to: to[s],
  }))
}

/** ფაზების დაკვრა: ყოველ STEP_MS-ში შემდეგ ფაზაზე გადასვლა. */
export function usePlayback(length: number, opts: { returnToStart?: boolean } = {}) {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const last = length - 1

  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => {
      if (step < last) setStep(step + 1)
      else {
        setPlaying(false)
        if (opts.returnToStart) setStep(0)
      }
    }, STEP_MS)
    return () => clearTimeout(t)
  }, [playing, step, last, opts.returnToStart])

  return {
    step: Math.min(step, last),
    playing,
    /** დაკვრა/გაჩერება. მოძრაობა მაშინვე იწყება: პირველი ფაზიდან პირდაპირ მეორეზე გადავდივართ. */
    toggle: () => {
      if (playing) {
        setPlaying(false)
        return
      }
      setStep(step >= last ? 1 : step + 1)
      setPlaying(true)
    },
    goto: (i: number) => {
      setStep(i)
      setPlaying(false)
    },
    reset: () => {
      setStep(0)
      setPlaying(false)
    },
  }
}
