import { describe, expect, it } from "vitest"

import { easeInOutCubic, scrollDuration } from "@/lib/scroll"

describe("easeInOutCubic", () => {
  it("runs from 0 to 1, slow at both ends and fastest in the middle", () => {
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(1)).toBe(1)
    expect(easeInOutCubic(0.5)).toBe(0.5)
    expect(easeInOutCubic(0.1)).toBeLessThan(0.1)
    expect(easeInOutCubic(0.9)).toBeGreaterThan(0.9)
  })

  it("never goes backwards", () => {
    let prev = 0
    for (let i = 0; i <= 100; i++) {
      const v = easeInOutCubic(i / 100)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
  })

  it("is symmetric about the middle", () => {
    for (const t of [0.1, 0.25, 0.4]) expect(easeInOutCubic(t) + easeInOutCubic(1 - t)).toBeCloseTo(1)
  })
})

describe("scrollDuration", () => {
  it("takes longer for a longer trip, within limits", () => {
    // a short hop still takes long enough to read as a move, and a trip across the whole page is not endless
    expect(scrollDuration(0)).toBe(700)
    expect(scrollDuration(300)).toBe(700)
    expect(scrollDuration(1000)).toBeGreaterThan(scrollDuration(640))
    expect(scrollDuration(1800)).toBeGreaterThan(scrollDuration(1000))
    expect(scrollDuration(100000)).toBe(1150)
  })

  it("is the same up and down", () => {
    expect(scrollDuration(-640)).toBe(scrollDuration(640))
  })

  it("lets one screen take about three quarters of a second", () => {
    expect(scrollDuration(640)).toBeGreaterThanOrEqual(700)
    expect(scrollDuration(640)).toBeLessThanOrEqual(900)
  })
})
