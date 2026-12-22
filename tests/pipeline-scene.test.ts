import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { scene } from "@/components/hero/pipeline/scene.generated"
import { emitModule, OUTPUT } from "@/scripts/pipeline-scene/emit.mjs"
import { buildScene } from "@/scripts/pipeline-scene/scene.mjs"

const fragments = () => [
  scene.defs,
  scene.floor,
  scene.bead,
  scene.route.base,
  scene.route.lit,
  ...scene.stations.flatMap((s) => [s.shadow, s.glow, s.platform, s.objects]),
]

describe("generated scene", () => {
  it("is what the generator produces now (run `pnpm gen:pipeline` if this fails)", () => {
    expect(readFileSync(OUTPUT, "utf8")).toBe(emitModule(buildScene()))
  })

  it("has four stations on one line", () => {
    expect(scene.stations).toHaveLength(4)
    expect(scene.route.len).toBeGreaterThan(500)
    expect(scene.route.d.startsWith("M")).toBe(true)
    // the old three pipes and their arrows are gone
    expect(scene).not.toHaveProperty("pipes")
    expect(scene).not.toHaveProperty("arrow")
    expect(scene).not.toHaveProperty("arrowCounts")
  })

  it("defines every gradient and filter it refers to, once", () => {
    const ids = [...scene.defs.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
    expect(new Set(ids).size).toBe(ids.length)
    const used = new Set(fragments().flatMap((s) => [...s.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1])))
    expect(used.size).toBeGreaterThan(0)
    for (const id of used) expect(ids).toContain(id)
    expect(ids.every((id) => id.startsWith("sx-"))).toBe(true)
  })

  it("blurs with SVG filters only (CSS filter functions on SVG children are not reliable across browsers)", () => {
    for (const s of fragments()) {
      expect(s).not.toMatch(/filter:\s*(blur|drop-shadow|saturate|brightness)/)
      expect(s).not.toContain("@@")
    }
  })

  it("samples the line from its start to its end, in order", () => {
    const { points, len } = scene.route
    expect(points[0][3]).toBe(0)
    expect(points[points.length - 1][3]).toBeCloseTo(len, 0)
    for (let i = 1; i < points.length; i++) expect(points[i][3]).toBeGreaterThan(points[i - 1][3])
  })

  it("meets the four stations in order, from the start of the line to its end", () => {
    const { reach } = scene.route
    expect(reach[0]).toBe(0)
    expect(reach[3]).toBe(1)
    for (let i = 1; i < 4; i++) expect(reach[i]).toBeGreaterThan(reach[i - 1])
  })

  it("keeps the hooks the run time looks for", () => {
    const objects = scene.stations.map((s) => s.objects).join("")
    expect(objects.match(/data-gear="/g)).toHaveLength(4)
    expect(scene.stations[3].objects.match(/data-line="/g)).toHaveLength(3)
    expect(scene.screenLines).toHaveLength(3)
  })

  it("has light streaks that are warm, short of the line's length and brightest at the head", () => {
    expect(scene.streak.length).toBeGreaterThanOrEqual(3)
    for (const layer of scene.streak) {
      expect(layer.len).toBeGreaterThan(0)
      expect(layer.len).toBeLessThan(scene.route.len / 4)
      expect(layer.opacity).toBeGreaterThan(0)
      expect(layer.opacity).toBeLessThanOrEqual(1)
      expect(layer.color).toMatch(/^oklch\(/)
    }
    // the layers run from the long, faint tail to the short, hot head
    const body = scene.streak.slice(0, 4)
    for (let i = 1; i < body.length; i++) {
      expect(body[i].len).toBeLessThan(body[i - 1].len)
      expect(body[i].opacity).toBeGreaterThanOrEqual(body[i - 1].opacity)
    }
  })

  it("fits the 780 box", () => {
    expect(scene.frame.size).toBe(780)
    for (const s of scene.stations) {
      for (const [x, y] of Object.values(s.anchors)) {
        expect(x).toBeGreaterThan(0)
        expect(x).toBeLessThan(780)
        expect(y).toBeGreaterThan(0)
        expect(y).toBeLessThan(780)
      }
    }
  })
})
