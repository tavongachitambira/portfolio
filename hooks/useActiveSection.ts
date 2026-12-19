import { useEffect, useState, type RefObject } from "react";

/* Which section the nav should mark: the one that fills the middle of what is visible. Every section is a screen
   of its own (`.screen` in app/globals.css), so this is simply "the last one whose top has passed the middle
   line"; above the first section (the hero) nothing is marked.
   Was: the last heading above a line 64px (56px on a phone) from the top, which only made sense while sections
   ran into each other in one long column, and a special case for the footer. */
export function useActiveSection(
  ids: readonly string[],
  containerRef: RefObject<HTMLElement | null>,
  isMobile: boolean,
) {
  const [active, setActive] = useState("");

  useEffect(() => {
    const container = isMobile ? null : containerRef.current;
    const target: EventTarget = container ?? window;

    const onScroll = () => {
      const top = container ? container.getBoundingClientRect().top : 0;
      const height = container ? container.clientHeight : window.innerHeight;
      const line = height / 2;
      let current = "";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top - top <= line) current = id;
      }
      setActive(current);
    };

    onScroll();
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => target.removeEventListener("scroll", onScroll);
  }, [ids, containerRef, isMobile]);

  return active;
}
