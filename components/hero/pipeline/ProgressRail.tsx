import type { Ref } from "react"

import { pipelineStops } from "@/lib/data/pipeline"
import { activeStation, timeline } from "@/lib/pipeline"

/* The scroll dots: one per station, lit in turn while the hero is powered up. They sit at the left edge of the
   screen, in the aside (components/layout/Sidebar), not on the picture. The controller
   (components/hero/pipeline/controller.ts) drives them by data attribute: `data-pip` per dot, and the
   opacity of the rail itself, which fades out once the hero has been scrolled away.
   The markup is the p = 0 picture, like the rest of the hero. */
const START = timeline(0)

export function ProgressRail({ railRef }: { railRef?: Ref<HTMLDivElement> }) {
  return (
    <div ref={railRef} className="sx-rail" data-rail aria-hidden="true">
      {pipelineStops.map((stop, i) => (
        <span
          key={stop.id}
          className="sx-pip"
          data-pip={i}
          data-state={i === activeStation(START.lit) ? "on" : undefined}
        />
      ))}
    </div>
  )
}
