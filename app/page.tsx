// Statically generated, refreshed hourly. Publishing in Studio fires the
// webhook at app/api/revalidate, which purges the affected tag immediately —
// so this hour is a backstop, not the normal path to seeing an edit live.
export const revalidate = 3600

import About from '@/components/About'
import ContactMe from '@/components/ContactMe'
import Experience from '@/components/Experience'
import Hero from '@/components/Hero'
import Projects from '@/components/Projects'
import PersonJsonLd from '@/components/seo/JsonLd'
import Skills from '@/components/Skills'
import ToolBand from '@/components/ToolBand'
import SiteFooter from '@/components/ui/SiteFooter'
import BackToTop from '@/components/site/BackToTop'
import SiteHeader from '@/components/site/SiteHeader'
import {
  experienceStandfirst,
  sectionNumber,
  STANDFIRST,
} from '@/components/site/copy'
import Writing from '@/components/Writing'
import {
  getExperience,
  getPageInfo,
  getProjects,
  getRecentPosts,
  getSkills,
  getSocials,
} from '@/sanity/lib/FetchData/FetchData'

export default async function Home() {
  const socials = await getSocials()
  const pageInfo = await getPageInfo()
  const skill = await getSkills()
  const allProjects = await getProjects()
  // Practice builds live on /projects only. If nothing else exists the
  // carousel shows them rather than an empty section.
  const realWork = allProjects.filter(project => project.kind !== 'practice')
  const projects = realWork.length > 0 ? realWork : allProjects
  const experience = await getExperience()
  // Three cards, as the design draws them (`mk_d.py:627`; D25, D29).
  const recentPosts = await getRecentPosts(3)

  // Section numbers are assigned in render order (D29). Blog is always one of
  // them, with or without posts, so the count is six on every visit. The hero has
  // none.
  const order = ['about', 'skills', 'projects', 'experience', 'blog', 'contact']
  const numberOf = (id: string) =>
    sectionNumber(order.indexOf(id), order.length)

  return (
    // No longer a scroll container. `h-screen overflow-y-scroll snap-y
    // snap-mandatory` moved to <html> in globals.css so the browser's own
    // scroller drives the page; the sections keep their snap-start alignment
    // and snap against the document instead of this div.
    //
    // `bg-ground` is deliberately gone: it was redundant with <html>, and as an
    // opaque background on a `z-0` stacking context it painted straight over
    // the smoke canvas. The ground colour comes from <html> now.
    <div className='relative text-letter w-full z-0'>
      <PersonJsonLd pageInfo={pageInfo} socials={socials} skills={skill} />

      {/* Header — deliberately a sibling of <main>, not a child. A <header>
          nested inside <main> stops being the page's banner landmark. */}
      <SiteHeader page='home' />

      {/* Each section is named by its own visible heading, so a screen reader
          announces "About, region" rather than six unlabelled regions. */}
      <main>
        {/* Hero */}
        <section
          id='hero'
          aria-labelledby='hero-heading'
          // The header is in flow above this section and has no snap point
          // (D5). The margin stretches the snap area up over it, so the
          // section's snap position is scrollY 0 and the first rest shows the
          // header with the hero, not the hero with its top 80px off screen.
          //
          // Its height is the window less the header, so header, hero and the
          // tool band make exactly one screen. The hero grows into what the band
          // leaves; where the content is taller than that, the section grows
          // and the reader scrolls through it.
          className='flex min-h-[calc(100svh-var(--spacing-header))] snap-start scroll-mt-header flex-col'
        >
          <Hero pageInfo={pageInfo} />
          <ToolBand skills={skill} />
        </section>

        {/* About */}
        <section
          id='about'
          aria-labelledby='about-heading'
          className='snap-start'
        >
          <About
            pageInfo={pageInfo}
            standfirst={STANDFIRST.about}
            number={numberOf('about')}
          />
        </section>

        {/* Skills */}
        <section
          id='skills'
          aria-labelledby='skills-heading'
          className='snap-start'
        >
          <Skills
            skills={skill}
            standfirst={STANDFIRST.skills}
            number={numberOf('skills')}
          />
        </section>

        {/* Projects */}
        <section
          id='projects'
          aria-labelledby='projects-heading'
          className='snap-start'
        >
          <Projects
            projects={projects}
            standfirst={STANDFIRST.projects}
            number={numberOf('projects')}
          />
        </section>

        {/* Experience */}
        <section
          id='experience'
          aria-labelledby='experience-heading'
          className='snap-start'
        >
          <Experience
            experiences={experience}
            pageInfo={pageInfo}
            standfirst={experienceStandfirst(experience.length)}
            number={numberOf('experience')}
          />
        </section>

        {/* Blog — the blog's inbound link from the highest-authority page.
            Always drawn: with no posts yet it is a card saying so and the same
            links on to `/blog` (components/Writing.tsx). */}
        <section
          id='blog'
          aria-labelledby='blog-heading'
          className='snap-start'
        >
          {/* The section answered to `#writing` for one release, and links
              are forever. An empty span is the cheapest possible alias: it
              adds no content, no landmark and no tab stop, and it means a URL
              someone already shared still lands on this section rather than
              at the top of the page. */}
          <span id='writing' />
          <Writing
            posts={recentPosts}
            standfirst={STANDFIRST.blog}
            number={numberOf('blog')}
          />
        </section>

        {/* Contact Me */}
        <section
          id='contact'
          aria-labelledby='contact-heading'
          className='snap-start'
        >
          <ContactMe
            pageInfo={pageInfo}
            socials={socials}
            standfirst={STANDFIRST.contact}
            number={numberOf('contact')}
          />
        </section>
      </main>

      {/* The foot of the page: a sibling of <main>, so it is the contentinfo
          landmark, and a server component, so the year is in the HTML. Its own
          `snap-end` (home only) is what makes the bottom of the document a
          place to rest; see components/ui/SiteFooter.tsx. */}
      <SiteFooter page='home' />

      {/* The floating way back up (fixed, so its place here is only tidy). */}
      <BackToTop />
    </div>
  )
}
