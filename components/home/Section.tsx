"use client"

import type { ReactNode } from "react"
import { motion } from "framer-motion"

import { ViewMore } from "@/components/home/ViewMore"
import { fadeUp } from "@/lib/motion"

/* One block of the home page = one screen. `.screen` (app/globals.css) makes it as tall as the visible column, centres
   its content and makes its top a scroll-snap stop, so scrolling moves from one section to the next and never
   shows two at once. Was: a plain section with `scroll-mt-[68px] lg:scroll-mt-5`, one after another in a long column. */
export function Section({
  id,
  title,
  more,
  children,
}: {
  id: string
  title: string
  /** adds a "view more" button under the content */
  more?: { href: string; label: string }
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="screen">
      <motion.div
        variants={fadeUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
        className="mb-6 flex items-center gap-4"
      >
        <h2
          id={`${id}-title`}
          className="text-xs font-bold tracking-[0.2em] text-primary uppercase"
        >
          {title}
        </h2>
        <span aria-hidden className="h-px flex-1 bg-border" />
      </motion.div>

      {children}
      {more && <ViewMore {...more} />}
    </section>
  )
}