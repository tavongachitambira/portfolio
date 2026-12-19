import type { Hand } from "@/components/hero/pipeline/controller"
import { clamp01, easeToward, handOff, pinProgress } from "@/lib/pipeline"

/* Turns scrolling into p. The stage sits in a tall wrapper (`pin`) and is `position: sticky` inside it, so it holds
   still while the page scrolls past the wrapper's spare height. While it holds, the browser pushes it down inside the
   wrapper by exactly the distance scrolled, so p = (how far the stage has been pushed) / (wrapper - stage). Measuring
   the push, rather than working it out from scroll positions, does not depend on where an engine puts the sticky line
   (the column's padding box or its content box).

   p follows that number with a short ease, so a notched mouse wheel does not make the picture step; the dot rail
   follows the raw number, so it stays glued to the scroll. The arrows do not follow the scroll at all: while the
   stage is on screen and a pipe is lit they drift with time (`flow`), so they move evenly however the wheel does.
   Nothing here runs React: it only calls `draw`. */

/** Time constant of the ease, in ms: long enough to smooth wheel notches, short enough that the picture never trails the page. */
const SMOOTHING_MS = 80

/** The box `position: sticky` measures against: the nearest ancestor that scrolls or clips, or null for the page itself.
    On desktop that is the right column; on a phone the column does not clip (page.tsx), so the page scrolls. */
export function stickyScroller(el: HTMLElement): HTMLElement | null {
  for (let n = el.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(n)
    if (/auto|scroll|hidden|overlay/.test(overflowX + overflowY)) return n
  }
  return null
}

/** Below this p no pipe has started to fill (lib/pipeline.ts: the first one starts at 0.06), so there is nothing to flow. */
const FLOW_FROM = 0.06

export function trackPin(
  pin: HTMLElement,
  sticky: HTMLElement,
  draw: (p: number, hand: Hand, flowMs: number) => void,
): () => void {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")

  let scroller: HTMLElement | null = null
  let bound: HTMLElement | Window | null = null
  /** Where the stage's top edge rests while it is pinned, in viewport px: worked out from the layout, then corrected
      by looking at the stage while it really is stuck. Only the hand-off (the dots) needs it, never p. */
  let line = 0
  /** The spare height of the wrapper: how far the page scrolls while the stage is pinned. 0 with reduced motion. */
  let length = 0
  /** How far the visitor has scrolled the power-up. Runs on past `length` once the stage has been released. */
  let scrolled = 0
  let target = 0
  let current = 0
  let frame = 0
  let stamp = 0
  /** Milliseconds the arrows have flowed. Only runs while the stage is on screen. */
  let flow = 0
  let onScreen = true
  /** 0 to 1: the rail only shows once the stage is up near the top (on a phone the intro comes first). */
  let entered = 1

  // pages the visitor has navigated away from stay mounted but hidden; there is nothing to measure then
  const shown = () => pin.isConnected && pin.offsetParent !== null

  function bind(next: HTMLElement | null) {
    const want: HTMLElement | Window = next ?? window
    if (want === bound) return
    bound?.removeEventListener("scroll", onScroll)
    bound = want
    bound.addEventListener("scroll", onScroll, { passive: true })
  }

  function measure() {
    if (!shown()) return false
    scroller = stickyScroller(sticky)
    bind(scroller)
    length = pin.offsetHeight - sticky.offsetHeight
    // the sticky line: `top` below the scroller's content box (the page's own scroller has no padding)
    const edge = scroller
      ? scroller.getBoundingClientRect().top + scroller.clientTop + (parseFloat(getComputedStyle(scroller).paddingTop) || 0)
      : 0
    line = edge + (parseFloat(getComputedStyle(sticky).top) || 0)
    return true
  }

  function read() {
    const pinTop = pin.getBoundingClientRect().top
    const stageTop = sticky.getBoundingClientRect().top
    const pushed = stageTop - pinTop
    if (pushed > 1 && pushed < length - 1) line = stageTop // stuck right now: this is the line
    // past the end of the pin the stage is at the bottom of its wrapper and moves with the page
    scrolled = length > 0 && pushed >= length - 1 ? Math.max(length, line - pinTop) : Math.max(0, pushed)
    target = pinProgress(pushed, length)
    // hidden while the stage is still a good way down the page, in full once it is within 40% of a screen
    const vh = window.innerHeight
    entered = clamp01((vh * 0.6 - (pinTop - line)) / (vh * 0.2))
  }

  function paint() {
    draw(current, { rail: handOff(scrolled, length).rail * entered }, flow)
  }

  const flowing = () => !reduce.matches && onScreen && current > FLOW_FROM

  function tick(now: number) {
    frame = 0
    const dt = stamp ? now - stamp : 16
    stamp = now
    current = reduce.matches ? target : easeToward(current, target, dt, SMOOTHING_MS)
    // a long gap (the tab was in the background) must not throw the arrows ahead
    if (flowing()) flow += Math.min(dt, 64)
    paint()
    if (current !== target || flowing()) frame = requestAnimationFrame(tick)
    else stamp = 0
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(tick)
  }

  function onScroll() {
    if (!shown()) return
    read()
    request()
  }

  function onResize() {
    if (!measure()) return
    read()
    request()
  }

  // first frame: no easing from nothing, the picture starts wherever the page already is (a reload keeps its scroll)
  if (measure()) {
    read()
    current = target
    paint()
  }

  const observer = new ResizeObserver(onResize)
  observer.observe(pin)
  observer.observe(sticky)
  window.addEventListener("resize", onResize, { passive: true })

  // the flow only runs while the stage can be seen: off screen there is nothing to draw
  const visibility = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1]?.isIntersecting ?? true
    if (onScreen) request()
  })
  visibility.observe(sticky)

  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    visibility.disconnect()
    window.removeEventListener("resize", onResize)
    bound?.removeEventListener("scroll", onScroll)
    bound = null
  }
}
