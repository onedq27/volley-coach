import type { SetState } from './match'
import type { AttemptKind, Phase, PointKind } from './types'

/**
 * გათამაშების მდგომარეობა — რა მოხდა ბოლოს და, შესაბამისად, რა შეიძლება მოხდეს შემდეგ.
 *  serveUs         ჩვენი მოწოდება, მოწოდება ჯერ არ შესრულებულა
 *  serveThem       მეტოქის მოწოდება
 *  ourBall         ბურთი ჩვენთანაა (მიღების, დაცვის ან მარტივი ბურთის აღების შემდეგ) — ვუტევთ
 *  theirBall       ბურთი მეტოქესთანაა (ჩვენი მოწოდების, შეტევის ან უბრალოდ გადაგდების შემდეგ) — ვიცავთ
 *  afterBlockTouch ჩვენი ბლოკი შეეხო ბურთს — თამაში ორივე მხარეს შეიძლება გაგრძელდეს
 */
export type RallyPhase = 'serveUs' | 'serveThem' | 'ourBall' | 'theirBall' | 'afterBlockTouch'

export function rallyPhase(set: Pick<SetState, 'rally' | 'weServe'>): RallyPhase {
  const last = set.rally[set.rally.length - 1]
  if (!last) return set.weServe ? 'serveUs' : 'serveThem'
  switch (last) {
    case 'serve':
    case 'attack':
    case 'freeOver':
      return 'theirBall'
    case 'reception':
    case 'dig':
    case 'freeBall':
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
  // მარტივი ბურთის მიღების შემდეგ, მოწოდების მიღების მსგავსად, გუნდი შეტევის წყობაში გადადის
  return last === 'reception' || last === 'freeBall' ? 'attack' : 'defense'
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
  serveThem: { points: ['oppError', 'errReception'], attempts: ['reception'] },
  ourBall: { points: ['attack', 'errAttack', 'attackBlocked', 'errOther', 'oppError'], attempts: ['attack', 'freeOver'] },
  theirBall: { points: ['block', 'oppError', 'blockOut', 'oppPoint', 'errOther'], attempts: ['blockTouch', 'dig', 'freeBall'] },
  afterBlockTouch: {
    points: ['attack', 'errAttack', 'attackBlocked', 'errOther', 'oppError', 'blockOut', 'oppPoint'],
    attempts: ['dig', 'attack', 'freeOver'],
  },
}

export function allowedActions(set: Pick<SetState, 'rally' | 'weServe'>): Allowed {
  return ALLOWED[rallyPhase(set)]
}
