import { useEffect, type RefObject } from "react"

import { settleTarget, wheelMove, type Screen } from "@/lib/pager"

/* Moves the desktop home page from one screen to the next (rules and the reasoning: lib/pager.ts).

   - Wheel over the column, over the left aside or over the top bar: inside a screen the page scrolls as it always
     did (natively over the column; the aside and the bar forward their wheel to it). At the end of a screen, one
     wheel *gesture* moves exactly one screen: a run of events less than GESTURE_GAP apart is one gesture, so the
     tail of a trackpad swipe cannot page twice, and nothing is read while the page is moving.
   - Anything else that scrolls (keyboard, scrollbar, touch, find-in-page) is finished by `settleTarget` when the
     browser says the scroll has ended (`scrollend`; where that event does not exist, after SETTLE_MS without a
     scroll event): a scroll that stopped between two screens carries on in its own direction. A timer alone is not
     enough: on a slow frame it fires in the middle of a long smooth scroll and hijacks it.
   - Navigation links and the palette call `scrollIntoView` on a section, which already lands on a screen.

   Was: useWheelForward, which only forwarded the aside's and the bar's wheel to the column. */

/** Events closer together than this belong to one gesture. */
const GESTURE_GAP = 120
/** Wheel input is ignored while a page change is under way: until `scrollend`, or this long where there is none
    (the smooth scroll takes about this long); it is also the longest the lock can last. */
const PAGE_LOCK = 700
const PAGE_LOCK_MAX = 1500
/** Without `scrollend`: a scroll counts as finished after this long without a scroll event. */
const SETTLE_MS = 250

export function useScreenPager(
  scrollerRef: RefObject<HTMLElement | null>,
  /** Places whose wheel should scroll the column too (the left aside, the top bar). */
  forwardFrom: readonly RefObject<HTMLElement | null>[],
  enabled: boolean,
) {
  useEffect(() => {
    const col = scrollerRef.current
    if (!enabled || !col) return

    const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const hasScrollEnd = "onscrollend" in window

    /** The screens, measured now (sizes change with the window and with the content). offsetTop is measured from
        the column's padding edge and ignores transforms, so a section that is still fading in reads the same.
        (The column has no top padding now, so `strip` is 0; it stays so the maths holds if it ever gets one.) */
    const measure = (): Screen[] => {
      const strip = parseFloat(getComputedStyle(col).paddingTop) || 0
      const visible = col.clientHeight - strip
      return Array.from(col.querySelectorAll<HTMLElement>(".sx-pin, .screen"))
        .filter((el) => el.offsetParent !== null)
        .map((el) => {
          const top = el.offsetTop - strip
          return { top, bottom: top + Math.max(0, el.offsetHeight - visible) }
        })
    }

    let lastWheel = -Infinity
    let lockUntil = 0
    let touching = false
    let lastY = col.scrollTop
    let direction: -1 | 0 | 1 = 0
    let timer = 0

    const go = (to: number) => {
      lockUntil = performance.now() + (hasScrollEnd ? PAGE_LOCK_MAX : PAGE_LOCK)
      col.scrollTo({ top: to, behavior: reduce() ? "auto" : "smooth" })
    }

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return // pinch-zoom
      const fromColumn = e.currentTarget === col
      // a form field or a dialog scrolls itself
      if (e.target instanceof Element && e.target.closest("textarea, [role='dialog']")) return

      const now = performance.now()
      const fresh = now - lastWheel > GESTURE_GAP
      lastWheel = now
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * col.clientHeight : e.deltaY

      if (now < lockUntil) {
        e.preventDefault()
        return
      }
      const move = wheelMove(col.scrollTop, dy, measure())
      switch (move.type) {
        case "free":
          // over the column the browser does it (smooth, with a trackpad's momentum); elsewhere we do it for it
          if (!fromColumn) {
            e.preventDefault()
            col.scrollBy({ top: dy, behavior: "instant" })
          }
          return
        case "clamp":
          e.preventDefault()
          col.scrollTo({ top: move.to, behavior: "instant" })
          return
        case "page":
          e.preventDefault()
          if (fresh && Math.abs(dy) >= 4) go(move.to)
          return
        case "none":
          if (!fromColumn) e.preventDefault()
      }
    }

    const settle = () => {
      const now = performance.now()
      // a wheel gesture is still coming in: look again once it has gone quiet
      if (now - lastWheel < GESTURE_GAP * 2) {
        timer = window.setTimeout(settle, GESTURE_GAP)
        return
      }
      if (touching) return // touchend looks again
      if (now < lockUntil && !hasScrollEnd) {
        timer = window.setTimeout(settle, SETTLE_MS)
        return
      }
      const to = settleTarget(col.scrollTop, direction, measure())
      direction = 0
      if (to !== null) go(to)
    }

    const onScroll = () => {
      const y = col.scrollTop
      if (y !== lastY) direction = y > lastY ? 1 : -1
      lastY = y
      // with `scrollend` that event decides; the timer is only for browsers without it
      if (!hasScrollEnd) {
        window.clearTimeout(timer)
        timer = window.setTimeout(settle, SETTLE_MS)
      }
    }
    const onScrollEnd = () => {
      // whatever was moving the page has finished: wheel input counts again, and a stop between screens is finished
      lockUntil = Math.min(lockUntil, performance.now())
      window.clearTimeout(timer)
      settle()
    }
    // a resize can leave the page between two screens
    const onResize = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(settle, SETTLE_MS)
    }
    const onTouchStart = () => {
      touching = true
    }
    const onTouchEnd = () => {
      touching = false
      if (!hasScrollEnd) {
        window.clearTimeout(timer)
        timer = window.setTimeout(settle, SETTLE_MS)
      }
    }

    const sources = [col, ...forwardFrom.map((r) => r.current).filter((el): el is HTMLElement => el !== null)]
    for (const el of sources) el.addEventListener("wheel", onWheel, { passive: false })
    col.addEventListener("scroll", onScroll, { passive: true })
    col.addEventListener("scrollend", onScrollEnd, { passive: true })
    col.addEventListener("touchstart", onTouchStart, { passive: true })
    col.addEventListener("touchend", onTouchEnd, { passive: true })
    col.addEventListener("touchcancel", onTouchEnd, { passive: true })
    window.addEventListener("resize", onResize)

    return () => {
      window.clearTimeout(timer)
      for (const el of sources) el.removeEventListener("wheel", onWheel)
      col.removeEventListener("scroll", onScroll)
      col.removeEventListener("scrollend", onScrollEnd)
      col.removeEventListener("touchstart", onTouchStart)
      col.removeEventListener("touchend", onTouchEnd)
      col.removeEventListener("touchcancel", onTouchEnd)
      window.removeEventListener("resize", onResize)
    }
  }, [scrollerRef, forwardFrom, enabled])
}
