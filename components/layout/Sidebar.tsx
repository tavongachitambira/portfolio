"use client"

import Link from "next/link"
import { useState, type CSSProperties, type Ref } from "react"
import { motion } from "framer-motion"
import { Check, Copy, Download } from "lucide-react"

import { Button } from "@/components/ui/button"
import { RotatingText } from "@/components/ui/rotating-text"
import { TypedText } from "@/components/ui/typed-text"
import { fadeIn, fadeUp } from "@/lib/motion"
import { navLinks } from "@/lib/data/nav"
import { roles } from "@/lib/data/profile"
import { socials } from "@/lib/data/socials"
import { site } from "@/lib/site"
import { cn } from "@/lib/utils"

interface SidebarProps {
  asideRef: React.Ref<HTMLElement>
  /** the numbered nav: hooks/useNavProgress writes the scroll position into it (--nav-p) */
  navRef: Ref<HTMLElement>
  activeSection: string
  onNavigate: (e: React.MouseEvent<HTMLAnchorElement>, href: string) => void
}

const reveal = (i: number) =>
  ({ variants: fadeUp, initial: "hidden", animate: "visible", custom: i }) as const

export function Sidebar({ asideRef, navRef, activeSection, onNavigate }: SidebarProps) {
  const [emailCopied, setEmailCopied] = useState(false)

  const copyEmail = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(site.email)
      } else {
        const input = document.createElement("textarea")
        input.value = site.email
        input.setAttribute("readonly", "")
        input.style.position = "fixed"
        input.style.opacity = "0"
        document.body.appendChild(input)
        input.select()

        const copied = document.execCommand("copy")
        input.remove()

        if (!copied) throw new Error("Clipboard copy failed")
      }

      setEmailCopied(true)
      window.setTimeout(() => setEmailCopied(false), 1800)
    } catch {
      // Clipboard access is unavailable in some browser contexts.
      window.prompt("Copy email address:", site.email)
    }
  }

  return (
    <aside
      ref={asideRef}
      // On a phone the intro is the first screen of the page: a whole one (max-lg:min-h-svh) and the first scroll-snap
      // stop (max-lg:snap-start; see `.screen`). Its content is centred in it, under the section pill (max-lg:pt-[4.25rem], the same room as `.screen`), with
      // the socials straight under the buttons; the pill shows here too (components/layout/MobileNav).
      // Was: "flex w-full flex-col justify-between gap-10 px-6 py-10 max-lg:min-h-svh max-lg:snap-start ...": the intro at
      // the top and the socials at the bottom with a screen's worth of blank in between.
      // The space between the three blocks (lg:gap-[clamp(...)]) is 4.5rem on any window 686px tall or more, as it always was,
      // and gives way below that: the aside is about 520px of content plus two gaps (--aside-c is that content, plus the
      // 22px of margin the clamp leaves), so with the fifth nav link it overflowed a 640px-tall window and cut off the
      // socials. Between 1024 and 1279px wide the social row wraps onto a second line unless the window is short
      // (see the row below), which makes the content 640 instead of 542.
      // Was: lg:gap-18.
      className="flex w-full flex-col gap-10 px-6 max-lg:min-h-svh max-lg:snap-start max-lg:snap-always max-lg:justify-center max-lg:gap-8 max-lg:pt-[4.25rem] max-lg:pb-6 lg:sticky lg:top-0 lg:h-screen lg:w-1/3 lg:justify-center lg:[--aside-c:542px] lg:max-xl:[--aside-c:640px] lg:max-xl:short:[--aside-c:542px] lg:gap-[clamp(1rem,calc((100svh_-_var(--aside-c))_/_2),4.5rem)] lg:px-6 lg:py-4 xl:w-2/5 xl:px-12"
    >
      {/* Block 1: intro. data-row="first" / "last" are the anchors hooks/useRowAlign measures, so the
          right column's top bar lines up with "Hi, my name is" and its footer with the social row. */}
      <header data-row="first" className="flex flex-col gap-6 lg:gap-(--intro-gap)">
        <TypedText text="Hi, my name is" className="font-mono text-sm text-primary" />

        <motion.div {...reveal(1)}>
          <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl lg:text-hero">
            Tavonga
            <span className="block bg-linear-to-r from-primary to-glaze-rose bg-clip-text text-transparent">
              Chitambira
            </span>
          </h1>
          <RotatingText
            items={roles}
            className="mt-3 text-lg font-medium text-foreground/80 lg:text-role"
          />
        </motion.div>

        <motion.p
          {...reveal(2)}
          className="max-w-sm text-base font-medium leading-relaxed text-muted-foreground lg:text-lead"
        >
          I build GenAI products and the web platforms around them.
        </motion.p>

        <motion.div {...reveal(3)} className="flex flex-row flex-wrap gap-3">
          <Button asChild className="lg:h-(--ctl)">
            <Link href="/projects">Explore my work</Link>
          </Button>
          <Button asChild variant="secondary" className="lg:h-(--ctl)">
            <a href={site.resume} download>
              <Download aria-hidden="true" />
              Download résumé
            </a>
          </Button>
        </motion.div>
      </header>

      {/* Block 2: the numbered nav, which is also the page's scroll indicator. Every number has a dot and a line down to
          the next one; hooks/useNavProgress writes how far the page has scrolled into --nav-p on this element, and the
          dots and lines fill to match (`.nav-track` in app/globals.css). Where you are is the lit number.
          Was: a marker (layoutId) that jumped to the active link, plus four dots at the right edge of the hero. */}
      <nav
        ref={navRef}
        className="nav-track hidden flex-col items-start lg:flex"
        aria-label="Sections"
      >
        {navLinks.map((link, i) => {
          const isActive = activeSection === link.id
          return (
            <motion.div key={link.id} {...reveal(i + 4)}>
              <Link
                href={`#${link.id}`}
                onClick={(e) => onNavigate(e, `#${link.id}`)}
                aria-current={isActive ? "location" : undefined}
                style={{ "--i": i } as CSSProperties}
                className={cn(
                  "group relative grid grid-cols-[1.75rem_auto] items-center gap-3 py-(--nav-pad) pl-5 text-left font-mono text-[11px] font-bold tracking-[0.12em] uppercase transition-colors duration-300",
                  isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {i < navLinks.length - 1 && <span aria-hidden className="nav-seg" />}
                <span aria-hidden className="nav-dot" />
                <span
                  className={cn(
                    "text-[10px] tabular-nums transition-colors",
                    isActive
                      ? "text-primary"
                      : "text-muted-foreground/60 group-hover:text-primary",
                  )}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>{link.label}</span>
              </Link>
            </motion.div>
          )
        })}
      </nav>

      {/* Block 3: socials */}
      <motion.ul
        data-row="last"
        variants={fadeIn}
        initial="hidden"
        animate="visible"
        className="flex flex-wrap items-center gap-x-4 gap-y-3 lg:max-xl:gap-x-5 lg:max-xl:short:gap-x-3"
      >
        {socials
          .filter(({ label }) => label !== "Gmail")
          .map(({ label, href, icon: Icon }, i) => (
            <motion.li
              key={label}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.35 + i * 0.05, duration: 0.25 }}
              className="group relative"
            >
              <motion.a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                whileHover={{ y: -3 }}
                whileFocus={{ y: -3 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className="clay clay-sm clay-press flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-primary lg:size-(--ctl)"
              >
                <Icon className="size-5" />
              </motion.a>
              <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[10px] font-semibold text-background opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                {label}
              </span>
            </motion.li>
          ))}
        <motion.li
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.45, duration: 0.25 }}
        >
          <motion.button
            type="button"
            onClick={copyEmail}
            aria-label={emailCopied ? "Email address copied" : "Copy email address"}
            whileHover={{ y: -3 }}
            whileFocus={{ y: -3 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
            className="clay clay-sm clay-press flex h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold text-muted-foreground hover:text-primary lg:h-(--ctl)"
          >
            {emailCopied ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            {emailCopied ? "Copied" : "Copy email"}
          </motion.button>
        </motion.li>
      </motion.ul>
    </aside>
  )
}