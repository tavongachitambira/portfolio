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
import { useIsMobile } from "@/hooks/useIsMobile"
import { useNavProgress } from "@/hooks/useNavProgress"
import { useRowAlign } from "@/hooks/useRowAlign"
import { useScreenPager } from "@/hooks/useScreenPager"
import { labelOf, sectionIds } from "@/lib/data/nav"
import { previewPosts } from "@/lib/data/writing"
import { scrollToSection } from "@/lib/scroll"

export default function Home() {
  const isMobile = useIsMobile()
  const mainRef = useRef<HTMLElement>(null)
  const leftRef = useRef<HTMLElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const forwardFrom = useMemo(() => [leftRef, barRef], [])

  // the section on screen (the pill on a phone, the lit number in the left nav) and, on desktop, how far the page has
  // scrolled through them, written into the nav as --nav-p (the dots and lines of the numbered nav follow it)
  // Was: useActiveSection(sectionIds, rightRef, isMobile), which only knew the active one.
  const activeSection = useNavProgress(mainRef, rightRef, navRef, sectionIds, isMobile)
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
    // looked up inside this page: another page we have left stays mounted but hidden and can have the same id
    const el = mainRef.current?.querySelector<HTMLElement>(`#${CSS.escape(href.slice(1))}`)
    if (!el) return
    // One eased scroll for every way of changing screen (lib/scroll.ts): the column on desktop, the browser's own
    // smooth scroll on a phone (where the page scrolls and snaps).
    // Was: el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }).
    scrollToSection(el)
  }

  return (
    <>
      <InitialLoader />
      {/* `landing` (globals.css) holds the desktop strip/bar variables that useRowAlign feeds */}
      <main ref={mainRef} className="landing flex flex-col lg:h-screen lg:flex-row lg:overflow-hidden">
        <Sidebar asideRef={leftRef} navRef={navRef} activeSection={activeSection} onNavigate={handleNavClick} />

        {/* Right column. Desktop: [top bar] + [scroller], stacked, so the scroller starts under the bar.
            Was: <div className="relative lg:h-screen lg:w-2/3 lg:overflow-hidden xl:w-3/5"> */}
        <div className="relative lg:flex lg:h-screen lg:w-2/3 lg:flex-col lg:overflow-hidden xl:w-3/5">
          <MobileNav isMobile={isMobile} activeSection={activeSection} />

          {/* Desktop top bar: Search + Ask, as wide as the text column (the paddings below are the
              scroller's plus the content's: lg 24+24, xl 40+24 left and 48+24 right; --sb-w adds the
              scrollbar). Its height is --strip: the gap above it, which lines it up with "Hi, my name is",
              plus the bar. It floats over the top of the column and never moves or hides: the scroller starts
              under the strip (lg:mt-(--strip) below), so nothing ever scrolls behind it. pointer-events-none
              lets the gaps around the bar scroll the column; the bar switches them back on. On a phone the same
              two buttons sit in MobileNav's pill, which is always on screen.
              Was: it slid away while the column scrolled down (hooks/useAutoHide, data-hidden). */}
          <div
            ref={barRef}
            className="pointer-events-none absolute inset-x-0 top-0 z-30 hidden lg:block lg:h-(--strip) lg:pt-(--bar-y) lg:pr-[calc(3rem+var(--sb-w))] lg:pl-12 xl:pr-[calc(4.5rem+var(--sb-w))] xl:pl-16"
          >
            <AssistTriggers variant="topbar" className="pointer-events-auto" />
          </div>

          {/* The scroller. Desktop: it fills the column under the top bar's strip and scrolls (overflow-y-auto);
              the pager (hooks/useScreenPager) moves it one screen at a time. Phones: the page scrolls, not this box
              (overflow-x-clip, not hidden/auto, so it does not become a scroll container; flow-root keeps the block
              formatting context that overflow used to give it). */}
          <div
            ref={rightRef}
            // tabIndex -1: a click anywhere in the column focuses it, so the keyboard (arrows, PageDown, Space,
            // Home/End) scrolls it; the pager then finishes those moves on a screen (hooks/useScreenPager)
            tabIndex={-1}
            className="scrollbar-clay snap-column relative outline-none w-full max-lg:flow-root max-lg:overflow-x-clip lg:mt-(--strip) lg:min-h-0 lg:flex-1 lg:overflow-x-hidden lg:overflow-y-auto lg:pr-6 lg:pl-6 xl:pr-12 xl:pl-10"
          >
            {/* The page is a stack of screens: the hero, then one per section (lib/data/nav.ts). Each is as tall as the
                visible column and a stop for the pager (desktop) or scroll-snap (phone) (`.snap-column` / `.screen`,
                app/globals.css), so you scroll from one to the next and never see two at once. The hero powers itself
                up when it comes into view (components/hero/pipeline). */}
            <PipelineStage />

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
