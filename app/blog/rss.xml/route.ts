import { getPosts } from '@/sanity/lib/FetchData/FetchData'

const siteUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'

export const revalidate = 3600

/** Generous enough that the feed is never truncated in practice. */
const FEED_LIMIT = 50

/**
 * Escapes text for XML character data.
 *
 * `&` has to go first, or the ampersands introduced by the later replacements
 * get escaped a second time and the feed renders "&amp;lt;". Apostrophes and
 * quotes are escaped too: they are only strictly required inside attributes, but
 * a single helper used everywhere is what keeps a stray quote from silently
 * invalidating the document.
 */
function xml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * RSS 2.0 requires RFC-822 dates, not ISO-8601.
 *
 * `toUTCString()` produces exactly that form ("Wed, 30 Jul 2026 12:00:00 GMT"),
 * so this is deliberate rather than a lazy substitute for toISOString.
 */
function rfc822(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : new Date()
  return (Number.isNaN(date.getTime()) ? new Date() : date).toUTCString()
}

export async function GET() {
  const posts = await getPosts({ limit: FEED_LIMIT, offset: 0 })

  const items = posts
    .filter(post => post.slug)
    .map(post => {
      const url = `${siteUrl}/blog/${post.slug}`
      return `    <item>
      <title>${xml(post.title ?? 'Untitled')}</title>
      <link>${xml(url)}</link>
      <guid isPermaLink="true">${xml(url)}</guid>
      <pubDate>${rfc822(post.publishedAt)}</pubDate>
${post.excerpt ? `      <description>${xml(post.excerpt)}</description>\n` : ''}${(post.tags ?? [])
        .map(tag =>
          tag.title ? `      <category>${xml(tag.title)}</category>\n` : '',
        )
        .join('')}    </item>`
    })
    .join('\n')

  // `atom:link rel="self"` is required for a valid RSS 2.0 feed by the W3C
  // validator, and lastBuildDate reflects the newest post rather than the build
  // clock so it does not churn on every revalidation.
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml('Writing — Moses Peter')}</title>
    <link>${xml(`${siteUrl}/blog`)}</link>
    <description>${xml('Notes on building for the web — React, Next.js, TypeScript, and what holds up on a slow connection.')}</description>
    <language>en</language>
    <lastBuildDate>${rfc822(posts[0]?.publishedAt)}</lastBuildDate>
    <atom:link href="${xml(`${siteUrl}/blog/rss.xml`)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`

  return new Response(feed, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
