import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowDownTrayIcon,
  ArrowRightIcon,
  MapPinIcon,
} from '@heroicons/react/24/solid'
import { PAGE_INFO_QUERY_RESULT } from '@/sanity.types'
import { urlFor } from '@/sanity/lib/sanityImage'
import { LINKS } from '@/components/site/links'
import { HERO_COPY } from '@/components/site/copy'
import { heroHeadline } from './heroHeadline'
import HeroStats from './hero/HeroStats'
import TypedLine from './hero/TypedLine'

type props = {
  pageInfo: PAGE_INFO_QUERY_RESULT
}

/**
 * The first screen's content, over the tool band (`mk_d.py:556-575`; D5, D30,
 * D31): the role in a pill, the two-line headline, the intro, two buttons and a
 * meta line on the left, the portrait as a 3D card on the right, and the stats
 * strip across the bottom.
 *
 * Every part that comes from Sanity is optional and draws nothing when it is
 * empty: no intro paragraph, no résumé button, no meta line, no stats strip.
 * It is not a client component. The one thing here that needs script is the
 * typed role line, which is `TypedLine`.
 *
 * It does not set a height of its own. The `#hero` section in `app/page.tsx`
 * takes `100svh` less the header, and this fills what the tool band leaves.
 */
function Hero({ pageInfo }: props) {
  if (!pageInfo) {
    return <div>No page info available</div> // Or some fallback UI
  }

  // Two lines: the greeting is plain text and only the role is typed (D30). The
  // exact strings live in one place so the version a crawler reads, the version
  // a visitor watches being typed and the one on the social card cannot drift
  // (components/heroHeadline.ts).
  const { greeting, role } = heroHeadline(pageInfo.name)

  // The résumé is a projected URL; Sanity's own `dl` parameter makes the CDN
  // answer with a download, which `<a download>` cannot do across origins (D31).
  const resumeHref = pageInfo.resumeUrl ? `${pageInfo.resumeUrl}?dl=` : null

  // The meta line: the address, then each entry from Sanity, with a dot between
  // them. Empty strings are dropped; with nothing left there is no line at all.
  const meta = [
    ...(pageInfo.address ? [pageInfo.address] : []),
    ...(pageInfo.heroMeta ?? []),
  ].filter(entry => entry.trim())

  // The picture is the author's crop, covering the card's fixed box. Where the
  // author set a hotspot it decides what stays in frame; with none, the design's
  // own 8% from the left (`mk_d.py:364`).
  const hotspot = pageInfo.heroImage?.hotspot

  return (
    <div className='relative mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-gutter py-[clamp(1.5rem,4vh,2.25rem)]'>
      <div className='grid items-center gap-y-6 min-[900px]:grid-cols-[minmax(0,1fr)_23.125rem] min-[900px]:gap-x-[58px]'>
        <div className='min-w-0 text-left'>
          {pageInfo.role && (
            <p className='surface relative z-10 m-0 inline-flex items-center gap-2.5 px-3.5 py-2 font-display text-[13px] leading-none font-semibold tracking-[0.16em] uppercase'>
              <span aria-hidden='true' className='hero-dot' />
              {pageInfo.role}
            </p>
          )}

          <div className='mt-6'>
            {/* The sign lettering (`mk_d.py:563`): the greeting is a line of
                plain text and the role line under it is typed (D30). The role
                is `.78em` of the greeting, as the design sets it. `text-balance`
                keeps a line that has to wrap from leaving one word alone. */}
            <h1
              id='hero-heading'
              className='m-0 font-display text-[clamp(2.125rem,4.7vw,4.375rem)] leading-[1.02] font-black tracking-[-0.025em] text-balance'
            >
              <span className='block'>{greeting}</span>
              <span className='block text-[0.78em]'>
                <TypedLine text={role} />
              </span>
            </h1>

            {pageInfo.intro && (
              <p className='mt-[22px] max-w-[54ch] font-body text-[clamp(1.0625rem,1.5vw,1.3125rem)] leading-[1.55] text-letter'>
                {pageInfo.intro}
              </p>
            )}
          </div>

          <div className='mt-[clamp(1.25rem,3.5vh,1.875rem)] flex flex-wrap gap-3'>
            <Link href={LINKS.projects} className='btn'>
              {HERO_COPY.projects}
              <ArrowRightIcon aria-hidden='true' className='h-4 w-4' />
            </Link>
            {resumeHref && (
              <a href={resumeHref} className='btn-crane'>
                {HERO_COPY.resume}
                <ArrowDownTrayIcon aria-hidden='true' className='h-4 w-4' />
              </a>
            )}
          </div>

          {meta.length > 0 && (
            <p
              data-hero-meta=''
              className='mt-[clamp(1rem,3vh,1.75rem)] inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-data uppercase'
            >
              {pageInfo.address && (
                <MapPinIcon aria-hidden='true' className='h-4 w-4 shrink-0' />
              )}
              {meta.map((entry, index) => (
                <span key={`${index}-${entry}`} className='contents'>
                  {index > 0 && <span aria-hidden='true'>·</span>}
                  <span>{entry}</span>
                </span>
              ))}
            </p>
          )}
        </div>

        {/* The portrait as the design's 3D card (`mk_d.py:364-367`,
            `:196-209`): two plates offset behind it and a ball in front, which
            turn on their own (CSS, so the pause switch holds them). On a phone
            it goes above the text, smaller, as the design stacks it, and centred in its
            column (the card's margin is equal on both sides there, so the picture
            itself, not the picture and its plates, is what sits in the middle).

            It is the page's LCP element, so it uses `preload` (Next 16 deprecated
            `priority` for it): the preload link and `fetchpriority="high"`. The box is fixed, so the picture reserves
            its space before it loads and the page does not move.

            `sizes` is measured, not estimated, and it is the width of the
            picture, not of the card. The card is 310x320 and the asset's crop
            is 2002x1658, so `object-fit: cover` scales the picture to the
            card's 320px height and it is 386px wide, 62px of it clipped. Asked
            for 386px a 2x display would take 828w; 375px, 3% under what the eye
            can tell, takes 750w instead. Measured on the real asset (webp, q75,
            same crop): 384w 9.8 KB, 640w 23.4 KB, 750w 30.4 KB, 828w 35.8 KB,
            1080w 54.2 KB. Below 620px the card is `50vw` (`--hero-card-w`, a
            clamp of 50vw between 9.5rem and 310px), so the picture is 1.246
            times that, 62vw; `60vw` is what is written, again a little under,
            and it is also the lowest a `vw` entry can be: Next drops every
            width under 0.6 of the smallest device size (640) the moment `sizes`
            names a `vw`, so a `55vw` would have taken 384w out of the srcset
            and sent a 1x desktop to 640w, 23 KB for 10. Chosen widths, read
            from `currentSrc`: 1440px at 1x 384w, at 2x 750w; a 390px phone at
            2x 640w, at 3x 750w. */}
        <div className='flex justify-center max-[899px]:order-first min-[900px]:pt-[22px] min-[900px]:pr-[22px] min-[900px]:pb-[18px]'>
          <div
            className='hero-card [--hero-card-w:clamp(10.5rem,56vw,21.75rem)] max-[899px]:mx-[22px] max-[899px]:mt-3.5 max-[899px]:mb-[18px] min-[900px]:[--hero-card-w:21.75rem]'
            data-hero-card=''
          >
            <div className='hero-card__tilt'>
              <div className='hero-card__back' />
              <div className='hero-card__mid' />
              <div className='hero-card__img'>
                <Image
                  src={urlFor(pageInfo.heroImage).url()}
                  alt={`${pageInfo.name ?? 'Profile'} portrait`}
                  fill
                  sizes='(max-width: 619px) 68vw, 420px'
                  preload // above the fold: this is the LCP candidate
                  style={{
                    objectPosition: hotspot
                      ? `${(hotspot.x ?? 0.5) * 100}% ${(hotspot.y ?? 0.5) * 100}%`
                      : '8% center',
                  }}
                  className='plate-img object-cover'
                />
              </div>
              <div className='hero-card__ball' />
            </div>
          </div>
        </div>
      </div>

      <HeroStats stats={pageInfo.stats} />
    </div>
  )
}

export default Hero
