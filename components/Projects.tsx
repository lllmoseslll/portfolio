'use client'

import React, { useEffect } from 'react'
import { motion } from 'framer-motion'
import { ArrowRightIcon } from '@heroicons/react/24/solid'
import Image from 'next/image'
import Link from 'next/link'
import { ALL_PROJECTS_QUERY_RESULT } from '@/sanity.types'
import { urlFor } from '@/sanity/lib/sanityImage'
import { LINKS } from '@/components/site/links'
import { PROJECTS_COPY, sectionNumber } from '@/components/site/copy'
import { metaParts } from '@/components/site/projectMeta'
import { lnk } from './ui/lnk'
import Section from './ui/Section'
import { useRail } from './ui/useRailKeys'
import RailButton from './ui/RailButton'
import RailDots from './ui/RailDots'
import { fadeIn, revealSection } from './motion/reveal'

type Prop = {
  projects: ALL_PROJECTS_QUERY_RESULT
  /** Standfirst and place in the page (`03 / 06`), both set by app/page.tsx. */
  standfirst: string
  number: string
}

const section = fadeIn(1.5)

/** A slide is never more than two places from the current one in the styling. */
const offsetOf = (slide: number, current: number) =>
  Math.max(-2, Math.min(2, slide - current))

/**
 * Draws every slide from the rail's scroll position (the stylesheet's "The
 * project carousel" says why this is not a transition).
 *
 * `o` is a slide's place against the middle in slides, fractional while the rail
 * is moving: slide `i` of a rail scrolled to `scrollLeft` is `i - scrollLeft /
 * pitch` places from the middle. The pitch is measured the way `useRail` does
 * (the distance between two cells), so the two never disagree about where a slide
 * is. Written as custom properties on the slide on every scroll event, so the
 * tilt, the step back and the dimming follow the one number the scroll is already
 * moving. Nothing written here moves a slide: its position is the rail's own
 * scroll (cells `--pc-d` wide), which is what keeps a click on a side card
 * travelling straight to the middle.
 */
function layOutSlides(rail: HTMLElement) {
  const cells = Array.from(rail.children) as HTMLElement[]
  if (!cells.length) return
  const pitch =
    cells.length > 1
      ? cells[1].offsetLeft - cells[0].offsetLeft
      : cells[0].offsetWidth
  if (pitch <= 0) return
  const position = rail.scrollLeft / pitch
  cells.forEach((cell, i) => {
    const slide = cell.firstElementChild as HTMLElement | null
    if (!slide) return
    // A fractional pixel of rest (the pitch is rarely a whole number) must not
    // leave a slide a hair short of flat, so near a whole place it is that place.
    const raw = Math.max(-2, Math.min(2, i - position))
    const o = Math.abs(raw - Math.round(raw)) < 0.005 ? Math.round(raw) : raw
    const size = Math.abs(o)
    const a = Math.min(1, size)
    const f = Math.max(0, Math.min(1, 2 - size))
    const { style } = slide
    style.setProperty('--s', (Math.sign(o) * a).toFixed(4))
    style.setProperty('--a', a.toFixed(4))
    style.setProperty('--f', f.toFixed(4))
    // Nearer the middle is higher; a slide on its way in or out sits under the
    // one that holds the place.
    style.setProperty('--z', String(20 - Math.round(size * 5)))
    style.setProperty('--vis', f > 0 ? 'visible' : 'hidden')
  })
}

/**
 * The project carousel (D17, Context 22).
 *
 * It is the rail it always was, with a look on top. `useRail`, `RailButton` and
 * `RailDots` still decide which slide is current: the arrow keys, the side
 * buttons and the dots all go through the one measured pitch, and `index` is
 * read off the scroll position. Each slide is a full-width snap cell, and what
 * sits in it carries `data-offset`, its distance from the current slide. The
 * stylesheet reads that attribute (`app/globals.css`, "The project carousel"):
 * the current slide is flat and full size, its neighbours turn, step back and
 * dim, and the rest wait out of sight.
 *
 * It never moves by itself. The design's 12-second orbit (`mk_d.py:226-228`) is
 * not built (Research 8, D17): only a press, a key or a swipe changes the slide.
 *
 * Every card is `.surface .surface-hover` (`mk_d.py:519-527`): the picture, the
 * place in the list, the title, the summary and up to four technologies as
 * text chips, and the whole card opens the project it names (D17), where the
 * design's card opens the list. That is the current card: a pointer click on a
 * side card brings it to the middle first (`onClickCapture` below).
 */
