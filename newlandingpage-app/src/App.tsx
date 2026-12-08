import SculptureHero from "@/components/ui/liquid-sculpture-hero"
import AsteroidBeltPlanet from "@/components/ui/asteroid-belt-planet"
import HalftoneWordmarkFooter from "@/components/ui/halftone-wordmark-footer"
import GlassFolder, { type ArtPreset } from "@/components/ui/glass-folder-cards"
import { ArcGallery, type ArcItem } from "@/components/ui/arc-gallery"
import { Satin } from "@/components/ui/satin"
import { SectionDots, type SectionDot } from "@/components/ui/section-dots"
import PromptComposer, { type ComposerSubmit } from "@/components/ui/prompt-composer"
import { LoomBg, type IdeaSignal } from "@/components/ui/idea-backgrounds"
import { useState } from "react"

/* ────────────────────────────────────────────────────────────────────
   Cassandra Studios — home page
   Sections: Hero · Portfolio · Have an idea? · Process · About · Footer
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
    art: "dusk" as ArtPreset,
    meta: "[ Stat · Stack ]",
  },
  {
    name: "overly attached",
    line: "Little notes on each other's home screen.",
    href: `${SITE}/overlyattached/`,
    art: "ember" as ArtPreset,
    meta: "[ Stat · Stack ]",
  },
  {
    name: "RunBlock",
    line: "Run to unblock your apps.",
    href: `${SITE}/runblock/`,
    art: "aurora" as ArtPreset,
    meta: "[ Stat · Stack ]",
  },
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

// The dot menu in the top-right corner: one dot per section, top to bottom.
const SECTIONS: SectionDot[] = [
  { id: "top", label: "Home" },
  { id: "portfolio", label: "Portfolio" },
  { id: "contact", label: "Have an idea?" },
  { id: "process", label: "Process" },
  { id: "about", label: "About" },
]

// About photo: a placeholder from the Satin demo until there's a real portrait (put it in public/ and use "/name.jpg").
const ABOUT_PHOTO =
  "https://cdn.21st.dev/assets/mirror/a9/a9a19a4c073cd0d7098c51866a2a1e0f4caf67c042c38c4f47101b2d9e215568.webp"

const EMAIL = "hello@cassandrastudios.com"

/*
 * "Have an idea?" sends through Web3Forms (web3forms.com): the site is static, so the form posts there and
 * Web3Forms emails it to the inbox the access key was made for. The key is meant to sit in public code: it can
 * only send to that one inbox. Get one free at web3forms.com by entering hello@cassandrastudios.com.
 * Until it's filled in, sending fails and the page offers a ready-made email instead.
 */
const WEB3FORMS_KEY = "150e53ed-16c2-4b93-ad60-f4633db86a4a"

async function sendIdea({ prompt, platform, from, name }: ComposerSubmit): Promise<boolean> {
  if (!WEB3FORMS_KEY) return false
  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY,
        subject: `App idea: ${platform}${name ? ` from ${name}` : ""}`,
        from_name: name || "cassandrastudios.com",
        replyto: from,
        name: name || "(not given)",
        email: from,
        platform,
        message: prompt,
      }),
    })
    const data = await res.json().catch(() => null)
    return res.ok && data?.success === true
  } catch {
    return false
  }
}

/** The fallback: the same message as a ready-to-send email in their own mail app. */
function ideaMailto({ prompt, platform, name }: ComposerSubmit) {
  const subject = `App idea: ${platform}`
  const body = `${prompt}\n\n${name ? `Name: ${name}\n` : ""}Platform: ${platform}\n`
  return `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
      {children}
    </p>
  )
}

// What the prompt box types out as examples: who they are and the idea (their email goes in the From line).
const IDEA_EXAMPLES = [
  "I'm a fitness coach with 400k followers. I want a workout app for my community...",
  "I run a cooking channel. An app for my weekly meal plans and shopping lists...",
  "I'm a language teacher on TikTok. A daily practice app for my students...",
]

/**
 * "Have an idea?": the prompt composer over the Temporal Loom, which reacts to it.
 * (The other candidate backgrounds are still in idea-backgrounds.tsx.)
 */
function IdeaSection() {
  const [signal, setSignal] = useState<IdeaSignal>({ focused: false, typed: 0, sent: 0, lastIdea: "" })
  const [status, setStatus] = useState<{ kind: "idle" | "sending" } | { kind: "failed"; mailto: string } | { kind: "sent"; to: string }>({ kind: "idle" })
  const isBox = (t: EventTarget) => (t as HTMLElement).tagName === "TEXTAREA"

  return (
    <section id="contact" className="relative flex min-h-svh snap-start flex-col justify-center overflow-hidden bg-black px-6 pt-24 pb-[calc(6rem+11svh)] text-white">
      <LoomBg signal={signal} />
      <div className="relative mx-auto mb-10 max-w-[720px] text-center">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-white/55">Have an idea?</p>
        <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">[ Have an idea heading ]</h2>
        <p className="mt-4 text-white/65">[ Short line: reach out, we might build it together, with revenue sharing. ]</p>
      </div>
      <div
        className="relative w-full"
        onFocus={(e) => isBox(e.target) && setSignal((s) => ({ ...s, focused: true }))}
        onBlur={(e) => isBox(e.target) && setSignal((s) => ({ ...s, focused: false }))}
        onInput={(e) => isBox(e.target) && setSignal((s) => ({ ...s, typed: (e.target as HTMLTextAreaElement).value.length }))}
      >
        <PromptComposer
          simulate={false}
          placeholder="Who you are and what you want to build..."
          fromField
          prompts={IDEA_EXAMPLES}
          platforms={[
            { label: "Mobile app", icon: "phone" },
            { label: "Web app", icon: "window" },
            { label: "Game", icon: "game" },
            { label: "Other", icon: "spark" },
          ]}
          showModel={false}
          showAttach={false}
          hintAction="send"
          onSubmit={async (sub) => {
            setStatus({ kind: "sending" })
            const ok = await sendIdea(sub)
            setStatus(ok ? { kind: "sent", to: sub.from } : { kind: "failed", mailto: ideaMailto(sub) })
            if (ok) setSignal((s) => ({ ...s, typed: 0, sent: s.sent + 1, lastIdea: sub.prompt }))
            return ok
          }}
        />
        <p aria-live="polite" className="mt-4 min-h-5 text-center text-sm text-white/70">
          {status.kind === "sending" && "Sending..."}
          {status.kind === "sent" && `Sent. We'll reply to ${status.to}.`}
          {status.kind === "failed" && (
            <>
              Couldn't send it.{" "}
              <a className="underline underline-offset-4" href={status.mailto}>
                Send it as an email instead
              </a>
              .
            </>
          )}
        </p>
      </div>
    </section>
  )
}

