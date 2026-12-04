import type { Metadata } from 'next'

export const FEED_PATH = '/blog/rss.xml'
export const FEED_TITLE = 'Writing — Moses Peter'

/**
 * The RSS `<link rel="alternate">`, spread into every blog page's `alternates`.
 *
 * It cannot live in the layout alone. Next merges `metadata` shallowly per
 * top-level field, so a page that sets `alternates: { canonical }` REPLACES the
 * layout's `alternates` outright — which silently dropped the feed link from
 * /blog, the one page a reader's feed client actually looks at. The layout still
 * declares it for routes that set no alternates of their own; this constant is
 * what keeps the pages that do from erasing it.
 */
export const feedAlternate: NonNullable<Metadata['alternates']>['types'] = {
  'application/rss+xml': [{ url: FEED_PATH, title: FEED_TITLE }],
}
