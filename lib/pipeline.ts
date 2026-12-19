/* The hero's pipeline as numbers: what is lit, how far each pipe has filled, where the packets ride and how the
   scroll position maps onto all of it. Everything here is a pure function of one number, so the picture's logic is
   unit-tested; components/hero/pipeline only decides where the numbers go.

   p runs 0 to 1: 0 is the page as it lands (the web station on, the rest dormant), 1 is the whole line running with
   the output on screen. The stage is pinned while the visitor scrolls p from 0 to 1. */

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const smoothstep = (t: number) => t * t * (3 - 2 * t)
/** 0 before `a`, 1 after `b`, linear between. */
export const ramp = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))

export type Four<T> = readonly [T, T, T, T]
export type Three<T> = readonly [T, T, T]

export interface Timeline {
  /** How switched on each station is: web, AI engineering, GenAI, output. */
  lit: Four<number>
  /** How far each pipe has filled. */
  fill: Three<number>
  /** The output screen: 0 dark, 1 showing its content. */
  screen: number
  /** The three text lines on the output screen, each drawn 0 to 1. */
  lines: Three<number>
  /** 0 until everything is on, then 1: the hint gives way to the call to action. */
  done: number
  /** Gear angles in degrees: the cube's large gear, the two meshing on its side, the one floating above it. */
  gears: Four<number>
}

/** The power-up, beat by beat. The web station is already half awake when the page lands, so there is something to see. */
export function timeline(p: number): Timeline {
  p = clamp01(p)
  return {
    lit: [
      0.55 + 0.45 * smoothstep(ramp(p, 0, 0.12)),
      smoothstep(ramp(p, 0.24, 0.36)),
      smoothstep(ramp(p, 0.5, 0.62)),
      smoothstep(ramp(p, 0.76, 0.88)),
    ],
    fill: [ramp(p, 0.06, 0.24), ramp(p, 0.34, 0.52), ramp(p, 0.6, 0.78)],
    screen: smoothstep(ramp(p, 0.84, 0.92)),
    lines: [ramp(p, 0.86, 0.92), ramp(p, 0.9, 0.96), ramp(p, 0.94, 1)],
    done: smoothstep(ramp(p, 0.9, 0.98)),
    gears: [p * 560, -p * 700, p * 980, -p * 420],
  }
}

/** The station that is currently "on" for the dot rail: the last one more than half lit. */
export function activeStation(lit: readonly number[]): number {
  let at = 0
  lit.forEach((l, i) => {
    if (l > 0.5) at = i
  })
  return at
}

// ---------- colour: dormant things are grey and sunk ----------

const round = (n: number) => String(Math.round(n * 10000) / 10000)

/** The `values` of an SVG feColorMatrix that does what CSS `saturate(s) brightness(b)` does, in sRGB. */
export function tintMatrix(saturation: number, brightness: number): string {
  const s = saturation
  const rows = [
    [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
  ]
  const out = rows.map(([r, g, b]) => `${round(r * brightness)} ${round(g * brightness)} ${round(b * brightness)} 0 0`)
  return `${out.join(" ")} 0 0 0 1 0`
}

/** A dormant station is greyer, darker and sits a little lower on its legs. */
export const stationTint = (lit: number) => tintMatrix(0.38 + 0.62 * lit, 0.8 + 0.2 * lit)
export const stationSink = (lit: number) => 14 * (1 - lit)
/** A pipe's tube takes its colour in the first tenth of its fill. */
export const pipeTint = (fill: number) => {
  const v = clamp01(fill * 10)
  return tintMatrix(0.25 + 0.75 * v, 0.75 + 0.25 * v)
}

// ---------- the packets: arrows and the bead ----------

/** [x, y, angle in degrees, distance along the route] */
export type Sample = readonly [number, number, number, number]
export interface Route {
  len: number
  points: readonly Sample[]
}
export interface Pose {
  x: number
  y: number
  angle: number
}

/** Distance between two arrows on a pipe, in scene units (the generator uses the same number to count them).
    Was 34: a dense stream. Half as many now, so each arrow reads as one packet. */
export const ARROW_SPACING = 68
/** How fast the arrows drift downstream, in scene units per second. */
export const ARROW_SPEED = 56

/** The point `s` units along a route, and the way it is heading there. */
export function along(route: Route, s: number): Pose {
  const pts = route.points
  const last = pts[pts.length - 1]
  if (s <= 0) return { x: pts[0][0], y: pts[0][1], angle: pts[1] ? pts[1][2] : pts[0][2] }
  if (s >= last[3]) return { x: last[0], y: last[1], angle: last[2] }
  let lo = 1
  let hi = pts.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (pts[mid][3] >= s) hi = mid
    else lo = mid + 1
  }
  const a = pts[lo - 1]
  const b = pts[lo]
  const t = (s - a[3]) / (b[3] - a[3] || 1)
  // the heading turns smoothly between two samples (the short way round), so an arrow leans into a bend
  // instead of snapping to each segment's angle
  const turn = ((((b[2] - a[2]) % 360) + 540) % 360) - 180
  return { x: a[0] + t * (b[0] - a[0]), y: a[1] + t * (b[1] - a[1]), angle: a[2] + t * turn }
}

