import { DURATION_MS } from "@/lib/pipeline"
import { onReady } from "@/lib/ready"

/* Plays the power-up by itself. Nothing here follows the scroll: the hero is one screen of the page like any other, and
   the picture starts when it comes into view (and the loader has lifted), runs for DURATION_MS, and then goes on
   flowing (the light streaks, the slow gears) for as long as it stays on screen.

   When the hero has been scrolled right out of view the picture resets to the dormant state, so it plays again the next
   time the visitor comes back to it. With reduced motion there is nothing to play: the finished picture, still.
   Nothing here runs React: it only calls `draw` (components/hero/pipeline/controller.ts). */

/** How much of the stage must be in view before the power-up starts (or carries on). */
const ENTER = 0.35
/** Under this much in view the stage counts as scrolled away. Not "exactly 0": a screen scrolled up until its bottom
    edge meets the scroller's top edge (which is where every page change ends) is still `isIntersecting` with a ratio of
    exactly 0, and that is no threshold crossing, so the observer never reports it: the picture stayed lit and did not
    play again on return. A threshold just above 0 is crossed on the way there, and its entry carries the real ratio. */
const AWAY = 0.02

export function trackStage(stage: HTMLElement, draw: (p: number, ms: number, motion: boolean) => void): () => void {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")

  let ready = false
  let inView = false
  /** Milliseconds the picture has been running. Back to 0 when the stage has been scrolled away. */
  let ms = 0
  let frame = 0
  let stamp = 0

  const running = () => !reduce.matches && ready && inView

  function paint() {
    if (reduce.matches) draw(1, 0, false)
    else draw(Math.min(ms / DURATION_MS, 1), ms, true)
  }

  function tick(now: number) {
    frame = 0
    // a long gap (the tab was in the background) must not throw the picture ahead; a slow device (few frames per
    // second) must still play it in about the same time, so the cap is far above one frame
    const dt = stamp ? Math.min(now - stamp, 250) : 16
    stamp = now
    if (running()) ms += dt
    paint()
    if (running()) frame = requestAnimationFrame(tick)
    else stamp = 0
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(tick)
  }

  paint()

  const stopWaiting = onReady(() => {
    ready = true
    if (running()) request()
  })

  const observer = new IntersectionObserver(
    (entries) => {
      const last = entries[entries.length - 1]
      if (!last) return
      inView = last.intersectionRatio >= ENTER
      if (last.intersectionRatio < AWAY && ms > 0) {
        // scrolled right away: the next visit starts from the dormant picture
        ms = 0
        stamp = 0
        paint()
      }
      if (running()) request()
    },
    { threshold: [0, AWAY, ENTER] },
  )
  observer.observe(stage)

  const onMotionChange = () => {
    paint()
    if (running()) request()
  }
  reduce.addEventListener("change", onMotionChange)

  return () => {
    cancelAnimationFrame(frame)
    stopWaiting()
    observer.disconnect()
    reduce.removeEventListener("change", onMotionChange)
  }
}
