import { createClient } from 'next-sanity'

import { apiVersion, dataset, projectId } from '../env'
import { createFixtureClient } from './fixtureClient'

/**
 * Preview client. Carries stega encoding so Visual Editing can map rendered
 * text back to Studio fields. Only used by `defineLive` (draft mode) — never
 * for published content, because stega injects invisible characters into
 * every string, which crawlers index and screen readers announce.
 */
export const client = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: true, // Set to false if statically generating pages, using ISR or tag-based revalidation
  stega: {
    studioUrl: process.env.VERCEL_URL ?
      `https://${process.env.VERCEL_URL}/studio` :
      `${process.env.NEXT_PUBLIC_BASE_URL}/studio`,
  }
})

/**
 * Content client for published pages. No stega, no token.
 *
 * `useCdn` is deliberately false: caching is Next's job here. Every fetch goes
 * through the Data Cache with a `post`/`project`/etc. tag, and the webhook at
 * `app/api/revalidate/route.ts` purges those tags on publish. Routing through
 * Sanity's CDN as well would add a second, unpurgeable ~60s cache in front of
 * the API, so a published change could stay stale even after revalidation.
 */
const liveContentClient = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: false,
  perspective: 'published',
})

/**
 * Test seam: `CONTENT_FIXTURE=full|empty` answers every published read from
 * `e2e/fixtures/<name>.json` instead of Sanity (see `./fixtureClient.ts`), so
 * layout tests build against known content. It must never reach a deployment,
 * where it would replace the live site's content, so this module refuses to
 * load when it is set on Vercel or set to anything but `full` or `empty`.
 */
const fixture = process.env.CONTENT_FIXTURE

if (fixture && process.env.VERCEL) {
  throw new Error('CONTENT_FIXTURE must never be set on Vercel')
}
if (fixture && fixture !== 'full' && fixture !== 'empty') {
  throw new Error(`CONTENT_FIXTURE must be "full" or "empty", got "${fixture}"`)
}

export const contentClient: typeof liveContentClient =
  fixture === 'full' || fixture === 'empty' ?
    (createFixtureClient(fixture) as unknown as typeof liveContentClient) :
    liveContentClient
