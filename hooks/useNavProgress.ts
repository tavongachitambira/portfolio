import { useEffect, useState, type RefObject } from "react"

import { navProgress } from "@/lib/pager"

/* Where the page is, for the numbered nav (components/layout/Sidebar) and the phone's section pill (MobileNav).

   Returns the id of the section that fills the middle of what is visible: the last one whose top has passed the middle
   line (above the first section, the hero, nothing is marked: ""). Every section is a screen of its own (`.screen`,
   app/globals.css), so that is simply the screen you are on, and it flips half way through a page change.
   On desktop it also writes the scroll position into the nav as `--nav-p`, in nav units (lib/pager.ts `navProgress`: 0
   with the first section in view, 1 at the second, ...), straight into the DOM, so scrolling never re-renders React; the
   dots and lines of the nav are CSS that reads it (`.nav-track`, app/globals.css).

   The sections are looked up inside `rootRef` (the page's <main>): a page that has been left stays mounted but hidden
   and can have the same ids. Their positions are measured once and again whenever something resizes, not on every
   scroll event.
   Was: hooks/useActiveSection, which asked `document.getElementById` for every section on every scroll event and only
   knew which one was active. */
export function useNavProgress(
  rootRef: RefObject<HTMLElement | null>,
  scrollerRef: RefObject<HTMLElement | null>,
  navRef: RefObject<HTMLElement | null>,
  ids: readonly string[],
  isMobile: boolean,
) {
  const [active, setActive] = useState("")

  useEffect(() => {
    const root = rootRef.current
    const scroller = isMobile ? null : scrollerRef.current
    if (!root || (!isMobile && !scroller)) return
    const nav = isMobile ? null : navRef.current
    const target: EventTarget = scroller ?? window

    const sections = ids.map((id) => root.querySelector<HTMLElement>(`#${CSS.escape(id)}`))
    let tops: number[] = []
    let view = 0

    const measure = () => {
      // the scroll position at which the scroller's own top edge would be 0 on the page: section.top - base = its scroll position
      const base = scroller ? scroller.getBoundingClientRect().top - scroller.scrollTop : -window.scrollY
      tops = sections.map((el) => (el ? Math.round(el.getBoundingClientRect().top - base) : Number.NaN))
      view = scroller ? scroller.clientHeight : window.innerHeight
    }

    const update = () => {
      if (view === 0 || tops.some(Number.isNaN)) return // hidden (another page is showing) or not all there yet
      const y = scroller ? scroller.scrollTop : window.scrollY
      let current = ""
      for (let i = 0; i < ids.length; i++) if (tops[i] <= y + view / 2) current = ids[i]
      setActive(current)
      nav?.style.setProperty("--nav-p", navProgress(y, tops, 0).toFixed(3))
    }

    const refresh = () => {
      measure()
      update()
    }

    refresh()
    target.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", refresh)
    // sizes change as content and fonts arrive and when the window resizes
    const observer = new ResizeObserver(refresh)
    observer.observe(root)
    if (scroller) observer.observe(scroller)
    root.querySelectorAll(".screen").forEach((el) => observer.observe(el))

    return () => {
      target.removeEventListener("scroll", update)
      window.removeEventListener("resize", refresh)
      observer.disconnect()
    }
  }, [rootRef, scrollerRef, navRef, ids, isMobile])

  return active
}
