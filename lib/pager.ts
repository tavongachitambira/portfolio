/* How the home page moves from one screen to the next (desktop). Pure functions, so the rules are unit-tested
   (tests/pager.test.ts); hooks/useScreenPager.ts measures the page, feeds them wheel events and scroll positions, and
   does the scrolling.

   The page is a stack of screens: the hero and one per section. A screen is described by the range of scroll
   positions at which it fills the view: `top` is where its first edge is aligned, `bottom` where its last edge is.
   For a block that fits the view they are the same number (one resting place); a block on a window too short for it
   is taller than the view, so it rests anywhere in between (the hero used to be one too, by the length of its
   power-up, before it began to play by itself). Inside that range the scroll is free. At either end, one more wheel
   gesture, or one key press, moves to the next or previous screen.

   Why not CSS scroll-snap on desktop: in Chromium a wheel notch smaller than half a screen snaps back to where it
   was, and the keyboard cannot leave an oversize screen at all. (Phones still use scroll-snap: touch
   flings carry far enough, see `.screen` in app/globals.css.) */

export interface Screen {
  /** Scroll position that aligns the screen's top edge with the top of the view. */
  top: number
  /** Scroll position that aligns its bottom edge with the bottom of the view (never less than `top`). */
  bottom: number
}

export type Move =
  /** The wheel keeps scrolling the page itself: the move stays inside the screen. */
  | { type: "free" }
  /** The move would run past the screen's edge: go to the edge and stop there. */
  | { type: "clamp"; to: number }
  /** The screen's edge is reached: go to the neighbouring screen. */
  | { type: "page"; to: number }
  /** Nowhere to go (above the first screen, below the last). */
  | { type: "none" }

/** Positions this close to an edge count as being on it. */
export const EDGE = 3

/** The screen the position is on, or the one above it when it sits in the gap between two screens. */
function locate(y: number, screens: readonly Screen[]): { index: number; between: boolean } {
  if (y < screens[0].top - EDGE) return { index: 0, between: false }
  for (let i = 0; i < screens.length; i++) {
    const s = screens[i]
    if (y <= s.bottom + EDGE) return { index: i, between: false }
    const next = screens[i + 1]
    if (next && y < next.top - EDGE) return { index: i, between: true }
  }
  return { index: screens.length - 1, between: false }
}

/** What a wheel movement of `dy` px (positive is down) does at scroll position `y`. */
export function wheelMove(y: number, dy: number, screens: readonly Screen[]): Move {
  if (!screens.length || dy === 0) return { type: "none" }
  const { index, between } = locate(y, screens)
  const here = screens[index]

  if (between) {
    // between two screens (a scrollbar drag, a keyboard step): a wheel finishes the trip in its own direction
    return dy > 0 ? { type: "page", to: screens[index + 1].top } : { type: "page", to: here.bottom }
  }
  if (dy > 0) {
    if (y + dy <= here.bottom) return { type: "free" }
    if (y < here.bottom - EDGE) return { type: "clamp", to: here.bottom }
    const next = screens[index + 1]
    return next ? { type: "page", to: next.top } : { type: "none" }
  }
  if (y + dy >= here.top) return { type: "free" }
  if (y > here.top + EDGE) return { type: "clamp", to: here.top }
  const prev = screens[index - 1]
  return prev ? { type: "page", to: prev.bottom } : { type: "none" }
}

/** Where a scroll that has come to rest should finish: null when it is already on a screen. `direction` is the way
    the last scroll was heading (1 down, -1 up, 0 unknown, which takes the nearer screen). */
export function settleTarget(y: number, direction: -1 | 0 | 1, screens: readonly Screen[]): number | null {
  if (!screens.length) return null
  const { index, between } = locate(y, screens)
  if (!between) return null
  const above = screens[index].bottom
  const below = screens[index + 1].top
  if (direction > 0) return below
  if (direction < 0) return above
  return y - above <= below - y ? above : below
}

/** Where the scroll position is, in nav units: 0 when the first nav section fills the view, 1 at the second, and so on
    (4 at the fifth); fractions in between, so the numbered nav can follow the scroll continuously. Above the first
    section (the hero) it runs from 0 down to -1 at `origin`, the scroll position of the page's first screen.
    `tops` are the scroll positions that align each nav section's top edge, in order. */
export function navProgress(y: number, tops: readonly number[], origin = 0): number {
  if (!tops.length) return 0
  if (y <= tops[0]) {
    const span = tops[0] - origin
    return span > 0 ? Math.max(-1, (y - tops[0]) / span) : 0
  }
  for (let i = 1; i < tops.length; i++) {
    if (y <= tops[i]) return i - 1 + (y - tops[i - 1]) / (tops[i] - tops[i - 1])
  }
  return tops.length - 1
}
