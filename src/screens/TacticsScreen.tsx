import { useCallback, useState } from 'react'
import { SEQUENCES } from '../domain/formations51'
import { rotate } from '../domain/rotation'
import type { Point, Zone } from '../domain/types'
import { PHASE_HINT, PHASE_NAME, ROLE_COLOR, ROLE_NAME } from '../i18n/ka'
import { CourtScene } from '../scene/CourtScene'
import { buildFigures } from '../scene/figures'
import { ballPath, phaseMoves, usePlayback, type Mode } from '../scene/playback'

const ZONES: Zone[] = [1, 6, 5, 4, 3, 2]

export function TacticsScreen() {
  const [setterZone, setSetterZone] = useState<Zone>(1)
  const [mode, setMode] = useState<Mode>('receive')
  const [libero, setLibero] = useState(true)
  /** მოედანი მთელ ეკრანზე (ახსნისთვის) */
  const [full, setFull] = useState(false)

  const seq = SEQUENCES[mode]
  const { step, playing, toggle: togglePlay, goto, reset } = usePlayback(seq.length)
  const phase = seq[step]

  // მწვრთნელის ხელით გადაადგილებული მოთამაშეები. მოქმედებს მხოლოდ იმ წყობაზე, რომელზეც გადაათრია:
  // როტაციის, სიტუაციის ან ფაზის ნებისმიერი ღილაკი სტანდარტულ განლაგებას აბრუნებს.
  const sig = `${setterZone}|${mode}|${step}`
  const [custom, setCustom] = useState<{ sig: string; pos: Record<string, Point> }>({ sig, pos: {} })
  const moved = custom.sig === sig ? custom.pos : {}
  const isCustom = Object.keys(moved).length > 0
  const clearCustom = () => setCustom({ sig, pos: {} })
  const movePlayer = useCallback(
    (key: string, pos: Point) => setCustom((c) => ({ sig, pos: { ...(c.sig === sig ? c.pos : {}), [key]: pos } })),
    [sig],
  )

  const figures = buildFigures({ setterZone, phase, weServe: mode === 'serve', libero }).map((f) =>
    moved[f.key] ? { ...f, pos: moved[f.key] } : f,
  )

  return (
    <div className="split">
      <div className={full ? 'stage full' : 'stage'}>
        <CourtScene
          figures={figures}
          ballPath={ballPath(setterZone, phase, mode)}
          moves={isCustom ? undefined : phaseMoves(setterZone, mode, step)}
          onMovePlayer={playing ? undefined : movePlayer}
        />
        <div className="stage-badge">
          როტაცია: გამთამაშებელი {setterZone} ზონაში · {PHASE_NAME[phase]}
        </div>
        <button className="btn stage-full" onClick={() => setFull(!full)}>
          {full ? '✕ დახურვა' : '⛶ მთელ ეკრანზე'}
        </button>
        <div className="stage-reset">
          {isCustom && (
            <button className="btn primary" onClick={clearCustom}>
              ↺ სტანდარტული წყობა
            </button>
          )}
          {full && (
            <>
              <button
                className="btn"
                onClick={() => {
                  setSetterZone(rotate(setterZone))
                  clearCustom()
                  reset()
                }}
              >
                ⟳ როტაცია
              </button>
              {seq.map((p, i) => (
                <button
                  key={p}
                  className={i === step ? 'btn active' : 'btn'}
                  onClick={() => {
                    clearCustom()
                    goto(i)
                  }}
                >
                  {PHASE_NAME[p]}
                </button>
              ))}
              <button
                className="btn"
                onClick={() => {
                  clearCustom()
                  togglePlay()
                }}
              >
                {playing ? '⏸' : '▶'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="panel">
        <section>
          <h3>როტაცია (გამთამაშებლის ზონა)</h3>
          <div className="row">
            {ZONES.map((z) => (
              <button
                key={z}
                className={z === setterZone ? 'btn active' : 'btn'}
                onClick={() => {
                  setSetterZone(z)
                  clearCustom()
                  reset()
                }}
              >
                {z}
              </button>
            ))}
            <button
              className="btn"
              onClick={() => {
                setSetterZone(rotate(setterZone))
                clearCustom()
                reset()
              }}
            >
              ⟳ შემდეგი
            </button>
          </div>
        </section>

        <section>
          <h3>სიტუაცია</h3>
          <div className="row">
            {(['receive', 'serve'] as const).map((m) => (
              <button
                key={m}
                className={m === mode ? 'btn active' : 'btn'}
                onClick={() => {
                  setMode(m)
                  clearCustom()
                  reset()
                }}
              >
                {m === 'receive' ? 'მეტოქის მოწოდება' : 'ჩვენი მოწოდება'}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3>ფაზა</h3>
          <div className="row">
            {seq.map((p, i) => (
              <button
                key={p}
                className={i === step ? 'btn active' : 'btn'}
                onClick={() => {
                  clearCustom()
                  goto(i)
                }}
              >
                {i + 1}. {PHASE_NAME[p]}
              </button>
            ))}
          </div>
          <div className="row">
            <button
              className="btn primary"
              onClick={() => {
                clearCustom()
                togglePlay()
              }}
            >
              {playing ? '⏸ გაჩერება' : '▶ გათამაშების ჩვენება'}
            </button>
            {playing && (
              <span className="muted">
                მიმდინარეობს: {step + 1}/{seq.length}
              </span>
            )}
          </div>
          <p className="hint">{PHASE_HINT[phase]}</p>
          <p className="hint">
            „გათამაშების ჩვენება" ერთ გათამაშებას აჩვენებს ფაზა-ფაზა: მოთამაშეები მიდიან შემდეგი ფაზის პოზიციებზე, თეთრი
            ისრები აჩვენებს ვინ საიდან სად გადადის, ბურთი კი მოძრაობს (მიღება → გადაცემა → შეტევა).
          </p>
        </section>

        <section>
          <label className="check">
            <input type="checkbox" checked={libero} onChange={(e) => setLibero(e.target.checked)} />
            ლიბერო ცვლის უკანა ხაზის ცენტრალურს
          </label>
          <div className="legend">
            {(['S', 'OH', 'MB', 'OPP', 'L'] as const).map((r) => (
              <span key={r}>
                <i style={{ background: ROLE_COLOR[r] }} />
                {ROLE_NAME[r]}
              </span>
            ))}
          </div>
          <p className="hint">
            მოთამაშის გადასაადგილებლად მოკიდე ხელი ფიგურას და გადაათრიე; როტაციის, სიტუაციის ან ფაზის ღილაკი სტანდარტულ
            წყობას აბრუნებს.
          </p>
          <p className="hint">მოედნის დასატრიალებლად ცარიელ ადგილზე გადაათრიე, მოსაახლოებლად გამოიყენე გორგოლაჭი ან ორი თითი.</p>
        </section>
      </div>
    </div>
  )
}
