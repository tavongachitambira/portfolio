import { labelOf } from "@/lib/data/nav"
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

export const pipelineCopy = {
  eyebrow: "How the two connect",
  headline: ["From input", "to output."],
  hint: "Scroll to power it up.",
  done: "Web in, models in the middle, product out.",
  /** The call to action that appears once everything is on: the first section after the hero. */
  next: labelOf("profile"),
  nextHref: "#profile",
  /** Read by screen readers instead of the picture. */
  summary:
    "Web development, AI engineering and GenAI feed one line that ends in a shipped product: web in, models in the middle, product out.",
} as const
