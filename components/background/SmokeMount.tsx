'use client'

import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'

/**
 * Client boundary for the page's two layers of decoration, in paint order:
 *
 *  1. the pattern (`.pattern`, z-index -2): scattered pieces of the logo. It
 *     is in the server HTML, so it is there from first paint and does not wait
 *     for the smoke, and it is a plain div with a CSS background, so it costs
 *     no script. It shows whether or not the smoke runs (reduced motion,
 *     Save-Data, paused, no WebGL2): without it those pages would be bare
 *     ground.
 *  2. the smoke (z-index -1), loaded with `ssr: false` so it is never in the
 *     server HTML and cannot delay first paint or become the LCP element: it
 *     is decoration, and the page has to be readable before it arrives.
 *
 * `next/dynamic` with `ssr: false` is not allowed inside a Server Component in
 * the App Router, which is the only reason this wrapper exists;
 * `app/layout.tsx` is a Server Component and renders this instead.
 *
 * Both are direct children of <body>, because their negative `z-index` has to
 * resolve against the root stacking context. Neither is drawn on the Studio,
 * which is a tool and not a page of the site.
 */
const Smoke = dynamic(() => import('./Smoke'), { ssr: false })

export default function SmokeMount() {
  const pathname = usePathname()
  if ((pathname ?? '').startsWith('/studio')) return null
  return (
    <>
      <div className='pattern' aria-hidden='true' />
      <Smoke />
    </>
  )
}
