import Link from 'next/link'
import { ArrowUpIcon } from '@heroicons/react/24/solid'
import { MosesPeterLogo } from '@/components/brand/MosesPeterLogo'
import { homeHref, LINKS, sectionHref, type Page } from '@/components/site/links'
import { iconFor } from '@/components/ui/icons/iconFor'
import { getPageInfo, getSocials } from '@/sanity/lib/FetchData/FetchData'

/**
 * The foot of every page (D28): the lockup, the tagline when there is one, the
 * site's links, the socials, a way back to the top and the copyright line.
 * `site-design-version-D/source/mk_d.py:388-403` draws it.
 *
 * **It is on ink in both themes** (`mk_d.py:248` and `:430`): `--ink` in light,
 * the design's `#121310` with a hairline above it in dark, where the ground is
 * ink already and a bar of the same colour would not read as a footer. The
 * lockup is white with a white ball and turns lime with a paper ball under the
 * pointer, so `--mp-ball` is set here rather than read from the theme. The
 * global focus ring is crane, and crane is never used on ink (`--crane`'s own
 * comment in globals.css), so every focusable thing in here carries a white one.
 *
 * **The year is rendered on the server, and this file has no `'use client'`
 * for that reason.** `new Date().getFullYear()` is evaluated when the page is
 * rendered and shipped inside the HTML, so it costs nothing to run and is in
 * the document a crawler sees. `/` carries `revalidate = 3600` and the other
 * routes revalidate too, so every page re-renders within an hour of midnight on
 * the 31st and corrects itself. A `useEffect` reading the client's clock would
 * ship JavaScript to every visitor, render the wrong year for one paint, and
 * buy accuracy for under an hour once a year.
 *
 * **It is a `contentinfo` landmark on every route**: a `<footer>` maps to it
 * only when it is not inside `article`, `aside`, `main`, `nav` or `section`, and
 * all three routes render it as a sibling of `<main>`. `role='contentinfo'` is
 * deliberately not written; the mapping is implicit from position.
 *
 * `snap-end` only on `/`. Above 640px the document snaps `y mandatory`, and an
 * unaligned strip after the last `snap-start` section is somewhere the scroller
 * will not come to rest: you would scroll into the footer and be pushed back
 * out. Aligning its end with the end of the scrollport makes the natural bottom
 * of the document a snap position. It is deliberately not `snap-start` (a
 * two-line footer alone on a screen is the seventh full-height section Decision
 * 8 of round five rejected). On the other routes there is no snap point at all,
 * and one here would be the only one on the page (Context 14).
 */
const ring = 'focus-visible:outline-white'
const link = `transition-colors hover:text-signal ${ring}`
const heading = 'font-mono text-data uppercase tracking-[0.16em] text-white'

export default async function SiteFooter({ page }: { page: Page }) {
  const [pageInfo, socials] = await Promise.all([getPageInfo(), getSocials()])
  const year = new Date().getFullYear()
  const tagline = pageInfo?.tagline?.trim()

  const site = [
    { label: 'About', href: sectionHref('about', page) },
    { label: 'Skills', href: sectionHref('skills', page) },
    { label: 'Projects', href: LINKS.projects },
    { label: 'Experience', href: sectionHref('experience', page) },
    { label: 'Blog', href: LINKS.blog },
  ]

  return (
    <footer
      className={`relative z-10 border-t border-transparent bg-ink font-display text-white/[.86] dark:border-paper/15 dark:bg-[#121310]${page === 'home' ? ' snap-end' : ''}`}
    >
      <div className='mx-auto w-full max-w-7xl px-gutter pt-12 pb-24 sm:pb-8 md:pt-16'>
        <div className='flex flex-col gap-10 border-b border-white/[.18] pb-12 md:flex-row md:items-start md:justify-between md:gap-[60px]'>
          <div>
            <Link
              href={homeHref(page)}
              className={`block rounded-plate leading-[0] text-white [--mp-ball:white] hover:text-signal hover:[--mp-ball:var(--paper)] ${ring}`}
            >
              <MosesPeterLogo variant='lockup' height={64} />
            </Link>
            {tagline && (
              <p className='mt-6 max-w-[40ch] text-base leading-[1.55]'>
                {tagline}
              </p>
            )}
          </div>

          <div className='flex flex-wrap gap-x-[90px] gap-y-10'>
            <nav
              aria-label='Footer sections'
              className='flex flex-col gap-3.5'
            >
              <span className={heading}>Site</span>
              {site.map(item => (
                <Link
                  key={item.label}
                  href={item.href}
                  className={link}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            {socials.length > 0 && (
              <nav aria-label='Elsewhere' className='flex flex-col gap-3.5'>
                <span className={heading}>Elsewhere</span>
                {socials.map(social => (
                  <a
                    key={social._id}
                    href={social.url ?? ''}
                    target='_blank'
                    rel='noopener noreferrer'
                    className={link}
                  >
                    {iconFor(social).name}
                  </a>
                ))}
              </nav>
            )}

            <Link
              href={LINKS.top}
              className={`inline-flex items-center gap-2.5 self-start rounded-plate border-[1.5px] border-current px-4 py-3 font-display text-xs font-bold uppercase leading-none tracking-[0.14em] transition-colors hover:text-signal ${ring}`}
            >
              Back to top
              <ArrowUpIcon aria-hidden='true' className='h-4 w-4' />
            </Link>
          </div>
        </div>

        <p className='flex flex-col gap-2 pt-7 font-mono text-data uppercase text-white/70 sm:flex-row sm:justify-between'>
          {/* One text node, so the HTML reads `© 2026 Moses Peter` and not
              the three fragments JSX would split it into. */}
          <span>{`© ${year} Moses Peter. All rights reserved.`}</span>
          <span>Designed and built by Moses Peter</span>
        </p>
      </div>
    </footer>
  )
}
