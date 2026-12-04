import Image from 'next/image'
import Link from 'next/link'
import { ArrowRightIcon } from '@heroicons/react/24/solid'
import type { POSTS_QUERY_RESULT } from '@/sanity.types'
import { urlFor } from '@/sanity/lib/sanityImage'
import { readingTime } from '@/sanity/lib/readingTime'
import { formatPostDate } from './formatPostDate'

type ListPost = POSTS_QUERY_RESULT[number]

/**
 * Structural rather than `POSTS_QUERY_RESULT[number]`, so the related-posts strip
 * in Step 15 can pass its own narrower query result without a cast and without
 * `Any` (Risk 9). Only the fields the card actually renders are required.
 */
export type CardPost = {
  _id: string
  title: string | null
  slug: string | null
  excerpt: string | null
  coverImage: ListPost['coverImage']
  publishedAt: string | null
  body: ListPost['body']
  tags: ListPost['tags']
}

type Props = {
  post: CardPost
  /**
   * The index's first post: two columns, the cover on the left and a larger
   * title (`mk_d.py:725-734`). Everything else is the small card (`:540-546`).
   */
  wide?: boolean
  /**
   * "Latest" before the date on the wide card. Only the newest post of the
   * first page is the latest: page 2 and a tag listing lead with an older one.
   */
  latest?: boolean
  /**
   * The title's heading level. `h2` on the listings, where the page's `h1` is
   * the section word; `h3` on `/`, where the section word is the `h2`.
   */
  headingAs?: 'h2' | 'h3'
}

/**
 * One post in a listing.
 *
 * A `.surface` that takes the hover state (D35), drawn after `mk_d.py:540-546`
 * and `:725-734`: the cover, a mono line of date and reading time, the title,
 * the excerpt and a "Read post" cue. The card is one target: the title is the
 * link and stretches over the whole card (`after:absolute after:inset-0`), and
 * the tags, which are links of their own, sit above that layer. The design
 * wraps the card in a single `<a>`; that cannot hold here, because a tag is a
 * real filtered listing (Decision 6) and an anchor may not contain an anchor.
 *
 * Every part that depends on a field is optional, because every one of them is:
 * no cover, no excerpt, no date, no tags. No slug means no page to go to, and
 * the card is not drawn.
 */
export default function PostCard({
  post,
  wide = false,
  latest = false,
  headingAs: Heading = 'h2',
}: Props) {
  if (!post.slug) return null

  const { label: readLabel } = readingTime(post.body)
  const cover = post.coverImage?.asset ? post.coverImage : null
  const date = post.publishedAt ? formatPostDate(post.publishedAt) : ''
  const tags = (post.tags ?? []).filter(tag => tag.slug)

  return (
    <article
      className={`surface surface-hover group relative flex h-full w-full flex-col overflow-hidden text-letter ${
        wide && cover ? 'md:grid md:grid-cols-[1.2fr_1fr]' : ''
      }`}
    >
      {cover && (
        <div
          className={`relative border-b-2 border-letter bg-letter/10 ${
            wide
              ? 'h-72 md:h-auto md:min-h-[26.625rem] md:border-r-2 md:border-b-0'
              : 'h-[11.875rem]'
          }`}
        >
          <Image
            src={urlFor(cover).width(1200).height(wide ? 800 : 600).fit('crop').url()}
            alt={cover.alt ?? ''}
            fill
            sizes={
              wide
                ? '(max-width: 768px) 100vw, 700px'
                : '(max-width: 768px) 100vw, 420px'
            }
            className='plate-img-group object-cover'
          />
        </div>
      )}

      <div
        className={`flex flex-1 flex-col ${
          wide ? 'px-6 py-8 md:px-12 md:py-11' : 'p-6'
        }`}
      >
        <p className='font-mono text-data tracking-[0.1em] text-letter-muted'>
          {[wide && latest ? 'Latest' : null, date, readLabel]
            .filter(Boolean)
            .join(' · ')}
        </p>

        <Heading
          className={`mt-3.5 font-display font-black tracking-[-0.015em] ${
            wide
              ? 'text-[clamp(1.75rem,4vw,2.5rem)] leading-[1.1]'
              : 'text-[1.375rem] leading-tight'
          }`}
        >
          <Link
            href={`/blog/${post.slug}`}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {post.title}
          </Link>
        </Heading>

        {post.excerpt && (
          <p
            className={`font-body ${
              wide ? 'mt-4 text-body md:text-lg' : 'mt-2.5 text-[0.9375rem] leading-[1.55]'
            }`}
          >
            {post.excerpt}
          </p>
        )}

        {tags.length > 0 && (
          <ul
            aria-label='Tags'
            className={`flex flex-wrap gap-1.5 ${wide ? 'pt-[18px]' : 'pt-4'}`}
          >
            {tags.map(tag => (
              <li key={tag._id} className='relative z-10'>
                <Link
                  href={`/blog/tag/${tag.slug}`}
                  className='inline-block rounded-plate border border-letter/30 bg-letter/10 px-2.5 py-1.5 font-mono text-data whitespace-nowrap underline decoration-transparent decoration-2 underline-offset-4 transition-colors hover:decoration-current focus-visible:decoration-current'
                >
                  {tag.title}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {/* The cue, not a second link: the title already is one, over the whole
            card. Drawn as the design's `.lnk` (`mk_d.py:147`). */}
        <span
          aria-hidden='true'
          className={`mt-auto inline-flex items-center gap-2 self-start font-display text-data font-semibold tracking-[0.16em] uppercase ${
            wide ? 'pt-6' : 'pt-5'
          }`}
        >
          Read post
          <ArrowRightIcon className='h-3.5 w-3.5' />
        </span>
      </div>
    </article>
  )
}
