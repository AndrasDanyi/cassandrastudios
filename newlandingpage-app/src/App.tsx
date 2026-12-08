import SculptureHero from "@/components/ui/liquid-sculpture-hero"
import AsteroidBeltPlanet from "@/components/ui/asteroid-belt-planet"
import HalftoneWordmarkFooter from "@/components/ui/halftone-wordmark-footer"
import { WarpCarousel, WARP_CAROUSEL_CARDS, type WarpCard } from "@/components/ui/warp-carousel"
import { ArcGallery, type ArcItem } from "@/components/ui/arc-gallery"
import PromptComposer, { type ComposerSubmit } from "@/components/ui/prompt-composer"
import { useState } from "react"

/* ────────────────────────────────────────────────────────────────────
   Cassandra Studios — home page
   Sections: Hero · Portfolio · Have an idea? · Apps · About · Footer
   Placeholders in [ brackets ] still need real copy.
   ──────────────────────────────────────────────────────────────────── */

const SITE = "https://cassandrastudios.com"

// Planet centred, nudged up so the belt clears the headline and buttons.
const PLANET = { center: [0.5, 0.42] as [number, number], size: 0.8 }

const apps = [
  {
    name: "Mono Teleprompter",
    line: "The teleprompter that follows your voice.",
    href: `${SITE}/mono/`,
    color: "#7C5CFF",
    meta: "[ Stat · Stack ]",
  },
  {
    name: "overly attached",
    line: "Little notes on each other's home screen.",
    href: `${SITE}/overlyattached/`,
    color: "#FF5C8A",
    meta: "[ Stat · Stack ]",
  },
  {
    name: "RunBlock",
    line: "Run to unblock your apps.",
    href: `${SITE}/runblock/`,
    color: "#e8552d",
    meta: "[ Stat · Stack ]",
  },
]

// Carousel cards: one per app, in the same order as `apps`. Colours borrowed
// from the component's built-in meshes (purple, pink, orange).
const [, PURPLE, ORANGE, PINK] = WARP_CAROUSEL_CARDS
const appCards: WarpCard[] = [
  { ...PURPLE, title: "Mono\nTeleprompter", value: "01", unit: undefined, footer: "[ Stat ]", detail: "wave" },
  { ...PINK, title: "overly\nattached", value: "02", unit: undefined, footer: "[ Stat ]", detail: "ring" },
  { ...ORANGE, title: "RunBlock", value: "03", unit: undefined, footer: "[ Stat ]", detail: "ring" },
]

// Arc gallery panels. Placeholder photos from the component's demo until there
// are real screenshots / project images.
const galleryItems: ArcItem[] = [
  "violet-blur",
  "orange-dancers",
  "spinning-dress",
  "green-dancer",
  "beach-blur",
  "stage-dancers",
].map((photo) => ({
  image: `https://reacthive.dev/library/photos/${photo}.webp`,
  title: "[ Project ]",
  caption: "[ One line about it ]",
}))

// Matches the page background so the carousel stage blends in.
const STAGE_BG = "#fafaf9"

const EMAIL = "hello@cassandrastudios.com"

/** "Have an idea?" has no backend: sending opens the visitor's email app with the idea written in. */
function sendIdea({ prompt, platform }: ComposerSubmit) {
  const subject = `App idea: ${platform}`
  const body = `${prompt}\n\nPlatform: ${platform}\n`
  window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
      {children}
    </p>
  )
}

