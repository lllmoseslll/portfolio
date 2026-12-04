import type { Metadata } from 'next'
import BackToTop from '@/components/site/BackToTop'
import SiteHeader from '@/components/site/SiteHeader'
import SiteFooter from '@/components/ui/SiteFooter'

/**
 * Feed discovery for every route under /blog.
 *
 * `alternates.types` is what emits `<link rel="alternate" type="application/
 * rss+xml">`. Declared on the layout so a reader's feed client finds it from any
 * blog URL, not only the index.
 */
export const metadata: Metadata = {
  alternates: {
    types: {
      'application/rss+xml': [
        { url: '/blog/rss.xml', title: 'Writing — Moses Peter' },
      ],
    },
  },
}

/**
 * The shell of `/blog`, `/blog/page/<n>`, `/blog/tag/<slug>` and a post: the
 * shared header and footer around a plain `<main>`, and nothing else.
 *
 * It used to be the reading room itself, a 45rem sheet of `--paper` laid on the
 * page background, and that suits a post and is far too narrow for the index, a row of
 * three cards in a 75rem column (D22). The sheet now belongs to
 * `[slug]/page.tsx`, so the index is wide and a post is still a page you read,
 * on the same `--paper` (16.48:1 light, 14.44:1 dark: 1,200 words of serif on
 * saturated signal would be fatiguing, which is why body copy gets paper and
 * the surround keeps the identity, Decision 4).
 *
 * `.reading-room` marks the reading pages; nothing in `globals.css` reads it
 * now that the smoke (faint behind the paper) replaced the ink plate.
 */
export default function BlogLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className='reading-room flex min-h-[100svh] flex-col'>
      {/* The one header every page shares (D28). First in the DOM, so it is
          first in the tab order, and its menu reaches every section of `/`. */}
      <SiteHeader page='blog' />

      <main className='flex-1'>{children}</main>

      {/* The one footer, outside <main>, so it is the page's contentinfo
          landmark (D28). */}
      <SiteFooter page='blog' />

      <BackToTop />
    </div>
  )
}
