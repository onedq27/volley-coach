import type { AttemptKind, ReceptionRating, Phase, PointKind, Role, Slot } from '../domain/types'

export const ROLE_NAME: Record<Role, string> = {
  S: 'გამთამაშებელი',
  OPP: 'დიაგონალი',
  OH: 'მიმღები',
  MB: 'ცენტრალური',
  L: 'ლიბერო',
}

export const ROLE_COLOR: Record<Role, string> = {
  S: '#f5c518',
  OPP: '#ef4444',
  OH: '#3b82f6',
  MB: '#22c55e',
  L: '#a855f7',
}

export const SLOT_NAME: Record<Slot, string> = {
  S: 'გამთამაშებელი',
  OH1: 'მიმღები 1',
  MB1: 'ცენტრალური 1',
  OPP: 'დიაგონალი',
  OH2: 'მიმღები 2',
  MB2: 'ცენტრალური 2',
}

export const SLOT_SHORT: Record<Slot, string> = {
  S: 'გ',
  OH1: 'მ1',
  MB1: 'ც1',
  OPP: 'დ',
  OH2: 'მ2',
  MB2: 'ც2',
}

export const PHASE_NAME: Record<Phase, string> = {
  serveReceive: 'მიღება',
  attack: 'შეტევა',
  defense: 'დაცვა',
  serve: 'მოწოდება',
}

export const PHASE_HINT: Record<Phase, string> = {
  serveReceive: 'მეტოქის მოწოდება. სამი მიმღები იღებს ბურთს, გამთამაშებელი მზადაა ბადესთან გასასვლელად. განლაგება აკმაყოფილებს გადაფარვის წესს.',
  attack: 'გამთამაშებელი სამიზნე წერტილშია (2–3 ზონებს შორის). შემტევები გასარბენ პოზიციებზე არიან, უკანა ხაზი აზღვევს. 1-ელ როტაციაში დიაგონალი მე-4 ზონაში რჩება, მიმღები კი მე-2-დან უტევს.',
  defense: 'ყველა თავის სპეციალიზებულ პოზიციაზეა: წინა ხაზი ბლოკზე, უკანა ხაზი დაცვაში.',
  serve: 'ჩვენი მოწოდება. მომწოდებელი ბოლო ხაზს მიღმაა, დანარჩენები თავის ზონებში დგანან.',
}

export const ATTEMPT_NAME: Record<AttemptKind, string> = {
  serve: 'მოწოდება',
  attack: 'შეტევა',
  reception: 'მიღება',
  blockTouch: 'ბლოკზე შეხება',
  dig: 'დაცვა',
  freeBall: 'მარტივი ბურთი',
  freeOver: 'გადაგდება',
}

export const RATING_NAME: Record<ReceptionRating, string> = {
  3: 'იდეალური',
  2: 'კარგი',
  1: 'ცუდი',
}

export const RATING_HINT: Record<ReceptionRating, string> = {
  3: 'გამთამაშებელს ყველა ვარიანტი აქვს',
  2: 'გამთამაშებელი მოძრაობს, არჩევანი შეზღუდულია',
  1: 'მხოლოდ მაღალი გადაცემა ან ბურთის გადაგდება',
}

export const KIND_NAME: Record<PointKind, string> = {
  attack: 'შეტევა',
  block: 'ბლოკი',
  ace: 'ეისი',
  oppError: 'მეტოქის შეცდომა',
  errServe: 'მოწოდების შეცდომა',
  errAttack: 'შეტევა ააცილა',
  attackBlocked: 'შეტევა დაბლოკეს',
  errReception: 'მიღების შეცდომა',
  errOther: 'სხვა შეცდომა',
  blockOut: 'ბლოკ-აუტი',
  oppPoint: 'მეტოქემ ჩააგდო',
}
