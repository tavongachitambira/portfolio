/* The home page's sections, in order. Each one is a screen of its own (see `.screen` in app/globals.css), so this
   list is also the order you scroll through. "connect" is the contact form; its id stays `connect` because the
   palette, the Ask corpus and `/#connect` links already point there. */
export const navLinks = [
  { id: "profile", label: "Who's behind the code" },
  { id: "projects", label: "Projects" },
  { id: "writing", label: "Writing" },
  { id: "skills", label: "Skills" },
  { id: "connect", label: "Get in touch" },
] as const

export type SectionId = (typeof navLinks)[number]["id"]

export const sectionIds = navLinks.map((l) => l.id)

export const labelOf = (id: SectionId) => navLinks.find((l) => l.id === id)!.label
