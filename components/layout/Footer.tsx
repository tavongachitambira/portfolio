"use client"

import { useState, type FormEvent } from "react"
import { Send } from "lucide-react"
import { motion } from "framer-motion"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useTurnstile } from "@/hooks/useTurnstile"
import { contactTurnstileAction, validateContact, type ContactErrors } from "@/lib/contact"
import { labelOf } from "@/lib/data/nav"
import { motionEase } from "@/lib/motion"
import { site } from "@/lib/site"

const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

export function Footer() {
  const [notice, setNotice] = useState("")
  const [errors, setErrors] = useState<ContactErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { attach: attachTurnstile, prepare: prepareTurnstile, getToken, reset: resetTurnstile, enabled: turnstileOn } =
    useTurnstile({ siteKey: turnstileSiteKey, action: contactTurnstileAction })

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Capture now: React sets event.currentTarget to null once the handler yields at its first await.
    const form = event.currentTarget
    const data = new FormData(form)
    // same rules as the API route, so what passes here passes there
    const checked = validateContact({
      name: data.get("name"),
      email: data.get("email"),
      message: data.get("message"),
    })
    if (!checked.ok) {
      setErrors(checked.errors)
      setNotice("")
      return
    }
    const { name, email, message } = checked.value
    const website = String(data.get("website") ?? "") // honeypot: people never see it

    setErrors({})
    setIsSubmitting(true)

    try {
      let turnstileToken = ""
      if (turnstileOn) {
        setNotice("Verifying…")
        turnstileToken = await getToken()
      }

      setNotice("Sending…")
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message, website, turnstileToken }),
      })

      if (response.ok) {
        form.reset()
        setNotice("Message sent. Thank you!")
        return
      }

      // Problems the visitor can act on stay on the page. Anything else falls through to email.
      const result = await response.json().catch(() => null)
      if (response.status === 400 && result?.fields) {
        setErrors(result.fields)
        setNotice("")
        return
      }
      if (response.status === 429) {
        setNotice("Too many messages. Please try again in a few minutes.")
        return
      }
      if (response.status === 403) {
        setNotice("Verification failed. Reload the page and try again.")
        return
      }
      throw new Error(`Contact API responded ${response.status}`)
    } catch (error) {
      console.error("Contact form error:", error)
      const subject = encodeURIComponent(`Portfolio message from ${name}`)
      const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`)
      setNotice("Couldn't send. Opening your email app instead.")
      window.location.href = `mailto:${site.email}?subject=${subject}&body=${body}`
    } finally {
      setIsSubmitting(false)
      if (turnstileOn) resetTurnstile() // tokens are single-use
    }
  }

  /* The last screen of the home page and the fifth nav section ("Get in touch", lib/data/nav.ts): built like every
     other section (components/home/Section): `.screen-fx` fades in and out with the scroll, the heading row is at the
     top of the screen at the same height as theirs (screen readers only on a phone, where the pill names it), the card
     is centred in the space under it, and the small print sits at the bottom.
     Was: a footer at the end of the long column, with `scroll-mt-[68px] pt-4 lg:scroll-mt-5`, then a `.screen` whose
     end padding `lg:pb-(--row-bottom)` lost to an unlayered `.screen` rule. The end padding is now the screen's own
     variable (--screen-pb, app/globals.css), so on desktop the last row ends on the social row's line in the aside.
     The line is never closer to the bottom edge than the screen's top padding: on a short window the aside's rows
     sit at (or past) the bottom, --row-bottom goes to 0 or negative, and a negative value inside the padding shorthand
     made the whole declaration invalid, so the screen lost its top padding too (the heading sat flush with the top). */
  return (
    <motion.footer
      id="connect"
      aria-labelledby="connect-title"
      // Opacity only: a transform on the screen itself would move its box, and the pager and the nav measure those
      // (was `y: 16` too, which put the screen 16px low until it had been seen: the last page change ended with a jump).
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, ease: motionEase }}
      className="screen lg:[--screen-pb:max(var(--screen-pt),var(--row-bottom))]"
    >
      <div className="screen-fx flex flex-1 flex-col">
      <div className="flex items-center gap-4 lg:mb-6 max-lg:sr-only">
        <h2 id="connect-title" className="text-xs font-bold tracking-[0.2em] text-primary uppercase">
          {labelOf("connect")}
        </h2>
        <span aria-hidden className="h-px flex-1 bg-border" />
      </div>

      <div className="flex flex-1 flex-col justify-center">
      <section aria-labelledby="connect-card-title" className="clay clay-md p-6 sm:p-8 short:p-5">
        <div className="grid gap-8 max-lg:short:gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
          <div>
            <p className="font-mono text-[11px] font-bold tracking-[0.16em] text-primary uppercase">Open to conversation</p>
            <h3 id="connect-card-title" className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Let&apos;s connect.</h3>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground max-lg:short:hidden">
              Have a product, an idea, or a problem worth solving? Leave a note and I&apos;ll get back to you.
            </p>
          </div>

          <form
            noValidate
            onSubmit={submit}
            onFocusCapture={prepareTurnstile}
            className="grid gap-4 max-lg:short:gap-2"
            aria-describedby="connect-note"
          >
            <div className="grid gap-4 max-lg:short:gap-2">
              <div className="grid gap-2 max-lg:short:gap-1">
                <Label htmlFor="contact-name">Name</Label>
                <Input id="contact-name" name="name" autoComplete="name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "contact-name-error" : undefined} onChange={() => setErrors((prev) => ({ ...prev, name: undefined }))} />
                {errors.name && <p id="contact-name-error" className="text-xs text-destructive">{errors.name}</p>}
              </div>
              <div className="grid gap-2 max-lg:short:gap-1">
                <Label htmlFor="contact-email">Email</Label>
                <Input id="contact-email" name="email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "contact-email-error" : undefined} onChange={() => setErrors((prev) => ({ ...prev, email: undefined }))} />
                {errors.email && <p id="contact-email-error" className="text-xs text-destructive">{errors.email}</p>}
              </div>
            </div>
            <div className="grid gap-2 max-lg:short:gap-1">
              <Label htmlFor="contact-message">What&apos;s on your mind?</Label>
              <Textarea id="contact-message" name="message" rows={4} maxLength={1000} className="max-lg:short:h-20 max-lg:short:min-h-20" aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "contact-message-error" : undefined} onChange={() => setErrors((prev) => ({ ...prev, message: undefined }))} />
              {errors.message && <p id="contact-message-error" className="text-xs text-destructive">{errors.message}</p>}
            </div>
            {/* honeypot: off-screen and out of the tab order, so only bots fill it in */}
            <div aria-hidden className="pointer-events-none absolute -left-[9999px] size-px overflow-hidden opacity-0">
              <label htmlFor="contact-website">Website</label>
              <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>
            {/* Turnstile mounts here; it stays invisible unless Cloudflare needs a click */}
            <div ref={attachTurnstile} />
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Sending..." : "Send message"}
                <Send aria-hidden="true" />
              </Button>
              {/* status only: stays empty (but mounted, so screen readers hear updates) until there is something to say */}
              <p id="connect-note" className="text-xs text-muted-foreground" aria-live="polite">
                {notice}
              </p>
            </div>
          </form>
        </div>
      </section>
      </div>

      {/* Was: className="flex flex-col gap-3 pt-8 text-xs text-muted-foreground lg:flex-row lg:items-center lg:justify-between"
          On desktop this row is as tall as the social chips in the left aside (--ctl) with its text centred
          in it, so at the end of the scroll it sits on the same line as that row (the scroller's end padding
          is --row-bottom, measured from it). mt-8 replaces pt-8 so the minimum height is the row itself. */}
      <div className="mt-8 short:mt-4 flex flex-col gap-3 max-lg:short:gap-1 text-xs text-muted-foreground lg:min-h-(--ctl) lg:flex-row lg:items-center lg:justify-between">
        <p className="order-2 text-[11px] tracking-wide text-muted-foreground/70 lg:order-1">© 2026
        <span className="font-semibold pl-1">Tavonga Chitambira</span>
        . All rights reserved.</p>
        <p className="order-1 lg:order-2">
          <a href="https://github.com/cypherx72/portfolio" target="_blank" rel="noopener noreferrer" className="transition-colors font-medium tracking-wide text-[11px] hover:text-primary">View Source</a>
        </p>
      </div>
      </div>
    </motion.footer>
  )
}