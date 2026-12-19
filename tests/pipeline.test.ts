import { describe, expect, it } from "vitest"
import {
  activeStation,
  along,
  ARROW_SPACING,
  arrowPhase,
  ARROW_SPEED,
  arrowPose,
  beadPose,
  easeToward,
  handOff,
  pinProgress,
  pipeTint,
  ramp,
  routeBounds,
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

const steps = Array.from({ length: 101 }, (_, i) => i / 100)

describe("timeline", () => {
  it("starts with only the web station awake", () => {
    const t = timeline(0)
    expect(t.lit).toEqual([0.55, 0, 0, 0])
    expect(t.fill).toEqual([0, 0, 0])
    expect([t.screen, t.done, ...t.lines]).toEqual([0, 0, 0, 0, 0])
  })

  it("ends with every station lit, every pipe full and the output showing", () => {
    const t = timeline(1)
    expect(t.lit).toEqual([1, 1, 1, 1])
    expect(t.fill).toEqual([1, 1, 1])
    expect([t.screen, t.done, ...t.lines]).toEqual([1, 1, 1, 1, 1])
  })

  it("clamps p outside 0 to 1", () => {
    expect(timeline(-3)).toEqual(timeline(0))
    expect(timeline(7)).toEqual(timeline(1))
  })

  it("never turns anything back off as p grows", () => {
    let prev = timeline(0)
    for (const p of steps) {
      const t = timeline(p)
      t.lit.forEach((l, i) => expect(l).toBeGreaterThanOrEqual(prev.lit[i]))
      t.fill.forEach((f, i) => expect(f).toBeGreaterThanOrEqual(prev.fill[i]))
      t.lines.forEach((l, i) => expect(l).toBeGreaterThanOrEqual(prev.lines[i]))
      expect(t.screen).toBeGreaterThanOrEqual(prev.screen)
      expect(t.done).toBeGreaterThanOrEqual(prev.done)
      prev = t
    }
  })

  it("lights a station only once the pipe before it has nearly arrived", () => {
    for (const p of steps) {
      const t = timeline(p)
      for (let i = 1; i < 4; i++) if (t.lit[i] > 0) expect(t.fill[i - 1]).toBeGreaterThan(0.8)
    }
  })

  it("only shows the output once the last pipe is full", () => {
    for (const p of steps) {
      const t = timeline(p)
      if (t.screen > 0) expect(t.fill[2]).toBe(1)
    }
  })

  it("spins the gears with scroll, in alternating directions", () => {
    expect(timeline(0).gears).toEqual([0, -0, 0, -0])
    const g = timeline(0.5).gears
    expect(g[0]).toBeGreaterThan(0)
    expect(g[1]).toBeLessThan(0)
    expect(g[2]).toBeGreaterThan(0)
    expect(g[3]).toBeLessThan(0)
  })
})

describe("ramp", () => {
  it("is 0 before, 1 after and linear between", () => {
    expect(ramp(0.1, 0.2, 0.4)).toBe(0)
    expect(ramp(0.5, 0.2, 0.4)).toBe(1)
    expect(ramp(0.3, 0.2, 0.4)).toBeCloseTo(0.5)
  })
})

describe("activeStation", () => {
  it("is the last station that is more than half lit", () => {
    expect(activeStation(timeline(0).lit)).toBe(0)
    expect(activeStation(timeline(0.32).lit)).toBe(1)
    expect(activeStation(timeline(0.58).lit)).toBe(2)
    expect(activeStation(timeline(1).lit)).toBe(3)
  })
})

describe("tint", () => {
  it("is the identity at full colour and full brightness", () => {
    expect(tintMatrix(1, 1)).toBe("1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0")
    expect(stationTint(1)).toBe(tintMatrix(1, 1))
    expect(pipeTint(1)).toBe(tintMatrix(1, 1))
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
    expect(pipeTint(0)).toBe(tintMatrix(0.25, 0.75))
    // a pipe's tube has its colour back after a tenth of its fill
    expect(pipeTint(0.1)).toBe(pipeTint(1))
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

describe("arrows", () => {
  const r = straight(300)

  it("rides only the lit part of a pipe", () => {
    expect(arrowPose(r, 3, 0, 0)).toBeNull()
    const lit = 150 / 300
    const poses = Array.from({ length: 10 }, (_, k) => arrowPose(r, k, lit, 0))
    for (const [k, pose] of poses.entries()) {
      if (pose) expect(k * ARROW_SPACING).toBeLessThan(150)
    }
    expect(poses.filter(Boolean).length).toBeGreaterThan(0)
  })

  it("fades in near the start and out at the head", () => {
    const fill = 0.5
    const lit = 150
    // an arrow 12 units into the pipe is still fading in; one a few units behind the head is nearly gone
    expect(arrowPose(r, 0, fill, 12)!.opacity).toBeCloseTo((12 - 8) / 14)
    expect(arrowPose(r, 0, fill, lit - 10)!.opacity).toBeCloseTo(10 / 28 - 0, 1)
    expect(arrowPose(r, 0, fill, 60)!.opacity).toBe(1)
  })

  it("is hidden at the very start and the very head", () => {
    expect(arrowPose(r, 0, 0.5, 8)).toBeNull()
    expect(arrowPose(r, 0, 0.5, 150 - 6)).toBeNull()
  })

  it("flows at a steady pace and keeps its phase within one spacing", () => {
    expect(arrowPhase(0)).toBe(0)
    expect(arrowPhase(1000)).toBeCloseTo(ARROW_SPEED)
    for (const ms of [0, 16, 250, 1200, 9999, 123456]) {
      const ph = arrowPhase(ms)
      expect(ph).toBeGreaterThanOrEqual(0)
      expect(ph).toBeLessThan(ARROW_SPACING)
    }
  })

  it("moves the same distance in the same time, however the page is scrolled", () => {
    const step = arrowPhase(100) - arrowPhase(0)
    expect(arrowPhase(600) - arrowPhase(500)).toBeCloseTo(step)
  })
})

describe("bead", () => {
  const routes = [straight(100), straight(200), straight(300)]

  it("is absent while no pipe is filling", () => {
    expect(beadPose(routes, [0, 0, 0])).toBeNull()
    expect(beadPose(routes, [1, 1, 1])).toBeNull()
  })

  it("leads the pipe that is filling", () => {
    const b = beadPose(routes, [1, 0.5, 0])!
    expect(b.x).toBeCloseTo(100)
    expect(b.opacity).toBe(1)
  })

  it("appears and leaves softly", () => {
    expect(beadPose(routes, [0.03, 0, 0])!.opacity).toBeCloseTo(0.5)
    expect(beadPose(routes, [0.96, 0, 0])!.opacity).toBeCloseTo(0.5)
  })
})

describe("scroll mapping", () => {
  it("is linear across the pinned stretch", () => {
    expect(pinProgress(0, 400)).toBe(0)
    expect(pinProgress(200, 400)).toBe(0.5)
    expect(pinProgress(400, 400)).toBe(1)
    expect(pinProgress(900, 400)).toBe(1)
    expect(pinProgress(-30, 400)).toBe(0)
  })

  it("treats a missing pin (reduced motion) as finished", () => {
    expect(pinProgress(0, 0)).toBe(1)
    expect(pinProgress(0, Number.NaN)).toBe(1)
  })

  it("holds the rail in place while it fades once the stage moves on", () => {
    expect(handOff(100, 400)).toEqual({ rail: 1 })
    expect(handOff(400, 400)).toEqual({ rail: 1 })
    expect(handOff(470, 400)).toEqual({ rail: 0.5 })
    expect(handOff(900, 400).rail).toBe(0)
  })

  it("has no rail when there is nothing to scroll through", () => {
    expect(handOff(0, 0)).toEqual({ rail: 0 })
  })
})

describe("easeToward", () => {
  it("closes part of the gap per step and lands exactly", () => {
    const a = easeToward(0, 1, 16, 80)
    expect(a).toBeGreaterThan(0)
    expect(a).toBeLessThan(0.25)
    let v = 0
    for (let i = 0; i < 200; i++) v = easeToward(v, 1, 16, 80)
    expect(v).toBe(1)
  })

  it("does not move without time, and jumps without a time constant", () => {
    expect(easeToward(0.2, 0.8, 0, 80)).toBe(0.2)
    expect(easeToward(0.2, 0.8, 16, 0)).toBe(0.8)
  })
})

describe("routeBounds", () => {
  it("is the box around the points, grown by the padding on every side", () => {
    const route: Route = {
      len: 30,
      points: [
        [10, 40, 0, 0],
        [30, 20, 0, 10],
        [20, 60, 0, 30],
      ],
    }
    expect(routeBounds(route)).toEqual({ x: 10, y: 20, w: 20, h: 40 })
    expect(routeBounds(route, 5)).toEqual({ x: 5, y: 15, w: 30, h: 50 })
  })
})
