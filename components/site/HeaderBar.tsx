'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/solid'
import { MosesPeterLogo } from '@/components/brand/MosesPeterLogo'
import ThemeToggle from '@/components/theme/ThemeToggle'
import MotionSwitch from './MotionSwitch'
import Pointer from './Pointer'
import { tile } from '@/components/ui/tile'
import { homeHref, LINKS, menuItems, type Page } from './links'

/**
 * The bar itself: a client component only because the phone menu has state.
 * `SiteHeader` (the server half) reads the socials and hands their tiles in as
 * a ready-made node, so no icon component crosses the boundary.
 *
 * **One `nav`, restyled, not two.** Above 900px it is the inline menu in the
 * middle of the bar; below, the same element is the panel under it, hidden until
 * the button opens it (D19). A second copy for phones would mean two
 * `nav[aria-label="Main menu"]` landmarks, ten links and a screen reader
 * announcing the menu twice.
 *
 * **The button is a WAI-ARIA disclosure** (Research 16): `aria-expanded`,
 * `aria-controls` pointing at the nav, focus stays on the button when it opens.
 * It sits before the nav in the DOM so Tab goes from the button straight into
 * the links it revealed, and `order-last` puts it at the right end of the bar,
 * where the design's phone layout leaves room. Escape and choosing a link close
 * the panel and put focus back on the button.
 *
 * The bar has no `overflow` anywhere: the logo's animation sends the ball above
 * and to the left of it, and a clipped parent would cut that off (the kit's own
 * warning in `MosesPeterLogo.tsx`).
 */
export default function HeaderBar({
  page,
  socials,
}: {
  page: Page
  /** The GitHub and LinkedIn tiles, or null when the socials have neither. */
  socials: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  const close = () => {
    setOpen(false)
    // `preventScroll`: focus() would otherwise scroll the bar back into view
    // right after a menu link scrolled the page to a section.
    button.current?.focus({ preventScroll: true })
  }

  // A panel left open while the window grows past 900px would still say
  // `aria-expanded="true"` on a button that is no longer drawn.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 900px)')
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false)
    }
    wide.addEventListener('change', onChange)
    return () => wide.removeEventListener('change', onChange)
  }, [])

  const items = menuItems(page)

  return (
    <header
      id='top'
      // mk_d.py:376-378: z-index 40, relative, an 80px bar with a hairline under
      // it. No snap alignment on any page (D5), unlike `.D.snap .nb` at :152.
      className='relative z-40 h-header border-b border-letter/[.14]'
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          event.stopPropagation()
          close()
        }
      }}
    >
      {/* The pointer ring, light and parallax (D35). It renders nothing: it adds
          its own two elements to <body> while the pointer is a fine one, motion
          is not reduced and the switch is off. Here, in the one header every
          site page has, so it is on every page and never on /studio. */}
      <Pointer />
      <div className='mx-auto flex h-full w-full max-w-7xl items-center justify-between gap-2 px-gutter max-[380px]:gap-1 max-[380px]:px-3'>
        {/* The lockup plays once on load and again on hover (D10). The ball is
            crane in light and paper in dark; `--mp-ball` is set on :root for
            both, and restated here only so the link owns its own colours. */}
        <Link
          href={homeHref(page)}
          className='block shrink-0 rounded-plate leading-[0] text-letter [--mp-ball:var(--crane)]'
        >
          <MosesPeterLogo
            variant='lockup'
            animate
            replayOnHover
            height={32}
            // Two non-overlapping ranges: two `!important` heights that overlap would
            // be decided by stylesheet order, not by the narrower window.
            className='max-[420px]:h-[18px]! min-[420px]:max-sm:h-[21px]!'
          />
        </Link>

        <button
          ref={button}
          type='button'
          aria-expanded={open}
          aria-controls='site-menu'
          onClick={() => setOpen(value => !value)}
          className={`${tile} order-last cursor-pointer text-letter min-[380px]:max-[420px]:h-8 min-[380px]:max-[420px]:w-8 max-[380px]:h-[30px] max-[380px]:w-[30px] min-[900px]:hidden`}
        >
          {open ? (
            <XMarkIcon aria-hidden='true' className='h-5 w-5' />
          ) : (
            <Bars3Icon aria-hidden='true' className='h-5 w-5' />
          )}
          <span className='sr-only'>Menu</span>
        </button>

        <nav
          id='site-menu'
          aria-label='Main menu'
          className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col border-b border-letter/[.14] bg-ground px-gutter pb-3 min-[900px]:static min-[900px]:flex min-[900px]:flex-row min-[900px]:gap-[34px] min-[900px]:border-0 min-[900px]:bg-transparent min-[900px]:p-0`}
        >
          {items.map(item => (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.current ? 'page' : undefined}
              onClick={close}
              // mk_d.py:147-148 `.lnk`: Archivo 600, 13px, uppercase, .16em, and a
              // 2px rule under it on hover and on the current page.
              className='flex min-h-12 items-center font-display text-[13px] font-semibold uppercase tracking-[0.16em] text-letter shadow-[inset_0_-2px_0_transparent] transition-shadow duration-200 hover:shadow-[inset_0_-2px_0_currentColor] aria-[current=page]:shadow-[inset_0_-2px_0_currentColor] min-[900px]:min-h-0 min-[900px]:py-2'
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className='flex items-center gap-1.5 text-letter max-[380px]:gap-1 sm:gap-2'>
          {socials}
          <MotionSwitch />
          <ThemeToggle />
          <Link
            href={LINKS.contact(page)}
            // mk_d.py:138 `.btn.s`: a solid plate that turns hollow on hover; the
            // phone's smaller padding and type are `.nb .btn` at :338.
            className='inline-flex shrink-0 items-center rounded-plate border-2 border-letter bg-letter px-2.5 py-2 font-display text-[11px] max-[380px]:px-1.5 max-[380px]:text-[10px] max-[380px]:tracking-[0.06em] font-bold uppercase tracking-[0.1em] text-ground transition-colors hover:bg-transparent hover:text-letter sm:px-[18px] sm:py-[13px] sm:text-data sm:tracking-[0.14em] min-[900px]:ml-2'
          >
            Contact me
          </Link>
        </div>
      </div>
    </header>
  )
}
