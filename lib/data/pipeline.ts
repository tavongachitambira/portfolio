import { stagePanes } from "@/lib/data/stage"

/* The words on the hero's pipeline: one stop per station, in the order a signal travels. Every name here is a skill
   the site already states elsewhere (lib/data/stage.ts, lib/data/skills.ts), and tests/pipeline-data.test.ts keeps it so. */

export interface PipelineStop {
  id: "web" | "ai" | "genai" | "output"
  name: string
  /** What goes in the brackets under the name. */
  detail: string[]
  /** Still being learned: shown with the site's unlit "learning" lamp. */
  learning?: boolean
}

export const pipelineStops: readonly PipelineStop[] = [
  { id: "web", name: "Web Development", detail: stagePanes.web.stack },
  // the machine-learning stack, less the part that belongs to the next stop
  { id: "ai", name: "AI Engineering", detail: stagePanes.ml.stack.filter((s) => s !== "PyTorch") },
  { id: "genai", name: "GenAI", detail: ["PyTorch", "LLMs & RAG"], learning: true },
  { id: "output", name: "Output", detail: ["Shipped as a product"] },
]

/* Was also `next: labelOf("profile")` and `nextHref: "#profile"`, the button that appeared under the finished
   picture. The page is a stack of screens and the "Scroll" cue stays, so there is no button. */
export const pipelineCopy = {
  eyebrow: "How it all connects",
  headline: ["From input", "to output."],
  /** Shown while the line powers up; the finished line takes its place. */
  hint: "Powering up…",
  done: "Web in, GenAI in the middle, product out.",
  /** Read by screen readers instead of the picture. */
  summary:
    "Web development, AI engineering and GenAI feed one line that ends in a shipped product: web in, GenAI in the middle, product out.",
} as const