export default function App() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SectionDots sections={SECTIONS} />

      {/* ── 1. Hero: original layout, planet as the visual ────────── */}
      <div id="top">
      <SculptureHero
        brand="Cassandra Studios"
        navLinks={[
          { label: "Work", href: "#portfolio" },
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
        secondaryCta={{ label: "See selected work", href: "#portfolio" }}
        theme="dark"
        darkBackground="#000000"
        themeToggle={false}
        showCredit={false}
        visual={<AsteroidBeltPlanet height="100%" params={PLANET} />}
        className="snap-start"
      />
      </div>

      {/* ── 2. Portfolio: arc gallery ────────────────────────────────── */}
      <div id="portfolio">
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
      </div>

      {/* ── 3. Have an idea?: prompt composer → email ───────────────── */}
      <IdeaSection />

      {/* ── 4. Process: glass folders on a dot grid ────────────────── */}
      <section
        id="process"
        className="dark relative flex min-h-svh snap-start flex-col justify-center bg-black px-6 py-24 text-foreground"
      >
        {/* A faint dot grid that fades in from the top, so the section blends out of the one above. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: "radial-gradient(rgba(255,255,255,0.13) 1px, transparent 1.3px)",
            backgroundSize: "22px 22px",
            maskImage: "linear-gradient(to bottom, transparent, #000 35%)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent, #000 35%)",
          }}
        />
        <div className="relative mx-auto w-full max-w-6xl">
          <Eyebrow>Process</Eyebrow>
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">[ Process heading ]</h2>
          <div className="mt-16 grid grid-cols-1 items-end justify-items-center gap-x-14 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
            {apps.map((app, i) => (
              <GlassFolder
                key={app.name}
                label={app.name}
                meta={app.line}
                tone="dark"
                art={app.art}
                seed={i * 4 + 3}
                action="none"
                appearDelay={i * 140}
                files={[
                  { name: "Visit the app", meta: app.href.replace("https://", ""), href: app.href },
                  { name: "[ Stat ]", meta: "[ e.g. downloads ]" },
                  { name: "[ Stack ]", meta: "[ e.g. Swift · Supabase ]" },
                ]}
              />
            ))}
          </div>
          <p className="mt-14 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Hover to lean · Click to open
          </p>
        </div>
      </section>

      {/* ── 5. About: text left, photo printed on satin right ─────────── */}
      <section id="about" className="dark flex min-h-svh snap-start items-center bg-black px-6 py-16 text-white md:px-[5vw]">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-8 md:grid-cols-[1fr_auto] md:gap-[6vw]">
          <div className="text-center md:text-left">
            <Eyebrow>About</Eyebrow>
            <h2 className="mb-4 text-3xl font-semibold tracking-tight md:text-5xl">[ About heading ]</h2>
            <p className="mx-auto mb-6 max-w-md text-white/65 md:mx-0">[ A few lines about Andris and the studio. ]</p>
            <div className="flex flex-wrap justify-center gap-5 text-sm font-medium md:justify-start">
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
            <p className="mt-10 font-mono text-[11px] uppercase tracking-[0.18em] text-white/40 pointer-coarse:hidden">
              Press and hold the photo
            </p>
          </div>
          {/* The sheet drops onto the "table" the first time it scrolls into view. */}
          <div className="mx-auto aspect-[4/5] w-[min(32rem,88vw)] md:h-[80svh] md:w-auto">
            <Satin src={ABOUT_PHOTO} alt="[ Photo of Andris ]" />
          </div>
        </div>
      </section>

      {/* ── 6. Footer ──────────────────────────────────────────────── */}
      <div id="footer" className="snap-start">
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
