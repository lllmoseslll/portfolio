import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/solid'
import ProjectCard from '@/components/ProjectCard'
import { PROJECTS_PAGE, projectCount } from '@/components/site/copy'
import SectionWord from '@/components/ui/SectionWord'
import { lnk } from '@/components/ui/lnk'
import { getProjects } from '@/sanity/lib/FetchData/FetchData'

export const revalidate = 3600

const description =
  'Things I’ve designed and built: full-stack web projects, the technologies behind each one and a link to the live site.'

// The canonical and the sitemap entry (app/sitemap.ts) name the same path, and
// `e2e/pages.spec.ts` holds them to it.
export const metadata: Metadata = {
  title: 'Projects',
  description,
  alternates: { canonical: '/projects' },
  openGraph: {
    type: 'website',
    url: '/projects',
    title: 'Projects',
    description,
  },
}

/**
 * Every project, the featured one first and large (D18).
 *
 * `getProjects()` orders by `coalesce(featured, false) desc, _createdAt desc`,
 * so the first one is the featured project, or the newest when none is ticked.
 * The layout around it is `site-design-version-D/source/mk_d.py:658-706`.
 *
 * The design's two placeholder slots (`:670-672`) are not built (D37): they are
 * a mock-up's way of showing room to grow, and an empty "[Your next project]"
 * box on a live site is the opposite of a finished page.
 */
export default async function ProjectsPage() {
  const projects = await getProjects()
  // Real work leads; practice builds follow in their own group. The query
  // already puts them last by `order`, but the page does not rely on that.
  const realWork = projects.filter(project => project.kind !== 'practice')
  const practice = projects.filter(project => project.kind === 'practice')
  const [first, ...rest] = realWork
  const total = projects.length

  return (
    <div className='mx-auto w-full max-w-[82rem] px-gutter pt-12 pb-20 md:pt-16 md:pb-24'>
      <Link href='/' className={lnk}>
        <ArrowLeftIcon aria-hidden='true' className='h-3.5 w-3.5' />
        Home
      </Link>

      <div className='mt-8 flex flex-col gap-4 md:mt-[34px] md:flex-row md:items-end md:justify-between md:gap-16'>
        <div>
          <SectionWord as='h1' id='projects-heading'>
            Projects
          </SectionWord>
          <p className='mt-5 font-display text-[clamp(2rem,6.2vw,4rem)] leading-none font-black tracking-[-0.025em] md:mt-[22px]'>
            {PROJECTS_PAGE.headline}
          </p>
        </div>
        <p
          data-project-count=''
          className='font-mono text-data tracking-[0.1em] whitespace-nowrap text-letter-muted md:mb-1.5'
        >
          {projectCount(total)}
        </p>
      </div>

      {first || practice.length > 0 ? (
        <>
          {first && (
            <div className='mt-10 md:mt-12'>
              <ProjectCard project={first} index={0} total={total} wide />
            </div>
          )}

          {rest.length > 0 && (
            <div className='mt-7 grid gap-6 md:grid-cols-2'>
              {rest.map((project, i) => (
                <ProjectCard
                  key={project._id}
                  project={project}
                  index={i + 1}
                  total={total}
                />
              ))}
            </div>
          )}

          {practice.length > 0 && (
            <section aria-labelledby='practice-heading' className='mt-14'>
              <h2
                id='practice-heading'
                className='font-display text-[1.875rem] leading-[1.1] font-black tracking-[-0.015em]'
              >
                Practice builds
              </h2>
              <p className='mt-2 font-body text-body'>
                Smaller apps I built to learn a stack end to end.
              </p>
              <div className='mt-7 grid gap-6 md:grid-cols-2'>
                {practice.map((project, i) => (
                  <ProjectCard
                    key={project._id}
                    project={project}
                    index={realWork.length + i}
                    total={total}
                    headingAs='h3'
                  />
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <p className='mt-12 font-body text-body'>No projects yet.</p>
      )}

      {/* mk_d.py:703-706: an ink band, its line and one button. In dark the
          ground is ink already, so the band takes the footer's raised ink and a
          hairline (SiteFooter.tsx) to still read as a band. */}
      <div className='mt-14 flex flex-col items-start gap-6 rounded-plate border-2 border-ink bg-ink px-6 py-7 text-white md:flex-row md:items-center md:justify-between md:gap-10 md:px-11 md:py-10 dark:border-paper/15 dark:bg-[#121310]'>
        <div>
          <p className='font-display text-[clamp(1.5rem,3vw,2.125rem)] leading-tight font-black tracking-[-0.015em]'>
            {PROJECTS_PAGE.bandTitle}
          </p>
          <p className='mt-2 font-display text-base text-white/80'>
            {PROJECTS_PAGE.bandLine}
          </p>
        </div>
        <Link href='/#contact' className='btn-outline'>
          {PROJECTS_PAGE.bandButton}
          <ArrowRightIcon aria-hidden='true' className='h-4 w-4' />
        </Link>
      </div>
    </div>
  )
}
