import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { scene } from "@/components/hero/pipeline/scene.generated"
import { ARROW_SPACING } from "@/lib/pipeline"
import { emitModule, OUTPUT } from "@/scripts/pipeline-scene/emit.mjs"
import { buildScene } from "@/scripts/pipeline-scene/scene.mjs"

const fragments = () => [
  scene.defs,
  scene.floor,
  scene.arrow,
  scene.bead,
  ...scene.stations.flatMap((s) => [s.shadow, s.glow, s.platform, s.objects]),
  ...scene.pipes.flatMap((p) => [p.base, p.lit]),
]

describe("generated scene", () => {
  it("is what the generator produces now (run `pnpm gen:pipeline` if this fails)", () => {
    expect(readFileSync(OUTPUT, "utf8")).toBe(emitModule(buildScene()))
  })

  it("has four stations and three pipes", () => {
    expect(scene.stations).toHaveLength(4)
    expect(scene.pipes).toHaveLength(3)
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

  it("rides one arrow per spacing along each pipe", () => {
    scene.pipes.forEach((p, i) => expect(scene.arrowCounts[i]).toBe(Math.floor(p.len / ARROW_SPACING) + 1))
  })

  it("samples every pipe from its start to its end, in order", () => {
    for (const p of scene.pipes) {
      expect(p.points[0][3]).toBe(0)
      expect(p.points[p.points.length - 1][3]).toBeCloseTo(p.len, 0)
      for (let i = 1; i < p.points.length; i++) expect(p.points[i][3]).toBeGreaterThan(p.points[i - 1][3])
    }
  })

  it("keeps the hooks the run time looks for", () => {
    const objects = scene.stations.map((s) => s.objects).join("")
    expect(objects.match(/data-gear="/g)).toHaveLength(4)
    expect(scene.stations[3].objects.match(/data-line="/g)).toHaveLength(3)
    expect(scene.screenLines).toHaveLength(3)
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