/** Arrows drift downstream at a steady pace, whatever the page is doing: this is the offset of the first one after
    `ms` of flowing. (Was a function of p, so every wheel notch made them lurch.) */
export const arrowPhase = (ms: number) => ((Math.max(ms, 0) / 1000) * ARROW_SPEED) % ARROW_SPACING

/** Where arrow `k` is on a pipe that has filled to `fill`, or null while it should not be seen. Arrows only ride the lit part, fading in at its start and out at its head. */
export function arrowPose(route: Route, k: number, fill: number, phase: number): (Pose & { opacity: number }) | null {
  const lit = fill * route.len
  const s = phase + k * ARROW_SPACING
  if (s <= 8 || s >= lit - 6) return null
  const opacity = clamp01((lit - s) / 28) * clamp01((s - 8) / 14)
  return { ...along(route, s), opacity }
}

/** The bead leads whichever pipe is filling. Null when no pipe is. */
export function beadPose(routes: readonly Route[], fill: Three<number>): (Pose & { opacity: number }) | null {
  for (let i = 0; i < routes.length; i++) {
    const f = fill[i]
    if (f > 0 && f < 1) {
      return { ...along(routes[i], f * routes[i].len), opacity: clamp01(f / 0.06) * clamp01((1 - f) / 0.08) }
    }
  }
  return null
}

/** The smallest box that holds a route's points, grown by `pad` on every side. */
export function routeBounds(route: Route, pad = 0): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of route.points) {
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad }
}

// ---------- scroll: from "how far has the visitor scrolled" to p ----------

/** p for a stage that has been pinned for `scrolled` px of a `pin` px stretch. With no stretch (reduced motion) everything is simply on. */
export function pinProgress(scrolled: number, pin: number): number {
  if (!(pin > 0)) return 1
  return clamp01(scrolled / pin)
}

/** Past the pin the stage scrolls away, and the dot rail (it lives in the left aside now) fades out with it.
    Was `{ lift, rail }`: the rail used to sit on the stage, so it had to be lifted to stay put while the stage left. */
export function handOff(scrolled: number, pin: number, fadeOver = 140): { rail: number } {
  if (!(pin > 0)) return { rail: 0 }
  const past = Math.max(0, scrolled - pin)
  return { rail: 1 - clamp01(past / fadeOver) }
}

/** Smoothing for p: moves `current` toward `target` by the share of the gap a time constant of `tau` ms covers in `dt` ms. */
export function easeToward(current: number, target: number, dt: number, tau: number): number {
  if (!(tau > 0)) return target
  const next = current + (target - current) * (1 - Math.exp(-Math.max(dt, 0) / tau))
  return Math.abs(target - next) < 0.0005 ? target : next
}
