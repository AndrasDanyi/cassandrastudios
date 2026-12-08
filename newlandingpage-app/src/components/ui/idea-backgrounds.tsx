import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react"

/*
 * Four candidate backgrounds for the "Have an idea?" section. Each fills its
 * (relative) parent, ignores the pointer, and reacts to the prompt box through
 * `signal`: whether it has focus, how much has been typed, and a counter that
 * ticks up on every send. Canvas ones pause while off screen.
 */

export type IdeaSignal = {
  /** The prompt box has focus. */
  focused: boolean
  /** Characters in the prompt box. */
  typed: number
  /** Goes up by one on every send. */
  sent: number
  /** The last idea sent. */
  lastIdea: string
}

type Frame = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) => void

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/** Keeps a ref pointing at the latest value, for animation loops. */
function useLatest<T>(v: T) {
  const r = useRef(v)
  useEffect(() => {
    r.current = v
  })
  return r
}

/** Runs `frame` on a canvas every animation frame while it is on screen. `resolution` < 1 renders smaller and lets CSS scale it up. */
function runCanvas(canvas: HTMLCanvasElement, frame: Frame, resolution = 1) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return () => {}
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
  let w = 0
  let h = 0
  let raf = 0
  let last = performance.now()
  let visible = false

  const resize = () => {
    const r = canvas.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1) * resolution
    w = r.width
    h = r.height
    canvas.width = Math.max(1, Math.round(w * dpr))
    canvas.height = Math.max(1, Math.round(h * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (reduced) frame(ctx, w, h, performance.now() / 1000, 0)
  }
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    frame(ctx, w, h, now / 1000, dt)
    raf = requestAnimationFrame(loop)
  }
  const start = () => {
    if (reduced || raf) return
    last = performance.now()
    raf = requestAnimationFrame(loop)
  }
  const stop = () => {
    cancelAnimationFrame(raf)
    raf = 0
  }

  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    if (visible) start()
    else stop()
  })
  io.observe(canvas)
  resize()
  return () => {
    stop()
    ro.disconnect()
    io.disconnect()
  }
}

const layer = "pointer-events-none absolute inset-0 h-full w-full"

/* ── 1. Constellation ──────────────────────────────────────────────────────
 * A slow star field. Typing links stars, one by one, into a constellation
 * that grows from the middle; focusing the box wakes faint links between
 * close neighbours; sending flashes the constellation and lets it go. */

type Star = { x: number; y: number; vx: number; vy: number; r: number; tw: number }

