import { beforeEach, describe, expect, it, vi } from "vitest"

// the flag is module state, so every test gets a fresh copy of the module
async function fresh() {
  vi.resetModules()
  return import("@/lib/ready")
}

describe("site ready", () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it("is not ready until it is raised", async () => {
    const { siteReady, markReady } = await fresh()
    expect(siteReady()).toBe(false)
    markReady()
    expect(siteReady()).toBe(true)
  })

  it("tells everyone who is waiting, once", async () => {
    const { markReady, onReady } = await fresh()
    const a = vi.fn()
    const b = vi.fn()
    onReady(a)
    onReady(b)
    markReady()
    markReady()
    expect(a).toHaveBeenCalledTimes(1)
    expect(b).toHaveBeenCalledTimes(1)
  })

  it("calls at once when it is already ready", async () => {
    const { markReady, onReady } = await fresh()
    markReady()
    const fn = vi.fn()
    onReady(fn)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it("lets a waiter give up", async () => {
    const { markReady, onReady } = await fresh()
    const fn = vi.fn()
    const cancel = onReady(fn)
    cancel()
    markReady()
    expect(fn).not.toHaveBeenCalled()
  })
})
