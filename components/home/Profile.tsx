"use client"

import type { ReactNode } from "react"
import { motion } from "framer-motion"

import { fadeUp } from "@/lib/motion"
import { cn } from "@/lib/utils"

const Em = ({ children }: { children: ReactNode }) => (
  <span className="font-semibold text-foreground">{children}</span>
)

const paragraphs: ReactNode[] = [
  <>
    I&apos;m a software engineer who works along the whole line: <Em>web development</Em>,{" "}
    <Em>AI engineering</Em> and <Em>GenAI</Em>, from the database and the APIs to the models and
    the interface that ships them. I care about the architectural decisions that separate a
    system that holds up from one that collapses under load.
  </>,
  <>
    Right now I&apos;m building <Em>SyncBoard</Em>, a real-time multiplayer incident management
    workspace. Think PagerDuty meets Notion: Socket.io clusters bridged via Redis Pub/Sub, Yjs
    CRDTs for conflict-free collaborative editing, and an optimistic UI that rolls back
    gracefully when the network disagrees. The architecture problem is interesting; solving it
    without over-engineering it is the actual challenge.
  </>,
  <>
    In parallel, I&apos;m learning <Em>GenAI</Em> properly (<Em>PyTorch</Em>, <Em>LLMs and RAG</Em>)
    on top of the Python, scikit-learn and FastAPI I already use, with a focus on cloud MLOps. The
    plan is to bring that into SyncBoard: auto-classification of incidents, runbook RAG lookup,
    and on-call summarisation.
  </>,
]

export function Profile() {
  return (
    <div className="space-y-5 max-sm:space-y-3">
      {paragraphs.map((text, i) => (
        <motion.p
          key={i}
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          custom={i}
          // max-sm: smaller type so the three paragraphs fit one phone screen (the home page shows one block at a time)
          className={cn("text-[1.06rem] font-normal leading-relaxed tracking-wide text-foreground/85 max-sm:text-[0.9rem] max-sm:leading-[1.55] max-sm:tracking-normal")}
        >
          {text}
        </motion.p>
      ))}
    </div>
  )
}
