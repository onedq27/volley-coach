import { isFrontRow, serverSlot, zoneOfSlot } from './rotation'
import { SLOTS, SLOT_ROLE, type Phase, type Point, type Slot, type Zone } from './types'

export type Formation = Record<Slot, Point>

const p = (x: number, y: number): Point => ({ x, y })

/** ზონების საბაზისო (როტაციული) წერტილები. */
export const ZONE_BASE: Record<Zone, Point> = {
  4: p(1.5, 1.5),
  3: p(4.5, 1.5),
  2: p(7.5, 1.5),
  5: p(1.5, 6.5),
  6: p(4.5, 6.5),
  1: p(7.5, 6.5),
}

/**
 * მიღების განლაგებები 5-1 სისტემაში, გამთამაშებლის ზონის მიხედვით.
 * სამი მიმღები (ორი OH + ლიბერო/უკანა ცენტრალური), გამთამაშებელი „იმალება" და გადის ბადესთან.
 * ყველა განლაგება აკმაყოფილებს გადაფარვის წესს (იხ. ტესტი).
 */
const SERVE_RECEIVE: Record<Zone, Formation> = {
  1: { S: p(7.8, 6.5), OH1: p(7.0, 5.5), MB1: p(2.5, 0.8), OPP: p(0.8, 1.0), OH2: p(1.8, 5.8), MB2: p(4.5, 6.0) },
  6: { S: p(4.8, 1.8), OH1: p(7.0, 6.0), MB1: p(7.5, 0.8), OPP: p(4.0, 0.8), OH2: p(1.5, 5.5), MB2: p(4.0, 6.3) },
  5: { S: p(1.2, 1.6), OH1: p(5.0, 6.2), MB1: p(7.5, 6.0), OPP: p(8.0, 2.0), OH2: p(2.8, 5.5), MB2: p(0.6, 0.6) },
  4: { S: p(1.0, 0.6), OH1: p(1.8, 5.8), MB1: p(4.5, 6.2), OPP: p(8.2, 7.0), OH2: p(7.0, 5.5), MB2: p(2.5, 0.8) },
  3: { S: p(5.0, 0.6), OH1: p(1.5, 5.5), MB1: p(4.0, 6.3), OPP: p(5.5, 7.8), OH2: p(7.0, 6.0), MB2: p(7.5, 0.8) },
  2: { S: p(7.5, 0.6), OH1: p(2.5, 5.5), MB1: p(0.8, 0.8), OPP: p(1.0, 7.5), OH2: p(4.8, 6.2), MB2: p(7.3, 6.0) },
}

function byRole(setterZone: Zone, pick: (role: 'S' | 'OPP' | 'OH' | 'MB', front: boolean) => Point): Formation {
  const out = {} as Formation
  for (const slot of SLOTS) {
    const front = isFrontRow(zoneOfSlot(slot, setterZone))
    out[slot] = pick(SLOT_ROLE[slot] as 'S' | 'OPP' | 'OH' | 'MB', front)
  }
  return out
}

const LEFT_ATTACK = p(1.0, 3.0)
const RIGHT_ATTACK = p(8.2, 3.0)

/**
 * შეტევა მიღების შემდეგ: გამთამაშებელი სამიზნე წერტილში, შემტევები გასარბენ პოზიციებზე.
 * გამონაკლისი — როტაცია 1 (გამთამაშებელი 1 ზონაში): დიაგონალი მე-4 ზონაში რჩება და მარცხნიდან უტევს,
 * წინა ხაზის მიმღები კი მე-2 ზონიდან (მარჯვნიდან). ადგილებს მხოლოდ შეტევის შემდეგ ცვლიან.
 */
function attack(setterZone: Zone): Formation {
  const noSwitch = setterZone === 1
  return byRole(setterZone, (role, front) => {
    switch (role) {
      case 'S':
        return p(6.0, 0.5)
      case 'OH':
        return front ? (noSwitch ? RIGHT_ATTACK : LEFT_ATTACK) : p(4.5, 4.2) // უკანა — „პაიპი"
      case 'MB':
        return front ? p(4.3, 2.5) : p(3.0, 6.0) // უკანა (ლიბერო) — დაზღვევა
      case 'OPP':
        return front ? (noSwitch ? LEFT_ATTACK : RIGHT_ATTACK) : p(7.8, 4.0) // უკანა ხაზიდან შეტევა
    }
  })
}

/**
 * საბაზისო დაცვა: სპეციალიზებული პოზიციები, წინა ხაზი ბლოკზე.
 * როტაცია 1 (გამთამაშებელი 1 ზონაში): წინა ხაზი არ იცვლება — დიაგონალი ბლოკავს მე-4 ზონაში,
 * წინა მიმღები მე-2-ში, ისევე როგორც შეტევისას.
 */
function defense(setterZone: Zone): Formation {
  const noSwitch = setterZone === 1
  const LEFT = p(1.5, 0.6)
  const RIGHT = p(7.5, 0.6)
  return byRole(setterZone, (role, front) => {
    switch (role) {
      case 'OH':
        return front ? (noSwitch ? RIGHT : LEFT) : p(4.5, 7.8)
      case 'MB':
        return front ? p(4.5, 0.6) : p(1.5, 5.8)
      case 'OPP':
        return front ? (noSwitch ? LEFT : RIGHT) : p(7.5, 5.8)
      default:
        return front ? RIGHT : p(7.5, 5.8)
    }
  })
}

/** ჩვენი მოწოდება: მომწოდებელი ბოლო ხაზს მიღმა, დანარჩენები საბაზისო ზონებში. */
function serve(setterZone: Zone): Formation {
  const out = {} as Formation
  const server = serverSlot(setterZone)
  for (const slot of SLOTS) {
    out[slot] = slot === server ? p(7.5, 9.8) : ZONE_BASE[zoneOfSlot(slot, setterZone)]
  }
  return out
}

export function formation(setterZone: Zone, phase: Phase): Formation {
  switch (phase) {
    case 'serveReceive':
      return SERVE_RECEIVE[setterZone]
    case 'attack':
      return attack(setterZone)
    case 'defense':
      return defense(setterZone)
    case 'serve':
      return serve(setterZone)
  }
}

/** ფაზების თანმიმდევრობა „დაკვრისთვის". */
export const SEQUENCES: Record<'receive' | 'serve', Phase[]> = {
  receive: ['serveReceive', 'attack', 'defense'],
  serve: ['serve', 'defense'],
}
