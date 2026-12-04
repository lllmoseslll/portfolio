import Image from 'next/image'
import Link from 'next/link'
import { ArrowRightIcon, ArrowUpRightIcon } from '@heroicons/react/24/solid'
import type { ALL_PROJECTS_QUERY_RESULT } from '@/sanity.types'
import { sectionNumber } from '@/components/site/copy'
import { buildLinkLabel, kindLabel, metaParts } from '@/components/site/projectMeta'
import { lnk } from '@/components/ui/lnk'
import { urlFor } from '@/sanity/lib/sanityImage'

type Project = ALL_PROJECTS_QUERY_RESULT[number]

type Props = {
  project: Project
  /** Zero-based place in the list, shown as `01 / 03`. */
  index: number
  total: number
  /** The first card: two columns, picture on the left, a larger title. */
  wide?: boolean
  /** `h3` when the card sits under a subheading, so heading levels stay in order. */
  headingAs?: 'h2' | 'h3'
}

/**
 * One project on `/projects`.
 *
 * `site-design-version-D/source/mk_d.py:658-669` draws the small card and
 * `:684-699` the wide one: a picture, then the place in the list, the title, the
 * technologies as chips, the summary and two links. It is a `.surface` that
 * takes the hover state (D35), so the ink or lime ground, the lettering and the
 * chips all follow from the two variables `.surface-hover` redefines.
 *
 * It shows `summary`, never the long write-up (D37): `getProjects` does not
 * fetch `body`, and the project page is where it lives.
 *
 * Every part that depends on a field is optional, because every one of them is:
 *   - no `image`: no `<img>`, and the wide card falls back to one column;
 *   - no `slug`: no page to go to, so no "Learn more";
 *   - no `linkToBuild`: no "Live site".
 */
export default function ProjectCard({
  project,
  index,
  total,
  wide = false,
  headingAs: Heading = 'h2',
}: Props) {
  const title = project.Title ?? 'Untitled project'
  const hasImage = Boolean(project.image?.asset)
  // The number, the kind of work and the owner's role. "Featured" is only
  // the tail when there is no kind to say, so older content reads as before.
  const place = [
    sectionNumber(index, total),
    ...metaParts(project),
    ...(project.featured && !kindLabel(project.kind) ? ['Featured'] : []),
  ].join(' · ')
  const linkLabel = project.linkToBuild ? buildLinkLabel(project.linkToBuild) : ''
  const technologies = (project.technologies ?? []).filter(
    technology => technology.Title
  )

  return (
    <article
      className={`surface surface-hover flex flex-col overflow-hidden ${
        wide && hasImage ? 'md:grid md:grid-cols-[1.2fr_1fr]' : ''
      }`}
    >
      {hasImage && (
        <div
          // `overflow-hidden`: the picture grows a little on hover and must not
          // spill over the rule under it.
          className={`relative overflow-hidden border-b-2 border-letter bg-letter/10 ${
            wide
              ? 'h-64 md:h-auto md:min-h-[clamp(22rem,56vh,32.25rem)] md:border-b-0 md:border-r-2'
              : // Follows the screen's height, so a laptop sees a whole card
              // (picture, text and links) at once rather than a picture.
              'h-60 md:h-[clamp(12rem,30vh,21rem)]'
          }`}
        >
          <Image
            src={urlFor(project.image).width(1200).url()}
            alt={`${title} screenshot`}
            fill
            sizes='(max-width: 768px) 100vw, 660px'
            className='object-cover transition-transform duration-300 ease-out hover:scale-[1.02]'
          />
        </div>
      )}

      <div
        className={`flex flex-1 flex-col ${
          wide
            ? 'px-6 py-8 md:px-10 md:py-[clamp(1.75rem,4.5vh,2.75rem)]'
            : 'px-6 py-6 md:px-7 md:py-[clamp(1.25rem,3vh,1.75rem)]'
        }`}
      >
        <p className='font-mono text-data tracking-[0.1em] text-letter-muted'>
          {place}
        </p>

        <Heading
          className={`mt-2.5 font-display font-black leading-[1.1] tracking-[-0.015em] ${
            wide
              ? 'text-[clamp(1.75rem,3vw,2.375rem)]'
              : 'text-[clamp(1.5rem,2.2vw,1.875rem)]'
          }`}
        >
          {title}
        </Heading>

        {technologies.length > 0 && (
          <ul
            aria-label={`Technologies used in ${title}`}
            className='mt-3.5 flex flex-wrap gap-1.5'
          >
            {technologies.map(technology => (
              <li
                key={technology._id}
                className='inline-block rounded-plate border border-letter/30 bg-letter/10 px-2 py-1 font-mono text-[0.6875rem] leading-none tracking-[0.02em] whitespace-nowrap'
              >
                {technology.Title}
              </li>
            ))}
          </ul>
        )}

        {project.summary && (
          <p className='mt-3.5 font-body text-body'>{project.summary}</p>
        )}

        {(project.slug || project.linkToBuild) && (
          <div className='mt-auto flex flex-wrap gap-x-[22px] pt-5'>
            {project.slug && (
              <Link href={`/projects/${project.slug}`} className={lnk}>
                Learn more
                <span className='sr-only'>{` about ${title}`}</span>
                <ArrowRightIcon aria-hidden='true' className='h-3.5 w-3.5' />
              </Link>
            )}
            {project.linkToBuild && (
              <a
                href={project.linkToBuild}
                target='_blank'
                rel='noopener noreferrer'
                className={lnk}
              >
                {linkLabel}
                <span className='sr-only'>{` of ${title}, opens in a new tab`}</span>
                <ArrowUpRightIcon aria-hidden='true' className='h-3.5 w-3.5' />
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
