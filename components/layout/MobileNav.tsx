"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AssistTriggers } from "@/components/assist/AssistTriggers";
import { navLinks } from "@/lib/data/nav";

export function MobileNav({
  isMobile,
  activeSection,
}: {
  isMobile: boolean;
  activeSection: string;
}) {
  const label = navLinks.find((l) => l.id === activeSection)?.label;

  // Was: shown once "Who's behind the code"'s heading had scrolled under the top edge, and hidden again when the
  // contact footer came into view. Contact is a section now, so the pill follows the active section all the way
  // to the end; it shows as soon as the first section is on screen (activeSection is "" over the intro and hero).
  return (
    <AnimatePresence>
      {isMobile && label && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
          // Was: "clay clay-sm fixed top-3 right-4 left-4 z-50 flex h-11 items-center overflow-hidden px-5 lg:hidden"
          // Search and Ask now sit at the right end of the pill; pr-1 keeps the last round button concentric with the pill's end.
          // Was (before Ask got its glow): "clay clay-sm fixed top-3 right-4 left-4 z-50 flex h-11 items-center gap-2 overflow-hidden pr-1 pl-5 lg:hidden".
          // overflow-hidden is gone so the glow can spill past the pill the way "Explore my work"'s does; the label truncates itself.
          className="clay clay-sm fixed top-3 right-4 left-4 z-50 flex h-11 items-center gap-2 pr-1 pl-5 lg:hidden"
        >
          <AnimatePresence mode="wait">
            <motion.span
              key={activeSection}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              // min-w-0 + truncate: on a 320px phone the label gives way to the buttons instead of pushing them off
              className="min-w-0 truncate text-[11px] font-bold uppercase tracking-widest text-primary"
            >
              {label}
            </motion.span>
          </AnimatePresence>

          {/* Search and Ask sit in the pill, so they show whenever it does */}
          <AssistTriggers variant="icons" className="ml-auto shrink-0" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
