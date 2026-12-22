import { useEffect, type RefObject } from "react"

import { settleTarget, wheelMove, type Screen } from "@/lib/pager"
import { isTweening, tweenScroll } from "@/lib/scroll"

/* Moves the desktop home page from one screen to the next (rules and the reasoning: lib/pager.ts; the easing: lib/scroll.ts).

   - Wheel over the column, over the left aside or over the top bar: inside a screen the page scrolls as it always
     did (natively over the column; the aside and the bar forward their wheel to it). At the end of a screen, one
     wheel *gesture* moves exactly one screen: a run of events less than GESTURE_GAP apart is one gesture, so the
     tail of a trackpad swipe cannot page twice, and nothing is read while the page is moving.
   - The keyboard does the same: arrows step, PageDown / PageUp / Space move a page, Home and End go to the ends.
   - Anything else that scrolls (scrollbar, find-in-page) is finished by `settleTarget` when the browser says the
     scroll has ended (`scrollend`; where that event does not exist, after SETTLE_MS without a scroll event): a scroll
     that stopped between two screens carries on in its own direction.
   - Navigation links and the palette go through `scrollToSection` (lib/scroll.ts), the same tween.

   Every page change is one tween (lib/scroll.ts), so the wheel, the keys and the nav all move the same way; while it
   runs, the wheel is swallowed and `scrollend` is ignored (a half-way scroll is not a stop to be finished).
   Was: native `scrollTo({ behavior: "smooth" })`, whose length and easing are the browser's, and no keyboard handling. */

/** Events closer together than this belong to one gesture. */
const GESTURE_GAP = 120
/** Without `scrollend`: a scroll counts as finished after this long without a scroll event. */
const SETTLE_MS = 250
/** What one arrow key press moves, px. */
const ARROW_STEP = 96
/** A step that stays inside a screen is quick: it is a nudge, not a page change. */
const NUDGE_MS = 260

/** Controls that use the keys themselves: the pager leaves them alone. */
const OWN_KEYS =
  "input, textarea, select, button, summary, [contenteditable=''], [contenteditable='true'], [role='dialog'], [role='menu'], [role='listbox'], [role='tablist'], [role='slider'], [role='combobox']"

