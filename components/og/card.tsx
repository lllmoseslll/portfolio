import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ImageResponse } from 'next/og'
import { MARK } from '@/components/brand/markPath'

/**
 * The one social card, in the Signwriter language.
 *
 * Shared by `app/opengraph-image.tsx` and `app/blog/[slug]/opengraph-image.tsx`
 * so both faces of the site present the same object: lime ground, ink Archivo
 * lettering with a hard offset shadow, the brand mark with its crane ball, a
 * crane rule, and machine data in mono.
 *
 * Three constraints shape every decision in this file, all of them WhatsApp's
 * (Decision 6 — it is the dominant sharing channel for the Uganda goal):
 *
 *   1. It reads the *first* `og:image` and ignores the rest.
 *   2. It needs explicit `og:image:width` / `og:image:height`.
 *   3. It silently drops images over roughly 300 KB.
 *
 * (3) is why this card is typographic rather than photographic. A cover photo
 * re-encoded into the PNG would put the file within reach of the ceiling for
 * no gain a title cannot give — and a dropped card is worse than a plain one.
 * Every colour below is a flat fill, which is what keeps the PNG in the tens
 * of kilobytes rather than the hundreds.
 */

/** 1200x630 is the ratio every scraper lays out `summary_large_image` at. */
export const OG_SIZE = { width: 1200, height: 630 } as const

export const OG_CONTENT_TYPE = 'image/png'

/* The light-mode tokens, literal.
   `ImageResponse` renders in satori, which has no cascade and no
   `var()` resolution — there is no <html> for globals.css to reach. These are
   copied from the `:root` block, and the card is deliberately the light face
   in both themes: the sign is the identity, and a scraper has no theme. */
const LIME = '#e4ff00'
const INK = '#0b0b0a'
const SURFACE = '#f9ffc2'
const CRANE = '#9e0c24'

/**
 * Font binaries, colocated and read off disk.
 *
 * satori cannot use the site's own faces: `next/font` emits woff2, and satori
 * reads ttf/otf/woff only. These two files are therefore build-time assets that
 * never reach a browser — they are the same Archivo 900 and JetBrains Mono 500
 * the site renders, in a container satori can parse.
 *
 * Read with `fs`, not with the `fetch(new URL(..., import.meta.url))` form the
 * Next docs show. That form only works when the font sits inside the route
 * segment: from a shared module webpack emits the file as a build asset and
 * rewrites the URL to a root-relative `/_next/static/media/…`, which Node's
 * `fetch` cannot parse — there is no origin at build time. It fails the build,
 * loudly, rather than at runtime.
 *
 * The cost of `fs` is that webpack no longer knows the files are needed, so
 * `outputFileTracingIncludes` in next.config.ts has to name them or they are
 * absent from the serverless bundle. That entry and this function are a pair.
 */
type OgFonts = NonNullable<
  NonNullable<ConstructorParameters<typeof ImageResponse>[1]>['fonts']
>

const FONT_DIR = join(process.cwd(), 'components', 'og', 'fonts')

export async function loadOgFonts(): Promise<OgFonts> {
  const [archivo, mono] = await Promise.all([
    readFile(join(FONT_DIR, 'Archivo-900.ttf')),
    readFile(join(FONT_DIR, 'JetBrainsMono-500.ttf')),
  ])

  return [
    { name: 'Archivo', data: archivo, weight: 900, style: 'normal' },
    { name: 'JetBrains Mono', data: mono, weight: 500, style: 'normal' },
  ]
}

/**
 * Display size for the headline.
 *
 * satori has no auto-fit and no way to measure text before layout, so the size
 * is chosen from character count. The steps are set so the longest string in
 * each band still breaks to at most three lines at this measure — the card is
 * a fixed height and there is no overflow to scroll.
 */
function titleSize(title: string): number {
  if (title.length <= 26) return 104
  if (title.length <= 46) return 86
  if (title.length <= 72) return 70
  return 58
}

/**
 * Past this, a title cannot fit in three lines at the smallest step.
 *
 * Measured rather than guessed: at 58px Archivo 900 across the 1056px content
 * width a line holds 36–38 characters, and word wrapping loses part of one, so
 * three lines is ~92 and not the 108 the arithmetic suggests.
 */
const TITLE_LIMIT = 92

/** A word this short left alone at a truncation point reads as a glitch. */
const ORPHAN = 3

