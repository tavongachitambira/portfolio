/* The hero's pipeline as numbers: what is lit, how far the glow has run along the line, where the light streaks and the
   bead are. Everything here is a pure function of a time or one number, so the picture's logic is unit-tested;
   components/hero/pipeline only decides where the numbers go.

   p runs 0 to 1 over DURATION_MS: 0 is the picture as it lands (the web station half awake, the line dormant), 1 is the
   whole line glowing with the output showing. The power-up plays by itself when the hero comes into view
   (components/hero/pipeline/tracker.ts); nothing about it depends on scrolling.
   Was: p was the scroll position through a pinned stretch, and the line was three pipes with a fill each. */

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const smoothstep = (t: number) => t * t * (3 - 2 * t)
/** 0 before `a`, 1 after `b`, linear between. */
export const ramp = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))

export type Four<T> = readonly [T, T, T, T]
export type Three<T> = readonly [T, T, T]

/** How long the power-up takes, from the first frame to the finished picture, in ms. */
export const DURATION_MS = 3800

export interface Timeline {
  /** How switched on each station is: web, AI engineering, GenAI, output. */
  lit: Four<number>
  /** How far the glow has run along the line, 0 to 1 of its whole length. */
  fill: number
  /** The output screen: 0 dark, 1 showing its content. */
  screen: number
  /** The three text lines on the output screen, each drawn 0 to 1. */
  lines: Three<number>
  /** 0 until everything is on, then 1: the "powering up" line gives way to the finished one. */
  done: number
}

/** Where along the line each station is met when nothing better is known (the generated scene has the real numbers). */
export const EVEN_REACH: Four<number> = [0, 1 / 3, 2 / 3, 1]

/** The glow's run: a little slower at the very start and the very end than in between. */
const runEase = (t: number) => t + (smoothstep(t) - t) * 0.45

/** The power-up, beat by beat. `reach` is how far along the line (0 to 1) it meets each station: a station lights as
    the glowing head gets there. The web station is already half awake when the page lands, so there is something to see. */
export function timeline(p: number, reach: Four<number> = EVEN_REACH): Timeline {
  p = clamp01(p)
  const fill = runEase(ramp(p, 0.04, 0.88))
  return {
    lit: [
      0.55 + 0.45 * smoothstep(ramp(p, 0, 0.07)),
      smoothstep(ramp(fill, reach[1] - 0.08, reach[1])),
      smoothstep(ramp(fill, reach[2] - 0.08, reach[2])),
      smoothstep(ramp(fill, reach[3] - 0.07, reach[3])),
    ],
    fill,
    screen: smoothstep(ramp(p, 0.84, 0.92)),
    lines: [ramp(p, 0.86, 0.92), ramp(p, 0.9, 0.96), ramp(p, 0.94, 1)],
    done: smoothstep(ramp(p, 0.9, 0.98)),
  }
}

/** Gear angles in degrees, `ms` after the power-up began: they start fast and settle into a slow, steady turn that goes
    on for as long as the hero is in view. Alternating directions, so meshing gears turn against each other. */
export function gearAngles(ms: number): Four<number> {
  const s = Math.max(ms, 0) / 1000
  const settle = 1.6 // seconds the fast spin takes to die down
  const fast = [150, -190, 260, -110] as const
  const slow = [14, -18, 24, -10] as const
  const along = (i: number) => slow[i] * s + (fast[i] - slow[i]) * settle * (1 - Math.exp(-s / settle))
  return [along(0), along(1), along(2), along(3)]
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

// ---------- the line: the bead and the light streaks ----------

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
  // the heading turns smoothly between two samples (the short way round)
  const turn = ((((b[2] - a[2]) % 360) + 540) % 360) - 180
  return { x: a[0] + t * (b[0] - a[0]), y: a[1] + t * (b[1] - a[1]), angle: a[2] + t * turn }
}

/** The bead leads the glow while the line is powering up: null before it starts and once it has arrived. */
export function beadPose(route: Route, fill: number): (Pose & { opacity: number }) | null {
  if (!(fill > 0 && fill < 1)) return null
  return { ...along(route, fill * route.len), opacity: clamp01(fill / 0.03) * clamp01((1 - fill) / 0.04) }
}

/** How many light streaks run along the line at once. Was: an arrow every 68 units, five on each pipe. */
export const STREAKS = 3
/** How fast they run, in scene units per second. */
export const STREAK_SPEED = 150
/** How far past the end a streak runs (out of sight, under the output) before it starts over: the pause between streaks. */
export const STREAK_GAP = 220

export interface Streak {
  /** Distance of the streak's head from the start of the line. */
  head: number
  opacity: number
}

/** The streaks `ms` into the flow, on a line `total` long that is glowing as far as `glow` (both in scene units). They
    run at a steady pace whatever else happens, evenly spaced, and only show on the part that is glowing: each fades in
    after the start and out as it nears the glowing head or the end. */
export function streaks(total: number, glow: number, ms: number): Streak[] {
  const loop = total + STREAK_GAP
  const space = loop / STREAKS
  const run = (Math.max(ms, 0) / 1000) * STREAK_SPEED
  return Array.from({ length: STREAKS }, (_, k) => {
    const head = (run + k * space) % loop
    const opacity = clamp01(head / 40) * clamp01((glow - head) / 48) * clamp01((total - head) / 30)
    return { head, opacity }
  })
}

/** The dash that draws a streak layer `len` long with its head at `head`: [dash length, offset], for a stroke-dasharray
    of `${len} 99999` and a stroke-dashoffset. A negative start (the tail still before the line) just clips. */
export const streakDash = (head: number, len: number): number => len - head
