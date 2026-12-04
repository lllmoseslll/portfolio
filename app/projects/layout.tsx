import BackToTop from '@/components/site/BackToTop'
import SiteHeader from '@/components/site/SiteHeader'
import SiteFooter from '@/components/ui/SiteFooter'

/**
 * The shell of `/projects` and `/projects/<slug>`: the shared header and
 * footer around a plain `<main>`, and nothing else.
 *
 * It used to be a 45rem paper sheet, which suits a project page and is far too
 * narrow for the index, a row of two cards in a 75rem column (D22). The sheet
 * now belongs to `[slug]/page.tsx`, so the index is wide and a project is still
 * a page you read, on the same `--paper` the blog uses and the smoke faint
 * behind it.
 *
 * It is deliberately *not* `app/blog/`'s layout, and that is not tidiness. Next
 * merges metadata shallowly per top-level field, so a route nested under the
 * blog would inherit `alternates.types` — the RSS feed declaration — and every
 * project page would announce itself as part of a feed it is not in. The first
 * round hit that exact merge twice, with `alternates` and with `openGraph`.
 *
 * `.reading-room` marks the reading pages; nothing in globals.css reads it now
 * that the smoke replaced the ink plate.
 */
export default function ProjectLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className='reading-room flex min-h-[100svh] flex-col'>
      {/* The one header every page shares (D28), first in the tab order. */}
      <SiteHeader page='projects' />

      <main className='flex-1'>{children}</main>

      {/* The one footer, outside <main> so it is the page's contentinfo
          landmark (D28). */}
      <SiteFooter page='projects' />

      <BackToTop />
    </div>
  )
}