export function useScreenPager(
  scrollerRef: RefObject<HTMLElement | null>,
  /** Places whose wheel should scroll the column too (the left aside, the top bar). */
  forwardFrom: readonly RefObject<HTMLElement | null>[],
  enabled: boolean,
) {
  useEffect(() => {
    const col = scrollerRef.current
    if (!enabled || !col) return
    const hasScrollEnd = "onscrollend" in window

    /** The screens, measured now (sizes change with the window and with the content). Positions are worked out from
        bounding boxes, so they do not depend on which element is the offset parent. */
    const measure = (): Screen[] => {
      const colTop = col.getBoundingClientRect().top
      const visible = col.clientHeight
      return Array.from(col.querySelectorAll<HTMLElement>(".screen"))
        .filter((el) => el.offsetParent !== null)
        .map((el) => {
          const r = el.getBoundingClientRect()
          // a screen's box is not transformed (the fade is on a child), so this is its layout position
          const top = Math.round(r.top - colTop + col.scrollTop)
          return { top, bottom: top + Math.max(0, Math.round(r.height) - visible) }
        })
    }

    let lastWheel = -Infinity
    let touching = false
    let dragging = false
    let lastY = col.scrollTop
    let direction: -1 | 0 | 1 = 0
    let timer = 0

    const go = (to: number, duration?: number) =>
      tweenScroll(col, to, {
        duration,
        onDone: () => {
          lastY = col.scrollTop
          direction = 0
        },
      })

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return // pinch-zoom
      const fromColumn = e.currentTarget === col
      // a form field or a dialog scrolls itself
      if (e.target instanceof Element && e.target.closest("textarea, [role='dialog']")) return

      const now = performance.now()
      const fresh = now - lastWheel > GESTURE_GAP
      lastWheel = now
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * col.clientHeight : e.deltaY

      if (isTweening(col)) {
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

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      // another page is showing (this one stays mounted but hidden), or the column is not on screen
      if (col.offsetParent === null) return
      if (e.target instanceof Element && e.target.closest(OWN_KEYS)) return
      if (document.querySelector("[role='dialog']")) return

      const page = col.clientHeight * 0.9
      let step: number | null = null
      let edge: "first" | "last" | null = null
      switch (e.key) {
        case "ArrowDown":
          step = ARROW_STEP
          break
        case "ArrowUp":
          step = -ARROW_STEP
          break
        case "PageDown":
          step = page
          break
        case "PageUp":
          step = -page
          break
        case " ":
          step = e.shiftKey ? -page : page
          break
        case "Home":
          edge = "first"
          break
        case "End":
          edge = "last"
          break
        default:
          return
      }
      e.preventDefault()
      if (isTweening(col)) return
      const screens = measure()
      if (!screens.length) return
      if (edge) {
        go(edge === "first" ? screens[0].top : screens[screens.length - 1].bottom)
        return
      }
      const move = wheelMove(col.scrollTop, step ?? 0, screens)
      if (move.type === "free") go(col.scrollTop + (step ?? 0), NUDGE_MS)
      else if (move.type === "clamp") go(move.to, NUDGE_MS)
      else if (move.type === "page") go(move.to)
    }

    const settle = () => {
      if (isTweening(col)) return // a page change under way is not a stop
      const now = performance.now()
      // a wheel gesture is still coming in: look again once it has gone quiet
      if (now - lastWheel < GESTURE_GAP * 2) {
        timer = window.setTimeout(settle, GESTURE_GAP)
        return
      }
      if (touching || dragging) return // the release looks again
      const to = settleTarget(col.scrollTop, direction, measure())
      direction = 0
      if (to !== null) go(to)
    }

    const onScroll = () => {
      const y = col.scrollTop
      if (y !== lastY) direction = y > lastY ? 1 : -1
      lastY = y
      // with `scrollend` that event decides; the timer is only for browsers without it
      if (!hasScrollEnd && !isTweening(col)) {
        window.clearTimeout(timer)
        timer = window.setTimeout(settle, SETTLE_MS)
      }
    }
    const onScrollEnd = () => {
      window.clearTimeout(timer)
      settle()
    }
    // a resize can leave the page between two screens
    const onResize = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(settle, SETTLE_MS)
    }
    const looksAgain = () => {
      if (!hasScrollEnd) {
        window.clearTimeout(timer)
        timer = window.setTimeout(settle, SETTLE_MS)
      }
    }
    const onTouchStart = () => {
      touching = true
    }
    const onTouchEnd = () => {
      touching = false
      looksAgain()
    }
    // grabbing the scrollbar: the thumb follows the pointer, and the move is finished once it is let go
    const onPointerDown = (e: PointerEvent) => {
      if (e.target === col && e.clientX > col.getBoundingClientRect().left + col.clientWidth) dragging = true
    }
    const onPointerUp = () => {
      if (!dragging) return
      dragging = false
      looksAgain()
    }

    const sources = [col, ...forwardFrom.map((r) => r.current).filter((el): el is HTMLElement => el !== null)]
    for (const el of sources) el.addEventListener("wheel", onWheel, { passive: false })
    col.addEventListener("scroll", onScroll, { passive: true })
    col.addEventListener("scrollend", onScrollEnd, { passive: true })
    col.addEventListener("touchstart", onTouchStart, { passive: true })
    col.addEventListener("touchend", onTouchEnd, { passive: true })
    col.addEventListener("touchcancel", onTouchEnd, { passive: true })
    col.addEventListener("pointerdown", onPointerDown, { passive: true })
    window.addEventListener("pointerup", onPointerUp, { passive: true })
    window.addEventListener("pointercancel", onPointerUp, { passive: true })
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("resize", onResize)

    return () => {
      window.clearTimeout(timer)
      for (const el of sources) el.removeEventListener("wheel", onWheel)
      col.removeEventListener("scroll", onScroll)
      col.removeEventListener("scrollend", onScrollEnd)
      col.removeEventListener("touchstart", onTouchStart)
      col.removeEventListener("touchend", onTouchEnd)
      col.removeEventListener("touchcancel", onTouchEnd)
      col.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", onPointerUp)
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("resize", onResize)
    }
  }, [scrollerRef, forwardFrom, enabled])
}