function clampTitle(title: string): string {
  const trimmed = title.trim()
  if (trimmed.length <= TITLE_LIMIT) return trimmed

  // Cut on a word boundary rather than mid-word — an ellipsis after half a
  // word reads as a rendering bug rather than as a truncation.
  const cut = trimmed.slice(0, TITLE_LIMIT)
  const lastSpace = cut.lastIndexOf(' ')
  let kept = (lastSpace > TITLE_LIMIT / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()

  // Then drop a stranded "a" / "of" / "the". Truncating mid-sentence already
  // costs the reader the end of the thought; leaving the article that belonged
  // to it dangling in front of the ellipsis makes the cut look accidental.
  const tail = kept.lastIndexOf(' ')
  if (tail > 0 && kept.length - tail - 1 <= ORPHAN) kept = kept.slice(0, tail)

  return `${kept}…`
}

/**
 * The host, for the foot of the card.
 *
 * Derived from `NEXT_PUBLIC_BASE_URL` rather than written down, so the card
 * cannot end up sourcing a domain the site is not actually served from. Returns
 * null — and the foot-right goes empty — when there is nothing real to show:
 * "localhost:3000" on a shared card is worse than white space, and repeating
 * the wordmark that is already in the opposite corner is worse than either.
 */
export function ogDomain(): string | null {
  const raw = process.env.NEXT_PUBLIC_BASE_URL
  if (!raw) return null
  try {
    const { host } = new URL(raw)
    return host === 'localhost' || host.startsWith('localhost:') ? null : host
  } catch {
    return null
  }
}

export type SignwriterCardProps = {
  /** Small mono word top-left. The section this card belongs to. */
  kicker: string
  /** The headline, in Archivo. Truncated on a word boundary if very long. */
  title: string
  /** Machine data along the foot: date, read time. Empty entries are dropped. */
  meta?: (string | null | undefined)[]
  /** Foot-right. The site's own host, so a screenshot of the card is sourced. */
  domain: string | null
}

/**
 * The card itself.
 *
 * Written for satori, not for the DOM: every element is `display: flex`, there
 * is no cascade, and each style is set where it is used. That verbosity is the
 * cost of the renderer, not a style choice.
 */
export function SignwriterCard({
  kicker,
  title,
  meta = [],
  domain,
}: SignwriterCardProps) {
  const shown = meta.filter((entry): entry is string => Boolean(entry))

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: LIME,
        // The hard edge of a painted plate. `--radius-edge` is 0 for the same
        // reason: a signwriter cuts the panel, they do not round it.
        borderBottom: `24px solid ${INK}`,
        padding: '64px 72px 52px 72px',
        fontFamily: 'JetBrains Mono',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          color: INK,
          fontSize: 24,
          letterSpacing: '0.2em',
          textTransform: 'uppercase',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {/* The kit's mark, drawn from the same path the header uses
              (components/brand/markPath.ts, re-exported by MosesPeterLogo.tsx): ink pillars, and the ball
              in crane at the kit's own centre and radius. satori draws inline
              <svg> (it needs the xmlns), so no file is read and nothing is added to the bundle. */}
          <svg
            xmlns='http://www.w3.org/2000/svg'
            width={84}
            height={44}
            viewBox='0 0 384 200'
            style={{ marginRight: 20 }}
          >
            <path d={MARK} fill={INK} />
            <circle cx={328} cy={56} r={56} fill={CRANE} />
          </svg>
          Moses Peter
        </div>
        <div style={{ display: 'flex', opacity: 0.7 }}>{kicker}</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {/* The crane rule. `--crane` is reserved for live/new markers and link
            underlines, and this is the card's one marker — so it stays a rule
            and never becomes the lettering colour. */}
        <div
          style={{
            display: 'flex',
            width: 132,
            height: 12,
            backgroundColor: CRANE,
            marginBottom: 34,
          }}
        />
        <div
          style={{
            display: 'flex',
            fontFamily: 'Archivo',
            fontWeight: 900,
            fontSize: titleSize(title),
            lineHeight: 0.98,
            letterSpacing: '-0.03em',
            // A newline in the title is a line break (the home card's two lines).
            whiteSpace: 'pre-line',
            color: INK,
            // A hard offset in --surface, one flat colour and no blur — a blurred
            // shadow would add a gradient across every letter edge and cost
            // real PNG weight.
            //
            // This used to be "the same offset the hero headline carries", and
            // it no longer is: the hero dropped its shadow because on signal
            // yellow the plate underpaint read as a yellow ghost on the type.
            // It is kept here deliberately rather than by omission. A social
            // card is seen once, small, in someone else's feed, and at 6px on a
            // 1200×630 canvas the offset is what stops the lettering going flat
            // at thumbnail size — the opposite of the problem it caused at full
            // size on the page.
            textShadow: `6px 6px 0 ${SURFACE}`,
          }}
        >
          {clampTitle(title)}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          color: INK,
          opacity: 0.75,
          fontSize: 24,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
        }}
      >
        <div style={{ display: 'flex' }}>{shown.join('  ·  ')}</div>
        <div style={{ display: 'flex' }}>{domain ?? ''}</div>
      </div>
    </div>
  )
}
