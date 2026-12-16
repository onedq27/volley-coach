import type { SetState } from './match'
import type { AttemptKind, Phase, PointKind } from './types'

/**
 * გათამაშების მდგომარეობა — რა მოხდა ბოლოს და, შესაბამისად, რა შეიძლება მოხდეს შემდეგ.
 *  serveUs         ჩვენი მოწოდება, მოწოდება ჯერ არ შესრულებულა
 *  serveThem       მეტოქის მოწოდება
 *  ourBall         ბურთი ჩვენთანაა (მიღების ან დაცვის შემდეგ) — ვუტევთ
 *  theirBall       ბურთი მეტოქესთანაა (ჩვენი მოწოდების ან შეტევის შემდეგ) — ვიცავთ
 *  afterBlockTouch ჩვენი ბლოკი შეეხო ბურთს — თამაში ორივე მხარეს შეიძლება გაგრძელდეს
 */
export type RallyPhase = 'serveUs' | 'serveThem' | 'ourBall' | 'theirBall' | 'afterBlockTouch'

export function rallyPhase(set: Pick<SetState, 'rally' | 'weServe'>): RallyPhase {
  const last = set.rally[set.rally.length - 1]
  if (!last) return set.weServe ? 'serveUs' : 'serveThem'
  switch (last) {
    case 'serve':
    case 'attack':
      return 'theirBall'
    case 'reception':
    case 'dig':
      return 'ourBall'
    case 'blockTouch':
      return 'afterBlockTouch'
  }
}

/**
 * რომელ წყობაში დგას გუნდი გათამაშების ამ მომენტში:
 *  მოწოდებამდე — მოწოდების ან მიღების განლაგება; მიღების შემდეგ — შეტევის წყობა;
 *  ყველა სხვა შემთხვევაში (თამაში გრძელდება) — დაცვის წყობა, ანუ ყველა თავის სპეციალიზებულ ადგილზე.
 */
export function courtPhase(set: Pick<SetState, 'rally' | 'weServe'>): Phase {
  const last = set.rally[set.rally.length - 1]
  if (!last) return set.weServe ? 'serve' : 'serveReceive'
  return last === 'reception' ? 'attack' : 'defense'
}

export interface Allowed {
  /** ქულით დასრულება */
  points: PointKind[]
  /** მოქმედება, რომლის შემდეგაც თამაში გრძელდება */
  attempts: AttemptKind[]
}

/** რა შეიძლება მოხდეს თითო მდგომარეობაში. */
export const ALLOWED: Record<RallyPhase, Allowed> = {
  serveUs: { points: ['ace', 'errServe'], attempts: ['serve'] },
  serveThem: { points: ['oppError', 'errReception', 'oppPoint'], attempts: ['reception'] },
  ourBall: { points: ['attack', 'errAttack', 'attackBlocked', 'errOther', 'oppError'], attempts: ['attack'] },
  theirBall: { points: ['block', 'oppError', 'blockOut', 'oppPoint', 'errOther'], attempts: ['blockTouch', 'dig'] },
  afterBlockTouch: {
    points: ['attack', 'errAttack', 'attackBlocked', 'errOther', 'oppError', 'blockOut', 'oppPoint'],
    attempts: ['dig', 'attack'],
  },
}

export function allowedActions(set: Pick<SetState, 'rally' | 'weServe'>): Allowed {
  return ALLOWED[rallyPhase(set)]
}
