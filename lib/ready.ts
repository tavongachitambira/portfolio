/* "The page is ready to be looked at": a one-way flag the loader raises when it starts to lift away (or at once when
   there is no loader to wait for), so things that should start playing when the visitor first sees the page (the hero's
   power-up) do not run behind the loader's curtain.

   Module state on purpose: the loader and the hero are separate components with nothing in common but this. It is
   never read during render (the server cannot know it); consumers subscribe from an effect. */

let ready = false
const listeners = new Set<() => void>()

export const siteReady = () => ready

/** Raises the flag. Safe to call more than once. */
export function markReady() {
  if (ready) return
  ready = true
  for (const fn of listeners) fn()
  listeners.clear()
}

/** Calls `fn` once the page is ready (at once if it already is). Returns a function that cancels the wait. */
export function onReady(fn: () => void): () => void {
  if (ready) {
    fn()
    return () => {}
  }
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
