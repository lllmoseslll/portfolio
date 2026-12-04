import Link from 'next/link'
import { ArrowRightIcon } from '@heroicons/react/24/solid'
import type { RECENT_POSTS_QUERY_RESULT } from '@/sanity.types'
import { BLOG_COPY } from '@/components/site/copy'
import { LINKS } from '@/components/site/links'
import PostCard from './blog/PostCard'
import { lnk } from './ui/lnk'
import Section from './ui/Section'

type Props = {
  posts: RECENT_POSTS_QUERY_RESULT
  /** Standfirst and place in the page (`05 / 06`), both set by app/page.tsx. */
  standfirst: string
  number: string
}

/**
 * The blog's entry point on the portfolio.
 *
 * `/` is the highest-authority page on the site, and without a link from it the
 * blog receives no internal link equity and no visitor stumbles into it
 * (Decision 6). Every link here is a real `<a href>` — `next/link` renders one —
 * rather than a click handler, because a handler is invisible to a crawler and
 * unusable with JavaScript disabled, which is the exact case this exists to
 * serve.
 *
 * Three cards in a row from 900px, one column below (`mk_d.py:627`), each the
 * `/blog` index's own small card (`PostCard`, `mk_d.py:540-546`): the cover when
 * the post has one and nothing in its place when it has not (D25), the date and
 * reading time, the title, the excerpt and a "Read post" cue. Using the index's
 * card means the two lists cannot drift apart. "View more" in the heading and
 * "See all posts" under the cards both go to `/blog` (`:626`, `:628`).
 *
 * The section is always drawn, numbered like the others. With no posts yet it
 * holds one card in the design's own surface ("First posts are on the way") in
 * place of the three, and the same two links on to `/blog`, so the blog is never
 * a section that is there on one visit and missing on the next.
 *
 * A server component, and the only section on `/` that is one. The others are
 * client components for their scroll animations; this one is a list of links
 * and has nothing to animate, so it ships no JavaScript of its own. Reading time
 * is measured on the server from the same word count the blog uses and only the
 * rendered string survives into the HTML.
 *
 * It stays in the poster world rather than borrowing the reading room's
 * `--paper`: this is a signpost to the blog, not a piece of it, and the switch
 * from poster to reading room is supposed to happen when you cross into `/blog`.
 */
export default function Writing({ posts, standfirst, number }: Props) {
  return (
    <div className='relative'>
      {/* "Blog", matching the nav item that points here — a control and its
          destination calling themselves different things is the reader's
          problem, not a synonym. `/blog` keeps the name "Writing" for its own
          title, its metadata and the feed. */}
      <Section
        headingId='blog-heading'
        word='Blog'
        standfirst={standfirst}
        number={number}
        // Three cards stacked are taller than a phone's screen, so under 900px
        // the section grows with them instead of clipping (as About and
        // Experience do).
        className='max-[899px]:!h-auto'
        action={
          // Under 640px the heading has no room for it, and "See all posts"
          // below the cards is the same way out.
          <Link
            href={LINKS.blog}
            data-view-more=''
            className={`${lnk} max-[639px]:hidden`}
          >
            {BLOG_COPY.viewMore}
            <ArrowRightIcon aria-hidden='true' className='h-3.5 w-3.5' />
          </Link>
        }
      >
        {/* One column under 900px, three from it. Side by side the cards share
            a row, and the card is `h-full` inside its `<li>`, so cards with
            excerpts of different lengths, or one with no cover, are still the
            same height. Stacked they are each their own height. */}
        {posts.length > 0 ? (
          <ul
            data-recent-posts=''
            className='grid w-full list-none grid-cols-1 gap-5 p-0 min-[900px]:grid-cols-3'
          >
            {posts.map(post => (
              <li key={post._id} className='flex'>
                {/* The recent-posts query does not project tags, and the home
                    card does not draw them (`mk_d.py:540-546`). The card's
                    title is an `h3` here: the section word above it is the
                    `h2`. */}
                <PostCard post={{ ...post, tags: [] }} headingAs='h3' />
              </li>
            ))}
          </ul>
        ) : (
          // No posts yet: one surface card, as `/blog`'s own empty screen draws
          // it, saying what is coming. Not a list: there is nothing to list.
          <div
            data-blog-empty=''
            className='surface w-full px-6 py-8 min-[900px]:px-11 min-[900px]:py-10'
          >
            <h3 className='font-display text-[clamp(1.375rem,2.2vw,1.75rem)] leading-[1.15] font-black tracking-[-0.01em]'>
              {BLOG_COPY.emptyTitle}
            </h3>
            <p className='mt-3 max-w-[40rem] font-body text-body'>
              {BLOG_COPY.emptyLine}
            </p>
          </div>
        )}

        <div className='flex justify-center pt-[18px] min-[900px]:pt-[clamp(1rem,3.4vh,2.125rem)]'>
          <Link href={LINKS.blog} data-see-all-posts='' className='btn'>
            {BLOG_COPY.seeAll}
            <ArrowRightIcon aria-hidden='true' className='h-4 w-4' />
          </Link>
        </div>
      </Section>
    </div>
  )
}
