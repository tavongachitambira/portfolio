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
    <div className="space-y-[clamp(0.75rem,2.2svh,1.25rem)]">
      {paragraphs.map((text, i) => (
        <motion.p
          key={i}
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          custom={i}
          // The type is 1.06rem on every screen that has the height for it and eases down to 0.92rem on a short one, so the three
          // paragraphs fit one screen (the home page shows one block at a time) without the phone ever reading smaller than
          // the desktop. Was: "max-sm:text-[0.9rem]" on every phone, which made this block's type visibly smaller than the rest.
          className={cn("text-[clamp(0.92rem,2.5svh,1.06rem)] font-normal leading-relaxed tracking-wide text-foreground/85 max-lg:text-[clamp(0.875rem,2.25svh,1.06rem)] max-sm:leading-[1.55] max-sm:tracking-normal")}
        >
          {text}
        </motion.p>
      ))}
    </div>
  )
}
