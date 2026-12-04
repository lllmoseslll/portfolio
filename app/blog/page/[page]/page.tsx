import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import PostList from '@/components/blog/PostList'
import { feedAlternate } from '@/components/blog/feed'
import {
  POSTS_PER_PAGE,
  getPostCount,
  getPosts,
  getTags,
} from '@/sanity/lib/FetchData/FetchData'

export const revalidate = 3600

type Params = { params: Promise<{ page: string }> }

/**
 * Pages 2..n of the index.
 *
 * A path segment rather than `?page=`, because reading a search param opts the
 * route out of static generation — and the step requires both crawlable paging
 * links and a static build.
 */
export async function generateStaticParams() {
  const count = await getPostCount()
  const totalPages = Math.ceil(count / POSTS_PER_PAGE)
  // Page 1 lives at /blog, so this range starts at 2. An empty blog produces no
  // params at all, which is correct: there is no page 2 to prerender.
  return Array.from({ length: Math.max(0, totalPages - 1) }, (_, i) => ({
    page: String(i + 2),
  }))
}

const parsePage = (raw: string): number | null => {
  // Reject anything that is not a plain positive integer, so /blog/page/01 and
  // /blog/page/2e1 cannot render a duplicate of a real page under a second URL.
  if (!/^[1-9][0-9]*$/.test(raw)) return null
  return Number(raw)
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { page: raw } = await params
  const page = parsePage(raw)
  if (!page) return {}

  return {
    title: `Writing — page ${page}`,
    description:
      'Notes on building for the web — React, Next.js, TypeScript, and what holds up on a slow connection.',
    alternates: { canonical: `/blog/page/${page}`, types: feedAlternate },
    // Deeper pages are crawlable but not worth indexing in their own right;
    // the posts they link to are what should rank.
    robots: { index: false, follow: true },
  }
}

export default async function BlogPage({ params }: Params) {
  const { page: raw } = await params
  const page = parsePage(raw)
  if (!page) notFound()

  // Page 1 has a canonical home at /blog; serving it here as well would be a
  // duplicate.
  if (page === 1) redirect('/blog')

  const count = await getPostCount()
  const totalPages = Math.max(1, Math.ceil(count / POSTS_PER_PAGE))
  if (page > totalPages) notFound()

  const [posts, tags] = await Promise.all([
    getPosts({ limit: POSTS_PER_PAGE, offset: (page - 1) * POSTS_PER_PAGE }),
    getTags(),
  ])

  return (
    <PostList
      posts={posts}
      tags={tags}
      count={count}
      page={page}
      totalPages={totalPages}
    />
  )
}
