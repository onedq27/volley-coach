import type { Zone } from '../domain/types'
import type { Figure } from './CourtScene'

interface Props {
  figures: Figure[]
  /** მოთამაშის როტაციული ზონა (პატარა ციფრი წრესთან) */
  zoneOf?: (key: string) => Zone
}

/**
 * მოედნის ბრტყელი სქემა ზემოდან: ჩვენი ნახევარი, ბადე ზემოთ.
 * კოორდინატები მეტრებშია, როგორც განლაგებებში: x 0..9 მარცხნიდან მარჯვნივ, y — მანძილი ბადიდან.
 * სიგანე გაწელილია (9 მ → W ერთეული), რომ სქემა ეკრანის ფართო ზოლს ავსებდეს და მოთამაშეები ერთმანეთს არ ფარავდნენ.
 */
const W = 16

export function Court2D({ figures, zoneOf }: Props) {
  return (
    <svg className="court2d" viewBox="-0.8 -1 17.6 12" preserveAspectRatio="xMidYMid meet">
      {/* თავისუფალი ზონა და მოედანი */}
      <rect x={-0.8} y={-1} width={17.6} height={12} rx={0.3} fill="#0d3b5c" />
      <rect x={0} y={0} width={W} height={9} fill="#d98a3d" />
      <rect x={0} y={0} width={W} height={3} fill="#c97428" />
      <g stroke="#ffffff" strokeWidth={0.07} fill="none">
        <rect x={0} y={0} width={W} height={9} />
        <line x1={0} y1={3} x2={W} y2={3} />
      </g>
      {/* ბადე */}
      <line x1={-0.45} y1={0} x2={W + 0.45} y2={0} stroke="#f8fafc" strokeWidth={0.2} strokeLinecap="round" />
      <text x={W / 2} y={-0.42} textAnchor="middle" fontSize={0.42} fill="#cbd5e1">
        ბადე · მეტოქე
      </text>

      {figures.map((f) => {
        const y = Math.min(f.pos.y, 10)
        return (
          <g key={f.key} transform={`translate(${(f.pos.x / 9) * W} ${y})`}>
            {f.highlight && <circle r={0.92} fill="none" stroke="#ffffff" strokeWidth={0.1} strokeDasharray="0.25 0.18" />}
            <circle r={0.64} fill={f.color} stroke="#0b1220" strokeWidth={0.09} />
            <text y={0.26} textAnchor="middle" fontSize={0.74} fontWeight={800} fill="#ffffff" stroke="#0b1220" strokeWidth={0.05} paintOrder="stroke">
              {f.label}
            </text>
            {f.sub && (
              <text y={1.16} textAnchor="middle" fontSize={0.46} fontWeight={600} fill="#ffffff" stroke="#0b1220" strokeWidth={0.12} paintOrder="stroke">
                {f.sub}
              </text>
            )}
            {zoneOf && (
              <g transform="translate(0.62 -0.6)">
                <circle r={0.27} fill="#0b1220" stroke="#ffffff" strokeWidth={0.04} />
                <text y={0.13} textAnchor="middle" fontSize={0.36} fontWeight={700} fill="#ffffff">
                  {zoneOf(f.key)}
                </text>
              </g>
            )}
            {f.highlight && (
              <text x={-0.95} y={-0.35} textAnchor="middle" fontSize={0.6}>
                🏐
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
