import { ImageResponse } from 'next/og'
import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  SignwriterCard,
  loadOgFonts,
  ogDomain,
} from '@/components/og/card'
import { getAllProjectSlugs, getProject } from '@/sanity/lib/FetchData/FetchData'

/**
 * The per-project card.
 *
 * Projects were the one route type shipping no `og:image` at all: the home page,
 * the blog index, every post and every tag page had a card, and a shared project
 * link rendered as a bare title with a blank space where every other link on the
 * site shows a sign. Nothing about the shape of a project made that true — it
 * was simply the file nobody added.
 *
 * `generateStaticParams` is repeated here rather than inherited from the page,
 * for the same reason the post card repeats it: an image route is a route of its
 * own, and without it every card would be rendered on demand at request time
 * instead of falling out of the build with the project it belongs to. It is the
 * same query the page uses, so the two lists cannot drift.
 */

export const alt = 'Moses Peter — project'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export async function generateStaticParams() {
  const slugs = await getAllProjectSlugs()
  return slugs
    .filter(entry => entry.slug)
    .map(entry => ({ slug: entry.slug as string }))
}

export default async function ProjectOpengraphImage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const project = await getProject(slug)

  /* No `notFound()`, matching the post card. The page owns the 404; an image
     route that threw would leave the project page emitting an `og:image` URL
     that returns an error, which is the state that makes a scraper show no card
     at all rather than a generic one. */
  const title = project?.Title ?? 'Project'

  // The technologies are the only per-project metadata that reads as a caption
  // rather than a paragraph. Two, because the card gives this line one row and a
  // fourth name wraps it — the same reason the post card carries a date and a
  // reading time and not a tag list.
  const stack = (project?.technologies ?? [])
    .map(technology => technology?.Title)
    .filter((name): name is string => Boolean(name))
    .slice(0, 2)

  return new ImageResponse(
    (
      <SignwriterCard
        kicker='Project'
        title={title}
        meta={stack.length ? stack : [null, null]}
        domain={ogDomain()}
      />
    ),
    { ...size, fonts: await loadOgFonts() },
  )
}