export function ConstellationBg({ signal }: { signal: IdeaSignal }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sig = useLatest(signal)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let stars: Star[] = []
    let sw = 0
    let sh = 0
    let chain: number[] = []
    let born: number[] = []
    let lastAdd = 0
    let focus = 0
    let seenSent = sig.current.sent
    let releaseAt = -1
    let flashAt = -10

    const seed = (w: number, h: number) => {
      const n = Math.round(clamp((w * h) / 8000, 90, 280))
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 4,
        r: 0.5 + Math.random() * 1.1,
        tw: Math.random() * Math.PI * 2,
      }))
      chain = []
      born = []
      sw = w
      sh = h
    }

    const nextStar = (w: number, h: number) => {
      const used = new Set(chain)
      if (!chain.length) {
        // Start near the middle, a little above the box.
        const cx = w / 2 + (Math.random() - 0.5) * w * 0.3
        const cy = h * 0.45 + (Math.random() - 0.5) * h * 0.2
        let best = 0
        let bd = Infinity
        stars.forEach((s, i) => {
          const d = Math.hypot(s.x - cx, s.y - cy)
          if (d < bd) {
            bd = d
            best = i
          }
        })
        return best
      }
      const from = stars[chain[chain.length - 1]]
      // The few nearest unused stars that aren't right on top of it; pick one, leaning back towards the middle.
      const near = stars
        .map((s, i) => ({ i, d: Math.hypot(s.x - from.x, s.y - from.y) }))
        .filter((c) => !used.has(c.i) && c.d > 28)
        .map((c) => {
          const s = stars[c.i]
          const off = Math.hypot((s.x - w / 2) / (w * 0.5), (s.y - h * 0.5) / (h * 0.5))
          return { i: c.i, score: c.d + off * 120 }
        })
        .sort((a, b) => a.score - b.score)
        .slice(0, 3)
      return near.length ? near[Math.floor(Math.random() * near.length)].i : -1
    }

    const frame: Frame = (ctx, w, h, t, dt) => {
      if (w !== sw || h !== sh) seed(w, h)
      const s = sig.current
      focus += ((s.focused ? 1 : 0) - focus) * Math.min(1, dt * 4)

      if (s.sent !== seenSent) {
        seenSent = s.sent
        if (chain.length) releaseAt = t
        flashAt = t
      }
      const releasing = releaseAt >= 0
      const release = releasing ? clamp((t - releaseAt) / 1.8) : 0
      if (releasing && release >= 1) {
        releaseAt = -1
        chain = []
        born = []
      }
      if (!releasing) {
        const target = s.typed > 0 ? Math.min(60, Math.ceil(s.typed / 3)) : 0
        if (chain.length < target && t - lastAdd > 0.05) {
          const i = nextStar(w, h)
          if (i >= 0) {
            chain.push(i)
            born.push(t)
            lastAdd = t
          }
        } else if (chain.length > target && t - lastAdd > 0.04) {
          chain.pop()
          born.pop()
          lastAdd = t
        }
      }

      for (const st of stars) {
        st.x += st.vx * dt
        st.y += st.vy * dt
        if (st.x < -10) st.x = w + 10
        if (st.x > w + 10) st.x = -10
        if (st.y < -10) st.y = h + 10
        if (st.y > h + 10) st.y = -10
      }

      ctx.clearRect(0, 0, w, h)

      // Focus wakes faint links between close neighbours.
      if (focus > 0.02) {
        ctx.lineWidth = 0.6
        for (let i = 0; i < stars.length; i++) {
          for (let j = i + 1; j < stars.length; j++) {
            const a = stars[i]
            const b = stars[j]
            const d = Math.hypot(a.x - b.x, a.y - b.y)
            if (d < 80) {
              ctx.strokeStyle = `rgba(160,190,255,${(1 - d / 80) * 0.12 * focus})`
              ctx.beginPath()
              ctx.moveTo(a.x, a.y)
              ctx.lineTo(b.x, b.y)
              ctx.stroke()
            }
          }
        }
      }

      // The constellation.
      const fade = 1 - release
      const flash = Math.max(0, 1 - (t - flashAt) / 0.9)
      ctx.lineWidth = 1.1
      for (let k = 1; k < chain.length; k++) {
        const a = stars[chain[k - 1]]
        const b = stars[chain[k]]
        const p = clamp((t - born[k]) / 0.3)
        ctx.strokeStyle = `rgba(${170 + flash * 85},${210 + flash * 45},255,${(0.55 + flash * 0.45) * fade})`
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p)
        ctx.stroke()
      }

      const inChain = new Set(chain)
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i]
        const lit = inChain.has(i)
        const tw = 0.55 + 0.45 * Math.sin(t * 1.6 + st.tw)
        const a = lit ? (0.9 + flash * 0.1) * fade + 0.3 * (1 - fade) : 0.18 + 0.35 * tw + focus * 0.1
        const r = lit ? st.r + 1 + flash * 1.5 : st.r
        if (lit) {
          ctx.fillStyle = `rgba(150,200,255,${0.14 * fade + flash * 0.2})`
          ctx.beginPath()
          ctx.arc(st.x, st.y, r * 4, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = `rgba(235,242,255,${a})`
        ctx.beginPath()
        ctx.arc(st.x, st.y, r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Sending: a soft burst from the middle.
      if (flash > 0) {
        const g = ctx.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h * 0.55, Math.max(w, h) * 0.6)
        g.addColorStop(0, `rgba(160,200,255,${0.22 * flash})`)
        g.addColorStop(1, "rgba(160,200,255,0)")
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      }
    }
    return runCanvas(canvas, frame)
  }, [sig])

  return (
    <>
      {/* A hint of colour under the stars. */}
      <div
        aria-hidden="true"
        className={layer}
        style={{
          background:
            "radial-gradient(45% 40% at 30% 40%, rgba(95,178,242,.10), transparent 70%), radial-gradient(40% 35% at 72% 62%, rgba(140,110,255,.09), transparent 70%)",
        }}
      />
      <canvas ref={ref} aria-hidden="true" className={layer} />
    </>
  )
}