function Projects({ projects, standfirst, number }: Prop) {
  const {
    ref: railRef,
    onKeyDown,
    atStart,
    atEnd,
    index,
    step,
    goTo,
  } = useRail<HTMLDivElement>()
  const scrollable = projects.length > 1

  // Every slide is drawn from the scroll position, on every scroll frame and
  // whenever the rail's size changes (a window resize changes the pitch).
  useEffect(() => {
    const rail = railRef.current
    if (!rail || !scrollable) return
    const lay = () => layOutSlides(rail)
    lay()
    rail.addEventListener('scroll', lay, { passive: true })
    const observer = new ResizeObserver(lay)
    observer.observe(rail)
    return () => {
      rail.removeEventListener('scroll', lay)
      observer.disconnect()
    }
  }, [railRef, scrollable])

  return (
    <div className='relative'>
      <motion.div variants={section} {...revealSection}>
        {/* `bleed`: the rail runs to the edge of the screen while the heading
            above it stays inside the shell's measured column. */}
        <Section
          headingId='projects-heading'
          word='Projects'
          standfirst={standfirst}
          number={number}
          action={
            <Link
              href={LINKS.projects}
              data-all-projects=''
              className={`${lnk} max-[639px]:hidden`}
            >
              {PROJECTS_COPY.all}
              <ArrowRightIcon aria-hidden='true' className='h-3.5 w-3.5' />
            </Link>
          }
          bleed
        >
          {/* The positioning context for the side controls and the dots: they
              cannot live inside the rail, because anything in there is a slide
              and a slide scrolls away. Previous is written before the rail and
              Next after it, so the tab order runs the way the eye does. */}
          <div className='relative w-full'>
            {/* Two controls that can only be inert are still the step's
                contract with one project: both are `aria-disabled` there, and
                nothing else on the carousel is drawn. */}
            <RailButton
              side='prev'
              label='Previous project'
              disabled={atStart}
              onClick={() => step(-1)}
            />
            <div
              ref={railRef}
              // A labelled group, announced as a carousel. `group` and not
              // `region`: this sits inside a `<section>` already named
              // "Projects", so a region would announce the same landmark twice.
              // The key instructions go in `aria-describedby`, not the label: a
              // name is repeated every time focus lands, instructions should
              // not be. With one project there is nothing to drive, so no tab
              // stop and no instructions.
              role='group'
              aria-roledescription={scrollable ? 'carousel' : undefined}
              aria-label='Projects'
              aria-describedby={scrollable ? 'projects-rail-help' : undefined}
              tabIndex={scrollable ? 0 : undefined}
              onKeyDown={scrollable ? onKeyDown : undefined}
              data-project-rail=''
              // The look is only drawn when there is more than one slide.
              data-carousel={scrollable ? '' : undefined}
              // `pb-12` is the band the dots sit in. `scrollbar-none`: the dots
              // report the position, and the rail still scrolls by wheel,
              // trackpad, drag, the keys and the buttons.
              className='relative z-20 flex w-full snap-x snap-mandatory flex-row overflow-x-auto overflow-y-hidden pb-12 scrollbar-none'
            >
              {projects.map((project, i) => {
                const title = project.Title ?? 'Untitled project'
                const href = project.slug ? `/projects/${project.slug}` : null
                const technologies = (project.technologies ?? [])
                  .filter(technology => technology.Title)
                  .slice(0, 4)

                return (
                  // The snap cell's width is the stylesheet's (the rail's width
                  // alone, `--pc-d` with the carousel look: "The project
                  // carousel"), so the pitch is whatever the cells are. It
                  // carries no transform: the thing that turns and steps back is
                  // the slide inside it, because a transformed snap target is a
                  // moving target for the snapping itself.
                  <div
                    key={project._id}
                    className={`flex flex-shrink-0 snap-center justify-center ${
                      scrollable ? '' : 'w-full'
                    }`}
                  >
                    <div
                      data-slide=''
                      data-offset={offsetOf(i, index)}
                      role='group'
                      aria-roledescription='slide'
                      aria-label={`${i + 1} of ${projects.length}`}
                      // The card is wider than its cell and the current slide is on
                      // top, so the slide's box would sit over the neighbours and
                      // take their clicks. Only the card is a target.
                      className='pointer-events-none flex w-full justify-center'
                    >
                      <article
                        data-slide-card=''
                        // A pointer press on a card that is not the current one
                        // brings it to the middle instead of opening it, by the
                        // same scroll the side buttons and the dots make, so
                        // `index`, the dots and `data-offset` follow from the
                        // scroll as they always do. Capture, so it runs before
                        // the title link's own handler: Next's `Link` skips its
                        // navigation when the click is already default-
                        // prevented. A keyboard or assistive-technology
                        // activation has `detail` 0 and is left alone, so a
                        // focused side card's link still opens its project.
                        onClickCapture={
                          i === index
                            ? undefined
                            : event => {
                                if (event.detail === 0) return
                                event.preventDefault()
                                goTo(i)
                              }
                        }
                        className='surface surface-hover pointer-events-auto relative flex w-[var(--pc-w)] shrink-0 flex-col overflow-hidden'
                      >
                        {/* A project with no picture gets no picture: the card
                            is its text alone, not a broken `<img>` (and
                            `urlFor(undefined)` throws at prerender). */}
                        {project.image?.asset && (
                          <div className='relative h-[clamp(9rem,21.5vh,12.75rem)] shrink-0 border-b-2 border-letter bg-letter/10'>
                            <Image
                              src={urlFor(project.image).width(900).url()}
                              alt={`${title} screenshot`}
                              fill
                              sizes='(max-width: 639px) 82vw, 512px'
                              className='object-cover'
                            />
                          </div>
                        )}

                        <div className='flex flex-1 flex-col px-[clamp(1.125rem,2vw,1.625rem)] pt-[clamp(1rem,2.4vh,1.375rem)] pb-[clamp(1.125rem,2.4vh,1.625rem)]'>
                          <p className='font-mono text-data tracking-[0.1em] text-letter-muted'>
                            {[sectionNumber(i, projects.length), ...metaParts(project)].join(' · ')}
                          </p>

                          <h3 className='mt-2 font-display text-[clamp(1.375rem,2.2vw,1.75rem)] leading-[1.15] font-black tracking-[-0.01em]'>
                            {/* The card's one link, stretched over the whole
                                card, so the card is one tab stop named by the
                                project. No slug, no page: then it is a title
                                and not a control, rather than an anchor to
                                nowhere. */}
                            {href ? (
                              <Link
                                href={href}
                                className='after:absolute after:inset-0 after:content-[""]'
                              >
                                {title}
                              </Link>
                            ) : (
                              title
                            )}
                          </h3>

                          {project.summary && (
                            // Clamped to four lines so no two cards differ by
                            // more than their title; the rest is one click
                            // away.
                            <p className='mt-2.5 line-clamp-4 font-body text-note leading-[1.55] text-letter'>
                              {project.summary}
                            </p>
                          )}

                          {technologies.length > 0 && (
                            <ul
                              aria-label={`Technologies used in ${title}`}
                              className='mt-auto flex flex-wrap gap-1 pt-3.5'
                            >
                              {technologies.map(technology => (
                                // Small and tight: four chips sit on one line
                                // of a laptop-width card instead of wrapping
                                // to two and pushing the card past the fold.
                                <li
                                  key={technology._id}
                                  className='inline-block rounded-plate border border-letter/30 bg-letter/10 px-2 py-1 font-mono text-[0.6875rem] leading-none tracking-[0.02em] whitespace-nowrap'
                                >
                                  {technology.Title}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </article>
                    </div>
                  </div>
                )
              })}
            </div>

            <RailButton
              side='next'
              label='Next project'
              disabled={atEnd}
              onClick={() => step(1)}
            />

            {/* A dot marking your place in a sequence of one can only tell you
                where you already are. */}
            {scrollable && (
              <RailDots
                count={projects.length}
                index={index}
                label='project'
                onSelect={goTo}
              />
            )}
          </div>

          <div className='flex justify-center pt-[18px]'>
            <Link href={LINKS.projects} data-see-all='' className='btn'>
              {PROJECTS_COPY.seeAll}
              <ArrowRightIcon aria-hidden='true' className='h-4 w-4' />
            </Link>
          </div>

          {scrollable && (
            <p id='projects-rail-help' className='sr-only'>
              Use the left and right arrow keys, or the buttons either side, to
              move between projects.
            </p>
          )}
        </Section>
      </motion.div>
    </div>
  )
}

export default Projects
