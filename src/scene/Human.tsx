import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Role } from '../domain/types'

/** სიარულის მდგომარეობა: ამპლიტუდა 0..1 და ნაბიჯის ფაზა. */
export interface Walk {
  amp: number
  t: number
}

const SKINS = ['#f0c8a0', '#e3b088', '#c98f66', '#f4d2b0', '#b9805a']
const HAIRS = ['#1c1410', '#3b2a1e', '#5a3d25', '#111111', '#7a5632', '#2a2018']
const SHORTS = '#161c2b'
const WHITE = '#f4f6fa'

/** სიმაღლე ამპლუის მიხედვით: ცენტრალური ყველაზე მაღალია, ლიბერო — ყველაზე დაბალი. */
const HEIGHT: Record<Role, number> = { MB: 1.06, OPP: 1.03, OH: 1.0, S: 0.97, L: 0.92 }

export function heightOf(role: Role | undefined): number {
  return HEIGHT[role ?? 'OH']
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** ზედატანის პროფილი (რადიუსი, სიმაღლე) — წელი, მკერდი, მხრები, კისრის ძირი. */
const TORSO_PROFILE = [
  [0.165, 0.0],
  [0.172, 0.08],
  [0.188, 0.2],
  [0.212, 0.34],
  [0.222, 0.44],
  [0.2, 0.5],
  [0.12, 0.55],
  [0.07, 0.57],
].map(([r, y]) => new THREE.Vector2(r, y))

/** ნომერი მაისურზე — გამჭვირვალე ტილოზე დახატული თეთრი ტექსტი. */
function useNumberTexture(text: string) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 256
    const ctx = canvas.getContext('2d')!
    const size = text.length > 2 ? 110 : text.length > 1 ? 150 : 190
    ctx.font = `800 ${size}px system-ui, -apple-system, 'Noto Sans Georgian', sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 14
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'
    ctx.strokeText(text, 128, 136)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(text, 128, 136)
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [text])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

interface Props {
  /** მაისურის ფერი (ამპლუა) */
  color: string
  /** ნომერი ან აღნიშვნა მაისურზე */
  number: string
  role?: Role
  /** გარეგნობის „თესლი" — ერთი და იმავე მოთამაშეს ყოველთვის ერთი და იგივე თმა/კანი აქვს */
  look: string
  walk: React.RefObject<Walk>
}

/**
 * ფრენბურთელის ფიგურა (≈1.9 მ × სიმაღლის კოეფიციენტი), სახით ბადისკენ (−z).
 * დგომისას — მზადყოფნის პოზა (მოხრილი მუხლები, წინ გაწეული ხელები); სიარულისას ფეხები და ხელები მოძრაობს.
 * ბრუნვის ნიშანი: დადებითი rotation.x კიდურის ბოლოს წინ (−z) სწევს.
 */
export function Human({ color, number, role, look, walk }: Props) {
  const h = hash(look)
  const skin = SKINS[h % SKINS.length]
  const hair = HAIRS[(h >>> 4) % HAIRS.length]
  const longHair = (h >>> 9) % 4 === 0
  const scale = heightOf(role)
  const numberTex = useNumberTexture(number)

  const torsoGeo = useMemo(() => new THREE.LatheGeometry(TORSO_PROFILE, 24), [])
  useEffect(() => () => torsoGeo.dispose(), [torsoGeo])

  const hips = useRef<(THREE.Group | null)[]>([])
  const knees = useRef<(THREE.Group | null)[]>([])
  const shoulders = useRef<(THREE.Group | null)[]>([])
  const elbows = useRef<(THREE.Group | null)[]>([])
  const torso = useRef<THREE.Group>(null)

  useFrame(() => {
    const w = walk.current
    const a = w.amp
    for (let i = 0; i < 2; i++) {
      const s = Math.sin(w.t + (i === 0 ? 0 : Math.PI))
      const hip = hips.current[i]
      const knee = knees.current[i]
      const sh = shoulders.current[i]
      const el = elbows.current[i]
      // ფეხი: დგომისას ოდნავ მოხრილი; სიარულისას ბარძაყი ქანაობს, მუხლი უკანა ნაბიჯზე იხრება
      if (hip) hip.rotation.x = 0.16 * (1 - a) + s * 0.55 * a
      if (knee) knee.rotation.x = -0.3 * (1 - a) - Math.max(0, -s) * 0.95 * a - 0.12 * a
      // ხელი ფეხის საპირისპიროდ მოძრაობს
      if (sh) sh.rotation.x = 0.18 * (1 - a) - s * 0.5 * a
      if (el) el.rotation.x = 0.7 * (1 - a) + (0.55 + Math.max(0, -s) * 0.3) * a
    }
    if (torso.current) torso.current.rotation.x = -0.16 * (1 - a) - 0.08 * a
  })

  const skinMat = <meshStandardMaterial color={skin} roughness={0.7} />
  const jerseyMat = <meshStandardMaterial color={color} roughness={0.55} />

  return (
    <group scale={scale}>
      {/* ჩრდილი ფეხებქვეშ */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014 / scale, 0]}>
        <circleGeometry args={[0.36, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* მზადყოფნის პოზაში მუხლები მოხრილია, ამიტომ სხეული ოდნავ დაბლაა */}
      <group position={[0, -0.012, 0]}>
        {[-1, 1].map((side, i) => (
          <group
            key={side}
            ref={(g) => {
              hips.current[i] = g
            }}
            position={[side * 0.105, 0.95, 0]}
          >
            {/* ბარძაყი */}
            <mesh position={[0, -0.22, 0]}>
              <cylinderGeometry args={[0.092, 0.07, 0.44, 14]} />
              {skinMat}
            </mesh>
            {/* შორტის ტოტი */}
            <mesh position={[0, -0.1, 0]}>
              <cylinderGeometry args={[0.108, 0.112, 0.24, 14]} />
              <meshStandardMaterial color={SHORTS} roughness={0.8} />
            </mesh>
            <group
              ref={(g) => {
                knees.current[i] = g
              }}
              position={[0, -0.45, 0]}
            >
              {/* სამუხლე */}
              <mesh scale={[1, 1.15, 1]}>
                <sphereGeometry args={[0.078, 14, 12]} />
                <meshStandardMaterial color="#0d1117" roughness={0.9} />
              </mesh>
              {/* წვივი */}
              <mesh position={[0, -0.22, 0.005]}>
                <cylinderGeometry args={[0.068, 0.046, 0.42, 14]} />
                {skinMat}
              </mesh>
              {/* წინდა */}
              <mesh position={[0, -0.37, 0.005]}>
                <cylinderGeometry args={[0.051, 0.05, 0.14, 12]} />
                <meshStandardMaterial color={WHITE} roughness={0.9} />
              </mesh>
              {/* ფეხსაცმელი: ტანი და ძირი */}
              <mesh position={[0, -0.455, -0.045]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.8]}>
                <capsuleGeometry args={[0.058, 0.15, 6, 12]} />
                <meshStandardMaterial color={WHITE} roughness={0.6} />
              </mesh>
              <mesh position={[0, -0.492, -0.045]}>
                <boxGeometry args={[0.105, 0.022, 0.27]} />
                <meshStandardMaterial color={color} roughness={0.6} />
              </mesh>
            </group>
          </group>
        ))}

        {/* მენჯი (შორტი) */}
        <mesh position={[0, 0.94, 0.005]} scale={[1, 1, 0.68]}>
          <cylinderGeometry args={[0.178, 0.205, 0.2, 18]} />
          <meshStandardMaterial color={SHORTS} roughness={0.8} />
        </mesh>

        {/* ზედატანი */}
        <group ref={torso} position={[0, 1.0, 0.005]}>
          <mesh geometry={torsoGeo} scale={[1, 1, 0.62]}>
            {jerseyMat}
          </mesh>
          {/* მაისურის ქვედა ზოლი */}
          <mesh position={[0, 0.02, 0]} scale={[1, 1, 0.62]}>
            <cylinderGeometry args={[0.172, 0.17, 0.035, 20]} />
            <meshStandardMaterial color={WHITE} roughness={0.7} />
          </mesh>
          {/* ნომერი ზურგზე და მკერდზე */}
          <mesh position={[0, 0.29, 0.136]}>
            <planeGeometry args={[0.24, 0.24]} />
            <meshBasicMaterial map={numberTex} transparent depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.32, -0.134]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.15, 0.15]} />
            <meshBasicMaterial map={numberTex} transparent depthWrite={false} />
          </mesh>

          {/* ხელები */}
          {[-1, 1].map((side, i) => (
            <group key={side} position={[side * 0.222, 0.455, 0]} rotation={[0, 0, side * 0.1]}>
              <group
                ref={(g) => {
                  shoulders.current[i] = g
                }}
              >
                {/* მხარი და სახელო */}
                <mesh position={[0, -0.01, 0]}>
                  <sphereGeometry args={[0.066, 14, 12]} />
                  {jerseyMat}
                </mesh>
                <mesh position={[0, -0.09, 0]}>
                  <cylinderGeometry args={[0.064, 0.06, 0.15, 12]} />
                  {jerseyMat}
                </mesh>
                <mesh position={[0, -0.2, 0]}>
                  <cylinderGeometry args={[0.052, 0.044, 0.22, 12]} />
                  {skinMat}
                </mesh>
                <group
                  ref={(g) => {
                    elbows.current[i] = g
                  }}
                  position={[0, -0.31, 0]}
                >
                  <mesh>
                    <sphereGeometry args={[0.046, 12, 10]} />
                    {skinMat}
                  </mesh>
                  {/* წინამხარი */}
                  <mesh position={[0, -0.14, 0]}>
                    <cylinderGeometry args={[0.044, 0.034, 0.27, 12]} />
                    {skinMat}
                  </mesh>
                  {/* მტევანი */}
                  <mesh position={[0, -0.31, 0]} scale={[0.85, 1.25, 0.55]}>
                    <sphereGeometry args={[0.05, 12, 10]} />
                    {skinMat}
                  </mesh>
                </group>
              </group>
            </group>
          ))}

          {/* კისერი */}
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[0.05, 0.058, 0.1, 12]} />
            {skinMat}
          </mesh>
          {/* თავი (ოდნავ აწეული, რომ წინ იყურებოდეს) */}
          <group position={[0, 0.77, -0.012]} rotation={[0.12, 0, 0]}>
            <mesh scale={[0.9, 1.1, 0.98]}>
              <sphereGeometry args={[0.128, 24, 20]} />
              {skinMat}
            </mesh>
            {/* თმა: ზედა და უკანა ნაწილი */}
            <mesh position={[0, 0.018, 0.02]} scale={[0.95, 1.12, 1.02]} rotation={[-0.35, 0, 0]}>
              <sphereGeometry args={[0.133, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshStandardMaterial color={hair} roughness={0.95} />
            </mesh>
            {longHair && (
              <mesh position={[0, 0.03, 0.15]} rotation={[0.5, 0, 0]} scale={[0.8, 1, 0.8]}>
                <capsuleGeometry args={[0.045, 0.14, 4, 10]} />
                <meshStandardMaterial color={hair} roughness={0.95} />
              </mesh>
            )}
            {/* ყურები */}
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.114, -0.005, 0.005]} scale={[0.45, 1, 0.75]}>
                <sphereGeometry args={[0.03, 8, 8]} />
                {skinMat}
              </mesh>
            ))}
            {/* თვალები, წარბები და ცხვირი */}
            {[-1, 1].map((side) => (
              <group key={side}>
                <mesh position={[side * 0.045, 0.012, -0.112]}>
                  <sphereGeometry args={[0.014, 8, 8]} />
                  <meshBasicMaterial color="#1a1a1a" />
                </mesh>
                <mesh position={[side * 0.045, 0.04, -0.113]} rotation={[0, 0, side * -0.12]}>
                  <boxGeometry args={[0.04, 0.008, 0.01]} />
                  <meshBasicMaterial color={hair} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, -0.02, -0.126]} scale={[0.8, 1.2, 1]}>
              <sphereGeometry args={[0.016, 8, 8]} />
              {skinMat}
            </mesh>
          </group>
        </group>
      </group>
    </group>
  )
}
