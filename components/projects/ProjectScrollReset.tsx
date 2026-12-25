"use client"

import { useLayoutEffect } from "react"

export function ProjectScrollReset() {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" })
  }, [])

  return null
}
