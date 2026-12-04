import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PostList from '@/components/blog/PostList'
import { feedAlternate } from '@/components/blog/feed'
import { getPosts, getTags } from '@/sanity/lib/FetchData/FetchData'

export const revalidate = 3600

/** Generous enough that a tag listing never needs its own pagination. */
const TAG_LIMIT = 200

type Params = { params: Promise<{ slug: string }> }

/**
 * A tag listing.
 *
 * Deliberately unpaginated: a tag is naturally bounded, and paginating it would
 * add a fourth route whose only job is to make a handful of posts reachable. One
 * page showing every post with the tag has nothing unreachable on it, which is
 * the property that actually matters.
 *
 * Only tags that a visible post actually uses get a page — `getTags` withholds
 * empty ones, so this never prerenders a listing with nothing on it.
 */
export async function generateStaticParams() {
  const tags = await getTags()
  return tags
    .filter(tag => tag.slug)
    .map(tag => ({ slug: tag.slug as string }))
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const tag = (await getTags()).find(t => t.slug === slug)
  if (!tag) return {}

  const title = `${tag.title} — writing`
  const description =
    tag.description ?? `Posts tagged ${tag.title} by Moses Peter.`

  return {
    title,
    description,
    alternates: { canonical: `/blog/tag/${slug}`, types: feedAlternate },
    openGraph: { title, description, url: `/blog/tag/${slug}`, type: 'website' },
  }
}

export default async function TagPage({ params }: Params) {
  const { slug } = await params
  const tags = await getTags()

  // A tag with no visible posts is a 404 rather than an empty listing: the URL
  // describes a set that does not exist.
  if (!tags.some(tag => tag.slug === slug)) notFound()

  const posts = await getPosts({ tag: slug, limit: TAG_LIMIT })

  return (
    <PostList
      posts={posts}
      tags={tags}
      count={posts.length}
      activeTag={slug}
    />
  )
}