/* ── 2. Aurora ──────────────────────────────────────────────────────────────
 * Big soft colour fields that drift and morph. Brighter while the box has
 * focus and as the idea grows; sending sends a pulse through them. */

const AURORA = [
  { c: [95, 178, 242], x: 0.28, y: 0.38, r: 0.55, sx: 0.11, sy: 0.07, ax: 0.18, ay: 0.12 },
  { c: [124, 92, 255], x: 0.72, y: 0.4, r: 0.5, sx: 0.08, sy: 0.12, ax: 0.16, ay: 0.14 },
  { c: [255, 92, 138], x: 0.62, y: 0.78, r: 0.45, sx: 0.13, sy: 0.09, ax: 0.2, ay: 0.1 },
  { c: [232, 85, 45], x: 0.2, y: 0.8, r: 0.38, sx: 0.07, sy: 0.1, ax: 0.14, ay: 0.12 },
  { c: [60, 210, 190], x: 0.5, y: 0.15, r: 0.42, sx: 0.1, sy: 0.06, ax: 0.22, ay: 0.08 },
]

export function AuroraBg({ signal }: { signal: IdeaSignal }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sig = useLatest(signal)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let glow = 0.5
    let seenSent = sig.current.sent
    let pulseAt = -10
    let phase = 0

    const frame: Frame = (ctx, w, h, t, dt) => {
      const s = sig.current
      if (s.sent !== seenSent) {
        seenSent = s.sent
        pulseAt = t
      }
      const pulse = Math.max(0, 1 - (t - pulseAt) / 1.4)
      const goal = 0.5 + (s.focused ? 0.25 : 0) + Math.min(0.25, s.typed * 0.004)
      glow += (goal - glow) * Math.min(1, dt * 2)
      // Moves a little faster while it's awake.
      phase += dt * (0.6 + glow * 0.8 + pulse * 2)

      ctx.globalCompositeOperation = "source-over"
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = "lighter"
      const m = Math.max(w, h)
      for (const b of AURORA) {
        const x = (b.x + Math.sin(phase * b.sx * 3 + b.r * 10) * b.ax) * w
        const y = (b.y + Math.cos(phase * b.sy * 3 + b.x * 10) * b.ay) * h
        const r = b.r * m * (0.9 + 0.15 * Math.sin(phase * 0.4 + b.y * 7) + pulse * 0.25)
        const a = 0.2 * glow + pulse * 0.12
        const g = ctx.createRadialGradient(x, y, 0, x, y, r)
        g.addColorStop(0, `rgba(${b.c[0]},${b.c[1]},${b.c[2]},${a})`)
        g.addColorStop(0.5, `rgba(${b.c[0]},${b.c[1]},${b.c[2]},${a * 0.4})`)
        g.addColorStop(1, `rgba(${b.c[0]},${b.c[1]},${b.c[2]},0)`)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      }
    }
    // Soft by nature: render at a quarter size.
    return runCanvas(canvas, frame, 0.25)
  }, [sig])

  return (
    <>
      <canvas ref={ref} aria-hidden="true" className={layer} />
      {/* Fades the colour out at the top and bottom so it blends into the sections around it. */}
      <div aria-hidden="true" className={layer} style={{ background: "linear-gradient(#000, transparent 22%, transparent 78%, #000)" }} />
    </>
  )
}

/* ── 3. Drifting idea cards ────────────────────────────────────────────────
 * Ghost cards with app ideas float up at different depths, mostly to the
 * sides. They step back while you type; what you send joins the stream. */

const IDEAS = [
  "A sleep tracker for new parents",
  "Meal plans for gym beginners",
  "A daily journal that writes back",
  "Split bills with roommates",
  "Practice tracker for guitarists",
  "Plant care reminders",
  "A reading streak app for kids",
  "Workout timer for runners",
  "Budget coach for students",
  "A habit app for creators",
  "Language flashcards from songs",
  "Shared packing lists for trips",
  "A focus timer with lo-fi",
  "Skincare routine tracker",
]

