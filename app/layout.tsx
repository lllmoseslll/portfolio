import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { VisualEditing } from 'next-sanity/visual-editing'
import SmokeMount from '@/components/background/SmokeMount'
import ReducedMotion from '@/components/motion/ReducedMotion'
import ThemeScript from '@/components/theme/ThemeScript'
import { SanityLive } from '@/sanity/lib/live'

/* These two are static imports on purpose, and it was checked rather than
   assumed. They render only in draft mode, so importing them unconditionally
   looks like it should ship preview code to every visitor — and wrapping them in
   `next/dynamic` was tried for exactly that reason. It changed the JS the home
   page loads by zero bytes: next-sanity already exports `VisualEditing` as its
   own `dynamic(..., {ssr: false})` stub, so the library sits in a chunk the
   browser never asks for unless something renders it. The wrapper was a second
   lazy layer over a lazy layer. If this is revisited, measure the loaded chunks
   before changing it — 835.6KB on `/` either way. */
import { fontVariables } from './fonts'
import './globals.css'

const siteUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'

const title = 'Moses Peter Full-Stack Developer in Kampala, Uganda'
const description =
  'Moses Peter is a full-stack developer based in Kampala, Uganda, building web applications with React, Next.js and TypeScript. See selected projects, experience and skills.'

export const metadata: Metadata = {
  // Required for OG/canonical URLs to resolve absolutely. Without it Next emits
  // relative og:image paths, which every social scraper rejects.
  metadataBase: new URL(siteUrl),
  title: {
    default: title,
    template: '%s · Moses Peter',
  },
  description,
  applicationName: 'Moses Peter',
  authors: [{ name: 'Moses Peter', url: siteUrl }],
  creator: 'Moses Peter',
  publisher: 'Moses Peter',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_UG',
    url: siteUrl,
    siteName: 'Moses Peter',
    title,
    description,
    // No `images` here, and the absence is deliberate. `app/opengraph-image.tsx`
    // supplies the card through the file convention, with its width, height and
    // type filled in from the real file. Declaring a second image in this block
    // would emit a second `og:image` — and WhatsApp reads only the first one,
    // so which of the two won would come down to tag order (Step 18).
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    // Likewise: `app/twitter-image.tsx` is the single source.
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Read once, here, and mount the preview chrome only when it is on. SanityLive
  // opens a live-events listener, so rendering it on published pages would both
  // defeat static generation and put a socket on every visitor's browser for a
  // feature only the author uses.
  const { isEnabled: isDraftMode } = await draftMode()

  return (
    // suppressHydrationWarning: ThemeScript writes class="dark" onto this
    // element before React hydrates, so the server and client markup differ
    // here by design. It suppresses the warning for this element's attributes
    // only, not for the tree beneath it.
    // The scrollbar styling moves here with the scroller itself (Step 6) —
    // <html> is the scrolling element now, so that is what has to be styled.
    <html
      lang='en'
      className={`${fontVariables} scrollbar scrollbar-track-letter/15 scrollbar-thumb-letter/80`}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
        {/* The no-JavaScript pass.

            framer-motion server-renders each animated element in its `initial`
            state, so the HTML for `/` ships 34 elements at `opacity: 0` —
            the header, About, Skills, Projects, Experience and Contact. With
            JavaScript on they animate in; with it off nothing ever runs them,
            and almost the whole page renders blank. The hero `h1` is the same
            failure in a different shape: the real sentence is in the DOM (so
            crawlers and screen readers get it, per Step 4) but painted
            `text-transparent`, with the visible copy supplied by the
            typewriter — which needs JavaScript to type anything at all.

            These rules live inside <noscript>, so they are parsed only when
            scripting is off and cost a scripted visitor nothing. `opacity:0`
            as a substring match also catches the `opacity:0.5` that
            Experience starts at.

            This restores content, not motion: the end state of every
            animation is simply the element as authored. Three things from the
            redesign need more than the `opacity:0` rule (Step 23):

              - The tool band is a CSS loop, which runs without script, so it is
                stopped and only its first copy is shown (the second is the
                `aria-hidden` one that makes the loop seamless).
              - The project carousel's slide positions come from a `data-offset`
                that script keeps current; server-rendered, slides two places
                away are `visibility: hidden` and the others are turned away and
                dimmed, so a visitor scrolling the rail would meet blank cells.
                They are all drawn flat and whole, and the buttons and dots,
                which only script can drive, are removed (the rail still
                scrolls by touch, wheel and trackpad).
              - Below 900px the menu is a panel that a script-driven button
                opens, so without script it would be unreachable. It is shown
                as a second row of the bar, and the button is removed. */}
        {/* `dangerouslySetInnerHTML`, not a JSX <style> child, and that is not a
            stylistic choice. With scripting enabled the HTML parser treats the
            contents of <noscript> as raw text — one text node — while React
            expects the element child it rendered on the server. The mismatch
            breaks hydration for this subtree, and it broke it quietly: the
            Header's two mount animations never ran and stayed at their SSR
            `initial` state (opacity 0, translated 500px off-screen), while the
            typewriter in Hero carried on typing. Raw HTML is what the parser
            produces, so this form matches on both sides. */}
        <noscript
          dangerouslySetInnerHTML={{
            __html: `<style>[style*="opacity:0"]{opacity:1!important;transform:none!important}#hero-heading .text-transparent{color:var(--letter)!important}#hero-heading [aria-hidden="true"]{display:none!important}.tool-band__track{animation:none!important}.tool-band__track[aria-hidden="true"]{display:none!important}[data-carousel] [data-slide]{transform:none!important;filter:none!important;visibility:visible!important}#projects button{display:none!important}@media (max-width:899px){#top{height:auto!important}#top>div{flex-wrap:wrap;height:auto!important;min-height:var(--spacing-header)}#site-menu{display:flex!important;position:static!important;order:5;flex-basis:100%;flex-direction:row;flex-wrap:wrap;column-gap:20px;border:0!important;padding:0 0 8px!important}#site-menu a{min-height:40px!important}[aria-controls="site-menu"]{display:none!important}}</style>`,
          }}
        />
      </head>
      <body>
        {/* One fixed smoke canvas behind the whole site, mounted here rather
            than per-page so every site route shares a single one (and `/studio`
            gets none: SmokeMount renders nothing there). It is a direct child
            of <body> because its `z-index: -1` has to resolve against the root
            stacking context, not against a page wrapper. */}
        <SmokeMount />
        {/* framer-motion writes its animations to inline styles from JS, which
            the reduced-motion block in globals.css cannot reach. This is what
            makes the preference apply to them too. */}
        <ReducedMotion>{children}</ReducedMotion>
        {isDraftMode && (
          <>
            {/* A visible way out. Draft mode is a cookie, so without this the
                only way to stop seeing unpublished content is to know the
                disable URL or clear cookies by hand. */}
            <a
              href='/api/draft/disable'
              className='fixed bottom-5 left-5 z-50 rounded-plate border-2 border-letter bg-crane px-3 py-2 font-mono text-data uppercase text-ground shadow-lg'
            >
              Draft mode on — exit
            </a>
            <VisualEditing />
            <SanityLive />
          </>
        )}
        {/* Both mount here rather than in a `pages/_app.tsx`: `pages/` holds
            only the contact API route, so a Pages Router wrapper — which is
            what Vercel's setup docs hand you by default — would instrument
            nothing at all. */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
