import type { POST_QUERY_RESULT } from '@/sanity.types'
import { urlFor } from '@/sanity/lib/sanityImage'

const siteUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'

/** The `@id` minted by components/seo/JsonLd.tsx on the home page. */
export const PERSON_ID = `${siteUrl}/#person`

type Post = NonNullable<POST_QUERY_RESULT>

type Props = {
  post: Post
  /** Word count, so the graph agrees with the reading time on the page. */
  wordCount: number
}

/**
 * `BlogPosting` and `BreadcrumbList` for a post.
 *
 * `author` and `publisher` are `@id` references to the `Person` node the home
 * page emits, rather than a second inline copy of it. That is the point of using
 * `@id`: a crawler resolves both to one entity, where two inline copies that
 * drift apart describe two different people with the same name.
 *
 * Emitted as one script with `@graph` so the two nodes are unambiguously part of
 * the same document rather than two unrelated blocks.
 */
export default function PostJsonLd({ post, wordCount }: Props) {
  const url = `${siteUrl}/blog/${post.slug}`
  const person = { '@id': PERSON_ID }

  const image = post.coverImage?.asset
    ? urlFor(post.coverImage).width(1200).height(630).fit('crop').url()
    : undefined

  const blogPosting = {
    '@type': 'BlogPosting',
    '@id': `${url}#post`,
    headline: post.seo?.metaTitle ?? post.title,
    ...(post.excerpt && { description: post.excerpt }),
    url,
    // mainEntityOfPage tells a crawler this article *is* the page's subject,
    // rather than something merely mentioned on it.
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    ...(post.publishedAt && { datePublished: post.publishedAt }),
    // Falls back to publishedAt: schema.org treats a missing dateModified as
    // unknown, but a dateModified that moves on every build is actively
    // misleading about how often the post changes.
    ...((post.updatedAt ?? post.publishedAt) && {
      dateModified: post.updatedAt ?? post.publishedAt,
    }),
    author: person,
    publisher: person,
    ...(image && { image }),
    ...(wordCount > 0 && { wordCount }),
    ...(post.tags &&
      post.tags.length > 0 && {
        keywords: post.tags
          .map(tag => tag.title)
          .filter((title): title is string => Boolean(title))
          .join(', '),
      }),
    inLanguage: 'en',
  }

  const breadcrumbs = {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumbs`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Writing',
        item: `${siteUrl}/blog`,
      },
      // The last crumb carries no `item`: it is the current page, and linking a
      // breadcrumb to itself is what Google's own guidance tells you not to do.
      { '@type': 'ListItem', position: 3, name: post.title },
    ],
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [blogPosting, breadcrumbs],
  }

  return (
    <script
      type='application/ld+json'
      // Built from typed Sanity fields, never raw user HTML. `<` is escaped so a
      // string containing "</script>" cannot break out of the block.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(graph).replace(/</g, '\\u003c'),
      }}
    />
  )
}
