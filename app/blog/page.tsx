import type { Metadata } from 'next'
import PostList from '@/components/blog/PostList'
import { feedAlternate } from '@/components/blog/feed'
import {
  POSTS_PER_PAGE,
  getPostCount,
  getPosts,
  getTags,
} from '@/sanity/lib/FetchData/FetchData'

export const revalidate = 3600

/**
 * `generateMetadata` rather than a static export, purely so the index can
 * noindex itself while it is empty. A listing with nothing on it is thin
 * content, and having it indexed in that state is worse than not being indexed
 * at all — it teaches a crawler that this URL has nothing on it. The canonical
 * still points here so the page is ready to be indexed the moment a post lands.
 */
export async function generateMetadata(): Promise<Metadata> {
  const count = await getPostCount()
  const title = 'Writing'
  const description =
    'Notes on building for the web — React, Next.js, TypeScript, and what holds up on a slow connection.'

  return {
    title,
    description,
    alternates: { canonical: '/blog', types: feedAlternate },
    openGraph: { title, description, url: '/blog', type: 'website' },
    robots: count === 0 ? { index: false, follow: true } : undefined,
  }
}

export default async function BlogIndex() {
  const [posts, tags, count] = await Promise.all([
    getPosts({ limit: POSTS_PER_PAGE, offset: 0 }),
    getTags(),
    getPostCount(),
  ])

  return (
    <PostList
      posts={posts}
      tags={tags}
      count={count}
      page={1}
      totalPages={Math.max(1, Math.ceil(count / POSTS_PER_PAGE))}
    />
  )
}
