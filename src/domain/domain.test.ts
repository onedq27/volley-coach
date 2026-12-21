import { describe, expect, it } from 'vitest'
import { formation } from './formations51'
import { computeMatch, currentServerId, validateSub } from './match'
import { overlapViolations } from './overlap'
import { frontRowSlots, isFrontRow, liberoSlot, rotate, serverSlot, slotAtZone, zoneOfSlot } from './rotation'
import { ALLOWED, courtPhase, rallyPhase } from './rally'
import { attackEfficiency, computeStats, receptionAverage, serveTotal, mergeStats, statsToCsv } from './stats'
import { SLOTS, type AttemptKind, type MatchEvent, type Phase, type Point, type PointKind, type Slots, type Zone } from './types'

const ZONES: Zone[] = [1, 2, 3, 4, 5, 6]
const slots: Slots = { S: 's', OH1: 'oh1', MB1: 'mb1', OPP: 'opp', OH2: 'oh2', MB2: 'mb2' }
const start = (weServe = true, setterZone: Zone = 1): MatchEvent => ({
  type: 'setStart',
  slots,
  setterZone,
  weServe,
  liberoId: 'lib',
})
const pt = (kind: PointKind, playerId?: string): MatchEvent => ({ type: 'point', kind, playerId })
const many = (n: number, kind: PointKind, playerId?: string) => Array.from({ length: n }, () => pt(kind, playerId))