const CARD_CSS = `
@keyframes idea-rise { from { transform: translateY(115cqh) rotate(var(--rot)) scale(var(--s)); } to { transform: translateY(-40cqh) rotate(calc(var(--rot) * -1)) scale(var(--s)); } }
.idea-card { animation: idea-rise var(--dur) linear infinite; animation-delay: var(--delay); }
.idea-card-once { animation: idea-rise 14s cubic-bezier(.3,.1,.4,1) forwards; }
@media (prefers-reduced-motion: reduce) { .idea-card, .idea-card-once { animation: none; transform: translateY(40cqh) scale(var(--s)); } }
`

function seeded(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

const CARDS = IDEAS.map((text, i) => {
  const depth = seeded(i + 1) // 0 far, 1 near
  const side = i % 2 === 0
  // Mostly at the sides; far, blurry ones may cross the middle.
  const x = depth < 0.3 ? 20 + seeded(i + 7) * 60 : side ? 2 + seeded(i + 3) * 24 : 70 + seeded(i + 3) * 24
  return {
    text,
    x,
    s: 0.65 + depth * 0.55,
    blur: depth < 0.3 ? 6 : depth > 0.85 ? 3 : 0.5,
    opacity: 0.25 + depth * 0.45,
    dur: 26 + (1 - depth) * 22,
    delay: -seeded(i + 11) * 48,
    rot: (seeded(i + 5) - 0.5) * 8,
  }
})

export function IdeaCardsBg({ signal }: { signal: IdeaSignal }) {
  const [sent, setSent] = useState<{ id: number; text: string }[]>([])
  const seen = useRef(signal.sent)

  useEffect(() => {
    if (signal.sent === seen.current) return
    seen.current = signal.sent
    if (!signal.lastIdea) return
    const id = signal.sent
    setSent((s) => [...s.slice(-2), { id, text: signal.lastIdea }])
  }, [signal.sent, signal.lastIdea])

  const quiet = signal.focused || signal.typed > 0

  return (
    <div aria-hidden="true" className={`${layer} overflow-hidden`} style={{ containerType: "size" }}>
      <style>{CARD_CSS}</style>
      <div className="absolute inset-0 transition-opacity duration-700" style={{ opacity: quiet ? 0.45 : 1 }}>
        {CARDS.map((c, i) => (
          <div
            key={i}
            className="idea-card absolute top-0"
            style={
              {
                left: `${c.x}%`,
                "--s": c.s,
                "--rot": `${c.rot}deg`,
                "--dur": `${c.dur}s`,
                "--delay": `${c.delay}s`,
                filter: `blur(${c.blur}px)`,
                opacity: c.opacity,
              } as React.CSSProperties
            }
          >
            <IdeaCard text={c.text} />
          </div>
        ))}
      </div>
      {sent.map((c) => (
        <div key={c.id} className="idea-card-once absolute top-0 left-1/2 -ml-[130px]" style={{ "--s": 1.05, "--rot": "-2deg" } as React.CSSProperties}>
          <IdeaCard text={c.text} mine />
        </div>
      ))}
    </div>
  )
}

function IdeaCard({ text, mine }: { text: string; mine?: boolean }) {
  return (
    <div
      className={`w-[260px] rounded-2xl border px-4 py-3.5 backdrop-blur-sm ${
        mine ? "border-sky-300/40 bg-sky-300/10 shadow-[0_0_40px_rgba(125,200,255,.25)]" : "border-white/10 bg-white/[0.04]"
      }`}
    >
      <p className={`mb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] ${mine ? "text-sky-200/80" : "text-white/35"}`}>
        {mine ? "Your idea" : "Idea"}
      </p>
      <p className="line-clamp-2 text-[14px] leading-snug text-white/75">{text}</p>
    </div>
  )
}

/* ── 4. Spotlight ──────────────────────────────────────────────────────────
 * One cone of light from the top onto the prompt box, dust floating in it.
 * Focus brightens the beam; sending makes it flare. */

type Mote = { x: number; y: number; vx: number; vy: number; r: number; p: number }

export function SpotlightBg({ signal }: { signal: IdeaSignal }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sig = useLatest(signal)
  const [flare, setFlare] = useState(false)
  const seen = useRef(signal.sent)

  useEffect(() => {
    if (signal.sent === seen.current) return
    seen.current = signal.sent
    setFlare(true)
    const id = window.setTimeout(() => setFlare(false), 500)
    return () => window.clearTimeout(id)
  }, [signal.sent])

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let motes: Mote[] = []
    let sw = 0
    let sh = 0
    let beam = 0.7
    let seenSent = sig.current.sent
    let flareAt = -10

    const frame: Frame = (ctx, w, h, t, dt) => {
      if (w !== sw || h !== sh) {
        sw = w
        sh = h
        motes = Array.from({ length: Math.round(clamp((w * h) / 9000, 80, 220)) }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 6,
          vy: -2 - Math.random() * 6,
          r: 0.4 + Math.random() * 1.3,
          p: Math.random() * Math.PI * 2,
        }))
      }
      const s = sig.current
      if (s.sent !== seenSent) {
        seenSent = s.sent
        flareAt = t
      }
      const fl = Math.max(0, 1 - (t - flareAt) / 1.2)
      beam += ((s.focused ? 1 : 0.7) - beam) * Math.min(1, dt * 3)

      ctx.clearRect(0, 0, w, h)
      const cx = w / 2
      for (const m of motes) {
        m.x += (m.vx + Math.sin(t * 0.7 + m.p) * 3) * dt
        m.y += m.vy * dt * (1 + fl * 3)
        if (m.y < -5) {
          m.y = h + 5
          m.x = Math.random() * w
        }
        if (m.x < -5) m.x = w + 5
        if (m.x > w + 5) m.x = -5
        // Only lit inside the cone: narrow at the top, wide at the bottom.
        const half = w * (0.05 + 0.33 * (m.y / h))
        const inside = clamp(1 - Math.abs(m.x - cx) / half)
        const a = 0.03 + Math.pow(inside, 1.4) * (0.55 * beam + fl * 0.4) * (0.6 + 0.4 * Math.sin(t * 2 + m.p))
        ctx.fillStyle = `rgba(255,246,228,${a})`
        ctx.beginPath()
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    return runCanvas(canvas, frame)
  }, [sig])

  const on = signal.focused
  return (
    <>
      {/* The cone. */}
      <div
        aria-hidden="true"
        className={`${layer} transition-opacity duration-500`}
        style={{
          opacity: flare ? 1 : on ? 0.9 : 0.65,
          background: "linear-gradient(to bottom, rgba(255,244,222,.22), rgba(255,244,222,.07) 55%, rgba(255,244,222,.02) 85%, transparent)",
          clipPath: "polygon(45% 0, 55% 0, 88% 100%, 12% 100%)",
          filter: "blur(28px)",
        }}
      />
      {/* The source, and the pool of light where the beam lands on the box. */}
      <div
        aria-hidden="true"
        className={`${layer} transition-opacity duration-500`}
        style={{
          opacity: flare ? 1 : on ? 0.9 : 0.7,
          background:
            "radial-gradient(12% 6% at 50% 0%, rgba(255,248,235,.55), transparent 70%), radial-gradient(38% 16% at 50% 66%, rgba(255,244,222,.13), transparent 70%)",
        }}
      />
      <canvas ref={ref} aria-hidden="true" className={layer} />
    </>
  )
}

