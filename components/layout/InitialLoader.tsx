"use client"

import { useEffect, useState } from "react"
import { motion, useReducedMotion } from "framer-motion"

import { markReady } from "@/lib/ready"
import { site } from "@/lib/site"

const MIN_MS = 1800 // minimum on-screen time so the sequence is always readable
const FILL_MS = 450 // short settle before the exit
const EXIT_S = 0.9
const EASE = [0.76, 0, 0.24, 1] as const

type Phase = "loading" | "exit" | "done"

// Keep the loader out of client-side route changes, but replay it on full reloads.
let hasCompletedInitialLoad = false

/* First-visit preloader. */
export function InitialLoader() {
  const [phase, setPhase] = useState<Phase>(() => (hasCompletedInitialLoad ? "done" : "loading"))
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (hasCompletedInitialLoad) {
      markReady()
      return
    }

    let minElapsed = false
    let ready = false
    const timers: number[] = []
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms))

    const finish = () => {
      if (!minElapsed || !ready) return
      hasCompletedInitialLoad = true
      // Start the hero's power-up before the loader fades away.
      later(() => {
        markReady()
        setPhase(reduceMotion ? "done" : "exit")
      }, FILL_MS + 250)
      later(() => setPhase("done"), FILL_MS + 250 + (reduceMotion ? 0 : EXIT_S * 1000 + 150))
    }

    const onLoad = () =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          ready = true
          finish()
        }),
      )

    later(() => {
      minElapsed = true
      finish()
    }, MIN_MS)

    if (document.readyState === "complete") onLoad()
    else window.addEventListener("load", onLoad, { once: true })

    return () => {
      timers.forEach((t) => clearTimeout(t))
      window.removeEventListener("load", onLoad)
    }
  }, [reduceMotion])

  useEffect(() => {
    if (phase === "done") return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [phase])

  if (phase === "done") return null

  const exiting = phase === "exit"

  return (
    <motion.div
      data-initial-loader
      role="status"
      aria-busy="true"
      aria-label={`Loading profile for ${site.name}`}
      className="bg-background fixed inset-0 z-100 w-screen overflow-hidden"
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: reduceMotion ? 0 : EXIT_S, ease: EASE }}
    >
      {/* soft glow behind the orb */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--primary)_9%,transparent),transparent_65%)]"
      />

      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
        <video
          aria-hidden
          autoPlay={!reduceMotion}
          loop
          muted
          playsInline
          preload="auto"
          className="pointer-events-none w-[min(160vw,88rem,128vh)] brightness-150 contrast-125 mix-blend-screen"
        >
          <source src="/preloader.mp4" type="video/mp4" />
        </video>
      </div>
      <p className="pointer-events-none absolute inset-x-0 bottom-[12%] text-center font-mono text-sm font-semibold tracking-[0.24em] text-foreground/75 uppercase">
        Loading profile
        <span aria-hidden className="loader-ellipsis">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </p>
    </motion.div>
  )
}