describe('როტაცია', () => {
  it('გამთამაშებელი 1 ზონაში: ადგილები მოწოდების რიგით', () => {
    expect(SLOTS.map((s) => zoneOfSlot(s, 1))).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('6 როტაცია აბრუნებს საწყის მდგომარეობას და ყველა ზონას გადის', () => {
    let z: Zone = 1
    const seen: Zone[] = []
    for (let i = 0; i < 6; i++) {
      seen.push(z)
      z = rotate(z)
    }
    expect(z).toBe(1)
    expect(seen).toEqual([1, 6, 5, 4, 3, 2])
  })

  it('როტაციის შემდეგ 2 ზონის მოთამაშე ხდება მომწოდებელი', () => {
    for (const z of ZONES) {
      expect(serverSlot(rotate(z))).toBe(slotAtZone(2, z))
    }
  })

  it('slotAtZone და zoneOfSlot ურთიერთშებრუნებულია', () => {
    for (const sz of ZONES) for (const s of SLOTS) expect(slotAtZone(zoneOfSlot(s, sz), sz)).toBe(s)
  })

  it('ყოველთვის: გამთამაშებელი და დიაგონალი, ორი მიმღები და ორი ცენტრალური სხვადასხვა ხაზზეა', () => {
    for (const sz of ZONES) {
      const front = (s: (typeof SLOTS)[number]) => isFrontRow(zoneOfSlot(s, sz))
      expect(front('S')).not.toBe(front('OPP'))
      expect(front('OH1')).not.toBe(front('OH2'))
      expect(front('MB1')).not.toBe(front('MB2'))
    }
  })

  it('წინა ხაზი: ყოველთვის 3 ადგილი ზონებში 4-3-2 და ლიბეროს ადგილი მათში არ არის', () => {
    for (const sz of ZONES) {
      const front = frontRowSlots(sz)
      expect(front.map((s) => zoneOfSlot(s, sz))).toEqual([4, 3, 2])
      for (const weServe of [true, false]) expect(front).not.toContain(liberoSlot(sz, weServe))
    }
    expect(frontRowSlots(1)).toEqual(['OPP', 'MB1', 'OH1'])
  })

  it('ლიბერო ცვლის უკანა ხაზის ცენტრალურს, გარდა მისი მოწოდებისა', () => {
    for (const sz of ZONES) {
      const receiving = liberoSlot(sz, false)
      expect(receiving).not.toBeNull()
      expect(isFrontRow(zoneOfSlot(receiving!, sz))).toBe(false)
      const serving = liberoSlot(sz, true)
      const mbServes = serverSlot(sz).startsWith('MB')
      expect(serving === null).toBe(mbServes)
    }
  })
})

describe('5-1 განლაგებები', () => {
  const byZone = (sz: Zone, phase: Phase) => {
    const f = formation(sz, phase)
    const out = {} as Record<Zone, Point>
    for (const s of SLOTS) out[zoneOfSlot(s, sz)] = f[s]
    return out
  }

  it('მიღების ექვსივე განლაგება ლეგალურია (გადაფარვის წესი)', () => {
    for (const sz of ZONES) expect(overlapViolations(byZone(sz, 'serveReceive')), `როტაცია ${sz}`).toEqual([])
  })

  it('მოწოდების განლაგება ლეგალურია (მომწოდებლის გარდა)', () => {
    for (const sz of ZONES) {
      const pos = byZone(sz, 'serve')
      expect(pos[1].y).toBeGreaterThan(9) // მომწოდებელი ბოლო ხაზს მიღმა
      expect(overlapViolations(pos).filter((v) => !v.includes('ზონა 1'))).toEqual([])
    }
  })

  it('არცერთ ფაზაში ორი მოთამაშე ერთ წერტილში არ დგას და ყველა მოედნის ფარგლებშია', () => {
    for (const sz of ZONES)
      for (const phase of ['serveReceive', 'attack', 'defense', 'serve'] as Phase[]) {
        const pts = Object.values(formation(sz, phase))
        for (let i = 0; i < pts.length; i++) {
          expect(pts[i].x).toBeGreaterThanOrEqual(0)
          expect(pts[i].x).toBeLessThanOrEqual(9)
          expect(pts[i].y).toBeGreaterThan(0)
          for (let j = i + 1; j < pts.length; j++) {
            const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)
            expect(d, `როტაცია ${sz} ${phase}`).toBeGreaterThan(0.9)
          }
        }
      }
  })

  it('როტაცია 1: მიღების შემდეგ დიაგონალი მე-4-დან უტევს, მიმღები მე-2-დან; სხვა როტაციებში პირიქით', () => {
    const r1 = formation(1, 'attack')
    expect(r1.OPP.x).toBeLessThan(r1.MB1.x)
    expect(r1.OH1.x).toBeGreaterThan(r1.MB1.x)
    // დაცვაშიც ასე რჩებიან: დიაგონალი მე-4-ში, წინა მიმღები მე-2-ში
    const d1 = formation(1, 'defense')
    expect(d1.OPP.x).toBeLessThan(d1.MB1.x)
    expect(d1.OH1.x).toBeGreaterThan(d1.MB1.x)
    // სხვა როტაციაში დაცვაში დიაგონალი მარჯვნივაა
    const d6 = formation(6, 'defense')
    expect(d6.OPP.x).toBeGreaterThan(d6.MB2.x)
    // როტაციები 6 და 5: დიაგონალი წინა ხაზზეა და ჩვეულებრივად მარჯვნიდან უტევს
    for (const sz of [6, 5] as Zone[]) {
      const f = formation(sz, 'attack')
      const frontOH = isFrontRow(zoneOfSlot('OH1', sz)) ? f.OH1 : f.OH2
      expect(frontOH.x).toBeLessThan(f.OPP.x)
    }
  })

  it('შეტევისას უკანა ხაზის შემტევები 3-მეტრიანი ხაზის უკან არიან', () => {
    for (const sz of ZONES) {
      const f = formation(sz, 'attack')
      for (const s of SLOTS) {
        if (s !== 'S' && !isFrontRow(zoneOfSlot(s, sz))) expect(f[s].y).toBeGreaterThan(3)
      }
    }
  })
})

describe('მატჩის ლოგიკა', () => {
  it('ქულების თვლა, side-out როტაცია და მომწოდებელი', () => {
    let m = computeMatch([start(false, 1)])
    expect(m.current!.weServe).toBe(false)
    m = computeMatch([start(false, 1), pt('attack', 'oh1')])
    expect(m.current!.us).toBe(1)
    expect(m.current!.weServe).toBe(true)
    expect(m.current!.setterZone).toBe(6)
    expect(currentServerId(m.current!)).toBe('oh1')
    // ჩვენი მოწოდებით მოგებული ქულა — როტაცია არ ხდება
    m = computeMatch([start(false, 1), pt('attack', 'oh1'), pt('ace', 'oh1')])
    expect(m.current!.setterZone).toBe(6)
    // წაგებული ქულა — მოწოდება გადადის, როტაცია არ ხდება
    m = computeMatch([start(false, 1), pt('attack', 'oh1'), pt('errServe', 'oh1')])
    expect(m.current!.weServe).toBe(false)
    expect(m.current!.setterZone).toBe(6)
    expect(m.current!.them).toBe(1)
  })

  it('სეტი 25-მდე, 2 ქულის სხვაობით', () => {
    let m = computeMatch([start(), ...many(24, 'attack', 'opp'), ...many(24, 'oppPoint'), pt('attack', 'opp')])
    expect(m.current).toBeDefined()
    expect(m.sets[0].finished).toBe(false)
    m = computeMatch([start(), ...many(24, 'attack', 'opp'), ...many(24, 'oppPoint'), ...many(2, 'attack', 'opp')])
    expect(m.sets[0].finished).toBe(true)
    expect(m.sets[0].winner).toBe('us')
    expect(m.setsWon).toEqual({ us: 1, them: 0 })
    expect(m.current).toBeUndefined()
  })

  it('დასრულებული სეტის შემდეგ ქულები არ ითვლება, სანამ ახალი სეტი არ დაიწყება', () => {
    const m = computeMatch([start(), ...many(25, 'attack', 'opp'), pt('attack', 'opp')])
    expect(m.sets[0].us).toBe(25)
  })

  it('მატჩი 3 მოგებულ სეტამდე; მე-5 სეტი 15-მდე', () => {
    const win = [start(), ...many(25, 'attack', 'opp')]
    const lose = [start(), ...many(25, 'oppPoint')]
    let m = computeMatch([...win, ...win, ...win, ...win])
    expect(m.finished).toBe(true)
    expect(m.winner).toBe('us')
    expect(m.sets.length).toBe(3)

    m = computeMatch([...win, ...lose, ...win, ...lose, start(), ...many(14, 'oppPoint')])
    expect(m.finished).toBe(false)
    m = computeMatch([...win, ...lose, ...win, ...lose, start(), ...many(15, 'oppPoint')])
    expect(m.finished).toBe(true)
    expect(m.winner).toBe('them')
    expect(m.sets[4].them).toBe(15)
  })

  it('გაუქმება = ბოლო მოვლენის ამოღება აბრუნებს წინა მდგომარეობას', () => {
    const events = [start(false, 3), pt('block', 'mb1'), pt('oppPoint'), pt('attack', 'oh2')]
    const before = computeMatch(events.slice(0, -1))
    const after = computeMatch(events)
    expect(after.current!.setterZone).not.toBe(before.current!.setterZone)
    expect(computeMatch(events.slice(0, -1))).toEqual(before)
  })
})

describe('ცვლილებები', () => {
  const sub = (slot: (typeof SLOTS)[number], inId: string): MatchEvent => ({ type: 'sub', slot, inId })

  it('ჩვეულებრივი ცვლილება და უკან დაბრუნება', () => {
    let m = computeMatch([start(), sub('OH1', 'b1')])
    expect(m.current!.slots.OH1).toBe('b1')
    expect(m.current!.subs).toEqual([{ slot: 'OH1', outId: 'oh1', inId: 'b1' }])
    m = computeMatch([start(), sub('OH1', 'b1'), sub('OH1', 'oh1')])
    expect(m.current!.slots.OH1).toBe('oh1')
    expect(m.current!.subs.length).toBe(2)
  })

  it('წესების დარღვევები', () => {
    const s0 = computeMatch([start()]).current!
    expect(validateSub(s0, 'OH1', 'opp')).toMatch(/მოედანზეა/)
    expect(validateSub(s0, 'OH1', 'lib')).toMatch(/ლიბერო/)

    const s1 = computeMatch([start(), sub('OH1', 'b1')]).current!
    expect(validateSub(s1, 'OH1', 'b2')).toMatch(/ვინც მან შეცვალა/)
    expect(validateSub(s1, 'OH2', 'oh1')).toMatch(/თავის ადგილზე/)
    expect(validateSub(s1, 'OH1', 'oh1')).toBeNull()

    const s2 = computeMatch([start(), sub('OH1', 'b1'), sub('OH1', 'oh1')]).current!
    expect(validateSub(s2, 'OH1', 'b1')).toMatch(/ერთხელ შემოდის/)
    expect(validateSub(s2, 'OH1', 'b2')).toMatch(/უკვე შეიცვალა/)
    expect(validateSub(s2, 'OH2', 'b1')).toMatch(/ერთხელ შემოდის/)
  })

  it('მაქსიმუმ 6 ცვლილება სეტში; ახალ სეტში ლიმიტი ნულდება', () => {
    const six = [sub('S', 'b1'), sub('OH1', 'b2'), sub('MB1', 'b3'), sub('OPP', 'b4'), sub('OH2', 'b5'), sub('MB2', 'b6')]
    const s = computeMatch([start(), ...six]).current!
    expect(s.subs.length).toBe(6)
    expect(validateSub(s, 'S', 's')).toMatch(/ლიმიტი/)
    const m = computeMatch([start(), ...six, sub('S', 's')])
    expect(m.current!.slots.S).toBe('b1')

    const next = computeMatch([start(), ...six, ...many(25, 'oppPoint'), start(), sub('S', 'b1')])
    expect(next.current!.subs.length).toBe(1)
  })
})

describe('გათამაშების მიმდევრობა', () => {
  const att = (kind: AttemptKind, playerId = 'oh1'): MatchEvent => ({
    type: 'attempt',
    kind,
    playerId,
  })
  const phase = (ev: MatchEvent[]) => rallyPhase(computeMatch(ev).current!)

  it('მათი მოწოდება: მიღება → შეტევა → დაცვა/ბლოკი', () => {
    const ev = [start(false)]
    expect(phase(ev)).toBe('serveThem')
    // „მეტოქემ ჩააგდო" მხოლოდ ჩვენი დაცვისას ირთვება, მოწოდებაზე — არა
    expect(ALLOWED.serveThem).toEqual({ points: ['oppError', 'errReception'], attempts: ['reception'] })
    expect(ALLOWED.serveUs.points).not.toContain('oppPoint')
    expect(ALLOWED.ourBall.points).not.toContain('oppPoint')
    expect(ALLOWED.theirBall.points).toContain('oppPoint')
    ev.push(att('reception'))
    expect(phase(ev)).toBe('ourBall')
    expect(ALLOWED.ourBall.points).toContain('attack')
    expect(ALLOWED.ourBall.points).not.toContain('block')
    ev.push(att('attack'))
    expect(phase(ev)).toBe('theirBall')
    expect(ALLOWED.theirBall.points).toContain('block')
    expect(ALLOWED.theirBall.points).not.toContain('attack')
    ev.push(att('dig'))
    expect(phase(ev)).toBe('ourBall')
    ev.push(att('attack'), att('blockTouch'))
    expect(phase(ev)).toBe('afterBlockTouch')
  })

  it('ჩვენი მოწოდება: მხოლოდ ეისი, შეცდომა ან ჩვეულებრივი მოწოდება; შემდეგ ბლოკი/დაცვა', () => {
    const ev = [start(true)]
    expect(phase(ev)).toBe('serveUs')
    expect(ALLOWED.serveUs).toEqual({ points: ['ace', 'errServe'], attempts: ['serve'] })
    ev.push(att('serve', 's'))
    expect(phase(ev)).toBe('theirBall')
    expect(ALLOWED.theirBall.attempts).toEqual(['blockTouch', 'dig', 'freeBall'])
  })

  it('ქულის შემდეგ გათამაშება თავიდან იწყება; გაუქმება წინა მდგომარეობას აბრუნებს', () => {
    const ev = [start(true), att('serve', 's'), att('dig'), pt('attack', 'oh1')]
    expect(phase(ev)).toBe('serveUs')
    expect(phase(ev.slice(0, -1))).toBe('ourBall')
    expect(phase([...ev, att('serve', 's'), pt('oppPoint')])).toBe('serveThem')
  })

  it('წყობა გათამაშების მიხედვით: მოწოდება/მიღება → შეტევა → დაცვა', () => {
    const court = (ev: MatchEvent[]) => courtPhase(computeMatch(ev).current!)
    expect(court([start(true)])).toBe('serve')
    expect(court([start(true), att('serve', 's')])).toBe('defense')
    expect(court([start(false)])).toBe('serveReceive')
    expect(court([start(false), att('reception')])).toBe('attack')
    expect(court([start(false), att('reception'), att('attack')])).toBe('defense')
    expect(court([start(false), att('reception'), att('attack'), att('dig')])).toBe('defense')
    expect(court([start(false), att('reception'), pt('attack', 'oh1')])).toBe('serve')
  })

  it('მარტივი ბურთი და გადაგდება: მოთამაშის გარეშე, სტატისტიკაში არ ითვლება', () => {
    const free = (kind: 'freeBall' | 'freeOver'): MatchEvent => ({ type: 'attempt', kind })
    const ev = [start(false), att('reception'), free('freeOver')]
    expect(phase(ev)).toBe('theirBall')
    ev.push(free('freeBall'))
    expect(phase(ev)).toBe('ourBall')
    expect(courtPhase(computeMatch(ev).current!)).toBe('attack')
    ev.push(att('attack'), att('blockTouch', 'mb1'), free('freeOver'))
    expect(phase(ev)).toBe('theirBall')
    const st = computeStats(ev)
    expect(st.players.map((p) => p.playerId).sort()).toEqual(['mb1', 'oh1'])
    expect(st.players.find((p) => p.playerId === 'oh1')).toMatchObject({ attackTotal: 1, dig: 0, reception: 1 })
  })

  it('მოწოდებების ჯამი სტატისტიკაში', () => {
    const st = computeStats([start(true), att('serve', 's'), pt('oppError'), pt('ace', 's'), pt('errServe', 's')])
    const s = st.players.find((p) => p.playerId === 's')!
    expect(s).toMatchObject({ serve: 1, ace: 1, errServe: 1 })
    expect(serveTotal(s)).toBe(3)
  })
})

describe('სტატისტიკა', () => {
  const events: MatchEvent[] = [
    start(),
    pt('attack', 'oh1'),
    pt('attack', 'oh1'),
    pt('block', 'mb1'),
    pt('ace', 's'),
    pt('oppError'),
    pt('errServe', 's'),
    pt('errAttack', 'oh1'),
    pt('errOther', 'mb2'),
    pt('oppPoint'),
  ]

  it('მოთამაშეების ჯამები ემთხვევა ანგარიშს', () => {
    const st = computeStats(events)
    const m = computeMatch(events)
    expect(st.team.us).toBe(m.sets[0].us)
    expect(st.team.them).toBe(m.sets[0].them)
    const pts = st.players.reduce((n, p) => n + p.points, 0)
    const errs = st.players.reduce((n, p) => n + p.errors, 0)
    expect(pts + st.team.oppError).toBe(st.team.us)
    expect(errs + st.team.oppPoint).toBe(st.team.them)
    const oh1 = st.players.find((p) => p.playerId === 'oh1')!
    expect(oh1).toMatchObject({ attack: 2, points: 2, errAttack: 1, errors: 1 })
  })

  it('სეტის ფილტრი და დასრულებული სეტის შემდეგ მოსული ქულების იგნორი', () => {
    const two = [start(), ...many(25, 'attack', 'opp'), pt('attack', 'opp'), start(), pt('block', 'mb1')]
    expect(computeStats(two).players.find((p) => p.playerId === 'opp')!.points).toBe(25)
    expect(computeStats(two, 0).players.map((p) => p.playerId)).toEqual(['opp'])
    expect(computeStats(two, 1).players.map((p) => p.playerId)).toEqual(['mb1'])
  })

  it('შეტევა, რომლის შემდეგაც თამაში გრძელდება: ანგარიში და როტაცია არ იცვლება, სტატისტიკაში ითვლება', () => {
    const att = (playerId: string): MatchEvent => ({ type: 'attempt', kind: 'attack', playerId })
    const base = [start(false, 1), pt('attack', 'oh1')]
    const withAttempts = [start(false, 1), att('oh1'), att('opp'), pt('attack', 'oh1'), att('oh1'), pt('errAttack', 'oh1')]
    const a = computeMatch(base).current!
    const b = computeMatch(withAttempts.slice(0, 4)).current!
    expect([b.us, b.them, b.setterZone, b.weServe]).toEqual([a.us, a.them, a.setterZone, a.weServe])

    const st = computeStats(withAttempts)
    const oh1 = st.players.find((p) => p.playerId === 'oh1')!
    expect(oh1).toMatchObject({ attack: 1, attackInPlay: 2, errAttack: 1, attackTotal: 4, points: 1 })
    expect(attackEfficiency(oh1)).toBe(0)
    const opp = st.players.find((p) => p.playerId === 'opp')!
    expect(opp).toMatchObject({ attackInPlay: 1, attackTotal: 1, points: 0 })
    expect(st.team).toMatchObject({ us: 1, them: 1 })

    // დასრულებული სეტის შემდეგ ჩაწერილი შეტევა არ ითვლება
    const after = [start(), ...many(25, 'oppPoint'), att('oh1')]
    expect(computeStats(after).players).toEqual([])
  })

  it('მიღება, ბლოკზე შეხება, დაცვა: ითვლება სტატისტიკაში, ანგარიშს არ ცვლის', () => {
    const ev: MatchEvent[] = [
      start(false, 1),
      { type: 'attempt', kind: 'reception', playerId: 'oh2' },
      { type: 'attempt', kind: 'reception', playerId: 'oh2' },
      { type: 'attempt', kind: 'blockTouch', playerId: 'mb1' },
      { type: 'attempt', kind: 'dig', playerId: 'lib' },
    ]
    const set = computeMatch(ev).current!
    expect([set.us, set.them, set.setterZone, set.weServe]).toEqual([0, 0, 1, false])
    const st = computeStats(ev)
    const get = (id: string) => st.players.find((p) => p.playerId === id)!
    expect(get('oh2')).toMatchObject({ reception: 2, attackTotal: 0, points: 0 })
    expect(get('mb1')).toMatchObject({ blockTouch: 1, block: 0 })
    expect(get('lib')).toMatchObject({ dig: 1 })
    expect(mergeStats([st, st]).players.find((p) => p.playerId === 'oh2')!.reception).toBe(4)
  })

  it('მიღების შეფასება: საშუალო 0–3, შეცდომა მეტოქის ქულაა', () => {
    const rec = (playerId: string, rating?: 1 | 2 | 3): MatchEvent => ({ type: 'attempt', kind: 'reception', playerId, rating })
    const ev: MatchEvent[] = [start(false, 1), rec('oh2', 3), rec('oh2', 2), rec('oh2', 1), rec('oh2'), pt('errReception', 'oh2'), rec('lib', 3)]
    const set = computeMatch(ev).current!
    expect([set.us, set.them, set.weServe]).toEqual([0, 1, false])

    const st = computeStats(ev)
    const oh2 = st.players.find((p) => p.playerId === 'oh2')!
    expect(oh2).toMatchObject({ reception: 4, rec3: 1, rec2: 1, rec1: 1, errReception: 1, errors: 1 })
    expect(receptionAverage(oh2)).toBe(1.5) // (3+2+1+0)/4 — შეუფასებელი მიღება საშუალოში არ შედის
    expect(receptionAverage(st.players.find((p) => p.playerId === 'lib')!)).toBe(3)
    expect(st.team.them).toBe(1)
    expect(st.team.oppPoint).toBe(0)

    const csv = statsToCsv(st, []).split('\n')
    expect(csv.find((l) => l.includes(',5,0,0,1,1.50'))).toBeDefined()
  })

  it('დაბლოკილი შეტევა ცალკე ითვლება: მეტოქის ქულა, შეტევების ჯამში და ეფექტურობაში შედის', () => {
    const ev: MatchEvent[] = [
      start(false, 1),
      pt('attackBlocked', 'oh1'),
      pt('attackBlocked', 'oh1'),
      pt('errAttack', 'oh1'),
      pt('attack', 'oh1'),
      pt('attack', 'opp'),
    ]
    const set = computeMatch(ev).current!
    expect([set.us, set.them]).toEqual([2, 3])
    const st = computeStats(ev)
    const oh1 = st.players.find((p) => p.playerId === 'oh1')!
    expect(oh1).toMatchObject({ attack: 1, errAttack: 1, attackBlocked: 2, attackTotal: 4, errors: 3, points: 1 })
    expect(attackEfficiency(oh1)).toBe(-50) // (1 − 1 − 2) / 4
    expect(st.players.find((p) => p.playerId === 'opp')!.attackBlocked).toBe(0)
    expect(ALLOWED.ourBall.points).toContain('attackBlocked')
    expect(ALLOWED.theirBall.points).not.toContain('attackBlocked')
  })

  it('ბლოკ-აუტი: მეტოქის ქულაა, ბლოკზე მდგომს ცალკე ეთვლება და შეცდომად არ ითვლება', () => {
    const ev: MatchEvent[] = [
      start(true, 1),
      { type: 'attempt', kind: 'serve', playerId: 's' },
      pt('blockOut', 'mb1'),
      { type: 'attempt', kind: 'reception', playerId: 'oh1' },
      pt('attack', 'oh1'),
    ]
    const set = computeMatch(ev).current!
    expect([set.us, set.them]).toEqual([1, 1])
    const st = computeStats(ev)
    expect(st.players.find((p) => p.playerId === 'mb1')).toMatchObject({ blockOut: 1, errors: 0, points: 0 })
    expect(st.team.oppPoint).toBe(1)
    expect(ALLOWED.theirBall.points).toContain('blockOut')
    expect(ALLOWED.afterBlockTouch.points).toContain('blockOut')
    expect(ALLOWED.ourBall.points).not.toContain('blockOut')
    expect(ALLOWED.serveThem.points).not.toContain('blockOut')
  })

  it('გაერთიანება და CSV', () => {
    const merged = mergeStats([computeStats(events), computeStats(events)])
    expect(merged.team.us).toBe(10)
    expect(merged.players.find((p) => p.playerId === 'oh1')!.attack).toBe(4)
    const csv = statsToCsv(merged, [{ id: 'oh1', number: 7, name: 'გიორგი "გიო"', role: 'OH' }])
    const lines = csv.split('\n')
    expect(lines[0]).toContain('ქულები')
    expect(lines[1]).toBe('7,"გიორგი ""გიო""",4,4,6,33,0,0,2,0,2,0,0,0,0,0,,0,0,0')
  })
})
