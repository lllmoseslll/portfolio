import { ImageResponse } from 'next/og'
import { formatPostDate } from '@/components/blog/formatPostDate'
import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  SignwriterCard,
  loadOgFonts,
  ogDomain,
} from '@/components/og/card'
import { getAllPostSlugs, getPost } from '@/sanity/lib/FetchData/FetchData'
import { readingTime } from '@/sanity/lib/readingTime'

/**
 * The per-post card.
 *
 * `generateStaticParams` is repeated here rather than inherited from the page:
 * an image route is a route of its own, so without it every card would be
 * rendered on demand at request time instead of falling out of the build with
 * the post it belongs to. It is the same query the page uses, so the two lists
 * cannot drift.
 */

export const alt = 'Moses Peter — writing'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export async function generateStaticParams() {
  const slugs = await getAllPostSlugs()
  return slugs
    .filter(entry => entry.slug)
    .map(entry => ({ slug: entry.slug as string }))
}

export default async function PostOpengraphImage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = await getPost(slug)

  /* No `notFound()` here. The page owns the 404; an image route that threw
     would leave the post page emitting an `og:image` URL that returns an
     error, which is exactly the state that makes a scraper show no card at
     all. A missing post renders the site's own card instead. */
  const title = post?.title ?? 'Writing'
  const published = post?.publishedAt ? formatPostDate(post.publishedAt) : null
  const read = post?.body ? readingTime(post.body).label : null

  return new ImageResponse(
    (
      <SignwriterCard
        kicker='Writing'
        title={title}
        meta={[published, read]}
        domain={ogDomain()}
      />
    ),
    { ...size, fonts: await loadOgFonts() },
  )
}
