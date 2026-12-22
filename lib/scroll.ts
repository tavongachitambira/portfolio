/* Eased scrolling for the home page's screens (desktop: the right column is the scroller).

   Why not `scrollTo({ behavior: "smooth" })`: how long it takes and how it eases is up to the browser (a screen's worth
   in 300 to 500ms in one engine, something else in the next), and nothing else on the page can follow it. Here a page
   change is one rAF tween with one easing curve and a length that grows with the distance, so every way of moving
   between screens (the wheel, the keyboard, the nav, the palette) feels the same, and the code that needs to know that
   a page change is under way (the pager ignores the wheel meanwhile) can ask.

   Phones do not use this: the page scrolls there under native scroll-snap, which re-snaps every programmatic scroll
   position to the nearest stop, so a tween would jump between stops instead of gliding. `scrollToSection` hands those
   to the browser's own smooth scroll. */

const frames = new WeakMap<HTMLElement, number>()

/** Slow in, long and gentle out: a page change eases off at the end rather than stopping. */
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** How long a move of `distance` px takes, ms: about 0.8s for one screen, never under 0.7s or over 1.15s. */
export const scrollDuration = (distance: number) => Math.min(Math.max(560 + Math.abs(distance) * 0.32, 700), 1150)

/** Is a tween running on this scroller? */
export const isTweening = (el: HTMLElement) => frames.has(el)

/** Stops a running tween where it is. */
export function cancelTween(el: HTMLElement) {
  const frame = frames.get(el)
  if (frame === undefined) return
  cancelAnimationFrame(frame)
  frames.delete(el)
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Scrolls `el` to `to` (px from its top) with the page-change easing. Moves at once with reduced motion. */
export function tweenScroll(el: HTMLElement, to: number, options: { duration?: number; onDone?: () => void } = {}) {
  cancelTween(el)
  const from = el.scrollTop
  const target = Math.max(0, Math.min(to, el.scrollHeight - el.clientHeight))
  const dist = target - from
  if (prefersReducedMotion() || Math.abs(dist) < 1) {
    el.scrollTop = target
    options.onDone?.()
    return
  }
  const duration = options.duration ?? scrollDuration(dist)
  let start = -1
  const step = (now: number) => {
    if (start < 0) start = now
    const t = Math.min((now - start) / duration, 1)
    el.scrollTop = from + dist * easeInOutCubic(t)
    if (t < 1) {
      frames.set(el, requestAnimationFrame(step))
    } else {
      frames.delete(el)
      options.onDone?.()
    }
  }
  frames.set(el, requestAnimationFrame(step))
}

/** Scrolls the home page so `section` is the screen in view: eased in the desktop column, the browser's own smooth
    scroll on a phone (where the page scrolls and snaps). */
export function scrollToSection(section: HTMLElement) {
  const col = section.closest<HTMLElement>(".snap-column")
  if (col && /auto|scroll/.test(getComputedStyle(col).overflowY)) {
    const top = section.getBoundingClientRect().top - col.getBoundingClientRect().top + col.scrollTop
    tweenScroll(col, top)
    return
  }
  section.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" })
}
