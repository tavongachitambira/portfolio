import { describe, expect, it } from "vitest"
import { labelOf, navLinks } from "@/lib/data/nav"
import { pipelineCopy, pipelineStops } from "@/lib/data/pipeline"
import { skillGroups } from "@/lib/data/skills"
import { stagePanes } from "@/lib/data/stage"

const known = new Set([
  ...stagePanes.web.stack,
  ...stagePanes.ml.stack,
  ...skillGroups.flatMap((g) => g.items.map((s) => s.name)),
])

describe("pipeline copy", () => {
  it("names only skills the site already states", () => {
    for (const stop of pipelineStops.filter((s) => s.id !== "output")) {
      for (const name of stop.detail) expect(known, `${name} is not stated elsewhere on the site`).toContain(name)
    }
  })

  it("marks a stop as learning only when every skill in it is", () => {
    const learning = new Set(skillGroups.flatMap((g) => g.items.filter((s) => s.learning).map((s) => s.name)))
    for (const stop of pipelineStops.filter((s) => s.learning)) {
      for (const name of stop.detail) expect(learning, `${name} is not marked as learning`).toContain(name)
    }
  })

  it("goes web, AI engineering, GenAI, output, and no skill appears twice", () => {
    expect(pipelineStops.map((s) => s.id)).toEqual(["web", "ai", "genai", "output"])
    const all = pipelineStops.filter((s) => s.id !== "output").flatMap((s) => s.detail)
    expect(new Set(all).size).toBe(all.length)
  })

  it("has no call-to-action button: the next screen is one scroll away", () => {
    expect(pipelineCopy).not.toHaveProperty("next")
    expect(pipelineCopy).not.toHaveProperty("nextHref")
  })
})

describe("home sections", () => {
  it("lists contact last, under the id the palette and the Ask corpus already use", () => {
    expect(navLinks.map((l) => l.id)).toEqual(["profile", "projects", "writing", "skills", "connect"])
    expect(labelOf("connect")).toBe("Get in touch")
  })
})
