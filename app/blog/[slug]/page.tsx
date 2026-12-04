import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PortableBody from '@/components/blog/PortableBody'
import PostCard from '@/components/blog/PostCard'
import TableOfContents from '@/components/blog/TableOfContents'
import { extractHeadings } from '@/components/blog/headings'
import { formatPostDate } from '@/components/blog/formatPostDate'
import PostJsonLd from '@/components/seo/PostJsonLd'
import { feedAlternate } from '@/components/blog/feed'
import {
  getAllPostSlugs,
  getPost,
  getRelatedPosts,
} from '@/sanity/lib/FetchData/FetchData'
import { getPostPreview } from '@/sanity/lib/preview'
import { readingTime } from '@/sanity/lib/readingTime'
import { urlFor } from '@/sanity/lib/sanityImage'

export const revalidate = 3600

type Params = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  const slugs = await getAllPostSlugs()
  return slugs
    .filter(entry => entry.slug)
    .map(entry => ({ slug: entry.slug as string }))
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const post = await getPost(slug)
  if (!post) return {}

  const title = post.seo?.metaTitle ?? post.title ?? 'Post'
  const description = post.seo?.metaDescription ?? post.excerpt ?? undefined
  const url = `/blog/${slug}`
  const published = post.publishedAt ?? undefined
  const modified = post.updatedAt ?? post.publishedAt ?? undefined

  return {
    title,
    description,
    alternates: { canonical: url, types: feedAlternate },
    // seo.noIndex is honoured here rather than anywhere else, so a post can be
    // reachable by link without entering the index.
    robots: post.seo?.noIndex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: 'article',
      url,
      title,
      description,
      publishedTime: published,
      modifiedTime: modified,
      authors: ['Moses Peter'],
      tags: post.tags?.map(tag => tag.title ?? '').filter(Boolean),
      // The cover image is deliberately not the social card. `opengraph-image`
      // in this segment renders the Signwriter card instead, for two reasons:
      // a card generated from the title is guaranteed to stay under WhatsApp's
      // ~300 KB drop threshold where a photograph is not, and a post with no
      // cover would otherwise share with no card at all. Declaring `images`
      // here would emit a second `og:image` and WhatsApp reads only the first.
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  }
}

export default async function PostPage({ params }: Params) {
  const { slug } = await params

  // Two fetch paths, and the branch is the whole point. `getPost` is published
  // only and cached; `getPostPreview` goes through defineLive's sanityFetch,
  // which resolves the drafts perspective. Without this branch draft mode would
  // switch on and still show the published page — the cookie alone changes
  // nothing about which documents a published-perspective client can see.
  const { isEnabled: isDraftMode } = await draftMode()
  const post = isDraftMode
    ? await getPostPreview(slug)
    : await getPost(slug)

  // Both fetchers return null for a miss and for a Sanity outage, so both land
  // on a 404 rather than a 500.
  if (!post) notFound()

  const headings = extractHeadings(post.body)
  const { label: readLabel, words } = readingTime(post.body)
  const tagIds = (post.tags ?? []).map(tag => tag._id)
  const related = await getRelatedPosts(slug, tagIds)
  const cover = post.coverImage?.asset ? post.coverImage : null

  return (
    <div className='flex justify-center px-4 py-6 md:px-6 md:py-10'>
      {/* The sheet (D22), moved here from the blog layout so the index can be
          wide. Sized so the prose inside it lands at the ~68ch the plan asks
          for: 45rem minus the 2.5rem gutters leaves 640px, and Newsreader's `0`
          advances 9.48px at this size, so the measure is ~67.5 characters.

          Deliberately a plain length rather than `max-w-[Nch]`. A `ch` here
          resolves against the sheet's inherited 16px, while the prose runs at
          17px: the first attempt read `max-w-[72ch]` and measured 60ch, a
          number that looked right in the markup and was wrong on screen.

          `break-words` is on the sheet rather than on each text component,
          because it is the sheet that has to hold: at 320px this column is
          248px wide, and one unbroken URL in a paragraph is several times that.
          It inherits, so paragraphs, list items, headings, excerpts and card
          titles are all covered by the one declaration. `overflow-wrap:
          break-word` breaks only a word that would overflow on its own, so
          ordinary prose is unaffected, and code blocks carry their own
          `overflow-x-auto` scroller. */}
      <article className='w-full max-w-[45rem] break-words rounded-plate border-2 border-letter bg-paper px-5 py-8 text-paper-ink md:px-10 md:py-12'>
      {/* Structured data is withheld in draft mode: the graph would describe a
          post that is not published, and a preview is not a page to be indexed. */}
      {!isDraftMode && <PostJsonLd post={post} wordCount={words} />}

      <header>
        <h1 className='font-display text-banner leading-[1.05] text-paper-ink'>
          {post.title}
        </h1>

        <div className='mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-data uppercase text-paper-ink/70'>
          {post.publishedAt && (
            <time dateTime={post.publishedAt}>
              {formatPostDate(post.publishedAt)}
            </time>
          )}
          <span aria-hidden='true'>&middot;</span>
          <span>{readLabel}</span>
          {post.updatedAt && post.updatedAt !== post.publishedAt && (
            <>
              <span aria-hidden='true'>&middot;</span>
              <span>Updated {formatPostDate(post.updatedAt)}</span>
            </>
          )}
        </div>

        {post.tags && post.tags.length > 0 && (
          <ul className='mt-4 flex flex-wrap gap-2'>
            {post.tags.map(
              tag =>
                tag.slug && (
                  <li key={tag._id}>
                    <Link
                      href={`/blog/tag/${tag.slug}`}
                      className='inline-block rounded-chip border border-paper-ink/30 px-3 py-1 font-mono text-data uppercase text-paper-ink/80 transition-colors hover:border-crane hover:text-crane'
                    >
                      {tag.title}
                    </Link>
                  </li>
                ),
            )}
          </ul>
        )}

        {post.excerpt && (
          <p className='mt-5 font-body text-panel leading-snug text-paper-ink/85'>
            {post.excerpt}
          </p>
        )}

        {cover && (
          <Image
            src={urlFor(cover).width(1400).height(788).fit('crop').url()}
            alt={cover.alt ?? ''}
            width={1400}
            height={788}
            sizes='(max-width: 768px) 100vw, 640px'
            preload
            className='mt-7 h-auto w-full rounded-plate border-2 border-paper-ink/25'
          />
        )}
      </header>

      <hr className='my-8 border-t-2 border-paper-ink/15' />

      <TableOfContents headings={headings} />

      {post.body && <PortableBody body={post.body} headings={headings} />}

      {related.length > 0 && (
        <section
          aria-labelledby='related-heading'
          className='mt-14 border-t-2 border-paper-ink/15 pt-8'
        >
          <h2
            id='related-heading'
            className='font-mono text-data uppercase tracking-[0.2em] text-paper-ink/70'
          >
            Related
          </h2>
          {/* The related query projects exactly PostCard's structural prop
              type, so each item passes straight through — no cast, no `Any`. */}
          <div className='mt-6 flex flex-col gap-7'>
            {related.map(item => (
              <PostCard key={item._id} post={item} />
            ))}
          </div>
        </section>
      )}

      <nav className='mt-12 border-t-2 border-paper-ink/15 pt-6'>
        <Link
          href='/blog'
          className='inline-block rounded-plate border-2 border-paper-ink px-4 py-2 font-display text-note uppercase tracking-[0.2em] text-paper-ink transition-colors hover:border-crane hover:text-crane'
        >
          &larr; All posts
        </Link>
      </nav>
      </article>
    </div>
  )
}
