import Link from 'next/link'
import { ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/solid'
import { LINKS } from '@/components/site/links'
import { BLOG_PAGE, postCount } from '@/components/site/copy'
import SectionWord from '@/components/ui/SectionWord'
import { lnk } from '@/components/ui/lnk'
import PostCard, { type CardPost } from './PostCard'
import type { TAGS_QUERY_RESULT } from '@/sanity.types'

type Props = {
  posts: CardPost[]
  tags: TAGS_QUERY_RESULT
  /** How many posts the listing is of: all of them, or the tag's. */
  count: number
  /** Slug of the tag currently filtering the list, if any. */
  activeTag?: string
  /** 1-based. Omitted on tag listings, which are not paginated. */
  page?: number
  totalPages?: number
}

/** The design's small button (`mk_d.py:138`, `.btn.s`): a step smaller. */
const small = 'px-[18px] py-[11px] text-xs'

/**
 * The blog index body, shared by /blog, /blog/page/[page] and
 * /blog/tag/[slug].
 *
 * Laid out after `site-design-version-D/source/mk_d.py:716-741`: a back link,
 * the section word as the page's `<h1>` over the headline and the count, the tag
 * row, the newest post as a wide card, the rest three to a row, and the paging.
 *
 * Every filter and every page step is an `<a href>` to a real route, not client
 * state. That is a requirement rather than a preference: a JS-only filter is
 * invisible to a crawler, and a `?tag=` search param would opt the whole route
 * out of static generation in the App Router — the two things this step is meant
 * to deliver would cancel each other out.
 */
export default function PostList({
  posts,
  tags,
  count,
  activeTag,
  page = 1,
  totalPages = 1,
}: Props) {
  const activeTitle = activeTag
    ? (tags.find(t => t.slug === activeTag)?.title ?? activeTag)
    : null
  const description = activeTag
    ? tags.find(t => t.slug === activeTag)?.description
    : null
  const [first, ...rest] = posts
  // "Latest" is only true of the newest post. `getPosts` puts a featured post
  // first whatever its date, so the first card is the latest only when no other
  // post on the first page is newer. Page 2 and a tag listing never are.
  const time = (iso: string | null) => (iso ? Date.parse(iso) : 0)
  const latest =
    !activeTag &&
    page === 1 &&
    first !== undefined &&
    posts.every(post => time(post.publishedAt) <= time(first.publishedAt))

  return (
    <div className='mx-auto w-full max-w-[75rem] px-gutter pt-12 pb-20 md:pt-16 md:pb-24'>
      <Link href='/' className={lnk}>
        <ArrowLeftIcon aria-hidden='true' className='h-3.5 w-3.5' />
        Home
      </Link>

      <div className='mt-8 flex flex-col gap-4 md:mt-[34px] md:flex-row md:items-end md:justify-between md:gap-16'>
        <div>
          <SectionWord as='h1' id='blog-heading'>
            Blog
          </SectionWord>
          <p className='mt-5 font-display text-[clamp(2rem,6.2vw,4rem)] leading-none font-black tracking-[-0.025em] md:mt-[22px]'>
            {BLOG_PAGE.headline}
          </p>
        </div>
        <p
          data-post-count=''
          className='font-mono text-data tracking-[0.1em] whitespace-nowrap text-letter-muted md:mb-1.5'
        >
          {postCount(count)}
        </p>
      </div>

      {activeTag && (
        <p className='mt-6 font-body text-body'>
          {description ?? `Posts tagged ${activeTitle}.`}
        </p>
      )}

      {tags.length > 0 && (
        <nav aria-label='Filter posts by tag' className='mt-7'>
          <ul className='flex flex-wrap gap-2'>
            <li>
              <Link
                href='/blog'
                aria-current={!activeTag ? 'page' : undefined}
                className={`${!activeTag ? 'btn' : 'btn-outline'} ${small}`}
              >
                All
              </Link>
            </li>
            {tags.map(
              tag =>
                tag.slug && (
                  <li key={tag._id}>
                    <Link
                      href={`/blog/tag/${tag.slug}`}
                      aria-current={tag.slug === activeTag ? 'page' : undefined}
                      className={`${
                        tag.slug === activeTag ? 'btn' : 'btn-outline'
                      } ${small}`}
                    >
                      {tag.title}{' '}
                      <span className='opacity-70'>{tag.count}</span>
                    </Link>
                  </li>
                ),
            )}
          </ul>
        </nav>
      )}

      {!first ? (
        /* An empty screen is an invitation, not an apology. It names what is
           coming and offers the one thing there is to do instead. */
        <div className='surface mt-9 px-6 py-8 md:px-11 md:py-10'>
          <h2 className='font-display text-2xl font-black md:text-3xl'>
            The first post is on its way
          </h2>
          <p className='mt-3 max-w-[40rem] font-body text-body'>
            {activeTag
              ? 'Nothing carries this tag yet.'
              : 'Notes on the things I build — how they were put together and what I would do differently.'}{' '}
            The work they come out of is already on the portfolio.
          </p>
          <Link href={LINKS.projects} className='btn-outline mt-6'>
            See the projects
            <ArrowRightIcon aria-hidden='true' className='h-4 w-4' />
          </Link>
        </div>
      ) : (
        <>
          <div className='mt-9'>
            <PostCard post={first} wide latest={latest} />
          </div>

          {rest.length > 0 && (
            <ul className='mt-7 grid gap-6 md:grid-cols-2 lg:grid-cols-3'>
              {rest.map(post => (
                <li key={post._id} className='flex'>
                  <PostCard post={post} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {totalPages > 1 && (
        /* Wraps, because at 320px it could not do otherwise: the counter and
           the two buttons are wider than the 280px the column leaves there. */
        <nav
          aria-label='Blog pages'
          className='mt-12 flex flex-wrap items-center justify-between gap-x-4 gap-y-4 border-t-2 border-letter pt-6'
        >
          <span className='font-mono text-data tracking-[0.1em] text-letter-muted'>
            Page {page} of {totalPages}
          </span>

          <div className='flex flex-wrap gap-3'>
            {page > 1 && (
              <Link
                href={page === 2 ? '/blog' : `/blog/page/${page - 1}`}
                rel='prev'
                className='btn-outline'
              >
                <ArrowLeftIcon aria-hidden='true' className='h-4 w-4' />
                Newer posts
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/blog/page/${page + 1}`}
                rel='next'
                className='btn-outline'
              >
                Older posts
                <ArrowRightIcon aria-hidden='true' className='h-4 w-4' />
              </Link>
            )}
          </div>
        </nav>
      )}
    </div>
  )
}
