"use client"

import { useEffect, useMemo, useRef } from "react"

import { AssistTriggers } from "@/components/assist/AssistTriggers"
// import { HeroStage } from "@/components/hero/hero-stage"
import { PipelineStage } from "@/components/hero/pipeline/PipelineStage"
import { Profile } from "@/components/home/Profile"
import { ProjectTabs } from "@/components/home/ProjectTabs"
import { Section } from "@/components/home/Section"
import { SkillsPreview } from "@/components/home/SkillsPreview"
import { WritingList } from "@/components/home/WritingList"
import { WritingCards } from "@/components/home/WritingCards"
import { Footer } from "@/components/layout/Footer"
import { InitialLoader } from "@/components/layout/InitialLoader"
import { MobileNav } from "@/components/layout/MobileNav"
import { Sidebar } from "@/components/layout/Sidebar"
import { useActiveSection } from "@/hooks/useActiveSection"
import { useIsMobile } from "@/hooks/useIsMobile"
import { useRowAlign } from "@/hooks/useRowAlign"
import { useScreenPager } from "@/hooks/useScreenPager"
import { labelOf, sectionIds } from "@/lib/data/nav"
import { previewPosts } from "@/lib/data/writing"

export default function Home() {
  const isMobile = useIsMobile()
  const mainRef = useRef<HTMLElement>(null)
  const leftRef = useRef<HTMLElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const forwardFrom = useMemo(() => [leftRef, barRef], [])
  // the hero's scroll dots: rendered in the Sidebar (left edge), driven by the hero
  const railRef = useRef<HTMLDivElement>(null)

  const activeSection = useActiveSection(sectionIds, rightRef, isMobile)
  // Desktop: the wheel over the left aside and over the top bar (which don't scroll) scrolls the column, and the
  // column moves one screen per wheel gesture at the end of each screen (lib/pager.ts).
  // Was: useWheelForward(leftRef, rightRef, ...) and useWheelForward(barRef, rightRef, ...), forwarding only.
  useScreenPager(rightRef, forwardFrom, !isMobile)
  // lines the top bar up with "Hi, my name is" and the footer's last row with the social row
  useRowAlign(mainRef, leftRef, rightRef, !isMobile)
  // Was: useAutoHide(rightRef, barRef, !isMobile), which slid the top bar away on the way down. It stays put now.

  // On a phone the page itself scrolls, so the snapping (one screen per section) is switched on for <html> while
  // this page is the one on screen (app/globals.css, `html[data-landing]`). Desktop snaps the column instead.
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute("data-landing", "")
    return () => root.removeAttribute("data-landing")
  }, [])

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault()
    const el = document.getElementById(href.slice(1))
    if (!el) return
    // Each section is a snap stop and the scroller (the column, or the page on a phone) has the right
    // scroll-padding for the top bar / the phone's pill, so the browser lands it exactly where scrolling would.
    // Was: scrollTo with `offsetTop - 20` (desktop) or `top - 48 - 20` (phone).
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
  }

  return (
    <>
      <InitialLoader />
      {/* `landing` (globals.css) holds the desktop strip/bar variables that useRowAlign feeds */}
      <main ref={mainRef} className="landing flex flex-col lg:h-screen lg:flex-row lg:overflow-hidden">
        <Sidebar asideRef={leftRef} railRef={railRef} activeSection={activeSection} onNavigate={handleNavClick} />

        {/* Right column. Desktop: [top bar] + [scroller], stacked, so the scroller starts under the bar.
            Was: <div className="relative lg:h-screen lg:w-2/3 lg:overflow-hidden xl:w-3/5"> */}
        <div className="relative lg:flex lg:h-screen lg:w-2/3 lg:flex-col lg:overflow-hidden xl:w-3/5">
          <MobileNav isMobile={isMobile} activeSection={activeSection} />

          {/* Desktop top bar: Search + Ask, as wide as the text column (the paddings below are the
              scroller's plus the content's: lg 24+24, xl 40+24 left and 48+24 right; --sb-w adds the
              scrollbar). Its height is --strip: the gap above it, which lines it up with "Hi, my name is",
              plus the bar. It floats over the scroller (absolute) and always stays where it is: every screen
              below it starts under the strip (scroll-padding-top, app/globals.css), so it never covers
              anything once the scroll has settled. pointer-events-none lets the gaps around the bar scroll
              the column; the bar switches them back on. On a phone the same two buttons sit in MobileNav's
              pill instead (shown from the first section on).
              Was: it slid away while the column scrolled down (hooks/useAutoHide, data-hidden), with
              "transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none" and
              "data-hidden:not-focus-within:-translate-y-[calc(100%+1.5rem)] data-hidden:not-focus-within:opacity-0".
              Was, an in-flow strip above the scroller that cut everything at its bottom edge:
              className="relative z-30 hidden shrink-0 lg:block lg:h-(--strip) lg:pt-(--bar-y) lg:pr-[calc(3rem+var(--sb-w))] lg:pl-12 xl:pr-[calc(4.5rem+var(--sb-w))] xl:pl-16" */}
          <div
            ref={barRef}
            className="pointer-events-none absolute inset-x-0 top-0 z-30 hidden lg:block lg:h-(--strip) lg:pt-(--bar-y) lg:pr-[calc(3rem+var(--sb-w))] lg:pl-12 xl:pr-[calc(4.5rem+var(--sb-w))] xl:pl-16"
          >
            <AssistTriggers variant="topbar" className="pointer-events-auto" />
          </div>

          {/* Was: <div ref={rightRef} className="scrollbar-clay w-full overflow-x-hidden overflow-y-auto pb-10 lg:h-screen lg:pr-6 lg:pb-8 lg:pl-6 xl:pr-12 xl:pb-12 xl:pl-10">
              Desktop: it fills the whole column (flex-1 instead of h-screen) and its top padding is the strip the
              bar floats in, so the first screen is [bar] + the blocks while content can scroll up behind the bar.
              The end padding moved to the content below (--row-bottom), so the hero slot can be exactly
              (column - strip) tall.
              Was, when the bar sat above it and it started under the bar (no top padding): "scrollbar-clay relative w-full overflow-x-hidden overflow-y-auto pb-10 lg:min-h-0 lg:flex-1 lg:pr-6 lg:pb-0 lg:pl-6 xl:pr-12 xl:pb-0 xl:pl-10" */}
          {/* Phones: this box must not scroll or hold overflow (overflow-x-clip, not hidden/auto), or the pinned hero
              (components/hero/pipeline, position: sticky) would stick to this box instead of the page and never pin.
              flow-root keeps the box's block formatting context, which overflow used to give it.
              Was: "scrollbar-clay relative w-full overflow-x-hidden overflow-y-auto pb-10 lg:min-h-0 lg:flex-1 lg:pt-(--strip) lg:pr-6 lg:pb-0 lg:pl-6 xl:pr-12 xl:pb-0 xl:pl-10" */}
          <div
            ref={rightRef}
            // tabIndex -1: a click anywhere in the column focuses it, so the keyboard (arrows, PageDown, Space,
            // Home/End) scrolls it; the pager then finishes those moves on a screen (hooks/useScreenPager)
            tabIndex={-1}
            className="scrollbar-clay snap-column relative outline-none w-full max-lg:flow-root max-lg:overflow-x-clip lg:mt-(--strip) lg:min-h-0 lg:flex-1 lg:overflow-x-hidden lg:overflow-y-auto lg:pr-6 lg:pl-6 xl:pr-12 xl:pl-10"
          >
            {/* The page is a stack of screens: the hero, then one per section (lib/data/nav.ts). Each is as tall as
                the visible column and a scroll-snap stop (`.snap-column` / `.screen`, app/globals.css), so you scroll
                from one to the next and never see two at once. The hero is the tall one: it holds still while the
                scroll powers the picture up, then the next screen takes over.
                The scroller starts *under* the top bar's strip (lg:mt-(--strip)) and is clipped there, so nothing of a
                neighbouring screen can show beside the bar once a scroll has settled.
                Was: "lg:pt-(--strip) ... pb-10 lg:pb-0 xl:pb-0", the scroller filling the column with the strip as its
                top padding so content passed behind the bar (the end padding moved to the contact screen), and the
                sections separated by `space-y-16 xl:space-y-24` in a long column. */}
            <PipelineStage railRef={railRef} />

            {/* Was: className="space-y-16 px-5 lg:px-6 lg:pb-(--row-bottom) xl:space-y-24 xl:px-6" */}
            <div className="px-5 lg:px-6 xl:px-6">
              <Section id="profile" title={labelOf("profile")}>
                <Profile />
              </Section>

              <Section
                id="projects"
                title={labelOf("projects")}
                more={{ href: "/projects", label: "View all projects" }}
              >
                <ProjectTabs />
                
              </Section>

              <Section
                id="writing"
                title={labelOf("writing")}
                more={previewPosts.length ? { href: "/writing", label: "View all writing" } : undefined}
              >
                {previewPosts.length ? <WritingCards posts={previewPosts} /> : <WritingList posts={previewPosts} />}
              </Section>

              <Section
                id="skills"
                title={labelOf("skills")}
                more={{ href: "/skills", label: "View skills & activity" }}
              >
                <SkillsPreview />
              </Section>

              <Footer />
            </div>
          </div>
        </div>
      </main>
    </>
  )
}
