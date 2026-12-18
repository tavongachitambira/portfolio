import { describe, expect, it } from "vitest"
import { labelBoxes, leaderPath, NAME_H } from "@/components/hero/pipeline/layout"
import { scene } from "@/components/hero/pipeline/scene.generated"
import { pipelineStops } from "@/lib/data/pipeline"

const SIZE = scene.frame.size
// a label is a name line, a 4-unit gap and up to three lines of small print
const LABEL_H = NAME_H + 4 + 3 * 16

describe("pipeline label layout", () => {
  it("has one label and one leader per station, in the order the signal travels", () => {
    expect(labelBoxes).toHaveLength(scene.stations.length)
    expect(labelBoxes).toHaveLength(pipelineStops.length)
  })

  it("keeps every label inside the stage", () => {
    for (const box of labelBoxes) {
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.w).toBeLessThanOrEqual(SIZE)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.y + LABEL_H).toBeLessThanOrEqual(SIZE)
    }
  })

  it("never lets two labels overlap", () => {
    labelBoxes.forEach((a, i) => {
      labelBoxes.slice(i + 1).forEach((b) => {
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + LABEL_H <= b.y || b.y + LABEL_H <= a.y
        expect(apart, `labels ${i} and the one after it overlap`).toBe(true)
      })
    })
  })

  it("starts each leader at the middle of its name, just outside the label", () => {
    labelBoxes.forEach((box, i) => {
      const [x, y] = leaderPath(i)[0]
      expect(y).toBe(box.y + NAME_H / 2)
      expect(x).toBe(box.align === "start" ? box.x - 6 : box.x + box.w + 8)
    })
  })

  it("ends each leader on its station, and keeps every point on the stage", () => {
    labelBoxes.forEach((_, i) => {
      const path = leaderPath(i)
      expect(path.length).toBeGreaterThanOrEqual(2)
      for (const [x, y] of path) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(SIZE)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(SIZE)
      }
    })
    // web, AI engineering and output meet the deck's edge; GenAI drops onto the spark from above
    expect(leaderPath(0).at(-1)).toEqual(scene.stations[0].anchors.right)
    expect(leaderPath(1).at(-1)).toEqual(scene.stations[1].anchors.left)
    expect(leaderPath(3).at(-1)).toEqual(scene.stations[3].anchors.left)
    const spark = scene.stations[2].anchors.spark
    const end = leaderPath(2).at(-1)!
    expect(end[0]).toBe(spark[0])
    expect(end[1]).toBeLessThan(spark[1])
  })

  it("keeps a leader's slanted segments flatter than the isometric axis", () => {
    // a slanted segment is only the last step into a station's deck edge: steeper than 33 degrees and it would
    // read as cutting across the picture
    labelBoxes.forEach((_, i) => {
      const path = leaderPath(i)
      for (let k = 1; k < path.length; k++) {
        const dx = Math.abs(path[k][0] - path[k - 1][0])
        const dy = Math.abs(path[k][1] - path[k - 1][1])
        const flat = dy < 0.01
        const upright = dx < 0.01
        expect(flat || upright || dy / dx <= 0.65, `leader ${i}, segment ${k}: dx ${dx}, dy ${dy}`).toBe(true)
      }
    })
  })
})
