import { useEffect, useState } from "react"

/*
 * Section dots: a fixed vertical column of dots in the top-right corner, one per
 * section. The current section's dot stretches into a pill; hovering the column
 * slides every section's name in from the right; clicking jumps to that section.
 * It stays hidden over the first section (the hero has its own nav there) and
 * fades in once you scroll past it.
 */

export type SectionDot = { id: string; label: string }

export function SectionDots({ sections }: { sections: SectionDot[] }) {
  const [active, setActive] = useState(0)

  useEffect(() => {
    const update = () => {
      // The current section is the last one whose top has passed 40% of the screen.
      const line = window.innerHeight * 0.4
      let at = 0
      sections.forEach((s, i) => {
        const el = document.getElementById(s.id)
        if (el && el.getBoundingClientRect().top <= line) at = i
      })
      // A short last section (the footer) never reaches that line: at the very bottom, it's the current one.
      const doc = document.documentElement
      if (window.scrollY + window.innerHeight >= doc.scrollHeight - 4) at = sections.length - 1
      setActive(at)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [sections])

  const shown = active > 0

  return (
    <nav
      aria-label="Sections"
      className={`section-dots group fixed right-5 top-6 z-50 transition-all duration-500 md:right-8 md:top-8 ${
        shown ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-4 opacity-0"
      }`}
    >
      <ul className="flex flex-col items-end gap-1">
        {sections.map((s, i) => {
          const on = i === active
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={on ? "true" : undefined}
                className="flex items-center justify-end gap-3 py-1.5 pl-4 outline-none"
              >
                <span
                  className={`whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.18em] transition-all duration-300 ${
                    on ? "text-white" : "text-white/55"
                  } translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-within:translate-x-0 group-focus-within:opacity-100`}
                  style={{ transitionDelay: `${i * 35}ms` }}
                >
                  {s.label}
                </span>
                <span className="flex w-2 justify-center">
                  <span
                    className={`block w-1.5 rounded-full transition-all duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${
                      on ? "h-5 bg-white shadow-[0_0_10px_rgba(255,255,255,.6)]" : "h-1.5 bg-white/35 hover:bg-white/80"
                    }`}
                  />
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
