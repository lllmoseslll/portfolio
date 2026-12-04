import type {
  ALL_SKILLS_QUERY_RESULT,
  ALL_SOCIALS_QUERY_RESULT,
  PAGE_INFO_QUERY_RESULT,
} from '@/sanity.types'
import { urlFor } from '@/sanity/lib/sanityImage'

const siteUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'

type Props = {
  pageInfo: PAGE_INFO_QUERY_RESULT
  socials: ALL_SOCIALS_QUERY_RESULT
  skills: ALL_SKILLS_QUERY_RESULT
}

/**
 * `Person` structured data for the portfolio home page.
 *
 * Every value is read from Sanity rather than restated here, so the graph
 * cannot drift from what the page actually says — with one exception: the
 * locality is hardcoded to Kampala/UG. That is a deliberate relevance signal
 * for the Uganda traffic goal (Decision 6) and is not stored in Sanity.
 *
 * A server component: it must be in the initial HTML, since a crawler that
 * does not execute JS is exactly the reader this exists for.
 */
export default function PersonJsonLd({ pageInfo, socials, skills }: Props) {
  if (!pageInfo) return null

  const sameAs = socials
    .map(social => social.url)
    .filter((url): url is string => Boolean(url))

  const knowsAbout = skills
    .map(skill => skill.Title)
    .filter((title): title is string => Boolean(title))

  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${siteUrl}/#person`,
    name: pageInfo.name,
    url: siteUrl,
    ...(pageInfo.role && { jobTitle: pageInfo.role }),
    ...(pageInfo.heroImage?.asset?._ref && {
      image: urlFor(pageInfo.heroImage).url(),
    }),
    ...(sameAs.length > 0 && { sameAs }),
    ...(knowsAbout.length > 0 && { knowsAbout }),
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Kampala',
      addressCountry: 'UG',
    },
  }

  return (
    <script
      type='application/ld+json'
      // The payload is built from typed Sanity fields, never from raw user
      // HTML. JSON.stringify escapes quotes; `<` is escaped as well so a
      // string containing "</script>" cannot break out of the block.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(person).replace(/</g, '\\u003c'),
      }}
    />
  )
}
