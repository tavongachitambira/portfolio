"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AssistTriggers } from "@/components/assist/AssistTriggers";
import { navLinks } from "@/lib/data/nav";

/* The phone's top bar: always on screen, like the desktop's. It names where you are (the same numbers as the left
   nav on desktop: "01 Who's behind the code" ... "05 Get in touch", "Home" over the intro and the hero) and holds
   Search and Ask. Sections do not repeat their name in their own content on a phone (components/home/Section), this
   pill is where it is. */
export function MobileNav({
  isMobile,
  activeSection,
}: {
  isMobile: boolean;
  activeSection: string;
}) {
  const index = navLinks.findIndex((l) => l.id === activeSection);
  const label = index >= 0 ? navLinks[index].label : "Home";
  const number = index >= 0 ? String(index + 1).padStart(2, "0") : null;

  // Was: shown only while a section was active (activeSection is "" over the intro and the hero), so the first two
  // screens of the phone page had no Search or Ask at all. It is there from the first paint now.
  return (
    <AnimatePresence>
      {isMobile && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
          // Was: "clay clay-sm fixed top-3 right-4 left-4 z-50 flex h-11 items-center overflow-hidden px-5 lg:hidden"
          // Search and Ask sit at the right end of the pill; pr-1 keeps the last round button concentric with the pill's end.
          // Was (before Ask got its glow): "clay clay-sm fixed top-3 right-4 left-4 z-50 flex h-11 items-center gap-2 overflow-hidden pr-1 pl-5 lg:hidden".
          // overflow-hidden is gone so the glow can spill past the pill the way "Explore my work"'s does; the label truncates itself.
          className="clay clay-sm fixed top-3 right-4 left-4 z-50 flex h-11 items-center gap-2 pr-1 pl-5 lg:hidden"
        >
          {/* Was: <AnimatePresence mode="wait"><motion.span key=... initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}>: an exit-then-enter swap that stayed stuck on an old name when the sections went by
              faster than it (a quick swipe, a jump from the palette: the pill said "02 Projects" on the contact screen). A keyed
              element with a CSS fade-up (.pill-label, styles/motion.css) has no exit to wait for, so it cannot. */}
          <span
            key={activeSection || "home"}
            // min-w-0 + truncate: on a 320px phone the label gives way to the buttons instead of pushing them off
            className="pill-label flex min-w-0 items-baseline gap-2 text-[11px] font-bold uppercase tracking-widest text-primary"
            data-pill-label=""
          >
            {number && <span className="shrink-0 tabular-nums text-muted-foreground/70">{number}</span>}
            <span className="truncate">{label}</span>
          </span>

          {/* Search and Ask sit in the pill, so they show whenever it does */}
          <AssistTriggers variant="icons" className="ml-auto shrink-0" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