export default function App() {
  const [active, setActive] = useState(0)
  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* ── 1. Hero: original layout, planet as the visual ────────── */}
      <SculptureHero
        brand="Cassandra Studios"
        navLinks={[
          { label: "Work", href: "#work" },
          { label: "Process", href: "#process" },
          { label: "Pricing", href: "#pricing" },
          { label: "About", href: "#about" },
        ]}
        navCta={{ label: "Discuss your project", href: "#contact" }}
        eyebrow="Fixed-scope builds · You own the code"
        headline={"From idea to a\nworking product."}
        headlineAccent="working product."
        body="I help founders turn a clear problem into a focused web app they can put in front of real users — with scope, timeline, and price agreed upfront."
        primaryCta={{ label: "Discuss your project", href: "#contact" }}
        secondaryCta={{ label: "See selected work", href: "#work" }}
        theme="dark"
        darkBackground="#000000"
        themeToggle={false}
        showCredit={false}
        visual={<AsteroidBeltPlanet height="100%" params={PLANET} />}
        className="snap-start"
      />

      {/* ── 2. Portfolio: arc gallery ────────────────────────────────── */}
      <ArcGallery
        items={galleryItems}
        drift={1.5}
        className="snap-start bg-black text-[#f2f2f2]"
        accent="#f2f2f2"
        ink="rgba(242,242,242,0.66)"
        titleWeight={400}
        captionWeight={300}
        cursor={
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#f2f2f2] text-[12px] font-semibold text-[#111111] shadow-[0_16px_36px_-12px_rgba(0,0,0,0.7)]">
            View
          </span>
        }
      >
        <div className="absolute inset-x-0 top-0 mx-auto max-w-6xl px-6 pt-[9svh]">
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
            [ Gallery heading ]{" "}
            <span className="text-[#8e8e93] pointer-coarse:hidden">Scroll or drag.</span>
            <span className="hidden text-[#8e8e93] pointer-coarse:inline">Swipe to browse.</span>
          </h2>
        </div>
      </ArcGallery>

      {/* ── 3. Have an idea?: prompt composer → email ───────────────── */}
      <section
        id="contact"
        className="relative flex min-h-svh snap-start flex-col justify-center px-6 py-24 text-white"
        style={{
          background:
            "radial-gradient(40% 35% at 30% 35%, rgba(95,178,242,.22), transparent 70%), radial-gradient(35% 30% at 72% 65%, rgba(196,140,255,.18), transparent 70%), #000",
        }}
      >
        <div className="mx-auto mb-10 max-w-[720px] text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-white/55">Have an idea?</p>
          <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">[ Have an idea heading ]</h2>
          <p className="mt-4 text-white/65">[ Short line: reach out, we might build it together, with revenue sharing. ]</p>
        </div>
        <PromptComposer
          simulate={false}
          showModel={false}
          showAttach={false}
          hintAction="send"
          onSubmit={sendIdea}
        />
      </section>

      {/* ── 4. Apps: warp carousel ─────────────────────────────────── */}
      <section id="work" className="dark snap-start border-t border-border bg-black text-foreground">
        <div className="mx-auto max-w-6xl px-6 pt-20 md:pt-28">
          <Eyebrow>Apps</Eyebrow>
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">[ Apps heading ]</h2>
        </div>
        <WarpCarousel
          cards={appCards}
          step={1}
          background={STAGE_BG}
          ariaLabel="Our apps"
          onIndexChange={setActive}
          // The stage is 720 × 440 units and scales to whichever side runs out first;
          // a height of 61% of the width lets it fill the full screen width.
          style={{ height: "min(61vw, 900px)" }}
        />
        <div className="mx-auto flex max-w-6xl flex-col items-center px-6 pb-20 text-center md:pb-28">
          <h3 className="text-xl font-semibold tracking-tight">{apps[active].name}</h3>
          <p className="mt-1 text-muted-foreground">{apps[active].line}</p>
          <a
            href={apps[active].href}
            className="mt-5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            View app →
          </a>
        </div>
      </section>

      {/* ── 5. About ───────────────────────────────────────────────── */}
      <section id="about" className="dark snap-start border-t border-border bg-black text-foreground">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-20 md:grid-cols-[220px_1fr] md:py-28">
          <div
            aria-hidden="true"
            className="flex aspect-square w-44 items-center justify-center rounded-3xl border border-dashed border-border text-sm text-muted-foreground md:w-full"
          >
            [ Photo ]
          </div>
          <div>
            <Eyebrow>About</Eyebrow>
            <h2 className="mb-4 text-3xl font-semibold tracking-tight md:text-4xl">[ About heading ]</h2>
            <p className="mb-6 max-w-xl text-muted-foreground">[ A few lines about Andris and the studio. ]</p>
            <div className="flex flex-wrap gap-5 text-sm font-medium">
              <a href="#" className="underline-offset-4 hover:underline">
                [ LinkedIn ]
              </a>
              <a href="#" className="underline-offset-4 hover:underline">
                [ GitHub ]
              </a>
              <a href="mailto:hello@cassandrastudios.com" className="underline-offset-4 hover:underline">
                hello@cassandrastudios.com
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── 6. Footer ──────────────────────────────────────────────── */}
      <div className="snap-start">
      <HalftoneWordmarkFooter
        wordmark="cassandra"
        label="Cassandra Studios"
        meta="©2026 · Sofia, Bulgaria · VAT BG206817882"
        preset="night"
        // The wordmark fills the width, so its height tracks the width (~23vw); 150px holds the links above it.
        // 400px floor for phones, where the link columns stack.
        height="max(400px, calc(150px + 23vw))"
        columns={[
          {
            title: "Apps",
            links: apps.map((a) => ({ label: a.name, href: a.href })),
          },
          {
            title: "Studio",
            links: [{ label: "73 Bulgaria blvd." }, { label: "Sofia 1404, Bulgaria" }],
          },
          {
            title: "Contact",
            links: [
              { label: "hello@cassandrastudios.com", href: "mailto:hello@cassandrastudios.com" },
              { label: "Have an idea?", href: "#contact" },
            ],
          },
        ]}
      />
      </div>
    </main>
  )
}
