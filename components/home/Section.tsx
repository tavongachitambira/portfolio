"use client"

import type { ReactNode } from "react"
import { motion } from "framer-motion"

import { ViewMore } from "@/components/home/ViewMore"
import { fadeUp } from "@/lib/motion"

/* One block of the home page = one screen. `.screen` (app/globals.css) makes it as tall as the visible column and
   makes its top a scroll-snap stop, so scrolling moves from one section to the next and never shows two at once.
   Inside it, `.screen-fx` is what fades in and out as the screen arrives and leaves (the scroll-driven animation in
   globals.css), the heading row sits at the top of every screen at the same height, and the content is centred in the
   space under it.
   Phones: the pill at the top of the page already names the section (components/layout/MobileNav), so the heading
   is for screen readers only there (`max-lg:sr-only`) instead of repeating the pill.
   Was: a plain section with `scroll-mt-[68px] lg:scroll-mt-5`, then `.screen` with everything (heading included)
   centred as one group, which put each heading at a different height and, on a phone, showed every name twice. */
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
      <div className="screen-fx flex flex-1 flex-col">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          className="flex items-center gap-4 lg:mb-6 max-lg:sr-only"
        >
          <h2
            id={`${id}-title`}
            className="text-xs font-bold tracking-[0.2em] text-primary uppercase"
          >
            {title}
          </h2>
          <span aria-hidden className="h-px flex-1 bg-border" />
        </motion.div>

        {/* lg:pb nudges the content a little above the middle, where the eye puts the centre */}
        <div className="flex flex-1 flex-col justify-center lg:pb-[clamp(0rem,4svh,2.5rem)]">
          {children}
          {more && <ViewMore {...more} />}
        </div>
      </div>
    </section>
  )
}
