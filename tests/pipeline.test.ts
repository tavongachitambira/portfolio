import { describe, expect, it } from "vitest"
import {
  along,
  beadPose,
  DURATION_MS,
  EVEN_REACH,
  gearAngles,
  ramp,
  STREAK_GAP,
  STREAK_SPEED,
  streakDash,
  streaks,
  STREAKS,
  stationSink,
  stationTint,
  tintMatrix,
  timeline,
  type Route,
} from "@/lib/pipeline"

/** A straight route along +x, sampled every 5 units. */
const straight = (len: number): Route => ({
  len,
  points: Array.from({ length: Math.round(len / 5) + 1 }, (_, i) => [i * 5, 10, 0, i * 5] as const),
})

const steps = Array.from({ length: 201 }, (_, i) => i / 200)
// where the real line meets the stations (components/hero/pipeline/scene.generated.ts): uneven on purpose
const REACH = [0, 0.3, 0.62, 1] as const

describe("timeline", () => {
  it("starts with only the web station half awake and the line dormant", () => {
    const t = timeline(0)
    expect(t.lit).toEqual([0.55, 0, 0, 0])
    expect(t.fill).toBe(0)
    expect([t.screen, t.done, ...t.lines]).toEqual([0, 0, 0, 0, 0])
  })

  it("ends with every station lit, the whole line glowing and the output showing", () => {
    for (const reach of [EVEN_REACH, REACH]) {
      const t = timeline(1, reach)
      expect(t.lit).toEqual([1, 1, 1, 1])
      expect(t.fill).toBe(1)
      expect([t.screen, t.done, ...t.lines]).toEqual([1, 1, 1, 1, 1])
    }
  })

  it("clamps p outside 0 to 1", () => {
    expect(timeline(-3)).toEqual(timeline(0))
    expect(timeline(7)).toEqual(timeline(1))
  })

  it("never turns anything back off as p grows", () => {
    let prev = timeline(0, REACH)
    for (const p of steps) {
      const t = timeline(p, REACH)
      t.lit.forEach((l, i) => expect(l).toBeGreaterThanOrEqual(prev.lit[i]))
      t.lines.forEach((l, i) => expect(l).toBeGreaterThanOrEqual(prev.lines[i]))
      expect(t.fill).toBeGreaterThanOrEqual(prev.fill)
      expect(t.screen).toBeGreaterThanOrEqual(prev.screen)
      expect(t.done).toBeGreaterThanOrEqual(prev.done)
      prev = t
    }
  })

  it("lights a station as the glowing head arrives at it, in order", () => {
    for (const p of steps) {
      const t = timeline(p, REACH)
      for (let i = 1; i < 4; i++) {
        // nothing is lit before the glow is within a short way of it ...
        if (t.lit[i] > 0) expect(t.fill).toBeGreaterThan(REACH[i] - 0.09)
        // ... and it is fully lit once the glow has got there
        if (t.fill >= REACH[i]) expect(t.lit[i]).toBe(1)
      }
      // a later station is never further along than an earlier one
      for (let i = 1; i < 4; i++) expect(t.lit[i]).toBeLessThanOrEqual(t.lit[i - 1] + 1e-9)
    }
  })

  it("only shows the output once the glow has all but arrived", () => {
    for (const p of steps) {
      const t = timeline(p, REACH)
      if (t.screen > 0) expect(t.fill).toBeGreaterThan(0.94)
      if (t.done > 0) expect(t.screen).toBeGreaterThan(0)
    }
  })

  it("takes a few seconds, not a scroll", () => {
    expect(DURATION_MS).toBeGreaterThanOrEqual(3000)
    expect(DURATION_MS).toBeLessThanOrEqual(5000)
  })
})

describe("ramp", () => {
  it("is 0 before, 1 after and linear between", () => {
    expect(ramp(0.1, 0.2, 0.4)).toBe(0)
    expect(ramp(0.5, 0.2, 0.4)).toBe(1)
    expect(ramp(0.3, 0.2, 0.4)).toBeCloseTo(0.5)
  })
})

describe("gears", () => {
  /** degrees per second around `ms`, from a 10ms step */
  const speed = (ms: number, i: number) => ((gearAngles(ms + 10)[i] - gearAngles(ms)[i]) / 10) * 1000

  it("start at rest", () => {
    for (const a of gearAngles(0)) expect(a).toBeCloseTo(0)
    for (const a of gearAngles(-50)) expect(a).toBeCloseTo(0)
  })

  it("turn in alternating directions, so meshing gears turn against each other", () => {
    for (const ms of [200, 1000, 30000]) {
      const g = gearAngles(ms)
      expect(g[0]).toBeGreaterThan(0)
      expect(g[1]).toBeLessThan(0)
      expect(g[2]).toBeGreaterThan(0)
      expect(g[3]).toBeLessThan(0)
    }
  })

  it("start fast and settle into a slow, steady turn", () => {
    for (let i = 0; i < 4; i++) {
      const early = Math.abs(speed(0, i))
      const late = Math.abs(speed(20000, i))
      expect(early).toBeGreaterThan(100)
      expect(late).toBeLessThan(30)
      expect(late).toBeGreaterThan(5)
      // steady: the same speed a little later
      expect(Math.abs(speed(30000, i))).toBeCloseTo(late, 0)
    }
  })
})

