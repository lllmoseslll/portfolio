import type { PROJECT_QUERY_RESULT } from '@/sanity.types'
import { urlFor } from '@/sanity/lib/sanityImage'
import { PERSON_ID } from './PostJsonLd'

const siteUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'

type Project = NonNullable<PROJECT_QUERY_RESULT>

/**
 * `CreativeWork` and `BreadcrumbList` for a project.
 *
 * Project pages were the only route type emitting no structured data at all —
 * the home page has `Person`, posts have `BlogPosting`, and a project had
 * nothing, so the three things a portfolio most wants understood as *work by a
 * named person* were invisible as such.
 *
 * `CreativeWork` rather than `SoftwareApplication`, which is the tempting
 * choice: `SoftwareApplication` asks for an operating system and an application
 * category, and describes something a reader installs. These are pieces of work
 * with a repository and a write-up. Where there is a link to the build it goes
 * on `url` as the work's own home.
 *
 * `author` is an `@id` reference to the `Person` the home page mints, not a
 * second inline copy — the same reasoning as PostJsonLd, and the same constant,
 * imported rather than restated so the two can never disagree about the id.
 */
export default function ProjectJsonLd({ project }: { project: Project }) {
  const url = `${siteUrl}/projects/${project.slug}`

  const image = project.image?.asset
    ? urlFor(project.image).width(1200).height(630).fit('crop').url()
    : undefined

  const technologies = (project.technologies ?? [])
    .map(technology => technology?.Title)
    .filter((title): title is string => Boolean(title))

  const creativeWork = {
    '@type': 'CreativeWork',
    '@id': `${url}#project`,
    name: project.Title,
    ...(project.summary && { description: project.summary }),
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    author: { '@id': PERSON_ID },
    ...(image && { image }),
    // `sameAs` and not `url`: the deployed build is another address for the same
    // work, where `url` above is this page — the canonical description of it.
    ...(project.linkToBuild && { sameAs: project.linkToBuild }),
    ...(technologies.length > 0 && { keywords: technologies.join(', ') }),
    inLanguage: 'en',
  }

  const breadcrumbs = {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumbs`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
      // The last crumb carries no `item`, matching PostJsonLd: it is the current
      // page, and linking a breadcrumb to itself is what Google's own guidance
      // tells you not to do. There is no projects index to sit between them.
      { '@type': 'ListItem', position: 2, name: project.Title },
    ],
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [creativeWork, breadcrumbs],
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