/* ── 5. Temporal Loom ──────────────────────────────────────────────────────
 * The 21st.dev WebGL scene: thousands of threads pulled through a machine.
 * Loaded only when picked (it's heavy). Flows faster while the box has focus;
 * every send fires a surge down the threads. */

const TemporalLoom = lazy(() => import("@/components/ui/temporal-loom"))

export function LoomBg({ signal }: { signal: IdeaSignal }) {
  const settings = useMemo(() => ({ flow: signal.focused ? 1.7 : 1 }), [signal.focused])
  return (
    <>
      <Suspense fallback={null}>
        <TemporalLoom className="!absolute inset-0 h-full w-full" settings={settings} surgeKey={signal.sent} />
      </Suspense>
      {/* Blends the scene into the black sections above and below, and keeps the text readable. */}
      <div
        aria-hidden="true"
        className={layer}
        style={{ background: "linear-gradient(#000, rgba(0,0,0,.35) 18%, rgba(0,0,0,.2) 50%, rgba(0,0,0,.35) 82%, #000)" }}
      />
    </>
  )
}

export const IDEA_BACKGROUNDS = [
  { name: "Constellation", Component: ConstellationBg },
  { name: "Aurora", Component: AuroraBg },
  { name: "Idea cards", Component: IdeaCardsBg },
  { name: "Spotlight", Component: SpotlightBg },
  { name: "Temporal Loom", Component: LoomBg },
]
