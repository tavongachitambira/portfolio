import { describe, expect, it } from "vitest"

import { navProgress, settleTarget, wheelMove, type Screen } from "@/lib/pager"

// a hero that is 400px taller than the view (its power-up), then three screens that fit: view = 800
const screens: Screen[] = [
  { top: 0, bottom: 400 },
  { top: 1200, bottom: 1200 },
  { top: 2000, bottom: 2000 },
  { top: 2800, bottom: 2800 },
]

describe("wheelMove", () => {
  it("scrolls freely inside a tall screen", () => {
    expect(wheelMove(0, 100, screens)).toEqual({ type: "free" })
    expect(wheelMove(250, 150, screens)).toEqual({ type: "free" })
    expect(wheelMove(400, -100, screens)).toEqual({ type: "free" })
  })

  it("stops at the edge of a tall screen instead of running into the next one", () => {
    expect(wheelMove(350, 100, screens)).toEqual({ type: "clamp", to: 400 })
    expect(wheelMove(50, -100, screens)).toEqual({ type: "clamp", to: 0 })
  })

  it("moves one screen at the edge, whatever the size of the wheel step", () => {
    for (const dy of [1, 100, 5000]) {
      expect(wheelMove(400, dy, screens)).toEqual({ type: "page", to: 1200 })
      expect(wheelMove(1200, dy, screens)).toEqual({ type: "page", to: 2000 })
    }
    expect(wheelMove(1200, -100, screens)).toEqual({ type: "page", to: 400 })
    expect(wheelMove(2000, -100, screens)).toEqual({ type: "page", to: 1200 })
  })

  it("comes back into the hero at its finished end, not its start", () => {
    expect(wheelMove(1200, -1, screens)).toEqual({ type: "page", to: 400 })
  })

  it("has nowhere to go past the first and last screen", () => {
    expect(wheelMove(0, -100, screens)).toEqual({ type: "none" })
    expect(wheelMove(2800, 100, screens)).toEqual({ type: "none" })
    expect(wheelMove(2800, 0, screens)).toEqual({ type: "none" })
  })

  it("counts a position a few px off an edge as on it", () => {
    expect(wheelMove(1198, 100, screens)).toEqual({ type: "page", to: 2000 })
    expect(wheelMove(402, 100, screens)).toEqual({ type: "page", to: 1200 })
  })

  it("finishes a trip that stopped between two screens, in the wheel's direction", () => {
    expect(wheelMove(700, 100, screens)).toEqual({ type: "page", to: 1200 })
    expect(wheelMove(700, -100, screens)).toEqual({ type: "page", to: 400 })
    expect(wheelMove(1500, -100, screens)).toEqual({ type: "page", to: 1200 })
  })

  it("lets a block taller than the view scroll through before paging", () => {
    const tall: Screen[] = [
      { top: 0, bottom: 0 },
      { top: 800, bottom: 1100 }, // 300px taller than the view
      { top: 1900, bottom: 1900 },
    ]
    expect(wheelMove(800, 100, tall)).toEqual({ type: "free" })
    expect(wheelMove(1000, 300, tall)).toEqual({ type: "clamp", to: 1100 })
    expect(wheelMove(1100, 100, tall)).toEqual({ type: "page", to: 1900 })
    expect(wheelMove(800, -100, tall)).toEqual({ type: "page", to: 0 })
  })
})

describe("settleTarget", () => {
  it("leaves a position that is on a screen alone", () => {
    expect(settleTarget(0, 1, screens)).toBeNull()
    expect(settleTarget(250, 1, screens)).toBeNull()
    expect(settleTarget(1201, -1, screens)).toBeNull()
  })

  it("finishes towards where the scroll was heading", () => {
    expect(settleTarget(1000, 1, screens)).toBe(1200)
    expect(settleTarget(1000, -1, screens)).toBe(400)
    expect(settleTarget(2100, 1, screens)).toBe(2800)
  })

  it("takes the nearer screen when the direction is not known", () => {
    expect(settleTarget(500, 0, screens)).toBe(400)
    expect(settleTarget(1100, 0, screens)).toBe(1200)
  })

  it("has nothing to do without screens", () => {
    expect(settleTarget(100, 1, [])).toBeNull()
  })
})

describe("navProgress", () => {
  // the hero is the first screen (0), then five nav sections one view (800) apart
  const tops = [800, 1600, 2400, 3200, 4000]

  it("is the section's index when it fills the view", () => {
    tops.forEach((top, i) => expect(navProgress(top, tops, 0)).toBe(i))
  })

  it("runs continuously between two sections", () => {
    expect(navProgress(1200, tops, 0)).toBeCloseTo(0.5)
    expect(navProgress(1000, tops, 0)).toBeCloseTo(0.25)
    expect(navProgress(3600, tops, 0)).toBeCloseTo(3.5)
  })

  it("is between -1 and 0 over the hero, so the first dot is not lit yet", () => {
    expect(navProgress(0, tops, 0)).toBe(-1)
    expect(navProgress(400, tops, 0)).toBeCloseTo(-0.5)
    expect(navProgress(799, tops, 0)).toBeLessThan(0)
  })

  it("stays within the first and last section outside the page", () => {
    expect(navProgress(-200, tops, 0)).toBe(-1)
    expect(navProgress(9999, tops, 0)).toBe(4)
  })

  it("copes with uneven screens", () => {
    const uneven = [700, 1500, 1700]
    expect(navProgress(1100, uneven, 0)).toBeCloseTo(0.5)
    expect(navProgress(1600, uneven, 0)).toBeCloseTo(1.5)
  })

  it("has no progress without sections or without a hero to scroll through", () => {
    expect(navProgress(500, [], 0)).toBe(0)
    expect(navProgress(0, [0, 800], 0)).toBe(0)
  })
})
