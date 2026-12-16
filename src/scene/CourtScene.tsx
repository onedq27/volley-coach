import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Point, Role } from '../domain/types'
import { Human, heightOf, type Walk } from './Human'

export interface Figure {
  key: string
  label: string
  /** მეორე ხაზი (მაგ. სახელი) */
  sub?: string
  color: string
  role?: Role
  /** გარეგნობის „თესლი" (მოთამაშის id) — თმის და კანის ფერი მუდმივი რომ იყოს */
  look?: string
  pos: Point
  highlight?: boolean
}

/** მოედნის კოორდინატი → სამყაროს კოორდინატი (ბადე z=0-ზე, ჩვენი ნახევარი z>0). */
const toWorld = (p: Point): [number, number] => [p.x - 4.5, p.y]

const LINE = 0.05

function Line({ x, z, w, d }: { x: number; z: number; w: number; d: number }) {
  return (
    <mesh position={[x, 0.011, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial color="#ffffff" />
    </mesh>
  )
}

function Court() {
  return (
    <group>
      {/* თავისუფალი ზონა */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#1e5a7a" />
      </mesh>
      {/* სათამაშო მოედანი 9×18 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <planeGeometry args={[9, 18]} />
        <meshStandardMaterial color="#e0863a" />
      </mesh>
      {/* წინა ზონები */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <planeGeometry args={[9, 6]} />
        <meshStandardMaterial color="#d2732a" />
      </mesh>

      {/* ხაზები */}
      <Line x={-4.5} z={0} w={LINE} d={18} />
      <Line x={4.5} z={0} w={LINE} d={18} />
      <Line x={0} z={-9} w={9 + LINE} d={LINE} />
      <Line x={0} z={9} w={9 + LINE} d={LINE} />
      <Line x={0} z={0} w={9} d={LINE} />
      <Line x={0} z={3} w={9} d={LINE} />
      <Line x={0} z={-3} w={9} d={LINE} />

      {/* ბადე */}
      <mesh position={[0, 1.93, 0]}>
        <planeGeometry args={[9.5, 1]} />
        <meshBasicMaterial color="#111827" transparent opacity={0.45} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 2.43, 0]}>
        <boxGeometry args={[9.5, 0.07, 0.03]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {[-5, 5].map((x) => (
        <mesh key={x} position={[x, 1.275, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 2.55, 12]} />
          <meshStandardMaterial color="#9ca3af" />
        </mesh>
      ))}
    </group>
  )
}

/** წარწერა მოთამაშის თავზე — ტილოზე დახატული ტექსტი (მუშაობს ქართულ შრიფტთანაც). */
function Label({ text, sub, color, height }: { text: string; sub?: string; color: string; height: number }) {
  const { texture, aspect } = useMemo(() => {
    const scale = 4
    const font = (px: number, bold: boolean) => `${bold ? '700 ' : ''}${px * scale}px system-ui, -apple-system, 'Noto Sans Georgian', sans-serif`
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    ctx.font = font(20, true)
    let w = ctx.measureText(text).width
    if (sub) {
      ctx.font = font(13, false)
      w = Math.max(w, ctx.measureText(sub).width)
    }
    const pad = 10 * scale
    const border = 3 * scale
    canvas.width = Math.ceil(w + pad * 2)
    canvas.height = (sub ? 50 : 32) * scale

    ctx.fillStyle = 'rgba(11, 18, 32, 0.88)'
    ctx.strokeStyle = color
    ctx.lineWidth = border
    ctx.beginPath()
    ctx.roundRect(border / 2, border / 2, canvas.width - border, canvas.height - border, 8 * scale)
    ctx.fill()
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffffff'
    ctx.font = font(20, true)
    ctx.fillText(text, canvas.width / 2, (sub ? 17 : 17) * scale)
    if (sub) {
      ctx.fillStyle = '#cbd5e1'
      ctx.font = font(13, false)
      ctx.fillText(sub, canvas.width / 2, 37 * scale)
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    return { texture, aspect: canvas.width / canvas.height }
  }, [text, sub, color])

  useEffect(() => () => texture.dispose(), [texture])

  const h = sub ? 0.8 : 0.52
  return (
    <sprite position={[0, height + 0.12 + h / 2, 0]} scale={[h * aspect, h, 1]}>
      <spriteMaterial map={texture} depthTest={false} transparent />
    </sprite>
  )
}

/** მაქსიმალური სისწრაფე მ/წმ. */
const MAX_SPEED = 1.9

function PlayerFigure({
  fig,
  animate,
  dragging,
  onGrab,
}: {
  fig: Figure
  animate: boolean
  /** მწვრთნელს ხელით უჭირავს — ფიგურა მყისიერად მიჰყვება თითს */
  dragging?: boolean
  onGrab?: (key: string) => void
}) {
  const ref = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const walk = useRef<Walk>({ amp: 0, t: 0 })
  const [tx, tz] = toWorld(fig.pos)

  // საწყისი ადგილი მხოლოდ ერთხელ ისმება. position თვისებად რომ გადაგვეცა, ყოველი ცვლილებისას
  // მოთამაშე მყისიერად „გადახტებოდა" ახალ წერტილში და სიარული არ გამოჩნდებოდა.
  useLayoutEffect(() => {
    ref.current?.position.set(tx, 0, tz)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, rawDt) => {
    const g = ref.current
    const b = body.current
    if (!g || !b) return
    if (!animate || dragging) {
      // ანიმაციის გარეშე ან ხელით გადათრევისას: მოთამაშე პირდაპირ თავის ადგილზეა, სახით ბადისკენ
      g.position.set(tx, 0, tz)
      b.rotation.y = 0
      b.position.y = dragging ? 0.18 : 0
      walk.current.amp = 0
      return
    }
    const dt = Math.min(rawDt, 0.1)
    const dx = tx - g.position.x
    const dz = tz - g.position.z
    const dist = Math.hypot(dx, dz)
    const w = walk.current

    let targetYaw = 0 // მდგომი მოთამაშე ბადისკენ იყურება
    let speed = 0
    if (dist > 0.01) {
      // ბოლოში ნელდება, რომ ადგილზე რბილად გაჩერდეს
      speed = Math.min(MAX_SPEED, dist * 1.6 + 0.35)
      const stepLen = Math.min(dist, speed * dt)
      g.position.x += (dx / dist) * stepLen
      g.position.z += (dz / dist) * stepLen
      if (dist > 0.3) targetYaw = Math.atan2(-dx, -dz)
    }
    w.amp = THREE.MathUtils.damp(w.amp, Math.min(1, speed / 1.5), 8, dt)
    w.t += dt * (3 + speed * 2.4)

    // უმოკლესი გზით შებრუნება
    const diff = Math.atan2(Math.sin(targetYaw - b.rotation.y), Math.cos(targetYaw - b.rotation.y))
    b.rotation.y += diff * Math.min(1, dt * 9)
    // მსუბუქი რხევა ნაბიჯზე
    b.position.y = Math.abs(Math.sin(w.t)) * 0.04 * w.amp
  })

  return (
    <group ref={ref}>
      {fig.highlight && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.45, 0.6, 32]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      )}
      <group ref={body}>
        <Human color={fig.color} number={fig.label} role={fig.role} look={fig.look ?? fig.key} walk={walk} />
      </group>
      <Label text={fig.label} sub={fig.sub} color={fig.color} height={1.98 * heightOf(fig.role)} />
      {onGrab && (
        // უხილავი „სახელური" — ფიგურაზე თითით ან მაუსით მოსაკიდებლად
        <mesh
          position={[0, 1.15, 0]}
          onPointerDown={(e) => {
            e.stopPropagation()
            onGrab(fig.key)
          }}
          onPointerOver={() => (document.body.style.cursor = 'grab')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <cylinderGeometry args={[0.6, 0.6, 2.5, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

/** გადათრევა: თითის/მაუსის წერტილი მოედნის სიბრტყეზე გადაგვყავს და ვატყობინებთ ახალ ადგილს. */
function DragLayer({ dragKey, onMove, onEnd }: { dragKey: string; onMove: (key: string, pos: Point) => void; onEnd: () => void }) {
  const { camera, gl } = useThree()
  useEffect(() => {
    const ray = new THREE.Raycaster()
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const hit = new THREE.Vector3()
    const move = (e: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect()
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
      if (!ray.ray.intersectPlane(ground, hit)) return
      onMove(dragKey, {
        x: THREE.MathUtils.clamp(hit.x + 4.5, -1.5, 10.5),
        y: THREE.MathUtils.clamp(hit.z, 0.35, 11.5),
      })
    }
    const end = () => {
      document.body.style.cursor = ''
      onEnd()
    }
    document.body.style.cursor = 'grabbing'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }, [dragKey, camera, gl, onMove, onEnd])
  return null
}

/** გადაადგილება: ვინ (key) საიდან სად მიდის. */
export interface Move {
  key: string
  from: Point
  to: Point
}

/** ისარი მოედნის ზედაპირზე — აჩვენებს მოთამაშის გზას ფაზიდან ფაზაში. */
function MoveArrow({ move, color }: { move: Move; color: string }) {
  const [fx, fz] = toWorld(move.from)
  const [tx, tz] = toWorld(move.to)
  const len = Math.hypot(tx - fx, tz - fz)
  const head = 0.42
  const shaft = Math.max(0.05, len - head - 0.35) // ბოლო მოთამაშის ფეხებამდე არ მიდის
  return (
    <group position={[fx, 0.03, fz]} rotation={[0, Math.atan2(tx - fx, tz - fz), 0]}>
      <mesh position={[0, 0, shaft / 2]}>
        <boxGeometry args={[0.13, 0.012, shaft]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} />
      </mesh>
      <mesh position={[0, 0, shaft + head / 2]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.05]}>
        <coneGeometry args={[0.26, head, 3]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.11, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} />
      </mesh>
    </group>
  )
}

/** ბურთის წერტილი: მოედნის კოორდინატები (y < 0 — მეტოქის ნახევარი) და სიმაღლე მეტრებში. */
export interface BallPos {
  x: number
  y: number
  h: number
}

const ballVec = (b: BallPos) => new THREE.Vector3(b.x - 4.5, b.h, b.y)
/** ერთი გადაფრენის ხანგრძლივობა წამებში. */
const BALL_SEGMENT = 1.3

/** ბურთი რიგრიგობით გაივლის path-ის წერტილებს რკალით და ბოლო წერტილში ჩერდება. */
function Ball({ path, animate }: { path: BallPos[]; animate: boolean }) {
  const ref = useRef<THREE.Mesh>(null)
  const anim = useRef<{ from: THREE.Vector3; queue: THREE.Vector3[]; t: number } | null>(null)
  const key = JSON.stringify(path)
  const initial = useMemo(() => ballVec(path[path.length - 1]), []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = ref.current
    if (!m) return
    const from = anim.current && anim.current.queue.length === 0 ? anim.current.from.clone() : m.position.clone()
    anim.current = { from, queue: (JSON.parse(key) as BallPos[]).map(ballVec), t: 0 }
  }, [key])

  useFrame((_, dt) => {
    const a = anim.current
    const m = ref.current
    if (!a || !m || a.queue.length === 0) return
    if (!animate) {
      const end = a.queue[a.queue.length - 1]
      m.position.copy(end)
      a.from = end.clone()
      a.queue = []
      return
    }
    const to = a.queue[0]
    a.t = Math.min(1, a.t + dt / BALL_SEGMENT)
    m.position.lerpVectors(a.from, to, a.t)
    m.position.y += Math.sin(Math.PI * a.t) * Math.min(3, a.from.distanceTo(to) * 0.22)
    if (a.t >= 1) {
      a.from = to.clone()
      a.queue.shift()
      a.t = 0
    }
  })

  return (
    <mesh ref={ref} position={initial}>
      <sphereGeometry args={[0.16, 20, 20]} />
      <meshStandardMaterial color="#fde047" emissive="#a16207" emissiveIntensity={0.35} />
    </mesh>
  )
}

const TARGET = new THREE.Vector3(0, 0.5, 4.5)
const VIEW = new THREE.Vector3(0, 12, 15.5)

/** ვიწრო (ვერტიკალურ) ეკრანზე კამერა უკან იწევს, რომ მოედანი მთელი სიგანით ჩაეტიოს. */
function FitCamera() {
  const { camera, size } = useThree()
  const aspect = size.width / size.height
  useEffect(() => {
    const dist = VIEW.length() * Math.max(1, 0.8 / aspect)
    camera.position.copy(TARGET).addScaledVector(VIEW.clone().normalize(), dist)
    camera.lookAt(TARGET)
  }, [camera, aspect])
  return null
}

export function CourtScene({
  figures,
  ballPath,
  moves,
  animate = true,
  onMovePlayer,
}: {
  figures: Figure[]
  ballPath?: BallPos[]
  moves?: Move[]
  /** false — მოთამაშეები და ბურთი მყისიერად დგებიან ადგილზე (მატჩის ეკრანი). */
  animate?: boolean
  /** თუ გადაცემულია — მოთამაშეების ხელით გადათრევა შეიძლება (ტაქტიკის დაფა). */
  onMovePlayer?: (key: string, pos: Point) => void
}) {
  const [dragKey, setDragKey] = useState<string | null>(null)
  const endDrag = useCallback(() => setDragKey(null), [])
  return (
    <Canvas camera={{ position: [0, 12.5, 20], fov: 40 }} dpr={[1, 2]}>
      <color attach="background" args={['#0b1220']} />
      <ambientLight intensity={1.1} />
      <directionalLight position={[6, 14, 8]} intensity={1.6} />
      <FitCamera />
      <Court />
      {moves?.map((m) => (
        <MoveArrow key={`${m.key}:${m.from.x},${m.from.y}:${m.to.x},${m.to.y}`} move={m} color={figures.find((f) => f.key === m.key)?.color ?? '#ffffff'} />
      ))}
      {figures.map((f) => (
        <PlayerFigure key={f.key} fig={f} animate={animate} dragging={dragKey === f.key} onGrab={onMovePlayer ? setDragKey : undefined} />
      ))}
      {ballPath && ballPath.length > 0 && <Ball path={ballPath} animate={animate} />}
      {dragKey && onMovePlayer && <DragLayer dragKey={dragKey} onMove={onMovePlayer} onEnd={endDrag} />}
      <OrbitControls
        enabled={!dragKey}
        target={[0, 0.5, 4.5]}
        maxPolarAngle={Math.PI / 2 - 0.05}
        minDistance={6}
        maxDistance={80}
        enablePan={false}
      />
    </Canvas>
  )
}
