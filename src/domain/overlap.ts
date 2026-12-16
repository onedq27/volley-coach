import type { Point, Zone } from './types'

/**
 * გადაფარვის წესი მოწოდების მომენტში:
 *  - წინა ხაზის მოთამაშე ბადესთან უფრო ახლოს უნდა იყოს, ვიდრე მისი შესაბამისი უკანა (4–5, 3–6, 2–1);
 *  - ერთ ხაზში: 4 მარცხნივ 3-ისგან, 3 მარცხნივ 2-ისგან; 5 მარცხნივ 6-ისგან, 6 მარცხნივ 1-ისგან.
 * აბრუნებს დარღვევების სიას (ცარიელი = ლეგალურია).
 */
export function overlapViolations(pos: Record<Zone, Point>): string[] {
  const v: string[] = []
  const frontBack: [Zone, Zone][] = [
    [4, 5],
    [3, 6],
    [2, 1],
  ]
  for (const [f, b] of frontBack) {
    if (!(pos[f].y < pos[b].y)) v.push(`ზონა ${f} უნდა იყოს ზონა ${b}-ის წინ`)
  }
  const leftRight: [Zone, Zone][] = [
    [4, 3],
    [3, 2],
    [5, 6],
    [6, 1],
  ]
  for (const [l, r] of leftRight) {
    if (!(pos[l].x < pos[r].x)) v.push(`ზონა ${l} უნდა იყოს ზონა ${r}-ის მარცხნივ`)
  }
  return v
}
