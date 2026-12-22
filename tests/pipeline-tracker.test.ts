import { beforeEach, describe, expect, it, vi } from "vitest"

import { DURATION_MS } from "@/lib/pipeline"

/* The hero's autoplay (components/hero/pipeline/tracker.ts), driven with a fake observer, a fake frame clock and a
   fake media query: it waits for the site to be ready, plays when the stage is in view, goes dormant when it has been
   scrolled away and plays again on return. */

interface Entry {
  intersectionRatio: number
}

class FakeObserver {
  static last: FakeObserver
  constructor(
    readonly callback: (entries: Entry[]) => void,
    readonly options: { threshold: number[] },
  ) {
    FakeObserver.last = this
  }
  observe = vi.fn()
  disconnect = vi.fn()
  /** What the browser would report: the stage is `ratio` in view. */
  report(ratio: number) {
    this.callback([{ intersectionRatio: ratio }])
  }
}

let queued: Array<(now: number) => void> = []
let clock = 0

/** Runs the animation frames that have been asked for, `step` ms apart, `count` times. */
function frames(count: number, step = 16) {
  for (let i = 0; i < count; i++) {
    const batch = queued
    queued = []
    clock += step
    for (const fn of batch) fn(clock)
  }
}

async function start({ reduced = false, ready = true } = {}) {
  vi.resetModules()
  queued = []
  clock = 0
  vi.stubGlobal("window", {
    matchMedia: () => ({ matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  })
  vi.stubGlobal("IntersectionObserver", FakeObserver)
  vi.stubGlobal("requestAnimationFrame", (fn: (now: number) => void) => queued.push(fn))
  vi.stubGlobal("cancelAnimationFrame", vi.fn())
  const { markReady } = await import("@/lib/ready")
  const { trackStage } = await import("@/components/hero/pipeline/tracker")
  if (ready) markReady()
  const draw = vi.fn<(p: number, ms: number, motion: boolean) => void>()
  const stop = trackStage({} as HTMLElement, draw)
  const last = () => draw.mock.calls[draw.mock.calls.length - 1]
  return { draw, stop, last, observer: FakeObserver.last }
}

describe("trackStage", () => {
  beforeEach(() => {
    queued = []
  })

  it("shows the dormant picture before anything happens", async () => {
    const { last } = await start()
    expect(last()).toEqual([0, 0, true])
  })

  it("plays by itself once the stage is in view, and ends on the finished picture", async () => {
    const { last, observer } = await start()
    observer.report(1)
    frames(10)
    const early = last()[0]
    expect(early).toBeGreaterThan(0)
    expect(early).toBeLessThan(1)
    frames(Math.ceil(DURATION_MS / 16) + 20)
    expect(last()[0]).toBe(1)
  })

  it("does not start behind the loader, and starts when the site is ready", async () => {
    vi.resetModules()
    const { draw, observer } = await start({ ready: false })
    observer.report(1)
    frames(30)
    expect(draw.mock.calls.every(([p]) => p === 0)).toBe(true)
    const { markReady } = await import("@/lib/ready")
    markReady()
    frames(30)
    expect(draw.mock.calls[draw.mock.calls.length - 1]![0]).toBeGreaterThan(0)
  })

  it("goes back to the dormant picture when it has been scrolled away, and plays again on return", async () => {
    const { last, observer } = await start()
    observer.report(1)
    frames(Math.ceil(DURATION_MS / 16) + 20)
    expect(last()[0]).toBe(1)

    observer.report(0)
    expect(last()).toEqual([0, 0, true])

    observer.report(1)
    frames(10)
    expect(last()[0]).toBeGreaterThan(0)
    expect(last()[0]).toBeLessThan(1)
  })

  it("counts a sliver that is still touching the edge as scrolled away", async () => {
    const { last, observer } = await start()
    observer.report(1)
    frames(Math.ceil(DURATION_MS / 16) + 20)
    observer.report(0.015)
    expect(last()).toEqual([0, 0, true])
  })

  it("asks to be told when the stage is almost gone, not only when it is exactly gone", async () => {
    // A screen scrolled up until its bottom edge meets the scroller's top edge is still "intersecting" with a ratio of
    // exactly 0, which is no threshold crossing: without a threshold just above 0 the observer says nothing, and the
    // picture stays lit and never replays. (That is what happened.)
    const { observer } = await start()
    const thresholds = observer.options.threshold
    expect(thresholds.some((t) => t > 0 && t < 0.1)).toBe(true)
    expect(thresholds.some((t) => t >= 0.3 && t <= 0.5)).toBe(true)
  })

  it("keeps what it has played while the stage is only partly in view", async () => {
    const { last, observer } = await start()
    observer.report(1)
    frames(40)
    const played = last()[0]
    observer.report(0.2)
    frames(20)
    expect(last()[0]).toBe(played)
    observer.report(1)
    frames(5)
    expect(last()[0]).toBeGreaterThan(played)
  })

  it("draws the finished picture, once, with reduced motion", async () => {
    const { last, observer } = await start({ reduced: true })
    expect(last()).toEqual([1, 0, false])
    observer.report(1)
    expect(queued.length).toBe(0)
  })

  it("stops everything when it is torn down", async () => {
    const { stop, observer } = await start()
    stop()
    expect(observer.disconnect).toHaveBeenCalled()
  })
})
