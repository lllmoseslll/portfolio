/**
 * This route is responsible for the built-in authoring environment using Sanity Studio.
 * All routes under your studio path is handled by this file using Next.js' catch-all routes:
 * https://nextjs.org/docs/routing/dynamic-routes#catch-all-routes
 *
 * You can learn more about the next-sanity package here:
 * https://github.com/sanity-io/next-sanity
 */

import type { Metadata } from 'next'
import { NextStudio } from 'next-sanity/studio'
import { metadata as studioMetadata, viewport } from 'next-sanity/studio'
import config from '../../../sanity.config'

export const dynamic = 'force-static'

export { viewport }

// robots.ts already disallows /studio, but that only asks well-behaved crawlers
// not to fetch it. This keeps the page out of the index even if it is reached
// some other way — a linked or shared Studio URL, for instance.
export const metadata: Metadata = {
  ...studioMetadata,
  robots: { index: false, follow: false },
}

export default function StudioPage() {
  return <NextStudio config={config} />
}
