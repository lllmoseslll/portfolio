import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PortableBody from '@/components/blog/PortableBody'
import { extractHeadings } from '@/components/blog/headings'
import { buildLinkLabel, metaParts } from '@/components/site/projectMeta'
import ProjectJsonLd from '@/components/seo/ProjectJsonLd'
import { getAllProjectSlugs, getProject } from '@/sanity/lib/FetchData/FetchData'
import { croppedSize, urlFor } from '@/sanity/lib/sanityImage'

export const revalidate = 3600

type Params = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  const slugs = await getAllProjectSlugs()
  return slugs
    .filter(entry => entry.slug)
    .map(entry => ({ slug: entry.slug as string }))
}

/**
 * Cut to `max` characters on a word boundary.
 *
 * `slice(160)` alone cut mid-word — the live X-Clone summary ended a search
 * result on "Nex", which reads as a broken page rather than a trimmed one. This
 * backs up to the last space and marks the cut with an ellipsis, so a truncated
 * description is legibly truncated. Text shorter than the limit is returned
 * whole and unmarked.
 */
function truncateAtWord(value: string | null | undefined, max: number) {
  const text = value?.trim()
  if (!text) return undefined
  if (text.length <= max) return text

  const cut = text.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  // A single unbroken token longer than the limit has no boundary to back up
  // to; a hard cut is the only option left, and still better than no summary.
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[,;:.\s]+$/, '')}…`
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const project = await getProject(slug)
  if (!project) return {}

  const title = project.Title ?? 'Project'
  // The summary is the only prose every project is guaranteed to have, so it is
  // the description. Trimmed to a length a search result will actually show
  // rather than left at the 476–594 characters the live ones run to.
  const description = truncateAtWord(project.summary, 160)
  const url = `/projects/${slug}`

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      url,
      title,
      description,
    },
  }
}

export default async function ProjectPage({ params }: Params) {
  const { slug } = await params
  const project = await getProject(slug)

  // getProject returns null for a miss and for a Sanity outage alike, so both
  // land on a 404 rather than a 500.
  if (!project) notFound()

  const headings = extractHeadings(project.body)
  const cover = project.image?.asset ? project.image : null
  const coverSize = cover ? croppedSize(cover) : null
  const technologies = project.technologies ?? []
  const meta = metaParts(project)

  return (
    // The paper sheet lives here, not in the layout, so the index beside this
    // route can be wide (D22). `<main>` is the layout's; this is its content.
    <div className='flex justify-center px-4 py-6 md:px-6 md:py-10'>
      <article className='w-full max-w-[45rem] break-words rounded-plate border-2 border-letter bg-paper px-5 py-8 text-paper-ink md:px-10 md:py-12'>
        <ProjectJsonLd project={project} />

        <header>
          <h1 className='font-display text-banner leading-[1.05] text-paper-ink'>
            {project.Title}
          </h1>

          {meta.length > 0 && (
            <p className='mt-3 font-mono text-data tracking-[0.1em] text-paper-ink/70'>
              {meta.join(' · ')}
            </p>
          )}

          {cover && coverSize && (
            <Image
              src={urlFor(cover).width(1400).url()}
              alt={`${project.Title ?? 'Project'} screenshot`}
              width={coverSize.width}
              height={coverSize.height}
              sizes='(max-width: 768px) 100vw, 640px'
              preload
              className='mt-7 h-auto w-full rounded-plate border-2 border-paper-ink/25'
            />
          )}

          {/* The whole summary. This is the text the card on `/` clamps to four
              lines, and this page is where the rest of it lives — which is the
              entire reason the clamp is allowed to exist. */}
          {project.summary && (
            <p className='mt-7 whitespace-pre-line font-body text-body text-paper-ink/90'>
              {project.summary}
            </p>
          )}
        </header>

        {/* Named rather than a bare row of logos. On the card an icon is enough
            because the card is scanned; here the list is information, and an
            unlabelled logo is a guessing game for anyone who does not already
            recognise it — and nothing at all for a screen reader. */}
        {technologies.length > 0 && (
          <section
            aria-labelledby='tech-heading'
            className='mt-9 border-t-2 border-paper-ink/15 pt-7'
          >
            <h2
              id='tech-heading'
              className='font-mono text-data uppercase tracking-[0.2em] text-paper-ink/70'
            >
              Built with
            </h2>
            <ul className='mt-4 flex flex-wrap gap-3'>
              {technologies.map(technology => (
                <li
                  key={technology._id}
                  className='flex items-center gap-2 rounded-plate border border-paper-ink/25 px-3 py-1.5'
                >
                  {technology.image && (
                    <Image
                      src={urlFor(technology.image).url()}
                      alt=''
                      aria-hidden='true'
                      width={64}
                      height={64}
                      sizes='20px'
                      className='h-5 w-5 object-contain'
                    />
                  )}
                  <span className='font-mono text-data uppercase text-paper-ink/85'>
                    {technology.Title}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {project.body && project.body.length > 0 && (
          <div className='mt-10 border-t-2 border-paper-ink/15 pt-8'>
            <PortableBody body={project.body} headings={headings} />
          </div>
        )}

        <nav className='mt-12 flex flex-wrap gap-3 border-t-2 border-paper-ink/15 pt-6'>
          {/* The live site, labelled as leaving. It used to be what a project
              title linked to from `/`, which meant the only thing you could do
              with a project was leave the portfolio. It belongs here, named, and
              marked up as external. */}
          {project.linkToBuild && (
            <a
              href={project.linkToBuild}
              target='_blank'
              rel='noopener noreferrer'
              className='inline-block rounded-plate border-2 border-paper-ink bg-paper-ink px-4 py-2 font-display text-note uppercase tracking-[0.2em] text-paper transition-colors hover:border-crane hover:bg-crane'
            >
              {buildLinkLabel(project.linkToBuild)}
              <span aria-hidden='true'> {'↗'}</span>
            </a>
          )}

          <Link
            href='/projects'
            className='inline-block rounded-plate border-2 border-paper-ink px-4 py-2 font-display text-note uppercase tracking-[0.2em] text-paper-ink transition-colors hover:border-crane hover:text-crane'
          >
            &larr; All projects
          </Link>
        </nav>
      </article>
    </div>
  )
}