describe("tint", () => {
  it("is the identity at full colour and full brightness", () => {
    expect(tintMatrix(1, 1)).toBe("1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0")
    expect(stationTint(1)).toBe(tintMatrix(1, 1))
  })

  it("turns colour into luminance, scaled by brightness, when fully desaturated", () => {
    const [r1, g1, b1] = tintMatrix(0, 0.5).split(" ").map(Number)
    expect([r1, g1, b1]).toEqual([0.1065, 0.3575, 0.036])
  })

  it("has 20 numbers, with alpha passed through", () => {
    const v = stationTint(0.3).split(" ").map(Number)
    expect(v).toHaveLength(20)
    expect(v.slice(15)).toEqual([0, 0, 0, 1, 0])
  })

  it("dims and sinks a dormant station, and settles a lit one", () => {
    expect(stationSink(0)).toBe(14)
    expect(stationSink(1)).toBe(0)
    expect(stationTint(0)).toBe(tintMatrix(0.38, 0.8))
  })
})

describe("along", () => {
  const r = straight(100)

  it("finds the point at a distance, with the heading", () => {
    expect(along(r, 50)).toEqual({ x: 50, y: 10, angle: 0 })
    expect(along(r, 52.5).x).toBeCloseTo(52.5)
  })

  it("clamps to the ends", () => {
    expect(along(r, -5).x).toBe(0)
    expect(along(r, 500).x).toBe(100)
  })

  it("follows a bend", () => {
    const bent: Route = {
      len: 20,
      points: [
        [0, 0, 0, 0],
        [10, 0, 0, 10],
        [10, 10, 90, 20],
      ],
    }
    // halfway between a sample heading 0 and one heading 90
    expect(along(bent, 15)).toEqual({ x: 10, y: 5, angle: 45 })
  })

  it("turns the short way round, also across the 180 degree seam", () => {
    const seam: Route = {
      len: 20,
      points: [
        [0, 0, 170, 0],
        [10, 0, 170, 10],
        [20, 0, -170, 20],
      ],
    }
    expect(along(seam, 15).angle).toBeCloseTo(180)
  })
})

describe("bead", () => {
  const route = straight(400)

  it("is absent before the glow starts and once it has arrived", () => {
    expect(beadPose(route, 0)).toBeNull()
    expect(beadPose(route, 1)).toBeNull()
  })

  it("leads the glow along the line", () => {
    const b = beadPose(route, 0.5)!
    expect(b.x).toBeCloseTo(200)
    expect(b.opacity).toBe(1)
    expect(beadPose(route, 0.25)!.x).toBeCloseTo(100)
  })

  it("appears and leaves softly", () => {
    expect(beadPose(route, 0.015)!.opacity).toBeCloseTo(0.5)
    expect(beadPose(route, 0.98)!.opacity).toBeCloseTo(0.5)
  })
})

describe("streaks", () => {
  const total = 1000
  const loop = total + STREAK_GAP

  it("are evenly spaced round one loop", () => {
    const s = streaks(total, total, 0)
    expect(s).toHaveLength(STREAKS)
    for (let k = 1; k < STREAKS; k++) expect(s[k].head - s[k - 1].head).toBeCloseTo(loop / STREAKS)
  })

  it("run at a steady pace, whatever else is going on", () => {
    const a = streaks(total, total, 1000)
    const b = streaks(total, total, 2000)
    expect(b[0].head - a[0].head).toBeCloseTo(STREAK_SPEED)
    // the same distance per second later on, and when only part of the line is glowing
    const c = streaks(total, 300, 5000)
    const d = streaks(total, 300, 6000)
    expect(d[0].head - c[0].head).toBeCloseTo(STREAK_SPEED)
  })

  it("start over after the gap past the end of the line", () => {
    // one whole loop later (1234 ms is nowhere near a wrap) every streak is where it was
    const loopMs = (loop / STREAK_SPEED) * 1000
    const a = streaks(total, total, 1234)
    const b = streaks(total, total, 1234 + loopMs)
    a.forEach((s, k) => expect(b[k].head).toBeCloseTo(s.head, 3))
    for (const t of [0, 123, 4567, 99999]) {
      for (const s of streaks(total, total, t)) {
        expect(s.head).toBeGreaterThanOrEqual(0)
        expect(s.head).toBeLessThan(loop)
      }
    }
  })

  it("only show on the part of the line that is glowing", () => {
    for (const t of [0, 500, 1500, 3000, 7000]) {
      for (const s of streaks(total, 400, t)) if (s.head >= 400) expect(s.opacity).toBe(0)
      for (const s of streaks(total, 0, t)) expect(s.opacity).toBe(0)
    }
  })

  it("fade in after the start and out near the head and the end", () => {
    const at = (head: number, glow: number) => {
      // a streak whose head is at `head`, found by running until the first one gets there
      const ms = (head / STREAK_SPEED) * 1000
      return streaks(total, glow, ms)[0].opacity
    }
    expect(at(0, total)).toBe(0)
    expect(at(20, total)).toBeCloseTo(0.5)
    expect(at(40, total)).toBe(1)
    expect(at(500, total)).toBe(1)
    expect(at(700, 724)).toBeCloseTo(0.5) // 24 short of the glowing head
    expect(at(985, 5000)).toBeCloseTo(0.5) // 15 short of the end of the line (the glow is not the limit here)
  })

  it("are never brighter than 1 or dimmer than 0", () => {
    for (let t = 0; t < 20000; t += 137) {
      for (const s of streaks(total, (t * 7) % total, t)) {
        expect(s.opacity).toBeGreaterThanOrEqual(0)
        expect(s.opacity).toBeLessThanOrEqual(1)
      }
    }
  })

  it("draw a layer as a dash whose head is where the streak's head is", () => {
    // stroke-dasharray `${len} 99999`: the dash covers [-offset, len - offset], so its head is at len - offset
    expect(streakDash(300, 96)).toBe(-204)
    expect(96 - streakDash(300, 96)).toBe(300)
    expect(streakDash(10, 60)).toBe(50)
  })
})
